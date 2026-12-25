// MindSpace: the connector's reading, the model, the axes, the layout and the saved forms. Made-up graphs only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createConnectors } from '../core/connectors.mjs';
import { createHexStack } from '../connectors/hex-stack/index.mjs';
import { parseStack, batchOf, itemOf, findIn } from '../connectors/hex-stack/read.mjs';
import { readTags, layersOf } from '../features/mindspace/tags.mjs';
import { createModel, focusOf, linksOf, stateOf, dayNo, dayText, grainsIn } from '../features/mindspace/model.mjs';
import { createAxis, AXES, APART } from '../features/mindspace/axes.mjs';
import { layOut, inOrder, flowsOf, hit, nextCell, clampCam, PITCH } from '../features/mindspace/layout.mjs';
import { readView } from '../features/mindspace/view.mjs';
import { T } from '../features/mindspace/text.mjs';
import { SHAPES } from '../features/mindspace/shapes.mjs';
import { madeUpStack } from './made-up-stack.mjs';

const TAGFILE = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../features/mindspace/tags.json'), 'utf8')), tags = readTags(TAGFILE), CORE = 'SITQLRJ'.split('');
const node = (id, t = '', o = {}) => ({ id, layer: id[0], kind: '', title: 'cím ' + id, brief: '', t, state: '', ent: [], ...o });
const stack = (nodes, edges, o = {}) => JSON.stringify({ schema: 2, generated: '2026-12-20T00:00:00Z', layers: [], entities: [], nodes, edges: edges.map(([a, b, rel]) => ({ a, b, rel })), ...o });
const small = stack([
  node('S:a', '2026-10-01', { state: 'committed' }), node('S:b', '2026-10-05'), node('S:c', '2026-10-03', { kind: 'cluster', state: 'open' }), node('I:1', '2026-09-20', { kind: 'built' }), node('I:2', '2026-09-25', { kind: 'dormant' }),
  node('Q:file', '', { kind: 'decision-file' }), node('Q:1', '', { state: 'answered', brief: 'Rejtett ÁRNYÉK' }), node('Q:2', '', { state: 'open≈' }), node('Q:3'), node('T:x', '', { state: 'open' }), node('T:y', '', { state: 'looks done' }), node('T:alone', '', { state: 'open' }),
  node('L:line', '2026-10-20', { kind: 'line', state: 'active' }), node('L:s1', '2026-10-02', { kind: 'session' }), node('L:s2', '2026-10-10', { kind: 'session' }), node('R:1', '2026-10-04'), node('R:2', '2026-10-12'), node('R:3', '2026-10-15'),
  node('J:1', '', { state: 'red' }), node('J:2', '', { state: 'amber' }), node('J:3'), node('G:doc', '2026-08-01'), node('G:nodate'),
], [
  ['S:a', 'L:s1', 'led-to'], ['S:a', 'Q:1', 'led-to'], ['S:c', 'S:a', 'contains'], ['S:b', 'L:s2', 'led-to'], ['I:1', 'I:2', 'fork?'], ['I:2', 'R:1', 'ref:c'],
  ['Q:file', 'Q:1', 'holds'], ['Q:file', 'Q:2', 'holds'], ['R:2', 'Q:file', 'ref:p'], ['R:1', 'Q:file', 'ref:p'], ['G:doc', 'Q:3', 'ref:q'], ['T:x', 'L:line', 'todo-of'], ['T:y', 'L:line', 'todo-of'], ['R:3', 'T:y', 'looks-done'],
  ['L:s1', 'L:line', 'on-line'], ['L:s2', 'L:line', 'on-line'], ['L:s1', 'R:1', 'ref:c'], ['L:s2', 'R:2', 'ref:c'], ['R:1', 'R:2', 'parent'], ['R:2', 'R:3', 'parent'], ['J:1', 'S:c', 'warns'], ['J:2', 'Q:2', 'warns'], ['J:3', 'G:nodate', 'warns'],
]);
const graph = parseStack(small).graph, batch = batchOf(graph, CORE), model = createModel(batch, tags.layers);
const at = id => model.at.get(id), item = id => model.items[at(id)], steps = f => Object.fromEntries([...f.step].map(([i, s]) => [model.items[i].id, s]));
const all = new Set(CORE), ctx = (o = {}) => ({ model, layers: tags.layers, on: all, focus: null, ...o });
const code = c => e => e.code === c;

