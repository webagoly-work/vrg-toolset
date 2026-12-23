// creature: the entity itself, with no page round it. Everything it is and does in one frame: its needs and mood, its mind, its
// arms, its growth, its day (which form for which move), where it goes, its manners, its skeleton in the world, the grains that
// gather round it, its shell. The page gives it the world each frame (step's env) and draws what comes out; a test can do the same.
//
//   const C = newCreature({ S, life, grains, rnd, now })
//   C.step(dt, { t, now, energy, hm, lqMean, bedY(x, z), cam: [x, y, z], hand: [right, up] or null, RM })
//
// S is the page's settings object (cube, life, rest, light, manners, limbs, limbMode, limbAuto, loose, shell.cover).
// After a step: C.E (its state), C.WS (its skeleton in the world), C.FLD (its grains), C.eD / C.eP (ready to draw), C.EN (its glow
// and tint), C.mote (where it is), and three flags the page acts on and clears: C.dirty, C.save, C.skipReset.
import { makeDay, stepDay } from './day.js';
import { stepMove, stepRoll } from './move.js';
import { stepManners } from './manners.js';
import { ARMED, newArms, stepArms } from './arms.js';
import { newChains, swayLimbs } from './chain.js';
import { BOUND, makeField, stepField } from './field.js';
import { FEEL, ghostly, isIncorp } from './forms.js';
import { FORM_AT, USE_AT, growthOf, levelOf, newSwarms, stepSwarms } from './growth.js';
import { STEP_DAYS, fadeOf, note } from './life.js';
import { LC, LIMB, limbBase, stepLimbs, useFor } from './limbs.js';
import { newMind, startle, stepMind } from './mind.js';
import { newMorph, startMorph, stepMorph } from './morph.js';
import { care, driftNeeds, growthRate, moodOf } from './needs.js';
import { newPlates, shellOf, stepPlates } from './plates.js';
import { JOINTS, TRAIL, bendAlong, buildSkeleton, hasAnatomy, newSkeleton, newSpine, setLimbs, stepSpine, toWorld } from './skeleton.js';
import { newSpider } from './spider.js';
import { sm } from './util.js';
export function newCreature(o) {
  const S = o.S, // the page's settings: read, and a few are set (limbs, limbMode, rest)
    rnd = o.rnd || Math.random,
    rr = (a, b) => a + rnd() * (b - a),
    life = o.life;
  const EN = { push: 0, glow: 0, sx: -999, sy: -999 };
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
  const JS = newSpider(),
    PL = newPlates(),
    MO = newMorph();
  let eP = null,
    eN = 0,
    eR = null,
    eD = null,
    medC = 0,
    batF = 0,
    FLD = null,
    now = o.now || 0,
    lqMean = 0,
    RM = false,
    bedAt = () => -1,
    cam = [0, 0.5, 8];
  const SK = newSkeleton(),
    WS = newSkeleton(),
    MD = newMind(),
    CH = newChains(),
    AR = newArms(),
    SP = newSpine(),
    TRo = new Float32Array(JOINTS * 3);
  E.alive = life.alive;
  if (!E.alive) E.fall = 1;
  // its grains: n of them, each with its place, its kind and how grey it is (eD), what it is like (eR), and how much shell is over it (eP)
  function resize(n) {
    eN = n;
    FLD = makeField(n, 99);
    eR = new Float32Array(n * 4);
    eD = new Float32Array(n * 4);
    eP = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      eR[i * 4 + 3] = rnd();
      eR[i * 4 + 1] = FLD.rho[i];
      eR[i * 4 + 2] = FLD.ph[i] / 6.283;
      eD[i * 4] = FLD.p[i * 3];
      eD[i * 4 + 1] = FLD.p[i * 3 + 1];
      eD[i * 4 + 2] = FLD.p[i * 3 + 2];
      eD[i * 4 + 3] = 1;
    }
  }
  // growth: 25 steps in four tiers. A step sets how many grains it holds, its size, its limbs, which forms and limb uses it knows, and how organised its inside is.
  const GW = newSwarms(),
    level = () => levelOf(life.xp);
  function stepGrowth(dt, t, beat) {
    const l = level();
    if (E.alive && E.fade < 0.2) life.xp = Math.min(24.999, life.xp + (dt / 86400 / STEP_DAYS) * growthRate(life.needs));
    if (l !== GW.lv) {
      GW.lv = l;
      Object.assign(GW, growthOf(l, eN));
      S.limbs = GW.limbs;
      setLimbs(S.limbs);
      E.kind = '';
      if (l < FORM_AT[E.form] && E.fade < 0.2) {
        E.age = 99;
        setForm('ideoform');
      }
      if (l < USE_AT[S.limbMode]) {
        S.limbMode = 0;
        limbT = 0;
      }
      C.dirty = true;
    }
    stepSwarms(GW, dt, t, beat, E.alive, E.mood === 'tired' ? 0.35 : E.mood === 'joyful' ? 1.8 : 1);
  }
  let limbT = 9,
    limbAutoT = 0;
  function stepLimbAuto(dt) {
    limbT += dt;
    if (S.limbAuto && (E.form === 'ideoform' || E.form === 'mine') && E.alive) {
      // its limbs take the use that fits what it is doing (limbs.js useFor), once that has held for a moment
      const want = useFor(
        {
          fade: E.fade,
          nearCeil: S.cube && E.y > 0.72,
          nearFloor: E.y < (S.cube ? floorY(E.x, E.z) : -1.56) + 0.3,
          speed: Math.hypot(E.vx, E.vy, E.vz),
          inFluid: S.cube && lqMean > 0.5 && E.y < E.surf,
          thinking: MD.hold || MD.gaze > 0.5,
          mood: E.mood,
        },
        (i) => GW.lv >= USE_AT[i],
      );
      if (want === S.limbMode) limbAutoT = 0;
      else if ((limbAutoT += dt) > 0.8) {
        limbAutoT = 0;
        S.limbMode = want;
        limbT = 0;
        C.dirty = true;
      }
    }
    E.limbMode = S.limbMode;
  }
  // the bed under it: its top at (x, z), as the page's engine has it; under a fluid the floor is lower
  const bedY = (x, z) => bedAt(x, z);
  const floorY = (x, z) => -1 + (bedY(x, z) + 1) * (1 - lqMean);
  function setForm(f) {
    if (f === 'ideoform' && S.life && hasAnatomy()) f = 'mine'; // in its own day, the body it was given stands where the ideoform would
    if (f === E.form) return;
    E.form = f;
    E.since = 0;
    startMorph(MO);
    limbT = 0;
    E.burst = 40;
  }
  const makePlan = (kind) => makeDay(kind, E, W);
  // before it goes anywhere it thinks about it: it notices, looks that way, weighs it, gathers itself (mind.js). mk gives where it means to go;
  // the answer is that place once the thought is done, and nothing until then.
  const camDir = () => {
    const c = cam,
      dx = c[0] - E.x,
      dy = c[1] - E.y,
      dz = c[2] - E.z;
    return [Math.atan2(dz, dx), Math.atan2(dy, Math.hypot(dx, dz) + 0.05)];
  };
  function knownUses() {
    if (E.form === 'ideoform') return LIMB.map((_, i) => i).filter((i) => i !== S.limbMode && GW.lv >= USE_AT[i]);
    const U = { fish: 5, medusa: 3, bat: 7, spider: 4, platelet: 8, aurora: 9, amoeba: 3, storm: 3, orb: 0, veil: 0 },
      o = [];
    for (const f in U) if (f !== E.form && GW.lv >= FORM_AT[f]) o.push(U[f]);
    return o;
  }
  // care: what the owner does for it. Each act moves its needs, gives a little growth and resets the fade clock.
  function doCare(what, at) {
    if (at != null) now = at;
    if (!E.alive) {
      E.pres = Math.min(1, E.pres + 0.34);
      return;
    }
    if (what === 'stroke') E.greet = 0.3; // touched kindly: it waves back (spider.js)
    const fresh = E.joy < 0.3,
      c = care(life.needs, what);
    if (!c) return;
    if (fresh) life.xp = Math.min(24.999, life.xp + c.xp);
    life.attended = now;
    life.skip = 0;
    C.skipReset = true;
    E.joy = Math.max(E.joy, c.joy);
    note(life, now, what);
    if (what === 'stroke') {
      const c = camDir();
      startle(MD, c[0], c[1]);
    }
    if (what === 'feed') {
      E.fed = 1;
      for (let k = 0; k < GW.K; k++) GW.charge[k] = 1;
    }
    if (what === 'play') {
      E.play = 7;
      E.playT = 0;
      S.rest = false;
    }
    C.save = true;
    C.dirty = true;
  }
  function attend() {
    doCare('stroke', now);
  }
  // what day.js, move.js and manners.js are given of it
  const W = {
    S,
    MD,
    JS,
    AR,
    GW,
    rnd,
    setForm,
    bedY,
    floorY,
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
  };
  function step(dt, env) {
    const t = env.t,
      energy = env.energy || 0,
      hm = env.hm || 0;
    now = env.now;
    lqMean = env.lqMean || 0;
    RM = !!env.RM;
    if (env.bedY) bedAt = env.bedY;
    if (env.cam) cam = env.cam;
    // its heart (morph.js): it beats by mood, and a change of form runs on it
    stepMorph(MO, dt, { mood: E.mood, slow: RM });
    const beat = MO.beat;
    if (GW.lv !== level()) {
      GW.lv = 0;
      stepGrowth(0, t, 0);
    }
    const L = S.limbs;
    E.surf = -1 + hm;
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
    // needs drift with what it is doing; they give its mood
    {
      const resting = E.mood === 'tired' || S.rest;
      driftNeeds(life.needs, dt / 3600, !E.alive ? 'away' : resting ? 'resting' : 'active');
      E.mood = E.alive ? moodOf(life.needs, E.joy, E.mood) : '';
      if (E.mood === 'tired') E.play = 0;
      if (S.rest && life.needs.rest > 0.98) {
        S.rest = false;
        C.dirty = true;
      }
      if (energy > 0.25 && S.cube && E.alive) {
        E.swT += dt;
        if (E.swT > 2) {
          E.swT = 0;
          care(life.needs, 'swirl');
          E.joy = Math.max(E.joy, 0.5);
        }
      }
    }
    // its mind: the small movements before an action, and the reveries between
    {
      const c = E.alive ? camDir() : [0, 0];
      stepMind(MD, dt, t, {
        alive: E.alive,
        busy: E.since < 1.6 || E.play > 0 || E.fade > 0.2 || E.mood === 'tired' || S.rest,
        mood: E.mood,
        L,
        yaw: E.yaw,
        camYaw: c[0],
        camPit: c[1],
        uses: knownUses,
      });
      E.rev = MD.rev.j >= 0 ? MD.rev : null;
      E.pondered = false;
      if (MD.flash >= 0) {
        const K = GW.K,
          c2 = Math.min(K - 1, Math.floor(MD.flash * K));
        GW.fire[c2] = Math.max(GW.fire[c2], 0.9);
      }
    }
    // its arms: in the blob forms every arm acts for itself; what they agree on draws the body after them
    {
      const armed = E.alive && (ARMED.includes(E.form) || ((E.form === 'ideoform' || E.form === 'mine') && S.limbMode >= 1 && S.limbMode <= 3));
      if (armed) {
        const cd = camDir(),
          cy = Math.cos(E.yaw),
          sy = Math.sin(E.yaw),
          loc = (x, y, z) => [x * cy + z * sy, y, -x * sy + z * cy],
          vx = Math.cos(cd[0]) * Math.cos(cd[1]),
          vz = Math.sin(cd[0]) * Math.cos(cd[1]),
          B = [0, 0, 0];
        E.arms = null;
        stepArms(AR, dt, t, {
          L,
          mood: E.mood,
          still: E.since < 1.2 || MD.hold || E.fade > 0.43,
          base: (j) => limbBase(E.form, j, L, E, B).slice(),
          poi: [loc(vx, Math.sin(cd[1]), vz), [0, -1, 0], loc(E.goal[0] - E.x, E.goal[1] - E.y, E.goal[2] - E.z)],
        });
        E.arms = AR.a;
      } else {
        E.arms = null;
        AR.lead[0] = AR.lead[1] = AR.lead[2] = 0;
        AR.busy = 0;
      }
    }
    stepGrowth(dt, t, beat);
    stepLimbAuto(dt);
    stepLimbs(dt, L, E.form, E, limbT);
    const ph = (t * 0.9) % 1;
    medC = sm(0, 0.15, ph) * (1 - sm(0.15, 0.65, ph));
    batF = Math.sin(t * 11);
    const ft = fadeOf(life, now);
    E.fade += Math.max(-dt * 0.6, Math.min(dt * 0.35, ft - E.fade));
    const f = E.fade;
    const restY = S.cube ? floorY(0, 0) + 0.05 : -1.56;
    if (!E.alive) {
      E.pres = Math.max(0, Math.min(1, E.pres + dt * (energy * 0.3 - 0.02)));
      E.x = 0;
      E.y = restY;
      E.z = 0;
      if (E.pres >= 0.97) {
        E.alive = life.alive = true;
        life.born = now;
        attend();
        E.fade = 0;
        E.pres = 0;
        E.form = 'ideoform';
        E.since = 0.9;
        E.kind = '';
        E.vy = 0.3;
      }
    } else if (f >= 0.999) {
      E.alive = life.alive = false;
      C.save = true;
    }
    if (E.alive) {
      // what it means to do (day.js), then how it gets there (move.js)
      stepDay(E, dt, t, W);
      stepMove(E, dt, W);
    }
    const fallT = E.alive ? sm(0.75, 1, f) : 1;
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
    stepRoll(E, dt, W);
    let gy = MD.yawTo - E.yaw;
    gy = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(gy), Math.cos(gy))));
    // the manners of a jumping spider (spider.js): it looks in jerks, cocks its head, bobs, waves, watches a hand and pounces at it.
    // Only a body with a front to it has them: not the blob forms, not a fading one.
    stepManners(E, dt, t, { S, MD, JS, RM, L, gy, hand: env.hand, camDir: camDir() });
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
    stepPlates(
      PL,
      WS,
      shellOf(GW.lv) *
        S.shell.cover *
        (E.alive && !isIncorp(E.form) && E.form !== 'ideoform' ? 1 : 0) *
        (1 - (E.ghost || 0)) *
        (1 - sm(0.15, 0.4, E.fade)),
      dt,
    );
    for (let i = 0; i < eN; i++) {
      const k = i * 3,
        k4 = i * 4;
      eD[k4] = FLD.p[k];
      eD[k4 + 1] = FLD.p[k + 1];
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
    C.mote[0] = E.x;
    C.mote[1] = E.alive ? E.y : restY;
    C.mote[2] = E.z;
    return C.mote;
  }
  const C = {
    E,
    EN,
    JS,
    PL,
    MO,
    SK,
    WS,
    MD,
    CH,
    AR,
    SP,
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
    attend,
    floorY,
    bedY,
    camDir,
    knownUses,
    makePlan,
    get FLD() {
      return FLD;
    },
    get n() {
      return eN;
    },
    get eD() {
      return eD;
    },
    get eP() {
      return eP;
    },
    get eR() {
      return eR;
    },
    get medC() {
      return medC;
    },
    get limbT() {
      return limbT;
    },
    set limbT(v) {
      limbT = v;
    },
    set limbAutoT(v) {
      limbAutoT = v;
    },
  };
  resize(o.grains || 4096);
  if (level() < FORM_AT[E.form]) E.form = 'ideoform'; // before its first frame it is already something it can be
  return C;
}
