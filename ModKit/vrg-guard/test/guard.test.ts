import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

// The hooks here stand for the engine: a tiny disk and a git that answer the guard's calls.
// A POSIX root: on Linux the engine resolves H:/... as a relative path.
const ROOT = '/vrg/Full/Planner_VRG_U100'

type World = {
  files: Record<string, string>
  staged?: string[]
  ran: string[][]
  written: Record<string, string>
  tools: string[]
}

function world(on: On, files: Record<string, string>, staged: string[] = []): World {
  const w: World = { files: { [`${ROOT}/launcher/vrg-menu.json`]: '{}', ...files }, staged, ran: [], written: {}, tools: [] }
  const norm = (p: string) => p.replace(/\\/g, '/')
  on('session.cwd', () => ({ value: ROOT }))
  on('fs.exists', (_, e) => ({ value: norm(e.path) in w.files }))
  on('fs.read', (_, e) => {
    const t = w.files[norm(e.path)]
    if (t === undefined) throw new Error(`no ${e.path}`)
    return { value: t }
  })
  on('fs.write', (_, e) => {
    w.written[norm(e.path)] = e.text
    w.files[norm(e.path)] = e.text
    return { value: undefined }
  })
  on('fs.stat', (_, e) => ({
    value: { kind: 'file', size: (w.files[norm(e.path)] ?? '').length, mtimeMs: 0, isLink: false, version: 1 },
  }))
  on('process.run', (_, e) => {
    w.ran.push([...e.argv])
    const a = e.argv.join(' ')
    let stdout = ''
    if (a.includes('rev-parse --show-toplevel')) stdout = ROOT + '\n'
    else if (a.includes('diff --cached --name-only')) stdout = w.staged!.map(n => n + '\0').join('')
    else if (a.includes('status --porcelain')) stdout = ''
    else if (a.includes('check-start.js')) stdout = 'check-start: 0 problems'
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  // The tool itself: a Write lands on the tiny disk.
  on('tool.call', (_, e) => {
    w.tools.push(e.tool)
    if (e.tool === 'Write') w.files[e.file_path.replace(/\\/g, '/')] = e.content
    return { result: {} }
  })
  return w
}

test('a BOM-less .ps1 may not gain accents; with a BOM it may', async ($, on) => {
  const w = world(on, {})
  const bad = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/launcher/x.ps1`, content: 'Write-Host "Kész"\n' })
  expect(bad.deny).toBeDefined()
  expect(String(bad.deny)).toMatch(/BOM-less PowerShell/)
  expect(w.tools).toEqual([])

  const ok = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/launcher/y.ps1`, content: '\uFEFFWrite-Host "Kész"\n' })
  expect(ok.deny).toBeUndefined()
  expect(w.tools).toEqual(['Write'])
})

test('an accent already in a .ps1 comment does not block an ASCII edit', async ($, on) => {
  const w = world(on, { [`${ROOT}/launcher/vrg-ui.ps1`]: '# main · 145 mod.\n$a = 1\n' })
  const r = await $.tool.call({ tool: 'Edit', file_path: `${ROOT}/launcher/vrg-ui.ps1`, old_string: '$a = 1', new_string: '$a = 2' })
  expect(r.deny).toBeUndefined()
  expect(w.tools).toEqual(['Edit'])
})

