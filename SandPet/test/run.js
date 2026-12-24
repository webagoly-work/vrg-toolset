// node SandPet/test/run.js : the modules' own tests, plain node, no dependencies. Exit 1 on a failure.
import assert from 'node:assert/strict';
import { sm, clamp } from '../src/modules/util.js';
import { FORMS, NAMES, SPEED, INCORP, isIncorp, FEEL, DOING, ghostly } from '../src/modules/forms.js';
import { tA, tD, limbBase, LIMB, NP, LC, LF, LA, tP, limbTarget, stepLimbs, limbPt, USES, useFor } from '../src/modules/limbs.js';
import { MAXLV, FORM_AT, USE_AT, levelOf, tierOf, growthOf, newSwarms, stepSwarms } from '../src/modules/growth.js';
import {
  MAXB,
  newSkeleton,
  addBone,
  buildSkeleton,
  toWorld,
  JOINTS,
  newSpine,
  stepSpine,
  bendAlong,
  setAnatomy,
  setLimbs,
  hasAnatomy,
} from '../src/modules/skeleton.js';
import { REST, FALL, BOUND, makeField, stepField } from '../src/modules/field.js';
import { THINK, REMEMBERS, newMind, think, forget, startle, stepMind } from '../src/modules/mind.js';
import {
  TOOLS,
  NODE_MAX,
  markWidth,
  toAnatomy,
  traitsOf,
  limbsOf,
  limbRoots,
  growNode,
  addNode,
  toggleLine,
  removeNode,
  nodeAt,
  fromSkeleton,
  packAnatomy,
  readAnatomy,
} from '../src/modules/anatomy.js';
import { newSpider, stepSpider, MANNERS, mannersOf } from '../src/modules/spider.js';
import { BEATS, HEART, newMorph, startMorph, stepMorph } from '../src/modules/morph.js';
import { SHELL_AT, shellOf, plateWant, newPlates, stepPlates } from '../src/modules/plates.js';
import { PHI, newGrains, fillGrains, stepGrains, kickGrains, toHeight, overlap } from '../src/modules/grains.js';
import { FIELDS, KEYS, GROUPS, PRESETS, newMatter, derive, mixMatter, describe, packMatter, readMatter } from '../src/modules/matter.js';
import { DRIFT, REACH, PROBE, CURL, ARMED, ARM_NAMES, newArms, stepArms } from '../src/modules/arms.js';
import { NODES, nodeS, newChains, firmOf, swayLimbs } from '../src/modules/chain.js';
import { NEEDS, newNeeds, driftNeeds, care, moodOf, growthRate, MOOD, CARE } from '../src/modules/needs.js';
import { FORMAT, VERSION, FADE_DAYS, DAY, newLife, fadeOf, stageOf, dumpLife, readLife, awayText, note } from '../src/modules/life.js';
import { build, MODULES } from '../build.js';
import fs from 'node:fs';
let n = 0,
  bad = 0;
const test = (name, fn) => {
  n++;
  try {
    fn();
    console.log('ok   ' + name);
  } catch (e) {
    bad++;
    console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n')[0]);
  }
};
const fin = (a) => a.every(Number.isFinite),
  T0 = 1.8e12;

test('util: smoothstep and clamp', () => {
  assert.equal(sm(0, 1, -1), 0);
  assert.equal(sm(0, 1, 2), 1);
  assert.equal(sm(0, 1, 0.5), 0.5);
  assert.equal(clamp(5, 0, 1), 1);
});

test('forms: every form has a name and a speed', () => {
  for (const f of FORMS) assert.ok(NAMES[f] && SPEED[f] > 0, f);
});
test('forms: two families; every form says how it holds its grains', () => {
  assert.equal(INCORP.length, 7);
  for (const f of INCORP) assert.ok(FORMS.includes(f) && isIncorp(f), f);
  assert.ok(!isIncorp('fish') && !isIncorp('ideoform'));
  for (const f of FORMS) {
    const e = FEEL[f];
    assert.ok(e && e.pull > 0 && e.pull <= 1 && e.white >= 0 && e.white <= 1 && e.dark >= 0 && e.dark <= 1 && DOING[f], f);
    if (!isIncorp(f)) assert.deepEqual([e.pull, e.white, e.dark, e.mist], [1, 0, 0, 0], f + ' is solid');
  }
  assert.ok(FEEL.storm.dark > 0.5 && FEEL.aurora.white > 0.5, 'the storm is smoke, the vapour is pale');
  for (const f of INCORP) assert.ok(FORM_AT[f] < FORM_AT.fish, f + ' comes before any creature');
});
test('forms: the light-form swells, loosens and pales a creature; at 0 it changes nothing', () => {
  const a = ghostly(FEEL.fish, 0),
    b = ghostly(FEEL.fish, 1);
  assert.deepEqual([a.pull, a.white, a.swell, a.mist], [1, 0, 1, 0]);
  assert.ok(b.pull < 0.6 && b.white > 0.8 && b.swell > 1.3 && b.mist > 1);
  assert.equal(ghostly(FEEL.storm, 1).dark, 0);
});
test('skeleton: the blob forms move by themselves: the same form a moment later is another shape', () => {
  const c = { hang: 0, strand: 0.3, walk: 0, limbMode: 0 },
    W = Object.assign(newSwarms(), growthOf(7, 8192)),
    K = newSkeleton();
  for (const f of INCORP) {
    if (f === 'aurora') continue;
    for (let i = 0; i < 40; i++) stepLimbs(0.05, 4, f, c, 9);
    buildSkeleton(K, f, 4, 1, 0, W);
    const a = [...K.b.slice(0, 12), ...K.ra.slice(0, 4)];
    buildSkeleton(K, f, 4, 2.3, 0, W);
    const b = [...K.b.slice(0, 12), ...K.ra.slice(0, 4)];
    assert.ok(
      a.some((x, i) => Math.abs(x - b[i]) > 0.005),
      f + ' is alive',
    );
    assert.ok(fin(b), f);
  }
});

test('limbs: ten uses, each with eighteen finite numbers and a name', () => {
  assert.equal(LIMB.length, 10);
  for (const m of LIMB) {
    assert.equal(m[2].length, NP);
    assert.ok(fin(m[2]) && m[0] && m[1]);
  }
  assert.equal(USE_AT.length, LIMB.length);
});
test('limbs: every form gives every limb a target, for 3 to 9 limbs', () => {
  const c = { hang: 0, strand: 0.3, walk: 1, limbMode: 3 };
  for (const f of FORMS)
    for (let L = 3; L <= 9; L++)
      for (let j = 0; j < L; j++) {
        limbTarget(f, j, L, c);
        assert.ok(fin(tP) && tP.length === NP, f + ' ' + j);
        assert.ok(tP[0] > 0, f + ' limb has no length');
      }
  for (const f of FORMS) if (f !== 'ideoform') assert.ok(USES[f], f + ' has no limb use name');
});
test('limbs: a limb eases to its target without a jump, one limb after another', () => {
  const c = { hang: 0, strand: 0.3, walk: 0, limbMode: 0 };
  for (let i = 0; i < 400; i++) stepLimbs(0.016, 5, 'ideoform', c, 9);
  const before = LC[0][0],
    last = LC[4][0];
  assert.ok(Math.abs(before - LIMB[0][2][0]) < 1e-3);
  c.limbMode = 6;
  stepLimbs(0.016, 5, 'ideoform', c, 0);
  assert.ok(Math.abs(LC[0][0] - before) < 0.03, 'first step is small');
  assert.equal(LC[4][0], last, 'the last limb has not started yet');
  for (let i = 0; i < 400; i++) stepLimbs(0.016, 5, 'ideoform', c, 9);
  assert.ok(Math.abs(LC[4][0] - LIMB[6][2][0]) < 1e-3, 'it arrives');
});
test('limbs: frames are unit and square; points are finite; the root is where the form put it', () => {
  const c = { hang: 0, strand: 0.3, walk: 1, limbMode: 0 },
    Q = [0, 0, 0];
  for (const f of FORMS) {
    for (let i = 0; i < 300; i++) stepLimbs(0.016, 7, f, c, 9);
    for (let j = 0; j < 7; j++) {
      const o = j * 9,
        d = [LF[o], LF[o + 1], LF[o + 2]],
        u = [LF[o + 3], LF[o + 4], LF[o + 5]],
        v = [LF[o + 6], LF[o + 7], LF[o + 8]];
      assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-3 && Math.abs(Math.hypot(...u) - 1) < 1e-3 && Math.abs(Math.hypot(...v) - 1) < 1e-3, f);
      assert.ok(Math.abs(d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) < 1e-3, f);
      limbPt(j, 0, 0, 0, 0, 0.5, 1.3, Q);
      assert.ok(Math.hypot(Q[0] - LA[j * 3], Q[1] - LA[j * 3 + 1], Q[2] - LA[j * 3 + 2]) < 1e-6, f + ' root');
      limbPt(j, 1, 0.3, 0.3, 0.3, 0.9, 2.1, Q);
      assert.ok(fin(Q) && Math.hypot(...Q) < 2, f + ' tip');
    }
  }
});
test('limbs: the hanging spider turns one limb into a web strand of the asked length', () => {
  const c = { hang: 1, strand: 0.5, walk: 0, limbMode: 0 };
  limbTarget('spider', 0, 6, c);
  assert.equal(tP[0], 0.5);
  assert.ok(tP[1] < 0.005);
});

test('growth: levels, tiers and the unlock tables', () => {
  assert.equal(levelOf(0), 1);
  assert.equal(levelOf(-3), 1);
  assert.equal(levelOf(7.9), 8);
  assert.equal(levelOf(99), MAXLV);
  assert.equal(tierOf(1), 'Seed');
  assert.equal(tierOf(3), 'Sigil');
  assert.equal(tierOf(8), 'Servitor');
  assert.equal(tierOf(19), 'Egregore');
  for (const f of FORMS) assert.ok(FORM_AT[f] >= 1 && FORM_AT[f] <= MAXLV, f);
  assert.equal(FORM_AT.ideoform, 1);
  assert.equal(USE_AT[0], 1, 'hair is there from the start');
});
test('growth: every step only adds (grains, size, limbs, swarms), within limits', () => {
  let p = growthOf(1, 8192);
  assert.equal(p.limbs, 3);
  assert.equal(p.K, 1);
  for (let l = 2; l <= MAXLV; l++) {
    const g = growthOf(l, 8192);
    for (const k of ['active', 'scale', 'limbs', 'K', 'org', 'mem']) assert.ok(g[k] >= p[k], k + ' shrinks at step ' + l);
    p = g;
  }
  assert.equal(p.active, 8192);
  assert.equal(p.limbs, 9);
  assert.equal(p.K, 9);
  assert.ok(p.scale <= 1 && p.org < 1 && p.mem <= 0.3);
});
test('swarms: they fire, pass it on, and stay silent when it sleeps', () => {
  const W = Object.assign(newSwarms(), growthOf(20, 8192));
  let fired = 0;
  for (let i = 0; i < 3000; i++) fired += stepSwarms(W, 0.016, i * 0.016, 0, true);
  assert.ok(fired > 10, 'fired ' + fired);
  assert.ok(fin([...W.cc]) && [...W.fire].every((x) => x >= 0 && x <= 1));
  const Z = Object.assign(newSwarms(), growthOf(20, 8192));
  let z = 0;
  for (let i = 0; i < 3000; i++) z += stepSwarms(Z, 0.016, i * 0.016, 1, false);
  assert.equal(z, 0);
});
// ---- the skeleton and the field
const count = (F) => {
  const c = [0, 0, 0];
  for (let i = 0; i < F.n; i++) c[F.st[i]]++;
  return c;
};
const OPT = (o) =>
  Object.assign({ k: 70, noise: 0.3, orbit: 1.5, target: 0, shed: 0, rate: 4000, intake: 4, floor: () => -1.6, wall: 0, ceil: 0.975, surf: -9 }, o);
