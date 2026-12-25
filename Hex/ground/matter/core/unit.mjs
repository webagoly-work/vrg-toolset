import { fail, show } from './error.mjs';
import * as N from './number.mjs';
import { nfc } from './unicode.mjs';
import TABLE from './units.mjs';

const BY_CODE = new Map(), BY_NAME = new Map();
for (const u of TABLE.units) {
  const row = Object.freeze({ code: u.code, symbol: u.symbol, kind: u.kind, times: N.of(u.times), over: N.of(u.over || 1), plus: N.of(u.plus || 0) });
  BY_CODE.set(u.code, row); BY_NAME.set(u.code, row);
  for (const a of u.also || []) BY_NAME.set(a, row);
}
export const list = () => [...BY_CODE.values()].map(u => ({ code: u.code, symbol: u.symbol, kind: u.kind }));

export function find(name) {
  if (typeof name !== 'string') fail('argument', 'expected a unit name');
  const u = BY_NAME.get(nfc(name));                                            // the ohm sign U+2126 becomes the letter Ω
  if (u) return u;
  const near = [...BY_NAME.keys()].filter(k => k.toLowerCase() === name.toLowerCase());
  return fail('unit.unknown', `unknown unit ${show(name)}` + (near.length ? `; did you mean ${near.join(' or ')}?` : ''));
}

// A quantity is { number: Num, unit: code }. Its text is the canonical number, one space, the code.
const quantity = (number, unit) => Object.freeze({ number, unit });
export function read(text) {
  if (typeof text !== 'string') fail('argument', 'expected quantity text');
  const m = /^(-?[0-9.]+(?:[eE][+-]?[0-9]+)?)[ \u00a0\u202f]*([^ \u00a0\u202f0-9.,].*|1)$/.exec(text);
  if (!m || (m[2] === '1' && !/[ \u00a0\u202f]1$/.test(text))) fail('unit.text', `not a quantity: ${show(text)}`);
  return quantity(N.read(m[1]), find(m[2]).code);
}
export const of = q => (typeof q === 'string' ? read(q)
  : q && typeof q === 'object' && 'number' in q && 'unit' in q ? quantity(N.of(q.number), find(q.unit).code) : fail('argument', 'expected a quantity'));
export const write = q => { const x = of(q); return N.write(x.number) + ' ' + x.unit; };

// Canonical text whose unit may be newer than this table: it can be carried and compared as text, not calculated with.
export function isCanonical(text) {
  const m = /^(\S+) (1|[\x21-\x2b\x2d\x2f\x3a-\x7e][\x21-\x7e]*)$/.exec(text);
  if (!m) return false;
  const u = BY_NAME.get(m[2]);
  return (!u || u.code === m[2]) && N.write(N.read(m[1])) === m[1];
}

function pair(from, to) {
  const a = find(from), b = find(to);
  if (a.kind !== b.kind) fail('unit.kind', `${a.code} measures ${a.kind}, ${b.code} measures ${b.kind}`);
  return [a, b];
}
// to = (x + a.plus) * a.times / a.over * b.over / b.times - b.plus
export function convert(q, to, step, mode) {
  const x = of(q), [a, b] = pair(x.unit, to);
  if (step !== undefined) N.round(0, step, mode);                                          // a wrong step is an error even if a is b
  if (a === b) return step === undefined ? x : quantity(N.round(x.number, step, mode), b.code);
  const up = N.subtract(N.multiply(N.multiply(N.add(x.number, a.plus), a.times), b.over), N.multiply(N.multiply(b.plus, b.times), a.over));
  return quantity(N.ratio(up, N.multiply(a.over, b.times), step, mode), b.code);
}
// Compares without rounding, so 1 m = 1000 mm and 10 min = 1/6 h.
export function compare(p, q) {
  const x = of(p), y = of(q), [a, b] = pair(x.unit, y.unit);
  return N.compare(N.multiply(N.multiply(N.add(x.number, a.plus), a.times), b.over), N.multiply(N.multiply(N.add(y.number, b.plus), b.times), a.over));
}
const plain = u => (u.plus.c === 0n ? u : fail('unit.offset', `${u.code} has its own zero`));
// The result is in the first one's unit.
export function add(p, q) {
  const x = of(p), y = of(q); pair(x.unit, y.unit).forEach(plain);
  return quantity(N.add(x.number, convert(y, x.unit).number), x.unit);
}
export function multiply(q, by) { const x = of(q); plain(find(x.unit)); return quantity(N.multiply(x.number, by), x.unit); }