test('a .cmd written with LF is rewritten with CRLF, and Claude is told', async ($, on) => {
  const w = world(on, {})
  const r = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/launcher/go.cmd`, content: '@echo off\necho hi\n' })
  expect(w.written[`${ROOT}/launcher/go.cmd`]).toBe('@echo off\r\necho hi\r\n')
  expect((r.context ?? []).join(' ')).toMatch(/CRLF/)
})

test('a dead H: path is refused in code, allowed in Markdown and where it already stood', async ($, on) => {
  const w = world(on, { [`${ROOT}/tools/old.js`]: "const A = 'H:\\\\Dev-VRG\\\\x'\nconst B = 1\n" })
  const bad = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/tools/new.js`, content: "const p = 'H:\\\\cwebuser\\\\x'\n" })
  expect(bad.deny).toBeDefined()
  expect(String(bad.deny)).toMatch(/cwebuser/)

  const md = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/docs/history.md`, content: 'Once at H:\\cwebuser\\x.\n' })
  expect(md.deny).toBeUndefined()

  const kept = await $.tool.call({ tool: 'Edit', file_path: `${ROOT}/tools/old.js`, old_string: 'const B = 1', new_string: 'const B = 2' })
  expect(kept.deny).toBeUndefined()
  expect(w.tools).toEqual(['Write', 'Edit'])
})

test('a cd into the backup repos is refused, in either spelling', async ($, on) => {
  world(on, {})
  const a = await $.tool.call({ tool: 'Bash', command: 'cd /h/VRG/Backup/code/Planner_VRG_U100.git && git log -1' })
  expect(a.deny).toBeDefined()
  const b = await $.tool.call({ tool: 'Bash', command: 'Set-Location "H:\\VRG\\Backup\\code\\Planner_VRG_U100.git"' })
  expect(b.deny).toBeDefined()
  const c = await $.tool.call({ tool: 'Bash', command: 'git -C H:/VRG/Backup/code/Planner_VRG_U100.git log -1' })
  expect(c.deny).toBeUndefined()
})

test('a commit carrying a secret-looking file or a token is refused', async ($, on) => {
  const w = world(on, { [`${ROOT}/a.txt`]: 'fine', [`${ROOT}/b.js`]: 'const k = "ghp_' + 'a'.repeat(36) + '"' }, ['.env'])
  const r = await $.tool.call({ tool: 'Bash', command: 'git commit -m "x"' })
  expect(r.deny).toBeDefined()
  expect(String(r.deny)).toMatch(/\.env/)

  w.staged = ['a.txt', 'b.js']
  const t = await $.tool.call({ tool: 'Bash', command: 'git commit -m "x"' })
  expect(String(t.deny)).toMatch(/b\.js \(a token/)

  w.staged = ['a.txt', '.env.example']
  const ok = await $.tool.call({ tool: 'Bash', command: 'git commit -m "x"' })
  expect(ok.deny).toBeUndefined()
})

test('an edit of vrg-menu.json runs check-start.js and hands Claude the result', async ($, on) => {
  const w = world(on, {})
  const r = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/launcher/vrg-menu.json`, content: '{ "start": {} }' })
  expect(w.ran.some(a => a.join(' ').includes('tools/check-start.js'))).toBe(true)
  expect((r.context ?? []).join(' ')).toMatch(/check-start: 0 problems/)
})

test('outside a VRG checkout the repo rules stand aside', async ($, on) => {
  const w = world(on, {})
  delete w.files[`${ROOT}/launcher/vrg-menu.json`]
  const r = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/x.ps1`, content: 'Write-Host "Kész"\n' })
  expect(r.deny).toBeUndefined()
})

// ------------------------------------------------------------ the launch pack's fence (Vezérlőmező P8)
const FENCE = '/vrg/Full/control/tickets/20261204-101500-abcd.fence.json'
function fenced(on: On, fence: unknown, files: Record<string, string> = {}): World {
  const w = world(on, { [FENCE]: typeof fence === 'string' ? fence : JSON.stringify(fence), ...files })
  const env: Record<string, string> = { VRG_FENCE: FENCE, TEMP: '/tmp/vrg' }
  on('env.get', (_, e) => ({ value: env[e.name] }))
  return w
}
const FENCE_OK = { format: 'vrg-fence', version: 1, ticket: '20261204-101500-abcd', pack: 'go-mobile', writable: [`${ROOT}/.claude/worktrees/m16`], deny: ['git push*', 'gh *'] }

test('fence: a write outside the writable folders is refused; inside, and in the temp folder, it goes on', async ($, on) => {
  const w = fenced(on, FENCE_OK)
  const out = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/Mobile/x.txt`, content: 'x' })
  expect(String(out.deny)).toMatch(/outside the fence of the launch pack "go-mobile"/)
  const twin = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/.claude/worktrees/m16x/a.txt`, content: 'x' })
  expect(twin.deny).toBeDefined()   // a sibling folder whose name only starts the same is outside
  const inside = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/.claude/worktrees/m16/Mobile/a.txt`, content: 'x' })
  expect(inside.deny).toBeUndefined()
  const tmp = await $.tool.call({ tool: 'Write', file_path: '/tmp/vrg/scratch.txt', content: 'x' })
  expect(tmp.deny).toBeUndefined()
  const nb = await $.tool.call({ tool: 'NotebookEdit', notebook_path: `${ROOT}/x.ipynb`, new_source: 'x' })
  expect(nb.deny).toBeDefined()
  expect(w.tools).toEqual(['Write', 'Write'])
})

