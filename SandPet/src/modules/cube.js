// cube: the home in the hand, as arithmetic. How the bed turns from sand to fluid and back, the hand's set moves (a swirl walks
// the tilt round in a circle, a shake rattles the cube sideways), the pull on the bed from how the cube is tilted, the turning a
// swirl sets up, and how much of all that the creature feels. No page.
import { HMAX } from './bed.js';
import { sm } from './util.js';
// the room the bed takes as fluid: its share as sand times the ratio, and never more than the cube
export const fluidShare = (vs, ratio) => Math.min(1, vs * ratio);
// how fluid it is asked to be (0 sand .. 1 fluid): a set change eases over its time; left to itself (auto) it rests as sand,
// turns, rests as fluid and settles, round and round. o: { L, anim: { from, to, t, d } or null, auto, autoT }; it is changed and returned.
export function turnStep(o, dt, RM) {
  if (o.anim) {
    const a = o.anim;
    a.t += dt;
    o.L = a.from + (a.to - a.from) * sm(0, 1, a.t / a.d);
    if (a.t >= a.d) o.anim = null;
  } else if (o.auto) {
    o.autoT = (o.autoT + dt / (RM ? 48 : 30)) % 1;
    o.L = sm(0.15, 0.4, o.autoT) * (1 - sm(0.7, 0.95, o.autoT));
  }
  return o;
}
// the set moves, by the time since each was asked for: ovA, ovB the tilt a swirl adds, shakeE how hard a shake is, sx its sideways rattle
export function setMoves(swirlT, shakeT, RM) {
  const se = swirlT < 4.2 ? sm(0, 0.6, swirlT) * (1 - sm(3.4, 4.2, swirlT)) : 0,
    ph = swirlT * (RM ? 3 : 5.2),
    shakeE = shakeT < 1.6 ? sm(0, 0.15, shakeT) * (1 - sm(0.9, 1.6, shakeT)) : 0;
  return { ovA: 0.2 * se * Math.cos(ph), ovB: 0.2 * se * Math.sin(ph), shakeE, sx: shakeE * Math.sin(shakeT * 38) * (RM ? 0.5 : 1) };
}
// the pull on the bed in the cube's own frame, from its tilt (view.js tiltRows): [along x, straight down, along z]
export const pullOf = (R) => [-R[3], Math.max(0.35, R[4]), -R[5]];
// swirl: how fast the downhill direction turns sets the bed turning; sand stops it soon, fluid keeps it. Returns the new turning.
export function swirlStep(swirlW, pgx, pgz, gx, gz, dt, lq) {
  const l2 = gx * gx + gz * gz,
    wd = l2 > 1e-5 && dt > 0 ? ((pgx * gz - pgz * gx) / dt / (l2 + 0.02)) * Math.min(1, Math.sqrt(l2) * 4) : 0;
  return swirlW + (Math.max(-6, Math.min(6, wd)) * 0.5 * (0.15 + 0.85 * lq) - swirlW * (4 - 3.4 * lq)) * dt;
}
// how much the creature feels the cube being moved (0..1): it wakes a sleeper and counts as company
export const energyOf = (swirlW, shakeE) => Math.min(1, Math.abs(swirlW) * 0.7 + shakeE);
// the height of the bed's top above the cube's floor, by how fluid it is
export const bedTop = (vs, vf, lq) => HMAX * (vs + (vf - vs) * lq);
// the cube's state in a word. rising: is it on its way to fluid?
export const cubeState = (lq, rising) => (lq < 0.04 ? 'Sand' : lq > 0.96 ? 'Fluid' : rising ? 'Turning to fluid' : 'Settling to sand');
