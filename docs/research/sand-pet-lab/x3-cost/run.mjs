// Sand pet lab: the two kept bodies with a cost of existing. Do they still form and divide, is the total kept,
// and does the fourth instrument now read them as paid for?
//   node run.mjs     -> prints each run as it ends and the table, writes results.json (about twelve minutes)
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { taxedTurning, closedSpots } from './cost.mjs';
import { raster } from '../x3/bodies.mjs';
import { watch } from '../x3/run.mjs';
import { departure } from '../x0/departure.mjs';
import { dividing } from '../x0/worlds.mjs';
import { mean } from '../x0/instruments.mjs';

export const SETUP = { L: 160, n: 80, count: 2560, samples: 100, level: 0.24, every: 120, seeds: [1, 2, 3], spotsN: 64, spotsLevel: 0.15, spotsEvery: 100 };
const TAX = (perParticle) => ({ perParticle, base: 0.001, crowd: 0.0001, draw: 0.01, wake: 0.2 });
export const CASES = [
  { name: 'turning, no cost', kind: 'turning', tax: null },
  { name: 'turning, energy 0.3 each', kind: 'turning', tax: TAX(0.3) },
  { name: 'turning, energy 0.6 each', kind: 'turning', tax: TAX(0.6) },
  { name: 'turning, energy 1.2 each', kind: 'turning', tax: TAX(1.2) },
  { name: 'spots, tap and drain (as in X0)', kind: 'open' },
  { name: 'spots, closed loop, matter 1.1', kind: 'closed', matter: 1.1 },
  { name: 'spots, closed loop, matter 1.2', kind: 'closed', matter: 1.2 },
  { name: 'spots, closed loop, matter 1.3', kind: 'closed', matter: 1.3 },
];
const r3 = (x) => Math.round(x * 1000) / 1000;

export function runCase(c, seed, S = SETUP) {
  let world;
  let n = S.n;
  let level = S.level;
  let ledger = () => 1;
  let limp = () => 0;
  let restOf; // undefined: the field default (cells shuffled)
  if (c.kind === 'turning') {
    // rest for particles: the same number thrown down at random, seen through the same blurred count
    restOf = (frame, rand) => {
      const X = Float64Array.from({ length: S.count }, () => rand() * S.L);
      const Y = Float64Array.from({ length: S.count }, () => rand() * S.L);
      return raster(X, Y, S.L, S.n);
    };
    const w = taxedTurning(S.count, S.L, seed, c.tax);
    world = { next: () => (w.step(S.every), raster(w.X, w.Y, S.L, S.n)), spent: w.spent, starve: w.starve };
    ledger = w.ledger;
    limp = w.limpShare;
  } else {
    n = S.spotsN;
    level = S.spotsLevel;
    if (c.kind === 'open') world = dividing(n, seed, S.spotsEvery);
    else {
      const w = closedSpots(n, seed, { matter: c.matter, decay: 0.1, back: 0.035 });
      world = { next: () => (w.step(S.spotsEvery), w.frame()), spent: w.spent, starve: w.starve };
      ledger = w.ledger;
    }
  }
  const seen = watch(world.next, n, level, S.samples, seed, null);
  const kept = ledger(); // before the cut: must be 1
  const limpShare = limp();
  const d = departure(world, n, seed, 0, undefined, { level, restOf });
  return { case: c.name, seed, bodies: seen.bodies, divisions: seen.divisions, depth: seen.depth, size: seen.size, bound: seen.bound, limp: r3(limpShare), ledger: kept, ...d };
}

export function table(rows) {
  const out = ['case                              bodies  divisions  size   bound  limp  held   order  upkeep  kept   reading'];
  for (const name of [...new Set(rows.map((r) => r.case))]) {
    const g = rows.filter((r) => r.case === name);
    const m = (f) => String(r3(mean(g.map(f))));
    out.push([name.padEnd(33), m((r) => r.bodies).padEnd(7), m((r) => r.divisions).padEnd(10), m((r) => r.size).padEnd(6), m((r) => r.bound).padEnd(6), m((r) => r.limp).padEnd(5), m((r) => r.held).padEnd(6), m((r) => r.order).padEnd(6), m((r) => r.upkeep).padEnd(7), m((r) => r.kept).padEnd(6), [...new Set(g.map((r) => r.reading))].join(', ')].join(' '));
  }
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  //   node run.mjs turning    runs only the cases of that kind and replaces their rows in results.json
  const only = process.argv[2];
  const file = new URL('./results.json', import.meta.url);
  const names = CASES.filter((c) => !only || c.kind === only).map((c) => c.name);
  const rows = only && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).rows.filter((r) => !names.includes(r.case)) : [];
  for (const c of CASES.filter((c) => names.includes(c.name)))
    for (const seed of SETUP.seeds) {
      rows.push(runCase(c, seed));
      console.log(JSON.stringify(rows[rows.length - 1]));
      writeFileSync(file, JSON.stringify({ format: 'vrg-sandpet-lab-run', version: 2, experiment: 'X3 cost', setup: SETUP, rows }, null, 1) + '\n');
    }
  console.log('\n' + table(rows));
}
