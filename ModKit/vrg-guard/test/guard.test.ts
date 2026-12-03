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
