// vrg-guard: the VRG repo's written rules (CLAUDE.md) as tool-call hooks.
//
//   refuse   a BOM-less .ps1 gaining non-ASCII text
//   refuse   a write that adds an old, dead H: path (not in .md / .gitignore)
//   refuse   a shell command that cd's into the bare backup repos (Backup\code)
//   refuse   a commit that would carry a secret-looking file or text, or a file over 5 MB
//   fix      a .cmd / .bat written with LF endings is rewritten with CRLF after the write
//   run      after vrg-menu.json / vrg-catalog.json changes: check-start.js / check-catalog.js, the result to Claude
//   warn     a move/rename of a folder that holds the session's own directory
// Each rule is a block (blocks.json); the option `off` switches unlocked ones off for a session (a ModKit profile or a launch
// pack sets it through the ticket's settings, pluginConfigs). Locked: backup-cd, commit-secrets, fence.
//   fence    a session the Vezérlőmező launched (VRG_FENCE = its vrg-fence v1 file): a write outside the pack's writable folders
//            (and the temp folder) is refused, and so is a command matching one of its deny patterns (P8)
//
// Every rule but the backup one and the fence acts only inside a VRG checkout (a folder with launcher/vrg-menu.json).

import type { EngineInterface, Register, ToolCallResult } from 'claude-code'

import {
  type BlockId,
  checksFor,
  offBlocks,
  deniedBy,
  type Fence,
  fenceOf,
  outsideFence,
  deadPathExempt,
  entersBackup,
  gitIntent,
  hasLoneLF,
  isBatch,
  isPs1,
  MAX_BYTES,
  movesAncestorOf,
  newDeadPaths,
  porcelainNames,
  ps1Problem,
  relTo,
  SECRET_TEXT,
  secretName,
  toCRLF,
} from './rules'

type Repo = { root: string; isVrg: boolean } | null
type FileCall = { file_path: string; content?: string; old_string?: string; new_string?: string; replace_all?: boolean }
type Settings = { backupRoot: string; runChecks: boolean; off: Set<BlockId> }

const P = 'vrg-guard'
const settings: Settings = { backupRoot: 'H:/VRG/Backup/code', runChecks: true, off: new Set() }
/** A block is on unless the session's option `off` names it (locked blocks never are: rules.ts offBlocks). */
const isOn = (id: BlockId): boolean => !settings.off.has(id)

// ------------------------------------------------------------ the pack's fence (Vezérlőmező P8)
// Read once per load. VRG_FENCE set but the file unreadable or not a vrg-fence v1: the guard fails closed for writes (the
// Founder chose a fence for this session) and says why; commands stay with Claude Code's own permissions.deny.
type FenceState = { fence: Fence | null; broken: string; temp: string[] }
let fenceCache: Promise<FenceState> | null = null

async function loadFence($: EngineInterface): Promise<FenceState> {
  const temp: string[] = []
  for (const v of [await $.env.get('TEMP').catch(() => undefined), await $.env.get('TMP').catch(() => undefined), await $.env.get('TMPDIR').catch(() => undefined)]) {
    if (v) temp.push(v)
  }
  const file = (await $.env.get('VRG_FENCE').catch(() => undefined)) ?? ''
  if (!file) return { fence: null, broken: '', temp }
  const text = await readOr($, file)
  const fence = fenceOf(text)
  if (!fence) return { fence: null, broken: `the fence file ${file} is missing or not a vrg-fence v1`, temp }
  return { fence, broken: '', temp }
}

function fenceOfSession($: EngineInterface): Promise<FenceState> {
  fenceCache ??= loadFence($)
  return fenceCache
}

/** Why a write to `path` is refused by the pack's fence, or null. */
async function fenceWrite($: EngineInterface, path: string): Promise<string | null> {
  const f = await fenceOfSession($)
  if (f.broken) return `${P}: ${f.broken}; writes are refused until the session is started again from the Vezérlőmező.`
  if (!f.fence) return null
  if (!outsideFence(path, [...f.fence.writable, ...f.temp])) return null
  const where = f.fence.writable.length ? f.fence.writable.join(' ; ') : 'nowhere: this pack is read-only'
  return `${P}: ${path} is outside the fence of the launch pack "${f.fence.pack}" (writable: ${where}). Do not retry it elsewhere; say in your answer what you would have written.`
}

// The repo of the session's directory, looked up once per load.
let repoCache: Promise<Repo> | null = null