test('reading: a borrowed date comes from the best source, says so, and what has none stays undated', () => {
  const day = id => { const n = item(id); return [n.day === null ? null : dayText(n.day), n.via && n.via.id, n.via && n.via.steps]; };
  assert.deepEqual(day('S:a'), ['2026-10-01', null, null], 'a real date has no via');
  assert.deepEqual(day('T:x'), ['2026-10-20', 'L:line', 1]);
  assert.deepEqual(day('T:y'), ['2026-10-15', 'R:3', 1], 'the commit that finished it is better than the line');
  assert.deepEqual(day('Q:1'), ['2026-10-01', 'S:a', 1], 'the ask is better than the file');
  assert.deepEqual(day('Q:file'), ['2026-10-04', 'R:1', 1], 'the first commit that touched it');
  assert.deepEqual(day('Q:2'), ['2026-10-04', 'Q:file', 2], 'through its file: two steps');
  assert.deepEqual(day('J:2'), ['2026-10-04', 'Q:2', 3], 'a signal has the date of what it warns about');
  assert.deepEqual(day('Q:3'), ['2026-08-01', 'G:doc', 1], 'the last resort: any dated item');
  assert.deepEqual([day('T:alone'), day('J:3')], [[null, null, null], [null, null, null]]);
  const turned = JSON.parse(small); turned.nodes.reverse(); turned.edges.reverse();
  const other = batchOf(parseStack(JSON.stringify(turned)).graph, CORE).items;
  for (const n of batch.items) assert.deepEqual(other.find(x => x.id === n.id), n, 'the order in the file does not matter');
});

test('reading: only what was asked for goes out, and no body text with the batch', () => {
  const b = batchOf(graph, ['S', 'Q']);
  assert.ok(b.items.every(n => 'SQ'.includes(n.id[0])) && !('brief' in b.items[0]));
  assert.ok(b.links.every(([p, q]) => b.items[p] && b.items[q])); assert.equal(b.links.length, 4);
  assert.doesNotMatch(JSON.stringify(b), /ÁRNYÉK/);
  const one = itemOf(graph, 'Q:3', CORE); assert.deepEqual(one.outside, { G: 1 }); assert.equal(one.via.title, 'cím G:doc'); assert.equal(itemOf(graph, 'Q:none', CORE), null);
  assert.deepEqual(findIn(graph, 'arnyek rejtett', CORE), ['Q:1'], 'accents and order do not matter, the text is searched too'); assert.deepEqual(findIn(graph, ' ', CORE), []);
});

test('reading: other files are refused, odd items are left out', () => {
  assert.equal(parseStack('{').why, 'broken'); assert.equal(parseStack('[]').why, 'broken'); assert.equal(parseStack(stack([], [], { schema: 3 })).why, 'schema');
  const r = parseStack(stack([node('S:a', 'tegnap'), { id: 5 }, null, node('S:a')], [['S:a', 'S:gone', 'led-to'], ['S:a', 'S:a', 'led-to']]));
  assert.equal(r.graph.nodes.size, 1); assert.equal(r.graph.links.length, 0); assert.equal(r.graph.nodes.get('S:a').day, '');
});

