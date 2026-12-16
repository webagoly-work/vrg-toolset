// `--open-claude <spec.json>` (Atelier, Dev Night 2026-12-16): the spec reader, the launch-once rule and claudeterm's launch / show.
// The page side (the session Lap with the terminal adopted into its centre) is checked in real Electron by shell/selftest/open-claude.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { readSpec, createLaunch } = require('../shell/lib/openclaude.js');
const { createClaudeTerm } = require('../shell/lib/claudeterm.js');

const ID = '7802917c-f0ca-4f6e-bda4-ae2a621ef964';
const CWD = path.resolve(__dirname, '..');
const spec = o => JSON.stringify({ format: 'vrg-open-claude', version: 1, cwd: CWD, ...o });

test('readSpec: a full spec becomes the argv claudeterm gets, --resume first', () => {
  const r = readSpec('\uFEFF' + spec({ resume: ID, account: 'A', title: 'Atelier',
    args: ['--settings', 'C:\\s\\settings.json', '-n', 'Atelier (szabas, Asztal)', '--remote-control', 'Atelier', '--permission-mode', 'auto',
      '--model', 'opus', '--effort', 'high', '--add-dir', 'C:\\s\\state'] }));
  assert.equal(r.ok, true, r.err);
  assert.deepEqual(r.spec.extraArgs, ['--resume', ID, '--settings', 'C:\\s\\settings.json', '-n', 'Atelier (szabas, Asztal)', '--remote-control', 'Atelier',
    '--permission-mode', 'auto', '--model', 'opus', '--effort', 'high', '--add-dir', 'C:\\s\\state']);
  assert.equal(r.spec.session, ID);
  assert.equal(r.spec.view, 'session-default');
  assert.equal(r.spec.title, 'Atelier');
  assert.equal(r.spec.account, 'A');
});

test('readSpec: --session-id for a new session, a plain pane with view ""', () => {
  const r = readSpec(spec({ sessionId: ID, view: '', prompt: 'hello' }));
  assert.equal(r.ok, true);
  assert.deepEqual(r.spec.extraArgs, ['--session-id', ID]);
  assert.equal(r.spec.view, '');
  assert.equal(r.spec.prompt, 'hello');
  assert.deepEqual(readSpec(spec({})).spec.extraArgs, []);
});

test('readSpec: refuses another format or version, unknown keys and bad fields', () => {
  const bad = (o, err) => assert.equal(readSpec(typeof o === 'string' ? o : JSON.stringify(o)).err, err, JSON.stringify(o));
  bad('nope', 'json');
  bad([], 'not-an-object');
  bad({ format: 'vrg-other', version: 1, cwd: CWD }, 'format');
  bad({ format: 'vrg-open-claude', version: 2, cwd: CWD }, 'version');
  bad({ format: 'vrg-open-claude', version: 1, cwd: CWD, exe: 'x' }, 'key:exe');
  bad({ format: 'vrg-open-claude', version: 1, cwd: 'relative\\dir' }, 'cwd');
  bad({ format: 'vrg-open-claude', version: 1, cwd: CWD, account: 'C' }, 'account');
  bad({ format: 'vrg-open-claude', version: 1, cwd: CWD, resume: 'not-a-uuid' }, 'resume');
  bad({ format: 'vrg-open-claude', version: 1, cwd: CWD, resume: ID, sessionId: ID }, 'resume+sessionId');
  bad({ format: 'vrg-open-claude', version: 1, cwd: CWD, view: '../x' }, 'view');
  bad({ format: 'vrg-open-claude', version: 1, cwd: CWD, title: 'x'.repeat(41) }, 'title');
  bad({ format: 'vrg-open-claude', version: 1, cwd: CWD, prompt: '' }, 'prompt');
});

test('readSpec: only the listed flags, each with a value; never bypassPermissions, never --resume through args', () => {
  const err = args => readSpec(spec({ args })).err;
  assert.equal(err(['--dangerously-skip-permissions']), 'flag:--dangerously-skip-permissions');
  assert.equal(err(['--resume', ID]), 'flag:--resume');
  assert.equal(err(['--model']), 'value:--model');
  assert.equal(err(['--model', '--effort', 'high']), 'value:--model');
  assert.equal(err(['--permission-mode', 'bypassPermissions']), 'value:--permission-mode');
  assert.equal(err(['--add-dir', 'C:\\a\nb']), 'value:--add-dir');
  assert.equal(err('x'), 'args');
  assert.equal(err(['opus']), 'flag:opus');
});

// a pty manager that only records what it was asked
function fakePty() {
  const h = { data: [], exit: [] }, opened = [];
  let n = 0;
  return {
    opened,
    open: (prof, cwd, o) => { opened.push({ prof, cwd, args: o.args }); return { term: 't' + (++n), title: prof }; },
    on: (t, cb) => h[t].push(cb),
    data: (term, data) => h.data.forEach(cb => cb({ term, data })),
    exit: term => h.exit.forEach(cb => cb({ term, code: 0 })),
  };
}

