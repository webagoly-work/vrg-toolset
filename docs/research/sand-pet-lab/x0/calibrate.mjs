// Calibration of the fourth instrument's "held" number on made-up frames where the truth is known.
//   node calibrate.mjs     -> prints the calibration table
// Two renderings, as the lab uses them: particles seen as a blurred count, and a smooth field.
import { fileURLToPath } from 'node:url';
import { rng, shuffled } from './worlds.mjs';
import { heldOf } from './departure.mjs';
import { toBytes, order, mean } from './instruments.mjs';
import { raster } from '../x3/bodies.mjs';

export const P = { L: 160, n: 80, level: 0.24 }; // the particle world of X3
export const F = { n: 64, level: 0.15 }; // the field world of X0

// `count` particles, a share `inBodies` of them packed in discs of 48 (radius 5, as the turning law's cells), the rest a gas.
export function particleFrame(count, inBodies, rand) {
  const X = new Float64Array(count);
  const Y = new Float64Array(count);
  const packed = Math.round((count * inBodies) / 48) * 48;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < count; i++) {
    if (i < packed) {
      if (i % 48 === 0) ((cx = rand() * P.L), (cy = rand() * P.L));
      const r = 5 * Math.sqrt(rand());
      const a = rand() * 2 * Math.PI;
      X[i] = (((cx + r * Math.cos(a)) % P.L) + P.L) % P.L;
      Y[i] = (((cy + r * Math.sin(a)) % P.L) + P.L) % P.L;
    } else ((X[i] = rand() * P.L), (Y[i] = rand() * P.L));
  }
  return { frame: raster(X, Y, P.L, P.n), packed: packed / count };
}
export const gasRest = (count) => (frame, rand) => particleFrame(count, 0, rand).frame;

// A field: a thin uneven haze plus `bumps` round bumps (peak 0.35, width 2.5 cells). packed = the bumps' share of the matter.
export function fieldFrame(bumps, rand, haze = 0.02) {
  const n = F.n;
  const f = new Float32Array(n * n).map(() => haze * (0.5 + rand()));
  const hazeTotal = f.reduce((a, b) => a + b, 0);
  for (let b = 0; b < bumps; b++) {
    const cx = rand() * n;
    const cy = rand() * n;
    for (let dy = -8; dy <= 8; dy++)
      for (let dx = -8; dx <= 8; dx++) {
        const x = Math.floor(cx) + dx;
        const y = Math.floor(cy) + dy;
        const d2 = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2;
        f[((y + n) % n) * n + ((x + n) % n)] += 0.35 * Math.exp(-d2 / (2 * 2.5 * 2.5));
      }
  }
  const total = f.reduce((a, b) => a + b, 0);
  return { frame: f, packed: (total - hazeTotal) / total };
}

const r3 = (x) => Math.round(x * 1000) / 1000;
// For each made-up world: `windows` windows of `frames` frames, as the instrument averages them.
// held = mean of the window means; low and high = the lowest and highest window mean; one = the widest single frame.
export function calibrate(windows = 10, frames = 20) {
  const rows = [];
  const oldOrder = (frame, rand, restOf) => order(toBytes(frame)) - order(toBytes(restOf(frame, rand)));
  function row(kind, size, make, level, n, restOf, rand) {
    const means = [];
    const singles = [];
    const ord = [];
    let packed = 0;
    for (let w = 0; w < windows; w++) {
      const held = [];
      for (let s = 0; s < frames; s++) {
        const m = make(rand);
        packed = m.packed;
        held.push(heldOf(m.frame, n, level, rand, restOf));
        if (w === 0 && s < 5) ord.push(oldOrder(m.frame, rand, restOf));
      }
      means.push(mean(held));
      singles.push(...held);
    }
    rows.push({ kind, size, planted: r3(packed), held: r3(mean(means)), low: r3(Math.min(...means)), high: r3(Math.max(...means)), oneLow: r3(Math.min(...singles)), oneHigh: r3(Math.max(...singles)), order: r3(mean(ord)) });
  }
  for (const count of [1536, 2560, 3072])
    for (const share of [0, 0.05, 0.1, 0.2, 0.4, 0.7])
      row('particles', count, (rand) => particleFrame(count, share, rand), P.level, P.n, gasRest(count), rng(1000 + count + Math.round(share * 100)));
  for (const bumps of [0, 1, 2, 4, 8, 16]) row('field', F.n, (rand) => fieldFrame(bumps, rand), F.level, F.n, shuffled, rng(2000 + bumps));
  return rows;
}

export function table(rows) {
  const out = ['kind       size  planted  held   window means        single frames       old order number'];
  for (const r of rows) out.push([r.kind.padEnd(10), String(r.size).padEnd(5), String(r.planted).padEnd(8), String(r.held).padEnd(6), (r.low + ' to ' + r.high).padEnd(19), (r.oneLow + ' to ' + r.oneHigh).padEnd(19), r.order].join(' '));
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(table(calibrate()));
