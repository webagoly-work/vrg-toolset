// A2-1 Lapok 2 (Asztal 2.0): the tile engine grown from WP-46 in shell/lib/sheets.js — an N × M grid per sheet, sheet.face (+ session),
// run / view windows (K6), and the v1 → v2 doc migration (a v1 doc stays valid and every op hands back v2).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../shell/lib/sheets.js');

const T = (c, r, w, h) => ({ c, r, w, h });
const tile = (d, id) => { const w = L.findWin(d, id).win; return T(w.c, w.r, w.w, w.h); };
const win = (id, kind, c, r, w, h, extra) => Object.assign({ id, kind, open: 'pane:' + kind, state: {}, c, r, w, h, max: false }, extra || {});
// a WP-46 (v1) doc as 1.x saved it: no face, no grid, no own
const v1doc = () => ({ v: 1, active: 's1', bar: 'top', mine: [{ id: 'mine-1', name: 'Saját', wins: [{ open: 'pane:term', state: {}, c: 0, r: 0, w: 2, h: 2 }] }], sheets: [
  { id: 's1', name: 'Iroda', focus: 'a', wins: [win('a', 'term', 0, 0, 2, 2), win('b', 'git', 2, 0, 2, 4)] },
  { id: 's2', name: 'Munkamenetek', focus: '', board: { kind: 'sessions', show: { origin: true, color: true, title: true, note: true } }, wins: [win('c', 'sessions', 0, 0, 4, 4)] },
] });

test('empty() is v2; v1 docs stay valid; a v2 key on a v1 doc (or a v1 sheet in a v2 doc) is refused', () => {
  assert.equal(L.VERSION, 2);
  assert.equal(L.empty().v, 2);
  assert.deepEqual(L.validate(L.empty()), { ok: true });
  assert.deepEqual(L.validate(v1doc()), { ok: true }, 'a WP-46 doc is still read');
  const mixed = v1doc(); mixed.sheets[0].face = 'free';
  assert.equal(L.validate(mixed).err, 'sheet-keys', 'v1 sheets carry no face');
  const own1 = v1doc(); own1.sheets[0].wins[0].own = 'run';
  assert.equal(L.validate(own1).err, 'win-keys', 'v1 windows carry no own');
  const v2 = Object.assign(v1doc(), { v: 2 });
  assert.equal(L.validate(v2).err, 'sheet-keys', 'a v2 sheet must say its face and grid');
  assert.equal(L.validate({ v: 3, active: '', bar: 'top', sheets: [], mine: [] }).err, 'doc', 'an unknown version is refused');
});

test('migrate: v1 → v2 (sessions board = overview, the rest free, 4 × 4, own from the kind); v2 → itself; bad → null', () => {
  const d1 = v1doc(), m = L.migrate(d1);
  assert.equal(m.v, 2);
  assert.deepEqual(L.validate(m), { ok: true });
  assert.deepEqual(m.sheets.map(s => [s.face, s.cols, s.rows]), [['free', 4, 4], ['overview', 4, 4]]);
  assert.deepEqual(L.wins(m).map(w => [w.id, w.own]), [['a', 'run'], ['b', 'view'], ['c', 'view']]);
  assert.deepEqual(m.mine, d1.mine, 'presets need no change: a v1 preset is a valid v2 preset');
  assert.equal(d1.v, 1, 'the input is not touched');
  assert.equal(L.migrate(m), m);
  assert.equal(L.migrate({ v: 1 }), null);
});

test('every op takes a v1 doc and hands back v2; an op that cannot apply hands back the same v1 object', () => {
  const d1 = v1doc();
  const d = L.focusWin(d1, 'b');
  assert.equal(d.v, 2);
  assert.equal(L.sheetOf(d, 's1').focus, 'b');
  assert.equal(L.sheetOf(d, 's1').face, 'free');
  assert.equal(L.focusWin(d1, 'a'), d1, 'already focused: nothing to do, the same object');
  assert.equal(L.closeWin(d1, 'nope'), d1);
  assert.equal(L.move(d1, 'a', { c: 2, r: 0 }), d1, 'b is in the way and not the same size');
  const r = L.resize(d1, 'a', 's', { c: 0, r: 3 });
  assert.equal(r.v, 2);
  assert.deepEqual(tile(r, 'a'), T(0, 0, 2, 4));
});