test('skeleton: every form at every limb count gives finite bones with weight, within the limit', () => {
  const c = { hang: 0, strand: 0.3, walk: 1, limbMode: 5 },
    W = Object.assign(newSwarms(), growthOf(25, 8192)),
    K = newSkeleton();
  stepSwarms(W, 0.016, 1, 0, true);
  for (const f of FORMS)
    for (let L = 3; L <= 9; L++) {
      for (let i = 0; i < 60; i++) stepLimbs(0.05, L, f, c, 9);
      buildSkeleton(K, f, L, 2.5, 0.3, W);
      assert.ok(K.n > L * 6 && K.n <= MAXB, f + ' ' + K.n);
      for (let i = 0; i < K.n; i++) {
        assert.ok(K.w[i] > 0 && K.ra[i] > 0 && K.rb[i] > 0, f + ' bone ' + i);
        assert.ok(fin([...K.a.slice(i * 3, i * 3 + 3), ...K.b.slice(i * 3, i * 3 + 3)]), f);
      }
      const kinds = new Set(K.kind.slice(0, K.n));
      assert.ok(kinds.has(0) && kinds.has(1) && kinds.has(2 + 8), f + ' has body, limbs and nine swarms');
    }
});
test('skeleton: a seed has no swarm bones; a wing gets ribs', () => {
  const c = { hang: 0, strand: 0.3, walk: 0, limbMode: 0 },
    K = newSkeleton(),
    W = Object.assign(newSwarms(), growthOf(1, 8192));
  for (let i = 0; i < 60; i++) stepLimbs(0.05, 3, 'ideoform', c, 9);
  buildSkeleton(K, 'ideoform', 3, 0, 0, W);
  assert.ok([...K.kind.slice(0, K.n)].every((k) => k < 2));
  const plain = K.n;
  for (let i = 0; i < 60; i++) stepLimbs(0.05, 3, 'bat', c, 9);
  buildSkeleton(K, 'bat', 3, 0, 0, W);
  assert.ok(K.n > plain + 6, 'ribs');
});
test('skeleton: into the world, with bone speeds from the last frame and none after a change of form', () => {
  const K = newSkeleton(),
    Wd = newSkeleton();
  addBone(K, 0, 0, 0, 1, 0, 0, 0.1, 0.1, 0, 1);
  K.sig = 'a';
  toWorld(K, Wd, 1, 2, 3, 0, 0, 2, 0, 1, 0.1);
  assert.deepEqual([...Wd.a.slice(0, 3)], [1, 2, 3]);
  assert.deepEqual([...Wd.b.slice(0, 3)], [3, 2, 3]);
  assert.ok(Math.abs(Wd.ra[0] - 0.2) < 1e-6);
  assert.equal(Wd.va[0], 0);
  toWorld(K, Wd, 2, 2, 3, 0, 0, 2, 0, 1, 0.1);
  assert.ok(Math.abs(Wd.va[0] - 10) < 1e-4, 'speed');
  K.sig = 'b';
  toWorld(K, Wd, 9, 9, 9, 0, 0, 2, 1, 1, 0.1);
  assert.equal(Wd.va[0], 0);
  toWorld(K, Wd, 0, 0, 0, Math.PI / 2, 0, 1, 0, 1, 0.1);
  assert.ok(Math.abs(Wd.b[0]) < 1e-6 && Math.abs(Wd.b[2] - 1) < 1e-6, 'yaw turns +x to +z');
});
test('field: grains come from the sand, gather round the bones and stay; the count never changes', () => {
  const F = makeField(2000, 5),
    K = newSkeleton(),
    Wd = newSkeleton();
  addBone(K, -0.3, 0, 0, 0.3, 0, 0, 0.08, 0.08, 0, 1);
  addBone(K, 0, 0.4, 0, 0, 0.4, 0, 0.1, 0.1, 2, 1);
  K.sig = 't';
  assert.deepEqual(count(F), [2000, 0, 0]);
  for (let i = 0; i < 500; i++) {
    toWorld(K, Wd, 0, 0, 0, 0, 0, 1, 0, 1, 0.016);
    stepField(F, Wd, 0.016, i * 0.016, OPT({ target: 1200 }));
  }
  const c = count(F);
  assert.equal(c[0] + c[1] + c[2], 2000);
  assert.ok(Math.abs(F.bound - 1200) <= 2, 'bound ' + F.bound);
  assert.ok(fin([...F.p]));
  let near = 0,
    sw = 0;
  for (let i = 0; i < F.n; i++)
    if (F.st[i] === BOUND) {
      const x = F.p[i * 3],
        y = F.p[i * 3 + 1],
        z = F.p[i * 3 + 2],
        d1 = Math.hypot(Math.max(0, Math.abs(x) - 0.3), y, z),
        d2 = Math.hypot(x, y - 0.4, z);
      if (Math.min(d1, d2) < 0.25) near++;
      if (F.kind[i] === 2) sw++;
    }
  assert.ok(near > 1150, 'near the bones: ' + near);
  assert.ok(sw > 200 && sw < 1000, 'both bones hold grains by weight: ' + sw);
});
test('field: a moving body sheds grains and takes new ones; a body told to hold none lets all go', () => {
  const F = makeField(1500, 7),
    K = newSkeleton(),
    Wd = newSkeleton();
  addBone(K, 0, 0, 0, 0, 0, 0, 0.12, 0.12, 0, 1);
  K.sig = 't';
  let shed = 0,
    took = 0;
  for (let i = 0; i < 300; i++) {
    toWorld(K, Wd, 0, 0, 0, 0, 0, 1, 0, 1, 0.016);
    stepField(F, Wd, 0.016, i * 0.016, OPT({ target: 800 }));
  }
  for (let i = 0; i < 300; i++) {
    toWorld(K, Wd, Math.sin(i * 0.02) * 0.5, 0, 0, 0, 0, 1, 0, 1, 0.016);
    const r = stepField(F, Wd, 0.016, 5 + i * 0.016, OPT({ target: 800, shed: 0.4 }));
    shed += r.shed;
    took += r.took;
  }
  assert.ok(shed > 80 && took > 80, 'shed ' + shed + ', took ' + took);
  assert.ok(F.bound > 700, 'still whole: ' + F.bound);
  for (let i = 0; i < 400; i++) stepField(F, Wd, 0.016, 10 + i * 0.016, OPT({ target: 0 }));
  const c = count(F);
  assert.equal(c[2], 0);
  assert.ok(c[0] > 1400, 'they lie in the sand again: ' + c);
});
test('field: a weak pull lets the body spread; another form drops no grain', () => {
  const mk = (k) => {
    const F = makeField(1000, 3),
      K = newSkeleton(),
      Wd = newSkeleton();
    addBone(K, 0, 0, 0, 0, 0, 0, 0.1, 0.1, 0, 1);
    K.sig = 't';
    for (let i = 0; i < 400; i++) {
      toWorld(K, Wd, 0, 0, 0, 0, 0, 1, 0, 1, 0.016);
      stepField(F, Wd, 0.016, i * 0.016, OPT({ target: 800, k, noise: 1.5 }));
    }
    let s = 0,
      m = 0;
    for (let i = 0; i < F.n; i++)
      if (F.st[i] === BOUND) {
        s += Math.hypot(F.p[i * 3], F.p[i * 3 + 1], F.p[i * 3 + 2]);
        m++;
      }
    return { F, K, Wd, spread: s / m };
  };
  const tight = mk(70),
    loose = mk(6);
  assert.ok(loose.spread > tight.spread * 1.15, 'loose ' + loose.spread.toFixed(3) + ' tight ' + tight.spread.toFixed(3));
  const { F, K, Wd } = tight,
    before = F.bound;
  K.a[0] = K.b[0] = 2;
  K.sig = 'other';
  toWorld(K, Wd, 0, 0, 0, 0, 0, 1, 0, 1, 0.016);
  const r = stepField(F, Wd, 0.016, 9, OPT({ target: 800 }));
  assert.equal(r.shed, 0);
  assert.equal(F.bound, before);
});

test('field: new grains condense near the body, most of them closest, and never as a batch', () => {
  const F = makeField(6000, 11),
    K = newSkeleton(),
    Wd = newSkeleton();
  addBone(K, 0, 0, 0, 0, 0, 0, 0.1, 0.1, 0, 1);
  K.sig = 't';
  toWorld(K, Wd, 0, 0, 0, 0, 0, 1, 0, 1, 0.016);
  const bins = [0, 0, 0, 0],
    per = [];
  let far = 0;
  for (let i = 0; i < 240; i++) {
    const was = F.st.slice();
    const r = stepField(F, Wd, 0.016, i * 0.016, OPT({ target: 4000, k: 0, noise: 0, orbit: 0, intake: 1, beat: i % 50 < 8 ? 1 : 0, aura: 0.2 }));
    per.push(r.took);
    for (let g = 0; g < F.n; g++)
      if (was[g] === REST && F.st[g] === BOUND) {
        const d = Math.hypot(F.p[g * 3], F.p[g * 3 + 1], F.p[g * 3 + 2]) - 0.1;
        if (d > 0.25) far++;
        bins[Math.min(3, Math.floor(Math.max(0, d) / 0.05))]++;
      }
  }
  assert.ok(bins[0] > bins[1] && bins[1] > bins[2] && bins[2] > bins[3], 'falls off with distance: ' + bins);
  assert.equal(far, 0, 'none beyond the aura');
  const total = per.reduce((a, b) => a + b, 0),
    most = Math.max(...per),
    on = per.filter((x, i) => i % 50 < 8).reduce((a, b) => a + b, 0) / ((240 * 8) / 50),
    off = per.filter((x, i) => i % 50 >= 8).reduce((a, b) => a + b, 0) / ((240 * 42) / 50);
  assert.ok(total > 300 && total < 4000, 'slowly: ' + total);
  assert.ok(most < total * 0.08, 'no batch: ' + most + ' of ' + total);
  assert.ok(on > off * 2, 'more on the beat: ' + on.toFixed(1) + ' against ' + off.toFixed(1));
});
test('field: grains spread along a bone, not in beads', () => {
  const F = makeField(3000, 4),
    K = newSkeleton(),
    Wd = newSkeleton();
  addBone(K, -0.5, 0, 0, 0.5, 0, 0, 0.03, 0.03, 1, 1);
  K.sig = 't';
  for (let i = 0; i < 500; i++) {
    toWorld(K, Wd, 0, 0, 0, 0, 0, 1, 0, 1, 0.016);
    stepField(F, Wd, 0.016, i * 0.016, OPT({ target: 2000 }));
  }
  const b = new Array(10).fill(0);
  for (let i = 0; i < F.n; i++) if (F.st[i] === BOUND) b[Math.max(0, Math.min(9, Math.floor((F.p[i * 3] + 0.5) * 10)))]++;
  assert.ok(Math.min(...b) > Math.max(...b) * 0.5, 'even along the bone: ' + b);
});

