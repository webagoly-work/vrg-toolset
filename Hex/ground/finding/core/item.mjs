// THE ADAPTER. This is the only file that knows what an item looks like when it comes in. When layer 4 (Meaning) is there, its records are
// turned into this shape here, and nothing else in layer 8 changes.
//
//   { id: 'K7QM-…',                    text that is never empty, or a typed id of layer 1
//     type: 'idea',                    text that is never empty
//     fields: { title: 'Árvíz', … },   each a value or a list of values (values.mjs says which); null means empty
//     text: 'the long text',           may be left out
//     links: [{ to: 'P2RX-…', kind: 'part-of' }],   kind may be left out: 'link'. The other item need not be there (yet)
//     tags: ['core'] }
//
// What comes out is our own copy, so a later change by the caller cannot make the index wrong.
import { bytes, value } from '../../matter/core/index.mjs';
import { fail, has, show } from './error.mjs';
import { read } from './values.mjs';

const PARTS = ['id', 'type', 'fields', 'text', 'links', 'tags'];
const HALF = /[\ud800-\udfff]/u;                                                           // with u, this finds only half characters
export const goodText = (t, at) => (HALF.test(t) ? fail('item.text', 'half a character in the text', at) : t);
export const idOf = (x, at = 'id') => name(x && x.kind === 'id' ? x.text : x, at);
function name(x, at) { return typeof x === 'string' && x ? goodText(x, at) : fail('item.shape', `expected text that is not empty, not ${show(x)}`, at); }
const listOf = (x, at) => (x === undefined ? [] : Array.isArray(x) ? x : fail('item.shape', 'expected a list', at));

function one(v, at) { if (typeof v === 'string') return goodText(v, at); read(v, at); return bytes.isBytes(v) ? v.slice() : v; }
export function item(x) {
  if (!value.isMap(x)) fail('item.shape', `an item is a map, not ${show(x)}`);
  const odd = Object.keys(x).find(k => !PARTS.includes(k));
  if (odd !== undefined) fail('item.shape', `an item has no part called ${show(odd)}; extra facts go into fields`);
  const id = idOf(x.id), type = name(x.type, 'type'), from = x.fields === undefined ? {} : x.fields;
  if (!value.isMap(from)) fail('item.shape', 'expected a map', 'fields');
  const fields = { ...from };
  for (const k of Object.keys(fields)) {
    const v = fields[k], at = `fields.${k}`;
    if (v === null || v === undefined) delete fields[k];
    else fields[k] = Array.isArray(v) ? v.filter(e => e !== null && e !== undefined).map(e => one(e, at)) : one(v, at);
  }
  const text = x.text === undefined || x.text === null ? '' : typeof x.text === 'string' ? goodText(x.text, 'text') : fail('item.shape', 'expected text', 'text');
  const links = [], seen = new Set();
  for (const l of listOf(x.links, 'links')) {
    if (!value.isMap(l) || Object.keys(l).some(k => k !== 'to' && k !== 'kind')) fail('item.shape', 'a link is { to, kind }', 'links');
    const to = idOf(l.to, 'links.to'), kind = l.kind === undefined ? 'link' : name(l.kind, 'links.kind'), key = JSON.stringify([to, kind]);
    if (!seen.has(key)) { seen.add(key); links.push({ to, kind }); }
  }
  return { id, type, fields, text, links, tags: [...new Set(listOf(x.tags, 'tags').map(t => name(t, 'tags')))] };
}
export const valuesOf = (it, field) => (has(it.fields, field) ? (Array.isArray(it.fields[field]) ? it.fields[field] : [it.fields[field]]) : []);

// Do two items say the same? Then putting the second one is no change.
export function same(a, b) {
  const plain = ['id', 'type', 'text'].every(k => a[k] === b[k]) && JSON.stringify([a.links, a.tags]) === JSON.stringify([b.links, b.tags]);
  return plain && value.equal(a.fields, b.fields);
}
