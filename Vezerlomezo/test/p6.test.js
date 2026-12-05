// node --test Vezerlomezo/test — P6: E8 work points, E14 Stack anchors, E13 night telemetry, E1 background agents, E4 timelines.
// The server runs in fixtures mode on a free port; packs in a throwaway folder.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { createServer } = require('../serve.js');
const WP = require('../lib/workpoint.js');

let srv, port, packsDir, ticketsDir, token;
test.before(async () => {
  packsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-p6-packs-'));
  for (const n of fs.readdirSync(path.join(__dirname, '..', '..', 'control', 'launch'))) if (n.endsWith('.json')) fs.copyFileSync(path.join(__dirname, '..', '..', 'control', 'launch', n), path.join(packsDir, n));
  ticketsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-p6-tickets-'));
  const s = createServer({ fixtures: true, packsDir, ticketsDir, port: 1 });
  srv = s.server;
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  port = srv.address().port;
  srv.setPort(port);
  token = (await req('GET', '/api/config')).json.token;
});
test.after(() => new Promise(r => srv.close(r)));

function req(method, p, { body } = {}) {
  return new Promise((resolve, reject) => {
    const data = body == null ? null : JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: Object.assign({ host: 'localhost:' + port }, data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}) }, res => {
      let s = ''; res.setEncoding('utf8'); res.on('data', c => { s += c; });
      res.on('end', () => { let json = null; try { json = JSON.parse(s); } catch (e) { /* text */ } resolve({ code: res.statusCode, json, text: s }); });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

// ------------------------------------------------------------------ E8: the per-folder work point
test('E8: a work point file is read, checked and written in a folder', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-wp-'));
  assert.equal(WP.read(d), null);
  const w = WP.write(d, { pack: 'go-mobile', profile: 'night', note: 'x' });
  assert.equal(w.ok, true);
  const r = WP.read(d);
  assert.deepEqual([r.ok, r.pack, r.profile, r.note], [true, 'go-mobile', 'night', 'x']);
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, WP.FILE), 'utf8')).format, 'vrg-workpoint');
  fs.writeFileSync(path.join(d, WP.FILE), JSON.stringify({ format: 'other', version: 1, pack: 'a' }));
  assert.match(WP.read(d).hu, /ismeretlen formátum/);
  fs.writeFileSync(path.join(d, WP.FILE), '{nope');
  assert.equal(WP.read(d).ok, false);
  assert.equal(WP.write(d, {}).ok, false, 'neither a pack nor a profile');
  assert.equal(WP.write(d, { pack: '../x' }).ok, false);
  fs.rmSync(d, { recursive: true, force: true });
});

test('E8: the work lines carry their work point; only local lines', async () => {
  const wl = (await req('GET', '/api/worklines')).json.worklines;
  const m65 = wl.find(w => w.id === 'wt:m65-round2');
  assert.equal(m65.workpoint.pack, 'go-mobile');
  assert.equal(m65.workpoint.profile, 'founder-local');
  assert.ok(wl.filter(w => w.kind !== 'local').every(w => !('workpoint' in w) || w.workpoint == null));
});

test('E8: saving a work point needs the token, a real pack and profile, a local line; fixtures only keep it in memory', async () => {
  assert.equal((await req('POST', '/api/workpoint', { body: { id: 'main', pack: 'go-mobile' } })).code, 400);
  assert.match((await req('POST', '/api/workpoint', { body: { id: 'main', pack: 'nincs-ilyen', token } })).json.hu, /Nincs ilyen csomag/);
  assert.match((await req('POST', '/api/workpoint', { body: { id: 'main', profile: 'nincs-ilyen', token } })).json.hu, /Nincs ilyen mod profil/);
  assert.match((await req('POST', '/api/workpoint', { body: { id: 'nincs', pack: 'go-mobile', token } })).json.hu, /helyi munkavonal/);
  const r = await req('POST', '/api/workpoint', { body: { id: 'main', pack: 'fuggetlen-kerdes', profile: 'guard-only', token } });
  assert.equal(r.code, 200); assert.equal(r.json.dryRun, true);
  const main = (await req('GET', '/api/worklines')).json.worklines.find(w => w.id === 'main');
  assert.deepEqual([main.workpoint.pack, main.workpoint.profile], ['fuggetlen-kerdes', 'guard-only']);
});

