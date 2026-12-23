// morph: its heart, and the change of form that runs on it. The heart beats all the time (slower tired, quicker glad). A change
// of form is not timed by a clock: the body comes apart, the heart quickens, and on every beat the grains lurch toward the new
// bones and ease off between beats, each beat stronger than the last; on the last beat it snaps together. So a change takes a
// set number of heartbeats, never a set time.
export const BEATS = 4; // heartbeats from coming apart to the snap
export const HEART = { tired: 0.8, lonely: 1, content: 1.1, bored: 1.25, joyful: 1.4 }; // beats a second, at rest
export const newMorph = () => ({ on: false, ph: 0, n: 0, pulse: 0, beat: 0, snap: 0, done: 1, pull: 1, noise: 0, hit: false });
export function startMorph(M) {
  M.on = true;
  M.n = 0;
  M.ph = 0.55; // the first beat of the change comes soon, not at once: the body has a moment to come apart
  M.snap = 0;
  M.done = 0;
  return M;
}
// one frame. o.mood, o.slow (reduced motion). Returns true on the frame of a beat.
export function stepMorph(M, dt, o) {
  const rest = (HEART[o.mood] || 1.1) * (o.slow ? 0.8 : 1),
    rate = M.on ? rest * 1.9 : rest;
  M.ph += dt * rate;
  M.hit = false;
  if (M.ph >= 1) {
    M.ph -= Math.floor(M.ph);
    M.hit = true;
    if (M.on && ++M.n >= BEATS) {
      M.on = false;
      M.snap = 1;
    }
  }
  // lub, and a softer dub after it
  M.pulse = Math.exp(-M.ph * 7) + (M.ph > 0.28 ? 0.5 * Math.exp(-(M.ph - 0.28) * 9) : 0);
  M.beat = M.pulse;
  M.snap *= Math.exp(-dt * 3.5);
  M.done = M.on ? M.n / BEATS : 1;
  // how strongly the bones hold the grains (1 = wholly), and how restless the grains are
  if (M.on) {
    const p = M.n / BEATS;
    M.pull = M.n === 0 ? 0.1 : 0.1 + 0.22 * p + 0.75 * p * M.pulse;
    M.noise = 1.1 * (1 - 0.5 * M.pulse);
  } else {
    M.pull = 1;
    M.noise = 0.3;
  }
  return M.hit;
}
