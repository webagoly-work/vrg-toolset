// economy.test.js - the night's spending rules (economy.js / economy.json): the rules file, the profile per part,
// the usage windows and the budget gate, the environment and the denied-shapes count.
//   node tools/night/test/economy.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const E = require('../economy.js');

let n = 0, fails = 0;
function t(name, fn) {
  n++;
  try { fn(); console.log('  ok    ' + name); } catch (x) { fails++; console.log('  FAIL  ' + name + '\n        ' + x.message); }
}
const at = s => E.parseLocal(s);
const eco = E.load();
const clone = () => JSON.parse(JSON.stringify(eco));

console.log('rules file');
t('economy.json loads and validates', () => assert.deepStrictEqual(E.validate(eco), []));
t('an unknown format is refused', () => assert.match(E.validate(Object.assign(clone(), { format: 'x' }))[0], /unknown format/));
t('an unknown version is refused', () => assert.match(E.validate(Object.assign(clone(), { version: 2 }))[0], /version 2/));
t('a profile name that does not exist is reported', () => {
  const e = clone(); e.assign.quality.parts.launcher = 'nope';
  assert.ok(E.validate(e).some(s => /assign\.quality\.parts\.launcher: no profile 'nope'/.test(s)));
});
t('a bad effort is reported', () => { const e = clone(); e.profiles['opus-high'].effort = 'huge'; assert.ok(E.validate(e).some(s => /effort/.test(s))); });
t('every part named in assign is a real part', () => {
  const parts = require('../parts.json').parts.map(p => p.id);
  for (const role of ['quality', 'observer']) for (const id of Object.keys(eco.assign[role].parts)) assert.ok(parts.includes(id), id);
});

console.log('profile per part (VM-19)');
t('a quality part runs on Opus high, capped at $9', () => assert.deepStrictEqual(E.profile(eco, 'quality', 'planner-src', { part: true }), { name: 'opus-high', model: 'opus', effort: 'high', maxBudgetUsd: 9 }));
t('a small folder runs on Sonnet, capped at $5', () => assert.strictEqual(E.profile(eco, 'quality', 'launcher', { part: true }).name, 'sonnet-high'));
t('the catch-up runs on Sonnet', () => assert.strictEqual(E.profile(eco, 'quality', 'catchup').model, 'sonnet'));
t('the closing summary is capped at $8', () => assert.strictEqual(E.profile(eco, 'quality', 'summary').maxBudgetUsd, 8));
t('the observer runs on Sonnet medium', () => assert.deepStrictEqual(E.profile(eco, 'observer', 'inventory', { part: true }), { name: 'sonnet-medium', model: 'sonnet', effort: 'medium', maxBudgetUsd: 5 }));
t('a part id in assign.parts does not hit a non-part item', () => {
  const e = clone(); e.assign.quality.parts.catchup = 'opus-high';
  assert.strictEqual(E.profile(e, 'quality', 'catchup').name, 'sonnet-high');
});
t('a profile named in parts.json wins', () => assert.strictEqual(E.profile(eco, 'quality', 'planner-src', { part: true, partProfile: 'sonnet-high' }).name, 'sonnet-high'));
t('an unknown parts.json profile falls back', () => assert.strictEqual(E.profile(eco, 'quality', 'planner-src', { part: true, partProfile: 'gone' }).name, 'opus-high'));

console.log('usage windows');
const win = s => { const w = E.windowAt(eco, at(s)); return E.fmt(w.start).slice(5, 16) + ' .. ' + E.fmt(w.end).slice(5, 16); };
t('22:30 is in 21:00-02:00', () => assert.strictEqual(win('2026-12-03T22:30'), '12-03T21:00 .. 12-04T02:00'));
t('01:59 next day is still in it', () => assert.strictEqual(win('2026-12-04T01:59'), '12-03T21:00 .. 12-04T02:00'));
t('02:00 opens 02:00-07:00', () => assert.strictEqual(win('2026-12-04T02:00'), '12-04T02:00 .. 12-04T07:00'));
t('07:10 is in the morning window 07:00-12:00', () => assert.strictEqual(win('2026-12-04T07:10'), '12-04T07:00 .. 12-04T12:00'));
t('20:00 belongs to the previous anchor', () => assert.strictEqual(win('2026-12-04T20:00'), '12-04T17:00 .. 12-04T22:00'));

