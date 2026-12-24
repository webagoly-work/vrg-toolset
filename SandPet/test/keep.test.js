// More of the creature's parts on their own: its keeping (tend.js), what growing does (develop.js), what it attends to (aware.js),
// and its body (body.js). node test/keep.test.js
import assert from 'node:assert/strict';
import { tend, stepNeeds, stepFade } from '../src/modules/tend.js';
import { stepGrow, stepLimbUse, usesKnown } from '../src/modules/develop.js';
import { stepAware } from '../src/modules/aware.js';
import { stepBody } from '../src/modules/body.js';
import { newLife } from '../src/modules/life.js';
import { newMind, think } from '../src/modules/mind.js';
import { newSpider } from '../src/modules/spider.js';
import { newMorph, startMorph, stepMorph } from '../src/modules/morph.js';
import { newArms } from '../src/modules/arms.js';
import { newSwarms, growthOf, FORM_AT, USE_AT } from '../src/modules/growth.js';
import { newSkeleton, newSpine, JOINTS } from '../src/modules/skeleton.js';
import { newChains } from '../src/modules/chain.js';
import { newPlates } from '../src/modules/plates.js';
import { newSheet } from '../src/modules/fields.js';
import { makeField, BOUND } from '../src/modules/field.js';
import { stepLimbs } from '../src/modules/limbs.js';

let n = 0,
  bad = 0;
const test = (name, f) => {
  n++;
  try {
    f();
    console.log('ok ' + name);
  } catch (e) {
    bad++;
    console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n')[0]);
  }
};
const T0 = 1.7e12,
  DAY = 86400000;
const world = (o = {}) => {
  const life = Object.assign(newLife(T0), o.life),
    E = Object.assign(
      {
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        pitch: 0,
        form: 'ideoform',
        since: 5,
        age: 0,
        fade: 0,
        fall: 0,
        pres: 0,
        joy: 0,
        fed: 0,
        play: 0,
        playT: 0,
        swT: 0,
        mood: 'content',
        surf: 0.4,
        goal: [0.5, 0, 0],
        st: { sp: 0.3 },
        kind: 'aqua',
        burst: 0,
        alive: true,
        limbT: 9,
        limbAutoT: 0,
        limbMode: 0,
        inv: 0,
        hang: 0,
        walk: 0,
        strand: 0.3,
      },
      o.E,
    ),
    flags = [],
    forms = [],
    GW = newSwarms(),
    w = Object.assign(
      {
        S: Object.assign(
          { cube: true, life: true, rest: false, light: false, manners: true, limbs: 5, limbMode: 0, limbAuto: true, shell: { cover: 1 } },
          o.S,
        ),
        MD: newMind(),
        JS: newSpider(),
        MO: newMorph(),
        AR: newArms(),
        GW,
        rnd: Math.random,
        grains: 2000,
        floorY: () => -0.9,
        bedY: () => -0.9,
        camDir: () => [Math.PI / 2, 0],
        lqMean: 1,
        medC: 0.5,
        RM: false,
        hand: null,
        beat: 0,
        restY: -0.85,
        flag: (name) => flags.push(name),
        setForm: (f) => {
          forms.push(f);
          E.form = f;
        },
      },
      o.w,
    );
  return { E, life, w, flags, forms, GW };
};