test('claudeterm: open({ launch }) puts launch on the event; show() sends a running terminal again with its replay, a gone one is refused', () => {
  const pty = fakePty(), events = [];
  const ct = createClaudeTerm({ pty, emit: (ns, type, d) => events.push([ns, type, d]), env: {}, repo: CWD });
  const r = ct.open({ account: 'A', cwd: CWD, extraArgs: ['--resume', ID], session: ID, launch: { view: 'session-default', session: ID, title: 'Atelier' } });
  assert.equal(r.term, 't1');
  assert.deepEqual(events[0], ['layout', 'open', { kind: 'term', term: 't1', prof: 'claude-a', launch: { view: 'session-default', session: ID, title: 'Atelier' } }]);
  assert.deepEqual(pty.opened[0], { prof: 'claude-a', cwd: CWD, args: ['--resume', ID] });
  pty.data('t1', 'hello ');
  pty.data('t1', 'world');
  assert.deepEqual(ct.show('t1', { view: 'session-default', session: ID, title: 'Atelier' }), { term: 't1' });
  assert.deepEqual(events[1][2], { kind: 'term', term: 't1', prof: 'claude-a', replay: 'hello world', launch: { view: 'session-default', session: ID, title: 'Atelier' } });
  assert.deepEqual(ct.linked(), [{ term: 't1', account: 'A', session: ID }]);
  pty.exit('t1');
  assert.equal(ct.show('t1').ok, false);
  // a bad launch is left off; the plain open is as before
  ct.open({ account: 'B', cwd: CWD, launch: { view: '../x' } });
  assert.deepEqual(events[2][2], { kind: 'term', term: 't2', prof: 'claude-b' });
});

test('createLaunch: off without a spec; the first take opens, later takes show the same terminal; never a second session', () => {
  const pty = fakePty(), events = [], logs = [];
  const ct = createClaudeTerm({ pty, emit: (ns, type, d) => events.push(d), env: {}, repo: CWD });
  const files = { 'spec.json': spec({ resume: ID, title: 'Atelier', args: ['--model', 'opus'] }), 'bad.json': spec({ args: ['--yolo'] }), 'nodir.json': spec({ cwd: path.join(CWD, 'no-such-dir') }) };
  const L = createLaunch({ claudeterm: ct, readFile: f => { if (!(f in files)) throw new Error('ENOENT'); return files[f]; }, isDir: d => fs.existsSync(d), log: (...a) => logs.push(a.join(' ')) });
  assert.deepEqual(L.take(), { ok: false, err: 'none' });
  assert.equal(L.load('missing.json').err, 'read');
  assert.equal(L.load('bad.json').err, 'flag:--yolo');
  assert.equal(L.load('nodir.json').err, 'cwd');
  assert.deepEqual(L.take(), { ok: false, err: 'none' }, 'a refused spec starts nothing');
  assert.equal(L.load('spec.json').ok, true);
  assert.deepEqual(L.take(), { ok: true, term: 't1' });
  assert.deepEqual(pty.opened, [{ prof: 'claude-a', cwd: CWD, args: ['--resume', ID, '--model', 'opus'] }]);
  assert.deepEqual(events[0].launch, { view: 'session-default', session: ID, title: 'Atelier' });
  assert.deepEqual(L.take(), { ok: true, term: 't1', again: true });
  assert.equal(pty.opened.length, 1, 'a second take never opens a second session');
  assert.equal(events[1].term, 't1');
  pty.exit('t1');
  assert.equal(L.take().err, 'gone');
  assert.equal(pty.opened.length, 1);
  assert.deepEqual(L.state(), { loaded: true, term: 't1', session: ID, view: 'session-default' });
});

test('wiring: main reads --open-claude only outside a selftest and serves layout.launch; the frame asks at boot', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'shell', 'main.js'), 'utf8');
  assert.match(main, /if \(!SELFTEST && argVal\('--open-claude'\)\)/);
  assert.match(main, /ipc\.register\('layout', 'launch', \{\}, async \(\) => launch\.take\(\)\)/);
  const frame = fs.readFileSync(path.join(__dirname, '..', 'page', 'frame.js'), 'utf8');
  assert.match(frame, /window\.VRGFrame\.launch = pullLaunch;[^\n]*\n\s*pullLaunch\(\);/);
  assert.match(frame, /m\.launch \? adoptLaunch\(m\)\.catch\([^)]*\)\) : adoptTerm\(m\)/);
  assert.match(frame, /async function pullLaunch\(\) \{[^}]*await sheetsReady\(\);/, 'the boot launch waits for the Lapok layer');
});
