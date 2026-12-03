// node --test Vezerlomezo/test — P4: measured packs (E5, lib/runs.js) and the proposal loop (E12, lib/learn.js), end to end
// through the server: launch → vrg-link reports → a run record → a verdict → proposals → accepting one changes the files.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const U = require('../lib/runs.js');
const A = require('../lib/learn.js');
const R = require('../lib/rules.js');
const M = require('../model.js');
const { createServer } = require('../serve.js');

const REPO = path.join(__dirname, '..', '..');
const FIX = path.join(__dirname, '..', 'fixtures', 'runs');
const goMobile = () => M.readPack(JSON.parse(fs.readFileSync(path.join(REPO, 'control', 'launch', 'go-mobile.json'), 'utf8')));
const tmp = p => fs.mkdtempSync(path.join(os.tmpdir(), p));

test('rev: the request text does not change it, a switch or the effort does; the snapshot is kept once', () => {
  const a = goMobile(), b = JSON.parse(JSON.stringify(a)), c = JSON.parse(JSON.stringify(a)), d = JSON.parse(JSON.stringify(a));
  b.prompt.workspace.prompts[0].text = 'egészen más feladat'; b.title = 'más név';
  c.prompt.workspace.prompts[0].pick.on.push('meth.tdd');
  d.session.effort = 'max';
  assert.equal(U.rev(a), U.rev(b));
  assert.notEqual(U.rev(a), U.rev(c));
  assert.notEqual(U.rev(a), U.rev(d));
  const dir = tmp('mezo-runs-');
  assert.equal(U.snapshot(dir, a, U.rev(a)), true);
  assert.equal(U.snapshot(dir, a, U.rev(a)), false);
  assert.equal(U.readSnapshot(dir, 'go-mobile', U.rev(a)).id, 'go-mobile');
  assert.equal(U.readSnapshot(dir, '../x', U.rev(a)), null);
});

test('summary over the fixture history: two revs, the newer one worse; verdict keeps the record', () => {
  const runs = U.list(FIX, { pack: 'go-mobile' });
  const sum = U.summary(runs);
  assert.equal(sum.length, 2);
  assert.ok(sum[0].passRate < sum[1].passRate);
  const dir = tmp('mezo-runs-');
  for (const r of runs) fs.writeFileSync(path.join(dir, r.id + '.json'), JSON.stringify(r));
  const id = runs.find(r => !r.verdict.tests).id;
  assert.ok(U.verdict(dir, id, { tests: 'pass', rework: false, note: 'jó' }).ok);
  assert.deepEqual(U.read(dir, id).verdict, { tests: 'pass', rework: false, note: 'jó' });
  assert.equal(U.verdict(dir, '../../x', { tests: 'pass' }).ok, false);
});

test('propose: switch, refusal note, revert, divergence note; nothing for a quiet history', () => {
  const runs = U.list(FIX, { limit: 200 });
  const props = A.propose({ runs, rules: R.read(R.DEFAULTS), packs: [goMobile()], signals: { top: [{ id: 'S1', title: 'x', level: 3, status: 'open' }, { id: 'S2', title: 'y', level: 1, status: 'open' }] } });
  const kinds = props.map(p => p.kind + ':' + JSON.stringify(p.apply));
  assert.ok(kinds.some(k => k.startsWith('switch:') && k.includes('rule.scope')));
  assert.ok(kinds.some(k => k.startsWith('revert:')));
  assert.equal(props.filter(p => p.kind === 'note').length, 2);          // Bash refusals + the level-3 signal, not the level-1 one
  for (const p of props) assert.match(p.qrow, /^\| VM-L[0-9A-F]{4} \| .+ \| — \| .+ \|$/);
  assert.equal(new Set(props.map(p => p.id)).size, props.length);
  assert.deepEqual(A.propose({ runs: runs.map(r => Object.assign({}, r, { fired: {}, refusalsByTool: {}, verdict: { tests: 'pass', rework: false } })), rules: R.read(R.DEFAULTS), packs: [goMobile()] }), []);
});

// ---- end to end through the server
let srv, port, spawned = [], dirs;
test.before(async () => {
  dirs = { packs: tmp('mezo-packs-'), tickets: tmp('mezo-tickets-'), runs: tmp('mezo-runs-'), rules: path.join(tmp('mezo-rules-'), 'flight-rules.json') };
  for (const n of fs.readdirSync(path.join(REPO, 'control', 'launch'))) fs.copyFileSync(path.join(REPO, 'control', 'launch', n), path.join(dirs.packs, n));
  const s = createServer({ fixtures: true, packsDir: dirs.packs, ticketsDir: dirs.tickets, runsDir: dirs.runs, rulesFile: dirs.rules, spawn: (e, a) => { spawned.push(a); return true; } });
  srv = s.server;
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  port = srv.address().port; srv.setPort(port);
});
test.after(() => new Promise(r => srv.close(r)));
const call = (method, p, body) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: Object.assign({ host: 'localhost:' + port }, data ? { 'content-type': 'application/json' } : {}) }, res => {
    let s = ''; res.on('data', c => { s += c; }); res.on('end', () => resolve({ code: res.statusCode, json: JSON.parse(s) }));
  });
  r.on('error', reject); if (data) r.write(data); r.end();
});

