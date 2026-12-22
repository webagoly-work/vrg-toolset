import test from 'node:test';
import assert from 'node:assert/strict';
import { number as N } from '../core/index.mjs';
import * as R from './random.mjs';

// The check: fractions of whole numbers, with no decimals and no lowest form anywhere.
const frac = t => { const [c, e = 0n] = t.split('e').map(BigInt); return e < 0n ? [c, 10n ** -e] : [c * 10n ** e, 1n]; };
const same = (x, [p, q]) => { const [a, b] = frac(`${x.c}e${x.e}`); return a * q === p * b; };
const abs = x => (x < 0n ? -x : x);

test('add, subtract, multiply and compare are exact', () => {
  const r = R.rng(3);
  for (let i = 0; i < 20000; i++) {
    const a = R.number(r, 16, 10), b = R.number(r, 16, 10), [p, q] = frac(a), [s, t] = frac(b);
    const tryIt = (f, want) => { let x; try { x = f(a, b); } catch (e) { assert.equal(e.code, 'number.too-long'); return; } assert.ok(same(x, want), `${a} ${b} ${x}`); };
    tryIt(N.add, [p * t + s * q, q * t]); tryIt(N.subtract, [p * t - s * q, q * t]); tryIt(N.multiply, [p * s, q * t]);
    const d = p * t - s * q; assert.equal(N.compare(a, b), d < 0n ? -1 : d > 0n ? 1 : 0);
  }
});

test('rounding: a multiple of the step, on the right side, never a whole step away', () => {
  const r = R.rng(4);
  for (let i = 0; i < 30000; i++) {
    const a = R.number(r, 12, 6), b = r.below(3) ? R.number(r, 6, 4) : r.pick(['2', '4', '-8', '1']), step = r.pick(['1', '0.01', '5', '0.25', '1e-6']), mode = r.pick(N.MODES);
    let x; try { x = N.divide(a, b, step, mode); } catch (e) { assert.equal(e.code, 'number.too-long'); continue; }
    // Everything in units of the step: true = n/m, answer = k.
    const [p, q] = frac(a), [s, t] = frac(b), [u, w] = frac(`${N.of(step).c}e${N.of(step).e}`), [y, z] = frac(`${x.c}e${x.e}`);
    let n = p * t * w, m = q * s * u; if (m < 0n) { n = -n; m = -m; }
    assert.equal(y * w % (z * u), 0n); const k = y * w / (z * u), off = k * m - n;         // answer minus truth, times m
    assert.ok(abs(off) < m, `${a}/${b} to ${step} ${mode} gave ${x}`);
    if (mode === 'floor') assert.ok(off <= 0n); if (mode === 'ceiling') assert.ok(off >= 0n);
    if (mode === 'down') assert.ok(abs(k * m) <= abs(n)); if (mode === 'up') assert.ok(abs(k * m) >= abs(n));
    if (mode.startsWith('half')) { assert.ok(2n * abs(off) <= m); if (2n * abs(off) === m) assert.ok(mode === 'half-even' ? k % 2n === 0n : abs(k * m) > abs(n)); }
  }
});

test('writing and reading again gives the same number, and equal numbers give equal text', () => {
  const r = R.rng(5);
  for (let i = 0; i < 20000; i++) {
    const t = R.number(r, 30, 200), x = N.of(t), w = N.write(x);
    assert.equal(N.write(N.read(w)), w); assert.ok(same(N.read(w), frac(t)));
    assert.equal(N.write(N.read(t.replace('e', '000e').replace(/e(-?\d+)/, (_, e) => 'e' + (e - 3)))), w);
  }
});

test('a double survives the way in and out', () => {
  const r = R.rng(6), v = new DataView(new ArrayBuffer(8));
  for (let i = 0; i < 30000; i++) { v.setUint32(0, r.next()); v.setUint32(4, r.next()); const d = v.getFloat64(0); if (Number.isFinite(d)) assert.equal(N.toDouble(N.fromDouble(d)), d === 0 ? 0 : d); }
});

test('nothing is rounded or converted behind the caller\'s back', () => {
  const code = (c, f) => assert.throws(f, e => e.code === c);
  code('number.float', () => N.of(0.1)); code('number.float', () => N.add(1.5, 1)); code('number.float', () => N.of(2 ** 53)); code('number.float', () => N.of(NaN));
  code('argument', () => N.of('1') + 1); code('argument', () => N.of('1') < 2); code('argument', () => JSON.stringify({ price: N.of('1.5') })); code('argument', () => N.of(null)); code('argument', () => N.of({}));
  assert.equal(`${N.of(2n ** 60n)}`, '1152921504606846976'); assert.ok(Object.isFrozen(N.of(1)));
});