console.log('budget gate (VM-18)');
const L = rows => E.readLedger('# vrg-night-spend v1\n' + rows.map(r => r.join('\t')).join('\n'));
t('an empty ledger lets a run start', () => { const g = E.gate(eco, [], at('2026-12-03T22:00')); assert.strictEqual(g.go, true); assert.strictEqual(g.windowSpent, 0); });
t('the window budget holds a part until the next window', () => {
  const rows = []; for (let i = 0; i < 12; i++) rows.push(['2026-12-03T2' + (1 + Math.floor(i / 6)) + ':' + String((i % 6) * 9 + 1).padStart(2, '0') + ':00', 'quality', 'p' + i, '5.10']);
  const g = E.gate(eco, L(rows), at('2026-12-04T01:30'));
  assert.strictEqual(g.go, false); assert.match(g.reason, /window budget/); assert.strictEqual(g.waitMin, 31);
});
t('the hourly pace holds a part until runs drop out of the hour', () => {
  const g = E.gate(eco, L([['2026-12-03T22:10:00', 'quality', 'a', '5'], ['2026-12-03T22:20:00', 'observer', 'b', '4'], ['2026-12-03T22:40:00', 'quality', 'c', '4']]), at('2026-12-03T22:50'));
  assert.strictEqual(g.go, false); assert.match(g.reason, /hourly/); assert.strictEqual(g.hourSpent, 13);
  assert.strictEqual(g.waitMin, 21);   // 22:10 + 60 min = 23:10 -> 20 min, +1
});
t('a closing run is never held back', () => {
  const g = E.gate(eco, L([['2026-12-04T06:00:00', 'quality', 'a', '70']]), at('2026-12-04T06:30'), { final: true });
  assert.strictEqual(g.go, true); assert.strictEqual(g.windowSpent, 70);
});
t('a wait is capped at maxWaitMin (the driver asks again)', () => {
  const g = E.gate(eco, L([['2026-12-03T21:05:00', 'quality', 'a', '61']]), at('2026-12-03T21:30'));
  assert.strictEqual(g.waitMin, eco.budget.maxWaitMin);
});
t('spend from the previous window does not count', () => {
  const g = E.gate(eco, L([['2026-12-04T01:50:00', 'quality', 'a', '59'], ['2026-12-04T01:55:00', 'quality', 'b', '5']]), at('2026-12-04T03:10'));
  assert.strictEqual(g.go, true); assert.strictEqual(g.windowSpent, 0);
});
t('bad ledger lines are skipped', () => assert.strictEqual(E.readLedger('x\ty\n2026-12-03T22:00:00\tquality\ta\tnope\n2026-12-03T22:00:00\tquality\ta\t1.5').length, 1));

console.log('environment and allow-list (VM-20)');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-eco-'));
t('the JDK environment applies when the JDK is there', () => {
  fs.mkdirSync(path.join(tmp, 'tools', 'jdk-21'), { recursive: true });
  const full = tmp; const c = E.config(eco, 'quality', full);
  assert.strictEqual(c.env.JAVA_TOOL_OPTIONS, '-Djavax.net.ssl.trustStoreType=Windows-ROOT');
  assert.strictEqual(c.env.JAVA_HOME, full + '\\tools\\jdk-21');
  assert.strictEqual(c.pathPrepend.length, 1); assert.strictEqual(c.envSkipped, null);
});
t('and is skipped, with a note, when it is not', () => {
  const c = E.config(eco, 'quality', path.join(tmp, 'nowhere'));
  assert.deepStrictEqual(c.env, {}); assert.match(c.envSkipped, /missing/);
});
t('the observer gets no JDK', () => assert.deepStrictEqual(E.config(eco, 'observer', tmp).env, {}));
t('the allow-list never allows a push or a merge', () => {
  for (const r of eco.allow) assert.ok(!/push|merge|rebase|reset|checkout|worktree|gh /.test(r), r);
});