test('launch → link → run record with the rev; verdict through the API', async () => {
  const { token } = (await call('GET', '/api/config')).json;
  const gm = JSON.parse(fs.readFileSync(path.join(dirs.packs, 'go-mobile.json'), 'utf8'));
  gm.prompt.workspace.prompts[0].text = 'GO MOBILE: folytasd az M16-ot, futtasd a teszteket.';
  const l = await call('POST', '/api/launch', { pack: gm, acks: ['dirty'], token });
  assert.equal(l.code, 200, l.json.hu);
  assert.equal(l.json.ticket.rev, U.rev(M.readPack(gm)));
  assert.ok(fs.existsSync(path.join(dirs.runs, 'packs', 'go-mobile@' + l.json.ticket.rev + '.json')));
  const sid = 'e2e0aaaa-0000-4000-8000-000000000001';
  await call('POST', '/api/link', { session: sid, kind: 'start', ticket: l.json.id, cwd: 'H:\\x', model: 'opus' });
  await call('POST', '/api/link', { session: sid, kind: 'turn-start', turn: 't1' });
  await call('POST', '/api/link', { session: sid, kind: 'tool', tool: 'Bash', denied: true });
  await call('POST', '/api/link', { session: sid, kind: 'turn-end', reason: 'answer' });
  const rec = U.read(dirs.runs, l.json.id);
  assert.ok(rec, 'the run record was written');
  assert.deepEqual([rec.pack, rec.rev, rec.turns, rec.refusals, rec.refusalsByTool.Bash], ['go-mobile', l.json.ticket.rev, 1, 1, 1]);
  const runs = (await call('GET', '/api/runs?pack=go-mobile')).json;
  assert.ok(runs.runs.some(r => r.id === l.json.id));
  assert.ok(runs.summary.length >= 2);
  assert.equal((await call('POST', '/api/runs/verdict', { id: l.json.id, tests: 'fail', rework: true, token: 'x' })).code, 400);
  assert.equal((await call('POST', '/api/runs/verdict', { id: l.json.id, tests: 'fail', rework: true, token })).code, 200);
  assert.equal(U.read(dirs.runs, l.json.id).verdict.tests, 'fail');
});

test('proposals: accept a switch (the pack file changes, the old one is kept), reject a note, no second decision', async () => {
  const { token } = (await call('GET', '/api/config')).json;
  const props = (await call('GET', '/api/learn')).json.proposals;
  const sw = props.find(p => p.kind === 'switch' && p.apply.switch === 'rule.scope');
  assert.ok(sw, JSON.stringify(props.map(p => p.title)));
  assert.equal((await call('POST', '/api/learn', { id: sw.id, decision: 'accept', token: 'x' })).code, 400);
  const ok = await call('POST', '/api/learn', { id: sw.id, decision: 'accept', token });
  assert.equal(ok.code, 200, ok.json.hu);
  assert.ok(JSON.parse(fs.readFileSync(path.join(dirs.packs, 'go-mobile.json'), 'utf8')).prompt.workspace.prompts[0].pick.on.includes('rule.scope'));
  assert.ok(fs.readdirSync(path.join(dirs.packs, '_previous')).some(n => n.startsWith('go-mobile-')));
  assert.equal((await call('POST', '/api/learn', { id: sw.id, decision: 'accept', token })).code, 404);   // the pack has it now: the proposal is gone
  const note = (await call('GET', '/api/learn')).json.proposals.find(p => p.kind === 'note');
  assert.equal((await call('POST', '/api/learn', { id: note.id, decision: 'reject', token })).code, 200);
  assert.equal((await call('GET', '/api/learn')).json.proposals.find(p => p.id === note.id).status, 'rejected');
  assert.equal((await call('POST', '/api/learn', { id: note.id, decision: 'accept', token })).code, 400);
});

test('proposals: accept a revert puts the earlier configuration back and keeps the request text', async () => {
  const { token } = (await call('GET', '/api/config')).json;
  const rv = (await call('GET', '/api/learn')).json.proposals.find(p => p.kind === 'revert' && p.status === 'open');
  assert.ok(rv);
  const before = JSON.parse(fs.readFileSync(path.join(dirs.packs, 'go-mobile.json'), 'utf8'));
  assert.equal((await call('POST', '/api/learn', { id: rv.id, decision: 'accept', token })).code, 200);
  const after = JSON.parse(fs.readFileSync(path.join(dirs.packs, 'go-mobile.json'), 'utf8'));
  assert.equal(after.session.effort, 'xhigh');                                   // the older revision's effort
  assert.equal(after.prompt.workspace.prompts[0].text, before.prompt.workspace.prompts[0].text);
  assert.equal(U.rev(M.readPack(after)), rv.apply.rev);
});
