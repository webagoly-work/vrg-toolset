// A2-4 M6: the whole session model on fixtures — the hub (feeds/index.js) with a fake Vezérlőmező board (vrg-link SSE), a fake
// SessionCanvas (list + stream) and a status line drop folder, all three on one session: the record merges them (who from the board,
// files / lines / title from the transcript, usage from the status line), the state follows the newest fact, tiles get pushes on
// their channels, and stop() leaves nothing running. Every fake server binds 127.0.0.1:0 and is closed by the test.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { createSessionHub } = require('../shell/lib/feeds/index.js');
const { writeDrop } = require('../shell/lib/feeds/statusline.js');

const FIX = path.join(__dirname, 'a2-4-fixtures');
const A = 'aaaaaaaa-1111-4111-8111-111111111111';
const LINES = fs.readFileSync(path.join(FIX, 'transcript.jsonl'), 'utf8').split('\n').filter(l => l.trim());
const BOARD = JSON.parse(fs.readFileSync(path.join(FIX, 'link-sessions.json'), 'utf8')).sessions[0];
const STATUS = JSON.parse(fs.readFileSync(path.join(FIX, 'statusline.json'), 'utf8'));

const until = async (cond, ms = 4000) => { const t0 = Date.now(); while (!cond()) { if (Date.now() - t0 > ms) throw new Error('timeout'); await new Promise(r => setTimeout(r, 10)); } };
const listen = srv => new Promise(r => srv.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + srv.address().port)));
const close = srv => { if (srv.closeAllConnections) srv.closeAllConnections(); return new Promise(r => srv.close(r)); };

