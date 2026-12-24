// creature: the entity itself, with no page round it. Everything it is and does in one frame: its needs and mood, its mind, its
// arms, its growth, its day, where it goes, its manners, its body. It holds the state and the order of a frame; each of those is a
// module of its own (tend, aware, develop, day, move, manners, body). The page gives it the world each frame (step's env) and draws what comes out; a test can do the same.
//
//   const C = newCreature({ S, life, grains, rnd, now })
//   C.step(dt, { t, now, energy, hm, lqMean, bedY(x, z), cam: [x, y, z], hand: [right, up] or null, RM })
//
// S is the page's settings object (cube, life, rest, light, manners, limbs, limbMode, limbAuto, loose, shell.cover).
// After a step: C.E (its state), C.WS (its skeleton in the world), C.FLD (its grains), C.eD / C.eP (ready to draw), C.EN (its glow
// and tint), C.mote (where it is), and three flags the page acts on and clears: C.dirty, C.save, C.skipReset.
import { newArms } from './arms.js';
import { stepAware } from './aware.js';
import { stepBody } from './body.js';
import { newChains } from './chain.js';
import { makeDay, stepDay } from './day.js';
import { stepGrow, stepLimbUse, usesKnown } from './develop.js';
import { makeField } from './field.js';
import { FORM_AT, levelOf, newSwarms } from './growth.js';
import { stepLimbs } from './limbs.js';
import { newMind } from './mind.js';
import { newMorph, startMorph, stepMorph } from './morph.js';
import { stepMove } from './move.js';
import { newSheet } from './fields.js';
import { newPlates } from './plates.js';
import { JOINTS, hasAnatomy, newSkeleton, newSpine } from './skeleton.js';
import { newSpider } from './spider.js';
import { stepFade, stepNeeds, tend } from './tend.js';
import { sm } from './util.js';
export function newCreature(o) {
  const S = o.S, // the page's settings: read, and a few are set (limbs, limbMode, rest)
    rnd = o.rnd || Math.random,
    life = o.life;
  const E = {
    x: 0,
    y: -0.35,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    form: 'fish',
    since: 0.9,
    step: -1,
    dwell: 0,
    age: 0,
    goal: [0, -0.35, 0],
    kind: '',
    plan: [],
    alive: true,
    fall: 0,
    joy: 0,
    pres: 0,
    inv: 0,
    hang: 0,
    walk: 0,
    strand: 0.3,
    odd: 0,
    oddT: 0,
    fade: 0,
    st: null,
    mood: 'content',
    burst: 0,
    fed: 0,
    play: 0,
    playT: 0,
    swT: 0,
    limbMode: 0,
  };
  E.limbT = 9; // since its limbs last changed their use
  E.limbAutoT = 0;
  E.alive = life.alive;
  if (!E.alive) E.fall = 1;
  const MD = newMind(),
    JS = newSpider(),
    MO = newMorph(),
    AR = newArms(),
    GW = newSwarms();
  // what it is made of (body.js)
  const B = {
    SK: newSkeleton(),
    WS: newSkeleton(),
    CH: newChains(),
    SP: newSpine(),
    TRo: new Float32Array(JOINTS * 3),
    PL: newPlates(),
    PF: newSheet(48, 32), // the pattern its shell follows
    seed: Math.floor((life.born || 1) / 1000) % 2147483647 || 1, // its own, for life
    EN: { push: 0, glow: 0, sx: -999, sy: -999 },
    FLD: null,
    n: 0,
    eD: null,
    eP: null,
    eR: null,
  };
  let medC = 0,
    now = o.now || 0,
    lqMean = 0,
    RM = false,
    bedAt = () => -1,
    cam = [0, 0.5, 8],
    hand = null,
    beat = 0,
    restY = -1;
  // its grains: n of them, each with its place, its kind and how grey it is (eD), what it is like (eR), and how much shell is over it (eP)
  function resize(n) {
    const F = (B.FLD = makeField(n, 99));
    B.n = n;
    B.eR = new Float32Array(n * 4);
    B.eD = new Float32Array(n * 4);
    B.eP = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      B.eR[i * 4 + 3] = rnd();
      B.eR[i * 4 + 1] = F.rho[i];
      B.eR[i * 4 + 2] = F.ph[i] / 6.283;
      B.eD[i * 4] = F.p[i * 3];
      B.eD[i * 4 + 1] = F.p[i * 3 + 1];
      B.eD[i * 4 + 2] = F.p[i * 3 + 2];
      B.eD[i * 4 + 3] = 1;
    }
  }
  const level = () => levelOf(life.xp);
  // the bed under it: its top at (x, z), as the page's engine has it; under a fluid the floor is lower
  const bedY = (x, z) => bedAt(x, z);
  const floorY = (x, z) => -1 + (bedY(x, z) + 1) * (1 - lqMean);
  // a new form: the change runs on its heart (morph.js) and throws grains off
  function setForm(f) {
    if (f === 'ideoform' && S.life && hasAnatomy()) f = 'mine'; // in its own day, the body it was given stands where the ideoform would
    if (f === E.form) return;
    E.form = f;
    E.since = 0;
    startMorph(MO);
    E.limbT = 0;
    E.burst = 40;
  }
  // where the viewer is from it: [yaw, pitch]
  const camDir = () => {
    const c = cam,
      dx = c[0] - E.x,
      dy = c[1] - E.y,
      dz = c[2] - E.z;
    return [Math.atan2(dz, dx), Math.atan2(dy, Math.hypot(dx, dz) + 0.05)];
  };
  // what the modules are given of it
  const W = {
    S,
    MD,
    JS,
    AR,
    GW,
    MO,
    rnd,
    setForm,
    bedY,
    floorY,
    camDir,
    flag: (name) => {
      C[name] = true;
    },
    get grains() {
      return B.n;
    },
    get cam() {
      return cam;
    },
    get lqMean() {
      return lqMean;
    },
    get medC() {
      return medC;
    },
    get RM() {
      return RM;
    },
    get hand() {
      return hand;
    },
    get beat() {
      return beat;
    },
    get restY() {
      return restY;
    },
  };
  function doCare(what, at) {
    if (at != null) now = at;
    tend(E, life, what, now, W);
  }
  // one frame, in order
  function step(dt, env) {
    const t = env.t,
      energy = env.energy || 0;
    now = env.now;
    lqMean = env.lqMean || 0;
    RM = !!env.RM;
    hand = env.hand || null;
    if (env.bedY) bedAt = env.bedY;
    if (env.cam) cam = env.cam;
    // its heart (morph.js): it beats by mood, and a change of form runs on it
    stepMorph(MO, dt, { mood: E.mood, slow: RM });
    beat = MO.beat;
    if (GW.lv !== level()) {
      GW.lv = 0;
      stepGrow(E, life, 0, t, 0, W);
    }
    E.surf = -1 + (env.hm || 0);
    E.since += dt;
    // a change of form lasts as long as its heartbeats take: the clock other things read (E.since) waits for the snap
    if (MO.on) E.since = Math.min(E.since, 1.15);
    else if (MO.snap > 0.9 && E.since < 1.6) {
      E.since = 1.6;
      E.burst += 14;
    }
    E.age += dt;
    E.joy = Math.max(0, E.joy - dt * 0.5);
    E.fed = Math.max(0, E.fed - dt * 0.8);
    E.play = Math.max(0, E.play - dt);
    stepNeeds(E, life, dt, energy, W); // its needs and mood (tend.js)
    stepAware(E, dt, t, W); // its mind and its arms (aware.js)
    stepGrow(E, life, dt, t, beat, W); // growth and its inner swarms (develop.js)
    stepLimbUse(E, dt, W);
    stepLimbs(dt, S.limbs, E.form, E, E.limbT);
    const ph = (t * 0.9) % 1;
    medC = sm(0, 0.15, ph) * (1 - sm(0.15, 0.65, ph)); // the medusa's pulse
    restY = stepFade(E, life, dt, now, energy, W); // fading, sleep and waking (tend.js)
    if (E.alive) {
      stepDay(E, dt, t, W); // what it means to do (day.js)
      stepMove(E, dt, W); // how it gets there (move.js)
    }
    stepBody(B, E, dt, t, W); // its skeleton, grains and shell, and what the page draws (body.js)
    C.mote[0] = E.x;
    C.mote[1] = E.alive ? E.y : restY;
    C.mote[2] = E.z;
    return C.mote;
  }
  const C = {
    E,
    EN: B.EN,
    JS,
    PL: B.PL,
    PF: B.PF,
    MO,
    SK: B.SK,
    WS: B.WS,
    MD,
    CH: B.CH,
    AR,
    SP: B.SP,
    GW,
    life,
    mote: [0, 0, 0],
    dirty: false, // something the panel shows has changed
    save: false, // its life should be saved
    skipReset: false, // the "days unattended" preview should go back to none
    level,
    resize,
    step,
    setForm,
    doCare,
    attend: () => doCare('stroke', now),
    floorY,
    bedY,
    camDir,
    knownUses: () => usesKnown(E, S, GW),
    makePlan: (kind) => makeDay(kind, E, W),
    get FLD() {
      return B.FLD;
    },
    get n() {
      return B.n;
    },
    get eD() {
      return B.eD;
    },
    get eP() {
      return B.eP;
    },
    get eR() {
      return B.eR;
    },
    get medC() {
      return medC;
    },
    get limbT() {
      return E.limbT;
    },
    set limbT(v) {
      E.limbT = v;
    },
    set limbAutoT(v) {
      E.limbAutoT = v;
    },
  };
  resize(o.grains || 4096);
  if (level() < FORM_AT[E.form]) E.form = 'ideoform'; // before its first frame it is already something it can be
  return C;
}