// ------------------------------------------------------------------ E14: the Stack-first station
const { createStack } = require('../lib/stack.js');
const M = require('../model.js');

test('E14: the fixture Stack answers a request by words; an empty request gets nothing', async () => {
  const K = createStack({ repo: path.join(__dirname, '..', '..'), fixtures: true });
  const r = await K.anchors('GO MOBILE: folytasd az M65 második körét a telefonon');
  assert.equal(r.available, true);
  assert.deepEqual(r.anchors.slice(0, 2).map(a => a.id).sort(), ['F:mobile', 'L:m65']);
  assert.deepEqual((await K.anchors('  ')).anchors, []);
  const t = K.injection(r.anchors.slice(0, 2));
  assert.match(t, /^# VRG Stack anchors for this task/);
  assert.match(t, /- L:m65 — M65 second round/);
  assert.equal(K.injection([]), '');
  assert.equal(K.injection([{ id: 'nope', title: 'x' }]), '', 'a node without a Stack id is dropped');
});

test('E14: without Stack data the real reader says so instead of building', async () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-nostack-'));
  const r = await createStack({ repo }).anchors('planner routing');
  assert.equal(r.available, false);
  assert.match(r.hu, /Stack nem olvasható/);
});

test('E14: packs keep the inject switch and the picked ids; stackPick takes the picks, else the first three', () => {
  const p = M.readPack({ format: 'vrg-launch', version: 1, id: 'x', title: 'x', prompt: { stack: { inject: true, pick: ['F:mobile', 'bad id', 'L:m65'] } } });
  assert.deepEqual(p.prompt.stack, { inject: true, pick: ['F:mobile', 'L:m65'] });
  assert.deepEqual(M.readPack({ format: 'vrg-launch', version: 1, id: 'y', title: 'y' }).prompt.stack, { inject: false, pick: [] });
  const an = ['A:1', 'B:2', 'C:3', 'D:4'].map(id => ({ id }));
  assert.deepEqual(M.stackPick(p, an.concat([{ id: 'L:m65' }])).map(a => a.id), ['L:m65']);
  assert.deepEqual(M.stackPick(M.blankPack(), an).map(a => a.id), ['A:1', 'B:2', 'C:3']);
});

test('E14: the preflight warns when the anchors would go in without vrg-link', () => {
  const p = M.blankPack(); p.prompt.stack.inject = true; p.mods.use = ['vrg-guard'];
  const c = M.preflight({ pack: p, worklines: [], request: 'x', anchors: [{ id: 'F:x' }] }).find(x => x.id === 'stack');
  assert.equal(c.state, 'warn');
  p.mods.use = ['vrg-guard', 'vrg-link'];
  assert.equal(M.preflight({ pack: p, worklines: [], request: 'x', anchors: [{ id: 'F:x' }] }).find(x => x.id === 'stack').state, 'go');
  assert.equal(M.preflight({ pack: M.blankPack(), worklines: [], request: 'x' }).some(x => x.id === 'stack'), false);
});