// ---- matter
test('matter: the default record gives the bed exactly the numbers it was first written with', () => {
  const q = derive(newMatter('sand'));
  for (const [k, v] of Object.entries({
    mu: 0.6,
    yield: 0,
    carry: 0.992,
    drag: 0,
    g: 1,
    loosen: 1,
    decay: 0.985,
    alive: 0,
    size: 1,
    clump: 0,
    terrace: 0,
    dust: 0,
  }))
    assert.ok(Math.abs(q[k] - v) < 1e-9, k + ' ' + q[k]);
});
test('matter: the qualities act on each other', () => {
  const m = newMatter('sand');
  m.cohesion = 0.6;
  const at = (w) => derive({ ...m, wet: w });
  assert.ok(at(0.5).yield > at(0).yield * 2 && at(0.5).yield > at(1).yield * 2, 'it clings most when damp');
  assert.ok(at(1).mu < at(0.3).mu * 0.6, 'soaked, it slides');
  const cr = derive({ ...m, crust: 1, wet: 0 }),
    wetCr = derive({ ...m, crust: 1, wet: 1 });
  assert.ok(cr.yield > wetCr.yield + 1 && cr.brk > 0.9, 'a crust holds dry and gives way once broken');
  assert.ok(derive({ ...m, viscosity: 1 }).carry < 0.8 && derive({ ...m, viscosity: 1 }).drag > 0.8, 'thick fluid drags');
  assert.ok(derive({ ...m, dust: 1, wet: 1 }).dust < 0.25, 'wet matter raises no dust');
});
test('matter: every consistency is a whole record, they differ, and each stays within bounds', () => {
  const seen = new Set();
  for (const id in PRESETS) {
    const m = PRESETS[id],
      q = derive(m);
    for (const k of KEYS) assert.ok(m[k] >= 0 && m[k] <= 1, id + '.' + k);
    assert.ok(q.carry > 0.75 && q.carry < 1 && q.mu > 0 && q.decay < 1 && q.size > 0, id);
    assert.equal(m.tint.length, 3);
    assert.ok(describe(m).length > 8);
    seen.add(KEYS.map((k) => m[k]).join());
  }
  assert.equal(seen.size, Object.keys(PRESETS).length);
  assert.ok(Object.keys(PRESETS).length >= 18);
  assert.equal(FIELDS.length, KEYS.length);
  for (const f of FIELDS) assert.ok(GROUPS[f[2]], f[0]);
});
test('matter: a record goes out as text and comes back; an unknown format is refused; a mix lies between', () => {
  const m = newMatter('mud'),
    t = JSON.parse(JSON.stringify(packMatter(m))),
    b = readMatter(t);
  assert.equal(t.format, 'vrg-sandpet-matter');
  for (const k of KEYS) assert.ok(Math.abs(b[k] - m[k]) < 1e-3, k);
  assert.equal(b.name, 'Wet mud');
  assert.equal(readMatter({ ...t, version: 2 }), null);
  assert.equal(readMatter({ ...t, format: 'x' }), null);
  assert.equal(readMatter(null), null);
  assert.equal(readMatter({ ...t, friction: 7 }).friction, 1);
  const x = mixMatter(newMatter('sand'), newMatter('honey'), 0.5);
  assert.ok(Math.abs(x.viscosity - 0.5) < 1e-9 && x.tint[0] > 0.8 && x.tint[0] < 0.86);
});

test('grains: as a true fluid they level, come to rest, keep their room, and stay sound at a slow frame rate', () => {
  let sd = 11;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    pool = (c, dt, steps) => {
      sd = 11;
      const G = fillGrains(newGrains(1200), 0.25, 0.2, rnd);
      for (let i = 0; i < steps; i++) {
        const a = i < steps * 0.3 ? 0.6 : 0;
        stepGrains(G, dt, { g: [6 * Math.sin(a), -6 * Math.cos(a), 0], keep: 0.6, mu: 0, ...c });
      }
      const top = new Float32Array(64).fill(-1);
      let bad = 0,
        cm = 0;
      for (let i = 0; i < G.n; i++) {
        const o = i * 3;
        for (let k = 0; k < 3; k++) if (!Number.isFinite(G.p[o + k]) || Math.abs(G.p[o + k]) > 1) bad++;
        cm += G.p[o] / G.n;
        const c = Math.min(7, Math.floor((G.p[o] + 1) * 4)) + 8 * Math.min(7, Math.floor((G.p[o + 2] + 1) * 4));
        top[c] = Math.max(top[c], G.p[o + 1] + G.r[i]);
      }
      let m = 0,
        v = 0;
      for (const y of top) m += y / 64;
      for (const y of top) v += (y - m) ** 2 / 64;
      return { level: m + 1, rough: Math.sqrt(v), moving: G.moving, bad, cm };
    },
    balls = pool({}, 1 / 60, 400),
    fluid = pool({ fluid: 1, visc: 0.3 }, 1 / 60, 400),
    slow = pool({ fluid: 1, visc: 0.3 }, 0.05, 160);
  assert.equal(fluid.bad + slow.bad, 0, 'no grain leaves the glass or goes wrong');
  assert.ok(Math.abs(fluid.cm) < 0.06, 'it has run back level after the tilt: ' + fluid.cm.toFixed(3));
  assert.ok(
    fluid.rough < balls.rough,
    'its surface is smoother than slippery balls: ' + fluid.rough.toFixed(3) + ' against ' + balls.rough.toFixed(3),
  );
  assert.ok(fluid.moving < 0.02, 'it comes to rest');
  assert.ok(
    Math.abs(fluid.level - balls.level) < 0.12 * balls.level,
    'it takes about the same room: ' + fluid.level.toFixed(3) + ' against ' + balls.level.toFixed(3),
  );
  assert.ok(slow.level > 0.3 && slow.moving < 0.05, 'and holds at 20 frames a second');
  // a drop with no weight on it stays whole
  const G = newGrains(250);
  let k = 0;
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 4; y++)
      for (let z = 0; z < 4 && k < 250; z++, k++)
        (G.p.set([(x - 7.5) * 0.072, (y - 1.5) * 0.072, (z - 1.5) * 0.072], k * 3), (G.rb[k] = G.r[k] = 0.035));
  G.n = k;
  for (let i = 0; i < 500; i++) stepGrains(G, 1 / 60, { g: [0, 0, 0], keep: 0.6, mu: 0, fluid: 1, visc: 0.3 });
  let far = 0;
  for (let i = 0; i < G.n; i++) far = Math.max(far, Math.abs(G.p[i * 3]), Math.abs(G.p[i * 3 + 1]) * 3);
  assert.ok(far < 0.7, 'a drop does not fly apart: ' + far.toFixed(2));
});

// ---- the manners of a jumping spider
test('spider: it looks in jerks: it holds, snaps part of the way, and holds again', () => {
  const J = newSpider();
  let sd = 5;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    seen = [0];
  for (let i = 0; i < 90; i++) {
    stepSpider(J, 1 / 60, i / 60, { on: true, form: 'spider', busy: true, mood: 'content', L: 4, wantY: 1, wantP: 0, rnd });
    seen.push(J.gy);
  }
  assert.ok(Math.abs(J.gy - 1) < 0.08, 'it gets there: ' + J.gy.toFixed(2));
  assert.ok(J.count.saccade >= 2 && J.count.saccade <= 4, 'in two or three steps: ' + J.count.saccade);
  let stillFrames = 0,
    fast = 0;
  for (let i = 1; i < seen.length; i++) {
    const d = Math.abs(seen[i] - seen[i - 1]);
    if (d < 0.002) stillFrames++;
    if (d > 0.1) fast++;
  }
  assert.ok(stillFrames > 50 && fast >= 2, 'mostly still, with a few quick snaps: ' + stillFrames + ' still, ' + fast + ' fast');
});
test('spider: a hand that moves near it is watched; one that stays is waved at, then pounced on; one that rushes in makes it start back', () => {
  let sd = 9;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    J = newSpider(),
    said = new Set();
  let hops = 0,
    lifted = 0,
    froze = 0,
    tilted = 0;
  for (let i = 0; i < 60 * 9; i++) {
    stepSpider(J, 1 / 60, i / 60, {
      on: true,
      form: 'spider',
      busy: false,
      mood: 'content',
      L: 6,
      front: [2, 3],
      hand: { y: 0.6, p: 0.1, d: 0.5, v: 0 },
      rnd,
    });
    if (J.doing) said.add(J.doing);
    if (J.hop) hops++;
    lifted = Math.max(lifted, J.lift[2], J.lift[3]);
    if (J.freeze) froze++;
    tilted = Math.max(tilted, Math.abs(J.tilt));
    assert.equal(J.lift[0], 0, 'only its front pair is raised');
  }
  assert.ok(Math.abs(J.gy - 0.6) < 0.1, 'its gaze is on the hand');
  assert.ok(
    said.has('watching your hand') && said.has('waving at your hand') && said.has('crouching') && said.has('about to pounce') && said.has('pouncing'),
    [...said].join(', '),
  );
  assert.ok(hops >= 1 && hops <= 3, 'it pounces, and not over and over: ' + hops);
  assert.ok(lifted > 0.6 && froze > 30 && tilted > 0.3, 'front pair up, a stand-still before the jump, a cocked head');
  const K = newSpider();
  let back = 0;
  for (let i = 0; i < 60; i++) {
    const d = Math.max(0.1, 1 - i * 0.04);
    stepSpider(K, 1 / 60, i / 60, {
      on: true,
      form: 'spider',
      busy: false,
      mood: 'content',
      L: 6,
      hand: { y: 0, p: 0, d, v: i < 23 ? 2.4 : 0 },
      rnd,
    });
    if (K.back) back++;
  }
  assert.equal(back, 1, 'it starts back once');
  // tired, it does not pounce; switched off, everything eases away
  const T = newSpider();
  for (let i = 0; i < 60 * 9; i++)
    stepSpider(T, 1 / 60, i / 60, { on: true, form: 'spider', busy: false, mood: 'tired', L: 6, hand: { y: 0.6, p: 0, d: 0.5, v: 0 }, rnd });
  assert.equal(T.count.pounce, 0);
  for (let i = 0; i < 60; i++) stepSpider(J, 1 / 60, i / 60, { on: false });
  assert.ok(Math.abs(J.gy) < 0.01 && Math.abs(J.tilt) < 0.01 && J.lift.every((v) => v === 0) && J.ph === 0);
});
test('spider: every form has its own version of the manners', () => {
  for (const f of FORMS.filter((x) => !isIncorp(x)).concat('mine')) assert.ok(mannersOf(f).says.watch, f + ' has manners');
  assert.equal(mannersOf('orb'), MANNERS.ideoform, "a form with none of its own has the ideoform's");
  const words = new Set(
    ['spider', 'fish', 'medusa', 'bat', 'platelet', 'ideoform'].map(
      (f) => MANNERS[f].says.watch + '|' + MANNERS[f].bob + '|' + MANNERS[f].wave + '|' + MANNERS[f].go.kind,
    ),
  );
  assert.equal(words.size, 6, 'no two the same');
  let sd = 9;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    run = (form, secs, o = {}) => {
      sd = 9;
      const J = newSpider(),
        r = {
          said: new Set(),
          hop: null,
          back: [],
          lift: new Float32Array(9),
          maxStep: 0,
          tilt: 0,
          lean: 0,
          pulse: 0,
          shiver: 0,
          bob: 0,
          glow: 0,
          froze: 0,
        };
      let last = 0;
      for (let i = 0; i < 60 * secs; i++) {
        stepSpider(J, 1 / 60, i / 60, {
          on: true,
          form,
          busy: false,
          mood: 'content',
          L: 6,
          front: [4, 5],
          hand: { y: 0.8, p: 0.1, d: 0.5, v: 0 },
          rnd,
          ...o,
        });
        if (J.doing) r.said.add(J.doing);
        if (J.hop) r.hop = J.hop;
        if (J.back) r.back.push(J.back);
        for (let j = 0; j < 9; j++) r.lift[j] = Math.max(r.lift[j], J.lift[j]);
        r.maxStep = Math.max(r.maxStep, Math.abs(J.gy - last));
        last = J.gy;
        r.tilt = Math.max(r.tilt, Math.abs(J.tilt));
        for (const k of ['lean', 'pulse', 'shiver', 'bob', 'glow']) r[k] = Math.max(r[k], J[k]);
        if (J.freeze) r.froze++;
      }
      r.J = J;
      return r;
    };
  // a fish: darts and nips, then is off; it flares its two fins, not its front-most limbs
  const fish = run('fish', 9);
  assert.ok(
    fish.said.has('eyeing your hand') &&
      fish.said.has('flaring its fins at your hand') &&
      fish.said.has('nipping at your hand') &&
      fish.said.has('darting off'),
    [...fish.said].join(', '),
  );
  assert.ok(fish.hop[0] > 1.5 && fish.hop[1] === 0, 'a dart, level');
  assert.ok(fish.back.length >= 1, 'and away again');
  assert.ok(fish.lift[1] > 0.3 && fish.lift[2] > 0.3 && fish.lift[4] === 0, 'its fins flare');
  // a medusa: nothing quick
  const med = run('medusa', 14);
  assert.ok(med.maxStep < 0.03, 'its gaze swings, never snaps: ' + med.maxStep.toFixed(3));
  assert.ok(Math.abs(med.J.gy - 0.8) < 0.1, 'yet it gets there');
  assert.ok(med.said.has('reaching an arm to your hand') && med.said.has('drifting in to touch'), [...med.said].join(', '));
  assert.ok(med.hop[0] < 0.6 && med.lift[4] > 0.5 && med.lift[5] === 0, 'a slow drift; one arm reaches');
  assert.ok(med.tilt < 0.2);
  // a bat: a deep cock of the head, both wings spread, a swoop down and past, then up and away
  const bat = run('bat', 9);
  assert.ok(bat.tilt > 0.4 && bat.lift[0] > 0.5 && bat.lift[1] > 0.5, 'head cocked far, wings spread');
  assert.ok(bat.said.has('swooping past your hand') && bat.hop[1] < 0 && bat.back.some((b) => b[1] > 1), 'it swoops down past and pulls up');
  // a platelet never comes at the hand; it ripples every limb
  const pl = run('platelet', 16);
  assert.equal(pl.J.count.pounce, 0);
  assert.ok(pl.said.has('rippling its rim at your hand') && [0, 1, 2, 3, 4, 5].every((j) => pl.lift[j] > 0.1) && pl.maxStep < 0.03);
  // each bobs in its own way
  const bobs = (form) => {
    const r = run(form, 40, { hand: null });
    return ['bob', 'lean', 'pulse', 'shiver', 'glow'].filter((k) => r[k] > 0.3).join('+');
  };
  assert.deepEqual([bobs('spider'), bobs('fish'), bobs('medusa'), bobs('bat'), bobs('ideoform')], ['bob', 'lean', 'pulse', 'shiver', 'shiver+glow']);
  // a change of body drops what it was in the middle of
  const J = newSpider();
  for (let i = 0; i < 60 * 4.2; i++)
    stepSpider(J, 1 / 60, i / 60, { on: true, form: 'spider', busy: false, mood: 'content', L: 6, hand: { y: 0, p: 0, d: 0.5, v: 0 }, rnd });
  assert.ok(J.ph > 0);
  stepSpider(J, 1 / 60, 5, { on: true, form: 'medusa', busy: false, mood: 'content', L: 6, rnd });
  assert.equal(J.ph, 0);
});
test('spider: unasked, it cocks its head and bobs now and then, and waves when greeted; a raised limb is lifted in the skeleton', () => {
  let sd = 3;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    J = newSpider();
  for (let i = 0; i < 60 * 60; i++)
    stepSpider(J, 1 / 60, i / 60, { on: true, form: 'spider', busy: false, mood: 'content', L: 4, you: i % 600 < 120, greet: i === 1800, rnd });
  assert.ok(J.count.tilt >= 3 && J.count.bob >= 3 && J.count.wave === 1 && J.count.pounce === 0, JSON.stringify(J.count));
  const busy = newSpider();
  for (let i = 0; i < 60 * 30; i++) stepSpider(busy, 1 / 60, i / 60, { on: true, form: 'spider', busy: true, mood: 'content', L: 4, rnd });
  assert.deepEqual([busy.count.tilt, busy.count.bob, busy.count.wave], [0, 0, 0], 'none of it while it is busy');
  const K0 = newSkeleton(),
    K1 = newSkeleton(),
    lift = new Float32Array(9);
  for (let j = 0; j < 4; j++) stepLimbs(1, 4, 'ideoform', { limbMode: 3 }, 99);
  buildSkeleton(K0, 'ideoform', 4, 0, 0, null, { draw: 0, tw: new Float32Array(9), lift });
  lift[1] = 1;
  buildSkeleton(K1, 'ideoform', 4, 0, 0, null, { draw: 0, tw: new Float32Array(9), lift });
  let up = 0,
    other = 0;
  for (let b = 0; b < K0.n; b++) {
    const d = K1.b[b * 3 + 1] - K0.b[b * 3 + 1];
    if (K0.kind[b] === 1 && K0.lj[b] === 1) up = Math.max(up, d);
    else other = Math.max(other, Math.abs(d));
  }
  assert.ok(up > 0.1 && other < 1e-9, 'that limb rises, the rest stay: ' + up.toFixed(3));
});

