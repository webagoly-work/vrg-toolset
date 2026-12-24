// Sand pet lab, experiment X2: does conserving matter make lasting, bounded bodies more common?
//   node run.mjs     -> prints the table, writes results.json (about three minutes)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { field, particles } from './rules.mjs';
import { tracker } from '../x0/instruments.mjs';

export const SETUP = { n: 64, samples: 100, level: 0.1, maxCover: 0.25, fieldEvery: 8, particleEvery: 30, seeds: 50 };
const r2 = (x) => Math.round(x * 100) / 100;

// A run has a lasting, bounded body when, through the whole last third of the run,
// one and the same body is there, and the cells above the level never pass a quarter of the grid.
export function judge(next, extra = () => true, S = SETUP) {
  const tr = tracker(S.n, S.level);
  const cover = [];
  let before = null;
  let last = null;
  const third = Math.floor((S.samples * 2) / 3);
  for (let s = 0; s < S.samples; s++) {
    const f = next();
    tr.push(f);
    cover.push(f.reduce((k, v) => k + (v > S.level ? 1 : 0), 0) / f.length);
    if (s === S.samples - 5) before = f;
    last = f;
  }
  const late = cover.slice(third);
  const lasting = tr.bodies.some((b) => b.born <= third && b.last === S.samples - 1);
  const bounded = Math.max(...late) <= S.maxCover && Math.min(...late) > 0;
  const mass = last.reduce((p, q) => p + q, 0);
  const moved = mass > 0 ? last.reduce((p, q, i) => p + Math.abs(q - before[i]), 0) / mass : 0;
  const body = lasting && bounded && extra();
  const end = cover[S.samples - 1];
  return {
    body,
    changing: body && moved > 0.05, // the body is still moving or reshaping at the end
    outcome: body ? 'body' : end === 0 ? 'empty' : Math.max(...late) > S.maxCover ? 'filled' : 'unsteady',
    cover: r2(end),
    bodiesAtEnd: tr.bodies.filter((b) => b.last === S.samples - 1).length,
    moved: r2(moved),
  };
}

export function runOne(arm, seed, S = SETUP) {
  if (arm === 'particles') {
    const w = particles(seed);
    const j = judge(() => (w.step(S.particleEvery), w.frame(S.n)), () => w.inside(S.n) >= 0.9, S);
    return { arm, seed, ...j, inside: w.inside(S.n) };
  }
  const w = field(arm, S.n, seed);
  const m0 = w.mass();
  const j = judge(() => (w.step(S.fieldEvery), w.frame()), undefined, S);
  return { arm, seed, ...j, mu: r2(w.mu), sigma: r2(w.sigma), massKept: r2(w.mass() / m0) };
}

export const ARMS = ['lenia', 'flow', 'particles'];
export function runAll(seeds = SETUP.seeds, first = 1) {
  const rows = [];
  for (let seed = first; seed < first + seeds; seed++) for (const arm of ARMS) rows.push(runOne(arm, seed));
  return rows;
}

export function table(rows) {
  const out = ['arm         body      still changing  empty  filled  unsteady'];
  for (const arm of ARMS) {
    const g = rows.filter((r) => r.arm === arm);
    const c = (f) => g.filter(f).length;
    out.push([arm.padEnd(11), (c((r) => r.body) + ' of ' + g.length).padEnd(9), String(c((r) => r.changing)).padEnd(15), String(c((r) => r.outcome === 'empty')).padEnd(6), String(c((r) => r.outcome === 'filled')).padEnd(7), c((r) => r.outcome === 'unsteady')].join(' '));
  }
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t0 = Date.now();
  const rows = runAll();
  console.log(table(rows));
  console.log('\nseconds: ' + r2((Date.now() - t0) / 1000));
  writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify({ format: 'vrg-sandpet-lab-run', version: 1, experiment: 'X2', setup: SETUP, rows }, null, 1) + '\n');
}
