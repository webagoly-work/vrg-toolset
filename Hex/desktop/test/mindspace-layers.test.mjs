// MindSpace, round 2: every layer of the Hex Stack, the categories, and the view of everything with the core in its middle. Made-up graphs only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseStack, batchOf } from '../connectors/hex-stack/read.mjs';
import { readTags, layersOf, ringOf, outward } from '../features/mindspace/tags.mjs';
import { createModel, focusOf, linksOf, dayText } from '../features/mindspace/model.mjs';
import { createAxis } from '../features/mindspace/axes.mjs';
import { layOut, inOrder } from '../features/mindspace/layout.mjs';
import { readView, createHistory } from '../features/mindspace/view.mjs';
import { SHAPES } from '../features/mindspace/shapes.mjs';
import { T } from '../features/mindspace/text.mjs';
import { madeUpStack } from './made-up-stack.mjs';

const require = createRequire(import.meta.url), { LIST } = require('../../stack/schema/layers.js'), { LINKS } = require('../../stack/schema/links.js');
const tags = readTags(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../features/mindspace/tags.json'), 'utf8')));
const codes = t => layersOf(tags, t).map(l => l.code), CORE = codes('core'), ALL = codes('all'), names = list => list.map(r => r.code).join('');
const node = (id, t = '', o = {}) => ({ id, layer: id[0], kind: '', title: 'cím ' + id, brief: '', t, state: '', ent: [], ...o });
const graphOf = (nodes, edges) => parseStack(JSON.stringify({ schema: 2, generated: '2026-12-20T00:00:00Z', layers: [], entities: [], nodes, edges: edges.map(([a, b, rel]) => ({ a, b, rel })) })).graph;
const modelOf = (graph, layers = ALL) => createModel(batchOf(graph, layers), tags.layers);

test('every layer of the Hex Stack is tagged, with a name, a shape of its own and a place in the view of everything', () => {
  // Z is the codec: a layer for agents that has no items
  assert.deepEqual([...ALL].sort(), LIST.map(l => l.code).filter(c => c !== 'Z').sort());
  for (const l of tags.layers) assert.ok(T.layers[l.code] && SHAPES[l.shape] && l.tags.length > 1, l.code);
  assert.equal(new Set(tags.layers.map(l => l.shape)).size, tags.layers.length); assert.equal(new Set(tags.layers.map(l => T.layers[l.code])).size, tags.layers.length);
  assert.deepEqual(tags.tags.map(t => t.id), ['core', 'work', 'known', 'made', 'all'], 'the confirmed one is the first'); for (const t of tags.tags) assert.ok(T.tags[t.id].name && T.tags[t.id].about);
  assert.ok(tags.layers.some(l => l.tags.length > 2), 'categories overlap'); assert.deepEqual(CORE, 'SIQTLRJ'.split(''));
});

test('every link the Hex Stack knows can be read as words, both ways', () => { for (const rel of Object.keys(LINKS)) assert.equal(T.verbs[rel]?.filter(Boolean).length, 2, rel); });

test('the view of everything: the core in the middle, each ring further out on both sides; flipped, the finished things', () => {
  const layers = layersOf(tags, 'all'), a = outward(tags, layers), b = outward(tags, layers, true), ring = c => ringOf(tags, layers.find(l => l.code === c));
  for (const list of [a, b]) assert.deepEqual(names(list).split('').sort(), [...ALL].sort(), 'each layer once');
  assert.equal(names(a.filter(r => r.middle)), 'SIQTLRJ'); assert.deepEqual([...new Set(b.filter(r => r.middle).map(r => r.ring))], [3]);
  const inwards = list => { const at = list.findIndex(r => r.middle), end = list.findLastIndex(r => r.middle), rings = list.map(r => r.ring); return [rings.slice(0, at + 1), rings.slice(end).reverse()]; };
  for (const side of inwards(a)) assert.ok(side.every((r, i) => !i || r <= side[i - 1]), 'outside to inside: ' + side); for (const side of inwards(b)) assert.ok(side.every((r, i) => !i || r >= side[i - 1]), side.join());
  const at = a.findIndex(r => r.middle), rest = a.length - at - 7; assert.ok(Math.abs(at - rest) <= 2, `about as many above as below: ${at}, ${rest}`);
  assert.ok(ring('F') > ring('G') && ring('G') > ring('U') && ring('U') > ring('S'));
  assert.equal(names(outward(tags, layersOf(tags, 'core'))), 'SIQTLRJ', 'one ring alone is the path itself');
});

test('the axis from the middle outwards: every item in the band of its layer, a signal on what it warns about', () => {
  const graph = parseStack(JSON.stringify(madeUpStack({ scale: .2 }))).graph, model = modelOf(graph), on = new Set(ALL), view = { x: 150, y: 8, w: 760, h: 660 };
  for (const flip of [false, true]) {
    const rings = outward(tags, layersOf(tags, 'all'), flip), ctx = { model, layers: layersOf(tags, 'all'), on, focus: null, rings }, ay = createAxis('ring', model.items, ctx), ax = createAxis('time', model.items, ctx), slots = ay.slots(1);
    assert.equal(slots.map(b => b.id).join(''), names(rings)); assert.ok(Math.abs(slots.at(-1).hi - 1) < 1e-9);
    for (const n of model.items) { const band = slots[ay.slotOf(n)].id; assert.equal(band, n.on >= 0 ? model.items[n.on].layer : n.layer); }
    const less = createAxis('ring', model.items.filter(n => n.layer !== 'I'), { ...ctx, on: new Set(ALL.filter(c => c !== 'I')) }); assert.equal(less.slots(1).map(b => b.id).join(''), names(rings).replace('I', ''), 'a layer switched off leaves the others where they are');
    const lay = layOut({ model, items: inOrder(model.items, null), ax, ay, view, cam: { k: 1, x: 0, y: 0 } }); let n = 0; for (const c of lay.cells.values()) n += c.items.length + c.signals.length; assert.equal(n, model.items.length);
  }
});

test('the outer layers say their state in the same six words, and nothing is guessed', () => {
  const is = (id, state, kind = '') => modelOf(graphOf([node(id, '', { state, kind })], [])).items[0].is;
  assert.deepEqual([is('F:a', 'in use'), is('F:a', 'planned'), is('F:a', 'idea'), is('P:a', 'fail'), is('P:a', 'pass'), is('N:a', 'beta'), is('N:a', 'retire'), is('V:a', 'drift'), is('M:a', 'befejezett'), is('M:a', 'folyamatban'), is('K:a', 'draft'), is('W:a', 'vacant')],
    ['done', 'open', 'none', 'trouble', 'done', 'moving', 'parked', 'open', 'done', 'moving', 'moving', 'open']);
  for (const [id, state] of [['O:a', 'MIT'], ['D:a', '1.2.0'], ['C:a', '12 files'], ['G:a', 'constructor'], ['U:a', '120 steps · 80 tools'], ['E:a', '50 nodes'], ['A:a', '']]) assert.equal(is(id, state), 'none', id);
});

test('the outer layers borrow the last trace of a thing; people and pillars have no day; the core keeps its dates', () => {
  const day = (g, id) => { const n = g.nodes.get(id); return [n.day, n.via && n.via.id, n.via && n.via.steps]; };
  const g = graphOf([node('R:1', '2026-10-01'), node('R:2', '2026-10-09'), node('G:doc', '2026-11-01'), node('F:a'), node('N:a'), node('V:part'), node('V:look'), node('W:a'), node('E:a'), node('P:lonely'), node('J:1', '', { state: 'red' }), node('S:k', '2026-12-01')],
    [['R:1', 'F:a', 'ref:p'], ['R:2', 'F:a', 'ref:p'], ['G:doc', 'F:a', 'ref:p'], ['N:a', 'G:doc', 'ref:p'], ['R:1', 'V:look', 'ref:p'], ['V:look', 'V:part', 'wears'], ['R:1', 'W:a', 'ref:p'], ['R:1', 'E:a', 'pillar'], ['J:1', 'P:lonely', 'warns'], ['S:k', 'P:lonely', 'alike'], ['J:1', 'N:a', 'warns']]);
  assert.deepEqual(day(g, 'F:a'), ['2026-10-09', 'R:2', 1], 'a commit goes before a document, the last one counts'); assert.deepEqual(day(g, 'N:a'), ['2026-11-01', 'G:doc', 1]);
  assert.deepEqual(day(g, 'V:part'), ['2026-10-01', 'V:look', 2], 'a part from the page that wears it');
  for (const id of ['W:a', 'E:a', 'P:lonely']) assert.deepEqual(day(g, id), ['', null, null], id);
  assert.deepEqual(day(g, 'J:1'), ['', null, null], 'a signal does not lean on a date borrowed out there');
});

test('links to the outer layers: what came of what, what is only connected, and what holds what', () => {
  const m = modelOf(graphOf([node('S:a', '2026-10-01'), node('U:r', '2026-10-02', { kind: 'run' }), node('U:day.1', '2026-10-02', { kind: 'day' }), node('C:x', '2026-10-03'), node('G:doc', '2026-10-04'), node('D:fw', '2026-10-05'), node('D:sketch'), node('E:p'), node('N:door'), node('L:s', '2026-10-02')],
    [['S:a', 'U:r', 'asked-in'], ['U:r', 'C:x', 'touched'], ['U:r', 'G:doc', 'touched'], ['S:a', 'G:doc', 'led-to'], ['U:r', 'U:day.1', 'on-day'], ['D:fw', 'D:sketch', 'built-from'], ['C:x', 'E:p', 'pillar'], ['S:a', 'E:p', 'pillar'], ['N:door', 'C:x', 'opens'], ['U:r', 'L:s', 'ran']]));
  const read = id => { const l = linksOf(m, m.at.get(id)), ids = a => a.map(x => m.items[x.item].id).sort().join(' '); return [ids(l.up), ids(l.down), ids(l.beside)]; };
  assert.deepEqual(read('U:r'), ['S:a', 'C:x', 'G:doc L:s U:day.1']); assert.deepEqual(read('G:doc'), ['S:a', '', 'U:r']); assert.deepEqual(read('D:fw'), ['D:sketch', '', '']); assert.deepEqual(read('N:door'), ['', '', 'C:x']);
  const near = focusOf(m, { kind: 'item', id: 'E:p' }).step; assert.deepEqual(['C:x', 'S:a'].map(id => near.get(m.at.get(id))), [0, 0], 'a pillar in the focus brings what belongs to it');
  assert.deepEqual(m.items[m.at.get('E:p')].pillars, ['p'], 'it stands in its own band of the pillar axis');
});

test('the core view is the same with the outer layers in the file and without them', () => {
  const all = madeUpStack({ scale: .3 }), core = new Set(CORE), extra = n => n.id.startsWith('J:kulsojel'), nodes = all.nodes.filter(n => (core.has(n.layer) && !extra(n)) || n.id.startsWith('G:doc')), ids = new Set(nodes.map(n => n.id));
  const read = g => batchOf(parseStack(JSON.stringify(g)).graph, CORE).items.filter(n => !extra(n));
  assert.deepEqual(read(all), read({ ...all, nodes, edges: all.edges.filter(e => ids.has(e.a) && ids.has(e.b)) }));
});

test('a step back: each change is one, a run of camera moves is one, the dividers are none', () => {
  const v = readView({}, tags), h = createHistory(v, { most: 3, pause: 100 }), step = (o, now) => { Object.assign(v, o); h.saw(v, now); };
  step({ left: 300, dividers: false }, 0); step({}, 0); assert.deepEqual([h.size, h.back()], [0, null]);
  step({ off: ['R'] }, 10); step({ cam: { k: 2, x: 0, y: 0 } }, 20); step({ cam: { k: 3, x: 0, y: 0 } }, 90); step({ cam: { k: 4, x: 0, y: 0 } }, 180); assert.equal(h.size, 2);
  let b = h.back(); assert.deepEqual([b.cam.k, b.off], [1, ['R']]); assert.ok(!('left' in b)); Object.assign(v, b); h.saw(v, 185); assert.equal(h.size, 1, 'going back is no change of its own');
  b.off.push('S'); b = h.back(); assert.deepEqual(b.off, []); Object.assign(v, b);
  for (let i = 1; i < 9; i++) step({ off: ['ABCDEFGHI'[i]] }, 1000 * i); assert.equal(h.size, 3, 'the oldest ones go');
});

test('the saved setup knows every category, and the flip', () => {
  for (const t of tags.tags) { const v = readView({ tag: t.id }, tags); assert.deepEqual([v.tag, v.x, v.y, v.links, v.flip], [t.id, t.view.x, t.view.y, t.view.links, false]); }
  assert.equal(readView({ tag: 'all', flip: true }, tags).flip, true); assert.equal(readView({ flip: 'yes' }, tags).flip, false); assert.equal(readView({ tag: 'later' }, tags).tag, 'core');
  assert.equal(readView({ tag: 'core', x: 'time', y: 'path' }, tags).y, 'path', 'a setup saved in round 1 is read as it was');
});