console.log('denied shapes');
t('shapes are counted at the level an allow rule is written', () => {
  assert.strictEqual(E.shapeOf('Bash', { command: 'git -C H:/x status --short' }), 'Bash(git -C * status)');
  assert.strictEqual(E.shapeOf('Bash', { command: 'cd Planner && npm run test' }), 'Bash(npm run)');
  assert.strictEqual(E.shapeOf('Bash', { command: 'node tools\\check-start.js' }), 'Bash(node tools/check-start.js)');
  assert.strictEqual(E.shapeOf('PowerShell', { command: 'Get-ChildItem -Recurse' }), 'PowerShell(Get-ChildItem)');
  assert.strictEqual(E.shapeOf('WebFetch', { url: 'x' }), 'WebFetch');
});
t('a night\'s logs give the denied shapes, most first', () => {
  const d = path.join(tmp, 'logs', 'quality'); fs.mkdirSync(d, { recursive: true });
  const res = den => JSON.stringify({ type: 'result', is_error: false, permission_denials: den });
  const b = c => ({ tool_name: 'Bash', tool_use_id: 'x', tool_input: { command: c } });
  fs.writeFileSync(path.join(d, '01-a-a1-1203-2200.jsonl'), '{"type":"system"}\n' + res([b('gradle test'), b('gradle build'), b('rm -rf x')]) + '\n');
  fs.writeFileSync(path.join(d, '02-b-a1-1203-2300.jsonl'), res([b('gradle test --info')]) + '\n');
  fs.writeFileSync(path.join(d, '03-c-a1-1203-2310.jsonl'), '{"type":"assistant"}\n');
  const r = E.denied([path.join(tmp, 'logs')]);
  assert.strictEqual(r.runs, 2); assert.strictEqual(r.total, 4);
  assert.deepStrictEqual(r.shapes[0], { shape: 'Bash(gradle test)', n: 2, rule: 'Bash(gradle test*)' });
  const cli = execFileSync(process.execPath, [path.join(__dirname, '..', 'economy.js'), 'denied', path.join(tmp, 'logs')], { encoding: 'utf8' });
  assert.match(cli, /4 denied calls in 2 runs/);
});

console.log('command line (what run-night.ps1 calls)');
const run = a => JSON.parse(execFileSync(process.execPath, [path.join(__dirname, '..', 'economy.js')].concat(a), { encoding: 'utf8' }));
t('profile', () => assert.strictEqual(run(['profile', '--role', 'quality', '--item', 'voice', '--part']).model, 'sonnet'));
t('gate with a ledger file', () => {
  const f = path.join(tmp, 'spend.tsv');
  fs.writeFileSync(f, '# vrg-night-spend v1\r\n2026-12-03T22:10:00\tquality\ta\t12.50\r\n');
  const g = run(['gate', '--role', 'quality', '--item', 'x', '--ledger', f, '--now', '2026-12-03T22:30:00']);
  assert.strictEqual(g.go, false); assert.strictEqual(g.waitMin, 41);
  assert.strictEqual(run(['gate', '--role', 'quality', '--item', 'summary', '--final', '--ledger', f, '--now', '2026-12-03T22:30:00']).go, true);
});
t('gate without a ledger yet', () => assert.strictEqual(run(['gate', '--role', 'observer', '--item', 'x', '--ledger', path.join(tmp, 'none.tsv')]).go, true));
t('config', () => assert.ok(run(['config', '--role', 'quality', '--full', tmp]).allow.length > 5));

fs.rmSync(tmp, { recursive: true, force: true });
console.log('');
if (fails) { console.log(fails + ' of ' + n + ' FAILED'); process.exit(1); }
console.log('all ok (' + n + ')');
