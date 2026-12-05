// vrg-guard: the rules as pure functions. No `$`, no I/O: register.ts feeds them.
// Each rule comes from a line of the repo's CLAUDE.md; the comment names it.

/** A path for comparing: forward slashes, no trailing slash, lower case (Windows paths are case-blind). */
export const norm = (p: string): string =>
  p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()

/** True when `p` is `root` or lies beneath it. */
export const isUnder = (p: string, root: string): boolean => {
  const a = norm(p)
  const b = norm(root)
  return b !== '' && (a === b || a.startsWith(b + '/'))
}

/** The path relative to `root`, forward slashes, or null when it is not beneath it. */
export const relTo = (p: string, root: string): string | null => {
  if (!isUnder(p, root)) return null
  return p.replace(/\\/g, '/').slice(root.replace(/\\/g, '/').replace(/\/+$/, '').length).replace(/^\/+/, '')
}

const count = (text: string, re: RegExp): number => (text.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')) || []).length

// ---------------------------------------------------------------- CRLF
// CLAUDE.md: "Batch files must be written with CRLF line endings."

export const isBatch = (p: string): boolean => /\.(cmd|bat)$/i.test(p)

/** True when the text has a line feed without a carriage return before it. */
export const hasLoneLF = (t: string): boolean => /(^|[^\r])\n/.test(t)

export const toCRLF = (t: string): string => t.replace(/\r?\n/g, '\r\n')

// ---------------------------------------------------------------- ASCII in BOM-less PowerShell
// CLAUDE.md: "vrg-ui.ps1 must stay ASCII (Windows PowerShell 5.1 misreads accents in a BOM-less script)".
// The rule as checked: a .ps1 without a UTF-8 BOM must not GAIN non-ASCII characters.

export const BOM = '\uFEFF'
export const isPs1 = (p: string): boolean => /\.ps(m|d)?1$/i.test(p)
export const nonAsciiCount = (t: string): number => count(t, /[^\x00-\x7F]/)
export const firstNonAscii = (t: string): string | null => {
  const m = /[^\x00-\x7F]+/.exec(t)
  return m ? m[0] : null
}

/** Why a write to a .ps1 is refused, or null. `before` is the file as it is now ('' when new). */
export const ps1Problem = (before: string, after: string): string | null => {
  if (after.startsWith(BOM)) return null
  if (nonAsciiCount(after) <= nonAsciiCount(before)) return null
  return `non-ASCII text ("${firstNonAscii(after)}") in a BOM-less PowerShell script: Windows PowerShell 5.1 misreads it. Keep the script ASCII (Hungarian text belongs in the JSON's ui block).`
}

// ---------------------------------------------------------------- dead paths
// CLAUDE.md: "Older paths (H:\Dev-VRG-DE\..., H:\cwebuser\..., H:\_desktop\Git, Planner\apps\...) no longer resolve;
// do not write them into new files."

export const DEAD_PATHS: ReadonlyArray<{ re: RegExp; name: string; now: string }> = [
  { re: /H:[\\/]+Dev-VRG/i, name: 'H:\\Dev-VRG...', now: 'H:\\VRG\\Full\\...' },
  { re: /H:[\\/]+cwebuser/i, name: 'H:\\cwebuser...', now: 'H:\\VRG\\Full\\...' },
  { re: /H:[\\/]+_desktop[\\/]+Git/i, name: 'H:\\_desktop\\Git', now: 'H:\\VRG\\Full\\tools\\git' },
  { re: /Planner[\\/]+apps[\\/]/i, name: 'Planner\\apps\\', now: 'path.join(path.dirname(REPO), "tools", ...) / %REPO%\\..\\tools / {full}\\tools' },
]

/** Files allowed to name the old paths: history and the ignore list. */
export const deadPathExempt = (rel: string): boolean => /\.md$/i.test(rel) || /(^|\/)\.gitignore$/i.test(rel)

/** The dead paths `after` names more often than `before` did. */
export const newDeadPaths = (before: string, after: string): string[] =>
  DEAD_PATHS.filter(d => count(after, d.re) > count(before, d.re)).map(d => `${d.name} (now: ${d.now})`)

// ---------------------------------------------------------------- the bare backup repository
// CLAUDE.md: "H:\VRG\Backup\code\Planner_VRG_U100.git is the git backup remote, a bare repo, not a workspace."

/** True when a shell command moves its working directory into the backup folder. */
export const entersBackup = (command: string, backupRoot: string): boolean => {
  const targets = cdTargets(command)
  return targets.some(t => isUnder(fromGitBash(t), backupRoot))
}

/** Git Bash spells H:\x as /h/x. */
export const fromGitBash = (p: string): string => p.replace(/^\/([a-zA-Z])(\/|$)/, '$1:/')

/** The folders a command changes into (cd, pushd, Set-Location, sl, chdir), quotes taken off. */
export const cdTargets = (command: string): string[] => {
  const out: string[] = []
  const re = /(?:^|[;&|(\s])(?:cd|pushd|set-location|sl|chdir)(?:\s+-(?:Path|LiteralPath))?\s+("([^"]+)"|'([^']+)'|([^\s;&|)]+))/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(command))) out.push(m[2] ?? m[3] ?? m[4] ?? '')
  return out
}

// ---------------------------------------------------------------- the registry
// CLAUDE.md: "whenever a change touches what tools exist ... update launcher/vrg-menu.json ... and run node tools/check-start.js";
// "A new tool gets a catalog entry ... then node tools/check-catalog.js".

export const REGISTRY_CHECKS: Readonly<Record<string, string>> = {
  'launcher/vrg-menu.json': 'tools/check-start.js',
  'launcher/vrg-catalog.json': 'tools/check-catalog.js',
}

/** The check scripts a write to `rel` should run (both files feed both checks only through their own script). */
export const checksFor = (rel: string): string[] => {
  const r = rel.toLowerCase()
  return Object.keys(REGISTRY_CHECKS).filter(k => k === r).map(k => REGISTRY_CHECKS[k] ?? '')
}

// ---------------------------------------------------------------- commits
// launcher/vrg-git.ps1's VgBlocked, the same lists: secret-looking names or contents, files over 5 MB stop a commit.

export const SECRET_NAMES: ReadonlyArray<RegExp> = [
  /\.(pem|key|pfx|p12|kdbx|ppk)$/i,
  /(^|\/)\.env(\.[^/]*)?$/i,
  /(^|\/)\.?credentials[^/]*\.json$/i,
  /(^|\/)id_(rsa|dsa|ecdsa|ed25519)$/i,
  /(^|\/)\.(npmrc|netrc|git-credentials)$/i,
  /(^|\/)secrets?\.[^/]*$/i,
]
export const HARMLESS = /\.(example|sample|template|dist)$/i
export const SECRET_TEXT =
  /(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk-ant-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/
export const MAX_BYTES = 5 * 1024 * 1024

export const secretName = (rel: string): boolean => {
  const p = rel.replace(/\\/g, '/')
  return !HARMLESS.test(p) && SECRET_NAMES.some(re => re.test(p))
}

/** What a shell command does to git: commits, and whether it stages everything on the way. */
export const gitIntent = (command: string): { commits: boolean; stagesAll: boolean } => {
  const c = command.replace(/\s+/g, ' ')
  const commits = /\bgit( -C \S+)? commit\b/.test(c)
  const stagesAll = /\bgit( -C \S+)? add( \S+)* (-A|--all|\.)( |$|;|&)/.test(c) || /\bgit( -C \S+)? commit( \S+)* (-a|--all|-[a-zA-Z]*a[a-zA-Z]*)\b/.test(c)
  return { commits, stagesAll }
}

/** The names `git status --porcelain=v1 -z` lists (the new name of a rename). */
export const porcelainNames = (z: string): string[] => {
  const parts = z.split('\0').filter(Boolean)
  const out: string[] = []
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i] ?? ''
    const xy = p.slice(0, 2)
    out.push(p.slice(3))
    if (xy[0] === 'R' || xy[0] === 'C') i++ // the old name follows
  }
  return out
}

