// THE ADAPTER. This is the only file that knows what an item looks like when it comes in. It takes what itemOutline of layer 4 (Meaning) gives.
//
//   { id: 'K7QM-…',                    text that is never empty, or a typed id of layer 1
//     type: 'idea',                    text that is never empty, or null: an item without a type
//     fields: { title: 'Árvíz', … },   a value, a list or a map; null means empty. Maps are opened: { meaning: { en: … } } becomes meaning.en
//     text: 'the long text',           may be left out
//     links: [{ to: 'P2RX-…', kind: 'part-of' }],   kind may be left out: 'link'. The other item need not be there (yet). `by` is allowed and not used
//     tags: ['core'] }
//
// → { item, leftOut }. item is our own copy, so a later change by the caller cannot make the index wrong. leftOut: [{ at, why }], the values that
// cannot be searched. They never stop the rest. Only an item whose id, type, links or tags are wrong is refused.
import { bytes, value } from '../../matter/core/index.mjs';
import { fail, has, show } from './error.mjs';
import { read } from './values.mjs';

const DEPTH = 64, PARTS = ['id', 'type', 'fields', 'text', 'links', 'tags'];
const HALF = /[\ud800-\udfff]/u;                                                           // with u, this finds only half characters
export const goodText = (t, at) => (HALF.test(t) ? fail('item.text', 'half a character in the text', at) : t);
export const idOf = (x, at = 'id') => name(x && x.kind === 'id' ? x.text : x, at);
function name(x, at) { return typeof x === 'string' && x ? goodText(x, at) : fail('item.shape', `expected text that is not empty, not ${show(x)}`, at); }
const listOf = (x, at) => (x === undefined ? [] : Array.isArray(x) ? x : fail('item.shape', 'expected a list', at));

// Opens maps and lists into dotted names: a list of maps [{ key: 'a' }, { key: 'b' }] under fields becomes fields.key with the values a and b.
function open(from, leftOut) {
  const out = new Map();                                                                   // name → { values, list }
  const take = (v, name, list, depth) => {
    if (v === null || v === undefined) return;
    if (depth > DEPTH) { leftOut.push({ at: `fields.${name.slice(0, 40)}…`, why: `more than ${DEPTH} deep` }); return; }
    if (value.isMap(v)) { for (const k of Object.keys(v)) take(v[k], `${name}.${k}`, list, depth + 1); return; }
    const row = out.get(name) || { values: [], list: false };
    if (Array.isArray(v)) { if (!v.some(value.isMap)) { row.list = true; out.set(name, row); } for (const e of v) take(e, name, true, depth + 1); return; }
    try { if (typeof v === 'string') goodText(v); else read(v); } catch (e) { leftOut.push({ at: `fields.${name}`, why: e.message }); return; }
    if (list || row.values.length) row.list = true;
    row.values.push(bytes.isBytes(v) ? v.slice() : v); out.set(name, row);
  };
  for (const k of Object.keys(from)) take(from[k], k, false, 1);
  return Object.fromEntries([...out].map(([name, { values, list }]) => [name, list ? values : values[0]]));
}

export function item(x) {
  if (!value.isMap(x)) fail('item.shape', `an item is a map, not ${show(x)}`);
  const odd = Object.keys(x).find(k => !PARTS.includes(k));
  if (odd !== undefined) fail('item.shape', `an item has no part called ${show(odd)}; extra facts go into fields`);
  const id = idOf(x.id), type = x.type === null ? null : name(x.type, 'type'), leftOut = [];
  if (x.fields !== undefined && !value.isMap(x.fields)) fail('item.shape', 'expected a map', 'fields');
  const fields = open(x.fields || {}, leftOut);
  let text = x.text === undefined || x.text === null ? '' : typeof x.text === 'string' ? x.text : fail('item.shape', 'expected text', 'text');
  try { goodText(text); } catch (e) { leftOut.push({ at: 'text', why: e.message }); text = ''; }
  const links = [], seen = new Set();
  for (const l of listOf(x.links, 'links')) {
    if (!value.isMap(l) || Object.keys(l).some(k => !['to', 'kind', 'by'].includes(k))) fail('item.shape', 'a link is { to, kind }, and may have by', 'links');
    const to = idOf(l.to, 'links.to'), kind = l.kind === undefined ? 'link' : name(l.kind, 'links.kind'), key = JSON.stringify([to, kind]);
    if (!seen.has(key)) { seen.add(key); links.push({ to, kind }); }
  }
  return { item: { id, type, fields, text, links, tags: [...new Set(listOf(x.tags, 'tags').map(t => name(t, 'tags')))] }, leftOut };
}
export const valuesOf = (it, field) => (has(it.fields, field) ? (Array.isArray(it.fields[field]) ? it.fields[field] : [it.fields[field]]) : []);

// Do two items say the same? Then putting the second one is no change.
export function same(a, b) {
  const plain = ['id', 'type', 'text'].every(k => a[k] === b[k]) && JSON.stringify([a.links, a.tags]) === JSON.stringify([b.links, b.tags]);
  return plain && value.equal(a.fields, b.fields);
}
