// manners: the creature's own use of spider.js. It works out the hand as the creature sees it and which two limbs are its front
// pair, lets spider.js run the form's manners, and gives the body what comes of them: the push of a pounce, the start back, a
// shiver down the limbs, a glow.
// Only a body with a front to it has manners: not the blob forms, not a light-form, not a fading one.
//
// E is the creature's state. w: S, MD (its mind), JS (the manners' state), RM, L (limbs), hand ([right, up] on the screen from
// the creature, 1 = about a third of the screen, or null), camDir ([yaw, pitch] to the viewer), gy (how far its mind wants to look aside).
import { isIncorp } from './forms.js';
import { LA, LC, LF } from './limbs.js';
import { stepSpider } from './spider.js';
export function stepManners(E, dt, t, w) {
  const { S, MD, JS, RM, L, gy } = w;
  const on = S.manners && E.alive && !isIncorp(E.form) && !(S.light || (S.life && E.light)) && E.fade < 0.3 && !RM,
    cd = w.camDir;
  let hand = null;
  if (on && w.hand) {
    // the hand, as the creature sees it: a point on the glass between it and the viewer. w.hand is where it is on the screen
    // from the creature: [right, up], 1 = about a third of the screen
    const hx = w.hand[0],
      hy = w.hand[1],
      c = Math.cos(cd[0]),
      s = Math.sin(cd[0]),
      wx = c + s * hx,
      wz = s - c * hx,
      d = Math.hypot(hx, hy) / 2.2;
    let y = Math.atan2(wz, wx) - E.yaw;
    y = Math.atan2(Math.sin(y), Math.cos(y));
    hand = {
      y,
      p: Math.atan2(hy + Math.sin(cd[1]), Math.hypot(wx, wz)),
      d,
      v: E.handD == null ? 0 : (E.handD - d) / Math.max(dt, 1e-3),
      wx,
      wz,
      wy: hy,
    };
    E.handD = d;
  } else E.handD = null;
  const f = [0, 1];
  if (on) {
    // its front pair: the two limbs that reach farthest forward
    let a = -9,
      b = -9;
    for (let j = 0; j < L; j++) {
      const x = LA[j * 3] + 0.5 * LC[j][0] * LF[j * 9];
      if (x > a) ((b = a), (f[1] = f[0]), (a = x), (f[0] = j));
      else if (x > b) ((b = x), (f[1] = j));
    }
  }
  stepSpider(JS, dt, t, {
    on,
    form: E.form,
    busy: E.since < 1.6 || E.play > 0 || E.mood === 'tired' || S.rest || MD.ph === 1 || E.rollT > 0,
    mood: E.mood,
    L,
    front: f,
    wantY: MD.gaze * gy * 0.85,
    wantP: MD.gaze * MD.pitTo * 0.35,
    you: MD.gaze > 0.5 && MD.gl.you,
    greet: E.greet > 0,
    hand,
  });
  E.greet = Math.max(0, (E.greet || 0) - dt);
  MD.lift = JS.lift;
  // toward the hand if there is one, else the way it faces
  const hx = hand ? hand.wx : Math.cos(E.yaw),
    hz = hand ? hand.wz : Math.sin(E.yaw),
    hl = Math.hypot(hx, hz) || 1;
  if (JS.hop) {
    // it goes at the hand: a hop, a dart, a swoop, a drift, each form its own push (spider.js MANNERS)
    E.vx += (hx / hl) * JS.hop[0];
    E.vz += (hz / hl) * JS.hop[0];
    E.vy += JS.hop[1] + (hand ? 0.5 * hand.wy : 0);
    E.burst += 10;
  }
  if (JS.back) {
    E.vx -= (hx / hl) * JS.back[0];
    E.vz -= (hz / hl) * JS.back[0];
    E.vy += JS.back[1];
    MD.spark = 1;
  }
  if (JS.shiver > 0) for (let j = 0; j < L; j++) MD.tw[j] = Math.max(MD.tw[j], 0.5 * JS.shiver * (0.5 + 0.5 * Math.sin(t * 40 + j * 2)));
  if (JS.glow > 0) MD.spark = Math.max(MD.spark, 0.7 * JS.glow);
}
