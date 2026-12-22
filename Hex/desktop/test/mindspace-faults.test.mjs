// The faults the fresh review found in MindSpace (docs/hex/reviews/mindspace.md on dn/pebble), as far as they show without a window. The
// names are the review's. The same faults in the real window: main/selftest-mindspace-faults.mjs. Made-up graphs only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseStack, batchOf } from '../connectors/hex-stack/read.mjs';
import { readTags } from '../features/mindspace/tags.mjs';
import { createModel, focusOf, dayNo, dayText } from '../features/mindspace/model.mjs';
import * as clock from '../features/mindspace/model.mjs';
import { createAxis } from '../features/mindspace/axes.mjs';
import { layOut, inOrder } from '../features/mindspace/layout.mjs';
import { createPainter, axisDates } from '../features/mindspace/draw.mjs';
import { madeUpStack } from './made-up-stack.mjs';

const tags = readTags(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../features/mindspace/tags.json'), 'utf8'))), CORE = 'SITQLRJ'.split(''), all = new Set(CORE);
const modelOf = graph => createModel(batchOf(parseStack(JSON.stringify(graph)).graph, CORE), tags.layers);
const VIEW = { x: 150, y: 8, w: 760, h: 660 };

// the time across and the way of the work down, laid out and painted on a canvas that only takes notes: → the words it was given, and the time it took
function picture(model, { focus = null, cam = { k: 1, x: 0, y: 0 } } = {}) {
  globalThis.devicePixelRatio = 1;
  const words = [], g = new Proxy({ font: '', measureText: t => ({ width: t.length * 6 }), fillText: t => { words.push(t); } }, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const paint = createPainter({ getContext: () => g }), t = performance.now();
  const ctx = { model, layers: tags.layers, on: all, focus }, items = inOrder(model.items, focus), ax = createAxis('time', items, ctx), ay = createAxis('path', items, ctx);
  const lay = layOut({ model, items, ax, ay, view: VIEW, cam, focus });
  paint.paint({ model, lay, ax, ay, view: VIEW, shapes: new Map(tags.layers.map(l => [l.code, l.shape])), focus, chosen: -1, cell: null, hover: null, lines: [], flows: null, active: null, timed: true });
  return { words, lay, ax, ms: performance.now() - t };
}

test('F2: no date as the focus makes the picture slow', () => {
  const model = modelOf(madeUpStack({ scale: .12 }));
  picture(model);                                                    // the first one also warms the code up
  for (const day of ['0002-01-01', '1900-01-01', '1990-05-05', '9999-12-31']) {
    const { ms } = picture(model, { focus: focusOf(model, { kind: 'day', day }) });
    assert.ok(ms < 60, `${day}: ${ms.toFixed(0)} ms`);
  }
});

test('F4: the name of a cell means the same stretch of time and the same band at every zoom', () => {
  const model = modelOf(madeUpStack({ scale: .12 })), focus = focusOf(model, { kind: 'day', day: '2026-11-20' });
  for (const f of [null, focus]) {
    const seen = new Map(); let again = 0;
    for (const k of [1, 1.6, 2.5, 4, 8, 20]) {
      const { lay } = picture(model, { focus: f, cam: { k, x: .5, y: 0 } });
      for (const c of lay.cells.values()) {
        const what = JSON.stringify([c.a < 0 ? 'no date' : [lay.xs[c.a].unit, lay.xs[c.a].day], lay.ys[c.b].id]);
        if (seen.has(c.key)) { again++; assert.equal(what, seen.get(c.key), `${c.key} at zoom ${k}`); } else seen.set(c.key, what);
      }
    }
    assert.ok(again > 20, 'cells that stay keep their name: ' + again);
  }
});

test('F5: a few wrong dates share a slot at the end they lie beyond, and the axis keeps to the rest', () => {
  const g = madeUpStack({ scale: .12 }), asks = g.nodes.filter(n => n.id.startsWith('S:k')), plain = picture(modelOf(g)); asks[0].t = '1970-01-01'; asks[1].t = '2099-06-01';
  const model = modelOf(g), at = id => model.items[model.at.get(id)], old = model.items.filter(n => n.day !== null && n.day < dayNo('2000-01-01')).length, coming = model.items.filter(n => n.day > dayNo('2050-01-01')).length;
  for (const focus of [null, focusOf(model, { kind: 'day', day: '2026-11-20' }), focusOf(model, { kind: 'item', id: asks[0].id })]) {
    const p = picture(model, { focus }), slots = p.lay.xs;
    assert.ok(dayText(p.ax.min) > '2026-08' && dayText(p.ax.max) < '2027-02', dayText(p.ax.min) + ' – ' + dayText(p.ax.max));
    assert.deepEqual([slots[0].id, slots.at(-1).id, p.ax.slotOf(at(asks[0].id)), p.ax.slotOf(at(asks[1].id))], ['early', 'late', 0, slots.length - 1]);
    let last = 0; for (const x of slots) { assert.ok(Math.abs(x.lo - last) < 1e-9 && x.hi > x.lo); last = x.hi; } assert.ok(Math.abs(last - 1) < 1e-9, 'the slots fill the axis');
    for (const n of model.items) if (n.day !== null) { const x = slots[p.ax.slotOf(n)]; assert.ok(x.day <= n.day && n.day < x.day + x.days, dayText(n.day)); }
    assert.ok(p.words.includes(`Korábbi (${old})`) && p.words.includes(`Későbbi (${coming})`), p.words.join(' | '));
    assert.ok(p.ms < 60, p.ms + ' ms');
  }
  const wide = p => { const x = [...p.lay.cells.values()].filter(c => c.a >= 0 && !['early', 'late'].includes(p.lay.xs[c.a].id)); return Math.max(...x.map(c => c.x + c.w)) - Math.min(...x.map(c => c.x)); };
  assert.ok(wide(picture(model)) > wide(plain) * .6, 'the rest keeps most of the width');
});

test('F5: an older part that is more than a few dates stays on the axis, and a graph of two dates is left as it is', () => {
  const g = madeUpStack({ scale: .12 }); g.nodes.filter(n => n.id.startsWith('S:k')).slice(0, 60).forEach((n, i) => { n.t = `2025-0${1 + i % 3}-10`; });
  const p = picture(modelOf(g)); assert.equal(dayText(p.ax.min), '2025-01-10'); assert.ok(!p.lay.xs.some(s => s.id === 'early' || s.id === 'late'));
  const two = { ...g, nodes: g.nodes.filter(n => n.id.startsWith('S:k')).slice(0, 2).map((n, i) => ({ ...n, t: ['2020-01-01', '2026-11-01'][i] })), edges: [] };
  assert.equal(dayText(picture(modelOf(two)).ax.min), '2020-01-01', 'nobody can tell which of two is wrong');
});

test('F6: the page takes days from the clock on the wall, not from world time', t => {
  const { localDay } = clock, zone = process.env.TZ; t.after(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; });
  process.env.TZ = 'Europe/Budapest'; assert.equal(dayText(localDay(Date.parse('2026-12-21T23:30:00Z'))), '2026-12-22', 'half past midnight'); assert.equal(dayText(localDay(Date.parse('2026-12-21T19:00:00Z'))), '2026-12-21');
  assert.equal(localDay(new Date(2026, 9, 26).getTime()) - localDay(new Date(2026, 9, 25).getTime()), 1, 'the day of 25 hours is one day');
  process.env.TZ = 'America/New_York'; assert.equal(dayText(localDay(Date.parse('2026-12-22T03:00:00Z'))), '2026-12-21');
});

test('C3: the axis of time says which year it is: at its first tick and at each January', () => {
  const g = madeUpStack({ scale: .12 }), model = modelOf(g), dates = p => p.words.filter(w => /^(\d{4}\. )?\p{L}+\. \d+\.$/u.test(w));
  for (const k of [1, 3, 6, 20]) { const d = dates(picture(model, { cam: { k, x: .3, y: 0 } })); assert.equal(d.filter(w => w.startsWith('2026. ')).length, 1, `zoom ${k}: ${d.join(' | ')}`); }
  g.nodes.filter(n => n.id.startsWith('S:k')).slice(0, 300).forEach((n, i) => { n.t = `${2023 + i % 4}-0${1 + i % 9}-10`; });
  const d = dates(picture(modelOf(g))); for (const y of [2024, 2025, 2026]) assert.ok(d.includes(`${y}. jan. 1.`), `${y}: ${d.join(' | ')}`);
});

test('C3: the year before its tick takes no room from the next month', () => {
  const ticks = ['2026-10-01', '2026-11-01', '2026-12-01'].map((d, i) => ({ p: 60 + i * 92, day: dayNo(d), strong: true })), length = (t, y) => (y ? y.length + 1 + t.length : t.length) * 6.6 + 14, lead = y => (y.length + 1) * 6.6;
  const said = (from, end = 400) => axisDates(ticks, length, from, end, lead).sort((a, b) => a.p - b.p).map(o => (o.year ? o.year + ' ' : '') + o.text);
  assert.deepEqual(said(0), ['2026. okt. 1.', 'nov. 1.', 'dec. 1.']); assert.deepEqual(said(40), ['2026. okt. 1.', 'dec. 1.'], 'no room before it: it stands after its tick');
  assert.deepEqual(axisDates([], length, 0, 400, lead), []);
});

test('C8: the number beside the signals says that it is only those that stand alone', () => {
  const model = modelOf(madeUpStack({ scale: .12 })), p = picture(model), all = model.items.filter(n => n.layer === 'J'), alone = all.filter(n => n.on < 0).length;
  assert.ok(alone > 0 && alone < all.length); assert.ok(p.words.includes(`${alone} önállóan`), p.words.join(' | '));
  assert.ok(p.words.includes(String(model.items.filter(n => n.layer === 'S').length)), 'the other layers show their number as it is');
});

test('F2: the ticks are still the first of each month, and Mondays when there is room', () => {
  const model = modelOf(madeUpStack({ scale: .12 }));
  const ticks = k => picture(model, { cam: { k, x: .5, y: 0 } }).words.filter(w => /^(2026\. )?(szept|okt|nov|dec)\. \d+\.$/.test(w)).map(w => w.replace('2026. ', '')).join(' ');
  assert.deepEqual([1, 3, 6].map(ticks), ['nov. 1. dec. 1. nov. 16. dec. 14.', 'nov. 1. dec. 1. nov. 9. nov. 16. nov. 23.', 'nov. 1. nov. 4. nov. 6. nov. 8. nov. 10. nov. 12. nov. 14.']);
});
