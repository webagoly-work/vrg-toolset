// Sand pet lab, the fourth instrument: departure from rest, and what it costs.
// A world left alone goes to its rest state. A body is something that stays away from it. This asks three things:
//   held:   how much of the world's matter is gathered into bodies, beyond what the same matter at rest shows
//   upkeep: how much supply flows per cell per sample while that is held
//   kept:   how much of it is still there some time after the supply is cut
// and reads them as: none (nothing held), free (held without supply, and cutting changes nothing),
// paid for (held with supply, gone without it), mixed (anything else).
//
// "held" was first the order of the whole picture above its shuffled cells (bits per cell). That missed bodies
// covering little of the world, and called a blurred gas ordered (cost run, 2026-12-23). It is now the share of matter
// in bodies above the rest state's share; the order number is still reported beside it, as `order`.
//   node departure.mjs     -> prints the table, writes departure.json
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dividing, frozen, noise, shuffled, rng } from './worlds.mjs';
import { toBytes, order, mean, label } from './instruments.mjs';

export const PLAN = { every: 100, heldAt: 40, window: 20, gap: 40 };
// Under this, "held" is not told from rest. From calibrate.mjs, on averages over a window of 20 frames: plain gas and
// bare haze stayed within 0.003 of zero; bodies holding a twentieth of the matter read 0.042 to 0.062. So the
// instrument sees bodies from about 5% of the matter up. A single frame is not enough: one frame of gas reached 0.03.
export const FLOOR = 0.02;
const r3 = (x) => Math.round(x * 1000) / 1000;

// The share of the matter that sits in bodies: patches above `level`, at least `minCells` cells.
export function bound(frame, n, level, minCells = 3) {
  const { lab, sizes } = label(frame, n, level);
  let total = 0;
  let inside = 0;
  for (let i = 0; i < frame.length; i++) {
    total += frame[i];
    if (lab[i] !== -1 && sizes[lab[i]] >= minCells) inside += frame[i];
  }
  return total > 0 ? inside / total : 0;
}

// One frame's departure: its bound share less that of the same matter at rest.
// restOf(frame, rand): the same matter with no arrangement. For a field that is its cells shuffled (the default).
// For particles seen through a blurred count it must be the same number thrown down at random and seen the same way.
export function heldOf(frame, n, level, rand, restOf = shuffled) {
  return bound(frame, n, level) - bound(restOf(frame, rand), n, level);
}

// world: next() gives a frame, spent() the supply used so far, starve() cuts the supply.
// o: { level (required), restOf }
export function departure(world, n, seed, warm, P = PLAN, o = {}) {
  if (!(o.level > 0)) throw new Error('departure needs the level above which matter counts as a body');
  const restOf = o.restOf || shuffled;
  const rand = rng(seed ^ 0x3c6ef372);
  const hold = () => {
    const held = [];
    const ord = [];
    for (let s = 0; s < P.window; s++) {
      const f = world.next();
      held.push(heldOf(f, n, o.level, rand, restOf));
      if (s % 4 === 3) ord.push(order(toBytes(f)) - order(toBytes(restOf(f, rand))));
    }
    return { held: mean(held), order: mean(ord) };
  };
  for (let s = 0; s < warm; s++) world.next();
  const before = world.spent();
  const a = hold();
  const upkeep = (world.spent() - before) / (P.window * n * n);
  world.starve();
  for (let s = 0; s < P.gap; s++) world.next();
  const b = hold();
  const some = a.held > FLOOR;
  const kept = some ? Math.max(0, b.held) / a.held : 0;
  const reading = !some ? 'none' : upkeep === 0 && kept > 0.8 ? 'free' : upkeep > 0 && kept < 0.2 ? 'paid for' : 'mixed';
  return { held: r3(a.held), order: r3(a.order), upkeep: r3(upkeep), price: some ? r3(upkeep / a.held) : null, kept: r3(kept), reading };
}

// The X0 worlds, and the dividing world looked at twice: while it divides, and once it has filled the grid and gone flat.
export const LEVEL = 0.15;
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
      for (const c of CASES) rows.push({ world: c.name, n, seed, ...departure(c.make(n, seed, PLAN.every, PLAN.heldAt), n, seed, c.warm, PLAN, { level: LEVEL }) });
  return rows;
}

export function table(rows) {
  const out = ['size  world                       held   order  upkeep  price  kept   reading'];
  for (const key of [...new Set(rows.map((r) => r.n + '|' + r.world))]) {
    const g = rows.filter((r) => r.n + '|' + r.world === key);
    const m = (f) => String(r3(mean(g.map(f))));
    const readings = [...new Set(g.map((r) => r.reading))].join(', ');
    out.push([String(g[0].n).padEnd(5), g[0].world.padEnd(27), m((r) => r.held).padEnd(6), m((r) => r.order).padEnd(6), m((r) => r.upkeep).padEnd(7), (g.some((r) => r.price === null) ? '-' : m((r) => r.price)).padEnd(6), m((r) => r.kept).padEnd(6), readings + ' (' + g.length + ' runs)'].join(' '));
  }
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rows = runAll();
  console.log(table(rows));
  writeFileSync(new URL('./departure.json', import.meta.url), JSON.stringify({ format: 'vrg-sandpet-lab-run', version: 2, experiment: 'X0 departure', plan: PLAN, floor: FLOOR, rows }, null, 1) + '\n');
}
