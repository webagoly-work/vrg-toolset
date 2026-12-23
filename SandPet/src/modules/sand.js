// sand: what the real-grain bed (grains.js) is told each step, worked out from the settings and what it is made of. How many
// grains there are, how fluid the bed is just now, the engine's numbers for that, and the grains as the page draws them. No page.
import { sm } from './util.js';
// how many grains: by the owner's choice of fine, medium or coarse drawing, and the matter's grain size (finer matter, more grains)
export function grainsFor(setting, grain) {
  const base = setting > 40000 ? 5000 : setting > 20000 ? 3000 : 1500;
  return Math.max(300, Math.min(Math.round(base * 1.8), Math.round(base / Math.pow(0.4 + 1.2 * grain, 3))));
}
// stirring fades: by the matter's own rate, and a little by itself
export const calm = (agit, decay, dt) => Math.max(0, agit * Math.pow(decay, dt * 180) - dt * 0.05);
// how fluid the bed is (0..1): what it is asked to be, and loosened for a while by a stir or a shake
export const howFluid = (L, agit, shakeE, loosen) => Math.min(1, sm(0, 1, L) + (agit + shakeE * 0.9) * loosen * 0.6);
// the engine's numbers for one step. MQ: matter.js derive(); l: howFluid; pull: [x, down, z] (cube.js pullOf); vol: the share of
// the cube the bed should take now; grVol: the share its grains take at their own size; swirlW; trueFluid; push: the creature, or null
export function sandParams(MQ, l, pull, o) {
  return {
    g: [6 * MQ.g * pull[0], -6 * MQ.g * pull[1], 6 * MQ.g * pull[2]],
    mu: MQ.mu * (1 - l) + MQ.yield * 0.15 * (1 - l),
    coh: Math.min(0.5, MQ.yield * 0.3) * (1 - l),
    visc: Math.max(MQ.drag * (0.35 + 0.65 * l), 0.3 * l), // a fluid's grains always share some of their speed: without it they never rest
    fluid: o.trueFluid ? l : 0,
    keep: Math.pow(MQ.carry, 60) * (1 - 0.5 * MQ.drag),
    rs: Math.cbrt(o.vol / o.grVol), // every grain swells or shrinks so that together they take the room asked for
    swirl: o.swirlW * (0.2 + 0.8 * l),
    push: o.push || null,
  };
}
// the grains as the page draws them: five numbers each (place, size, speed)
export function packGrains(GS, out) {
  for (let i = 0; i < GS.n; i++) {
    const o = i * 3,
      d = i * 5;
    out[d] = GS.p[o];
    out[d + 1] = GS.p[o + 1];
    out[d + 2] = GS.p[o + 2];
    out[d + 3] = GS.r[i];
    out[d + 4] = Math.hypot(GS.v[o], GS.v[o + 1], GS.v[o + 2]);
  }
  return out;
}