async function findRepo($: EngineInterface): Promise<Repo> {
  try {
    const cwd = await $.session.cwd()
    const r = await $.process.run(['git', 'rev-parse', '--show-toplevel'], { cwd, timeoutMs: 5000 })
    if (r.exitCode !== 0) return null
    const root = r.stdout.trim()
    const isVrg = await $.fs.exists(`${root}/launcher/vrg-menu.json`)
    return { root, isVrg }
  } catch {
    return null
  }
}

function repoOf($: EngineInterface): Promise<Repo> {
  repoCache ??= findRepo($)
  return repoCache
}

async function readOr($: EngineInterface, path: string): Promise<string> {
  try {
    return (await $.fs.exists(path)) ? await $.fs.read(path) : ''
  } catch {
    return ''
  }
}

function git($: EngineInterface, root: string, args: string[]) {
  return $.process.run(['git', '-C', root, ...args], { timeoutMs: 15000 })
}

// The node that runs the repo's checks: the portable one beside the repo, else whatever is on PATH.
async function nodeFor($: EngineInterface, root: string): Promise<string> {
  const parent = root.replace(/[\\/]+[^\\/]+[\\/]*$/, '')
  const portable = `${parent}/tools/node/node.exe`
  return (await $.fs.exists(portable).catch(() => false)) ? portable : 'node'
}

// ------------------------------------------------------------ file writes (Write, Edit)
async function onFile($: EngineInterface, e: FileCall, isWrite: boolean, next: () => Promise<ToolCallResult>): Promise<ToolCallResult> {
  const fenced = await fenceWrite($, e.file_path)
  if (fenced) return { deny: fenced }
  const r = await repoOf($)
  if (!r?.isVrg) return next()
  const rel = relTo(e.file_path, r.root)
  if (rel === null) return next()

  const before = await readOr($, e.file_path)
  const after = isWrite
    ? (e.content ?? '')
    : e.replace_all
      ? before.split(e.old_string ?? '').join(e.new_string ?? '')
      : before.replace(e.old_string ?? '', () => e.new_string ?? '')

  if (isOn('ps1-ascii') && isPs1(rel)) {
    const why = ps1Problem(before, after)
    if (why) return { deny: `${P}: ${rel}: ${why}` }
  }

  if (isOn('dead-paths') && !deadPathExempt(rel)) {
    const dead = newDeadPaths(before, after)
    if (dead.length) {
      return { deny: `${P}: ${rel} would gain an old path that no longer resolves: ${dead.join('; ')}. Use the current layout (CLAUDE.md, Drive layout).` }
    }
  }

  const ran = await next()
  if (ran.deny !== undefined || ran.isError) return ran

  const context: string[] = []

  if (isOn('crlf') && isBatch(rel)) {
    const now = await readOr($, e.file_path)
    if (hasLoneLF(now)) {
      await $.fs.write(e.file_path, toCRLF(now))
      $.ui.toast(`${P}: ${rel} -> CRLF`)
      context.push(`${P}: ${rel} had LF line endings; it was rewritten with CRLF (cmd.exe mis-parses LF batch files).`)
    }
  }

  if (settings.runChecks && isOn('registry-checks')) {
    for (const script of checksFor(rel)) {
      const node = await nodeFor($, r.root)
      try {
        const res = await $.process.run([node, `${r.root}/${script}`], { cwd: r.root, timeoutMs: 60000 })
        const out = (res.stdout + res.stderr).trim().split('\n').slice(-25).join('\n')
        const ok = res.exitCode === 0
        $.ui.status(`${P}: ${script} ${ok ? 'OK' : 'FAILED'}`)
        if (!ok) $.ui.toast(`${P}: ${script} failed after ${rel} changed`)
        context.push(`${P}: ran ${script} after ${rel} changed: exit ${res.exitCode}.\n${out}`)
      } catch (err) {
        context.push(`${P}: could not run ${script} (${String(err)}). Run it by hand: node ${script}`)
      }
    }
  }

  return context.length ? { ...ran, context: [...(ran.context ?? []), ...context] } : ran
}