test('connector: off by default, a chosen folder, clear codes, nothing of the content kept', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-stack-')), repo = path.join(dir, 'repó'), out = path.join(repo, 'out'), hex = path.join(dir, 'hex'), home = path.join(hex, 'data', 'connectors', 'hex-stack'), usual = path.join(hex, 'stack'), env = process.env.HEX_STACK_HOME;
  delete process.env.HEX_STACK_HOME; t.after(() => { if (env === undefined) delete process.env.HEX_STACK_HOME; else process.env.HEX_STACK_HOME = env; });
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(out, { recursive: true });
  let on = {}, picked = null;
  const make = () => createConnectors({ list: [createHexStack()], isOn: id => on[id], setOn: (id, v) => { on = { ...on, [id]: v }; }, host: () => ({ home, emit() {}, pickFolder: async () => picked }) });
  let c = make(); const call = (a, v = null) => c.call({ connectors: ['hex-stack'] }, 'hex-stack', a, v);
  await c.startAll(assert.fail); await assert.rejects(call('status'), code('connector-off'));
  await c.turn('hex-stack', true);
  assert.deepEqual(await call('status'), { folder: usual, usual: true, found: false, stamp: 0 }); await assert.rejects(call('batch', { layers: ['S'] }), code('no-file'));
  await assert.rejects(call('use', { folder: repo }), code('no-file')); await assert.rejects(call('use', { folder: '\\\\server\\share' }), code('bad-place')); await assert.rejects(call('use', { folder: 'Stack' }), code('bad-place'));
  const file = path.join(out, 'stack.json'); fs.writeFileSync(file, small); const before = fs.readFileSync(file);
  assert.equal(await call('pick'), null, 'cancelled'); picked = repo; assert.equal((await call('pick')).found, true);
  assert.equal((await call('batch', { layers: CORE })).items.length, 21);
  for (const bad of [{ layers: [] }, { layers: ['core'] }, {}, null]) await assert.rejects(call('batch', bad), code('bad-request'));
  c = make(); await c.startAll(assert.fail); assert.equal((await call('status')).folder, repo, 'the place is remembered');
  fs.writeFileSync(file, '{"sch'); fs.utimesSync(file, 1, 1); await assert.rejects(call('batch', { layers: CORE }), code('broken-file'));
  fs.writeFileSync(file, small); assert.equal((await call('batch', { layers: CORE })).items.length, 21, 'a new file is read again');
  assert.deepEqual(fs.readFileSync(file), before);
  fs.mkdirSync(path.join(usual, 'out'), { recursive: true }); fs.writeFileSync(path.join(usual, 'out', 'stack.json'), stack([node('S:a', '2026-10-01')], []));
  assert.deepEqual([(await call('usual')).usual, (await call('batch', { layers: CORE })).items.length], [true, 1], 'back to the usual place');
  process.env.HEX_STACK_HOME = repo; assert.equal((await call('batch', { layers: CORE })).items.length, 21, 'HEX_STACK_HOME comes first'); process.env.HEX_STACK_HOME = '\\\\server\\share'; await assert.rejects(call('batch', { layers: CORE }), code('bad-place')); delete process.env.HEX_STACK_HOME;
  assert.deepEqual(fs.readdirSync(home).filter(f => f !== 'place.json' && !f.endsWith('.bak')), []); assert.doesNotMatch(fs.readFileSync(path.join(home, 'place.json'), 'utf8'), /cím/);
});

test('age: every three days are one more grain', () => { assert.deepEqual([-1, 0, 2, 3, 5, 6, 48].map(grainsIn), [0, 0, 0, 1, 1, 2, 16]); });

test('kept by hand: the day of the last change comes along for the layers asked for, odd entries do not', () => {
  const kept = { L: { file: 'a/lines.js', changed: '2026-11-04' }, T: { file: 'a/t.js', changed: '' }, F: { file: 'f', changed: '2026-11-09' }, G: 5, long: { changed: '2026-11-04' }, Q: { changed: '2026-13-40' } };
  const b = batchOf(parseStack(stack([node('L:a', '2026-10-01')], [], { kept })).graph, CORE);
  assert.deepEqual(b.kept, { L: { day: '2026-11-04', file: 'a/lines.js' } }); assert.deepEqual([...createModel(b, tags.layers).kept], [['L', { day: dayNo('2026-11-04'), file: 'a/lines.js' }]]);
  for (const odd of [undefined, null, [], 'x']) assert.deepEqual(batchOf(parseStack(stack([], [], { kept: odd })).graph, CORE).kept, {});
});

test('tags: the shipped file is valid, a layer may carry several, wrong ones are refused', () => {
  assert.ok(tags.ok); assert.deepEqual(layersOf(tags, 'core').map(l => l.code), ['S', 'I', 'Q', 'T', 'L', 'R', 'J']);
  assert.equal(new Set(tags.layers.map(l => l.shape)).size, tags.layers.length, 'a shape of its own for each layer');
  const change = f => { const d = structuredClone(TAGFILE); f(d); return readTags(d); };
  const two = change(d => { d.tags.push({ id: 'warnings', name: 'Figyelmeztetések', ring: 1, view: { x: 'time', y: 'state', links: 'off' } }); d.layers[6].tags.push('warnings'); d.layers[3].tags.push('warnings'); });
  assert.ok(two.ok); assert.deepEqual(layersOf(two, 'warnings').map(l => l.code), ['T', 'J']); assert.equal(layersOf(two, 'core').length, 7);
  for (const f of [d => { d.version = 2; }, d => { d.format = 'x'; }, d => { d.layers[0].tags = ['none']; }, d => { d.layers[0].shape = 'constructor'; }, d => { d.layers[1].code = 'S'; }, d => { d.tags[0].view.y = 'time'; }, d => { d.tags[0].view.x = 'size'; }, d => { d.tags[0].extra = 1; }, d => { d.tags = []; }]) assert.equal(change(f).ok, false, String(f));
  assert.equal(readTags(null).ok, false);
});

