// body: what can be seen of it. Its invisible skeleton is built for its form and set in the world where it is, turned by its gaze
// and its manners, swollen by its heartbeat; a spine is drawn behind its head and the body bends along it; its limbs sway by their
// weight; its grains gather round the bones (loosely during a change of form or as it fades, and none once it has fallen apart);
// patches of shell form. Then the numbers the page draws from: every grain's place and kind, the shell over it, its glow and tint.
//
// B is what it is made of: SK and WS (the skeleton, as built and in the world), CH (limb chains), SP and TRo (the spine, now and
// a frame ago), FLD (the grains), PL (the shell), n (how many grains), eD and eP (ready to draw), EN (its glow and tint).
// E is the creature's state. w: S, MD (mind), JS (manners), MO (heart), GW (growth), RM, lqMean, medC, floorY(x, z), rnd,
// camDir(), hand, beat, restY (where it lies when asleep).
import { swayLimbs } from './chain.js';
import { BOUND, REST, stepField } from './field.js';
import { FEEL, ghostly, isIncorp } from './forms.js';
import { LC } from './limbs.js';
import { stepManners } from './manners.js';
import { stepRoll } from './move.js';
import { liveSheet, sheetAlive, sheetSample, sowSheet, stepSheet, GROWN } from './fields.js';
import { shellOf, stepPlates } from './plates.js';
import { TRAIL, bendAlong, buildSkeleton, stepSpine, toWorld } from './skeleton.js';
import { sm } from './util.js';
export function stepBody(B, E, dt, t, w) {
  const { SK, WS, CH, SP, TRo, FLD, PL, PF, eD, eP, EN } = B,
    { S, MD, JS, MO, GW, RM, lqMean, medC, floorY, beat, restY } = w,
    L = S.limbs;
  const f = E.fade,
    fallT = E.alive ? sm(0.75, 1, f) : 1;
  E.fall += Math.max(-dt * 0.45, Math.min(dt * 0.45, fallT - E.fall));
  // the body: an invisible skeleton with weights, and free grains that gather round it. Loosen the pull to let it come apart
  // (a change of form, fading); tighten it and the grains rush in to the new shape. Moving sheds grains; it takes new ones from the sand.
  const sp3 = Math.hypot(E.vx, E.vy, E.vz),
    m = E.since,
    f2 = f,
    hb = (0.05 + (MO.on ? 0.22 : 0) + 0.14 * E.joy + 0.25 * E.fed) * beat * (E.mood === 'tired' ? 0.4 : 1) - 0.1 * MO.snap;
  // what the mind lays over the body: the gaze turns it, the lean shifts it back before it goes and forward as it does
  // how it holds its grains: by form, and as a light-form (a creature kept as a blob of light: chosen, or as it starts to fade)
  {
    const want = E.alive && !isIncorp(E.form) && E.form !== 'ideoform' ? Math.max(S.light || (S.life && E.light) ? 1 : 0, sm(0.1, 0.2, f)) : 0;
    E.ghost = (E.ghost || 0) + (want - (E.ghost || 0)) * Math.min(1, dt * 1.2);
  }
  const FL = ghostly(FEEL[E.form], E.ghost);
  // it banks into a turn, and now and then (at play, or simply glad) rolls right round its own length
  stepRoll(E, dt, w);
  let gy = MD.yawTo - E.yaw;
  gy = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(gy), Math.cos(gy))));
  // the manners of a jumping spider (spider.js): it looks in jerks, cocks its head, bobs, waves, watches a hand and pounces at it.
  // Only a body with a front to it has them: not the blob forms, not a fading one.
  stepManners(E, dt, t, { S, MD, JS, RM, L, gy, hand: w.hand, camDir: w.camDir() });
  const smoothY = MD.gaze * gy * 0.85,
    smoothP = MD.gaze * MD.pitTo * 0.35,
    jerk = S.manners && E.alive && !isIncorp(E.form) && !RM;
  E.gz = jerk ? JS.gy : (E.gz || 0) + (smoothY - (E.gz || 0)) * Math.min(1, dt * 5);
  E.gp = jerk ? JS.gp : (E.gp || 0) + (smoothP - (E.gp || 0)) * Math.min(1, dt * 5);
  const yawE = E.yaw + E.gz + JS.wig,
    pitE = E.pitch + E.gp,
    ln = (MD.lean + 0.9 * MD.kick - 0.5 * JS.crouch + 1.6 * JS.lean) * 0.05 * GW.scale,
    ey = (E.alive ? E.y : restY) - (0.035 * JS.crouch + 0.02 * JS.bob + 0.02 * JS.squash) * GW.scale;
  buildSkeleton(SK, E.form, L, t, medC, GW, MD);
  toWorld(
    SK,
    WS,
    E.x + Math.cos(yawE) * ln,
    ey - Math.abs(MD.lean) * 0.012,
    E.z + Math.sin(yawE) * ln,
    yawE,
    pitE,
    1.5 * GW.scale,
    E.inv,
    (1 + hb + 0.12 * MD.spark + 0.12 * JS.squash + 0.14 * JS.pulse) * FL.swell,
    dt,
    E.roll + E.bank + JS.tilt,
  );
  // its spine: a rope drawn behind the head along the path it took. The body bends along it (a fish curves through a turn, a tail swings wide);
  // the vapour's body is the rope itself.
  {
    TRo.set(SP.p);
    stepSpine(SP, E.x, ey, E.z, E.yaw, 0.105 * GW.scale, t);
    const TR = SP.p;
    if (E.form === 'aurora' && dt > 0) {
      for (let i = 0; i < TRAIL; i++) {
        const o = i * 3;
        for (let k = 0; k < 3; k++) {
          WS.a[o + k] = TR[o + k];
          WS.b[o + k] = TR[o + 3 + k];
          WS.va[o + k] = (TR[o + k] - TRo[o + k]) / dt;
          WS.vb[o + k] = (TR[o + 3 + k] - TRo[o + 3 + k]) / dt;
        }
      }
    } else bendAlong(WS, SP, yawE, pitE, FL.flex * (E.inv || E.hang > 0.3 || (E.st && E.st.ground) ? 0 : 1), dt);
  }
  // the weight of its limbs: every joint has inertia, so the body's movement runs down each limb and arrives late at the tip
  swayLimbs(CH, WS, dt, { L, drag: S.cube && lqMean > 0.5 && ey < E.surf ? 1.7 : 1, loose: S.loose == null ? (RM ? 0.4 : 1) : S.loose });
  // a change of form runs on its heart (morph.js): MO.pull rises beat by beat and is whole after the snap
  const pull = 70 * MO.pull * (1 - 0.85 * sm(0.5, 0.95, f2)) * (RM ? 1.3 : 1) * FL.pull,
    target = E.alive ? Math.round(GW.active * (1 - E.fall)) : 0;
  stepField(FLD, WS, dt, t, {
    k: pull,
    noise: (MO.noise + 1.6 * sm(0.2, 0.8, f2) + FL.noise) * (1 - 0.7 * MD.still),
    orbit: ((RM ? 0.5 : 1.5) * FL.orbit * (E.mood === 'tired' ? 0.5 : 1) + 1.2 * E.joy) * (1 - 0.6 * MD.still),
    target,
    beat,
    aura: 0.24 * GW.scale,
    shed: E.alive ? (60 * sp3 + 25 * FL.mist) * dt + E.burst : 0,
    rate: Math.max(700, GW.active * 0.6),
    floor: (x, z) => (S.cube ? floorY(x, z) : -1.62),
    wall: S.cube ? 0.97 : 0,
    ceil: 0.975,
    surf: S.cube && lqMean > 0.5 ? E.surf : -9,
  });
  E.burst = 0;
  // its shell: patches on some bones, more of them as it grows; none on a blob form, a light-form or a fading one
  // Where they form is decided by a pattern that lives on a sheet of its own (fields.js): it is this individual's, grown from the
  // moment it was born, it drifts slowly all its life, and it dissolves as the creature fades and grows again when it is back.
  const want = S.shell.pattern === 'none' ? 'none' : S.shell.pattern === 'stripes' ? 'stripes' : 'spots',
    react = 1 - sm(0.15, 0.5, f);
  if (PF.kind !== want || (want !== 'none' && react > 0.9 && PF.age > 400 && sheetAlive(PF) < 0.02)) {
    sowSheet(PF, want, B.seed);
    PF.left = GROWN[want];
  }
  if (PF.left > 0) {
    // a new pattern grows in over a few frames, not in one long one
    const n = Math.min(PF.left, 400);
    stepSheet(PF, n, 1);
    PF.left -= n;
  } else liveSheet(PF, dt, react);
  stepPlates(
    PL,
    WS,
    shellOf(GW.lv) *
      S.shell.cover *
      (E.alive && !isIncorp(E.form) && E.form !== 'ideoform' ? 1 : 0) *
      (1 - (E.ghost || 0)) *
      (1 - sm(0.15, 0.4, E.fade)),
    dt,
    want === 'none' ? null : (x, y) => sheetSample(PF, x, y),
    SK,
  );
  for (let i = 0; i < B.n; i++) {
    const k = i * 3,
      k4 = i * 4;
    // one pool (pool.js): in the cube a grain at rest is one of the bed's grains, and the bed draws it
    eD[k4] = FLD.p[k];
    eD[k4 + 1] = S.cube && FLD.st[i] === REST ? 1e6 : FLD.p[k + 1];
    eD[k4 + 2] = FLD.p[k + 2];
    eD[k4 + 3] = FLD.kind[i] * 2 + Math.min(0.999, FLD.grey[i]);
    eP[i] = FLD.st[i] === BOUND ? PL.v[FLD.bone[i]] : 0;
  }
  EN.push = S.cube && E.alive ? 0.2 * (1 - E.fall) : 0;
  EN.glow = E.alive
    ? (0.22 + 0.2 * beat + 0.5 * E.joy + 0.6 * E.fed + 0.45 * MD.spark) * (E.mood === 'tired' ? 0.45 : 1) * (1 - 0.7 * E.fall)
    : 0.3 + 0.7 * E.pres;
  EN.dark = (EN.dark || 0) + (FL.dark * (1 - sm(0.3, 0.5, f)) - (EN.dark || 0)) * Math.min(1, dt * 1.5);
  EN.wh = (EN.wh || 0) + (FL.white - (EN.wh || 0)) * Math.min(1, dt * 1.5);
  EN.white = Math.max(sm(0.36, 0.5, f), EN.wh, E.mood === 'lonely' ? 0.3 : 0, Math.min(0.7, LC[0][15] * 9) * (E.form === 'aurora' ? 0 : 1));
}
