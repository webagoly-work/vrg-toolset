// A2-4 M1: the session model's store (shell/lib/sessions.js createSessionModel) — one record per Claude Code session id, fed by facts
// from the feeds, read by tiles through views (no absolute path) and channel pushes (changes only, per slice).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createSessionModel, placeOf, fileFor, createSessions, CHANNELS } = require('../shell/lib/sessions.js');

const ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const ID2 = 'bbbbbbbb-2222-4222-8222-222222222222';
const CWD = 'C:\\VRG\\Full\\Planner_VRG_U100\\.claude\\worktrees\\maple';

function clock(t0 = Date.parse('2026-12-15T22:00:00Z')) { let t = t0; const f = () => t; f.add = ms => { t += ms; }; return f; }

test('ingest refuses bad ids, bad sources and non-objects', () => {
  const m = createSessionModel();
  assert.strictEqual(m.ingest('not-a-uuid', { turn: { open: true } }, 'link'), false);
  assert.strictEqual(m.ingest(ID, null, 'link'), false);
  assert.strictEqual(m.ingest(ID, { turn: { open: true } }, 'pty-screen'), false);
  assert.deepStrictEqual(m.ids(), []);
});

test('a record grows from facts; the view carries no absolute path', () => {
  const now = clock();
  const m = createSessionModel({ now, machine: 'DESKTOP-EE24ALH' });
  m.ingest(ID, { who: { account: 'A', model: 'claude-opus-5-5', pack: 'night' }, where: { cwd: CWD, branch: 'dn/maple' } }, 'link');
  m.ingest(ID, { file: { path: CWD + '\\Dashboard\\shell\\lib\\sessions.js', op: 'edit' } }, 'canvas');
  m.ingest(ID, { file: { path: 'D:\\elsewhere\\notes.txt', op: 'read' } }, 'canvas');
  const r = m.get(ID), v = m.view(ID);
  assert.strictEqual(r.where.cwd, CWD);
  assert.deepStrictEqual(v.where, { project: 'Planner_VRG_U100', worktree: 'maple', branch: 'dn/maple' });
  assert.strictEqual(v.who.devline, 'maple');
  assert.strictEqual(v.who.machine, 'DESKTOP-EE24ALH');
  assert.deepStrictEqual(v.files.map(f => f.path).sort(), ['Dashboard/shell/lib/sessions.js', 'notes.txt']);
  assert.ok(!JSON.stringify(v).includes('C:\\\\'), 'no absolute path in the view');
  assert.ok(!JSON.stringify(m.list()).includes('worktrees\\\\'), 'no absolute path in the list');
});

test('turn facts: the newest wins, a late replay never reopens a closed turn', () => {
  const now = clock();
  const m = createSessionModel({ now });
  const t0 = now();
  m.ingest(ID, { turn: { open: true, at: t0 } }, 'link');
  assert.strictEqual(m.view(ID).state, 'running');
  m.ingest(ID, { turn: { open: false, at: t0 + 5000 } }, 'link');
  assert.strictEqual(m.view(ID).state, 'idle');
  m.ingest(ID, { turn: { open: true, at: t0 + 1000 } }, 'canvas');   // the canvas replays the transcript later
  assert.strictEqual(m.view(ID).state, 'idle');
  assert.strictEqual(m.view(ID).why, 'turn-end');
});

test('channels push their own slice, changes only, to the named session or every one', () => {
  const now = clock();
  const m = createSessionModel({ now });
  const got = { state: [], usage: [], all: [], list: [] };
  m.subscribe('session.state', p => got.state.push(p.state), { session: ID });
  m.subscribe('session.usage', p => got.usage.push(p.context.pct), { session: ID });
  m.subscribe('session.state', (p, meta) => got.all.push(meta.session));
  m.subscribe('sessions', l => got.list.push(l.length));
  m.ingest(ID, { turn: { open: true } }, 'link');
  m.ingest(ID, { activity: { type: 'read', step: 'a.js' } }, 'canvas');   // state unchanged → no state push
  m.ingest(ID2, { turn: { open: true } }, 'link');
  m.ingest(ID, { usage: { context: { used: 50000, window: 200000 } } }, 'statusline');
  assert.deepStrictEqual(got.state, ['running']);
  assert.deepStrictEqual(got.usage, [null, 25]);
  assert.deepStrictEqual(got.all, [ID, ID2]);
  assert.deepStrictEqual(got.list.slice(-1), [2]);
  assert.ok(CHANNELS.includes('session.files') && CHANNELS.includes('sessions'));
  const off = m.subscribe('session.lines', () => assert.fail('unsubscribed'), { session: ID });
  off();
  m.ingest(ID, { line: { text: 'Kész.' } }, 'canvas');
});

