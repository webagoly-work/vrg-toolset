// Sand pet lab, the fourth instrument: departure from rest, and what it costs.
// A world left alone goes to its rest state. A body is something that stays away from it. This asks three things:
//   held:   how far from the default arrangement the world is (order above its shuffled shadow, bits per cell)
//   upkeep: how much supply flows in per cell per sample while it is held
//   kept:   how much of the departure is still there some time after the supply is cut
// and reads them as: none (nothing held), free (held without supply, and cutting changes nothing),
// paid for (held with supply, gone without it), mixed (anything else).
//   node departure.mjs     -> prints the table, writes departure.json
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dividing, frozen, noise, shuffled, rng } from './worlds.mjs';
import { toBytes, order, mean } from './instruments.mjs';

export const PLAN = { every: 100, heldAt: 40, window: 20, gap: 40 };
const r3 = (x) => Math.round(x * 1000) / 1000;

// world: next() gives a frame, spent() the supply used so far, starve() cuts the supply.
// restOf(frame, rand): the same matter with no arrangement. For a field that is its cells shuffled. For particles
// seen through a blurred count it must be the same number of particles thrown down at random and seen the same way:
// shuffling the blurred cells would call a plain gas ordered (found in the cost run, 2026-12-23).
export function departure(world, n, seed, warm, P = PLAN, restOf = shuffled) {
  const rand = rng(seed ^ 0x3c6ef372);
  const excess = (f) => order(toBytes(f)) - order(toBytes(restOf(f, rand)));
  const hold = () => {
    const xs = [];
    for (let s = 0; s < P.window; s++) {
      const f = world.next();
      if (s % 4 === 3) xs.push(excess(f));
    }
    return mean(xs);
  };
  for (let s = 0; s < warm; s++) world.next();
  const before = world.spent();
  const held = hold();
  const upkeep = (world.spent() - before) / (P.window * n * n);
  world.starve();
  for (let s = 0; s < P.gap; s++) world.next();
  const after = hold();
  const kept = held > 0.1 ? Math.max(0, after) / held : 0;
  const reading = held <= 0.1 ? 'none' : upkeep === 0 && kept > 0.8 ? 'free' : upkeep > 0 && kept < 0.2 ? 'paid for' : 'mixed';
  return { held: r3(held), upkeep: r3(upkeep), price: held > 0.1 ? r3(upkeep / held) : null, kept: r3(kept), reading };
}

// The X0 worlds, and the dividing world looked at twice: while it divides, and once it has filled the grid and gone flat.
export const CASES = [
  { name: 'noise', make: noise, warm: 40 },
  { name: 'frozen', make: frozen, warm: 40 },
  { name: 'dividing, early', make: dividing, warm: 40 },
  { name: 'dividing, filled and flat', make: dividing, warm: 200 },
];

export function runAll(sizes = [64, 96], seeds = [1, 2, 3, 4, 5]) {
  const rows = [];
  for (const n of sizes)
    for (const seed of seeds)
      for (const c of CASES) rows.push({ world: c.name, n, seed, ...departure(c.make(n, seed, PLAN.every, PLAN.heldAt), n, seed, c.warm) });
  return rows;
}

export function table(rows) {
  const out = ['size  world                       held   upkeep  price  kept   reading'];
  for (const key of [...new Set(rows.map((r) => r.n + '|' + r.world))]) {
    const g = rows.filter((r) => r.n + '|' + r.world === key);
    const m = (f) => String(r3(mean(g.map(f))));
    const readings = [...new Set(g.map((r) => r.reading))].join(', ');
    out.push([String(g[0].n).padEnd(5), g[0].world.padEnd(27), m((r) => r.held).padEnd(6), m((r) => r.upkeep).padEnd(7), (g[0].price === null ? '-' : m((r) => r.price)).padEnd(6), m((r) => r.kept).padEnd(6), readings + ' (' + g.length + ' runs)'].join(' '));
  }
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rows = runAll();
  console.log(table(rows));
  writeFileSync(new URL('./departure.json', import.meta.url), JSON.stringify({ format: 'vrg-sandpet-lab-run', version: 1, experiment: 'X0 departure', plan: PLAN, rows }, null, 1) + '\n');
}