test('N × M: a 6 × 3 sheet takes tiles up to its own edges, never past them', () => {
  let d = L.addSheet(L.empty(), 'Széles', [], { cols: 6, rows: 3 });
  const s = L.sheetOf(d, 's1');
  assert.deepEqual([s.face, s.cols, s.rows], ['free', 6, 3]);
  assert.deepEqual(L.dims(s), { cols: 6, rows: 3 });
  assert.deepEqual(L.fullOf(s), T(0, 0, 6, 3));
  assert.equal(L.occupancy(s).length, 18);
  d = L.openWin(d, 's1', { id: 'x', kind: 'files', open: 'pane:files', state: {} }, { c: 5, r: 2 }, { max: false });
  assert.deepEqual(tile(d, 'x'), T(5, 2, 1, 1), 'column 5 exists on a 6-wide sheet');
  assert.equal(L.findWin(d, 'x').win.own, 'view');
  d = L.resize(d, 'x', 'nw', { c: 0, r: 0 });
  assert.deepEqual(tile(d, 'x'), T(0, 0, 6, 3), 'the whole grid');
  d = L.minimize(d, 'x');
  d = L.move(d, 'x', { c: 9, r: 9 });
  assert.deepEqual(tile(d, 'x'), T(5, 2, 1, 1), 'clamped to the last cell of this grid');
  d = L.maximize(d, 'x');
  assert.deepEqual(L.view(L.sheetOf(d, 's1'))[0].rect, T(0, 0, 6, 3), 'max covers this grid, not 4 × 4');
  assert.equal(L.addSheet(L.empty(), 'X', [win('w', 'git', 0, 0, 1, 1)], { cols: 13, rows: 2 }).sheets.length, 0, 'over 12 → refused');
  assert.equal(L.addSheet(L.empty(), 'X', [win('w', 'git', 3, 0, 1, 1)], { cols: 3, rows: 3 }).sheets.length, 0, 'a tile off the grid → refused');
});

test('setGrid: grows freely, shrinks only while every tile still fits', () => {
  let d = L.addSheet(L.empty(), 'A', [win('a', 'git', 0, 0, 2, 2), win('b', 'files', 3, 3, 1, 1)]);
  assert.equal(L.setGrid(d, 's1', 3, 3), d, 'b sits in column 3');
  d = L.setGrid(d, 's1', 8, 5);
  assert.deepEqual(L.dims(L.sheetOf(d, 's1')), { cols: 8, rows: 5 });
  assert.equal(L.setGrid(d, 's1', 8, 5), d, 'no change');
  assert.equal(L.setGrid(d, 's1', 0, 5), d);
  d = L.closeWin(d, 'b');
  d = L.setGrid(d, 's1', 2, 2);
  assert.deepEqual(L.dims(L.sheetOf(d, 's1')), { cols: 2, rows: 2 });
  assert.equal(L.freeCell(L.sheetOf(d, 's1')), null, 'a 2 × 2 tile fills a 2 × 2 sheet');
  assert.equal(L.openWin(d, 's1', { id: 'z', kind: 'note', open: 'pane:note' }), d, 'no free cell');
});

test('moveToSheet across grids: the tile is kept when it fits there, else one free cell', () => {
  let d = L.addSheet(L.empty(), 'Nagy', [win('a', 'git', 4, 4, 2, 2)], { cols: 6, rows: 6 });
  d = L.addSheet(d, 'Kicsi', [], { cols: 2, rows: 2 });
  d = L.moveToSheet(d, 'a', 's2');
  assert.equal(L.findWin(d, 'a').sheet.id, 's2');
  assert.deepEqual(tile(d, 'a'), T(0, 0, 1, 1));
});

test('sheet.face and session: set, bind, unbind; one sheet per session; a session id only on a session sheet', () => {
  let d = L.addSheet(L.empty(), 'Munka', [], { face: 'session', session: 'abc-123' });
  assert.equal(L.sheetOf(d, 's1').session, 'abc-123');
  assert.equal(L.sessionSheet(d, 'abc-123').id, 's1');
  assert.equal(L.sessionSheet(d, 'nincs'), null);
  assert.equal(L.addSheet(d, 'Másik', [], { face: 'session', session: 'abc-123' }), d, 'the same session twice → refused');
  assert.equal(L.addSheet(d, 'Szabad', [], { face: 'free', session: 'x' }), d, 'a free sheet has no session');
  assert.equal(L.addSheet(d, 'Rossz', [], { face: 'tablet' }), d, 'unknown face');
  assert.equal(L.addSheet(d, 'Rossz', [], { face: 'session', session: 'a b' }), d, 'a session id has no spaces');
  d = L.bindSession(d, 's1', 'def-456');
  assert.equal(L.sheetOf(d, 's1').session, 'def-456');
  const unbound = L.bindSession(d, 's1', null);
  assert.equal('session' in L.sheetOf(unbound, 's1'), false);
  assert.equal(L.bindSession(unbound, 's1', null), unbound, 'already unbound');
  d = L.setFace(d, 's1', 'session');
  assert.equal(L.sheetOf(d, 's1').session, 'def-456', 'staying a session sheet keeps the binding');
  d = L.setFace(d, 's1', 'overview');
  assert.deepEqual([L.sheetOf(d, 's1').face, 'session' in L.sheetOf(d, 's1')], ['overview', false], 'leaving the face drops it');
  assert.equal(L.bindSession(d, 's1', 'x'), d, 'only a session sheet binds');
  assert.equal(L.setFace(d, 's1', 'overview'), d);
  assert.equal(L.setFace(d, 's1', 'nope'), d);
});

