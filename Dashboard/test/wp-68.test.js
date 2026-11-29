// WP-68: the Kokpit's Path view. The model (PromptHarness/path.js) has its own tests (PromptHarness/test/path.test.js); here: the env
// reader on fixture settings files (hook names, never a command or a path; the start mode; project hooks only in the repo), the IPC
// channel and preload, the scripts on the frame page, and the Vezérlő's compact path (read-only: a click only opens the Kokpit).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { readEnv, hookName, UNKNOWN } = require('../../PromptHarness/env.js');

const DASH = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(DASH, f), 'utf8');

test('hook names: the script\'s folder and name, never the command or a path', () => {
  assert.equal(hookName('node "H:\\VRG\\Full\\Planner_VRG_U100\\Prefilter\\hook.js"'), 'Prefilter/hook');
  assert.equal(hookName('node /home/x/repo/Stack/hook.js start'), 'Stack/hook');
  assert.equal(hookName('powershell -File C:\\Users\\me\\worklines.ps1'), 'me/worklines');
  assert.equal(hookName('worklines.ps1'), 'worklines');
  assert.equal(hookName('C:\\tools\\notify.exe --x'), 'notify');
  for (const c of ['node "H:\\a b\\c.js"', 'x', '']) assert.ok(!/[\\:]/.test(hookName(c)), c);
});

