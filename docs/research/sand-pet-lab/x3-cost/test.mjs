// Checks on the taxed bodies.   node test.mjs   (seconds; exit 1 when one fails)
import assert from 'node:assert/strict';
import { taxedTurning, closedSpots } from './cost.mjs';
import { turning } from '../x3/bodies.mjs';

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
const TAX = { perParticle: 0.6, base: 0.001, crowd: 0.0001, draw: 0.01, wake: 0.2 };

check('with no cost, the taxed rule is the X3 turning law, step for step', () => {
  const a = taxedTurning(400, 60, 5, null);
  const b = turning(400, 60, 5);
  a.step(60);
  b.step(60);
  assert.deepEqual(a.X, b.X);
  assert.deepEqual(a.Y, b.Y);
});
check('turning: tanks plus pool never change, before the cut and (counting what is lost) after it', () => {
  const w = taxedTurning(800, 80, 2, TAX);
  w.step(1500);
  assert.ok(Math.abs(w.ledger() - 1) < 1e-9, String(w.ledger()));
  w.starve();
  w.step(1500);
  assert.ok(Math.abs(w.ledger() - 1) < 1e-9, String(w.ledger()));
});
check('turning: after the cut everything runs down and goes limp', () => {
  const w = taxedTurning(800, 80, 2, TAX);
  w.step(500);
  w.starve();
  w.step(3000);
  assert.ok(w.limpShare() > 0.99, String(w.limpShare()));
  assert.ok(w.pool() < 1e-6);
});
check('turning: the shorter the energy, the more particles are limp', () => {
  const short = taxedTurning(800, 80, 3, { ...TAX, perParticle: 0.3 });
  const plenty = taxedTurning(800, 80, 3, { ...TAX, perParticle: 1.2 });
  short.step(3000);
  plenty.step(3000);
  assert.ok(short.limpShare() > 0.02);
  assert.ok(plenty.limpShare() < short.limpShare() / 2, short.limpShare() + ' against ' + plenty.limpShare());
});
check('closed spots: food plus body plus waste stays the same', () => {
  const w = closedSpots(48, 1, { matter: 1.2, decay: 0.1, back: 0.035 });
  w.step(3000);
  assert.ok(Math.abs(w.ledger() - 1) < 1e-3, String(w.ledger()));
  assert.ok(w.frame().every((v) => v >= 0));
});
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
