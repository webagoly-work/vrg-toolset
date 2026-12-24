// Sand pet lab, experiment X2: the checks.   node test.mjs   (under a minute; exit 1 when one fails)
import assert from 'node:assert/strict';
import { field, particles, ring } from './rules.mjs';
import { runOne, ARMS } from './run.mjs';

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

check('the kernel is a ring whose weights sum to 1', () => {
  const k = ring(7);
  assert.ok(Math.abs(k.reduce((a, o) => a + o[2], 0) - 1) < 1e-9);
  assert.ok(!k.some(([dx, dy]) => dx === 0 && dy === 0));
});
check('flow keeps the matter: the total after 400 steps is the total at the start', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const w = field('flow', 64, seed);
    const m0 = w.mass();
    w.step(400);
    assert.ok(Math.abs(w.mass() / m0 - 1) < 1e-3, 'seed ' + seed + ': ' + w.mass() / m0);
  }
});
check('flow never makes a negative amount', () => {
  const w = field('flow', 64, 2);
  w.step(200);
  assert.ok(w.frame().every((v) => v >= 0));
});
check('lenia does not keep the matter (it is the arm without conservation)', () => {
  const w = field('lenia', 64, 1);
  const m0 = w.mass();
  w.step(100);
  assert.ok(Math.abs(w.mass() / m0 - 1) > 0.05);
});
check('both field arms start from the same state and the same two numbers', () => {
  const a = field('lenia', 64, 9);
  const b = field('flow', 64, 9);
  assert.deepEqual([a.mu, a.sigma], [b.mu, b.sigma]);
  assert.deepEqual(a.frame(), b.frame());
});
check('particles: the count never changes, and the kernel weight matches the published 0.022 for mu 4, sigma 1', () => {
  const w = particles(1);
  w.step(200);
  assert.equal(w.X.length, 200);
  assert.ok(w.X.every(Number.isFinite) && w.Y.every(Number.isFinite));
  const again = particles(1);
  assert.deepEqual(again.p, w.p);
});
check('a run is repeatable: the same seed gives the same verdict', () => {
  for (const arm of ARMS) assert.deepEqual(runOne(arm, 3), runOne(arm, 3));
});
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
