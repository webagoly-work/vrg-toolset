// A2-4 M2: the vrg-link feed (shell/lib/feeds/link.js) — a client of the Vezérlőmező board's SSE (127.0.0.1:8820 /api/stream, event
// `link`): board views become store facts (who, where, turn, activity, counts, live / ended); non-UUID ids are skipped; the feed
// reconnects while the board is down and never posts anything. Also the SSE parser (feeds/sse.js) it shares with the canvas feed.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const path = require('path');
const { createSessionModel } = require('../shell/lib/sessions.js');
const { createLinkFeed, factsOf } = require('../shell/lib/feeds/link.js');
const { createSseParser, loopbackUrl, connect } = require('../shell/lib/feeds/sse.js');

const FIX = require(path.join(__dirname, 'a2-4-fixtures', 'link-sessions.json'));
const NOW = 1797372000000;
const A = 'aaaaaaaa-1111-4111-8111-111111111111', B = 'bbbbbbbb-2222-4222-8222-222222222222', C = 'cccccccc-3333-4333-8333-333333333333';

test('sse parser: events, multi-line data, comments, CRLF, chunks split anywhere', () => {
  const got = [];
  const p = createSseParser(e => got.push(e));
  const text = ': hi\r\nevent: link\r\ndata: {"a":\r\ndata: 1}\r\n\r\ndata: plain\n\n: ka\n\nevent: voice\ndata: x\n\n';
  for (let i = 0; i < text.length; i += 3) p.push(text.slice(i, i + 3));
  assert.deepStrictEqual(got, [{ event: 'link', data: '{"a":\n1}' }, { event: 'message', data: 'plain' }, { event: 'voice', data: 'x' }]);
});

test('loopback only', () => {
  assert.ok(loopbackUrl('http://127.0.0.1:8820/api/stream'));
  assert.ok(loopbackUrl('http://localhost:8810'));
  assert.ok(loopbackUrl('http://[::1]:8810'));
  assert.strictEqual(loopbackUrl('http://192.168.1.5:8820'), null);
  assert.strictEqual(loopbackUrl('https://127.0.0.1:8820'), null);
  assert.strictEqual(loopbackUrl('file:///x'), null);
});

test('connect refuses a non-loopback url without a request', async () => {
  const err = await new Promise(res => connect({ url: 'http://example.com/', onEvent() {}, onClose: res, http: { get() { throw new Error('no request'); } } }));
  assert.strictEqual(err.message, 'not-loopback');
});

test('factsOf: working → open turn at turnAt; idle → closed at actAt; recent and not live → ended', () => {
  const [a, b, c] = FIX.sessions;
  assert.deepStrictEqual(factsOf(a, NOW).turn, { open: true, at: a.turnAt });
  assert.deepStrictEqual(factsOf(a, NOW).activity, { type: 'edit', step: 'Edit', at: a.actAt });
  assert.deepStrictEqual(factsOf(b, NOW).turn, { open: false, at: b.actAt });
  assert.strictEqual(factsOf(b, NOW).ended, undefined);
  assert.strictEqual(factsOf(c, NOW).ended, c.lastAt);
  assert.strictEqual(factsOf(c, NOW + 60000).ended, undefined, 'an old non-live report is stale, not ended');
});

test('ingest: the fixture list into the store', () => {
  const m = createSessionModel({ now: () => NOW });
  const f = createLinkFeed({ model: m, now: () => NOW });
  assert.strictEqual(f.ingest(FIX.sessions), 3);
  assert.deepStrictEqual(m.ids().sort(), [A, B, C]);
  const a = m.view(A), b = m.view(B), c = m.view(C);
  assert.deepStrictEqual([a.state, a.who.pack, a.who.model, a.where.worktree, a.counts.tools], ['running', 'night-m', 'claude-opus-5-5', 'maple', 31]);
  assert.deepStrictEqual([b.state, b.where.project, b.activity.type], ['idle', 'Planner_VRG_U100', 'cmd']);
  assert.strictEqual(c.state, 'ended');
  assert.ok(a.sources.link > 0 && !a.sources.canvas);
});

test('the feed follows a fake board over SSE, ignores voice events, and reconnects after the board goes away', async () => {
  const m = createSessionModel();
  let conns = 0;
  const posts = [];
  const server = http.createServer((req, res) => {
    if (req.method !== 'GET') posts.push(req.url);
    if (req.url !== '/api/stream') { res.writeHead(404).end(); return; }
    conns++;
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('event: voice\ndata: {"type":"partial"}\n\n');
    const list = conns === 1 ? [FIX.sessions[0]] : [FIX.sessions[0], FIX.sessions[1]];
    res.write('event: link\ndata: ' + JSON.stringify({ sessions: list.map(s => Object.assign({}, s, { live: true, lastAt: Date.now() })) }) + '\n\n');
    if (conns === 1) setTimeout(() => res.end(), 30);              // the board restarts
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + server.address().port;
  const f = createLinkFeed({ model: m, url, retryMs: 20, maxRetryMs: 40 });
  f.start();
  const until = async (cond, ms = 3000) => { const t0 = Date.now(); while (!cond()) { if (Date.now() - t0 > ms) throw new Error('timeout'); await new Promise(r => setTimeout(r, 10)); } };
  try {
    await until(() => m.ids().length === 1);
    await until(() => m.ids().length === 2 && conns >= 2);
    assert.strictEqual(f.status().up, true);
    assert.deepStrictEqual(posts, [], 'the feed never posts to the board');
  } finally {
    f.stop();
    server.closeAllConnections && server.closeAllConnections();
    await new Promise(r => server.close(r));
  }
  assert.strictEqual(f.status().up, false);
});

test('a board that is not running: the feed stays down, retries, stops cleanly', async () => {
  const srv = http.createServer(); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port; await new Promise(r => srv.close(r));   // a port nobody listens on
  const m = createSessionModel();
  const f = createLinkFeed({ model: m, url: 'http://127.0.0.1:' + port, retryMs: 10, maxRetryMs: 20 });
  f.start();
  await new Promise(r => setTimeout(r, 80));
  const s = f.status();
  f.stop();
  assert.strictEqual(s.up, false);
  assert.ok(s.err, 'the error is kept: ' + s.err);
  assert.deepStrictEqual(m.ids(), []);
});