test('run / view windows (K6): own from the kind, set by hand, kept by moves, reset by setKind; closePlan says whether to ask', () => {
  assert.equal(L.ownOf('term'), 'run');
  assert.equal(L.ownOf('web'), 'view');
  let d = L.addSheet(L.empty(), 'A', [win('t', 'term', 0, 0, 2, 2), win('g', 'git', 2, 0, 1, 1)]);
  assert.deepEqual(L.wins(d).map(w => w.own), ['run', 'view'], 'addSheet fills own in when the caller leaves it out');
  d = L.openWin(d, 's1', { id: 'srv', kind: 'app', open: 'cat:living', state: {}, own: 'run' }, { c: 3, r: 3 });
  assert.equal(L.findWin(d, 'srv').win.own, 'run', 'an app that started its server is a run window');
  assert.deepEqual(L.closePlan(d, 't'), { id: 't', own: 'run', ask: true, kind: 'term', open: 'pane:term', state: {} });
  assert.equal(L.closePlan(d, 'g').ask, false);
  assert.equal(L.closePlan(d, 'nope'), null);
  d = L.setOwn(d, 'g', 'run');
  assert.equal(L.findWin(d, 'g').win.own, 'run');
  assert.equal(L.setOwn(d, 'g', 'run'), d);
  assert.equal(L.setOwn(d, 'g', 'mine'), d);
  d = L.setKind(d, 'g', 'web', 'pane:web');
  assert.equal(L.findWin(d, 'g').win.own, 'view', 'a new kind starts over');
  d = L.addSheet(d, 'B');
  d = L.moveToSheet(d, 't', 's2');
  assert.equal(L.findWin(d, 't').win.own, 'run');
  const bad = L.addSheet(L.empty(), 'A', [win('t', 'term', 0, 0, 1, 1, { own: 'mine' })]);
  assert.equal(bad.sheets.length, 0);
});

test('presets carry face and grid; addFromPreset builds the sheet in one step; savePreset keeps a non-default grid, face and own', () => {
  const p = { id: 'wide', name: 'Széles munka', face: 'session', cols: 6, rows: 4, focus: 1, wins: [
    { open: 'pane:git', state: {}, c: 0, r: 0, w: 1, h: 4 },
    { open: 'pane:term', state: { prof: 'claude-a' }, c: 1, r: 0, w: 4, h: 4 },
    { open: 'pane:note', state: {}, c: 5, r: 0, w: 1, h: 4, own: 'run' },
  ] };
  assert.equal(L.validPreset(p), '');
  assert.equal(L.validPreset(p, 1), 'preset-keys', 'a v1 preset has no face or grid');
  assert.equal(L.validPreset({ ...p, cols: 3 }), 'preset-win', 'a window past the preset grid');
  assert.equal(L.validPreset({ ...p, face: 'x' }), 'preset-face');
  assert.deepEqual(L.presetSheet(p), { face: 'session', cols: 6, rows: 4 });
  assert.deepEqual(L.presetSheet({ id: 'a', name: 'A', wins: [] }), { face: 'free', cols: 4, rows: 4 });
  let d = L.addFromPreset(L.empty(), p, null, { session: 'sess-1' });
  const s = L.sheetOf(d, 's1');
  assert.deepEqual([s.name, s.face, s.cols, s.rows, s.session], ['Széles munka', 'session', 6, 4, 'sess-1']);
  assert.deepEqual(s.wins.map(w => [w.kind, w.own]), [['git', 'view'], ['term', 'run'], ['note', 'run']]);
  assert.equal(s.focus, L.findWin(d, s.wins[1].id).win.id, 'the preset focus');
  const e = L.empty();
  assert.equal(L.addFromPreset(e, { id: 'BAD' }, null), e, 'a bad preset → the same doc');
  d = L.savePreset(d, 's1', 'mine-wide', 'Az enyém');
  const saved = d.mine[0];
  assert.deepEqual([saved.face, saved.cols, saved.rows, saved.focus], ['session', 6, 4, 1]);
  assert.deepEqual(saved.wins.map(w => w.own), [undefined, undefined, 'run'], 'own only where it is not what the kind gives');
  const plainSheet = L.savePreset(L.addSheet(L.empty(), 'A', [win('a', 'git', 0, 0, 1, 1)]), 's1', 'p', 'P').mine[0];
  assert.deepEqual(Object.keys(plainSheet).sort(), ['id', 'name', 'wins'], 'a 1.x-like sheet saves a 1.x-like preset');
});
