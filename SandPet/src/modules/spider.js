// spider: the manners of a jumping spider, laid over whatever body it has. A jumping spider does nothing smoothly: it looks in
// jerks (it turns to face a thing in two or three quick steps and holds still between them), cocks its head to one side and then
// the other at what interests it, bobs to judge a distance, lifts and waves its front pair, starts back when something comes at
// it fast, and before a jump it crouches, wiggles, and goes. It watches a hand that moves near it.
// Like mind.js, nothing here moves the body: it gives numbers each frame and the page lays them over the skeleton.
export const newSpider = () => ({
  gy: 0, // its gaze, in jerks (radians off its heading)
  gp: 0,
  toY: 0,
  toP: 0,
  hold: 0,
  tilt: 0, // its head cocked to a side
  tiltTo: 0,
  tiltT: 0,
  bob: 0, // dips, to judge a distance
  bobT: 9,
  bobN: 0,
  lift: new Float32Array(9), // limbs raised, by limb
  waveT: 9,
  waveDur: 0,
  ph: 0, // a pounce: 1 crouch, 2 wiggle, 3 in the air, 4 landing
  t: 0,
  crouch: 0,
  wig: 0,
  squash: 0,
  hop: false, // true on the frame it jumps
  back: false, // true on the frame it starts back
  freeze: false, // it stands still for this
  watch: 0, // how much it is watching the hand
  stillT: 0, // how long the hand has been still near it
  cool: 0,
  doing: '',
  nTilt: 6,
  nBob: 9,
  nWave: 0,
  count: { saccade: 0, tilt: 0, bob: 0, wave: 0, pounce: 0, back: 0 },
});
const cl = (x, a) => (x < -a ? -a : x > a ? a : x);
export function wave(J, dur) {
  J.waveT = 0;
  J.waveDur = dur || 1.5;
  J.count.wave++;
}
export function cock(J, side, dur) {
  J.tiltTo = 0.34 * (side < 0 ? -1 : 1);
  J.tiltT = dur || 1;
  J.count.tilt++;
}
// one frame. c: on (false: none of this, eased away), busy (no unasked gestures), mood, L (limbs), front ([j, j]: its front pair),
// wantY/wantP (where its mind would look, off its heading), you (it is looking at the viewer), greet (it was just touched kindly),
// hand: null or {y, p (off its heading, to the hand), d (how near: 0 on it, 1 far), v (how fast it comes nearer, per second)}, rnd
export function stepSpider(J, dt, t, c) {
  const rnd = c.rnd || Math.random,
    lively = c.mood === 'tired' ? 0.4 : c.mood === 'joyful' ? 1.4 : c.mood === 'bored' ? 1.2 : 1;
  J.hop = J.back = false;
  J.doing = '';
  J.freeze = false;
  J.cool = Math.max(0, J.cool - dt);
  if (!c.on) {
    const k = Math.min(1, dt * 6);
    J.gy -= J.gy * k;
    J.gp -= J.gp * k;
    J.tilt -= J.tilt * k;
    J.bob = J.crouch = J.wig = 0;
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
    J.doing = 'watching your hand';
    if (J.stillT === 0 && J.tiltT <= 0 && J.cool <= 0) cock(J, rnd() < 0.5 ? -1 : 1, 0.9 + rnd() * 0.6); // it has just noticed
    J.stillT += Math.abs(H.v) < 0.25 ? dt : -J.stillT * Math.min(1, dt * 2) + 1e-4;
    // something coming at it fast: it starts back
    if (H.v > 1.6 && H.d < 0.45 && J.cool <= 0 && J.ph === 0) {
      J.back = true;
      J.cool = 1.6;
      J.count.back++;
      J.stillT = 1e-4;
      J.squash = 0.6;
    }
    // a hand that stays: it waves its front pair at it, and after a while it pounces
    if (!c.busy && J.ph === 0) {
      if (J.stillT > 1.4 && J.waveT >= J.waveDur && J.nWave <= 0) {
        wave(J, 1.4);
        J.nWave = 3 + 3 * rnd();
      }
      if (J.stillT > 3.6 / lively && H.d < 0.9 && J.cool <= 0 && c.mood !== 'tired') {
        J.ph = 1;
        J.t = 0;
        J.count.pounce++;
      }
    }
  } else J.stillT = 0;
  J.nWave -= dt;
  // unasked: a cock of the head when it looks at you, a bob now and then, a wave when it is greeted or glad to see you
  if (!c.busy && J.ph === 0) {
    J.nTilt -= dt * lively;
    if (J.nTilt <= 0 && J.tiltT <= 0 && (c.you || watching || rnd() < 0.3)) {
      J.nTilt = 5 + 8 * rnd();
      cock(J, rnd() < 0.5 ? -1 : 1, 0.7 + rnd() * 0.9);
    } else if (J.nTilt <= 0) J.nTilt = 2;
    J.nBob -= dt * lively;
    if (J.nBob <= 0) {
      J.nBob = 8 + 12 * rnd();
      J.bobT = 0;
      J.bobN = 2 + Math.floor(rnd() * 2);
      J.count.bob++;
    }
    if (c.greet && J.waveT >= J.waveDur) wave(J, 1.6);
  }
  // its head, cocked: held, and sometimes flipped to the other side before it lets go
  if (J.tiltT > 0) {
    const before = J.tiltT;
    J.tiltT -= dt;
    if (before > 0.45 && J.tiltT <= 0.45 && rnd() < 0.4) {
      J.tiltTo = -J.tiltTo;
      J.tiltT += 0.5;
    }
    if (J.tiltT <= 0) J.tiltTo = 0;
  }
  J.tilt += (J.tiltTo - J.tilt) * Math.min(1, dt * 14); // quick: a spider snaps its head over
  // a bob: quick dips
  if (J.bobT < 9) {
    J.bobT += dt;
    const u = J.bobT / 0.22;
    J.bob = u < J.bobN ? Math.sin(Math.PI * (u % 1)) : 0;
    if (u >= J.bobN) J.bobT = 9;
    else if (!J.doing) J.doing = 'bobbing to judge the distance';
  } else J.bob = 0;
  // a wave of its front pair: up, and the two beat in turn
  {
    const L = c.L,
      f = c.front || [0, 1],
      up = J.waveT < J.waveDur;
    if (up) {
      J.waveT += dt;
      if (!J.doing || watching) J.doing = watching ? 'waving at your hand' : 'waving its front pair';
    }
    const u = J.waveT / (J.waveDur || 1),
      env = up ? Math.min(1, u * 6) * Math.min(1, (1 - u) * 5) : 0;
    for (let j = 0; j < 9; j++) {
      const k = j === f[0] ? 0 : j === f[1] ? 1 : -1,
        to = k < 0 || j >= L ? 0 : env * (0.75 + 0.25 * Math.sin(t * 17 + k * Math.PI)) + (J.ph === 1 || J.ph === 2 ? 0.35 : 0);
      J.lift[j] += (to - J.lift[j]) * Math.min(1, dt * 12);
    }
  }
  // a pounce: crouch, wiggle, go, land
  if (J.ph > 0) {
    J.t += dt;
    if (J.ph === 1) {
      J.freeze = true;
      J.doing = 'crouching';
      J.crouch += (1 - J.crouch) * Math.min(1, dt * 9);
      if (J.t > 0.4) ((J.ph = 2), (J.t = 0));
    } else if (J.ph === 2) {
      J.freeze = true;
      J.doing = 'about to pounce';
      J.wig = Math.sin(J.t * 40) * 0.1 * Math.min(1, J.t * 6);
      if (J.t > 0.55 / lively) {
        J.ph = 3;
        J.t = 0;
        J.hop = true;
        J.wig = 0;
      }
    } else if (J.ph === 3) {
      J.doing = 'pouncing';
      J.crouch -= J.crouch * Math.min(1, dt * 20);
      if (J.t > 0.32) ((J.ph = 4), (J.t = 0), (J.squash = 1));
    } else {
      J.doing = 'landing';
      if (J.t > 0.35) {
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
  // its gaze, in jerks: it holds, then snaps part of the way to what it wants to see, then holds again
  {
    const wy = cl(watching ? H.y : c.wantY || 0, 1.15),
      wp = cl(watching ? H.p : c.wantP || 0, 0.6);
    J.hold -= dt;
    if (J.hold <= 0 && (Math.abs(wy - J.toY) > 0.07 || Math.abs(wp - J.toP) > 0.07)) {
      J.toY += cl(wy - J.toY, 0.5);
      J.toP += cl(wp - J.toP, 0.3);
      J.hold = (0.11 + 0.2 * rnd()) / lively;
      J.count.saccade++;
    }
    const k = Math.min(1, dt * 45);
    J.gy += (J.toY - J.gy) * k;
    J.gp += (J.toP - J.gp) * k;
  }
  return J;
}
