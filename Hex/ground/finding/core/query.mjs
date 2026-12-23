// The query as plain data. check() reads one, refuses what it does not know, and gives back the same question in one full form.
//
//   { format: 'hex-query', version: 1,
//     where: a condition,             left out: everything
//     order: [{ by: 'rank' }],        by: rank, id or type; or field: 'price'; with down: true and, for texts, as: 'hu-windows-1'
//     skip: 0, limit: 50 }            limit left out: all; limit 0: only the count
//
// A condition is a map with one of these:
//   { words: 'árvíz rajz', whole: false }     every word is there, or a word that begins so (whole: true: only whole words)
//   { field: 'price', from: 100, below: 200 } is, oneOf, begins, contains, from, to, above, below, exists; all of them for the same value
//   { type: 'idea' }  { tag: 'core' }  { id: '…' }     one text, or a list: any of them. type: null is an item without a type
//   { near: ['id'], steps: 2, along: 'both', kinds: ['part-of'] }     at most so many links away, the start itself too
//   { and: [ … ] }  { or: [ … ] }  { not: … }
import { text, value } from '../../matter/core/index.mjs';
import { fail, has, show } from './error.mjs';
import { goodText, idOf } from './item.mjs';
import { bareText, bare, exactWords } from './words.mjs';
import { canRange, read } from './values.mjs';

export const FORMAT = 'hex-query', VERSION = 1, DEPTH = 64, ALONG = ['both', 'out', 'in'];
const KINDS = ['words', 'field', 'type', 'tag', 'id', 'near', 'and', 'or', 'not'], RANGE = ['from', 'to', 'above', 'below'];
const FIELD = ['is', 'oneOf', 'begins', 'contains', ...RANGE, 'exists'];

const join = (at, k) => (at ? `${at}.${k}` : k);
const map = (x, at) => (value.isMap(x) ? x : fail('query.value', `expected a map, not ${show(x)}`, at));
function only(x, allowed, at) { for (const k of Object.keys(x)) if (!allowed.includes(k)) fail('query.unknown', `unknown part ${show(k)}; known here: ${allowed.join(', ')}`, at || 'query'); }
const textOf = (x, at) => (typeof x === 'string' && x ? goodText(x, at) : fail('query.value', `expected text that is not empty, not ${show(x)}`, at));
const flag = (x, at) => (x === undefined ? false : typeof x === 'boolean' ? x : fail('query.value', 'expected true or false', at));
export const whole = (x, at) => (Number.isSafeInteger(x) && x >= 0 ? x : fail('query.value', `expected a whole number from 0, not ${show(x)}`, at));
const list = (x, at) => (Array.isArray(x) && x.length ? x : fail('query.value', 'expected a list with something in it', at));
const several = (x, at, one = textOf) => (Array.isArray(x) ? list(x, at) : [x]).map(e => one(e, at));
export function walk({ along = 'both', kinds }, at = '') {
  if (!ALONG.includes(along)) fail('query.value', `along is one of ${ALONG.join(', ')}`, join(at, 'along'));
  return { along, kinds: kinds === undefined ? null : several(kinds, join(at, 'kinds')) };
}

function fieldValue(v, at) {
  if (v === null || v === undefined) fail('query.value', 'null is not a value; to ask for an empty field, say exists: false', at);
  if (typeof v === 'string') goodText(v, at);
  const r = read(v, at); return r.sort === 'bytes' ? fail('query.value', 'bytes cannot be asked for', at) : r;
}
function field(c, at) {
  const out = { kind: 'field', field: textOf(c.field, join(at, 'field')), is: null, begins: null, contains: null, ranges: [], exists: null };
  only(c, ['field', ...FIELD], at);
  const asked = FIELD.filter(k => has(c, k));
  if (!asked.length) fail('query.condition', `say what about the field: ${FIELD.join(', ')}`, at);
  if (has(c, 'exists')) { if (asked.length > 1) fail('query.condition', 'exists stands alone', at); out.exists = flag(c.exists === undefined ? null : c.exists, join(at, 'exists')); }
  if (has(c, 'is') && has(c, 'oneOf')) fail('query.condition', 'use is or oneOf, not both', at);
  if (has(c, 'is')) out.is = [fieldValue(c.is, join(at, 'is'))];
  if (has(c, 'oneOf')) out.is = list(c.oneOf, join(at, 'oneOf')).map(v => fieldValue(v, join(at, 'oneOf')));
  for (const k of ['begins', 'contains']) if (has(c, k)) out[k] = bareText(textOf(c[k], join(at, k))) || fail('query.value', 'only accents, no letter under them', join(at, k));
  for (const k of RANGE) if (has(c, k)) {
    const r = fieldValue(c[k], join(at, k));
    if (!canRange(r)) fail('query.value', `${k} takes a number, a date, a time or a quantity, not ${r.name}`, join(at, k));
    out.ranges.push([k, r]);
  }
  return out;
}