// ---------------------------------------------------------------- moving folders
// CLAUDE.md: "a shell whose current directory is inside the folder holds one too (so never cd the Bash tool into a
// folder that is about to move). Attempt the operation and treat its failure as the authority."

/** Absolute Windows-style paths a move/rename command names that hold `cwd` (the shell would hold a handle). */
export const movesAncestorOf = (command: string, cwd: string): string[] => {
  if (!/\b(Move-Item|Rename-Item|mv|move|ren|rename|robocopy)\b/i.test(command)) return []
  const paths = command.match(/[A-Za-z]:[\\/][^"'\s;|&]*/g) || []
  return paths.filter(p => isUnder(cwd, p))
}

// ---------------------------------------------------------------- the launch pack's fence (Vezérlőmező P8)
// A session the Vezérlőmező launched carries VRG_FENCE = its <ticket>.fence.json (vrg-fence v1): the folders it may write and
// the commands it may not run. The settings' permissions.deny holds the same commands in Claude Code itself; the writable part
// is held only here.

export type Fence = { pack: string; writable: string[]; deny: string[] }

/** The fence file's text → the fence, or null when it is not a vrg-fence v1 (a stranger format is never guessed at). */
export const fenceOf = (text: string): Fence | null => {
  let o: unknown
  try {
    o = JSON.parse(text)
  } catch {
    return null
  }
  const f = o as { format?: unknown; version?: unknown; pack?: unknown; writable?: unknown; deny?: unknown }
  if (!f || f.format !== 'vrg-fence' || f.version !== 1) return null
  const strs = (v: unknown): string[] | null => (Array.isArray(v) && v.every(x => typeof x === 'string') ? (v as string[]) : null)
  const writable = strs(f.writable)
  const deny = strs(f.deny)
  if (!writable || !deny) return null
  return { pack: typeof f.pack === 'string' ? f.pack : '', writable, deny }
}

/** The folders a write may land in that `p` is not beneath; null when `p` is inside one of `roots`. */
export const outsideFence = (p: string, roots: string[]): boolean => !roots.some(r => isUnder(fromGitBash(p), r))

/** A deny pattern as a regular expression: `*` is any text, the rest literal; the whole command segment must match. */
export const denyRe = (pattern: string): RegExp =>
  new RegExp('^' + pattern.trim().replace(/\s+/g, ' ').split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$')

/** The simple commands of a command line: split at && || ; | and line breaks, leading VAR=value words and `&` taken off. */
export const commandSegments = (command: string): string[] =>
  command
    .split(/&&|\|\||[;\n|]/)
    .map(s => s.trim().replace(/^&\s*/, '').replace(/^(?:[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|\S*)\s+)+/, '').replace(/\s+/g, ' '))
    .filter(Boolean)

/** The first deny pattern a command line runs into, or null. */
export const deniedBy = (command: string, deny: string[]): string | null => {
  const segs = commandSegments(command)
  for (const d of deny) {
    const re = denyRe(d)
    if (segs.some(s => re.test(s))) return d
  }
  return null
}

// ---------------------------------------------------------------- blocks (Vezérlőmező P8, ModKit/vrg-guard/blocks.json)
// Every rule above is a block with a stable id. The option `off` (a comma list) switches unlocked blocks off for one session;
// locked ones (against loss and leaks) and unknown ids are ignored.

export const BLOCK_IDS = ['ps1-ascii', 'crlf', 'dead-paths', 'backup-cd', 'commit-secrets', 'registry-checks', 'move-warn', 'fence'] as const
export type BlockId = (typeof BLOCK_IDS)[number]
export const LOCKED: ReadonlySet<string> = new Set(['backup-cd', 'commit-secrets', 'fence'])

/** The option's text → the blocks that are off (known and unlocked only). */
export const offBlocks = (raw: unknown): Set<BlockId> =>
  new Set(
    String(raw ?? '')
      .split(/[\s,;]+/)
      .filter((id): id is BlockId => (BLOCK_IDS as readonly string[]).includes(id) && !LOCKED.has(id)),
  )
