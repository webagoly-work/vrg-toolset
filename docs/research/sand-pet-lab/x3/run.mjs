// Sand pet lab, experiment X3: which kind of body answers to the density it is given?
//   node run.mjs     -> prints the table, writes results.json (several minutes)
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { turning, matrix, slope, raster } from './bodies.mjs';
import { tracker, age, label, reuse, mean } from '../x0/instruments.mjs';
import { shuffled, rng, grayScott } from '../x0/worlds.mjs';

export const SETUP = {
  L: 160, // side of the world
  n: 80, // cells a side when the particles are seen as a field
  samples: 100,
  level: 0.24, // a body is where the particles are at least three times as dense as the reference supply (0.08)
  densities: [0.06, 0.08, 0.1, 0.12], // particles per unit of area: 1,536 to 3,072 particles
  seeds: [1, 2, 3],
  every: { turning: 120, matrix: 30, slope: 30, gathered: 15, spots: 100 },
  feeds: [0.03, 0.035, 0.04, 0.045], // the field baseline's supply: the feed rate of Gray-Scott, at kill 0.065
  spotsLevel: 0.15,
  spotsN: 64,
};
const r2 = (x) => Math.round(x * 100) / 100;

// Specks are not bodies: a patch of fewer than three cells above the level is put just under it.
function clean(frame, n, level) {
  const { lab, sizes } = label(frame, n, level);
  for (let i = 0; i < frame.length; i++) if (lab[i] !== -1 && sizes[lab[i]] < 3) frame[i] = level;
  return frame;
}

// Bodies, divisions and sizes from a run's frames, with the X0 shadow bar.
export function watch(next, n, level, samples, seed, matter) {
  const real = tracker(n, level);
  const shadow = tracker(n, level);
  const rand = rng(seed ^ 0x51ed270b);
  let last = null;
  for (let s = 0; s < samples; s++) {
    last = clean(next(), n, level);
    real.push(last);
    shadow.push(clean(shuffled(last, rand), n, level));
  }
  // the X0 bar, and never under five samples (a cleaned shadow can be empty)
  const bar = Math.max(5, 2 * shadow.bodies.reduce((m, b) => Math.max(m, age(b)), 0));
  const lasting = real.bodies.filter((b) => age(b) > bar && b.last === samples - 1).length;
  const { sizes } = label(last, n, level);
  const total = last.reduce((a, b) => a + b, 0);
  const bound = last.reduce((a, b) => a + (b > level ? b : 0), 0);
  return {
    bar,
    bodies: lasting,
    divisions: reuse(real.bodies, bar).copies,
    depth: reuse(real.bodies, bar).deepest,
    size: r2(mean(sizes)), // cells per patch at the end
    bound: total > 0 ? r2(bound / total) : 0, // share of the matter that sits inside bodies
    matter,
  };
}

const MAKE = { turning, matrix, slope, gathered: (c, L, seed) => slope(c, L, seed, true) };
export function runParticles(arm, density, seed, S = SETUP, matrixSeed = seed) {
  const count = Math.round(density * S.L * S.L);
  const w = arm === 'matrix' ? matrix(count, S.L, seed, matrixSeed) : MAKE[arm](count, S.L, seed);
  const t0 = Date.now();
  const out = watch(() => (w.step(S.every[arm]), raster(w.X, w.Y, S.L, S.n)), S.n, S.level, S.samples, seed, count);
  return { arm, supply: density, seed, ...out, msPerStep: r2((Date.now() - t0) / (S.samples * S.every[arm])) };
}

export function runSpots(feed, seed, S = SETUP) {
  const gs = grayScott(S.spotsN, seed, { F: feed, k: 0.065, Du: 0.16, Dv: 0.08 });
  const t0 = Date.now();
  const out = watch(() => (gs.step(S.every.spots), gs.frame()), S.spotsN, S.spotsLevel, S.samples, seed, null);
  return { arm: 'spots', supply: feed, seed, ...out, msPerStep: r2((Date.now() - t0) / (S.samples * S.every.spots)) };
}

export const ARMS = ['turning', 'matrix', 'slope', 'gathered', 'spots'];
// only: run just these arms. each: called with every finished row, so a long run can be saved as it goes.
export function runAll(S = SETUP, only = ARMS, each = () => {}) {
  const rows = { push: (r) => (each(r), Array.prototype.push.call(rows.list, r)), list: [] };
  runInto(rows, S, only);
  return rows.list;
}
function runInto(rows, S, only) {
  for (const seed of S.seeds) {
    for (const d of S.densities)
      for (const arm of ['turning', 'matrix', 'slope', 'gathered']) {
        if (!only.includes(arm)) continue;
        if (arm === 'gathered' && seed !== S.seeds[0]) continue; // the slow arm: one seed only
        rows.push(runParticles(arm, d, seed, S));
      }
    if (only.includes('spots')) for (const f of S.feeds) rows.push(runSpots(f, seed, S));
  }
}

// Does the arm answer to its supply? Yes when, in every seed, bodies never fall as the supply rises,
// there are more at the top than at the bottom, and bodies divide at the top.
export function answers(rows, arm) {
  const g = rows.filter((r) => r.arm === arm);
  const seeds = [...new Set(g.map((r) => r.seed))];
  return seeds.every((seed) => {
    const line = g.filter((r) => r.seed === seed).sort((a, b) => a.supply - b.supply);
    const rising = line.every((r, i) => i === 0 || r.bodies >= line[i - 1].bodies);
    return rising && line[line.length - 1].bodies > line[0].bodies && line[line.length - 1].divisions > 0;
  });
}

export function table(rows) {
  const out = ['arm      supply  bodies  divisions  depth  size  bound  ms/step'];
  for (const arm of ARMS) {
    const supplies = [...new Set(rows.filter((r) => r.arm === arm).map((r) => r.supply))].sort((a, b) => a - b);
    for (const s of supplies) {
      const g = rows.filter((r) => r.arm === arm && r.supply === s);
      const m = (f) => String(r2(mean(g.map(f))));
      out.push([arm.padEnd(8), String(s).padEnd(7), m((r) => r.bodies).padEnd(7), m((r) => r.divisions).padEnd(10), m((r) => r.depth).padEnd(6), m((r) => r.size).padEnd(5), m((r) => r.bound).padEnd(6), m((r) => r.msPerStep)].join(' '));
    }
    out.push('         answers to its supply: ' + (answers(rows, arm) ? 'yes' : 'no'), '');
  }
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  //   node run.mjs turning,spots    runs only those arms and adds them to results.json, replacing their old rows
  const t0 = Date.now();
  const only = process.argv[2] ? process.argv[2].split(',') : ARMS;
  const file = new URL('./results.json', import.meta.url);
  let rows = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).rows.filter((r) => !only.includes(r.arm)) : [];
  const save = () => writeFileSync(file, JSON.stringify({ format: 'vrg-sandpet-lab-run', version: 1, experiment: 'X3', setup: SETUP, rows }, null, 1) + '\n');
  runAll(SETUP, only, (r) => (rows.push(r), save(), console.log(JSON.stringify(r))));
  console.log('\n' + table(rows));
  console.log('seconds: ' + r2((Date.now() - t0) / 1000));
}
