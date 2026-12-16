// A2-4 M3: the SessionCanvas feed (shell/lib/feeds/canvas.js) and its transcript reader (feeds/transcript.js). The feed is a CLIENT of
// the one running SessionCanvas server (S1): it only GETs /api/sessions and /api/stream; it never starts serve.js. The reader turns
// transcript lines into facts: turn open / closed, pending tool calls, helpers, activity type + step, files, last lines, usage, title.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), http = require('http');
const { createSessionModel } = require('../shell/lib/sessions.js');
const { createTranscriptReader } = require('../shell/lib/feeds/transcript.js');
const { createCanvasFeed } = require('../shell/lib/feeds/canvas.js');

const FIX = path.join(__dirname, 'a2-4-fixtures');
const LINES = fs.readFileSync(path.join(FIX, 'transcript.jsonl'), 'utf8').split('\n').filter(l => l.trim());
const SUB = fs.readFileSync(path.join(FIX, 'subagent.jsonl'), 'utf8').split('\n').filter(l => l.trim());
const A = 'aaaaaaaa-1111-4111-8111-111111111111';
const T = s => Date.parse('2026-12-15T' + s + 'Z');

const modelAt = iso => createSessionModel({ now: () => T(iso) });

test('reader: one full turn → closed, title, files relative, last lines, usage counted once per message', () => {
  const m = modelAt('21:54:30');
  const r = createTranscriptReader();
  m.ingest(A, r.batch(LINES.slice(0, 15)), 'canvas');
  const v = m.view(A);
  assert.deepStrictEqual([v.state, v.why, v.turn.open], ['idle', 'turn-end', false]);
  assert.strictEqual(v.title, 'Session store for Asztal 2.0');
  assert.deepStrictEqual(v.where, { project: 'Planner_VRG_U100', worktree: 'maple', branch: 'dn/maple' });
  assert.deepStrictEqual(v.files, [{ path: 'Dashboard/shell/lib/sessions.js', op: 'edit', at: T('21:51:00') }]);
  assert.deepStrictEqual(v.lines.map(l => l.text), ['The store is in. One test fails; fixing next.']);
  assert.strictEqual(v.usage.context.used, 5 + 200 + 52500);
  assert.strictEqual(v.usage.tokens.output, 400 + 900 + 200 + 100 + 80);
  assert.strictEqual(v.who.model, 'claude-opus-5-5');
  assert.strictEqual(v.activity.type, 'text');
  assert.ok(!JSON.stringify(v).includes('C:\\\\VRG'), 'no absolute path in the view');
});

test('reader: line by line — thinking, read, edit, helper running, test command failing', () => {
  const m = modelAt('21:53:41');
  const r = createTranscriptReader();
  const step = n => { for (const l of LINES.slice(0, n)) { const f = r.line(l); if (f) m.ingest(A, f, 'canvas'); } return m.view(A); };
  let v = step(3);
  assert.deepStrictEqual([v.state, v.title], ['running', 'Build the session store, then run the tests.']);
  v = step(4); assert.strictEqual(v.activity.type, 'think');
  const r2 = createTranscriptReader(), m2 = modelAt('21:52:30');
  for (const l of LINES.slice(0, 9)) { const f = r2.line(l); if (f) m2.ingest(A, f, 'canvas'); }
  v = m2.view(A);
  assert.deepStrictEqual([v.activity.type, v.activity.step, v.helpers, v.state, v.why], ['spawn', 'Review the store', 1, 'running', 'tool']);
  const r3 = createTranscriptReader(), m3 = modelAt('21:53:41');
  for (const l of LINES.slice(0, 11)) { const f = r3.line(l); if (f) m3.ingest(A, f, 'canvas'); }
  v = m3.view(A);
  assert.deepStrictEqual([v.activity.type, v.activity.step, v.helpers], ['test', 'Run the store test', 0]);
  const f12 = r3.line(LINES[11]); m3.ingest(A, f12, 'canvas');
  assert.deepStrictEqual([m3.view(A).activity.type, m3.view(A).activity.step], ['error', 'Bash']);
});

test('reader: a quick tool left pending past 8 s reads as a permission ask (waiting); before that it is running', () => {
  const r = createTranscriptReader();
  const facts = r.batch(LINES);
  const early = modelAt('21:59:43'); early.ingest(A, facts, 'canvas');
  assert.deepStrictEqual([early.view(A).state, early.view(A).why, early.view(A).pending.tool], ['running', 'tool', 'Edit']);
  const late = modelAt('22:00:00'); late.ingest(A, facts, 'canvas');
  assert.deepStrictEqual([late.view(A).state, late.view(A).why], ['waiting', 'permission?']);
  assert.strictEqual(late.view(A).title, 'Session store for Asztal 2.0', 'the ai-title outranks a later prompt');
});

test('reader: subagent lines move the activity, never the main turn', () => {
  const m = modelAt('21:52:30');
  const r = createTranscriptReader();
  m.ingest(A, r.batch(LINES.slice(0, 9)), 'canvas');
  m.ingest(A, r.batch(SUB.slice(0, 2), 'agent-a1'), 'canvas');
  const v = m.view(A);
  assert.deepStrictEqual([v.activity.type, v.activity.step, v.activity.agent], ['read', 'createSessionModel · Dashboard', 'agent-a1']);
  assert.deepStrictEqual([v.turn.open, v.helpers, v.state], [true, 1, 'running']);
  m.ingest(A, r.batch(SUB.slice(2), 'agent-a1'), 'canvas');
  assert.strictEqual(m.view(A).turn.open, true, "a helper's end_turn does not close the main turn");
});

