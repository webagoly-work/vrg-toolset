// Sand pet lab, experiment X0: run the three reference worlds through the instruments.
//   node run.mjs            -> prints the table, writes results.json
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dividing, frozen, noise, shuffled, rng } from './worlds.mjs';
import { tracker, age, activity, toBytes, order, newness, reuse, mean, median } from './instruments.mjs';

export const SETUP = { every: 100, samples: 240, heldAt: 40, level: 0.15, windows: 12, compressEvery: 4 };

export function measure(world, n, seed, S = SETUP) {
  const real = tracker(n, S.level);
  const shadow = tracker(n, S.level);
  const rand = rng(seed ^ 0x51ed270b);
  const ord = [];
  const ordShadow = [];
  const fresh = [];
  let before = null;
  for (let s = 0; s < S.samples; s++) {
    const frame = world.next();
    const mixed = shuffled(frame, rand); // the shadow: the same values, their arrangement destroyed
    real.push(frame);
    shadow.push(mixed);
    if (s % S.compressEvery === S.compressEvery - 1) {
      const bytes = toBytes(frame);
      ord.push(order(bytes));
      ordShadow.push(order(toBytes(mixed)));
      if (before) fresh.push(newness(before, bytes));
    }
    if (s % S.compressEvery === S.compressEvery - 2) before = toBytes(frame);
  }
  // The bar: twice the longest life in the shadow run. The longest shadow life alone is a coin toss: a world that is
  // itself noise beats it about half the time (seen here: size 96, seed 1). Lives in the shadow fall off geometrically,
  // so doubling the bar leaves about one false body in as many bodies as the shadow run had.
  const shadowMax = shadow.bodies.reduce((m, b) => Math.max(m, age(b)), 0);
  const bar = 2 * shadowMax;
  const act = activity(real.bodies, S.samples, bar, S.windows);
  const half = S.samples / 2;
  const late = act.slice(S.windows / 2);
  // the window from which no new body ever crosses the bar again (0 = none ever did)
  let flatFrom = S.windows;
  while (flatFrom > 0 && act[flatFrom - 1].crossed === 0) flatFrom--;
  return {
    world: world.name,
    n,
    seed,
    bar,
    shadowMax,
    shadowBodies: shadow.bodies.length,
    activity: act,
    flatFrom,
    lastingAtEnd: real.bodies.filter((b) => age(b) > bar && b.last === S.samples - 1).length,
    crossedEarly: act.slice(0, S.windows / 2).reduce((a, w) => a + w.crossed, 0),
    crossedLate: late.reduce((a, w) => a + w.crossed, 0),
    meanAgeEnd: act[S.windows - 1].meanAge,
    medianAgeEnd: act[S.windows - 1].medianAge,
    order: mean(ord),
    orderShadow: mean(ordShadow),
    newness: median(fresh),
    newnessLate: median(fresh.slice(fresh.length / 2)),
    reuse: reuse(real.bodies, bar),
    reuseLate: reuse(real.bodies, bar, half),
  };
}

export function runAll(sizes = [64, 96], seeds = [1, 2, 3, 4, 5], S = SETUP) {
  const rows = [];
  for (const n of sizes)
    for (const seed of seeds)
      for (const make of [noise, frozen, dividing]) rows.push(measure(make(n, seed, S.every, S.heldAt), n, seed, S));
  return rows;
}

const r2 = (x) => Math.round(x * 100) / 100;
export function table(rows) {
  const lines = ['size  world     bar  lasting  flat from  crossed early/late  median age  order (shadow)  newness all/late  copies  fresh  depth'];
  const keys = [...new Set(rows.map((r) => r.n + ' ' + r.world))];
  for (const key of keys) {
    const g = rows.filter((r) => r.n + ' ' + r.world === key);
    const m = (f) => r2(mean(g.map(f)));
    lines.push(
      [
        String(g[0].n).padEnd(5),
        g[0].world.padEnd(9),
        String(m((r) => r.bar)).padEnd(4),
        String(m((r) => r.lastingAtEnd)).padEnd(8),
        String(m((r) => r.flatFrom)).padEnd(10),
        (m((r) => r.crossedEarly) + ' / ' + m((r) => r.crossedLate)).padEnd(19),
        String(m((r) => r.medianAgeEnd)).padEnd(11),
        (m((r) => r.order) + ' (' + m((r) => r.orderShadow) + ')').padEnd(15),
        (m((r) => r.newness) + ' / ' + m((r) => r.newnessLate)).padEnd(17),
        String(m((r) => r.reuse.copies)).padEnd(7),
        String(m((r) => r.reuse.fresh)).padEnd(6),
        m((r) => r.reuse.deepest),
      ].join(' '),
    );
  }
  return lines.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t0 = Date.now();
  const rows = runAll();
  console.log(table(rows));
  console.log('\nseconds: ' + r2((Date.now() - t0) / 1000));
  writeFileSync(
    new URL('./results.json', import.meta.url),
    JSON.stringify({ format: 'vrg-sandpet-lab-run', version: 1, experiment: 'X0', setup: SETUP, rows }, null, 1) + '\n',
  );
}
