import { fail, show } from './error.mjs';

export const DIGITS = 34, PLACES = 400, TEXT_LIMIT = 1000;
export const MODES = ['half-away', 'half-even', 'down', 'up', 'floor', 'ceiling'];
const ten = n => 10n ** BigInt(n);
const abs = b => (b < 0n ? -b : b);

// An exact decimal: c × 10^e. Always kept in lowest form (c does not end in 0; zero is 0 × 10^0), so equal numbers are identical.
export class Num {
  constructor(c, e) { this.c = c; this.e = e; Object.freeze(this); }
  toString() { return write(this); }
  valueOf() { return fail('argument', 'a Num does not work with + - * / < >; use number.add and the others'); }
  toJSON() { return fail('argument', 'JSON.stringify would lose the exact number; use plain.write'); }
}

function make(c, e) {
  if (c === 0n) return new Num(0n, 0);
  while (c % 10n === 0n) { c /= 10n; e++; }
  const n = abs(c).toString().length;
  if (n > DIGITS) fail('number.too-long', `needs ${n} digits, the limit is ${DIGITS}`);
  if (e < -PLACES || e + n > PLACES) fail('number.range', 'the number is out of range');
  return new Num(c, e);
}

export function read(text) {
  if (typeof text !== 'string') fail('argument', 'expected number text');
  const m = /^(-?)(0|[1-9][0-9]*)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?$/.exec(text.length > TEXT_LIMIT ? '' : text);
  if (!m) {
    if (text.length > TEXT_LIMIT) fail('number.too-long', `number text of ${text.length} characters`);
    fail('number.text', `not a number: ${show(text)}`);
  }
  const digits = m[2] + (m[3] || ''), c = BigInt(m[1] + digits);
  if (c === 0n) return make(0n, 0);
  const x = Number(m[4] || 0);
  if (Math.abs(x) > 10 * TEXT_LIMIT) fail('number.range', `out of range: ${show(text)}`);
  return make(c, x - (m[3] || '').length);
}

// Accepts a Num, a whole JS number up to 2^53-1, a BigInt, or number text.
export function of(x) {
  if (x instanceof Num) return x;
  if (typeof x === 'string') return read(x);
  if (typeof x === 'bigint') return abs(x) < ten(PLACES) ? make(x, 0) : fail('number.range', 'the number is out of range');
  if (typeof x === 'number') return Number.isSafeInteger(x) ? make(BigInt(x), 0) : fail('number.float', `not a safe whole number: ${x}`);
  return fail('argument', 'expected a number');
}

export function write(x) {
  const { c, e } = of(x), sign = c < 0n ? '-' : '', d = abs(c).toString(), n = d.length;
  if (e >= 0 && n + e <= DIGITS) return sign + d + '0'.repeat(e);
  if (e < 0 && -e < n) return sign + d.slice(0, n + e) + '.' + d.slice(n + e);
  if (e < 0 && -e <= DIGITS) return sign + '0.' + '0'.repeat(-e - n) + d;
  return sign + d[0] + (n > 1 ? '.' + d.slice(1) : '') + 'e' + (e + n - 1);
}

const align = (a, b) => { const e = Math.min(a.e, b.e); return [a.c * ten(a.e - e), b.c * ten(b.e - e), e]; };
export function add(a, b) { const [x, y, e] = align(of(a), of(b)); return make(x + y, e); }
export function subtract(a, b) { const [x, y, e] = align(of(a), of(b)); return make(x - y, e); }
export function multiply(a, b) { a = of(a); b = of(b); return make(a.c * b.c, a.e + b.e); }
export function compare(a, b) { const [x, y] = align(of(a), of(b)); return x < y ? -1 : x > y ? 1 : 0; }
export const isWhole = x => of(x).e >= 0;

// top/bottom as a whole number, rounded by the mode. bottom > 0.
function wholeRatio(top, bottom, mode) {
  let q = top / bottom;                                                                    // BigInt division cuts towards zero
  const r = abs(top % bottom), away = top < 0n ? -1n : 1n;
  if (r === 0n) return q;
  const half = r * 2n === bottom ? 0 : r * 2n > bottom ? 1 : -1;
  const out = mode === 'up' || mode === 'floor' && top < 0n || mode === 'ceiling' && top > 0n
    || mode === 'half-away' && half >= 0 || mode === 'half-even' && (half > 0 || half === 0 && q % 2n !== 0n);
  return out ? q + away : q;
}
function checkStep(step, mode) {
  const s = of(step);
  if (s.c <= 0n) fail('number.step', `rounding step ${write(s)}`);
  if (!MODES.includes(mode)) fail('number.mode', `rounding mode ${show(mode)}`);
  return s;
}
// top/bottom to the nearest multiple of step. top, bottom are Nums, bottom not zero.
function ratioTo(top, bottom, step, mode) {
  const s = checkStep(step, mode), under = multiplyLoose(bottom, s), [x, y] = align(top, under);
  const whole = y < 0n ? wholeRatio(-x, -y, mode) : wholeRatio(x, y, mode);
  return make(whole * s.c, s.e);
}
const multiplyLoose = (a, b) => ({ c: a.c * b.c, e: a.e + b.e });                          // no 34-digit limit in between

export const round = (x, step, mode) => ratioTo(of(x), of(1), step, mode);
export function divide(a, b, step, mode) { return ratio(of(a), of(b), step, mode); }
// Exact without a step; a clear error when there is no exact decimal answer.
export function ratio(a, b, step, mode) {
  if (b.c === 0n) fail('number.zero-division', 'division by zero');
  if (step !== undefined) return ratioTo(a, b, step, mode);
  // a/b ends after k places when b's part without 2s and 5s divides a.
  let rest = abs(b.c), twos = 0, fives = 0;
  while (rest % 2n === 0n) { rest /= 2n; twos++; }
  while (rest % 5n === 0n) { rest /= 5n; fives++; }
  if (a.c % rest !== 0n) fail('number.inexact', 'the result never ends in decimals');
  const k = Math.max(twos, fives);
  return make(a.c * ten(k) / b.c, a.e - b.e - k);
}

// The binary fraction's shortest decimal text that reads back as the same double (ECMAScript Number::toString).
export function fromDouble(d) {
  if (typeof d !== 'number' || !Number.isFinite(d)) fail('number.range', `not a finite number: ${d}`);
  return read(String(d).replace('e+', 'e'));
}
export const toDouble = x => Number(write(x));                                             // nearest double: may lose digits, on purpose
