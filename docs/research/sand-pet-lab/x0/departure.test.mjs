// The fourth instrument's checks.   node departure.test.mjs   (about a minute and a half; exit 1 when one fails)
import assert from 'node:assert/strict';
import { runAll, table, bound, departure, FLOOR, PLAN } from './departure.mjs';
import { calibrate, table as calibration } from './calibrate.mjs';

let failed = 0;
const check = (name, fn) => {
  try {
    fn();
    console.log('ok    ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
  }
};

// ---- the parts ----
check('bound: the share of matter in patches of three cells or more', () => {
  const f = new Float32Array(36);
  f[0] = f[1] = f[2] = 1; // a body of three
  f[20] = 1; // a speck
  assert.equal(bound(f, 6, 0.5), 0.75);
  assert.equal(bound(new Float32Array(36), 6, 0.5), 0);
});
check('the instrument refuses to run without a level', () => {
  assert.throws(() => departure({ next: () => new Float32Array(16), spent: () => 0, starve() {} }, 4, 1, 0, PLAN, {}));
});

// ---- calibration: made-up frames where the truth is known ----
const cal = calibrate();
console.log('\n' + calibration(cal) + '\n');
const particles = (size) => cal.filter((r) => r.kind === 'particles' && r.size === size);
const field = cal.filter((r) => r.kind === 'field');
check('a plain gas and a bare haze read under the floor, at every density, in every window', () => {
  for (const r of cal.filter((x) => x.planted === 0)) assert.ok(r.high < FLOOR && r.low > -FLOOR, JSON.stringify(r));
});
check('bodies holding about a twentieth of the matter read over the floor, in every window', () => {
  for (const size of [1536, 2560, 3072]) {
    const r = particles(size)[1];
    assert.ok(r.planted < 0.07 && r.low > FLOOR, JSON.stringify(r));
  }
});
check('the floor has room on both sides: gas at most a quarter of it, the smallest bodies at least twice it', () => {
  assert.ok(Math.max(...cal.filter((x) => x.planted === 0).map((r) => Math.abs(r.high))) <= FLOOR / 4);
  assert.ok(Math.min(...[1536, 2560, 3072].map((s) => particles(s)[1].low)) >= 2 * FLOOR);
});
check('held rises with the planted share, for particles and for fields', () => {
  for (const g of [particles(1536), particles(2560), particles(3072), field]) for (let i = 1; i < g.length; i++) assert.ok(g[i].held > g[i - 1].held, JSON.stringify(g[i]));
});
check('for particles, held is within a tenth of the planted share up to 0.4 of the matter', () => {
  for (const r of cal.filter((x) => x.kind === 'particles' && x.planted <= 0.41)) assert.ok(Math.abs(r.held - r.planted) <= 0.1 * Math.max(r.planted, 0.05) + 0.005, JSON.stringify(r));
});
check('one frame is not enough: a single frame of gas can pass the floor (why the instrument averages a window)', () => {
  assert.ok(cal.some((r) => r.planted === 0 && r.oneHigh > FLOOR));
});

// ---- the X0 worlds ----
const rows = runAll();
console.log('\n' + table(rows) + '\n');
const of = (world) => rows.filter((r) => r.world === world);
check('noise holds nothing away from rest', () => assert.ok(of('noise').every((r) => r.reading === 'none')));
check('the frozen world holds its departure for nothing, and cutting the supply changes nothing', () =>
  assert.ok(of('frozen').every((r) => r.reading === 'free' && r.upkeep === 0 && r.kept > 0.9)));
check('the dividing world pays for its departure and loses it when the supply is cut', () =>
  assert.ok(of('dividing, early').every((r) => r.reading === 'paid for' && r.upkeep > 0 && r.kept < 0.1)));
check('so does the same world once it has filled the grid and gone flat: maintained, though no longer inventing', () =>
  assert.ok(of('dividing, filled and flat').every((r) => r.reading === 'paid for')));
check('frozen and dividing cannot be told apart by how much they hold; only upkeep and the cut tell them apart', () => {
  assert.ok(of('frozen').every((r) => r.held > 0.3) && of('dividing, early').every((r) => r.held > 0.3));
});
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