test('tend: a stroke fills attention, gladdens it, gives a little growth, resets the fade clock and is written in its diary', () => {
  const { E, life, w, flags } = world({ life: { attended: T0 - 3 * DAY, skip: 2 } });
  life.needs.attention = 0.2;
  const xp = life.xp;
  tend(E, life, 'stroke', T0, w);
  assert.ok(life.needs.attention > 0.45 && E.joy === 1 && life.xp > xp && life.attended === T0 && life.skip === 0);
  assert.equal(life.diary[life.diary.length - 1].what, 'stroke');
  assert.deepEqual(flags.sort(), ['dirty', 'save', 'skipReset']);
  assert.ok(E.greet > 0 && w.MD.spark === 1, 'it starts at the touch and will wave back');
  const xp2 = life.xp;
  tend(E, life, 'stroke', T0 + 1000, w);
  assert.equal(life.xp, xp2, 'stroking it again at once gives no more growth');
});
test('tend: a feed charges its inner swarms, play sets it playing and ends a rest; an unknown act does nothing', () => {
  const { E, life, w, flags, GW } = world({ S: { rest: true } });
  tend(E, life, 'feed', T0, w);
  assert.ok(E.fed === 1 && Array.from(GW.charge.slice(0, GW.K)).every((c) => c === 1));
  tend(E, life, 'play', T0, w);
  assert.ok(E.play === 7 && w.S.rest === false);
  flags.length = 0;
  tend(E, life, 'scold', T0, w);
  assert.equal(flags.length, 0);
});
test('tend: asleep, a touch only stirs it: three bring it close to waking, and its needs are left alone', () => {
  const { E, life, w } = world({ E: { alive: false } }),
    before = JSON.stringify(life.needs);
  for (let i = 0; i < 2; i++) tend(E, life, 'stroke', T0, w);
  assert.ok(E.pres > 0.6 && E.pres < 0.97 && JSON.stringify(life.needs) === before);
  tend(E, life, 'stroke', T0, w);
  assert.ok(E.pres >= 0.97);
});
test('tend: needs drift and give its mood; rest ends by itself once rested; a swirled cube is company', () => {
  const W = world();
  W.life.needs.attention = 0.31;
  stepNeeds(W.E, W.life, 3600, 0, W.w);
  assert.equal(W.E.mood, 'tired', 'an hour awake tires it');
  W.w.S.rest = true;
  W.life.needs.rest = 0.99;
  stepNeeds(W.E, W.life, 0.1, 0, W.w);
  assert.ok(W.w.S.rest === false && W.flags.includes('dirty'));
  const Q = world();
  Q.life.needs.curiosity = 0.3;
  for (let i = 0; i < 150; i++) stepNeeds(Q.E, Q.life, 1 / 60, 0.6, Q.w);
  assert.ok(Q.life.needs.curiosity > 0.5 && Q.E.joy >= 0.5, 'two seconds of swirling');
  const A = world({ E: { alive: false, mood: 'content' } });
  stepNeeds(A.E, A.life, 1, 0, A.w);
  assert.equal(A.E.mood, '', 'asleep it has no mood');
});
test('tend: unattended it fades by the clock, eased in; at the end it falls asleep in the sand; shaken long enough it wakes, born anew', () => {
  const { E, life, w, flags } = world({ life: { attended: T0 - 7 * DAY } });
  let restY = stepFade(E, life, 1 / 60, T0, 0, w);
  assert.ok(E.fade > 0 && E.fade < 0.01, 'it does not jump: ' + E.fade);
  assert.ok(Math.abs(restY - -0.85) < 1e-9);
  for (let i = 0; i < 600; i++) stepFade(E, life, 1 / 60, T0, 0, w);
  assert.ok(Math.abs(E.fade - 0.5) < 0.01, 'seven of fourteen days: ' + E.fade);
  life.attended = T0 - 15 * DAY;
  for (let i = 0; i < 600 && E.alive; i++) stepFade(E, life, 1 / 60, T0, 0, w);
  assert.ok(!E.alive && !life.alive && flags.includes('save'));
  for (let i = 0; i < 300; i++) stepFade(E, life, 1 / 60, T0, 0, w);
  assert.ok(E.pres === 0 && E.y === restY && E.x === 0, 'left alone it stays asleep where the sand is');
  let woke = -1;
  for (let i = 0; i < 3000 && woke < 0; i++) {
    stepFade(E, life, 1 / 60, T0 + 5, 1, w);
    if (E.alive) woke = i / 60;
  }
  assert.ok(woke > 2, 'it takes some shaking: ' + woke.toFixed(1) + ' s');
  assert.ok(life.alive && life.born === T0 + 5 && life.attended === T0 + 5 && E.form === 'ideoform' && E.fade === 0 && E.vy > 0);
  assert.equal(stepFade(world({ S: { cube: false } }).E, life, 0, T0, 0, world({ S: { cube: false } }).w), -1.56, 'with no home it lies lower');
});
test('develop: kept well it grows a step a day, half as fast with every need empty, and not while it fades', () => {
  const grow = (o, needs) => {
    const W = world(o);
    Object.assign(W.life.needs, needs);
    const xp = W.life.xp;
    stepGrow(W.E, W.life, 86400, 0, 0, W.w);
    return W.life.xp - xp;
  };
  const full = grow({}, { attention: 1, rest: 1, curiosity: 1 }),
    empty = grow({}, { attention: 0, rest: 0, curiosity: 0 });
  assert.ok(Math.abs(full - 1) < 1e-6 && Math.abs(empty - 0.5) < 1e-6, full + ' / ' + empty);
  assert.equal(grow({ E: { fade: 0.5 } }, {}), 0);
  assert.equal(grow({ E: { alive: false } }, {}), 0);
});
test('develop: a new step sets its grains, limbs and size and tells the page; shrunk below a form or a limb use, it lets them go', () => {
  const { E, life, w, flags, forms, GW } = world({ life: { xp: 16.5 } });
  stepGrow(E, life, 0, 0, 0, w);
  const g = growthOf(17, 2000);
  assert.ok(GW.lv === 17 && GW.active === g.active && w.S.limbs === g.limbs && E.kind === '' && flags.includes('dirty'));
  flags.length = 0;
  stepGrow(E, life, 0, 0, 0, w);
  assert.equal(flags.length, 0, 'nothing new, nothing told');
  E.form = 'spider';
  w.S.limbMode = 4;
  life.xp = 2.5;
  stepGrow(E, life, 0, 0, 0, w);
  assert.ok(FORM_AT.spider > 3 && USE_AT[4] > 3);
  assert.deepEqual([forms.join(), w.S.limbMode, E.limbT], ['ideoform', 0, 0]);
});
test('develop: its limbs take the use that fits what it does, once that has held, and only uses it has grown into', () => {
  const { E, w, flags, GW } = world({ E: { y: 0.8 } });
  GW.lv = 25;
  stepLimbUse(E, 0.5, w);
  assert.equal(w.S.limbMode, 0, 'not at once');
  stepLimbUse(E, 0.5, w);
  const up = w.S.limbMode;
  assert.ok(up !== 0 && E.limbT === 0 && E.limbMode === up && flags.includes('dirty'), 'near the ceiling its limbs change: ' + up);
  const young = world({ E: { y: 0.8 } });
  young.GW.lv = 1;
  for (let i = 0; i < 10; i++) stepLimbUse(young.E, 0.5, young.w);
  assert.ok(USE_AT[young.w.S.limbMode] <= 1, 'a seed keeps to what it knows');
  const fish = world({ E: { y: 0.8, form: 'fish' } });
  fish.GW.lv = 25;
  for (let i = 0; i < 10; i++) stepLimbUse(fish.E, 0.5, fish.w);
  assert.equal(fish.w.S.limbMode, 0, 'a creature form has its own limb uses');
  const off = world({ E: { y: 0.8 }, S: { limbAuto: false } });
  off.GW.lv = 25;
  for (let i = 0; i < 10; i++) stepLimbUse(off.E, 0.5, off.w);
  assert.ok(off.w.S.limbMode === 0 && off.E.limbT > 5, 'switched off, the owner chooses');
});
test('develop: what a reverie can draw on: as an ideoform its other uses, as a creature what its limbs do in its other forms', () => {
  const { E, w, GW } = world();
  GW.lv = 4;
  const u = usesKnown(E, w.S, GW);
  assert.ok(u.length > 0 && !u.includes(0) && u.every((i) => USE_AT[i] <= 4), u.join());
  E.form = 'fish';
  GW.lv = 10;
  const c = usesKnown(E, w.S, GW);
  assert.ok(c.includes(3) && !c.includes(5) && !c.includes(4), 'a fish at step 10 knows the medusa, not yet the spider: ' + c.join());
});
test('aware: a thought that flashes through it lights one of its inner swarms; a reverie is passed on to its limbs', () => {
  const { E, w, GW } = world();
  Object.assign(GW, growthOf(12, 2000), { lv: 12 });
  think(w.MD, 1, 0, 'content', false);
  let lit = 0,
    t = 0;
  for (let i = 0; i < 400; i++) {
    t += 1 / 60;
    GW.fire.fill(0);
    stepAware(E, 1 / 60, t, w);
    if (Array.from(GW.fire).some((v) => v > 0.89)) lit++;
  }
  assert.ok(lit > 0, 'a swarm was lit on ' + lit + ' frames');
  assert.ok(E.pondered === false && 'rev' in E);
});
test('aware: in a blob form its arms act for themselves; in a creature form they do not, and nothing draws the body', () => {
  const blob = world({ E: { form: 'amoeba' } });
  let t = 0,
    busy = 0;
  for (let i = 0; i < 1500; i++) {
    t += 1 / 60;
    stepAware(blob.E, 1 / 60, t, blob.w);
    busy = Math.max(busy, blob.w.AR.busy);
  }
  assert.ok(blob.E.arms && busy >= 1, 'arms busy at once, at most: ' + busy);
  blob.E.form = 'fish';
  blob.w.AR.lead[0] = 0.5;
  stepAware(blob.E, 1 / 60, t, blob.w);
  assert.ok(blob.E.arms === null && blob.w.AR.busy === 0 && blob.w.AR.lead[0] === 0);
  const ideo = world({ S: { limbMode: 2 } });
  stepAware(ideo.E, 1 / 60, 1, ideo.w);
  assert.ok(ideo.E.arms, 'an ideoform with feelers, stalks or arms has them too');
  const gone = world({ E: { alive: false, form: 'amoeba' } });
  stepAware(gone.E, 1 / 60, 1, gone.w);
  assert.equal(gone.E.arms, null);
});
const bodyOf = (o = {}) => {
  const W = world(o),
    N = 1500,
    B = {
      SK: newSkeleton(),
      WS: newSkeleton(),
      CH: newChains(),
      SP: newSpine(),
      TRo: new Float32Array(JOINTS * 3),
      PL: newPlates(),
    PF: newSheet(48, 32),
    seed: 5,
      EN: {},
      FLD: makeField(N, 99),
      n: N,
      eD: new Float32Array(N * 4),
      eP: new Float32Array(N),
    };
  Object.assign(W.GW, growthOf(o.lv || 16, N), { lv: o.lv || 16 });
  W.w.S.limbs = W.GW.limbs;
  let t = 0;
  W.B = B;
  W.run = (secs, each) => {
    for (let i = 0; i < secs * 60; i++) {
      t += 1 / 60;
      stepMorph(W.w.MO, 1 / 60, { mood: W.E.mood, slow: false });
      W.w.beat = W.w.MO.beat;
      stepLimbs(1 / 60, W.w.S.limbs, W.E.form, W.E, W.E.limbT);
      stepBody(B, W.E, 1 / 60, t, W.w);
      if (each) each();
    }
  };
  return W;
};
const reach = (W) => {
  let m = 0,
    k = 0;
  for (let i = 0; i < W.B.n; i++)
    if (W.B.FLD.st[i] === BOUND) {
      m += Math.hypot(W.B.eD[i * 4] - W.E.x, W.B.eD[i * 4 + 1] - W.E.y, W.B.eD[i * 4 + 2] - W.E.z);
      k++;
    }
  return k ? m / k : 0;
};
test('body: its grains gather round its skeleton where it is, and what the page draws is filled in', () => {
  const W = bodyOf({ E: { form: 'fish', x: 0.2, y: 0.1, z: -0.1 } });
  W.run(10);
  assert.ok(W.B.FLD.bound > W.GW.active * 0.7, W.B.FLD.bound + ' of ' + W.GW.active);
  assert.ok(reach(W) < 0.5 && W.B.WS.n > 5, 'they are about it: ' + reach(W).toFixed(2));
  for (let i = 0; i < W.B.n * 4; i++) assert.ok(Number.isFinite(W.B.eD[i]));
  assert.ok(W.B.EN.glow > 0 && W.B.EN.push > 0 && W.B.EN.white < 0.3 && W.E.burst === 0);
  assert.ok(
    Array.from(W.B.eP).some((v) => v > 0.3),
    'a grown creature has patches of shell',
  );
});
test('body: a change of form loosens it, then it gathers again; a blob form and a light-form have no shell', () => {
  const W = bodyOf({ E: { form: 'fish' } });
  W.run(10);
  const tight = reach(W);
  W.E.form = 'medusa';
  W.E.burst = 40;
  startMorph(W.w.MO);
  let loose = 0;
  W.run(1.5, () => (loose = Math.max(loose, reach(W))));
  assert.ok(loose > tight * 1.05, 'looser during the change: ' + loose.toFixed(3) + ' against ' + tight.toFixed(3));
  W.run(8);
  assert.ok(reach(W) < loose);
  W.E.form = 'orb';
  W.run(4);
  assert.ok(
    Array.from(W.B.eP).every((v) => v < 0.05),
    'no shell on a blob form',
  );
  const G = bodyOf({ E: { form: 'fish' }, S: { light: true } });
  G.run(6);
  assert.ok(G.E.ghost > 0.9 && G.B.EN.wh > 0.3 && Array.from(G.B.eP).every((v) => v < 0.05), 'a light-form is pale and bare');
});
test('body: fading it turns white and spreads; fallen apart no grain is on it and it lies where it rests', () => {
  const W = bodyOf({ E: { form: 'aurora', fade: 0.6 } });
  W.run(8);
  assert.ok(W.B.EN.white > 0.9);
  const F = bodyOf({ E: { form: 'fish' } });
  F.run(8);
  const near = reach(F);
  F.E.fade = 0.9;
  F.run(6);
  assert.ok(reach(F) > near * 1.2 || F.B.FLD.bound < F.GW.active * 0.6, 'it comes apart');
  F.E.alive = false;
  F.run(14);
  assert.ok(F.B.FLD.bound < 20 && F.E.fall > 0.99 && F.B.EN.push === 0, 'bound: ' + F.B.FLD.bound);
});
test('body: its gaze turns the skeleton, not where it is; without its manners the turn is smooth', () => {
  const head = (look) => {
    const W = bodyOf({ E: { form: 'spider' }, S: { manners: false } });
    if (look) ((W.w.MD.gaze = 1), (W.w.MD.yawTo = 1));
    const seen = [];
    W.run(1, () => seen.push(W.E.gz));
    return { at: [W.B.WS.a[0], W.B.WS.a[2]], E: W.E, seen };
  };
  const a = head(false),
    b = head(true);
  assert.ok(Math.abs(b.E.gz - 0.85) < 0.02 && a.E.gz === 0, 'it looks most of the way: ' + b.E.gz);
  assert.ok(b.seen[0] < 0.1 && b.seen[10] > b.seen[0], 'eased, not snapped');
  assert.ok(Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1]) > 0.005, 'the skeleton is turned');
  assert.deepEqual([b.E.x, b.E.y, b.E.z, b.E.yaw], [a.E.x, a.E.y, a.E.z, a.E.yaw]);
});
console.log('\n' + (n - bad) + '/' + n + ' passed');
process.exit(bad ? 1 : 0);