test('fence: a denied command is refused in any segment of the line; the rest runs', async ($, on) => {
  const w = fenced(on, FENCE_OK)
  for (const c of ['git push origin main', 'cd x && git push', 'npm test; gh pr create', 'GIT_TRACE=1 git push'])
    expect(String((await $.tool.call({ tool: 'Bash', command: c })).deny)).toMatch(/forbids "(git push\*|gh \*)"/)
  const ok = await $.tool.call({ tool: 'Bash', command: 'git status && git log -1 --format=%s' })
  expect(ok.deny).toBeUndefined()
  const near = await $.tool.call({ tool: 'Bash', command: 'echo git push' })
  expect(near.deny).toBeUndefined()
  expect(w.tools).toEqual(['Bash', 'Bash'])
})

test('fence: a read-only pack refuses every write but the temp folder; a broken fence file fails closed for writes', async ($, on) => {
  fenced(on, { ...FENCE_OK, writable: [] })
  const ro = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/a.txt`, content: 'x' })
  expect(String(ro.deny)).toMatch(/read-only/)
  expect((await $.tool.call({ tool: 'Write', file_path: '/tmp/vrg/a.txt', content: 'x' })).deny).toBeUndefined()
})

test('fence: a fence file that is not a vrg-fence v1 refuses writes and says why; commands are left to Claude Code', async ($, on) => {
  fenced(on, { format: 'vrg-fence', version: 2, writable: [], deny: [] })
  const r = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/.claude/worktrees/m16/a.txt`, content: 'x' })
  expect(String(r.deny)).toMatch(/not a vrg-fence v1/)
  expect((await $.tool.call({ tool: 'Bash', command: 'git push' })).deny).toBeUndefined()
})

test('no VRG_FENCE: no fence (the earlier rules alone)', async ($, on) => {
  const w = world(on, {})
  on('env.get', () => ({ value: undefined }))
  const r = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/anywhere/a.txt`, content: 'x' })
  expect(r.deny).toBeUndefined()
  expect((await $.tool.call({ tool: 'Bash', command: 'git push' })).deny).toBeUndefined()
  expect(w.tools).toEqual(['Write', 'Bash'])
})

// ------------------------------------------------------------ blocks: the option `off` (Vezérlőmező P8)
test('blocks: off = crlf,move-warn,registry-checks switches those off; locked ones in the list stay on', { options: { off: 'crlf, registry-checks,backup-cd,commit-secrets,nonsense' } }, async ($, on) => {
  const w = world(on, {}, ['.env'])
  await $.tool.call({ tool: 'Write', file_path: `${ROOT}/launcher/go.cmd`, content: '@echo off\necho hi\n' })
  expect(w.written[`${ROOT}/launcher/go.cmd`]).toBeUndefined()   // crlf off: the LF file is left as written
  await $.tool.call({ tool: 'Write', file_path: `${ROOT}/launcher/vrg-menu.json`, content: '{}' })
  expect(w.ran.some(a => a.join(' ').includes('check-start.js'))).toBe(false)
  expect((await $.tool.call({ tool: 'Bash', command: 'cd /h/VRG/Backup/code/x.git' })).deny).toBeDefined()   // locked
  expect(String((await $.tool.call({ tool: 'Bash', command: 'git commit -m x' })).deny)).toMatch(/\.env/)   // locked
  const ps = await $.tool.call({ tool: 'Write', file_path: `${ROOT}/launcher/x.ps1`, content: 'Write-Host "Kész"\n' })
  expect(ps.deny).toBeDefined()   // not in the list: still on
})

test('blocks: off = ps1-ascii,dead-paths lets those writes through', { options: { off: 'ps1-ascii,dead-paths' } }, async ($, on) => {
  const w = world(on, {})
  expect((await $.tool.call({ tool: 'Write', file_path: `${ROOT}/launcher/x.ps1`, content: 'Write-Host "Kész"\n' })).deny).toBeUndefined()
  expect((await $.tool.call({ tool: 'Write', file_path: `${ROOT}/tools/n.js`, content: "const p = 'H:\\\\cwebuser\\\\x'\n" })).deny).toBeUndefined()
  expect(w.tools).toEqual(['Write', 'Write'])
})

test('blocks: off = fence is ignored (locked): the pack\'s fence holds', { options: { off: 'fence' } }, async ($, on) => {
  fenced(on, FENCE_OK)
  expect((await $.tool.call({ tool: 'Write', file_path: `${ROOT}/Mobile/x.txt`, content: 'x' })).deny).toBeDefined()
})
