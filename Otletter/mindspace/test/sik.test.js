// MindSpace · Sík, the 2D view: time runs left → right, lineage top → bottom; a selected idea sits in the middle.
// node --test "Otletter/mindspace/test/*.test.js"
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const S = require(path.join(ROOT, 'gizmos', 'sik.js'));

const idea = (i, szulok) => ({ id: 'i' + i, ido: 1000 + i * 10, szulok: szulok || [] });
// i0 i1 seeds → i2 (their fusion) → i4 → i5;  i2 → i7;  i3 shares words with i2;  i6 unrelated;  i8 a sibling of i4
const I = [idea(0), idea(1), idea(2, ['i0', 'i1']), idea(3), idea(4, ['i2']), idea(5, ['i4']), idea(6), idea(7, ['i2']), idea(8, ['i2'])];
const LINKS = [{ a: I[2], b: I[3], sz: 0 }, { a: I[0], b: I[2], sz: 1 }];

test('overview: time across, generations down, nothing overlaps', () => {
  const L = S.layout(I, LINKS, null, 1200, 800, { top: 80, bottom: 700 });
  assert.strictEqual(L.size, I.length);
  const x = id => L.get(id).x, y = id => L.get(id).y;
  for (let i = 1; i < I.length; i++) assert.ok(x('i' + i) > x('i' + (i - 1)), 'later is further right');
  assert.strictEqual(y('i0'), y('i1')); assert.strictEqual(y('i0'), y('i3'));
  assert.ok(y('i2') > y('i0') && y('i4') > y('i2') && y('i5') > y('i4'), 'each generation below its parents');
  for (const v of L.values()) { assert.ok(v.x >= 0 && v.x <= 1200 && v.y >= 80 && v.y <= 700); assert.ok(isFinite(v.s) && v.s > 0); }
});

test('focus: the selected idea in the middle, ancestors above, descendants below, context beside, the rest on the rail', () => {
  const W = 1200, H = 800, L = S.layout(I, LINKS, 'i2', W, H, { top: 80, bottom: 700 });
  const f = L.get('i2');
  assert.strictEqual(f.role, 'focus'); assert.strictEqual(f.x, W / 2);
  for (const id of ['i0', 'i1']) { assert.strictEqual(L.get(id).role, 'up'); assert.ok(L.get(id).y < f.y && L.get(id).x < f.x); }
  for (const id of ['i4', 'i7', 'i8']) { assert.strictEqual(L.get(id).role, 'down'); assert.strictEqual(L.get(id).row, 1); assert.ok(L.get(id).y > f.y && L.get(id).x > f.x); }
  assert.strictEqual(L.get('i5').row, 2); assert.ok(L.get('i5').y > L.get('i4').y);
  assert.strictEqual(L.get('i3').role, 'context'); assert.strictEqual(L.get('i3').y, f.y); assert.ok(L.get('i3').x > f.x, 'i3 is later');
  assert.strictEqual(L.get('i6').role, 'rail'); assert.ok(L.get('i6').s < f.s / 3 && L.get('i6').y > L.get('i5').y);
  assert.ok(f.s > L.get('i4').s, 'the focus is drawn larger');
  const seen = new Set(); for (const [id, v] of L) if (v.role !== 'rail') { const k = Math.round(v.x) + ',' + Math.round(v.y); assert.ok(!seen.has(k), 'two ideas on one spot: ' + id); seen.add(k); }
  const side = S.layout(I, LINKS, 'i5', W, H, { cx: 400, right: 820, top: 80, bottom: 700 });
  assert.strictEqual(side.get('i5').x, 400, 'centred in the area the card leaves free');
  for (const v of side.values()) if (v.role !== 'rail') assert.ok(v.x <= 820 + 1);
  const anc = S.lineage(I, LINKS, 'i5');
  assert.deepStrictEqual(['i4', 'i2', 'i0'].map(id => anc.get(id)), [-1, -2, -3]);
});

test('lineage survives a cycle and parents that are gone', () => {
  const C = [{ id: 'a', ido: 1, szulok: ['b'] }, { id: 'b', ido: 2, szulok: ['a', 'gone'] }, { id: 'c', ido: 3 }];
  for (const f of [null, 'a', 'b', 'c']) for (const v of S.layout(C, [], f, 900, 600).values()) assert.ok(isFinite(v.x) && isFinite(v.y) && isFinite(v.s));
  assert.strictEqual(S.layout([], [], null, 900, 600).size, 0);
});

test('in the page: off answers nothing; D flies the ideas into 2D and back', () => {
  const store = new Map(), listeners = {};
  const win = {
    document: { getElementById: () => null, querySelector: () => null },
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    location: { search: '', hash: '' }, addEventListener: (n, f) => { (listeners[n] = listeners[n] || []).push(f); },
    console, Math, Map, Set, Object, Array, String, Number, isFinite,
  };
  win.window = win; win.globalThis = win;
  const ctx = vm.createContext(win);
  for (const f of ['gizmos/hooks.js', 'gizmos/sik.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  const H = win.MindSpaceHook, key = k => listeners.keydown.forEach(f => f({ key: k, target: { tagName: 'CANVAS' } }));
  const p3 = { x: 10, y: 20, s: .4, z: 900 }, view = now => ({ W: 1200, H: 800, now, ideas: I, links: LINKS, kijelolt: null });
  assert.strictEqual(H.place(I[0], p3, view(0)), null, 'off: the 3D projection stands');
  key('d'); assert.strictEqual(store.get('mindspace-sik'), '1');
  let q; for (let k = 1; k <= 120; k++) q = H.place(I[0], p3, view(k * 16));
  const goal = S.layout(I, LINKS, null, 1200, 800, { top: 70, bottom: 710 }).get('i0');
  assert.ok(Math.abs(q.x - goal.x) < 2 && Math.abs(q.y - goal.y) < 2, 'settled on its 2D place');
  key('d'); assert.strictEqual(store.get('mindspace-sik'), '0');
  for (let k = 121; k <= 200 && q; k++) q = H.place(I[0], p3, view(k * 16));
  assert.strictEqual(q, null, 'after the flight back the page projects it again');
  key('D'); assert.ok(win.MindSpaceSik.isOn());
});