// ------------------------------------------------------------ shell commands (Bash, PowerShell)
async function onShell($: EngineInterface, command: string, next: () => Promise<ToolCallResult>): Promise<ToolCallResult> {
  const f = await fenceOfSession($)
  const hit = f.fence ? deniedBy(command, f.fence.deny) : null
  if (hit) return { deny: `${P}: the launch pack "${f.fence?.pack}" forbids "${hit}" in this session. Do not work around it; say in your answer what you would have run.` }
  if (entersBackup(command, settings.backupRoot)) {
    return {
      deny: `${P}: ${settings.backupRoot} holds the bare backup repos: BACKUP pushes to them, nobody works in them. Work in the main checkout (git rev-parse --show-toplevel to confirm). Read-only git -C <repo>.git commands need no cd.`,
    }
  }

  const r = await repoOf($)
  const context: string[] = []

  const cwd = await $.session.cwd()
  const held = isOn('move-warn') ? movesAncestorOf(command, cwd) : []
  if (held.length) {
    context.push(`${P}: this command moves or renames ${held.join(', ')}, which holds the session's own directory: the shell holds a handle there, so the move can fail with "access denied". Move from a shell outside the folder (CLAUDE.md, moving folders on H:).`)
  }

  if (r?.isVrg) {
    const { commits, stagesAll } = gitIntent(command)
    if (commits) {
      const blocked = await commitProblems($, r.root, stagesAll)
      if (blocked.length) {
        return { deny: `${P}: this commit would carry ${blocked.join('; ')}. Unstage it (git restore --staged <file>) or add it to .gitignore; the same lists as launcher/vrg-git.ps1.` }
      }
    }
  }

  const ran = await next()
  return context.length && ran.deny === undefined ? { ...ran, context: [...(ran.context ?? []), ...context] } : ran
}

// The staged files (and, when the command stages everything itself, the changed ones) checked by name, size and text.
async function commitProblems($: EngineInterface, root: string, stagesAll: boolean): Promise<string[]> {
  const names = new Set<string>()
  const staged = await git($, root, ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'])
  staged.stdout.split('\0').filter(Boolean).forEach(n => names.add(n))
  if (stagesAll) {
    const st = await git($, root, ['status', '--porcelain=v1', '-z', '-uall'])
    porcelainNames(st.stdout).forEach(n => names.add(n))
  }
  const problems: string[] = []
  for (const n of names) {
    if (secretName(n)) {
      problems.push(`${n} (a secret-looking name)`)
      continue
    }
    const path = `${root}/${n}`
    try {
      if (!(await $.fs.exists(path))) continue
      const st = await $.fs.stat(path)
      if (st.kind !== 'file') continue
      if (st.size > MAX_BYTES) {
        problems.push(`${n} (${Math.round(st.size / 1048576)} MB, over 5 MB)`)
        continue
      }
      if (st.size < 2 * 1048576 && SECRET_TEXT.test(await $.fs.read(path))) problems.push(`${n} (a token or private key in its text)`)
    } catch {
      // unreadable as text (binary): the name and size checks stand
    }
  }
  return problems
}

export const register: Register = (on, options) => {
  settings.backupRoot = String(options.backupRoot ?? settings.backupRoot)
  settings.runChecks = options.registryChecks !== false
  settings.off = offBlocks(options.off)
  repoCache = null
  fenceCache = null

  // A guard that throws lets the call go on, unchecked, and says so: a bug here must not stop the work.
  on('tool.call', { tool: 'Write' }, ($, e, next) => onFile($, e, true, () => next(e))).catch(($, e, next) => {
    $.ui.toast(`${P}: a check failed; the write went on unchecked`)
    return next(e)
  })
  on('tool.call', { tool: 'Edit' }, ($, e, next) => onFile($, e, false, () => next(e))).catch(($, e, next) => {
    $.ui.toast(`${P}: a check failed; the edit went on unchecked`)
    return next(e)
  })
  // the fence for notebooks too (the repo rules are about scripts and code files)
  on('tool.call', { tool: 'NotebookEdit' }, async ($, e, next) => {
    const fenced = await fenceWrite($, e.notebook_path)
    return fenced ? { deny: fenced } : next(e)
  }).catch(($, e, next) => {
    $.ui.toast(`${P}: a check failed; the notebook edit went on unchecked`)
    return next(e)
  })
  on('tool.call', { tool: 'Bash' }, ($, e, next) => onShell($, e.command, () => next(e))).catch(($, e, next) => {
    $.ui.toast(`${P}: a check failed; the command went on unchecked`)
    return next(e)
  })
  on('tool.call', { tool: /^PowerShell$/ }, ($, e, next) => onShell($, String((e as { command?: unknown }).command ?? ''), () => next(e))).catch(($, e, next) => {
    $.ui.toast(`${P}: a check failed; the command went on unchecked`)
    return next(e)
  })
}
