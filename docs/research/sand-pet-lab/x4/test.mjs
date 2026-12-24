// Sand pet lab, experiment X4: checks on the parts.   node test.mjs   (seconds; exit 1 when one fails)
import assert from 'node:assert/strict';
import { middle, look, follow } from './run.mjs';
import { trailNetwork } from './trail.mjs';
import { taxedTurning } from '../x3-cost/cost.mjs';
import { grayScott } from '../x0/worlds.mjs';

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

check('the wound is the middle quarter of the world', () => {
  const inside = middle(80);
  let k = 0;
  for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) if (inside(x + 0.5, y + 0.5)) k++;
  assert.equal(k, 1600);
  assert.ok(inside(40, 40) && !inside(10, 40) && !inside(40, 70));
});
check('look: counts only matter in bodies, only inside the wound', () => {
  const n = 8;
  const f = new Float32Array(64);
  for (const i of [27, 28, 29]) f[i] = 1; // a body of three in the middle (row 3)
  f[0] = f[1] = f[2] = 1; // a body of three outside
  f[45] = 1; // a speck in the middle, touching nothing
  const inside = middle(n);
  const cells = Uint8Array.from({ length: 64 }, (_, i) => (inside((i % n) + 0.5, Math.floor(i / n) + 0.5) ? 1 : 0));
  assert.deepEqual(look(f, n, 0.5, cells), { inWound: 3, bodies: 2 });
});
check('follow: an identical copy reads 1 at once; an empty one reads 0 and never comes back; nothing to compare reads null', () => {
  const n = 8;
  const f = new Float32Array(64);
  for (const i of [27, 28, 29]) f[i] = 1;
  const empty = new Float32Array(64);
  const S = { tail: 4, back: 0.8, hold: 2 };
  const [same, gone] = follow({ next: () => f }, [{ next: () => f }, { next: () => empty }], n, 0.5, 10, S);
  assert.deepEqual([same.atOnce, same.recovered, same.time], [1, 1, 0]);
  assert.deepEqual([gone.atOnce, gone.recovered, gone.time], [0, 0, null]);
  const [none] = follow({ next: () => empty }, [{ next: () => f }], n, 0.5, 10, S);
  assert.equal(none.recovered, null);
});
check('turning: a fork starts as an exact copy, and with no cost stays one', () => {
  const w = taxedTurning(400, 60, 5, null);
  w.step(40);
  const a = w.fork(1);
  const b = w.fork(4);
  assert.deepEqual(a.X, w.X);
  a.step(60);
  b.step(60);
  assert.deepEqual(a.X, b.X);
});
check('turning: scatter keeps every particle and empties the wound of what was there', () => {
  const w = taxedTurning(600, 80, 6, TAX);
  w.step(100);
  const before = w.count();
  const share = w.scatter(middle(80));
  assert.equal(w.count(), before);
  assert.ok(share > 0.15 && share < 0.35);
  assert.ok(Math.abs(w.ledger() - 1) < 1e-9);
});
check('turning: removal takes exactly the particles inside, and the energy books still balance', () => {
  const w = taxedTurning(600, 80, 7, TAX);
  w.step(100);
  const inside = middle(80);
  let k = 0;
  for (let i = 0; i < 600; i++) if (inside(w.X[i], w.Y[i])) k++;
  const cut = w.without(inside, 3);
  assert.equal(cut.world.count(), 600 - k);
  assert.ok(!Array.from(cut.world.X).some((x, i) => inside(x, cut.world.Y[i])));
  assert.ok(Math.abs(cut.world.ledger() - 1) < 1e-9);
  cut.world.step(200);
  assert.ok(Math.abs(cut.world.ledger() - 1) < 1e-9);
});
check('spots: a wipe leaves bare ground in the wound and touches nothing outside', () => {
  const a = grayScott(32, 1);
  const b = grayScott(32, 1);
  a.step(2000);
  b.step(2000);
  b.wipe(middle(32));
  const fa = a.frame();
  const fb = b.frame();
  const inside = middle(32);
  fb.forEach((v, i) => {
    if (inside((i % 32) + 0.5, Math.floor(i / 32) + 0.5)) assert.equal(v, 0);
    else assert.equal(v, fa[i]);
  });
});
check('trail: the agents stay in the world, a fork is an exact copy, removal takes those inside and wipes the trail there', () => {
  const w = trailNetwork(64, 600, 2);
  w.step(200);
  assert.ok(w.X.every((x) => x >= 0 && x < 64) && w.Y.every((y) => y >= 0 && y < 64));
  const f = w.fork(1);
  assert.deepEqual(f.X, w.X);
  assert.deepEqual(f.trail(), w.trail());
  const inside = middle(64);
  const cut = w.without(inside, 3);
  assert.ok(!Array.from(cut.world.X).some((x, i) => inside(x, cut.world.Y[i])));
  const T = cut.world.trail();
  for (let y = 16; y < 48; y++) for (let x = 16; x < 48; x++) assert.equal(T[y * 64 + x], 0);
});
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
