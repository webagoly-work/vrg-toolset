// Sand pet lab, experiment X3: the checks on the parts.   node test.mjs   (seconds; exit 1 when one fails)
import assert from 'node:assert/strict';
import { bins, turning, matrix, slope, raster } from './bodies.mjs';
import { rng } from '../x0/worlds.mjs';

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

check('neighbour search finds exactly the pairs a full search finds, across the wrapped edges', () => {
  const rand = rng(5);
  const L = 40;
  const X = Float64Array.from({ length: 300 }, () => rand() * L);
  const Y = Float64Array.from({ length: 300 }, () => rand() * L);
  const g = bins(L, 5, X, Y);
  g.fill();
  for (let i = 0; i < 300; i += 17) {
    let fast = 0;
    g.pairs(i, () => fast++);
    let slow = 0;
    for (let j = 0; j < 300; j++) {
      if (j === i) continue;
      const dx = Math.min(Math.abs(X[j] - X[i]), L - Math.abs(X[j] - X[i]));
      const dy = Math.min(Math.abs(Y[j] - Y[i]), L - Math.abs(Y[j] - Y[i]));
      if (dx * dx + dy * dy < 25) slow++;
    }
    assert.equal(fast, slow);
  }
});
check('seen as a field, no particle is lost or counted twice', () => {
  const w = turning(500, 160, 1);
  const F = raster(w.X, w.Y, 160, 80);
  assert.ok(Math.abs(F.reduce((a, b) => a + b, 0) * 4 - 500) < 0.01);
});
check('turning law: alone, a particle turns right round each step and so stays where it is', () => {
  const w = turning(1, 160, 3);
  const x0 = w.X[0];
  const y0 = w.Y[0];
  w.step(2);
  assert.ok(Math.hypot(w.X[0] - x0, w.Y[0] - y0) < 1e-9);
});
check('turning law: particles move at the fixed speed', () => {
  const w = turning(400, 60, 4);
  const x = Float64Array.from(w.X);
  const y = Float64Array.from(w.Y);
  w.step(1);
  for (let i = 0; i < 400; i += 37) {
    const dx = Math.min(Math.abs(w.X[i] - x[i]), 60 - Math.abs(w.X[i] - x[i]));
    const dy = Math.min(Math.abs(w.Y[i] - y[i]), 60 - Math.abs(w.Y[i] - y[i]));
    assert.ok(Math.abs(Math.hypot(dx, dy) - 0.67) < 1e-6);
  }
});
check('every arm is repeatable and keeps its particles inside the world', () => {
  for (const make of [turning, matrix, slope]) {
    const a = make(300, 60, 7);
    const b = make(300, 60, 7);
    a.step(50);
    b.step(50);
    assert.deepEqual(a.X, b.X);
    assert.ok(a.X.every((v) => v >= 0 && v < 60) && a.Y.every((v) => v >= 0 && v < 60));
  }
});
check('energy slope: two particles closer than 1 push each other apart', () => {
  const w = slope(2, 60, 1);
  w.X[0] = 30;
  w.Y[0] = 30;
  w.X[1] = 30.5;
  w.Y[1] = 30;
  w.step(5);
  assert.ok(w.X[1] - w.X[0] > 0.5);
});
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
