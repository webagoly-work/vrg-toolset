// node --test Vezerlomezo/test — P3 E2: a work lane per task (model.js lanePlan / mergeChecklist, lib/lanes.js, POST /api/lanes),
// against a real throwaway git repo.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { execFileSync } = require('child_process');
const M = require('../model.js');
const W = require('../lib/worklines.js');
const { createLane } = require('../lib/lanes.js');
const { createServer } = require('../serve.js');
const WL = require('../fixtures/worklines.json');

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
function repo() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-lane-'));
  git(d, 'init', '-q', '-b', 'main');
  git(d, 'config', 'user.email', 't@example.invalid'); git(d, 'config', 'user.name', 'T'); git(d, 'config', 'commit.gpgsign', 'false');
  fs.writeFileSync(path.join(d, 'a.txt'), 'a\n'); git(d, 'add', '.'); git(d, 'commit', '-q', '-m', 'a');
  return d;
}

test('laneName and lanePlan: the naming rule, collisions, no main checkout', () => {
  assert.equal(M.laneName('M70 Térkép – új!'), 'm70-terkep-uj');
  assert.equal(M.laneName('x'), '');
  assert.equal(M.laneName('../../etc'), 'etc');
  const p = M.lanePlan('Térkép rétegek', WL);
  assert.deepEqual([p.ok, p.branch, p.rel, p.argv.join(' ')], [true, 'wt/terkep-retegek', '.claude/worktrees/terkep-retegek', 'worktree add -b wt/terkep-retegek .claude/worktrees/terkep-retegek main']);
  assert.equal(M.lanePlan('night-quality', WL).ok, false);
  assert.equal(M.lanePlan('main', WL).ok, false);
  assert.equal(M.lanePlan('valami', WL.filter(w => !w.isMain)).ok, false);
  assert.equal(M.lanePlan('', WL).ok, false);
});

test('mergeChecklist: ready only when clean, ahead and not behind; the commands name the main checkout', () => {
  const nq = M.mergeChecklist(WL.find(w => w.id === 'wt:night-quality'), WL);
  assert.equal(nq.ready, false);                                   // the fixture main checkout is dirty
  assert.ok(nq.items.find(i => i.id === 'main').state === 'warn');
  const clean = WL.map(w => (w.isMain ? Object.assign({}, w, { dirty: 0 }) : w));
  assert.equal(M.mergeChecklist(clean.find(w => w.id === 'wt:night-quality'), clean).ready, true);
  const m65 = M.mergeChecklist(clean.find(w => w.id === 'wt:m65-round2'), clean);
  assert.equal(m65.ready, false);
  assert.ok(m65.items.some(i => i.id === 'behind'));
  assert.match(nq.commands[0], /^git -C ".*Planner_VRG_U100" merge --no-ff wt\/night-quality$/);
  assert.equal(M.mergeChecklist(WL.find(w => w.isMain), WL), null);
  assert.equal(M.mergeChecklist(WL.find(w => w.kind === 'free'), WL), null);
});

test('createLane on a real repo: the worktree and the branch exist, worklines sees it with vsMain', () => {
  const d = repo();
  const run = W.gitRunner();
  const before = W.collect({ workRoot: d, run, cloud: 0 });
  const r = createLane({ run, workRoot: d, plan: M.lanePlan('elso sav', before) });
  assert.ok(r.ok, r.hu);
  assert.ok(fs.existsSync(path.join(d, '.claude', 'worktrees', 'elso-sav', 'a.txt')));
  const wt = path.join(d, '.claude', 'worktrees', 'elso-sav');
  fs.writeFileSync(path.join(wt, 'b.txt'), 'b\n'); git(wt, 'add', '.'); git(wt, 'commit', '-q', '-m', 'b');
  const after = W.collect({ workRoot: d, run, cloud: 0 });
  const line = after.find(w => w.id === 'wt:elso-sav');
  assert.deepEqual([line.branch, line.vsMain], ['wt/elso-sav', { ahead: 1, behind: 0 }]);
  assert.equal(M.mergeChecklist(line, after).ready, true);
  assert.equal(createLane({ run, workRoot: d, plan: M.lanePlan('elso sav', after) }).ok, false);
  const forged = { ok: true, name: 'x', branch: 'wt/x', argv: ['worktree', 'add', '-b', 'wt/x', '../../x', 'main'] };
  assert.equal(createLane({ run, workRoot: d, plan: forged }).ok, false);
});

test('POST /api/lanes: token, then a real lane outside fixtures', async () => {
  const d = repo();
  const s = createServer({ workRoot: d, backupRoot: path.join(d, 'no-backup'), full: path.dirname(d), packsDir: path.join(__dirname, '..', '..', 'control', 'launch'),
    ticketsDir: fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-t-')), rulesFile: path.join(d, 'rules.json') });
  await new Promise(r => s.server.listen(0, '127.0.0.1', r));
  const port = s.server.address().port; s.server.setPort(port);
  const call = (method, p, body) => new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const q = http.request({ host: '127.0.0.1', port, method, path: p, headers: Object.assign({ host: 'localhost:' + port }, data ? { 'content-type': 'application/json' } : {}) }, res => {
      let t = ''; res.on('data', c => { t += c; }); res.on('end', () => resolve({ code: res.statusCode, json: JSON.parse(t) }));
    });
    q.on('error', reject); if (data) q.write(data); q.end();
  });
  try {
    const { token } = (await call('GET', '/api/config')).json;
    assert.equal((await call('POST', '/api/lanes', { name: 'uj-sav', token: 'x' })).code, 400);
    const r = await call('POST', '/api/lanes', { name: 'Új sáv', token });
    assert.equal(r.code, 200, r.json.hu);
    assert.deepEqual([r.json.id, r.json.dryRun], ['wt:uj-sav', false]);
    assert.ok((await call('GET', '/api/worklines')).json.worklines.some(w => w.id === 'wt:uj-sav'));
    assert.equal((await call('POST', '/api/lanes', { name: 'uj-sav', token })).code, 400);
  } finally { await new Promise(r => s.server.close(r)); }
});