test('end to end: three feeds, one record, pushes per channel, a clean stop', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-a24e2e-'));
  // the board: one live session working on the fixture's turn
  let boardRes = null;
  const board = http.createServer((req, res) => {
    if (req.url !== '/api/stream') { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    boardRes = res;
    res.write('event: link\ndata: ' + JSON.stringify({ sessions: [Object.assign({}, BOARD, { live: true, working: true, lastAt: Date.now(),
      turnAt: Date.parse('2026-12-15T21:59:00Z'), actAt: Date.parse('2026-12-15T21:59:40Z') })] }) + '\n\n');
  });
  // the canvas: the fixture transcript, the first turn only; more lines are pushed by the test
  let canvasRes = null;
  const canvas = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/api/sessions') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ roots: ['A'], sessions: [{ file: '0/C--VRG-maple/' + A + '.jsonl', id: A, mtime: Date.now(), size: 1, account: 'A', project: 'maple', title: 'x' }] }));
      return;
    }
    if (u.pathname === '/api/stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      canvasRes = res;
      res.write('event: hello\ndata: {}\n\ndata: ' + JSON.stringify({ agent: 'root', lines: LINES.slice(0, 15) }) + '\n\nevent: ready\ndata: {}\n\n');
      return;
    }
    res.writeHead(404).end();
  });
  const [linkUrl, canvasUrl] = await Promise.all([listen(board), listen(canvas)]);
  writeDrop(dir, STATUS);
  const hub = createSessionHub({ sessions: { running: () => true }, machine: 'TEST-PC', linkUrl, canvasUrl, statuslineDir: dir });
  hub.canvas && hub.model;   // (the hub's parts are public)
  const pushed = { state: [], files: 0, usage: 0, list: 0 };
  hub.model.subscribe('session.state', p => pushed.state.push(p.state), { session: A });
  hub.model.subscribe('session.files', () => { pushed.files++; }, { session: A });
  hub.model.subscribe('session.usage', () => { pushed.usage++; }, { session: A });
  hub.model.subscribe('sessions', () => { pushed.list++; });
  try {
    hub.start();
    await until(() => { const v = hub.model.view(A); return v && v.sources.link && v.sources.canvas && v.sources.statusline && v.title === 'Session store for Asztal 2.0'; });
    let v = hub.model.view(A);
    assert.deepStrictEqual([v.who.pack, v.who.ticket, v.who.account, v.who.machine, v.who.devline], ['night-m', 'T-20261215-1', 'A', 'TEST-PC', 'maple']);
    assert.deepStrictEqual(v.where, { project: 'Planner_VRG_U100', worktree: 'maple', branch: 'dn/maple' });
    assert.strictEqual(v.files[0].path, 'Dashboard/shell/lib/sessions.js');
    assert.deepStrictEqual([v.usage.context.pct, v.usage.context.window, v.usage.cost.usd, v.usage.limits.fiveHour.pct], [27.4, 200000, 3.4567, 41]);
    assert.strictEqual(v.state, 'running', "the board's newer open turn (21:59) wins over the transcript's closed one (21:54)");
    assert.ok(!JSON.stringify(hub.model.list()).includes(':\\\\'), 'no absolute path reaches a view');

    // the transcript moves on: the second turn's prompt and a quick Edit; then its end
    const ts = Math.max(Date.now(), Date.parse('2026-12-15T23:00:00Z'));   // after every fixture line, whatever day the test runs
    const line = (o) => JSON.stringify(Object.assign({ cwd: 'C:\\VRG\\Full\\Planner_VRG_U100\\.claude\\worktrees\\maple', sessionId: A, timestamp: new Date(ts).toISOString() }, o));
    canvasRes.write('data: ' + JSON.stringify({ agent: 'root', lines: [
      line({ type: 'assistant', message: { id: 'm9', role: 'assistant', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tE', name: 'Edit', input: { file_path: 'C:\\VRG\\Full\\Planner_VRG_U100\\.claude\\worktrees\\maple\\PROGRESS.md' } }] } }),
    ] }) + '\n\n');
    await until(() => hub.model.view(A).files[0].path === 'PROGRESS.md');
    assert.deepStrictEqual([hub.model.view(A).activity.type, hub.model.view(A).activity.step], ['edit', 'PROGRESS.md']);
    canvasRes.write('data: ' + JSON.stringify({ agent: 'root', lines: [
      line({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tE', content: 'ok' }] }, timestamp: new Date(ts + 1).toISOString() }),
      line({ type: 'assistant', message: { id: 'm10', role: 'assistant', stop_reason: 'end_turn', content: [{ type: 'text', text: 'PROGRESS.md is current.' }] }, timestamp: new Date(ts + 2).toISOString() }),
    ] }) + '\n\n');
    await until(() => hub.model.view(A).state === 'idle');
    v = hub.model.view(A);
    assert.deepStrictEqual(v.lines.slice(-1)[0].text, 'PROGRESS.md is current.');
    assert.ok(pushed.state.includes('running') && pushed.state[pushed.state.length - 1] === 'idle', pushed.state.join(','));
    assert.ok(pushed.files >= 2 && pushed.usage >= 1 && pushed.list >= 1);

    // the status line moves: a new drop is read within a second
    writeDrop(dir, Object.assign({}, STATUS, { context_window: Object.assign({}, STATUS.context_window, { used_percentage: 31 }) }));
    await until(() => hub.model.view(A).usage.context.pct === 31, 3000);

    // the board reports the session's end ('end': reported now but not live)
    boardRes.write('event: link\ndata: ' + JSON.stringify({ sessions: [Object.assign({}, BOARD, { live: false, working: false, lastAt: ts + 10, actAt: ts + 10 })] }) + '\n\n');
    await until(() => hub.model.view(A).state === 'ended');
    assert.strictEqual(hub.model.view(A).why, 'end');
  } finally {
    const before = process.getActiveResourcesInfo().filter(r => r === 'Timeout').length;
    hub.stop();
    await Promise.all([close(board), close(canvas)]);
    await new Promise(r => setTimeout(r, 30));
    const after = process.getActiveResourcesInfo().filter(r => r === 'Timeout').length;
    fs.rmSync(dir, { recursive: true, force: true });
    assert.ok(after < before || after === 0, 'the hub left no timer: before ' + before + ', after ' + after);
    assert.deepStrictEqual(hub.canvas.status().streams, []);
    assert.strictEqual(hub.link.status().up, false);
  }
});
