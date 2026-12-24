import { sm } from './util.js';
// mind: the small movements that show a thought before the body acts, and the little unasked gestures (reveries).
// Nothing here moves the body by itself. It gives a handful of numbers each frame; the page lays them over the
// skeleton: a turn of the gaze, a lean, limbs drawn in, a twitch, a flash running through the inner swarms.
// A thought has four beats: it notices (goes still), it looks (turns to where it will go, a twitch runs down the limbs),
// it weighs (the flash crosses its inside), it gathers (leans back, draws in) and lets go. A hesitation is a thought it drops.
export const THINK = { tired: 1.7, lonely: 1.3, content: 1.15, joyful: 0.9, bored: 0.7 };
// what a limb remembers, by limb use (limbs.js): shown while a reverie lasts
export const REMEMBERS = [
  'being a seed',
  'feeling its way',
  'sensing',
  'hanging in the water as a medusa',
  'walking',
  'swimming',
  'the strand',
  'flying',
  'floating on the surface',
  'being vapour',
];
export const newMind = () => ({
  ph: 0,
  t: 0,
  dur: 1,
  drop: false,
  yawTo: 0,
  pitTo: 0,
  hold: false,
  ready: false,
  gaze: 0,
  lean: 0,
  kick: 0,
  draw: 0,
  still: 0,
  flash: -1,
  spark: 0,
  tw: new Float32Array(9),
  gl: { t: 9, dur: 0, yaw: 0, pit: 0 },
  rev: { j: -1, use: 0, t: 0, dur: 0 },
  pause: 0,
  doing: '',
  nGlance: 4,
  nTwitch: 2,
  nRev: 9,
  nHes: 16,
  nPause: 22,
  count: { thought: 0, dropped: 0, glance: 0, twitch: 0, reverie: 0, pause: 0 },
});
// begin a thought toward a direction. drop = it will let the thought go without acting.
export function think(M, yawTo, pitTo, mood, drop) {
  M.ph = 1;
  M.t = 0;
  M.dur = THINK[mood] || THINK.content;
  M.drop = !!drop;
  M.yawTo = yawTo;
  M.pitTo = pitTo;
  M.ready = false;
  M.rev.j = -1;
  M.pause = 0;
  M.gl.t = 9;
  M.count[drop ? 'dropped' : 'thought']++;
}
export function forget(M) {
  M.ph = 0;
  M.hold = false;
  M.ready = false;
  M.flash = -1;
}
// something touched it: it starts, and looks at whoever did
export function startle(M, yaw, pit) {
  M.draw = Math.max(M.draw, 0.6);
  M.spark = 1;
  M.still = 1;
  M.gl.t = 0;
  M.gl.dur = 1.4;
  M.gl.yaw = yaw;
  M.gl.pit = pit;
  for (let j = 0; j < 9; j++) M.tw[j] = Math.max(M.tw[j], 0.5 + (0.5 * ((j * 7) % 3)) / 2);
}
// one frame. c: alive, busy (changing form, playing: no idle gestures), mood, L (limbs), yaw (its heading), camYaw and camPit (toward the viewer),
// uses() (limb uses it could remember), rnd (0..1). Sets the outputs on M.
export function stepMind(M, dt, t, c) {
  const rnd = c.rnd || Math.random,
    ease = (k, v, r) => {
      M[k] += (v - M[k]) * Math.min(1, dt * r);
    },
    slow = c.mood === 'tired' ? 2 : c.mood === 'bored' ? 0.6 : 1;
  M.ready = false;
  M.doing = '';
  let gaze = 0,
    lean = 0,
    draw = 0,
    still = 0;
  M.flash = -1;
  M.spark = Math.max(0, M.spark - dt * 2.5);
  M.kick = Math.max(0, M.kick - dt * 3);
  for (let j = 0; j < 9; j++) M.tw[j] = Math.max(0, M.tw[j] - dt * 5);
  if (!c.alive) {
    M.ph = 0;
    M.hold = false;
    M.rev.j = -1;
    M.gaze = M.lean = M.draw = M.still = 0;
    return M;
  }
  if (M.ph === 1) {
    M.t += dt;
    const u = M.t / M.dur;
    M.hold = true;
    M.doing = M.drop ? 'hesitating' : u < 0.18 ? 'noticing something' : u < 0.6 ? 'thinking' : 'about to move';
    still = 1 - sm(0.25, 0.6, u) * 0.6;
    gaze = sm(0.12, 0.42, u);
    if (u < 0.12) M.spark = Math.max(M.spark, 0.5);
    for (let j = 0; j < c.L; j++) {
      const a = 0.2 + j * 0.045;
      if (u >= a && u - dt / M.dur < a) M.tw[j] = 1;
    } // a twitch runs down the limbs
    if (u > 0.3 && u < 0.82) M.flash = (u - 0.3) / 0.52; // the thought crosses its inside
    const end = M.drop ? 0.72 : 1;
    lean = -sm(0.58, 0.9, u);
    draw = 0.5 * sm(0.55, 0.9, u);
    if (M.drop && u > 0.72) {
      const q = sm(0.72, 1, u);
      lean *= 1 - q;
      draw *= 1 - q;
      gaze *= 1 - q;
      still *= 1 - q;
    }
    if (u >= 1) {
      M.ph = 0;
      M.hold = false;
      if (!M.drop) {
        M.ready = true;
        M.kick = 1;
        M.spark = 1;
      }
    }
  } else {
    M.hold = false;
    // idle: now and then a glance, a twitch, a pause, a thought it drops, a limb that remembers
    if (!c.busy) {
      const G = M.gl,
        R = M.rev;
      M.nGlance -= dt / slow;
      if (M.nGlance <= 0 && G.t >= G.dur) {
        M.nGlance = 4 + 7 * rnd();
        G.t = 0;
        G.dur = 0.9 + 0.9 * rnd();
        const you = c.mood === 'lonely' || rnd() < 0.45;
        G.yaw = you ? c.camYaw : c.yaw + (rnd() - 0.5) * 2.6;
        G.pit = you ? c.camPit : (rnd() - 0.5) * 0.8;
        G.you = you;
        M.count.glance++;
      }
      M.nTwitch -= (dt * (c.mood === 'joyful' ? 1.8 : 1)) / slow;
      if (M.nTwitch <= 0) {
        M.nTwitch = 1.8 + 3.5 * rnd();
        const j = Math.floor(rnd() * c.L);
        M.tw[j] = 1;
        if (rnd() < 0.2) for (let k = 0; k < c.L; k++) M.tw[k] = Math.max(M.tw[k], 0.4);
        M.count.twitch++;
      }
      M.nPause -= dt;
      if (M.nPause <= 0 && M.pause <= 0) {
        M.nPause = 16 + 20 * rnd();
        M.pause = 1 + 1.4 * rnd();
        M.count.pause++;
      }
      M.nHes -= dt / slow;
      if (M.nHes <= 0) {
        M.nHes = 14 + 18 * rnd();
        think(M, c.yaw + (rnd() - 0.5) * 3, (rnd() - 0.5) * 0.6, c.mood, true);
      }
      M.nRev -= dt / slow;
      if (M.nRev <= 0 && R.j < 0) {
        M.nRev = 11 + 14 * rnd();
        const us = c.uses ? c.uses() : [];
        if (us.length) {
          R.j = Math.floor(rnd() * c.L);
          R.use = us[Math.floor(rnd() * us.length)];
          R.t = 0;
          R.dur = 2.4 + 2 * rnd();
          M.count.reverie++;
        }
      }
    }
    const G = M.gl;
    if (G.t < G.dur) {
      G.t += dt;
      const q = G.t / G.dur;
      gaze = sm(0, 0.22, q) * (1 - sm(0.72, 1, q));
      M.yawTo = G.yaw;
      M.pitTo = G.pit;
      if (G.you) M.doing = 'glancing at you';
    }
    if (M.pause > 0) {
      M.pause -= dt;
      still = Math.max(still, 1);
      M.hold = true;
      M.doing = 'lost in a thought';
    }
  }
  const R = M.rev;
  if (R.j >= 0) {
    R.t += dt;
    if (R.t > R.dur || c.busy || R.j >= c.L) R.j = -1;
    else if (M.ph !== 1) M.doing = 'a reverie: a limb remembers ' + REMEMBERS[R.use];
  }
  ease('gaze', gaze, gaze > M.gaze ? 4 : 2.5);
  ease('lean', lean, 6);
  ease('draw', draw, M.draw > draw ? 3 : 8);
  ease('still', still, 5);
  return M;
}