test('model: states, the direction of links, what a signal sits on', () => {
  assert.deepEqual(['S:a', 'S:b', 'S:c', 'I:2', 'Q:1', 'Q:2', 'T:x', 'T:y', 'L:line', 'J:1'].map(i => item(i).is), ['done', 'none', 'open', 'parked', 'done', 'open', 'open', 'done', 'moving', 'trouble']);
  assert.equal(stateOf({ id: 'L:q', state: 'something new', kind: '' }), 'none');
  assert.equal(model.items[item('J:1').on].id, 'S:c'); assert.equal(item('J:3').on, -1);
  const l = linksOf(model, at('L:s1')), ids = a => a.map(x => model.items[x.item].id);
  assert.deepEqual([ids(l.up), ids(l.down), ids(l.beside)], [['S:a'], ['R:1'], ['L:line']]);
  assert.deepEqual(ids(linksOf(model, at('R:3')).up), ['T:y'], 'the stage decides, not the way the link was written');
});

test('focus: an item, a dev line, a word and a date each find their surroundings', () => {
  const a = focusOf(model, { kind: 'item', id: 'S:a' }), s = steps(a);
  assert.equal(dayText(a.day), '2026-10-01');
  assert.deepEqual([s['S:a'], s['L:s1'], s['Q:1'], s['R:1'], s['S:c'], s['J:1']], [0, 1, 1, 2, 0, 0], 'steps down, its thread beside it, the signal on the thread');
  assert.ok(!('S:b' in s) && !('L:s2' in s)); assert.ok(!('I:2' in s), 'going down never turns up again');
  assert.deepEqual([steps(focusOf(model, { kind: 'item', id: 'R:1' }))['I:1'], steps(focusOf(model, { kind: 'item', id: 'R:1' }))['S:a']], [-2, -2]);
  const line = focusOf(model, { kind: 'line', id: 'L:line' }), t = steps(line);
  assert.deepEqual([t['L:s1'], t['L:s2'], t['S:a'], t['S:b'], t['R:2'], t['T:x']], [0, 0, -1, -1, 1, -1]);
  const w = focusOf(model, { kind: 'word', text: 'x' }, ['Q:1', 'not:here']); assert.equal(steps(w)['Q:1'], 0); assert.equal(focusOf(model, { kind: 'word', text: 'x' }, []), null);
  const d = focusOf(model, { kind: 'day', day: '2026-10-04' }); assert.equal(d.day, dayNo('2026-10-04')); assert.ok(steps(d)['R:1'] === 0);
  assert.equal(focusOf(model, { kind: 'day', day: '2026-11-30' }).step.size, 0, 'an empty day is still a place in time'); assert.equal(focusOf(model, { kind: 'item', id: 'S:gone' }), null); assert.equal(focusOf(model, null), null);
});

test('axes: a few borrowed dates long before the rest share one slot, they do not stretch the axis', () => {
  const mk = (i, day, via) => ({ i, day, via, layer: 'S' }), some = Array.from({ length: 100 }, (_, i) => mk(i, 1000 + i % 50, null)), old = [mk(100, 700, { id: 'x' }), mk(101, 800, { id: 'x' })];
  for (const focus of [null, { day: 1020, step: new Map() }]) for (const px of [300, 60000]) {
    const ax = createAxis('time', [...some, ...old], ctx({ focus })), slots = ax.slots(px);
    assert.deepEqual([slots[0].id, slots[0].day, slots[0].days, slots[1].day], ['early', 700, 300, 1000]); assert.equal(slots[0].hi, slots[1].lo);
    assert.deepEqual(old.map(n => ax.slotOf(n)), [0, 0]); assert.ok(some.every(n => ax.slotOf(n) > 0)); assert.ok(Math.abs(slots.at(-1).hi - 1) < 1e-9);
  }
  const many = Array.from({ length: 30 }, (_, i) => mk(200 + i, 700, { id: 'x' })), all = [...some, ...many];
  assert.equal(createAxis('time', all, ctx()).lead, 0, 'not a few any more'); assert.equal(createAxis('time', many, ctx()).lead, 0, 'nobody has a date of their own');
});

