// A2-4 M5: running / waiting / idle / ended, the activity type and step (G6), across the sources; the hub (feeds/index.js) that
// assembles the store and its feeds for main, and the G6 labels.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { createSessionModel, STATES } = require('../shell/lib/sessions.js');
const { activityOf, TYPES } = require('../shell/lib/feeds/activity.js');
const { createSessionHub, describe, STATE_HU, TYPE_HU, TYPE_SIGN, WHY_HU } = require('../shell/lib/feeds/index.js');

const A = 'aaaaaaaa-1111-4111-8111-111111111111';
function clock(t0 = Date.parse('2026-12-15T22:00:00Z')) { let t = t0; const f = () => t; f.add = ms => { t += ms; }; return f; }
const MIN = 60000;

test('state table: a turn, a quick tool pending (permission?), a long tool pending, the ask tools', () => {
  const now = clock();
  const m = createSessionModel({ now });
  m.ingest(A, { turn: { open: true } }, 'link');
  assert.deepStrictEqual([m.view(A).state, m.view(A).why], ['running', 'turn']);
  m.ingest(A, { pending: { tool: 'Read', id: 't1' } }, 'canvas');
  now.add(7000); m.tick();
  assert.deepStrictEqual([m.view(A).state, m.view(A).why], ['running', 'tool']);
  now.add(2000); m.tick();
  assert.deepStrictEqual([m.view(A).state, m.view(A).why], ['waiting', 'permission?']);
  m.ingest(A, { pending: { clear: true, id: 'other' } }, 'canvas');
  assert.strictEqual(m.view(A).state, 'waiting', 'clearing another id keeps it');
  m.ingest(A, { pending: { tool: 'Bash', id: 't2' } }, 'canvas');
  now.add(60000); m.tick();
  assert.deepStrictEqual([m.view(A).state, m.view(A).why], ['running', 'tool'], 'a long tool is work, not an ask');
  m.ingest(A, { pending: { tool: 'AskUserQuestion', id: 't3' } }, 'canvas');
  assert.deepStrictEqual([m.view(A).state, m.view(A).why], ['waiting', 'question']);
  m.ingest(A, { pending: { tool: 'ExitPlanMode', id: 't4' } }, 'canvas');
  assert.deepStrictEqual([m.view(A).state, m.view(A).why], ['waiting', 'plan']);
});

test('state table: an explicit ask (the shell sees the pty prompt) waits until the turn closes or the ask clears', () => {
  const now = clock();
  const m = createSessionModel({ now });
  m.ingest(A, { turn: { open: true } }, 'link');
  m.ingest(A, { ask: { kind: 'permission', text: 'Allow Bash: npm test?' } }, 'shell');
  assert.deepStrictEqual([m.view(A).state, m.view(A).why, m.view(A).ask.text], ['waiting', 'permission', 'Allow Bash: npm test?']);
  m.ingest(A, { ask: null }, 'shell');
  assert.strictEqual(m.view(A).state, 'running');
  m.ingest(A, { ask: { kind: 'question' } }, 'shell');
  now.add(1000); m.ingest(A, { turn: { open: false } }, 'canvas');
  assert.deepStrictEqual([m.view(A).state, m.view(A).ask], ['idle', null]);
  assert.strictEqual(m.ingest(A, { ask: { kind: 'bogus' } }, 'shell'), false, 'an unknown ask kind is ignored');
});

test('state table: stale turns, ended by the process marker, by age, by vrg-link; new activity reopens', () => {
  const now = clock();
  let live = null;
  const m = createSessionModel({ now, alive: () => live });
  m.ingest(A, { turn: { open: true } }, 'canvas');
  now.add(11 * MIN); m.tick();
  assert.deepStrictEqual([m.view(A).state, m.view(A).why], ['idle', 'stale']);
  m.ingest(A, { live: true }, 'link'); m.tick();
  assert.strictEqual(m.view(A).state, 'running', "vrg-link's live ping keeps a long turn running");
  now.add(31000); m.tick();
  assert.deepStrictEqual([m.view(A).state, m.view(A).why], ['idle', 'stale'], 'a board that went quiet: its live flag no longer counts');
  m.ingest(A, { live: true }, 'link'); m.tick();
  assert.strictEqual(m.view(A).state, 'running');
  m.ingest(A, { live: false, turn: { open: false } }, 'link');
  live = true; now.add(2 * 3600 * 1000); m.tick();
  assert.deepStrictEqual([m.view(A).state, m.view(A).why], ['idle', 'turn-end'], 'a live process: idle however long');
  live = false; m.tick();
  assert.deepStrictEqual([m.view(A).state, m.view(A).why], ['ended', 'gone']);
  live = null; m.tick();
  assert.deepStrictEqual([m.view(A).state, m.view(A).why], ['ended', 'old'], 'no marker known: ended after 30 min quiet');
  const now2 = clock();
  const m2 = createSessionModel({ now: now2 });
  m2.ingest(A, { turn: { open: true } }, 'link');
  now2.add(1000); m2.ingest(A, { ended: now2() }, 'link');
  assert.deepStrictEqual([m2.view(A).state, m2.view(A).why, m2.view(A).turn.open], ['ended', 'end', false]);
  now2.add(1000); m2.ingest(A, { turn: { open: true } }, 'canvas');
  assert.deepStrictEqual([m2.view(A).state, m2.view(A).endedAt], ['running', 0], 'resumed: running again');
});