function condition(c, at, depth) {
  if (depth > DEPTH) fail('query.depth', 'conditions are nested too deep', at.slice(0, 40) + '…');
  const kinds = KINDS.filter(k => has(map(c, at), k));
  if (kinds.length !== 1) { if (!kinds.length) only(c, KINDS, at); fail('query.condition', kinds.length ? `${kinds.join(' and ')} in one condition; put them in a list under and` : 'an empty condition', at); }
  const kind = kinds[0], here = join(at, kind);
  if (kind === 'field') return field(c, at);
  only(c, kind === 'words' ? ['words', 'whole'] : kind === 'near' ? ['near', 'steps', 'along', 'kinds'] : [kind], at);
  if (kind === 'and' || kind === 'or') return { kind, of: list(c[kind], here).map((x, i) => condition(x, `${here}[${i}]`, depth + 1)) };
  if (kind === 'not') return { kind, of: condition(c.not, here, depth + 1) };
  if (kind === 'words') {
    const words = [...new Set(exactWords(textOf(c.words, here)))].map(exact => ({ exact, bare: bare(exact) }));
    return words.length ? { kind, words, whole: flag(c.whole, join(at, 'whole')) } : fail('query.words', `no word in ${show(c.words)}`, here);
  }
  if (kind === 'near') return { kind, near: several(c.near, here, idOf), steps: c.steps === undefined ? 1 : whole(c.steps, join(at, 'steps')), ...walk(c, at) };
  return { kind, any: several(c[kind], here, kind === 'id' ? idOf : kind === 'type' ? (x, p) => (x === null ? null : textOf(x, p)) : textOf) };
}

const asksWords = c => c.kind === 'words' || (c.of ? [].concat(c.of).some(asksWords) && c.kind !== 'not' : false);
function step(o, at) {
  only(map(o, at), ['by', 'field', 'as', 'down'], at);
  if (has(o, 'by') === has(o, 'field')) fail('query.value', 'an order has either by or field', at);
  if (has(o, 'by') && !['rank', 'id', 'type'].includes(o.by)) fail('query.value', 'by is one of rank, id, type; for a field, say field', join(at, 'by'));
  if (has(o, 'as') && !has(o, 'field')) fail('query.value', 'as goes with a field', join(at, 'as'));
  const as = o.as === undefined ? 'hu-1' : textOf(o.as, join(at, 'as'));
  if (!text.orders().some(x => x.name === as)) fail('query.value', `no order called ${show(as)}; there are ${text.orders().map(x => x.name).join(', ')}`, join(at, 'as'));
  return has(o, 'by') ? { by: o.by, down: flag(o.down, join(at, 'down')) } : { by: 'field', field: textOf(o.field, join(at, 'field')), as, down: flag(o.down, join(at, 'down')) };
}

export function check(q) {
  map(q, 'query');
  if (q.format !== FORMAT || q.version !== VERSION) fail('query.format', `expected ${FORMAT} version ${VERSION}, not ${show(q.format)} version ${show(q.version)}`);
  only(q, ['format', 'version', 'where', 'order', 'skip', 'limit'], '');
  const where = q.where === undefined ? null : condition(q.where, 'where', 1);
  const order = q.order === undefined ? (where && asksWords(where) ? [{ by: 'rank', down: true }] : []) : list(q.order, 'order').map((o, i) => step(o, `order[${i}]`));
  return { where, order, skip: q.skip === undefined ? 0 : whole(q.skip, 'skip'), limit: q.limit === undefined ? Infinity : whole(q.limit, 'limit') };
}
