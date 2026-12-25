'use strict';
/* The session wiring board's data: node --test SessionCanvas/test/board-data.test.js
   Everything runs on a made-up Dev Night in a temp folder (board-fixture.js); no real transcript or registry is opened. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { spawn } = require('child_process');
const { createBoard, safe } = require('../board.js');
const { make, ID, SECRETS } = require('./board-fixture.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-board-')), now = Date.now(), fx = make(dir, now);
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const mk = (x) => createBoard(Object.assign({ roots: [{ dir: fx.cfg, account: 'A' }], dn: fx.dn, watchJs: path.join(dir, 'no-watch.js'), git: false, now: () => now, alive: fx.alive, machine: 'THIS-PC' }, x));
const S = (k) => 's:' + ID[k];
let g, N;
const byKind = (k) => g.nodes.filter((n) => n.kind === k), msgs = () => g.edges.filter((e) => e.kind === 'message');

test('the graph: Tower, devlines, fork, helper, remote', async () => {
  g = await mk().snapshot(48); N = new Map(g.nodes.map((n) => [n.id, n]));
  assert.strictEqual(g.format + g.version, 'vrg-session-board1');
  assert.deepStrictEqual(byKind('tower').map((n) => n.id), [S('tower')], 'the real Tower session, no stand-in');
  assert.strictEqual(N.get(S('tower')).parent, 'mains');
  assert.strictEqual(N.get(S('amber')).kind, 'devline'); assert.strictEqual(N.get(S('amber')).parent, S('tower'));
  assert.strictEqual(N.get(S('amber')).code + '|' + N.get(S('amber')).tags, 'Amber|alpha teszt');
  assert.strictEqual(N.get(S('fork')).kind, 'fork'); assert.strictEqual(N.get(S('fork')).parent, S('amber'));
  assert.strictEqual(N.get(S('helper')).kind, 'helper'); assert.strictEqual(N.get(S('helper')).parent, 'mains', 'a job folder is not named');
  assert.strictEqual(N.get(S('gone')).kind, 'remote', 'a devline of another machine');
  assert.ok(g.nodes.every((n) => n.id === 'mains' || N.has(n.parent)), 'every parent exists');
});
test('subagents: linked to their caller, nested, failed, returned', () => {
  const sub = Object.fromEntries(byKind('subagent').map((n) => [n.code, n]));
  assert.deepStrictEqual(Object.keys(sub).sort(), ['Explore', 'felix', 'teddy']);
  assert.strictEqual(sub.Explore.parent, S('amber')); assert.strictEqual(sub.teddy.parent, sub.Explore.id, 'nested under its caller');
  assert.strictEqual(sub.felix.status, 'failed'); assert.strictEqual(sub.Explore.status, 'done');
  assert.ok(g.edges.some((e) => e.kind === 'return' && e.from === sub.Explore.id && e.to === S('amber')));
});
test('messages: one edge per message, both ends resolved', () => {
  const pair = (a, b) => msgs().filter((e) => e.from === a && e.to === b).length;
  assert.strictEqual(pair(S('tower'), S('amber')), 1, 'send and arrival are one edge');
  assert.strictEqual(pair(S('amber'), S('tower')), 1);
  assert.strictEqual(pair(S('tower'), S('birch')), 0, 'a refused send is not traffic');
  const scout = byKind('subagent').find((n) => n.code === 'Explore');
  assert.strictEqual(pair(S('amber'), scout.id), 1, 'a subagent addressed by its name');
  const far = msgs().find((e) => e.to.startsWith('remote:'));
  assert.ok(far && N.get(far.to).code === 'remote 1', 'an unknown partner is a remote box without its name');
  assert.strictEqual(msgs().length, 4);
});
test('statuses, watcher, log counters', () => {
  assert.strictEqual(N.get(S('amber')).status, 'working'); assert.ok(N.get(S('amber')).live);
  assert.strictEqual(N.get(S('tower')).status, 'awaiting');
  assert.strictEqual(N.get(S('fork')).status, 'offline');
  assert.strictEqual(N.get(S('amber')).batch, 2); assert.deepStrictEqual(N.get(S('amber')).flags, { decided: 1, blocked: 1, failed: 0 });
  assert.deepStrictEqual(byKind('watcher').map((n) => n.code + n.parent), ['monitor' + S('amber')]);
  assert.ok(g.edges.some((e) => e.kind === 'return' && e.from === S('birch')), 'an archived devline handed back');
  assert.strictEqual(g.git.filter((x) => x.kind === 'branch').length, 3);
});
test('privacy: no planted text, path or address in the graph', () => {
  const s = JSON.stringify(g);
  for (const x of SECRETS) assert.ok(!s.includes(x), x + ' leaked');
  assert.ok(!s.includes(path.basename(dir)) && !/[A-Za-z]:\\\\/.test(s), 'no path');
  const fields = new Set(['id', 'kind', 'code', 'tags', 'parent', 'status', 'live', 't0', 't1', 'session', 'repo', 'branch', 'batch', 'flags']);
  g.nodes.forEach((n) => Object.keys(n).forEach((k) => assert.ok(fields.has(k), 'unexpected field ' + k)));
  g.edges.forEach((e) => assert.deepStrictEqual(Object.keys(e).sort(), ['from', 'id', 'kind', 't', 'to']));
});
test('safe(): drops addresses, keys, phones and paths, shortens the rest', () => {
  for (const x of ['a b@c.hu', 'ghp_aaaaaaaaaaaaaaaaaaaaaaaa', '+36 30 555 0199', 'C:\\jobs\\x', 'a/b', '0123456789abcdef0123456789abcdef']) assert.strictEqual(safe(x), '');
  assert.strictEqual(safe('Talca ikonok'), 'Talca ikonok'); assert.strictEqual(Array.from(safe('x'.repeat(90), 40)).length, 40);
  assert.strictEqual(safe('<b>x</b> y'), '', 'a slash is a path'); assert.strictEqual(safe('a <b> c'), 'a b c');
});
test('Torony\'s states win when watch.js is there', async () => {
  const js = path.join(dir, 'watch.js');
  fs.writeFileSync(js, `module.exports = { watch: () => ({ rows: [{ night: '${fx.night}', code: 'Amber', state: 'permission (relay)', action: 'SECRETLOG', blocked: ['SECRETCMD'] },
    { night: '${fx.night}', code: 'Birch', state: 'archived' }] }) };`);
  const h = await mk({ watchJs: js }).snapshot(48), st = (k) => h.nodes.find((n) => n.id === S(k)).status;
  assert.strictEqual(st('amber'), 'permission'); assert.strictEqual(st('birch'), 'archived');
  assert.ok(!JSON.stringify(h).includes('SECRET'));
});
test('no Tower session: a stand-in per night; appended lines are picked up', async () => {
  const f = fx.files[ID.tower], text = fs.readFileSync(f, 'utf8'); fs.rmSync(f);
  let t = now; const b = mk({ now: () => t });
  let h = await b.snapshot(48);
  assert.deepStrictEqual(h.nodes.filter((n) => n.kind === 'tower').map((n) => n.id), ['tower:' + fx.night]);
  fs.writeFileSync(f, text); t += 6000;
  h = await b.snapshot(48); const before = h.edges.filter((e) => e.kind === 'message').length;
  fs.appendFileSync(f, JSON.stringify({ type: 'assistant', uuid: 'z', sessionId: ID.tower, timestamp: new Date(t).toISOString(), message: { id: 'zz', content: [{ type: 'tool_use', id: 'tu_new', name: 'SendMessage', input: { to: 'Birch', message: 'SECRETBODY' } }] } }) + '\n');
  t += 1000; h = await b.snapshot(48);
  assert.strictEqual(h.edges.filter((e) => e.kind === 'message').length, before + 1);
});
test('the server: /api/board and its stream, own host only, no other origin', async (ctx) => {
  const port = 18810 + (process.pid % 400);
  const p = spawn(process.execPath, [path.join(__dirname, '..', 'serve.js'), '--only', '--dir', fx.cfg, '--dn', fx.dn, '--watch', path.join(dir, 'none.js'), '--no-git', '--port', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
  ctx.after(() => p.kill());
  let log = ''; await new Promise((ok, no) => { p.stdout.on('data', (d) => { log += d; if (/Transcripts/.test(log)) ok(); }); p.on('exit', () => no(new Error('server ended'))); });
  assert.ok(log.includes(fx.cfg) && !log.includes(path.join(os.homedir(), '.claude')), '--only: the fixture folder and nothing else');
  const get = (url, headers, until) => new Promise((ok, no) => http.get({ host: '127.0.0.1', port, path: url, headers }, (r) => {
    let s = ''; r.on('data', (d) => { s += d; if (until && until.test(s)) { r.destroy(); ok({ r, s }); } }); r.on('end', () => ok({ r, s }));
  }).on('error', no));
  const a = await get('/api/board', { Origin: 'http://localhost:8806' });
  assert.strictEqual(a.r.statusCode, 200); assert.strictEqual(a.r.headers['access-control-allow-origin'], undefined);
  assert.ok(JSON.parse(a.s).nodes.length > 6); assert.ok(!/SECRET/.test(a.s));
  assert.strictEqual((await get('/api/board', { Host: 'evil.example' })).r.statusCode, 403);
  const s = await get('/api/board/stream', {}, /event: board\ndata: .*\n\n/);
  assert.match(s.r.headers['content-type'], /event-stream/); assert.ok(/"vrg-session-board"/.test(s.s));
});