// ---- anatomy: a body the user makes
const mark = (f, n, o = {}) => ({
  tool: o.tool || 'pen',
  pts: Array.from({ length: n }, (_, i) => ({ ...f(i / (n - 1)), w: o.w || 0.08, t: (i / (n - 1)) * (o.secs || 1) })),
});
test('anatomy: a mark becomes the fewest nodes whose joining lines stay inside the mark; a node is as large as the mark is wide', () => {
  const straight = toAnatomy([mark((u) => ({ x: -0.5 + u, y: 0 }), 60)]);
  assert.equal(straight.nodes.length, 2, 'a straight mark needs two nodes');
  assert.equal(straight.lines.length, 1);
  assert.ok(Math.abs(straight.nodes[0].v - 0.04) < 1e-9, "half the mark's width");
  const bend = mark((u) => ({ x: -0.5 + u, y: 0.3 * Math.sin(u * 6.28) }), 200),
    A = toAnatomy([bend]);
  assert.ok(A.nodes.length > 4 && A.nodes.length < 20, 'a wave needs a handful: ' + A.nodes.length);
  // every point of the mark lies within half its width of some joining line
  let worst = 0;
  for (const p of bend.pts) {
    let best = 9;
    for (const [a, b] of A.lines) {
      const P = A.nodes[a],
        Q = A.nodes[b],
        dx = Q.x - P.x,
        dy = Q.y - P.y,
        u = Math.max(0, Math.min(1, ((p.x - P.x) * dx + (p.y - P.y) * dy) / (dx * dx + dy * dy)));
      best = Math.min(best, Math.hypot(p.x - P.x - dx * u, p.y - P.y - dy * u));
    }
    worst = Math.max(worst, best);
  }
  assert.ok(worst <= 0.04, 'the lines stay inside the mark: ' + worst.toFixed(3));
  const fine = toAnatomy([mark((u) => ({ x: -0.5 + u, y: 0.3 * Math.sin(u * 6.28) }), 200, { w: 0.02 })]);
  assert.ok(fine.nodes.length > A.nodes.length, 'a thinner mark needs more nodes to stay inside it');
});
test('anatomy: a closed mark joins up, marks that cross share a node, and loose ends become limbs', () => {
  const ring = toAnatomy([mark((u) => ({ x: 0.3 * Math.cos(u * 6.2832), y: 0.3 * Math.sin(u * 6.2832) }), 120)]);
  assert.equal(ring.lines.length, ring.nodes.length, 'a ring has as many lines as nodes');
  const cross = toAnatomy([mark((u) => ({ x: -0.5 + u, y: 0 }), 40), mark((u) => ({ x: 0.5, y: 0.02 - 0.5 * u }), 40)]);
  assert.equal(cross.nodes.length, 3, "the second mark starts in the first one's end");
  assert.equal(limbsOf(cross), 3);
  assert.equal(limbsOf(ring), 3, 'never fewer than three');
  // a mark that starts on the middle of another joins it there: a spine with two legs and a fin is one body
  const body = toAnatomy([
    mark((u) => ({ x: 0.4 - 0.8 * u, y: 0 }), 40, { w: 0.1 }),
    mark((u) => ({ x: 0.15, y: -0.02 - 0.35 * u }), 30, { w: 0.03 }),
    mark((u) => ({ x: -0.15, y: -0.02 - 0.35 * u }), 30, { w: 0.03 }),
    mark((u) => ({ x: 0, y: 0.02 + 0.3 * u }), 30, { w: 0.03 }),
  ]);
  assert.equal(body.nodes.length, 8, 'two for the spine, three where the others join it, three ends');
  assert.equal(body.lines.length, 7, 'one piece: a line fewer than nodes');
  assert.equal(limbRoots(body).ends, 4, 'the tail, two legs and the fin');
});
test('anatomy: its limbs grow from its loose ends, pointing on the way each end was going, never from its head', () => {
  // a spine along x with its head on the right, a tail, and two legs down
  const A = readAnatomy({
    format: 'vrg-sandpet-anatomy',
    version: 1,
    nodes: [
      { x: 0.5, y: 0, v: 0.08 },
      { x: 0, y: 0, v: 0.12 },
      { x: -0.5, y: 0, v: 0.03 },
      { x: 0.1, y: -0.4, v: 0.03 },
      { x: -0.2, y: -0.4, v: 0.03 },
    ],
    lines: [
      [0, 1],
      [1, 2],
      [1, 3],
      [1, 4],
    ],
  });
  const R = limbRoots(A);
  assert.equal(R.ends, 3, 'tail and two legs; the head is not one');
  assert.equal(limbsOf(A), 3);
  assert.deepEqual([R[0].x, R[0].y], [-0.5, 0], 'the end farthest from the head first');
  assert.ok(Math.abs(R[0].dx + 1) < 1e-9 && Math.abs(R[0].dy) < 1e-9, 'the tail points back');
  assert.ok(R.every((r) => r.end && !(r.x === 0.5 && r.y === 0)));
  assert.ok(R.filter((r) => r.dy < -0.7).length === 2, 'the legs point down');
  const five = limbRoots(A, 5);
  assert.equal(five.length, 5);
  assert.equal(five.filter((r) => !r.end).length, 2, 'more limbs than ends: the rest grow from its heaviest node');
  assert.ok(
    five.slice(3).every((r) => Math.hypot(r.x, r.y) < 0.12 && r.dx < 0.7),
    'round the heaviest node, not forward',
  );
  assert.equal(limbRoots(A, 2).length, 2, 'fewer limbs than ends: the far ends are served');
  // and the limbs' targets take them
  setAnatomy(A, 3);
  limbTarget('mine', 0, 3, { limbMode: 0 });
  assert.deepEqual([tA[0], tA[1]], [-0.5, 0]);
  assert.ok(tD[0] < -0.9);
  limbTarget('mine', 0, 4, { limbMode: 0 });
  assert.ok(Math.hypot(tA[0], tA[1]) < 0.1, 'for a count the roots were not made for, as the ideoform');
  setLimbs(4);
  limbTarget('mine', 3, 4, { limbMode: 0 });
  assert.ok(Math.hypot(tA[0], tA[1]) < 0.12, 'the fourth grows from the heaviest node');
  setAnatomy(null);
});
test('anatomy: how it was drawn becomes how it behaves', () => {
  const wave = (u) => ({ x: -0.5 + u, y: 0.2 * Math.sin(u * 6.28) }),
    shaky = (u) => ({ x: -0.5 + u, y: 0.2 * Math.sin(u * 6.28) + 0.03 * Math.sin(u * 300) }),
    slow = traitsOf([mark(wave, 200, { secs: 6 })]),
    fast = traitsOf([mark(wave, 200, { secs: 0.4 })]),
    rough = traitsOf([mark(shaky, 200, { secs: 1 })]),
    wet = traitsOf([mark(wave, 200, { tool: 'wet' })]);
  assert.ok(fast.speed > slow.speed + 0.4 && fast.feel.orbit > slow.feel.orbit, 'a quick hand: grains circle faster');
  assert.ok(
    rough.steady < slow.steady - 0.3 && rough.feel.noise > slow.feel.noise && rough.feel.pull < slow.feel.pull,
    'a shaky hand: restless, less firm',
  );
  assert.ok(wet.feel.mist > slow.feel.mist && wet.use === 3, 'wet paint: a mist, soft arms');
  assert.ok(slow.words.includes('slow') && fast.words.includes('quick') && rough.words.includes('shaky'));
  const top = traitsOf([mark((u) => ({ x: -0.5 + u, y: 0.3 }), 50, { w: 0.2 }), mark((u) => ({ x: -0.5 + u, y: -0.3 }), 50, { w: 0.02 })]);
  assert.ok(top.balance < 0.5 && top.words.includes('lopsided'));
  assert.ok(markWidth('pen', 0.1, 3, 0.5) < markWidth('pen', 0.1, 0, 0.5), 'a pen thins when fast');
  assert.ok(markWidth('wet', 0.1, 0, 0.5) > markWidth('wet', 0.1, 3, 0.5) * 1.5, 'wet paint pools where the hand is slow');
  assert.ok(markWidth('marker', 0.1, 0, 0.5) > markWidth('pencil', 0.1, 0, 0.5) * 3);
});
test('anatomy: changed by hand, given to the skeleton, and sent as text', () => {
  const A = toAnatomy([mark((u) => ({ x: -0.5 + u, y: 0 }), 40)]),
    v0 = A.nodes[0].v;
  growNode(A, 0, 1);
  assert.ok(A.nodes[0].v > v0 * 1.2);
  growNode(A, 0, -1);
  growNode(A, 0, -1);
  assert.ok(A.nodes[0].v < v0);
  for (let i = 0; i < 40; i++) growNode(A, 0, 1);
  assert.equal(A.nodes[0].v, NODE_MAX);
  const id = addNode(A, 0, 0.4, 1);
  assert.equal(id, 2);
  assert.equal(A.lines.length, 2);
  toggleLine(A, 0, 2);
  assert.equal(A.lines.length, 3);
  toggleLine(A, 0, 2);
  assert.equal(A.lines.length, 2);
  assert.equal(nodeAt(A, 0.01, 0.41, 0), 2);
  assert.equal(nodeAt(A, 0.8, 0.8, 0), -1);
  const K = newSkeleton();
  setAnatomy(A);
  assert.ok(hasAnatomy());
  buildSkeleton(K, 'mine', 0, 0, 0, null, null);
  assert.equal(K.n, 2, 'one bone for each line');
  assert.ok(K.ra[0] > 0.2, "a node's value is the bone's thickness there");
  const back = fromSkeleton(K);
  assert.equal(back.nodes.length, 3);
  removeNode(A, 1);
  assert.deepEqual([A.nodes.length, A.lines.length], [2, 0]);
  buildSkeleton(K, 'mine', 0, 0, 0, null, null);
  assert.equal(K.n, 2, 'a node with no line is still part of the body');
  setAnatomy(null);
  assert.ok(!hasAnatomy());
  const t = JSON.parse(JSON.stringify(packAnatomy(back))),
    r = readAnatomy(t);
  assert.equal(r.nodes.length, 3);
  assert.equal(readAnatomy({ ...t, version: 2 }), null);
  assert.equal(readAnatomy({ ...t, nodes: [] }), null);
  assert.equal(
    readAnatomy({
      ...t,
      lines: [
        [0, 9],
        [0, 0],
        [0, 1],
        [1, 0],
      ],
    }).lines.length,
    1,
    'lines to nowhere, to itself or twice are dropped',
  );
  assert.ok(FEEL.mine && FORM_AT.mine === 1 && !FORMS.includes('mine'));
});

