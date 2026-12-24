// spider: small quick manners, laid over whatever body it has. They began as a jumping spider's: it does nothing smoothly. It looks
// in jerks (turns to face a thing in two or three quick steps and holds still between them), cocks its head to one side and then the
// other at what interests it, bobs to judge a distance, lifts and waves its front pair, starts back when something comes at it fast,
// and before a jump it crouches, wiggles, and goes. It watches a hand that moves near it.
// Every form has its own version of each (MANNERS): a fish darts and nips, a medusa drifts and reaches, a bat spreads its wings and
// swoops, a platelet only ripples. Like mind.js, nothing here moves the body: it gives numbers each frame and the page lays them
// over the skeleton.
//
// A form's manners:
//   step, hold, snap   its gaze: the most it turns in one go (radians), how long it holds between (seconds), how fast a turn is
//                      (45 = a snap, 3 = a slow swing)
//   tilt, tiltRate, flip   how far it cocks its head, how fast, and how likely it is to flip to the other side
//   bob     what it does to judge a distance: dip (down and up), dart (forward and back), pulse (swells), shiver (its limbs
//           quiver), ripple (a small swell and a quiver), flicker (a brightening and a quiver); bobN times, each bobDur long
//   wave    what it does with its limbs: pair (two, up, beating in turn), flare (two, out, fluttering fast), spread (two, up, slow,
//           together), one (one, a slow curl up), ripple (all of them, one after another); pair: which two ('front' or [j, j]);
//           lift: how high
//   go      how it comes at a hand that stays: hop, dart, swoop, drift, flit, or none; wait (seconds the hand must stay), crouch and
//           wiggle (seconds; wig: how much it wiggles), air (seconds), fwd and up (the push), then (after: 'away' = it darts off again)
//   back    how it starts back: [push back, push up, how much it shrinks]
//   says    the words for each
const mann = (o) =>
  Object.assign(
    { step: 0.5, hold: 0.2, snap: 45, tilt: 0.34, tiltRate: 14, flip: 0.4, bob: 'dip', bobN: 2, bobDur: 0.22, wave: 'pair', pair: 'front', lift: 1 },
    o,
  );