test('E14: GET /api/stack, then a launch carries the chosen anchors on its ticket and the claim hands them to vrg-link', async () => {
  const st = (await req('GET', '/api/stack?q=' + encodeURIComponent('M65 mobil board sync'))).json;
  assert.equal(st.available, true);
  assert.ok(st.anchors.some(a => a.id === 'L:m65'));
  const gm = JSON.parse(fs.readFileSync(path.join(packsDir, 'go-mobile.json'), 'utf8'));
  gm.prompt.workspace.prompts[0].text = 'GO MOBILE: az M65 második köre, a board sync a telefonon.';
  gm.mods.use = [...new Set((gm.mods.use || []).concat(['vrg-guard', 'vrg-link']))];
  gm.prompt.stack = { inject: true, pick: ['L:m65'] };
  const r = await req('POST', '/api/launch', { body: { pack: gm, acks: ['dirty', 'automain'], token } });
  assert.equal(r.code, 200, r.json.hu + ' ' + JSON.stringify(r.json.checks || []));
  assert.deepEqual(r.json.ticket.stack.anchors.map(a => a.id), ['L:m65']);
  const claim = (await req('GET', '/api/ticket?id=' + r.json.id)).json;
  assert.equal(claim.ok, true);
  assert.match(claim.stack, /L:m65 — M65 second round/);
  gm.prompt.stack.inject = false;
  const r2 = await req('POST', '/api/launch', { body: { pack: gm, acks: ['dirty', 'automain'], token } });
  assert.equal(r2.json.ticket.stack, undefined);
});

// ------------------------------------------------------------------ E13: what the night did
const T = require('../lib/telemetry.js');
test('E13: parseRun takes context per turn (deduped by message id) and the result line', () => {
  const lines = [
    '{"type":"system","subtype":"init"}',
    '{"type":"assistant","message":{"id":"m1","usage":{"input_tokens":10,"cache_read_input_tokens":1000,"cache_creation_input_tokens":200,"output_tokens":5}}}',
    '{"type":"assistant","message":{"id":"m1","usage":{"input_tokens":10,"cache_read_input_tokens":1000,"cache_creation_input_tokens":200,"output_tokens":5}}}',
    '{"type":"user"}',
    '{"type": "assistant", "message": {"id": "m2", "usage": {"input_tokens": 3, "cache_read_input_tokens": 1500, "output_tokens": 7}}}',
    '{"type":"result","subtype":"error_max_budget_usd","is_error":true,"num_turns":2,"total_cost_usd":1.5,"duration_ms":60000}',
  ].join('\n');
  const p = T.parseRun(lines);
  assert.deepEqual(p.ctx, [1210, 1503]);
  assert.equal(p.out, 12);
  assert.equal(p.result.subtype, 'error_max_budget_usd');
  assert.deepEqual(T.parseRun('{"type":"assistant"'), { ctx: [], out: 0, result: null });
});

test('E13: a night is named by its morning', () => {
  assert.equal(T.nightOf(new Date(2026, 11, 2, 21, 30)), '20261203');
  assert.equal(T.nightOf(new Date(2026, 11, 3, 6, 0)), '20261203');
  assert.equal(T.nightOf(new Date(2026, 11, 3, 12, 0)), '20261204');
});

test('E13: /api/telemetry reads the fixture night: runs, windows against the budget, totals', async () => {
  const t = (await req('GET', '/api/telemetry')).json;
  assert.equal(t.available, true);
  assert.equal(t.night, '20261203');
  assert.deepEqual(t.roles, ['observer', 'quality']);
  assert.equal(t.totals.runs, 11);
  assert.equal(t.totals.ok, 10);
  assert.equal(t.totals.cost, 45.07);
  assert.equal(t.totals.fromLedger, true);
  const capped = t.runs.find(r => !r.ok);
  assert.equal(capped.id, 'inventory');
  assert.equal(capped.ended, 'error_max_budget_usd');
  assert.ok(t.runs.every(r => r.ctx.length <= 40 && Date.parse(r.end) >= Date.parse(r.start)));
  assert.equal(t.budget.perWindowUsd, 60);
  assert.deepEqual(t.windows.map(w => w.spent), [37.92, 0, 7.15]);
  const other = (await req('GET', '/api/telemetry?night=19990101')).json;
  assert.equal(other.night, '20261203', 'an unknown night falls back to the newest');
});

test('E13: no night folder → not available, with a reason', () => {
  const r = T.read({ nightRoot: path.join(os.tmpdir(), 'mezo-no-night-' + Date.now()), repo: path.join(__dirname, '..', '..') });
  assert.equal(r.available, false);
  assert.match(r.hu, /Nincs éjszakai napló/);
});