test('reader: an interrupt closes the turn; meta and <command> lines are not prompts; junk is ignored', () => {
  const m = modelAt('21:59:50');
  const r = createTranscriptReader();
  const u = (content, ts, extra) => JSON.stringify(Object.assign({ type: 'user', message: { role: 'user', content }, timestamp: '2026-12-15T' + ts + 'Z' }, extra || {}));
  assert.strictEqual(r.line('not json'), null);
  assert.strictEqual(r.line(''), null);
  assert.strictEqual(r.line(u('<command-name>/clear</command-name>', '21:59:00')), null);
  assert.strictEqual(r.line(u('hello', '21:59:00', { isMeta: true })), null);
  m.ingest(A, r.line(u('go', '21:59:10')), 'canvas');
  assert.strictEqual(m.view(A).state, 'running');
  m.ingest(A, r.line(u([{ type: 'text', text: '[Request interrupted by user for tool use]' }], '21:59:20')), 'canvas');
  assert.deepStrictEqual([m.view(A).state, m.view(A).turn.open], ['idle', false]);
});

test('the feed follows the server: GET /api/sessions, then /api/stream for the recent ones only; nothing else is asked', async () => {
  const m = createSessionModel({ now: () => T('21:54:30') });
  const asked = [];
  const OLD = 'dddddddd-4444-4444-8444-444444444444';
  const server = http.createServer((req, res) => {
    asked.push(req.method + ' ' + req.url.split('?')[0]);
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/api/sessions') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ roots: ['A'], sessions: [
        { file: '0/C--VRG-maple/' + A + '.jsonl', id: A, mtime: Date.now() - 1000, size: 9, account: 'A', project: 'maple', title: 'Build the session store' },
        { file: '0/C--VRG/' + OLD + '.jsonl', id: OLD, mtime: Date.now() - 86400000, size: 9, account: 'B', project: 'x', title: 'old' },
        { file: '../../etc/passwd', id: 'eeeeeeee-5555-4555-8555-555555555555', mtime: Date.now(), size: 1, account: 'A' },
      ] }));
      return;
    }
    if (u.pathname === '/api/stream' && u.searchParams.get('f') === '0/C--VRG-maple/' + A + '.jsonl') {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.write('event: hello\ndata: {"now":1}\n\n');
      res.write('data: ' + JSON.stringify({ agent: 'root', lines: LINES.slice(0, 15) }) + '\n\n');
      res.write('event: ready\ndata: {}\n\n');
      return;                                                     // kept open, as the real server does
    }
    res.writeHead(404).end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const f = createCanvasFeed({ model: m, url: 'http://127.0.0.1:' + server.address().port, pollMs: 50 });
  f.start();
  const until = async (cond, ms = 3000) => { const t0 = Date.now(); while (!cond()) { if (Date.now() - t0 > ms) throw new Error('timeout'); await new Promise(r => setTimeout(r, 10)); } };
  try {
    await until(() => m.view(A) && m.view(A).title === 'Session store for Asztal 2.0');
    await new Promise(r => setTimeout(r, 120));                   // a few more polls: the stream is not opened twice
    const v = m.view(A);
    assert.deepStrictEqual([v.state, v.who.account, v.sources.canvas > 0], ['idle', 'A', true]);
    assert.strictEqual(m.view(OLD), null, 'an old session is not followed');
    assert.deepStrictEqual(f.status().streams, [A]);
    assert.strictEqual(f.status().up, true);
    assert.ok(asked.every(a => a === 'GET /api/sessions' || a === 'GET /api/stream'), asked.join(', '));
    assert.strictEqual(asked.filter(a => a === 'GET /api/stream').length, 1);
  } finally {
    f.stop();
    server.closeAllConnections && server.closeAllConnections();
    await new Promise(r => server.close(r));
  }
  assert.deepStrictEqual(f.status().streams, []);
});

test('follow(id) keeps an old session streamed; a server that is down is only retried, never started', async () => {
  const m = createSessionModel();
  const f = createCanvasFeed({ model: m, url: 'http://127.0.0.1:1', pollMs: 20 });
  const OLD = 'dddddddd-4444-4444-8444-444444444444';
  f.follow(OLD);
  assert.deepStrictEqual(f.ingestList([{ file: '0/p/' + OLD + '.jsonl', id: OLD, mtime: 1, account: 'B', title: 'old' }]), [OLD]);
  f.unfollow(OLD);
  assert.deepStrictEqual(f.ingestList([{ file: '0/p/' + OLD + '.jsonl', id: OLD, mtime: 1 }]), []);
  f.start();
  await new Promise(r => setTimeout(r, 70));
  const s = f.status();
  f.stop();
  assert.strictEqual(s.up, false);
  assert.ok(s.err);
  const src = fs.readFileSync(path.join(__dirname, '..', 'shell', 'lib', 'feeds', 'canvas.js'), 'utf8');
  assert.ok(!/child_process|spawn\(|fork\(|serve\.js['"]\)/.test(src.replace(/^\s*\/\/.*$/gm, '')), 'the feed never starts a server');
});
