// mix.mjs: the hex-mix record, the one setting that says how the four looks are blended (CHARTER §4).
//   { format: 'hex-mix', version: 1, west, hex, tech, machine, detail, motion }   four weights from 0 to 1 that add up to 1, and two
//   scales from 0 to 1 that are not part of the sum. A mix without a scale is valid; the engine then uses its start value.
import { is, isPlain, has } from './check.mjs';
import { DEFAULT_MIX } from './look.mjs';

export const AXES = ['west', 'hex', 'tech', 'machine'], SCALES = ['detail', 'motion'];
const w = is.num(0, 1);
const shape = is.shape({ format: is.oneOf('hex-mix'), version: is.oneOf(1), west: w, hex: w, tech: w, machine: w });
const sum = m => AXES.reduce((n, a) => n + m[a], 0);

const weightsOnly = m => Object.fromEntries(Object.entries(m).filter(([k]) => !SCALES.includes(k)));

export const validMix = m => isPlain(m) && SCALES.every(k => !has(m, k) || w(m[k])) && shape(weightsOnly(m)) && Math.abs(sum(m) - 1) < 1e-6;

// Any four non-negative numbers → a valid mix, kept to 3 decimals (the largest weight takes the rounding error).
// A scale that is there comes along; one that is missing or not a number stays out.
export function makeMix(weights) {
  const raw = AXES.map(a => { const n = Number(weights[a]); return Number.isFinite(n) && n > 0 ? n : 0; });
  const total = raw.reduce((a, b) => a + b, 0);
  const t = total > 0 ? raw.map(n => Math.round(n / total * 1000)) : AXES.map(() => 250);
  t[t.indexOf(Math.max(...t))] += 1000 - t.reduce((a, b) => a + b, 0);
  const out = { format: 'hex-mix', version: 1 };
  AXES.forEach((a, i) => { out[a] = t[i] / 1000; });
  for (const k of SCALES) if (typeof weights[k] === 'number' && Number.isFinite(weights[k])) out[k] = Math.round(Math.min(1, Math.max(0, weights[k])) * 1000) / 1000;
  return out;
}

export const EVEN = makeMix({ west: 1, hex: 1, tech: 1, machine: 1 });
export const START = { ...DEFAULT_MIX };                          // the design's default, scales included (Hex/design/cores/cores.json)

// Move one axis to `value`; the other three share the rest in the proportion they had. A scale moves alone.
export function setAxis(mix, axis, value) {
  if (SCALES.includes(axis)) return makeMix({ ...mix, [axis]: value });
  const v = Math.min(1, Math.max(0, value)), rest = AXES.filter(a => a !== axis);
  const had = rest.reduce((n, a) => n + mix[a], 0);
  const next = { [axis]: v, detail: mix.detail, motion: mix.motion };
  for (const a of rest) next[a] = had > 0 ? mix[a] / had * (1 - v) : (1 - v) / rest.length;
  return makeMix(next);
}

// The hand on the sliders. While it stays with one slider, every step is worked out from the mix as it was when it took that slider, by
// pointer or by key; so going to the end and back gives the old proportions again. Another slider, or a mix changed elsewhere, starts anew.
export function createHand() {
  let axis = null, from = null, last = null;
  return (mix, a, value) => {
    if (a !== axis || mix !== last) { axis = a; from = mix; }
    last = setAxis(from, a, value);
    return last;
  };
}