// ---- its heart and the change of form
test('morph: a change of form takes a set number of heartbeats, each stronger than the last, and ends in a snap', () => {
  const M = newMorph();
  let beats = 0;
  for (let i = 0; i < 600; i++) if (stepMorph(M, 1 / 60, { mood: 'content' })) beats++;
  assert.ok(beats >= 10 && beats <= 12, 'at rest about 1.1 beats a second: ' + beats);
  assert.equal(M.pull, 1);
  startMorph(M);
  const peak = [];
  let frames = 0,
    n = 0;
  while (M.on && frames < 2000) {
    stepMorph(M, 1 / 60, { mood: 'content' });
    frames++;
    if (M.on) {
      peak[M.n] = Math.max(peak[M.n] || 0, M.pull);
      assert.ok(M.pull < 1 && M.pull >= 0.1);
    }
  }
  assert.equal(M.n, BEATS);
  assert.ok(M.snap > 0.9 && M.pull === 1 && M.done === 1, 'snapped together');
  assert.ok(peak[1] < peak[2] && peak[2] < peak[3], 'each beat pulls harder: ' + peak.map((x) => x.toFixed(2)));
  assert.ok(peak[0] <= 0.11, 'apart until the first beat');
  const tContent = frames / 60;
  assert.ok(tContent > 1.2 && tContent < 2.6, 'about two seconds when content: ' + tContent.toFixed(2));
  startMorph(M);
  n = 0;
  while (M.on && n < 4000) {
    stepMorph(M, 1 / 60, { mood: 'tired' });
    n++;
  }
  assert.ok(n / 60 > tContent * 1.2, 'a tired heart takes longer over the same beats');
  for (let i = 0; i < 120; i++) stepMorph(M, 1 / 60, { mood: 'tired' });
  assert.ok(M.snap < 0.01, 'the snap passes');
});
test('limbs: they take the use that fits what it is doing, and only a use it already knows', () => {
  const all = () => true;
  assert.equal(useFor({ fade: 0.5, nearCeil: true }, all), 9);
  assert.equal(useFor({ nearCeil: true, speed: 0.5 }, all), 6);
  assert.equal(useFor({ thinking: true, speed: 0.3 }, all), 2);
  assert.equal(useFor({ nearFloor: true, speed: 0.1 }, all), 4);
  assert.equal(useFor({ nearFloor: true, speed: 0 }, all), 1);
  assert.equal(useFor({ speed: 0.4, inFluid: true }, all), 5);
  assert.equal(useFor({ speed: 0.4 }, all), 7);
  assert.equal(useFor({ speed: 0, mood: 'lonely' }, all), 3);
  assert.equal(useFor({ speed: 0, mood: 'tired' }, all), 8);
  assert.equal(useFor({ speed: 0, mood: 'content' }, all), 0);
  assert.equal(
    useFor({ speed: 0.4 }, (i) => i <= 3),
    3,
    'not knowing wings yet, the nearest simpler use',
  );
  assert.equal(
    useFor({ speed: 0.4 }, () => false),
    0,
  );
});

// ---- its shell
test('plates: none before its first creature form; the trunk first, limb roots later, never a swarm or a limb tip; it grows in and forms anew', () => {
  assert.equal(shellOf(7), 0);
  assert.ok(shellOf(8) > 0 && shellOf(8) < 0.1 && shellOf(14) > 0.4 && shellOf(25) === 1);
  const K = newSkeleton();
  for (let i = 0; i < 30; i++) addBone(K, 0, 0, 0, 1, 0, 0, 0.1, 0.1, 0, 1);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 12; i++) {
      addBone(K, 0, 0, 0, 1, 0, 0, 0.05, 0.05, 1, 1);
      K.lj[K.n - 1] = j;
      K.na[K.n - 1] = i;
      K.nb[K.n - 1] = i + 1;
    }
  for (let i = 0; i < 10; i++) addBone(K, 0, 0, 0, 1, 0, 0, 0.1, 0.1, 3, 1);
  K.sig = 'a';
  const count = (cov, f) => {
      let n = 0;
      for (let b = 0; b < K.n; b++) if (f(b) && plateWant(K, b, cov)) n++;
      return n;
    },
    body = (b) => K.kind[b] === 0,
    limb = (b) => K.kind[b] === 1,
    tip = (b) => K.kind[b] === 1 && K.nb[b] >= 11;
  assert.equal(
    count(0, () => true),
    0,
  );
  assert.ok(count(0.25, body) > 3 && count(0.25, limb) === 0, 'at a quarter: trunk only');
  assert.ok(count(1, body) === 30 && count(1, limb) > 8, 'full: all the trunk and many limb bones');
  assert.equal(
    count(1, (b) => K.kind[b] > 1),
    0,
  );
  assert.ok(count(1, tip) < count(1, (b) => limb(b) && K.nb[b] <= 3), 'roots before tips');
  assert.ok(count(0.5, body) >= count(0.25, body), 'a patch once grown is kept as it grows on');
  const P = newPlates();
  stepPlates(P, K, 1, 0.1);
  assert.equal(P.n, 0, 'a patch grows in, it does not appear');
  for (let i = 0; i < 40; i++) stepPlates(P, K, 1, 0.1);
  assert.ok(P.n > 35 && P.of === 78, P.n + ' of ' + P.of);
  K.sig = 'b';
  stepPlates(P, K, 1, 0.016);
  assert.equal(P.n, 0, 'after a change of form the shell forms again');
});

