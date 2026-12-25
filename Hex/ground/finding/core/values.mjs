// Comparing the values of fields. Only values of one sort are compared: a number never matches a text, a length never a weight.
import { Num, Typed, bytes, number, time, unit } from '../../matter/core/index.mjs';
import { fail, show } from './error.mjs';

const SORTS = ['yes-no', 'number', 'quantity', 'day', 'local time', 'moment', 'other', 'bytes', 'text'];     // the order between sorts in a sorted list
const unitOf = text => { try { return unit.find(unit.read(text).unit); } catch (e) { return null; } };           // null: a unit this version does not know
// Quantities are compared exactly and without layer 1's limit of 34 digits, so that one odd value cannot stop every question about its field.
// A decimal is c × 10^e, as in layer 1; the size of a quantity in the base unit of its kind is (number + plus) × times / over.
const times = (a, b) => ({ c: a.c * b.c, e: a.e + b.e });
const level = (a, b) => { const e = Math.min(a.e, b.e); return [a.c * 10n ** BigInt(a.e - e), b.c * 10n ** BigInt(b.e - e), e]; };
const plus = (a, b) => { const [x, y, e] = level(a, b); return { c: x + y, e }; };
const size = (text, u) => ({ top: times(plus(unit.read(text).number, u.plus), u.times), over: u.over });
const compareSizes = (p, q) => { const [x, y] = level(times(p.top, q.over), times(q.top, p.over)); return x < y ? -1 : x > y ? 1 : 0; };
const noZ = text => text.slice(0, -1);                                                    // so that 10:46:00 comes before 10:46:00.5 as text

// → { sort, name, key }. name is what a person is told; equal names can be compared.
export function read(v, at) {
  const as = (sort, key, name = sort) => ({ sort, name, key });
  if (typeof v === 'string') return as('text', v);
  if (typeof v === 'boolean') return as('yes-no', v ? 1 : 0);
  if (typeof v === 'number' && Number.isSafeInteger(v)) return as('number', v);
  if (typeof v === 'number' || typeof v === 'bigint' || v instanceof Num) return as('number', number.of(v));
  if (bytes.isBytes(v)) return as('bytes', '');
  if (!(v instanceof Typed)) return fail('item.value', `cannot be the value of a field: ${show(v)}`, at);
  const t = v.text;
  switch (v.kind) {
    case 'date': return as('day', [t, t]);
    case 'when': { const b = time.bounds(t); return as('day', [b.earliest || '', b.latest || '~']); }              // '' before and '~' after every date
    case 'instant': return as('moment', noZ(time.instant(t)));
    case 'zoned': return as('moment', noZ(time.instantOf(t)));
    case 'local': return as('local time', t);
    case 'quantity': { const u = unitOf(t); return u ? as('quantity', size(t, u), `quantity (${u.kind})`) : as('other', t, 'quantity in an unknown unit'); }
    default: return as('other', t, v.kind);
  }
}

// a and b come from read() and have the same name.
export function compare(a, b) {
  const x = a.key, y = b.key;
  if (a.sort === 'number') return typeof x === 'number' && typeof y === 'number' ? x - y : number.compare(x, y);
  if (a.sort === 'quantity') return compareSizes(x, y);
  if (a.sort === 'day') return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0;
  return x < y ? -1 : x > y ? 1 : 0;
}
// An uncertain date covers several days. below and above mean for certain; so from (not below) and to (not above) keep what may fit.
export const below = (v, q) => (v.sort === 'day' ? v.key[1] < q.key[0] : compare(v, q) < 0);
export const above = (v, q) => (v.sort === 'day' ? v.key[0] > q.key[1] : compare(v, q) > 0);
export const canRange = r => r.sort !== 'text' && r.sort !== 'yes-no' && r.sort !== 'bytes' && r.sort !== 'other';
// For sorting a list in which the sorts are mixed.
export const compareAny = (a, b) => (a.name === b.name ? compare(a, b) : SORTS.indexOf(a.sort) - SORTS.indexOf(b.sort) || (a.name < b.name ? -1 : 1));