test('tick pushes a state that changed by time alone', () => {
  const now = clock();
  const m = createSessionModel({ now });
  const got = [];
  m.ingest(A, { turn: { open: true }, pending: { tool: 'Edit', id: 'e' } }, 'canvas');
  m.subscribe('session.state', p => got.push(p.state + ':' + p.why), { session: A });
  m.tick();
  now.add(9000); m.tick(); m.tick();
  assert.deepStrictEqual(got, ['waiting:permission?']);
});

test('activityOf: types and steps (G6), steps never absolute paths', () => {
  const t = (tool, input) => { const a = activityOf(tool, input); return a.type + '|' + a.step; };
  assert.strictEqual(t('Edit', { file_path: 'C:\\VRG\\x\\sessions.js' }), 'edit|sessions.js');
  assert.strictEqual(t('Write', { file_path: '/home/u/a.md' }), 'edit|a.md');
  assert.strictEqual(t('Read', { file_path: 'C:\\a\\b.txt' }), 'read|b.txt');
  assert.strictEqual(t('Grep', { pattern: 'createSessionModel', path: 'C:\\VRG\\Dashboard' }), 'read|createSessionModel · Dashboard');
  assert.strictEqual(t('Bash', { command: 'node --test C:/VRG/Full/Dashboard/test/a2-4-store.test.js' }), 'test|node --test a2-4-store.test.js');
  assert.strictEqual(t('PowerShell', { command: 'powershell -File launcher\\test\\selftest.ps1' }).split('|')[0], 'test');
  assert.strictEqual(t('Bash', { command: 'node tools/build-hub.js' }).split('|')[0], 'build');
  assert.strictEqual(t('Bash', { command: 'git commit -m "x"', description: 'Commit M1' }), 'commit|Commit M1');
  assert.strictEqual(t('Bash', { command: 'git log --oneline -3' }).split('|')[0], 'git');
  assert.strictEqual(t('Bash', { command: 'ls -la' }), 'cmd|ls -la');
  assert.strictEqual(t('Agent', { description: 'Review', subagent_type: 'theresa' }), 'spawn|Review');
  assert.strictEqual(t('WebFetch', { url: 'https://code.claude.com/docs/en/statusline' }), 'web|code.claude.com');
  assert.strictEqual(t('TodoWrite', { todos: [{ content: 'a', status: 'completed' }, { content: 'b', activeForm: 'Writing tests', status: 'in_progress' }] }), 'tool|Writing tests');
  assert.strictEqual(t('mcp__vrg-stack__stack_search', {}), 'tool|vrg-stack stack_search');
  assert.strictEqual(t('AskUserQuestion', {}), 'ask|question');
  assert.strictEqual(t('', {}), '|');
  for (const ty of TYPES) assert.ok(TYPE_HU[ty] && TYPE_SIGN[ty], 'labelled: ' + ty);
  for (const s of STATES) assert.ok(STATE_HU[s], 'labelled: ' + s);
});

test('describe: the three G6 facts ready to draw', () => {
  const m = createSessionModel();
  m.ingest(A, { turn: { open: true }, activity: { type: 'test', step: 'node --test a.js' } }, 'canvas');
  assert.deepStrictEqual(describe(m.view(A)), { running: true, state: 'running', stateHu: 'fut', why: 'turn', whyHu: WHY_HU.turn, type: 'test',
    typeHu: 'teszt', sign: '▪', step: 'node --test a.js', agent: '' });
  assert.strictEqual(describe(null), null);
});

test('the hub: model + feeds, ended told by sessions.running(id); start / stop leaves nothing running', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-a24hub-'));
  const srv = http.createServer(); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const dead = 'http://127.0.0.1:' + srv.address().port; await new Promise(r => srv.close(r));
  const now = clock();
  let running = true;
  const hub = createSessionHub({ sessions: { running: () => running }, machine: 'TEST-PC', linkUrl: dead, canvasUrl: dead, statuslineDir: dir, now });
  try {
    hub.model.ingest(A, { turn: { open: false } }, 'canvas');
    now.add(5 * MIN); hub.model.tick();
    assert.strictEqual(hub.model.view(A).state, 'idle');
    running = false; hub.model.tick();
    assert.strictEqual(hub.model.view(A).state, 'ended');
    assert.strictEqual(hub.model.view(A).who.machine, 'TEST-PC');
    const before = process.getActiveResourcesInfo().filter(r => r === 'Timeout').length;
    hub.start();
    await new Promise(r => setTimeout(r, 60));
    const st = hub.status();
    assert.deepStrictEqual([st.link.up, st.canvas.up, st.statusline.up], [false, false, true]);
    hub.stop();
    await new Promise(r => setTimeout(r, 30));
    const after = process.getActiveResourcesInfo().filter(r => r === 'Timeout').length;
    assert.ok(after <= before, 'no timer left: before ' + before + ', after ' + after);
    const off = createSessionHub({ feeds: { link: false, canvas: false, statusline: false } });
    assert.deepStrictEqual([off.link, off.canvas, off.statusline], [null, null, null]);
  } finally { hub.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
});
