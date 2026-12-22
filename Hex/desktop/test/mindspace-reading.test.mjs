// MindSpace, the second half of the fresh review (docs/hex/reviews/mindspace.md on dn/pebble): F8 to F10, C2 and C9, as far as they are about reading
// the Hex Stack and show without a window. The names are the review's. Made-up graphs only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createConnectors } from '../core/connectors.mjs';
import { createHexStack } from '../connectors/hex-stack/index.mjs';
import { parseStack } from '../connectors/hex-stack/read.mjs';
import { readTags } from '../features/mindspace/tags.mjs';
import { readView } from '../features/mindspace/view.mjs';
import { T } from '../features/mindspace/text.mjs';

const tags = readTags(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../features/mindspace/tags.json'), 'utf8')));
const node = (id, t = '', o = {}) => ({ id, layer: id[0], kind: 'ask', title: 'cím ' + id, brief: '', t, state: '', ent: [], ...o });
const stack = (nodes, o = {}) => JSON.stringify({ schema: 2, generated: '2026-12-20T00:00:00Z', layers: [], entities: [], nodes, edges: [], ...o });
const code = c => e => e.code === c;

// the connector, switched on, with a home of its own
async function connector(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-reading-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = process.env.HEX_STACK_HOME; delete process.env.HEX_STACK_HOME; t.after(() => { if (env !== undefined) process.env.HEX_STACK_HOME = env; });
  const c = createConnectors({ list: [createHexStack()], isOn: () => false, setOn() {}, host: () => ({ home: path.join(dir, 'data', 'connectors', 'hex-stack'), emit() {} }) });
  await c.turn('hex-stack', true);
  const put = (folder, text) => { const out = path.join(dir, folder, 'out'); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'stack.json'), text); return path.join(dir, folder); };
  return { put, call: (action, args = null) => c.call({ connectors: ['hex-stack'] }, 'hex-stack', action, args) };
}

test('F8: more items than fit in one answer have a reason of their own', async t => {
  const { put, call } = await connector(t);
  put('stack', stack(Array.from({ length: 60_001 }, (_, i) => node('S:' + i, '2026-10-01'))));
  await assert.rejects(call('batch', { layers: ['S'] }), code('too-many'));
  assert.match(T.errors['too-many'], /túl sok/i);
  const folder = put('stack', stack([node('S:a', '2026-10-01')])); fs.utimesSync(path.join(folder, 'out', 'stack.json'), 5, 5);
  assert.equal((await call('batch', { layers: ['S'] })).items.length, 1);
});

test('F8: a batch larger than one answer comes in parts, and none of it is lost', async t => {
  const { put, call } = await connector(t), many = Array.from({ length: 30_000 }, (_, i) => node('S:' + i, '2026-10-01', { title: 'hosszú cím '.repeat(15) })), layers = ['S'];
  const edges = many.slice(1).map((n, i) => ({ a: many[i].id, b: n.id, rel: 'mentions' })), folder = put('stack', stack(many, { edges }));
  const first = await call('batch', { layers }), items = [...first.items], links = [...first.links];
  assert.ok(first.parts > 1 && first.stamp > 0, String(first.parts));
  for (let part = 1; part < first.parts; part++) { const p = await call('batch', { layers, part, stamp: first.stamp }); items.push(...p.items); links.push(...p.links); }
  assert.deepEqual(items.map(n => n.id), many.map(n => n.id)); assert.deepEqual([links.length, links[0], links.at(-1)], [29_999, [0, 1, 'mentions'], [29_998, 29_999, 'mentions']]);
  await assert.rejects(call('batch', { layers, part: first.parts, stamp: first.stamp }), code('changed'), 'no such part');
  fs.utimesSync(path.join(folder, 'out', 'stack.json'), 5, 5); await assert.rejects(call('batch', { layers, part: 1, stamp: first.stamp }), code('changed'), 'the parts of two builds are never put together');
  put('stack', stack([node('S:a', '2026-10-01')])); assert.equal((await call('batch', { layers })).parts, 1);
});

test('F9: a day that is not in the calendar is no date, it does not roll over into the next month', () => {
  const day = t => parseStack(stack([node('S:a', t)])).graph.nodes.get('S:a').day;
  assert.deepEqual(['2026-02-30', '2026-02-29', '2026-04-31', '2026-13-01'].map(day), ['', '', '', '']);
  assert.deepEqual(['2026-02-28', '2028-02-29', '2026-12-31', '2026-12-31T23:59:00Z'].map(day), ['2026-02-28', '2028-02-29', '2026-12-31', '2026-12-31']);
  assert.deepEqual(parseStack(stack([], { kept: { L: { changed: '2026-02-30' }, T: { changed: '2026-02-28' } } })).graph.kept, { T: { day: '2026-02-28', file: '' } });
  assert.equal(readView({ focus: { kind: 'day', day: '2026-02-30' } }, tags).focus, null, 'the same for a saved focus');
});

test('C2: the folder may be given in quotes, or as the path of stack.json itself', async t => {
  const { put, call } = await connector(t), folder = put('máshol', stack([node('S:a', '2026-10-01')])), file = path.join(folder, 'out', 'stack.json');
  for (const typed of [`"${folder}"`, ` "${folder}" `, file, `"${file}"`, path.join(folder, 'out'), file.replace('stack.json', 'STACK.JSON')]) {
    await call('usual'); const r = await call('use', { folder: typed }); assert.equal(r.found, true, typed); assert.ok([folder, path.join(folder, 'out')].includes(r.folder), r.folder);
    assert.equal((await call('batch', { layers: ['S'] })).items.length, 1, typed);
  }
  for (const typed of ['"', '""', '"stack"', '"\\\\server\\share\\stack"']) await assert.rejects(call('use', { folder: typed }), code('bad-place'), typed);
  await assert.rejects(call('use', { folder: path.join(folder, 'other.json') }), code('no-file'));
});

test('C9: a title and a description that were cut end in a sign for it', () => {
  const of = (title, brief) => { const n = parseStack(stack([node('S:a', '', { title, brief })])).graph.nodes.get('S:a'); return [n.title, n.brief]; };
  const [title, brief] = of('t'.repeat(201), 'szó '.repeat(200)); assert.equal(title, 't'.repeat(199) + '…'); assert.ok(brief.length <= 600 && brief.endsWith('szó…'), brief.slice(-8));
  assert.deepEqual(of('t'.repeat(200), 'b'.repeat(600)), ['t'.repeat(200), 'b'.repeat(600)], 'what fits is left as it is');
  assert.ok(!/[\ud800-\udbff]…$/.test(of('a' + '😀'.repeat(150), '')[0]), 'no half of a sign');
});

test('F10: a file that starts with a byte-order mark is read', () => {
  const r = parseStack('\uFEFF' + stack([node('S:a', '2026-10-01')]));
  assert.equal(r.ok, true); assert.equal(r.graph.nodes.size, 1);
});
