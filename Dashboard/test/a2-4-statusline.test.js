// A2-4 M4: the status line feed (shell/lib/feeds/statusline.js) and its drop script (feeds/statusline-post.js). Claude Code's status
// line JSON → usage facts (context %, window, used, cost, 5 h / 7 d limits, model); the drop file is { format:'vrg-statusline',
// version:1 } and the reader refuses any other; a file's name must be the session the JSON names; the script writes atomically and
// never fails the status line.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const { createSessionModel } = require('../shell/lib/sessions.js');
const SL = require('../shell/lib/feeds/statusline.js');

const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, 'a2-4-fixtures', 'statusline.json'), 'utf8'));
const A = 'aaaaaaaa-1111-4111-8111-111111111111';
const SCRIPT = path.join(__dirname, '..', 'shell', 'lib', 'feeds', 'statusline-post.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-a24sl-'));

test('parseStatusLine: the fixture → model, cwd, context, tokens, cost, both limits', () => {
  const p = SL.parseStatusLine(FIX);
  assert.strictEqual(p.id, A);
  assert.deepStrictEqual(p.facts.who, { model: 'claude-opus-5-5' });
  assert.strictEqual(p.facts.where.cwd, FIX.cwd);
  assert.deepStrictEqual(p.facts.usage.context, { pct: 27.4, window: 200000, used: 54800 });
  assert.deepStrictEqual(p.facts.usage.tokens, { input: 812000, output: 41000 });
  assert.deepStrictEqual(p.facts.usage.cost, { usd: 3.4567 });
  assert.deepStrictEqual(p.facts.usage.limits, { fiveHour: { pct: 41, resetsAt: Date.parse('2026-12-16T01:00:00Z') }, sevenDay: { pct: 63.5, resetsAt: 1797811200000 } });
  assert.ok(!JSON.stringify(p.facts).includes('transcript'), 'the transcript path is not kept');
});

test('parseStatusLine: no rate_limits (not a subscriber, or before the first reply) keeps the old limits; bad input → null', () => {
  const m = createSessionModel();
  m.ingest(A, SL.parseStatusLine(FIX).facts, 'statusline');
  const lean = Object.assign({}, FIX, { rate_limits: undefined, cost: { total_cost_usd: 4 } });
  m.ingest(A, SL.parseStatusLine(lean).facts, 'statusline');
  const fiveOnly = Object.assign({}, lean, { rate_limits: { five_hour: { used_percentage: 50, resets_at: 0 } } });
  m.ingest(A, SL.parseStatusLine(fiveOnly).facts, 'statusline');
  const u = m.view(A).usage;
  assert.deepStrictEqual([u.cost.usd, u.limits.fiveHour.pct, u.limits.fiveHour.resetsAt, u.limits.sevenDay.pct], [4, 50, null, 63.5]);
  assert.strictEqual(SL.parseStatusLine(null), null);
  assert.strictEqual(SL.parseStatusLine({ session_id: '../../x' }), null);
  assert.deepStrictEqual(SL.parseStatusLine({ session_id: A }).facts, {});
});

test('drop files: wrap / read; an unknown format or version is refused', () => {
  const d = SL.wrapDrop(FIX, 5);
  assert.deepStrictEqual([d.format, d.version, d.at], ['vrg-statusline', 1, 5]);
  assert.ok(SL.readDrop(JSON.stringify(d)));
  assert.strictEqual(SL.readDrop(JSON.stringify(Object.assign({}, d, { format: 'other' }))), null);
  assert.strictEqual(SL.readDrop(JSON.stringify(Object.assign({}, d, { version: 2 }))), null);
  assert.strictEqual(SL.readDrop('{'), null);
  assert.strictEqual(SL.readDrop(JSON.stringify(FIX)), null, 'a bare status line JSON is not a drop');
});

test('defaultDir: VRG_STATUSLINE_DIR when absolute, else LOCALAPPDATA\\VRG\\statusline', () => {
  assert.strictEqual(SL.defaultDir({ VRG_STATUSLINE_DIR: 'C:\\x\\y' }), 'C:\\x\\y');
  assert.strictEqual(SL.defaultDir({ VRG_STATUSLINE_DIR: 'relative', LOCALAPPDATA: 'C:\\L' }), path.join('C:\\L', 'VRG', 'statusline'));
});

test('the feed reads drops once per change; the name must match the session; bad files are counted, not ingested', () => {
  const dir = tmp();
  try {
    const m = createSessionModel();
    const f = SL.createStatusLineFeed({ model: m, dir });
    assert.ok(SL.writeDrop(dir, FIX));
    assert.strictEqual(SL.writeDrop(dir, Object.assign({}, FIX, { session_id: '..\\..\\evil' })), null, 'a bad id is never a file name');
    const B = 'bbbbbbbb-2222-4222-8222-222222222222';
    fs.writeFileSync(path.join(dir, B + '.json'), JSON.stringify(SL.wrapDrop(FIX, 1)));   // says A, named B
    fs.writeFileSync(path.join(dir, 'cccccccc-3333-4333-8333-333333333333.json'), '{"format":"x"}');
    fs.writeFileSync(path.join(dir, 'notes.json'), '{}');
    assert.strictEqual(f.scan(), 1);
    assert.strictEqual(f.scan(), 0, 'unchanged files are not read again');
    assert.strictEqual(f.status().refused, 2);
    assert.deepStrictEqual(m.ids(), [A]);
    assert.strictEqual(m.view(A).usage.context.pct, 27.4);
    assert.ok(m.view(A).sources.statusline > 0);
    assert.deepStrictEqual(fs.readdirSync(dir).filter(n => n.endsWith('.tmp')), [], 'no temp file left');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a missing drop folder: the feed is down, not broken', () => {
  const f = SL.createStatusLineFeed({ model: createSessionModel(), dir: path.join(os.tmpdir(), 'vrg-no-such-dir-' + process.pid) });
  assert.strictEqual(f.scan(), 0);
  assert.deepStrictEqual([f.status().up, f.status().err], [false, 'ENOENT']);
});

test('statusline-post.js: stdin → drop + one short line; --quiet prints nothing; junk input still exits 0', () => {
  const dir = tmp();
  try {
    const env = Object.assign({}, process.env, { VRG_STATUSLINE_DIR: dir });
    const r = spawnSync(process.execPath, [SCRIPT], { input: JSON.stringify(FIX), env, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, r.stderr);
    assert.strictEqual(r.stdout.trim(), 'Opus 5.5 · ctx 27% · $3.46 · 5h 41%');
    assert.ok(SL.readDrop(fs.readFileSync(path.join(dir, A + '.json'), 'utf8')));
    const q = spawnSync(process.execPath, [SCRIPT, '--quiet'], { input: JSON.stringify(FIX), env, encoding: 'utf8' });
    assert.deepStrictEqual([q.status, q.stdout], [0, '']);
    const j = spawnSync(process.execPath, [SCRIPT], { input: 'not json', env, encoding: 'utf8' });
    assert.deepStrictEqual([j.status, j.stdout.trim()], [0, '']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