export const MANNERS = {
  spider: mann({
    go: { kind: 'hop', wait: 3.6, crouch: 0.4, wiggle: 0.55, wig: 0.1, air: 0.32, fwd: 1.3, up: 0.7 },
    back: [1.1, 0.25, 0.6],
    says: { watch: 'watching your hand', wave: 'waving at your hand', idle: 'waving its front pair', bob: 'bobbing to judge the distance', ready: 'crouching', wiggle: 'about to pounce', go: 'pouncing', land: 'landing' },
  }),
  // a fish: quick darts of the eye, a slight list, a dart forward and back to look closer; it flares its fins, then nips and is off
  fish: mann({
    step: 0.7,
    hold: 0.35,
    snap: 30,
    tilt: 0.2,
    tiltRate: 8,
    flip: 0.2,
    bob: 'dart',
    bobN: 1,
    bobDur: 0.3,
    wave: 'flare',
    pair: [1, 2],
    lift: 0.6,
    go: { kind: 'dart', wait: 2.6, crouch: 0.3, wiggle: 0.45, wig: 0.16, air: 0.22, fwd: 2, up: 0, then: 'away' },
    back: [2, 0, 0.3],
    says: { watch: 'eyeing your hand', wave: 'flaring its fins at your hand', idle: 'flaring its fins', bob: 'darting in for a closer look', ready: 'backing up', wiggle: 'wagging its tail', go: 'nipping at your hand', land: 'darting off' },
  }),
  // a medusa: nothing quick. Its bell swings slowly round, tips, pulses; one arm curls up toward the hand, and it drifts in to touch
  medusa: mann({
    step: 0.25,
    hold: 0.05,
    snap: 2.5,
    tilt: 0.16,
    tiltRate: 1.8,
    flip: 0,
    bob: 'pulse',
    bobN: 2,
    bobDur: 0.7,
    wave: 'one',
    lift: 0.9,
    go: { kind: 'drift', wait: 4.5, crouch: 0.9, wiggle: 0, wig: 0, air: 1.4, fwd: 0.45, up: 0.15 },
    back: [0.2, -0.35, 1],
    says: { watch: 'turning toward your hand', wave: 'reaching an arm to your hand', idle: 'curling an arm', bob: 'pulsing', ready: 'gathering its bell', wiggle: 'gathering its bell', go: 'drifting in to touch', land: 'touching' },
  }),
  // a bat: sharp turns of the head, a deep cock of it, a shiver of the wings; it spreads both wings, then swoops past
  bat: mann({
    step: 0.6,
    hold: 0.16,
    snap: 45,
    tilt: 0.5,
    tiltRate: 16,
    flip: 0.7,
    bob: 'shiver',
    bobN: 3,
    bobDur: 0.14,
    wave: 'spread',
    pair: [0, 1],
    lift: 0.8,
    go: { kind: 'swoop', wait: 3, crouch: 0.35, wiggle: 0.25, wig: 0.05, air: 0.5, fwd: 1.8, up: -0.9, lift0: 1.1, then: 'away' },
    back: [0.7, 1, 0.3],
    says: { watch: 'listening to your hand', wave: 'spreading its wings at your hand', idle: 'spreading its wings', bob: 'shivering its wings', ready: 'rising', wiggle: 'hanging in the air', go: 'swooping past your hand', land: 'pulling up' },
  }),
  // a platelet: it only turns slowly to face the hand, tips like a leaf on water, and ripples its rim
  platelet: mann({
    step: 0.2,
    hold: 0.1,
    snap: 1.6,
    tilt: 0.12,
    tiltRate: 1.5,
    flip: 0.5,
    bob: 'ripple',
    bobN: 2,
    bobDur: 0.5,
    wave: 'ripple',
    lift: 0.45,
    go: { kind: 'none', wait: 9 },
    back: [0.1, 0, 0.8],
    says: { watch: 'turning to face your hand', wave: 'rippling its rim at your hand', idle: 'rippling its rim', bob: 'rippling', ready: '', wiggle: '', go: '', land: '' },
  }),
  // the ideoform, and a body the user made: small flickers of attention, one limb that reaches, a little flit toward the hand
  ideoform: mann({
    step: 0.4,
    hold: 0.14,
    snap: 40,
    tilt: 0.22,
    tiltRate: 10,
    flip: 0.5,
    bob: 'flicker',
    bobN: 2,
    bobDur: 0.16,
    wave: 'one',
    lift: 0.8,
    go: { kind: 'flit', wait: 3.2, crouch: 0.25, wiggle: 0.3, wig: 0.06, air: 0.2, fwd: 0.8, up: 0.25 },
    back: [0.6, 0.1, 0.9],
    says: { watch: 'attending to your hand', wave: 'reaching a limb to your hand', idle: 'reaching a limb', bob: 'flickering', ready: 'gathering', wiggle: 'gathering', go: 'flitting to your hand', land: 'hovering by it' },
  }),
};
MANNERS.mine = MANNERS.ideoform;
export const mannersOf = (form) => MANNERS[form] || MANNERS.ideoform;
export const newSpider = () => ({
  gy: 0, // its gaze (radians off its heading)
  gp: 0,
  toY: 0,
  toP: 0,
  hold: 0,
  tilt: 0, // its head cocked to a side
  tiltTo: 0,
  tiltT: 0,
  bob: 0, // a dip
  lean: 0, // a dart forward (and back)
  pulse: 0, // a swell
  shiver: 0, // its limbs quiver
  glow: 0, // a brightening
  bobT: 9,
  bobN: 0,
  lift: new Float32Array(9), // limbs raised, by limb
  waveT: 9,
  waveDur: 0,
  ph: 0, // coming at the hand: 1 getting ready, 2 the wiggle, 3 going, 4 after
  t: 0,
  crouch: 0,
  wig: 0,
  squash: 0,
  hop: null, // on the frame it goes: [push forward, push up]
  back: null, // on the frame it starts back: [push back, push up]
  freeze: false, // it stands still for this
  watch: 0, // how much it is watching the hand
  stillT: 0, // how long the hand has been still near it
  cool: 0,
  form: '',
  doing: '',
  nTilt: 6,
  nBob: 9,
  nWave: 0,
  count: { saccade: 0, tilt: 0, bob: 0, wave: 0, pounce: 0, back: 0 },
});
const spCl = (x, a) => (x < -a ? -a : x > a ? a : x);
export function wave(J, dur) {
  J.waveT = 0;
  J.waveDur = dur || 1.5;
  J.count.wave++;
}
export function cock(J, side, dur, amp) {
  J.tiltTo = (amp == null ? 0.34 : amp) * (side < 0 ? -1 : 1);
  J.tiltT = dur || 1;
  J.count.tilt++;
}
// one frame. c: on (false: none of this, eased away), form, busy (no unasked gestures), mood, L (limbs), front ([j, j]: its front pair),
// wantY/wantP (where its mind would look, off its heading), you (it is looking at the viewer), greet (it was just touched kindly),
// hand: null or {y, p (off its heading, to the hand), d (how near: 0 on it, 1 far), v (how fast it comes nearer, per second)}, rnd
export function stepSpider(J, dt, t, c) {
  const rnd = c.rnd || Math.random,
    lively = c.mood === 'tired' ? 0.4 : c.mood === 'joyful' ? 1.4 : c.mood === 'bored' ? 1.2 : 1,
    m = mannersOf(c.form),
    go = m.go,
    says = m.says;
  J.hop = J.back = null;
  J.doing = '';
  J.freeze = false;
  J.cool = Math.max(0, J.cool - dt);
  // another body: what it was in the middle of is dropped
  if (c.form !== J.form) {
    J.form = c.form;
    J.ph = 0;
    J.bobT = 9;
    J.waveT = 9;
    J.tiltT = 0;
    J.tiltTo = 0;
  }
  if (!c.on) {
    const k = Math.min(1, dt * 6);
    J.gy -= J.gy * k;
    J.gp -= J.gp * k;
    J.toY = J.toP = 0;
    J.tilt -= J.tilt * k;
    J.bob = J.lean = J.pulse = J.shiver = J.glow = J.crouch = J.wig = 0;
    J.squash -= J.squash * k;
    J.lift.fill(0);
    J.ph = 0;
    J.watch = 0;
    J.stillT = 0;
    J.tiltT = 0;
    J.waveT = 9;
    return J;
  }
  const H = c.hand;
  // the hand: it watches one that moves near it
  if (H && H.d < 1.2) J.watch += (1 - J.watch) * Math.min(1, dt * 5);
  else J.watch -= J.watch * Math.min(1, dt * 1.2);
  const watching = J.watch > 0.5 && !!H;
  if (watching) {
    J.doing = says.watch;
    if (J.stillT === 0 && J.tiltT <= 0 && J.cool <= 0) cock(J, rnd() < 0.5 ? -1 : 1, 0.9 + rnd() * 0.6, m.tilt); // it has just noticed
    J.stillT += Math.abs(H.v) < 0.25 ? dt : -J.stillT * Math.min(1, dt * 2) + 1e-4;
    // something coming at it fast: it starts back
    if (H.v > 1.6 && H.d < 0.45 && J.cool <= 0 && J.ph === 0) {
      J.back = [m.back[0], m.back[1]];
      J.cool = 1.6;
      J.count.back++;
      J.stillT = 1e-4;
      J.squash = m.back[2];
    }
    // a hand that stays: it shows its limbs to it, and after a while it comes at it
    if (!c.busy && J.ph === 0) {
      if (J.stillT > 1.4 && J.waveT >= J.waveDur && J.nWave <= 0) {
        wave(J, m.wave === 'one' || m.wave === 'spread' ? 2.2 : 1.4);
        J.nWave = 3 + 3 * rnd();
      }
      if (go.kind !== 'none' && J.stillT > go.wait / lively && H.d < 0.9 && J.cool <= 0 && c.mood !== 'tired') {
        J.ph = 1;
        J.t = 0;
        J.count.pounce++;
      }
    }
  } else J.stillT = 0;
  J.nWave -= dt;
  // unasked: a cock of the head when it looks at you, a bob now and then, a wave when it is greeted
  if (!c.busy && J.ph === 0) {
    J.nTilt -= dt * lively;
    if (J.nTilt <= 0 && J.tiltT <= 0 && (c.you || watching || rnd() < 0.3)) {
      J.nTilt = 5 + 8 * rnd();
      cock(J, rnd() < 0.5 ? -1 : 1, (0.7 + rnd() * 0.9) * (14 / m.tiltRate > 3 ? 2.5 : 1), m.tilt);
    } else if (J.nTilt <= 0) J.nTilt = 2;
    J.nBob -= dt * lively;
    if (J.nBob <= 0) {
      J.nBob = 8 + 12 * rnd();
      J.bobT = 0;
      J.bobN = m.bobN + (m.bobN > 1 ? Math.floor(rnd() * 2) : 0);
      J.count.bob++;
    }
    if (c.greet && J.waveT >= J.waveDur) wave(J, 1.6);
  }
  // its head, cocked: held, and sometimes flipped to the other side before it lets go
  if (J.tiltT > 0) {
    const before = J.tiltT;
    J.tiltT -= dt;
    if (before > 0.45 && J.tiltT <= 0.45 && rnd() < m.flip) {
      J.tiltTo = -J.tiltTo;
      J.tiltT += 0.5;
    }
    if (J.tiltT <= 0) J.tiltTo = 0;
  }
  J.tilt += (J.tiltTo - J.tilt) * Math.min(1, dt * m.tiltRate);
  // its bob, in its own way
  {
    let b = 0;
    if (J.bobT < 9) {
      J.bobT += dt;
      const u = J.bobT / m.bobDur;
      b = u < J.bobN ? Math.sin(Math.PI * (u % 1)) : 0;
      if (u >= J.bobN) J.bobT = 9;
      else if (!J.doing) J.doing = says.bob;
    }
    const k = m.bob;
    J.bob = k === 'dip' ? b : 0;
    J.lean = k === 'dart' ? b : 0;
    J.pulse = k === 'pulse' ? b : k === 'ripple' ? 0.4 * b : 0;
    J.shiver = k === 'shiver' ? b : k === 'ripple' || k === 'flicker' ? 0.5 * b : 0;
    J.glow = k === 'flicker' ? b : 0;
  }
  // what it does with its limbs
  {
    const L = c.L,
      f = Array.isArray(m.pair) ? m.pair : c.front || [0, 1],
      up = J.waveT < J.waveDur,
      ready = J.ph === 1 || J.ph === 2 ? 0.35 : 0;
    if (up) {
      J.waveT += dt;
      if (!J.doing || watching) J.doing = watching ? says.wave : says.idle;
    }
    const u = J.waveT / (J.waveDur || 1),
      env = up ? Math.min(1, u * 6) * Math.min(1, (1 - u) * 5) : 0,
      slowEnv = up ? Math.sin(Math.PI * Math.min(1, u)) : 0;
    for (let j = 0; j < 9; j++) {
      const k = j === f[0] ? 0 : j === f[1] ? 1 : -1;
      let to = 0;
      if (j < L)
        switch (m.wave) {
          case 'pair': // up, the two beating in turn
            if (k >= 0) to = env * (0.75 + 0.25 * Math.sin(t * 17 + k * Math.PI)) + ready;
            break;
          case 'flare': // out, both together, fluttering fast and small
            if (k >= 0) to = env * (0.8 + 0.2 * Math.sin(t * 34)) + ready;
            break;
          case 'spread': // up slowly, both together, and held
            if (k >= 0) to = slowEnv + (J.ph === 1 || J.ph === 2 ? go.lift0 || 0.35 : 0);
            break;
          case 'one': // one limb, a slow curl up
            if (k === 0) to = slowEnv + ready;
            break;
          case 'ripple': // all of them, one after another
            to = env * Math.max(0, Math.sin(t * 5 - j * 1.1));
            break;
        }
      J.lift[j] += (to * m.lift - J.lift[j]) * Math.min(1, dt * (m.wave === 'pair' || m.wave === 'flare' ? 12 : 4));
    }
  }
  // coming at the hand, in its own way
  if (J.ph > 0) {
    J.t += dt;
    if (J.ph === 1) {
      J.freeze = true;
      J.doing = says.ready;
      J.crouch += (1 - J.crouch) * Math.min(1, dt * (3.6 / go.crouch));
      if (J.t > go.crouch) ((J.ph = 2), (J.t = 0));
    } else if (J.ph === 2) {
      J.freeze = true;
      J.doing = says.wiggle;
      J.wig = Math.sin(J.t * 40) * go.wig * Math.min(1, J.t * 6);
      if (J.t > go.wiggle / lively) {
        J.ph = 3;
        J.t = 0;
        J.hop = [go.fwd, go.up];
        J.wig = 0;
      }
    } else if (J.ph === 3) {
      J.doing = says.go;
      J.crouch -= J.crouch * Math.min(1, dt * 20);
      if (J.t > go.air) {
        J.ph = 4;
        J.t = 0;
        J.squash = go.kind === 'hop' ? 1 : 0.3;
        if (go.then === 'away') J.back = [go.fwd * 0.8, go.kind === 'swoop' ? 1.2 : 0.1]; // it is off again
      }
    } else {
      J.doing = says.land;
      if (J.t > (go.kind === 'drift' ? 1.2 : 0.35)) {
        J.ph = 0;
        J.cool = 3;
        J.stillT = 1e-4;
      }
    }
  } else {
    J.crouch -= J.crouch * Math.min(1, dt * 8);
    J.wig = 0;
  }
  J.squash -= J.squash * Math.min(1, dt * 7);
  // its gaze: it holds, then turns part of the way to what it wants to see, then holds again (a snap for some, a slow swing for others)
  {
    const wy = spCl(watching ? H.y : c.wantY || 0, 1.15),
      wp = spCl(watching ? H.p : c.wantP || 0, 0.6);
    J.hold -= dt;
    if (J.hold <= 0 && (Math.abs(wy - J.toY) > 0.07 || Math.abs(wp - J.toP) > 0.07)) {
      J.toY += spCl(wy - J.toY, m.step);
      J.toP += spCl(wp - J.toP, m.step * 0.6);
      J.hold = (m.hold * (0.55 + rnd())) / lively;
      J.count.saccade++;
    }
    const k = Math.min(1, dt * m.snap);
    J.gy += (J.toY - J.gy) * k;
    J.gp += (J.toP - J.gp) * k;
  }
  return J;
}
