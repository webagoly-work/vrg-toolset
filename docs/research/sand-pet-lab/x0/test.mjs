// Sand pet lab, experiment X0: does each instrument tell the three reference worlds apart?
//   node test.mjs     (about a minute; exit 1 when a check fails)
import assert from 'node:assert/strict';
import { tracker, age, reuse, toBytes, order, newness } from './instruments.mjs';
import { rng, shuffled } from './worlds.mjs';
import { runAll, table, SETUP } from './run.mjs';

let failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log('ok    ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
  }
}

// ---- the instruments on hand-made frames ----
const n = 12;
const blank = () => new Float32Array(n * n);
const put = (f, x, y) => ((f[y * n + x] = 1), f);
check('a body that stays is one body', () => {
  const tr = tracker(n, 0.5);
  for (let s = 0; s < 5; s++) tr.push(put(put(blank(), 3, 3), 4, 3));
  assert.equal(tr.bodies.length, 1);
  assert.equal(age(tr.bodies[0]), 5);
});
check('a body that splits has one child, one step deeper', () => {
  const tr = tracker(n, 0.5);
  const whole = blank();
  for (let x = 2; x <= 8; x++) put(whole, x, 5);
  const split = blank();
  for (let x = 2; x <= 5; x++) put(split, x, 5);
  for (let x = 7; x <= 8; x++) put(split, x, 5);
  tr.push(whole);
  for (let s = 0; s < 4; s++) tr.push(split);
  assert.equal(tr.bodies.length, 2);
  assert.deepEqual([tr.bodies[1].parent, tr.bodies[1].gen], [0, 1]);
  assert.deepEqual(reuse(tr.bodies, 2), { copies: 1, fresh: 1, deepest: 1 });
});
check('a patch across the wrapped edge is one body', () => {
  const tr = tracker(n, 0.5);
  tr.push(put(put(blank(), 0, 4), n - 1, 4));
  assert.equal(tr.bodies.length, 1);
});
check('order: about the same for shuffled cells and their shadow; higher for a pattern', () => {
  const rand = rng(3);
  const stripes = new Float32Array(64 * 64).map((_, i) => (Math.floor(i / 64) % 8 < 4 ? 0.4 : 0.05));
  const mixed = shuffled(stripes, rand);
  assert.ok(order(toBytes(stripes)) - order(toBytes(mixed)) > 0.5);
  assert.ok(Math.abs(order(toBytes(mixed)) - order(toBytes(shuffled(stripes, rand)))) < 0.05);
});
check('newness: near 0 for a copy, near 1 for unrelated frames', () => {
  const rand = rng(4);
  const a = toBytes(new Float32Array(64 * 64).map(() => rand() * 0.5));
  const b = toBytes(new Float32Array(64 * 64).map(() => rand() * 0.5));
  assert.ok(newness(a, a) < 0.05);
  assert.ok(newness(a, b) > 0.9);
});

// ---- the three worlds, two sizes, five seeds ----
// node test.mjs 128 11,12,13   runs other sizes and seeds through the same checks
const list = (i) => (process.argv[i] ? process.argv[i].split(',').map(Number) : undefined);
const rows = runAll(list(2), list(3));
console.log('\n' + table(rows) + '\n');
const cases = [...new Set(rows.map((r) => r.n + '/' + r.seed))];
const get = (c, world) => rows.find((r) => r.n + '/' + r.seed === c && r.world === world);
const every = (name, fn) =>
  check(name, () => {
    for (const c of cases) {
      try {
        fn(get(c, 'noise'), get(c, 'frozen'), get(c, 'dividing'));
      } catch (e) {
        throw new Error('size/seed ' + c + ': ' + e.message.split('\n')[0]);
      }
    }
  });
const excess = (r) => r.order - r.orderShadow;

every('activity: no lasting body in noise; some in frozen and in dividing', (no, fr, di) => {
  assert.equal(no.lastingAtEnd, 0);
  assert.ok(fr.lastingAtEnd > 0 && di.lastingAtEnd > 0);
});
const burst = (r) => r.activity.filter((w) => w.crossed > 0).length; // windows in which a body crossed the bar
every('activity: nothing ever in noise; one burst in frozen; new bodies over several windows in dividing', (no, fr, di) => {
  assert.equal(burst(no), 0);
  assert.equal(burst(fr), 1);
  assert.ok(burst(di) >= 3 && di.flatFrom > fr.flatFrom);
});
every('activity: the dividing world goes flat before the run ends (it fills up), and this is seen', (no, fr, di) => {
  assert.ok(di.flatFrom < SETUP.windows);
});
every('age alone misleads: the frozen world has the oldest bodies', (no, fr, di) => {
  assert.equal(fr.medianAgeEnd, SETUP.samples);
  assert.ok(fr.medianAgeEnd >= di.medianAgeEnd);
});
every('compression, order above shadow: none in noise; clear in frozen and dividing', (no, fr, di) => {
  assert.ok(Math.abs(excess(no)) < 0.1);
  assert.ok(excess(fr) > 0.5 && excess(di) > 0.5);
});
every('compression, newness: frozen lowest, noise highest, dividing between', (no, fr, di) => {
  assert.ok(fr.newness < 0.05);
  assert.ok(no.newness > 0.9);
  assert.ok(di.newness > fr.newness + 0.1 && di.newness < no.newness - 0.1);
});
every('reuse: copies and depth only in dividing', (no, fr, di) => {
  assert.deepEqual([no.reuse.copies, no.reuse.deepest, fr.reuse.copies, fr.reuse.deepest], [0, 0, 0, 0]);
  assert.ok(di.reuse.copies >= 5 && di.reuse.deepest >= 2);
});

console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