test('readEnv: user hooks run everywhere, project hooks only in the repo; local beats project beats user for the start mode', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wp68-'));
  const w = (n, j) => { const f = path.join(dir, n); fs.writeFileSync(f, typeof j === 'string' ? j : JSON.stringify(j)); return f; };
  const user = w('user.json', { permissions: { defaultMode: 'acceptEdits' }, hooks: { UserPromptSubmit: [{ hooks: [{ type: 'command', command: 'node "H:\\VRG\\Full\\Planner_VRG_U100\\Prefilter\\hook.js"' }] }] } });
  const proj = w('proj.json', { hooks: { SessionStart: [{ matcher: 'startup', hooks: [{ type: 'command', command: 'node Stack/hook.js start' }] }], Stop: [{ hooks: [{ type: 'command', command: 'node Stack/hook.js stop' }] }] } });
  const local = w('local.json', '\uFEFF' + JSON.stringify({ permissions: { defaultMode: 'plan' } }));
  const bad = w('bad.json', '{ not json');
  const r = readEnv({ user: [user], project: [proj, local, bad, path.join(dir, 'missing.json')], accounts: [{ id: 'A', dir }, { id: 'B', dir: path.join(dir, 'nope') }], account: 'A' });
  assert.deepEqual(r.hooks, [{ event: 'UserPromptSubmit', name: 'Prefilter/hook', scope: 'user' }, { event: 'SessionStart', name: 'Stack/hook', scope: 'project' }, { event: 'Stop', name: 'Stack/hook', scope: 'project' }]);
  assert.deepEqual(r.mode, { repo: 'plan', free: 'acceptEdits' });
  assert.deepEqual(r.accounts, ['A']);
  assert.equal(r.account, 'A');
  assert.ok(!/H:|\\\\|"node/.test(JSON.stringify(r)), 'no path or command in the reply');
  // the real settings.local.json shape: command = the interpreter only, the script in args (both Stop hooks must stay apart)
  const argsF = w('args.json', { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'H:/VRG/Full/tools/node/node.exe', args: ['H:/VRG/Full/Planner_VRG_U100/Console/tools/trace-hook.js'] }] }, { hooks: [{ type: 'command', command: 'H:/VRG/Full/tools/node/node.exe', args: ['H:/VRG/Full/Planner_VRG_U100/Stack/hook.js', 'stop'] }] }] } });
  const ra = readEnv({ project: [argsF] });
  assert.deepEqual(ra.hooks.map(h => h.name), ['tools/trace-hook', 'Stack/hook']);
  assert.ok(!/H:|node\.exe/.test(JSON.stringify(ra)), 'no path or interpreter in the reply');
  assert.deepEqual(readEnv({}).mode, { repo: 'default', free: 'default' });
  assert.deepEqual(UNKNOWN, { hooks: null, mode: null, accounts: null, account: null });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('readEnv: a hook written as command + args is named by its script (the settings on H: use this form)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wp68-'));
  const f = path.join(dir, 'local.json');
  fs.writeFileSync(f, JSON.stringify({ hooks: {
    UserPromptSubmit: [{ hooks: [{ type: 'command', command: 'H:/VRG/Full/tools/node/node.exe', args: ['H:/VRG/Full/Planner_VRG_U100/Prefilter/hook.js'] }] }],
    SessionStart: [{ hooks: [{ type: 'command', command: 'node', args: ['H:\\VRG\\Full\\Planner_VRG_U100\\Stack\\hook.js', 'start'] }] }],
    Stop: [{ hooks: [{ type: 'command', command: 'node.exe', args: ['C:/Users/me/a b/Console/tools/trace-hook.js'] }] }] } }));
  const r = readEnv({ project: [f] });
  assert.deepEqual(r.hooks.map(h => h.event + ':' + h.name), ['UserPromptSubmit:Prefilter/hook', 'SessionStart:Stack/hook', 'Stop:tools/trace-hook']);
  assert.ok(!/H:|\\|node/.test(JSON.stringify(r.hooks)), 'no path or command');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('wiring: kokpit.env in main and preload, the scripts in order, the Kokpit gets analyze / env, the compact path in section 1', () => {
  const html = read('page/vrg-desktop.html'), src = read('page/panes/controller.js'), main = read('shell/main.js'), pre = read('shell/preload.js');
  const i = s => html.indexOf(s);
  assert.ok(i('fenyjel/icons.js') > 0 && i('fenyjel/icons.js') < i('PromptHarness/path.js'));
  assert.ok(i('PromptHarness/engine.js') < i('PromptHarness/path.js') && i('PromptHarness/path.js') < i('PromptHarness/pathview.js') && i('PromptHarness/pathview.js') < i('PromptHarness/cockpit.js'));
  assert.match(main, /ipc\.register\('kokpit', 'env', \{ account: types\.enum\('A', 'B'\) \}/);
  assert.match(main, /kokpitEnv\.readEnv\(\{ user: \[path\.join\(dir, 'settings\.json'\)\]/);
  assert.match(pre, /kokpit: \{ env: account => call\('kokpit', 'env'/);
  assert.match(src, /analyze: this\.vrg && this\.vrg\.gate \? text => this\.vrg\.gate\.analyze\(/);
  assert.match(src, /env: this\.vrg && this\.vrg\.kokpit \? \(\) => this\.kokpitEnv\(\) : undefined/);
  assert.match(src, /V\.render\(this\.pathEl, P\.path\(ws, this\.preview, this\.env\), \{ compact: true \}\)/);
  assert.match(src, /const show = !!\(ws && ws\.ui\.path && P && V && !this\.kp\)/);
  assert.match(src, /this\.pathEl\.onclick = \(\) => this\.openKokpit\(\)/);
  for (const f of ['path.js', 'pathview.js', 'env.js']) assert.ok(fs.existsSync(path.join(DASH, '..', 'PromptHarness', f)), f);
  assert.ok(fs.existsSync(path.join(DASH, 'shell', 'selftest', 'wp-68.js')));
});

test('the view keeps the frame page\'s rules: no fetch, no HTML strings, no window.prompt; colours only from tokens', () => {
  const v = fs.readFileSync(path.join(DASH, '..', 'PromptHarness', 'pathview.js'), 'utf8');
  const ck = fs.readFileSync(path.join(DASH, '..', 'PromptHarness', 'cockpit.js'), 'utf8');
  for (const s of [v, ck]) { assert.ok(!/\bfetch\(/.test(s)); assert.ok(!/innerHTML\s*=\s*([^'\s]|'[^'])/.test(s)); assert.ok(!/window\.prompt\(/.test(s)); }
  const css = fs.readFileSync(path.join(DASH, '..', 'PromptHarness', 'cockpit.css'), 'utf8');
  const part = css.slice(css.indexOf('the Path view (WP-68)'));
  const hex = (part.match(/#[0-9a-f]{3,6}\b/gi) || []);
  const fallbacks = (part.match(/var\(--mv-[a-z-]+, #[0-9a-f]{3,6}\)/gi) || []).length;
  assert.equal(hex.length, fallbacks, 'a hex colour outside a --mv-* fallback: ' + hex.join(' '));
});