test('axes: a sliver at the end joins the slot before it', () => {
  // 58 days from a Monday: two whole slots of four weeks and two days
  const day = dayNo('2026-10-05'), ax = createAxis('time', Array.from({ length: 58 }, (_, i) => ({ i, day: day + i, via: null })), ctx());
  const slots = ax.slots(300), all = slots.reduce((n, s) => n + s.days, 0); assert.equal(all, 58); assert.ok(slots.every(s => (s.hi - s.lo) * 300 >= 26)); assert.equal(ax.slotOf({ day: day + 57 }), slots.length - 1);
});

test('axes: every item has exactly one place on each, or the strip of its own', () => {
  const focus = focusOf(model, { kind: 'item', id: 'S:a' });
  for (const kind of AXES) for (const f of [null, focus]) for (const px of [100, 900, 60000]) {
    const ax = createAxis(kind, model.items, ctx({ focus: f })), slots = ax.slots(px);
    let last = 0;
    for (const s of slots) { assert.ok(s.lo >= last - 1e-9 && s.hi > s.lo && s.hi <= 1 + 1e-9, `${kind} ${px}`); last = s.hi; }
    assert.ok(Math.abs(last - 1) < 1e-9 && slots[0].lo < 1e-9, `${kind} ${px} fills the axis`);
    for (const n of model.items) { const i = ax.slotOf(n); if (kind === 'time' && n.day !== null) assert.ok(slots[i].day <= n.day && n.day < slots[i].day + slots[i].days); else if (kind === 'time') assert.equal(i, APART); else assert.ok(slots[i], kind + ' ' + n.id); }
  }
  const time = createAxis('time', model.items, ctx()); assert.equal(time.apart, 2);
  assert.ok(time.slots(300).every(s => s.days > 7 || s.id[0] === 'm')); assert.ok(time.slots(60000).every(s => s.days === 1), 'days when there is room');
  const mid = createAxis('time', model.items, ctx({ focus })); assert.equal(mid.u(focus.day + .5), .5); assert.ok(mid.u(focus.day + 1) - mid.u(focus.day) > mid.u(mid.max) - mid.u(mid.max - 1), 'near days are wider');
  const path_ = createAxis('path', model.items, ctx()), slot = path_.slots(1);
  assert.equal(slot[path_.slotOf(item('J:1'))].id, 'S', 'a signal sits with what it warns about'); assert.equal(slot[path_.slotOf(item('J:3'))].id, 'J');
  const without = new Set(CORE.filter(c => c !== 'S')), p2 = createAxis('path', model.items.filter(n => without.has(n.layer)), ctx({ on: without })); assert.equal(p2.slots(1)[p2.slotOf(item('J:1'))].id, 'J', 'with its layer off it has its own place');
});

const big = createModel(batchOf(parseStack(JSON.stringify(madeUpStack())).graph, CORE), tags.layers), AREA = { x: 150, y: 8, w: 760, h: 660 };
const draw = (x, y, cam = { k: 1, x: 0, y: 0 }, focus = null, m = big) => { const c = { model: m, layers: tags.layers, on: all, focus }, items = inOrder(m.items, focus), ax = createAxis(x, items, c), ay = createAxis(y, items, c); return layOut({ model: m, items, ax, ay, view: AREA, cam, focus }); };

