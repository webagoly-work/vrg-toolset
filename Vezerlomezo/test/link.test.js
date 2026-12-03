// node --test Vezerlomezo/test — P2 (VM-08): the vrg-link reports, the andon cord, GET /api/stream.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), os = require('os'), fs = require('fs'), path = require('path');
const { createLink, LIVE_MS } = require('../lib/link.js');
const { createServer } = require('../serve.js');

test('event: refuses bad reports, counts turns, tools and refusals', () => {
  let t = 1000; const K = createLink({ now: () => t });
  assert.equal(K.event({ session: 'x', kind: 'start' }).ok, false);
  assert.equal(K.event({ session: 'abcdef12', kind: 'bogus' }).ok, false);
  assert.ok(K.event({ session: 'abcdef12', kind: 'start', cwd: 'H:\\VRG', model: 'opus', ticket: '20261203-214005-abcd', pack: 'go-mobile' }).ok);
  K.event({ session: 'abcdef12', kind: 'turn-start', turn: 't1' });
  K.event({ session: 'abcdef12', kind: 'tool', tool: 'Bash', denied: true });
  K.event({ session: 'abcdef12', kind: 'tool', tool: 'Edit' });
  let s = K.list()[0];
  assert.deepEqual([s.working, s.tools, s.refusals, s.lastTool, s.ticket, s.live], [true, 2, 1, 'Edit', '20261203-214005-abcd', true]);
  K.event({ session: 'abcdef12', kind: 'turn-end', reason: 'answer' });
  s = K.list()[0];
  assert.deepEqual([s.working, s.turns, s.lastEnd], [false, 1, 'answer']);
  t += LIVE_MS + 1;
  assert.equal(K.list()[0].live, false);
});

test('andon: the stop and the note go out once; a stale session is not hit; a finished turn drops the stop', () => {
  let t = 0; const K = createLink({ now: () => t });
  K.event({ session: 'live-001', kind: 'turn-start', turn: 'a' });
  K.event({ session: 'old-0001', kind: 'start' });
  t += LIVE_MS + 1;
  K.event({ session: 'live-001', kind: 'ping' });
  assert.equal(K.andon('*', 'Állj').n, 1);
  assert.equal(K.list().find(s => s.id === 'live-001').stopPending, true);
  const a = K.event({ session: 'live-001', kind: 'ping' });
  assert.deepEqual([a.stop, a.note], [true, 'Állj']);
  const b = K.event({ session: 'live-001', kind: 'ping' });
  assert.deepEqual([b.stop, b.note], [false, null]);
  assert.equal(K.andon('old-0001').n, 0);
  K.andon('live-001');
  K.event({ session: 'live-001', kind: 'turn-end', reason: 'answer' });
  assert.equal(K.event({ session: 'live-001', kind: 'turn-start', turn: 'b' }).stop, false);
});

test('subscribe: every change but a plain ping reaches the stream; unsubscribe stops it', () => {
  const K = createLink(); const got = [];
  const off = K.subscribe(l => got.push(l.length));
  K.event({ session: 'abcdef12', kind: 'start' });
  K.event({ session: 'abcdef12', kind: 'ping' });
  K.andon('*');
  off();
  K.event({ session: 'abcdef13', kind: 'start' });
  assert.deepEqual(got, [1, 1]);
});

// ---- the endpoints
let srv, port;
test.before(async () => {
  const s = createServer({ fixtures: true, packsDir: path.join(__dirname, '..', '..', 'control', 'launch'), ticketsDir: fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-link-')) });
  srv = s.server;
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  port = srv.address().port; srv.setPort(port);
});
test.after(() => { srv.closeAllConnections && srv.closeAllConnections(); return new Promise(r => srv.close(r)); });
const call = (method, p, body) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: Object.assign({ host: 'localhost:' + port }, data ? { 'content-type': 'application/json' } : {}) }, res => {
    let s = ''; res.on('data', c => { s += c; }); res.on('end', () => resolve({ code: res.statusCode, json: JSON.parse(s) }));
  });
  r.on('error', reject); if (data) r.write(data); r.end();
});

test('POST /api/link and /api/andon (token), GET /api/link', async () => {
  const { token } = (await call('GET', '/api/config')).json;
  assert.equal((await call('GET', '/api/link')).json.sessions.length, 2);
  assert.ok((await call('POST', '/api/link', { session: 'cafe0001', kind: 'turn-start', turn: 'z' })).json.ok);
  assert.equal((await call('POST', '/api/andon', { target: 'cafe0001', token: 'nope' })).code, 400);
  assert.equal((await call('POST', '/api/andon', { target: 'cafe0001', token })).json.n, 1);
  assert.equal((await call('POST', '/api/link', { session: 'cafe0001', kind: 'ping' })).json.stop, true);
});

test('GET /api/stream sends the list at once and again on a change', async () => {
  const frames = await new Promise((resolve, reject) => {
    const got = [];
    const req = http.get({ host: '127.0.0.1', port, path: '/api/stream', headers: { host: 'localhost:' + port } }, res => {
      assert.match(res.headers['content-type'], /text\/event-stream/);
      let buf = '';
      res.on('data', c => {
        buf += c; let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const f = buf.slice(0, i); buf = buf.slice(i + 2);
          const d = f.split('\n').find(l => l.startsWith('data: '));
          if (d) got.push(JSON.parse(d.slice(6)).sessions);
          if (got.length === 1) call('POST', '/api/link', { session: 'beef0002', kind: 'start' }).catch(reject);
          if (got.length === 2) { req.destroy(); resolve(got); }
        }
      });
    });
    req.on('error', e => (e.code === 'ECONNRESET' ? null : reject(e)));
  });
  assert.ok(frames[1].some(s => s.id === 'beef0002'));
  assert.ok(!frames[0].some(s => s.id === 'beef0002'));
});
