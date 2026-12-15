// A2-1 Lapok 2: the shipped presets per face (config/presets-2.json, `vrg-sheet-presets` v1) and their reader, sheets.js readShipped().
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const L = require('../shell/lib/sheets.js');

const FILE = path.join(__dirname, '..', 'config', 'presets-2.json');
const cfg = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
const at = w => w.open + '@' + w.c + ',' + w.r + ' ' + w.w + 'x' + w.h;

test('presets-2.json opens with { format, version } and every preset reads clean', () => {
  const j = cfg();
  assert.deepEqual([j.format, j.version], ['vrg-sheet-presets', 1]);
  assert.equal(Object.keys(j)[0], 'format', 'the format comes first');
  const r = L.readShipped(j);
  assert.equal(r.ok, true);
  assert.deepEqual(r.bad, []);
  assert.deepEqual(r.presets.map(p => p.id), ['session-default', 'session-review', 'overview-default', 'overview-night']);
  for (const p of r.presets) {
    assert.equal(L.validPreset({ id: p.id, name: p.name, wins: p.wins, face: p.face, cols: p.cols, rows: p.rows, ...(p.focus === undefined ? {} : { focus: p.focus }) }), '', p.id);
    assert.ok(p.en, p.id + ' has an English title');
  }
});

test('readShipped refuses another format or version whole, and lists a bad preset without throwing', () => {
  assert.deepEqual(L.readShipped({ format: 'vrg-tile', version: 1, presets: [] }), { ok: false, err: 'format' });
  assert.deepEqual(L.readShipped({ format: 'vrg-sheet-presets', version: 2, presets: [] }), { ok: false, err: 'version' });
  assert.deepEqual(L.readShipped({ format: 'vrg-sheet-presets', version: 1 }), { ok: false, err: 'presets' });
  assert.deepEqual(L.readShipped(null), { ok: false, err: 'not-an-object' });
  const good = cfg().presets[0];
  const r = L.readShipped({ format: 'vrg-sheet-presets', version: 1, presets: [
    good, { ...good }, { ...good, id: 'x1', face: 'tablet' }, { ...good, id: 'x2', level: 'boss' }, { ...good, id: 'x3', cols: 1 }, { ...good, id: 'x4', face: undefined }, 7,
  ] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.presets.map(p => p.id), ['session-default']);
  assert.deepEqual(r.bad, [{ id: 'session-default', err: 'preset-id' }, { id: 'x1', err: 'preset-face' }, { id: 'x2', err: 'level' }, { id: 'x3', err: 'preset-win' }, { id: 'x4', err: 'preset-face' }, { id: '?', err: 'preset' }]);
});

test('session-default is the sketch as the Founder answered it (S7): the terminal in the middle 2 x 2 with Changes, Files, Environment; the top middle stays free for launches', () => {
  const p = L.readShipped(cfg()).presets.find(x => x.id === 'session-default');
  assert.deepEqual([p.face, p.cols, p.rows], ['session', 4, 4]);
  assert.deepEqual(p.wins.map(at), ['pane:term@1,1 2x2', 'pane:git@0,0 1x4', 'pane:files@3,0 1x4', 'pane:empty@1,3 2x1']);
  assert.equal(p.wins[p.focus].open, 'pane:term', 'the terminal has the keyboard');
  assert.equal(p.wins[0].own, 'run');
  assert.deepEqual(p.wins[3].state, { tile: 'env' }, 'the Environment tile, as the A2-3 spike draws it');
  const d = L.addFromPreset(L.empty(), p, null, { session: '0b6f3c1e-1111-4222-8333-944455556666' });
  const s = L.sheetOf(d, d.active);
  assert.deepEqual([s.face, s.session], ['session', '0b6f3c1e-1111-4222-8333-944455556666']);
  assert.equal(L.findWin(d, s.focus).win.kind, 'term');
  assert.deepEqual(L.freeCell(s), { c: 1, r: 0 }, 'a launch lands in the top middle (A2-Q3: on the current sheet)');
});

test('session-review: Changes large; the overviews: sessions members large by day, the Munkavaszon large at night', () => {
  const ps = new Map(L.readShipped(cfg()).presets.map(p => [p.id, p]));
  const big = p => p.wins.reduce((a, w) => (w.w * w.h > a.w * a.h ? w : a));
  assert.equal(big(ps.get('session-review')).open, 'pane:git');
  assert.equal(big(ps.get('overview-default')).open, 'pane:sessions');
  assert.equal(big(ps.get('overview-night')).open, 'cat:munkavaszon');
  assert.deepEqual(L.shippedFor([...ps.values()], 'overview', 'dev').map(p => p.id), ['overview-default', 'overview-night']);
  assert.deepEqual(L.shippedFor([...ps.values()], 'session', 'user'), [], 'the session presets are dev level');
  assert.deepEqual(L.shippedFor([...ps.values()], 'session', 'all').map(p => p.id), ['session-default', 'session-review']);
  for (const p of ps.values()) {
    const d = L.addFromPreset(L.empty(), p, w => (/^pane:/.test(w.open) ? { kind: w.open.slice(5), open: w.open, state: w.state } : { kind: 'app', open: w.open, state: {} }));
    assert.equal(L.sheetOf(d, d.active).wins.length, p.wins.length, p.id + ' builds every window');
    assert.equal(L.sheetOf(d, d.active).face, p.face);
  }
});

test('presets-2.json: every pane kind is known, every cat: id is in the catalogue and opens as a window', () => {
  const { createCatalog } = require('../shell/lib/catalog.js');
  const { KINDS } = require('../shell/lib/layout.js');
  const C = createCatalog({ file: path.join(__dirname, '..', '..', 'launcher', 'vrg-catalog.json'), collect: (snap => () => snap)(require('../build.js').collect()), kinds: KINDS });
  C.load();
  const list = new Map(C.listFor('all').map(i => [i.id, i]));
  for (const p of cfg().presets) for (const w of p.wins) {
    if (w.open.startsWith('pane:')) assert.ok(KINDS.includes(w.open.slice(5)), w.open);
    else { const it = list.get(w.open.slice(4)); assert.ok(it, w.open + ' is in the catalog'); assert.equal(it.win, true, w.open + ' opens as a window'); }
  }
});