// ------------------------------------------------------------------ E1: what Claude Code itself runs
const { createAgents } = require('../lib/agents.js');
test('E1: /api/agents lists the fixture agents, drops a bad id, keeps no absolute path', async () => {
  const g = (await req('GET', '/api/agents')).json;
  assert.equal(g.available, true);
  assert.deepEqual(g.agents.map(a => a.name), ['planner-m16', 'night-quality', 'stack-refresh', 'm65-review']);
  assert.equal(g.agents[1].kind, 'background');
  assert.equal(g.agents[1].where, 'night-quality');
  assert.ok(g.agents.every(a => !('cwd' in a)));
  assert.ok(!/H:\\\\/.test(JSON.stringify(g)));
});

test('E1: claude agents is run once per 15 s, and a failure is answered, not thrown', async () => {
  let n = 0, t = 0;
  const G = createAgents({ exec: async args => { n++; assert.deepEqual(args, ['agents', '--json', '--all']); return '[{"pid":1,"cwd":"/x/y","kind":"interactive","startedAt":0,"sessionId":"aeb7c86b-311b-52f6-8afd-c3f5f302f1be","name":"me","status":"busy"}]'; }, now: () => t });
  assert.equal((await G.list()).agents[0].where, 'y');
  t = 10000; await G.list(); assert.equal(n, 1);
  t = 16000; await G.list(); assert.equal(n, 2);
  const bad = createAgents({ exec: async () => { const e = new Error('spawn claude ENOENT'); e.code = 'ENOENT'; throw e; } });
  const r = await bad.list();
  assert.equal(r.available, false);
  assert.match(r.hu, /nincs claude a PATH-on/);
  const junk = await createAgents({ exec: async () => '{"not":"a list"}' }).list();
  assert.equal(junk.available, false);
});

// ------------------------------------------------------------------ E4: one session's timeline, the Munkavászon link
const { createLink } = require('../lib/link.js');
test('E4: the link keeps a trail of reports (no pings), with refusals, rules and the andon; 60 at most', () => {
  let t = 1000;
  const K = createLink({ now: () => t, rules: () => [{ id: 'tiltas-1', on: true, metric: 'turnRefusals', op: '>=', value: 1, action: 'warn', note: 'x' }] });
  const id = 'aaaa1111-0000-4000-8000-000000000001';
  K.event({ session: id, kind: 'start', cwd: '/x' }); t += 10;
  K.event({ session: id, kind: 'ping' }); t += 10;
  K.event({ session: id, kind: 'turn-start' }); t += 10;
  K.event({ session: id, kind: 'tool', tool: 'Bash', denied: true }); t += 10;
  K.event({ session: id, kind: 'turn-start' });
  K.andon(id);
  const tr = K.trail(id);
  assert.equal(tr.ok, true);
  const kinds = tr.events.map(e => e.kind);
  assert.ok(!kinds.includes('ping'));
  assert.deepEqual(kinds.slice(0, 4), ['start', 'turn-start', 'tool', 'rule']);
  assert.equal(tr.events[3].rule, 'tiltas-1');
  assert.ok(tr.events.some(e => e.kind === 'tool' && e.denied && e.tool === 'Bash'));
  assert.ok(kinds.includes('andon'));
  for (let i = 0; i < 80; i++) K.event({ session: id, kind: 'tool', tool: 'Read' });
  assert.equal(K.trail(id).events.length, 60);
  assert.equal(K.trail('nope').ok, false);
  assert.ok(!('trail' in K.list()[0]), 'the SSE list stays small: the trail is fetched on demand');
});

test('E4: /api/trail answers for a fixture session; /api/config names the Munkavászon from the START registry', async () => {
  const tr = (await req('GET', '/api/trail?session=1111aaaa-0000-4000-8000-000000000001')).json;
  assert.equal(tr.ok, true);
  assert.ok(tr.events.some(e => e.kind === 'tool' && e.denied));
  assert.equal((await req('GET', '/api/trail?session=zz')).json.ok, false);
  assert.equal((await req('GET', '/api/config')).json.canvas, 'http://localhost:8810/');
});
