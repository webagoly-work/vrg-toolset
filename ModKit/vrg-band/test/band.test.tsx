import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const BAND = {
  plugin: 'vrg-band',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const

type Git = Record<string, string | null>

// The engine's side: a session directory, a git that answers by its arguments, and a disk of one file.
function engine(on: On, cwd: string, git: Git, vrg = true) {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.cwd', () => ({ value: cwd }))
  on('fs.exists', (_, e) => ({ value: vrg && e.path.endsWith('launcher/vrg-menu.json') }))
  on('ui.toast', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    const key = e.argv.slice(1).join(' ')
    const out = Object.entries(git).find(([k]) => key.startsWith(k))?.[1]
    return { value: { exitCode: out == null ? 128 : 0, stdout: out ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
}

const MAIN: Git = {
  'rev-parse --is-bare-repository': 'false\n.git\n.git\n',
  'rev-parse --show-toplevel': '/vrg/Planner_VRG_U100\nmain\n',
  'rev-list --count @{u}..HEAD': '2\n',
  'status --porcelain': ' M a.js\n?? b.js\n',
}

for (const surface of ['terminal', 'desktop'] as const) {
  test(`the work root shows name, branch, unpushed, changes and the GO line (${surface})`, { options: { workRoot: '/vrg/Planner_VRG_U100' } }, async ($, on) => {
    engine(on, '/vrg/Planner_VRG_U100', MAIN)
    on('prompt.submit', (_, e) => ({ text: e.text }))
    await $.session.start({ cwd: '/vrg/Planner_VRG_U100', surface, isInteractive: true })
    await $.prompt.submit({ text: 'GO MOBILE folytasd' } as never)
    const ui = await $.ui.mount({ ...BAND, surface })
    const row = await ui.find({ type: 'Text', text: /Planner_VRG_U100/ })
    expect(row?.text).toMatch(/Planner_VRG_U100 · main · ↑2 nem pusholt · 2 változás · GO MOBILE/)
    expect(await ui.find({ type: 'Text', text: /MÁSOLAT/ })).toBeUndefined()
    await ui.unmount()
  })

  test(`a bare backup repo turns the band red (${surface})`, async ($, on) => {
    engine(on, '/x/Planner_VRG_U100.git', { 'rev-parse --is-bare-repository': 'true\n.\n.\n' })
    await $.session.start({ cwd: '/x/Planner_VRG_U100.git', surface, isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /BACKUP REPO/ }))?.text).toMatch(/Planner_VRG_U100\.git/)
    await ui.unmount()
  })

  test(`another VRG checkout is flagged as a copy (${surface})`, { options: { workRoot: '/vrg/Planner_VRG_U100' } }, async ($, on) => {
    engine(on, '/elsewhere/Planner_VRG_U100', { ...MAIN, 'rev-parse --show-toplevel': '/elsewhere/Planner_VRG_U100\nmain\n' })
    await $.session.start({ cwd: '/elsewhere/Planner_VRG_U100', surface, isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text', text: /MÁSOLAT/ })).toBeDefined()
    await ui.unmount()
  })
}

test('a worktree of the work root is not a copy', { options: { workRoot: '/vrg/Planner_VRG_U100' } }, async ($, on) => {
  engine(on, '/vrg/Planner_VRG_U100/.claude/worktrees/x', {
    ...MAIN,
    'rev-parse --is-bare-repository': 'false\n/vrg/Planner_VRG_U100/.git/worktrees/x\n/vrg/Planner_VRG_U100/.git\n',
    'rev-parse --show-toplevel': '/vrg/Planner_VRG_U100/.claude/worktrees/x\nwt/x\n',
  })
  await $.session.start({ cwd: '/vrg/Planner_VRG_U100/.claude/worktrees/x', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /MÁSOLAT/ })).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /worktree/ }))?.text).toMatch(/x \(worktree\) · wt\/x/)
  await ui.unmount()
})

test('outside any repo the band says so', async ($, on) => {
  engine(on, '/tmp/scratch', {}, false)
  await $.session.start({ cwd: '/tmp/scratch', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /nincs repo/ }))?.text).toMatch(/scratch · nincs repo/)
  await ui.unmount()
})

// Vezérlőmező P9: the mod's blocks (blocks.json). git-counts and go-line can be switched off; the alarms cannot.
test('blocks: git-counts and go-line off leave name and branch (the git here would give ↑2 and 2 changes)', { options: { workRoot: '/vrg/Planner_VRG_U100', off: 'git-counts, go-line, copy-alarm' } }, async ($, on) => {
  engine(on, '/vrg/Planner_VRG_U100', MAIN)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/vrg/Planner_VRG_U100', surface: 'terminal', isInteractive: true })
  await $.prompt.submit({ text: 'GO MOBILE folytasd' } as never)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const row = await ui.find({ type: 'Text', text: /Planner_VRG_U100/ })
  expect(row?.text).toMatch(/^Planner_VRG_U100 · main $/)
  await ui.unmount()
})

test('blocks: copy-alarm is locked, so a copy is still flagged with it in the off list', { options: { workRoot: '/vrg/Planner_VRG_U100', off: 'copy-alarm' } }, async ($, on) => {
  engine(on, '/other/Planner_VRG_U100', { ...MAIN, 'rev-parse --show-toplevel': '/other/Planner_VRG_U100\nmain\n' })
  await $.session.start({ cwd: '/other/Planner_VRG_U100', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /MÁSOLAT/ })).toBeDefined()
  await ui.unmount()
})