test('claim / release: shell-started sessions are not outside (A2-Q6)', () => {
  const m = createSessionModel();
  m.ingest(ID, { turn: { open: true } }, 'canvas');
  assert.strictEqual(m.view(ID).outside, true);
  m.claim(ID, { term: 't7', account: 'B' });
  assert.deepStrictEqual([m.view(ID).outside, m.view(ID).term, m.view(ID).who.account], [false, 't7', 'B']);
  assert.deepStrictEqual(m.list({ outside: false }).map(v => v.id), [ID]);
  m.release(ID);
  assert.strictEqual(m.view(ID).outside, true);
});

test('files and lines are bounded and ordered; usage keeps what a fact leaves out', () => {
  const now = clock();
  const m = createSessionModel({ now });
  m.ingest(ID, { where: { cwd: CWD } }, 'canvas');
  for (let i = 0; i < 50; i++) { now.add(10); m.ingest(ID, { file: { path: CWD + '\\f' + i + '.js', op: 'edit' } }, 'canvas'); }
  for (let i = 0; i < 5; i++) { now.add(10); m.ingest(ID, { line: { text: 'line ' + i } }, 'canvas'); }
  const v = m.view(ID);
  assert.strictEqual(v.files.length, 40);
  assert.strictEqual(v.files[0].path, 'f49.js');
  assert.deepStrictEqual(v.lines.map(l => l.text), ['line 2', 'line 3', 'line 4']);
  m.ingest(ID, { usage: { cost: { usd: 1.25 }, limits: { fiveHour: { pct: 40, resetsAt: 1 } } } }, 'statusline');
  m.ingest(ID, { usage: { context: { pct: 12 } } }, 'statusline');
  const u = m.view(ID).usage;
  assert.deepStrictEqual([u.cost.usd, u.limits.fiveHour.pct, u.limits.sevenDay, u.context.pct], [1.25, 40, null, 12]);
});

test('the store keeps at most `keep` records, dropping ended ones first', () => {
  const now = clock();
  const m = createSessionModel({ now, keep: 3 });
  const id = n => `0000000${n}-0000-4000-8000-000000000000`;
  m.ingest(id(1), { turn: { open: true } }, 'link'); now.add(1);
  m.ingest(id(2), { ended: now() }, 'link'); now.add(1);
  m.ingest(id(3), { turn: { open: true } }, 'link'); now.add(1);
  m.ingest(id(4), { turn: { open: true } }, 'link');
  assert.deepStrictEqual(m.ids().sort(), [id(1), id(3), id(4)]);
});

test('placeOf / fileFor helpers', () => {
  assert.deepStrictEqual(placeOf(CWD), { project: 'Planner_VRG_U100', worktree: 'maple' });
  assert.deepStrictEqual(placeOf('C:\\work\\x'), { project: 'x', worktree: '' });
  assert.strictEqual(fileFor('C:/work/x/a/b.js', 'C:\\work\\x'), 'a/b.js');
  assert.strictEqual(fileFor('C:\\other\\b.js', 'C:\\work\\x'), 'b.js');
  assert.strictEqual(fileFor('src/a.js', ''), 'src/a.js');
  assert.strictEqual(fileFor('..\\..\\secret.txt', 'C:\\work'), 'secret.txt');
  assert.strictEqual(fileFor('\\\\server\\share\\f.txt', ''), 'f.txt');
});

test('createSessions gains running(id): a live marker, bad ids false', () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-a24-'));
  fs.mkdirSync(path.join(dir, 'sessions'));
  fs.writeFileSync(path.join(dir, 'sessions', '4242.json'), JSON.stringify({ pid: 4242, sessionId: ID }));
  const s = createSessions({ roots: [{ account: 'A', dir }], alive: pid => pid === 4242 });
  assert.strictEqual(s.running(ID), true);
  assert.strictEqual(s.running(ID2), false);
  assert.strictEqual(s.running('../x'), false);
  fs.rmSync(dir, { recursive: true, force: true });
});