test('layout: every item is in one cell and inside it; full cells become one mark with the count', () => {
  assert.ok(big.items.length > 4400, String(big.items.length));
  for (const [x, y] of [['time', 'path'], ['path', 'time'], ['state', 'pillar'], ['time', 'state']]) for (const k of [1, 4, 30]) {
    const lay = draw(x, y, clampCam({ k, x: .5, y: .3 }, x, y)); let n = 0;
    for (const c of lay.cells.values()) {
      n += c.items.length + c.signals.length;
      for (const i of [...c.items, ...c.signals]) assert.ok(lay.px[i] >= c.x - .5 && lay.px[i] <= c.x + c.w + .5 && lay.py[i] >= c.y - .5 && lay.py[i] <= c.y + c.h + .5, `${x} ${y} ${k} ${c.mode}`);
      if (c.mode === 'items') { const seen = new Set(c.items.map(i => lay.px[i].toFixed(1) + ',' + lay.py[i].toFixed(1))); assert.equal(seen.size, c.items.length, 'no two on one spot'); assert.ok(c.pitch >= PITCH.least); }
    }
    assert.equal(n, big.items.length);
  }
  const far = draw('time', 'path'), close = draw('time', 'path', { k: 30, x: .6, y: .1 });
  assert.ok([...far.cells.values()].some(c => c.mode === 'group')); assert.ok(far.cells.size < 160, 'the overview stays an overview: ' + far.cells.size);
  assert.ok([...close.cells.values()].some(c => c.mode === 'rows'), 'close up there are titles');
});

test('layout: flows are few, counted in full, and point the way the work goes', () => {
  const lay = draw('time', 'path'), f = flowsOf(big, lay, () => true), row = c => lay.ys[c.b].id;
  assert.equal(f.list.length, 40); assert.ok(f.total > 40); assert.ok(f.list.every((x, i) => !i || x.n <= f.list[i - 1].n));
  const order = 'SIQTLRJ'; assert.ok(f.list.every(x => order.indexOf(row(x.a)) <= order.indexOf(row(x.b))));
  const key = f.list[0].a.key; assert.ok(flowsOf(big, lay, () => true, { only: key }).list.every(x => x.a.key === key || x.b.key === key)); assert.equal(flowsOf(big, lay, () => false).total, 0);
});

test('layout: pointing finds what is there, the arrows reach every cell', () => {
  const lay = draw('time', 'path', { k: 3, x: .5, y: 0 }); let tried = 0;
  for (const c of lay.cells.values()) if (c.mode === 'items' && c.a !== APART) for (const i of c.items) { const x = lay.px[i], y = lay.py[i]; if (x < lay.X.from || x > AREA.x + AREA.w || y < AREA.y || y > AREA.y + AREA.h) continue; tried++; assert.equal(hit(lay, big, x, y, AREA).item, i); }
  assert.ok(tried > 20); assert.equal(hit(lay, big, 5, 5, AREA), null);
  const first = nextCell(lay, null, 1, 0), seen = new Set([first.key]), todo = [first.key];
  while (todo.length) { const k = todo.pop(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = nextCell(lay, k, x, y); if (n && !seen.has(n.key)) { seen.add(n.key); todo.push(n.key); } } }
  assert.equal(seen.size, lay.cells.size);
});

test('the saved setup: falls back value by value', () => {
  const start = readView(null, tags); assert.deepEqual([start.tag, start.x, start.y, start.links, start.focus, start.dividers], ['core', 'time', 'path', 'flows', null, true]);
  const v = readView({ tag: 'core', off: ['J', 7], x: 'state', y: 'time', focus: { kind: 'line', id: 'L:a', more: 1 }, only: true, cam: { k: 5, x: .2, y: 'a' }, left: 9999, dividers: false }, tags);
  assert.deepEqual([v.off, v.x, v.y, v.focus, v.only, v.cam, v.left, v.dividers], [['J'], 'state', 'time', { kind: 'line', id: 'L:a' }, true, { k: 5, x: .2, y: 0 }, 240, false]);
  assert.deepEqual(readView(v, tags), v); assert.equal(readView({ x: 'step' }, tags).x, 'time', 'steps need a focus');
  for (const f of [{ kind: 'toString' }, { kind: 'day', day: '2026-13-40' }, { kind: 'word', text: '  ' }, 'x']) assert.equal(readView({ focus: f }, tags).focus, null);
});

test('words: every layer, axis, state and link of the source has one', () => {
  for (const l of tags.layers) assert.ok(T.layers[l.code] && SHAPES[l.shape]); for (const a of AXES) assert.ok(T.axes[a]);
  for (const rel of new Set(big.links.map(l => l.rel.replace('?', '')))) assert.equal(T.verbs[rel]?.length, 2, rel);
});