// ---- real grains
const grun = (N, c, steps, o = {}) => {
  let sd = 11;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    Gs = fillGrains(newGrains(N), o.vol || 0.25, o.spread || 0.2, rnd),
    h = new Float32Array(48 * 48),
    act = new Float32Array(48 * 48);
  for (let i = 0; i < steps; i++) {
    const a = o.tilt && i < steps * 0.4 ? o.tilt : 0;
    stepGrains(Gs, o.dt || 1 / 60, { g: [6 * Math.sin(a), -6 * Math.cos(a), 0], keep: 0.6, ...c });
  }
  toHeight(Gs, h, act, 48);
  let sum = 0,
    lo = 9,
    hi = 0;
  for (let j = 4; j < 44; j++)
    for (let i = 4; i < 44; i++) {
      const y = h[i + j * 48];
      sum += y;
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
  let out = 0;
  for (let i = 0; i < N * 3; i++) if (!(Math.abs(Gs.p[i]) <= 1)) out++;
  return { Gs, h, mean: sum / 1600, relief: hi - lo, out };
};
test('grains: tipped and set upright, sand keeps a slope and the same grains without friction lie level', () => {
  const sand = grun(900, { mu: 0.7 }, 360, { tilt: 0.6 }),
    fluid = grun(900, { mu: 0 }, 360, { tilt: 0.6 });
  assert.equal(sand.out + fluid.out, 0, 'no grain leaves the cube or goes wrong');
  assert.ok(sand.relief > fluid.relief * 1.6 && sand.relief > 0.25, 'sand ' + sand.relief.toFixed(2) + ' fluid ' + fluid.relief.toFixed(2));
  assert.ok(fluid.Gs.moving < 0.05 && sand.Gs.moving < 0.05, 'both come to rest');
  assert.ok(overlap(sand.Gs) < 0.2, 'grains do not sink into each other: ' + overlap(sand.Gs).toFixed(2));
});
test('grains: the bed takes the room asked for, and swollen (the fluid state) it stands higher', () => {
  const a = grun(900, { mu: 0 }, 240, { vol: 0.25 }),
    b = grun(900, { mu: 0, rs: Math.cbrt(2) }, 240, { vol: 0.25 });
  assert.ok(Math.abs(a.mean - 0.5) < 0.12, 'a quarter of the cube stands about .5 high: ' + a.mean.toFixed(2));
  assert.ok(b.mean > a.mean * 1.6 && b.mean < a.mean * 2.3, 'twice the room: ' + b.mean.toFixed(2) + ' against ' + a.mean.toFixed(2));
});
test('grains: cling holds a steeper heap; slow frames stay sound; a kick lifts grains; something in the bed parts them', () => {
  // (kept awake: this compares how two heaps flow, and sleep would stop both where they stand)
  const loose = grun(900, { mu: 0.4, sleep: false }, 360, { tilt: 0.7 }),
    firm = grun(900, { mu: 0.4, coh: 0.45, sleep: false }, 360, { tilt: 0.7 });
  assert.ok(firm.relief > loose.relief * 1.05, 'cling ' + firm.relief.toFixed(2) + ' loose ' + loose.relief.toFixed(2));
  const slow = grun(900, { mu: 0.6 }, 120, { dt: 0.05, tilt: 0.5 });
  assert.equal(slow.out, 0);
  assert.ok(overlap(slow.Gs) < 0.25);
  const k = grun(600, { mu: 0.6 }, 120),
    before = k.Gs.v.slice();
  kickGrains(k.Gs, 0, -0.5, 0, 0.4, 1, () => 0.5);
  let up = 0;
  for (let i = 0; i < 600; i++) if (k.Gs.v[i * 3 + 1] > before[i * 3 + 1] + 0.1) up++;
  assert.ok(up > 10, 'kicked up: ' + up);
  const P = [0, -0.75, 0, 0.3],
    g = grun(600, { mu: 0.3, push: P }, 200);
  let inside = 0;
  for (let i = 0; i < 600; i++) if (Math.hypot(g.Gs.p[i * 3] - P[0], g.Gs.p[i * 3 + 1] - P[1], g.Gs.p[i * 3 + 2] - P[2]) < P[3] * 0.8) inside++;
  assert.ok(inside < 4, 'grains left inside it: ' + inside);
});

test('grains: a bed at rest falls asleep and costs almost nothing; a tilt, a knock or something moving in it wakes it; a fluid never sleeps', () => {
  let sd = 5;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    Gs = fillGrains(newGrains(1500), 0.25, 0.2, rnd),
    flat = { g: [0, -6, 0], keep: 0.6, mu: 0.6 },
    run = (n, c) => {
      for (let i = 0; i < n; i++) stepGrains(Gs, 1 / 60, c);
    };
  run(40, flat);
  assert.equal(Gs.awake, 1500, 'none sleeps at once');
  run(900, flat);
  assert.ok(Gs.awake < 150, 'after a quarter of a minute nearly all are asleep: ' + Gs.awake + ' awake');
  const was = Gs.p.slice(),
    t0 = performance.now();
  run(120, flat);
  const tRest = performance.now() - t0;
  let moved = 0;
  for (let i = 0; i < 1500; i++)
    if (!Gs.aw[i] && Math.hypot(Gs.p[i * 3] - was[i * 3], Gs.p[i * 3 + 1] - was[i * 3 + 1], Gs.p[i * 3 + 2] - was[i * 3 + 2]) > 0) moved++;
  assert.equal(moved, 0, 'a sleeper does not move');
  // the same bed kept awake, for the cost
  const t1 = performance.now();
  run(120, { ...flat, sleep: false });
  const tAwake = performance.now() - t1;
  assert.ok(Gs.awake === 1500 && tAwake > tRest * 2.5, 'asleep it costs a fraction: ' + tRest.toFixed(0) + ' ms against ' + tAwake.toFixed(0));
  run(900, flat);
  // something moving in the bed wakes only the grains about it
  const P = [0.2, -0.8, 0.1, 0.22];
  run(20, { ...flat, push: P });
  let nearAwake = 0,
    farAwake = 0;
  for (let i = 0; i < 1500; i++) {
    const d = Math.hypot(Gs.p[i * 3] - P[0], Gs.p[i * 3 + 1] - P[1], Gs.p[i * 3 + 2] - P[2]);
    if (d < 0.3 && Gs.aw[i]) nearAwake++;
    if (d > 0.9 && Gs.aw[i]) farAwake++;
  }
  assert.ok(
    nearAwake > 5 && farAwake < 40 && Gs.awake < 900,
    'about it they wake (' + nearAwake + '), far off they sleep on (' + farAwake + ' awake)',
  );
  run(120, { ...flat, push: P });
  let inside = 0;
  for (let i = 0; i < 1500; i++) if (Math.hypot(Gs.p[i * 3] - P[0], Gs.p[i * 3 + 1] - P[1], Gs.p[i * 3 + 2] - P[2]) < P[3] * 0.8) inside++;
  assert.ok(inside < 4, 'and they make way for it: ' + inside + ' left inside');
  run(900, flat);
  // a tilt wakes them all, and they flow as if they had never slept
  run(2, { ...flat, g: [3, -5.2, 0] });
  assert.equal(Gs.awake, 1500, 'a tilt wakes every grain');
  let cx = 0;
  run(240, { ...flat, g: [3, -5.2, 0] });
  for (let i = 0; i < 1500; i++) cx += Gs.p[i * 3] / 1500;
  assert.ok(cx > 0.08, 'and the bed has run to the low side: ' + cx.toFixed(2));
  run(900, flat);
  assert.ok(Gs.awake < 300);
  kickGrains(Gs, 0, -0.7, 0, 0.3, 0.5, rnd);
  assert.ok(
    Gs.aw.every((a) => a === 1),
    'a knock wakes the bed',
  );
  run(600, { ...flat, mu: 0, fluid: 1, visc: 0.3 });
  assert.equal(Gs.awake, 1500, 'a fluid never sleeps');
  assert.ok(overlap(Gs) < 0.3 && Gs.p.every((x) => Math.abs(x) <= 1));
});
test('grains: nothing hangs in the air: when the grains under a sleeper go, it wakes and falls', () => {
  let sd = 9;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    Gs = fillGrains(newGrains(1200), 0.3, 0.1, rnd),
    flat = { g: [0, -6, 0], keep: 0.6, mu: 0.6 };
  for (let i = 0; i < 1100; i++) stepGrains(Gs, 1 / 60, flat);
  assert.ok(Gs.awake < 200);
  // a ball rises through the bed from below the middle and leaves a hollow
  for (let i = 0; i < 240; i++) stepGrains(Gs, 1 / 60, { ...flat, push: [0, -1 + i / 150, 0, 0.3] });
  for (let i = 0; i < 900; i++) stepGrains(Gs, 1 / 60, flat);
  // every grain rests on the floor, a wall or another grain
  const h = new Float32Array(48 * 48),
    act = new Float32Array(48 * 48);
  toHeight(Gs, h, act, 48);
  let floating = 0;
  for (let i = 0; i < 1200; i++) {
    const x = Gs.p[i * 3],
      y = Gs.p[i * 3 + 1],
      z = Gs.p[i * 3 + 2];
    if (y - Gs.r[i] < -0.999) continue;
    let held = false;
    for (let j = 0; j < 1200 && !held; j++) {
      if (j === i || Gs.p[j * 3 + 1] >= y) continue;
      if (Math.hypot(x - Gs.p[j * 3], y - Gs.p[j * 3 + 1], z - Gs.p[j * 3 + 2]) < (Gs.r[i] + Gs.r[j]) * 1.15) held = true;
    }
    if (!held) floating++;
  }
  assert.ok(floating < 12, floating + ' grains with nothing under them');
});

// ---- arms with a will of their own
test('arms: each arm runs its own round in its own time; they are not in step; a neighbour is sometimes drawn after', () => {
  const A = newArms(),
    seen = [new Set(), new Set(), new Set(), new Set(), new Set()];
  let same = 0,
    frames = 0,
    lead = 0;
  for (let i = 0; i < 60 * 120; i++) {
    stepArms(A, 1 / 60, i / 60, { L: 5, mood: 'content', base: (j) => [Math.cos(j), 0, Math.sin(j)], poi: [[0, -1, 0]] });
    for (let j = 0; j < 5; j++) seen[j].add(A.a[j].mode);
    if (A.a.slice(0, 5).every((a) => a.mode === A.a[0].mode)) same++;
    frames++;
    lead = Math.max(lead, Math.hypot(...A.lead));
  }
  for (let j = 0; j < 5; j++) assert.equal(seen[j].size, 4, 'arm ' + j + ' goes through drift, reach, probe, curl');
  assert.ok(same / frames < 0.2, 'in step only ' + ((same / frames) * 100).toFixed(0) + '% of the time');
  assert.ok(A.count.reach > 40 && A.count.drawn > 5 && A.count.drawn < A.count.reach * 0.6, JSON.stringify(A.count));
  assert.ok(lead > 0.2 && lead <= 1.001, 'the arms draw the body: ' + lead.toFixed(2));
  for (const a of A.a.slice(0, 5)) assert.ok(Math.abs(Math.hypot(...a.dir) - 1) < 1e-6);
  assert.equal(A.a[7].mode, DRIFT, 'arms it does not have stay still');
  for (let i = 0; i < 5; i++) stepArms(A, 1 / 60, 0, { L: 5, still: true, base: () => [1, 0, 0] });
  assert.ok(A.a.every((a) => a.mode === DRIFT) && A.busy === 0, 'told to be still, every arm lets go');
});
test('arms: a reaching arm stretches and straightens toward its aim, a curling one shortens and rolls up', () => {
  const mk = (m) => ({ hang: 0, strand: 0.3, walk: 0, limbMode: 0, arms: Array.from({ length: 9 }, () => ({ mode: m, dir: [0, 1, 0] })) });
  limbTarget('amoeba', 1, 5, mk(DRIFT));
  const len = tP[0],
    curl = tP[7];
  limbTarget('amoeba', 1, 5, mk(REACH));
  assert.ok(tP[0] > len * 1.4 && tP[7] === 0 && tD[1] > 0.9, 'reach');
  limbTarget('amoeba', 1, 5, mk(PROBE));
  assert.ok(tP[5] > 6 && tD[1] > 0.9, 'probe: a quick small quiver');
  limbTarget('amoeba', 1, 5, mk(CURL));
  assert.ok(tP[0] < len * 0.8 && tP[7] > curl + 0.5, 'curl');
  const B = [0, 0, 0];
  limbBase('amoeba', 1, 5, mk(REACH), B);
  assert.ok(Math.abs(Math.hypot(...B) - 1) < 1e-6 && B[1] < 0.9, 'its own direction is not its aim');
  assert.ok(ARMED.includes('amoeba') && ARM_NAMES.length === 4);
});

// ---- the spine
test('skeleton: a roll turns it about its own length and leaves its length alone', () => {
  const K = newSkeleton(),
    Wd = newSkeleton();
  addBone(K, -1, 0, 0, 1, 0, 0, 0.1, 0.1, 0, 1);
  addBone(K, 0, 1, 0, 0, 1, 0, 0.1, 0.1, 0, 1);
  K.sig = 'r';
  toWorld(K, Wd, 0, 0, 0, 0, 0, 1, 0, 1, 0.016, Math.PI / 2);
  assert.ok(Math.abs(Wd.a[0] + 1) < 1e-6 && Math.abs(Wd.b[0] - 1) < 1e-6 && Math.abs(Wd.a[1]) < 1e-6, 'its length is where it was');
  assert.ok(Math.abs(Wd.a[4]) < 1e-6 && Math.abs(Wd.a[5] - 1) < 1e-6, 'up has turned to the side');
  toWorld(K, Wd, 0, 0, 0, 0, 0, 1, 0, 1, 0.016);
  assert.ok(Math.abs(Wd.a[4] - 1) < 1e-6, 'no roll given, none made');
});
test('spine: it lies along the path the head took, every point at its distance from the one before', () => {
  const S = newSpine();
  stepSpine(S, 0, 0, 0, 0, 0.1, 0);
  assert.ok(Math.abs(S.p[3] + 0.1) < 1e-3, 'laid out behind the head to begin with');
  for (let i = 1; i <= 200; i++) stepSpine(S, i * 0.01, 0, 0, 0, 0.1, 0);
  for (let i = 0; i <= 120; i++) {
    const a = ((i / 120) * Math.PI) / 2;
    stepSpine(S, 2 + Math.sin(a), 0, 1 - Math.cos(a), a, 0.1, 0);
  }
  for (let i = 1; i < JOINTS; i++)
    assert.ok(Math.abs(Math.hypot(S.p[i * 3] - S.p[i * 3 - 3], S.p[i * 3 + 1] - S.p[i * 3 - 2], S.p[i * 3 + 2] - S.p[i * 3 - 1]) - 0.1) < 1e-5);
  const tail = (JOINTS - 1) * 3;
  assert.ok(
    S.p[tail] < 3 && S.p[tail + 2] < 0.7 && S.p[tail + 2] > 0,
    'the tail is still on the curve behind: ' + S.p[tail].toFixed(2) + ', ' + S.p[tail + 2].toFixed(2),
  );
});
test('spine: after a turn a flexible body curves along it and a rigid one does not; the head end stays put', () => {
  const K = newSkeleton(),
    S = newSpine();
  addBone(K, 0.2, 0, 0, 0, 0, 0, 0.05, 0.05, 0, 1);
  addBone(K, 0, 0, 0, -0.6, 0, 0, 0.05, 0.05, 0, 1);
  K.sig = 'b';
  stepSpine(S, 0, 0, 0, 0, 0.1, 0);
  for (let i = 1; i <= 100; i++) stepSpine(S, i * 0.01, 0, 0, 0, 0.1, 0);
  for (let i = 1; i <= 100; i++) stepSpine(S, 1, 0, i * 0.01, Math.PI / 2, 0.1, 0); // went along +x, then turned to +z
  const at = (flex) => {
      const Wd = newSkeleton();
      toWorld(K, Wd, 1, 0, 1, Math.PI / 2, 0, 1, 0, 1, 0.016);
      bendAlong(Wd, S, Math.PI / 2, 0, flex, 0.016);
      return Wd;
    },
    rigid = at(0),
    bent = at(1),
    half = at(0.5);
  assert.ok(Math.abs(rigid.b[3] - 1) < 1e-6 && Math.abs(rigid.b[5] - 0.4) < 1e-6, 'rigid: the tail straight behind');
  assert.ok(Math.abs(bent.b[5] - 0.4) < 0.04 && Math.abs(bent.b[3] - 1) < 0.04, 'here the path behind is straight, so it agrees');
  // now only just turned: the tail still lies along the old path
  const S2 = newSpine();
  stepSpine(S2, 0, 0, 0, 0, 0.1, 0);
  for (let i = 1; i <= 100; i++) stepSpine(S2, i * 0.01, 0, 0, 0, 0.1, 0);
  for (let i = 1; i <= 20; i++) stepSpine(S2, 1, 0, i * 0.01, Math.PI / 2, 0.1, 0);
  const W1 = newSkeleton(),
    W0 = newSkeleton();
  toWorld(K, W1, 1, 0, 0.2, Math.PI / 2, 0, 1, 0, 1, 0.016);
  toWorld(K, W0, 1, 0, 0.2, Math.PI / 2, 0, 1, 0, 1, 0.016);
  bendAlong(W1, S2, Math.PI / 2, 0, 1, 0.016);
  assert.ok(W1.b[3] < W0.b[3] - 0.2, 'the tail swings out along the old path: ' + W1.b[3].toFixed(2) + ' against ' + W0.b[3].toFixed(2));
  assert.ok(Math.abs(W1.a[0] - W0.a[0]) < 1e-9 && Math.abs(W1.a[2] - W0.a[2]) < 1e-9, 'ahead of the head nothing moves');
  assert.ok(half.n === 2);
});

// ---- the weight of a limb
const limbRig = (f, use) => {
  const c = { hang: 0, strand: 0.3, walk: 0, limbMode: use || 0 },
    K = newSkeleton(),
    Wd = newSkeleton(),
    W = Object.assign(newSwarms(), growthOf(1, 8192));
  for (let i = 0; i < 80; i++) stepLimbs(0.05, 3, f, c, 9);
  return {
    C: newChains(),
    step(x, t, o) {
      buildSkeleton(K, f, 3, t, 0, W);
      toWorld(K, Wd, x, 0, 0, 0, 0, 1, 0, 1, 1 / 60);
      swayLimbs(this.C, Wd, 1 / 60, Object.assign({ L: 3, drag: 1, loose: 1 }, o));
      return Wd;
    },
  };
};
const tipOf = (Wd, j) => {
    for (let b = Wd.n - 1; b >= 0; b--) if (Wd.lj[b] === j && Wd.nb[b] === NODES - 1) return [Wd.b[b * 3], Wd.b[b * 3 + 1], Wd.b[b * 3 + 2]];
    return null;
  },
  rootOf = (Wd, j) => {
    for (let b = 0; b < Wd.n; b++) if (Wd.lj[b] === j && Wd.na[b] === 0 && Wd.nb[b] === 1) return [Wd.a[b * 3], Wd.a[b * 3 + 1], Wd.a[b * 3 + 2]];
    return null;
  };
test('chain: joints sit closer toward the tip, about three to one', () => {
  assert.equal(nodeS(0), 0);
  assert.ok(Math.abs(nodeS(NODES - 1) - 1) < 1e-9);
  const a = nodeS(1) - nodeS(0),
    b = nodeS(NODES - 1) - nodeS(NODES - 2);
  assert.ok(a / b > 2.3 && a / b < 3.3, 'ratio ' + a / b);
  for (let i = 1; i < NODES; i++) assert.ok(nodeS(i) > nodeS(i - 1));
});
test('chain: when the body moves the root goes at once and the tip arrives late, then settles; the limb never stretches', () => {
  const R = limbRig('ideoform', 3);
  let Wd;
  for (let i = 0; i < 120; i++) Wd = R.step(0, 0);
  const r0 = rootOf(Wd, 0),
    t0 = tipOf(Wd, 0);
  let lag = 0,
    settled = 0;
  for (let i = 1; i <= 420; i++) {
    const x = Math.min(1, i / 60) * 0.5;
    Wd = R.step(x, 0);
    const r = rootOf(Wd, 0),
      t = tipOf(Wd, 0);
    assert.ok(Math.abs(r[0] - r0[0] - x) < 1e-5, 'root with the body');
    if (i <= 60) lag = Math.max(lag, x - (t[0] - t0[0]));
    if (i === 420) settled = Math.abs(0.5 - (t[0] - t0[0]));
  }
  assert.ok(lag > 0.04, 'the tip is behind by ' + lag.toFixed(3));
  assert.ok(settled < 0.02, 'and comes to rest: ' + settled.toFixed(4));
  let len = 0,
    want = 0;
  const N = [];
  for (let b = 0; b < Wd.n; b++)
    if (Wd.lj[b] === 0 && Wd.na[b] !== Wd.nb[b])
      len += Math.hypot(Wd.b[b * 3] - Wd.a[b * 3], Wd.b[b * 3 + 1] - Wd.a[b * 3 + 1], Wd.b[b * 3 + 2] - Wd.a[b * 3 + 2]);
  const Q = limbRig('ideoform', 3);
  let W2;
  for (let i = 0; i < 5; i++) W2 = Q.step(0.5, 0, { loose: 0 });
  for (let b = 0; b < W2.n; b++)
    if (W2.lj[b] === 0 && W2.na[b] !== W2.nb[b])
      want += Math.hypot(W2.b[b * 3] - W2.a[b * 3], W2.b[b * 3 + 1] - W2.a[b * 3 + 1], W2.b[b * 3 + 2] - W2.a[b * 3 + 2]);
  assert.ok(Math.abs(len - want) < want * 0.02, 'length ' + len + ' against ' + want);
});
test('chain: a walking leg is firm, an arm is loose; with no looseness the limb is the old stiff one', () => {
  assert.ok(firmOf(LIMB[4][2]) > 0.6 && firmOf(LIMB[7][2]) > 0.6 && firmOf(LIMB[3][2]) < 0.1 && firmOf(LIMB[0][2]) < 0.1);
  const lagOf = (use, o) => {
    const R = limbRig('ideoform', use);
    let Wd;
    for (let i = 0; i < 120; i++) Wd = R.step(0, 0, o);
    const t0 = tipOf(Wd, 0);
    let m = 0;
    for (let i = 1; i <= 60; i++) {
      Wd = R.step((i / 60) * 0.5, 0, o);
      m = Math.max(m, (i / 60) * 0.5 - (tipOf(Wd, 0)[0] - t0[0]));
    }
    return m;
  };
  const arm = lagOf(3),
    leg = lagOf(4),
    stiff = lagOf(3, { loose: 0 });
  assert.ok(arm > leg * 1.5, 'arm ' + arm.toFixed(3) + ' leg ' + leg.toFixed(3));
  assert.ok(Math.abs(stiff) < 0.02, 'stiff ' + stiff.toFixed(4));
  assert.ok(lagOf(3, { drag: 1.7 }) > 0);
});

test('chain: a slow frame does not make a firm limb jitter', () => {
  const c = { hang: 0, strand: 0.3, walk: 0, limbMode: 7 },
    K = newSkeleton(),
    Wd = newSkeleton(),
    W = Object.assign(newSwarms(), growthOf(1, 8192)),
    C = newChains();
  for (let i = 0; i < 80; i++) stepLimbs(0.05, 3, 'bat', c, 9);
  let worst = 0;
  for (let i = 0; i < 200; i++) {
    buildSkeleton(K, 'bat', 3, i * 0.05, 0, W);
    toWorld(K, Wd, Math.sin(i * 0.05) * 0.3, 0, 0, 0, 0, 1.5, 0, 1, 0.05);
    swayLimbs(C, Wd, 0.05, { L: 3, drag: 1, loose: 1 });
    if (i > 20)
      for (let b = 0; b < Wd.n; b++) if (Wd.lj[b] >= 0) worst = Math.max(worst, Math.hypot(Wd.va[b * 3], Wd.va[b * 3 + 1], Wd.va[b * 3 + 2]));
  }
  assert.ok(worst < 2.6, 'fastest limb bone: ' + worst.toFixed(2));
});

// ---- the mind
const run = (M, secs, c, each) => {
  for (let i = 0; i < secs * 60; i++) {
    stepMind(
      M,
      1 / 60,
      i / 60,
      Object.assign({ alive: true, busy: false, mood: 'content', L: 5, yaw: 0, camYaw: 1, camPit: 0.2, uses: () => [5, 7], rnd: Math.random }, c),
    );
    if (each) each(M, i / 60);
  }
};
test('mind: a thought holds the body, looks, flashes through, gathers, then lets go once', () => {
  const M = newMind();
  let ready = 0,
    held = 0,
    maxGaze = 0,
    minLean = 0,
    flash = [],
    tw = new Set(),
    order = [];
  think(M, 1.2, 0.3, 'content', false);
  run(M, THINK.content + 0.5, { busy: true }, (M, t) => {
    if (M.ready) ready++;
    if (M.hold) held++;
    maxGaze = Math.max(maxGaze, M.gaze);
    minLean = Math.min(minLean, M.lean);
    if (M.flash >= 0) flash.push(M.flash);
    for (let j = 0; j < 5; j++)
      if (M.tw[j] > 0.9 && !tw.has(j)) {
        tw.add(j);
        order.push(j);
      }
  });
  assert.equal(ready, 1);
  assert.ok(Math.abs(held / 60 - THINK.content) < 0.1, 'held for the thought: ' + held);
  assert.ok(maxGaze > 0.9, 'it looks');
  assert.ok(minLean < -0.7, 'it gathers');
  assert.ok(M.kick > 0 || M.lean > -0.2, 'and lets go');
  assert.ok(
    flash.length > 10 && flash[0] < 0.1 && flash[flash.length - 1] > 0.9 && flash.every((x, i) => !i || x >= flash[i - 1]),
    'the flash crosses',
  );
  assert.deepEqual(order, [0, 1, 2, 3, 4], 'a twitch runs down the limbs');
});
test('mind: mood sets how long it thinks; a dropped thought never acts; asleep it does nothing', () => {
  assert.ok(THINK.tired > THINK.content && THINK.content > THINK.bored);
  const M = newMind();
  let ready = 0,
    gazed = 0;
  think(M, 1, 0, 'content', true);
  run(M, 3, { busy: true }, (M) => {
    if (M.ready) ready++;
    gazed = Math.max(gazed, M.gaze);
  });
  assert.equal(ready, 0);
  assert.ok(gazed > 0.5);
  assert.ok(M.gaze < 0.05 && Math.abs(M.lean) < 0.05 && !M.hold, 'back at ease');
  const N = newMind();
  think(N, 1, 0, 'content', false);
  run(N, 0.3, { alive: false });
  assert.equal(N.ph, 0);
  assert.equal(N.gaze, 0);
  assert.ok(!N.hold);
});
test('mind: left alone it glances, twitches, pauses, hesitates and has reveries; busy, none of them', () => {
  const M = newMind(),
    revs = new Set(),
    says = new Set();
  run(M, 180, {}, (M) => {
    if (M.rev.j >= 0) revs.add(M.rev.use);
    if (M.doing) says.add(M.doing.split(':')[0]);
  });
  const c = M.count;
  assert.ok(c.glance > 8 && c.twitch > 20 && c.pause > 2 && c.dropped > 3 && c.reverie > 4, JSON.stringify(c));
  assert.ok([...revs].every((u) => u === 5 || u === 7) && revs.size === 2, 'only what it knows');
  for (const w of ['glancing at you', 'lost in a thought', 'hesitating', 'a reverie']) assert.ok(says.has(w), w);
  assert.equal(REMEMBERS.length, 10);
  const B = newMind();
  run(B, 60, { busy: true });
  assert.deepEqual(B.count, { thought: 0, dropped: 0, glance: 0, twitch: 0, reverie: 0, pause: 0 });
  const S2 = newMind();
  startle(S2, 2, 0.1);
  assert.ok(S2.draw > 0.5 && S2.tw[0] > 0);
  run(S2, 0.4, { busy: true });
  assert.ok(S2.gaze > 0.5, 'it looks at who touched it');
});
test('limbs: in a reverie one limb takes a remembered use and the others do not', () => {
  const c = { hang: 0, strand: 0.3, walk: 1, limbMode: 0, rev: { j: 2, use: 5 } };
  limbTarget('spider', 2, 6, c);
  assert.ok(tP[12] > 0.1, 'a blade');
  limbTarget('spider', 3, 6, c);
  assert.ok(tP[12] < 0.01);
  c.rev = null;
  limbTarget('spider', 2, 6, c);
  assert.ok(tP[12] < 0.01);
});
test('skeleton: a limb drawn in is shorter; the vapour is a tapering streak', () => {
  const c = { hang: 0, strand: 0.3, walk: 0, limbMode: 3 },
    K = newSkeleton(),
    W = Object.assign(newSwarms(), growthOf(1, 8192));
  for (let i = 0; i < 60; i++) stepLimbs(0.05, 3, 'ideoform', c, 9);
  const tip = (G) => {
    buildSkeleton(K, 'ideoform', 3, 0, 0, W, G);
    let m = 0;
    for (let i = 0; i < K.n; i++) if (K.kind[i] === 1) m = Math.max(m, Math.hypot(K.b[i * 3], K.b[i * 3 + 1], K.b[i * 3 + 2]));
    return m;
  };
  const free = tip(null),
    drawn = tip({ draw: 1, tw: new Float32Array(9) }),
    one = tip({ draw: 0, tw: new Float32Array(9).fill(1) });
  assert.ok(drawn < free * 0.8, 'drawn ' + drawn + ' free ' + free);
  assert.ok(Math.abs(one - free) < 1e-6);
  buildSkeleton(K, 'aurora', 3, 0, 0, W);
  for (let i = 1; i < 9; i++) {
    assert.equal(K.kind[i], 0);
    assert.ok(K.ra[i] < K.ra[i - 1] && K.a[i * 3] < K.a[i * 3 - 3]);
  }
});

test('needs: they stay in 0..1 and drift the right way', () => {
  const a = newNeeds();
  driftNeeds(a, 1000, 'active');
  for (const k of NEEDS) assert.equal(a[k], 0);
  const b = newNeeds();
  b.rest = 0;
  driftNeeds(b, 1, 'resting');
  assert.equal(b.rest, 1);
  const c = { attention: 1, rest: 0.2, curiosity: 1 };
  driftNeeds(c, 0.5, 'away');
  assert.ok(c.rest > 0.2 && c.attention < 1 && c.curiosity < 1);
});
test('needs: care fills, never past full; an unknown act does nothing', () => {
  const n = { attention: 0.9, rest: 0.5, curiosity: 0.1 };
  assert.ok(care(n, 'stroke'));
  assert.equal(n.attention, 1);
  care(n, 'play');
  assert.ok(n.curiosity > 0.5 && n.rest < 0.5);
  const m = { ...n };
  assert.equal(care(n, 'kick'), null);
  assert.deepEqual(n, m);
  for (const k in CARE) assert.ok(CARE[k].xp > 0 && CARE[k].xp < 0.1, k);
});
test('needs: mood order, and tired holds until rested', () => {
  assert.equal(moodOf({ attention: 1, rest: 1, curiosity: 1 }, 0), 'content');
  assert.equal(moodOf({ attention: 1, rest: 1, curiosity: 1 }, 1), 'joyful');
  assert.equal(moodOf({ attention: 0.1, rest: 1, curiosity: 0.1 }, 1), 'lonely');
  assert.equal(moodOf({ attention: 1, rest: 1, curiosity: 0.1 }, 0), 'bored');
  assert.equal(moodOf({ attention: 0, rest: 0.1, curiosity: 0 }, 1), 'tired');
  assert.equal(moodOf({ attention: 1, rest: 0.5, curiosity: 1 }, 0, 'tired'), 'tired');
  assert.equal(moodOf({ attention: 1, rest: 0.9, curiosity: 1 }, 0, 'tired'), 'content');
  for (const m of ['tired', 'lonely', 'bored', 'joyful', 'content']) assert.ok(MOOD[m]);
  assert.equal(growthRate({ attention: 0, rest: 0, curiosity: 0 }), 0.5);
  assert.equal(growthRate({ attention: 1, rest: 1, curiosity: 1 }), 1);
});

test('life: the fade clock and its stages', () => {
  const l = newLife(T0);
  assert.equal(fadeOf(l, T0), 0);
  assert.equal(fadeOf(l, T0 + 7 * DAY), 0.5);
  assert.equal(fadeOf(l, T0 + 99 * DAY), 1);
  l.skip = FADE_DAYS;
  assert.equal(fadeOf(l, T0), 1);
  assert.equal(stageOf(0), 'Corporeal');
  assert.equal(stageOf(0.3), 'Irrational');
  assert.equal(stageOf(0.5), 'Incorporeal');
  assert.equal(stageOf(0.9), 'Falling apart');
});
test('life: the saved record opens with format and version and round-trips', () => {
  const l = newLife(T0);
  l.xp = 11.5;
  l.needs.rest = 0.25;
  note(l, T0, 'feed');
  const o = JSON.parse(JSON.stringify(dumpLife(l, T0)));
  assert.deepEqual(Object.keys(o).slice(0, 2), ['format', 'version']);
  assert.equal(o.format, FORMAT);
  assert.equal(o.version, VERSION);
  const r = readLife(o, T0);
  assert.equal(r.xp, 11.5);
  assert.equal(r.needs.rest, 0.25);
  assert.equal(r.diary.length, 1);
  assert.equal(r.away, null);
  assert.equal(r.skip, 0, 'the preview slider is never saved');
});
test('life: an unknown format or version is refused; version 1 is still read', () => {
  assert.equal(readLife(null, T0), null);
  assert.equal(readLife({ format: 'other', version: 2, born: 1 }, T0), null);
  assert.equal(readLife({ format: FORMAT, version: 3, born: 1 }, T0), null);
  const r = readLife({ format: FORMAT, version: 1, born: T0, attended: T0, alive: true, xp: 4, seen: T0 }, T0);
  assert.equal(r.xp, 4);
  assert.deepEqual(r.needs, newNeeds());
});
test('life: bad numbers in a record are clamped, not trusted', () => {
  const r = readLife(
    { format: FORMAT, version: 2, born: T0, attended: T0, xp: 1e9, needs: { attention: 7, rest: -2, curiosity: 'x' }, diary: 'no' },
    T0,
  );
  assert.ok(r.xp < MAXLV);
  assert.equal(r.needs.attention, 1);
  assert.equal(r.needs.rest, 0);
  assert.equal(r.needs.curiosity, newNeeds().curiosity);
  assert.deepEqual(r.diary, []);
});
test('life: a day away grows it about a step, rests it, and says so without blame', () => {
  const l = newLife(T0);
  l.xp = 5.5;
  l.needs.rest = 0.1;
  const r = readLife(dumpLife(l, T0), T0 + DAY);
  assert.ok(r.xp > 6.1 && r.xp < 6.5, 'xp ' + r.xp);
  assert.equal(r.needs.rest, 1);
  assert.ok(r.needs.attention < 0.8);
  assert.equal(r.away.before.level, 6);
  assert.equal(r.away.after.level, 7);
  const t = awayText(r.away);
  assert.match(t, /24 hours/);
  assert.match(t, /grew to step 7/);
  assert.doesNotMatch(t, /neglect|sorry|fault|forgot/i);
});
test('life: growth stops once it starts to fade; a long absence dissolves it but keeps its level', () => {
  const l = newLife(T0);
  l.xp = 5;
  const a = readLife(dumpLife(l, T0), T0 + 7 * DAY),
    b = readLife(dumpLife(l, T0), T0 + 10 * DAY);
  assert.ok(a.xp <= 5 + 2.81 && Math.abs(a.xp - b.xp) < 1e-9);
  assert.ok(a.alive);
  assert.match(awayText(a.away), /vapour/);
  const c = readLife(dumpLife(l, T0), T0 + 15 * DAY);
  assert.equal(c.alive, false);
  assert.ok(c.xp >= 5);
  assert.match(awayText(c.away), /wake/);
  const d = readLife(dumpLife(c, T0 + 15 * DAY), T0 + 40 * DAY);
  assert.equal(d.alive, false);
  assert.match(awayText(d.away), /slept/);
});
test('life: the diary keeps the last twenty notes', () => {
  const l = newLife(T0);
  for (let i = 0; i < 50; i++) note(l, T0 + i, 'stroke');
  assert.equal(l.diary.length, 20);
  assert.equal(l.diary[19].t, T0 + 49);
});

test('build: every module is in the page once, with no import or export left, and the page is current', () => {
  const html = build(),
    js = html.slice(html.indexOf('<script>') + 8, html.indexOf('</script>'));
  for (const m of MODULES) assert.equal(js.split('// ==== module ' + m + '\n').length, 2, m);
  assert.doesNotMatch(js, /^\s*(import|export)\s/m);
  assert.ok(!html.includes('/*SCRIPT*/'));
  assert.doesNotMatch(html, /https?:\/\/(?!www\.w3\.org)/, 'the page must reach for nothing outside itself');
  assert.equal(fs.readFileSync(new URL('../sand-pet.html', import.meta.url), 'utf8'), html, 'sand-pet.html is stale: run node SandPet/build.js');
});

test('field: one pool: it counts the grains that are out of the bed and says where the ones it shed came to rest', () => {
  const F = makeField(600, 5),
    K = newSkeleton();
  addBone(K, 0, 0, 0, 0.2, 0, 0, 0.08, 0.08, 1, 1);
  const o = { k: 60, noise: 0, orbit: 1, target: 300, shed: 0, rate: 700, floor: () => -1, wall: 0.97, ceil: 0.97, surf: -9, intake: 8, beat: 1 };
  assert.equal(F.out, 0);
  for (let i = 0; i < 400; i++) stepField(F, K, 1 / 60, i / 60, o);
  assert.ok(F.out > 250 && F.out <= 300 && F.landed.length === 0, 'the body holds them: ' + F.out);
  for (let i = 0; i < 600; i++) stepField(F, K, 1 / 60, i / 60, { ...o, target: 0 });
  assert.ok(F.out < 30, 'nearly all are back in the bed: ' + F.out + ' still out');
  assert.ok(F.landed.length > 200 && F.landed.every((g) => g.length === 3 && g[1] < -0.9), 'and each said where it landed: ' + F.landed.length);
});
console.log('\n' + (n - bad) + '/' + n + ' passed');
process.exit(bad ? 1 : 0);
