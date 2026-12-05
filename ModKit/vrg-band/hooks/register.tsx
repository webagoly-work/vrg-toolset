// vrg-band: one row above the prompt that says where this session works.
//
//   Planner_VRG_U100 · main · ↑2 · 5 változás · GO MOBILE
//
// It turns red when the session sits in a bare backup repo (Backup\code), amber when the checkout is a VRG copy that
// is not the work root (the "a whole session landed in the backup" accident of CLAUDE.md), and says so when there is
// no repo. Refreshed at the session's start, after every turn and after a shell command that ran git.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Where } from '../types'

const where = atom({ plugin: 'vrg-band', key: 'where' } as const, null)
const go = atom({ plugin: 'vrg-band', key: 'go' } as const, null)

// The mod's blocks (blocks.json, vrg-modkit-blocks v1): the counts (two git calls per refresh, slow in a big repo) and the GO line
// can be switched off per launch pack or profile (option `off`); the two alarms cannot.
export const BLOCK_IDS = ['backup-alarm', 'copy-alarm', 'git-counts', 'go-line'] as const
export type BlockId = (typeof BLOCK_IDS)[number]
export const LOCKED: ReadonlySet<string> = new Set(['backup-alarm', 'copy-alarm'])
export const offBlocks = (raw: unknown): Set<BlockId> =>
  new Set(
    String(raw ?? '')
      .split(/[\s,;]+/)
      .filter((id): id is BlockId => (BLOCK_IDS as readonly string[]).includes(id) && !LOCKED.has(id)),
  )

const settings = { workRoot: 'H:/VRG/Full/Planner_VRG_U100', backupRoot: 'H:/VRG/Backup/code', off: new Set<BlockId>() }
const isOn = (id: BlockId): boolean => !settings.off.has(id)

const norm = (p: string): string => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
const isUnder = (p: string, root: string): boolean => {
  const a = norm(p)
  const b = norm(root)
  return b !== '' && (a === b || a.startsWith(b + '/'))
}
const lastName = (p: string): string => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? p

/** The GO codephrase a prompt names (GO MOBILE, GO PLANNER, ...), else null. */
export const goOf = (text: string): string | null => {
  const m = /(?:^|\s)GO\s+([A-Z]{3,})\b/.exec(text)
  return m ? `GO ${m[1]}` : null
}

async function gitOut($: EngineInterface, cwd: string, args: string[]): Promise<string | null> {
  try {
    const r = await $.process.run(['git', ...args], { cwd, timeoutMs: 8000 })
    return r.exitCode === 0 ? r.stdout.trim() : null
  } catch {
    return null
  }
}

async function look($: EngineInterface): Promise<Where> {
  const cwd = await $.session.cwd()
  const none: Where = { root: '', name: lastName(cwd), branch: '', ahead: null, dirty: 0, isWorktree: false, alarm: 'norepo' }

  const head = await gitOut($, cwd, ['rev-parse', '--is-bare-repository', '--git-dir', '--git-common-dir'])
  if (isUnder(cwd, settings.backupRoot) || head?.split('\n')[0] === 'true') {
    return { ...none, alarm: 'backup' }
  }
  if (head === null) return none
  const [, gitDir = '', commonDir = ''] = head.split('\n')

  const top = await gitOut($, cwd, ['rev-parse', '--show-toplevel', '--abbrev-ref', 'HEAD'])
  if (top === null) return none
  const [root = '', branch = 'HEAD'] = top.split('\n')

  const counts = isOn('git-counts')
  const upstream = !counts
    ? null
    : ((await gitOut($, cwd, ['rev-list', '--count', '@{u}..HEAD'])) ??
      (await gitOut($, cwd, ['rev-list', '--count', `origin/${branch}..HEAD`])))
  const status = counts ? await gitOut($, cwd, ['status', '--porcelain=v1', '-uall']) : null

  const isWorktree = norm(gitDir) !== norm(commonDir)
  const isVrg = await $.fs.exists(`${root}/launcher/vrg-menu.json`).catch(() => false)
  const alarm = isVrg && !isWorktree && norm(root) !== norm(settings.workRoot) ? 'copy' : ''

  return {
    root,
    name: lastName(root),
    branch,
    ahead: upstream === null ? null : Number(upstream) || 0,
    dirty: status ? status.split('\n').filter(Boolean).length : 0,
    isWorktree,
    alarm,
  }
}

async function refresh($: EngineInterface): Promise<void> {
  const w = await look($)
  await update($, where, () => w)
}

export const register: Register = (on, options) => {
  settings.workRoot = String(options.workRoot ?? settings.workRoot)
  settings.backupRoot = String(options.backupRoot ?? settings.backupRoot)
  settings.off = offBlocks(options.off)

  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await refresh($)
    const w = await read($, where)
    if (w?.alarm === 'backup') $.ui.toast('vrg-band: this session is in a BACKUP repo. Work in the main checkout.')
    if (w?.alarm === 'copy') $.ui.toast(`vrg-band: ${w.root} is not the work root ${settings.workRoot}`)
    return r
  })

  on('prompt.submit', async ($, e, next) => {
    const phrase = isOn('go-line') ? goOf(e.text) : null
    if (phrase) await update($, go, () => phrase)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    await refresh($)
    return r
  })

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const r = await next(e)
    if (/\bgit\b/.test(e.command)) await refresh($)
    return r
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const w = await read($, where)
    if (w === null) return next(e)
    const phrase = await read($, go)
    const { Box, Text, Button } = $.ui.resolve(e)

    if (w.alarm === 'backup') {
      return (
        <Box>
          <Text color="error" bold>
            ■ BACKUP REPO · {w.name} · itt nem dolgozunk: a munkapéldány {settings.workRoot}
          </Text>
        </Box>
      )
    }

    const parts: string[] = []
    if (w.alarm === 'norepo') parts.push(`${w.name} · nincs repo`)
    else {
      parts.push(w.name + (w.isWorktree ? ' (worktree)' : ''))
      parts.push(w.branch)
      if (w.ahead !== null && w.ahead > 0) parts.push(`↑${w.ahead} nem pusholt`)
      if (w.dirty > 0) parts.push(`${w.dirty} változás`)
    }
    if (phrase) parts.push(phrase)

    return (
      <Box>
        {w.alarm === 'copy' ? (
          <Text color="warning" bold>
            ▲ MÁSOLAT ·{' '}
          </Text>
        ) : null}
        <Text dimColor={w.alarm === ''}>{parts.join(' · ')} </Text>
        <Button key="refresh" label="↻" onPress={() => refresh($)} />
      </Box>
    )
  })
}
