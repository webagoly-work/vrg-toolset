// The creature, run with no page: creature.js is given a world each frame and its life is watched. node test/creature.test.js
import assert from 'node:assert/strict';
import { sheetAlive, sheetAt } from '../src/modules/fields.js';
import { newCreature } from '../src/modules/creature.js';
import { newLife } from '../src/modules/life.js';
import { isIncorp } from '../src/modules/forms.js';
import { setAnatomy } from '../src/modules/skeleton.js';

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
  DAY = 86400000,
  settings = (o) =>
    Object.assign(
      { cube: true, life: true, rest: false, light: false, manners: true, limbs: 6, limbMode: 0, limbAuto: true, shell: { cover: 1 } },
      o,
    );
// a world: water to hm above the floor (lq 1) or a dry bed (lq 0), a flat bed, the viewer in front
function world(o = {}) {
  const S = settings(o.S),
    life = Object.assign(newLife(T0), o.life),
    C = newCreature({ S, life, grains: o.grains || 1500, now: T0 });
  let t = 0,
    clock = T0;
  const W = {
    S,
    C,
    life,
    env: Object.assign({ energy: 0, hm: 1.4, lqMean: 1, bedY: () => -0.9, cam: [0, 0.5, 8], hand: null, RM: false }, o.env),
    // run for some seconds; each(frame) may look, and may return true to stop
    run(secs, each) {
      for (let i = 0; i < secs * 60; i++) {
        t += 1 / 60;
        clock += 1000 / 60;
        C.step(1 / 60, Object.assign({ t, now: clock }, W.env));
        if (each && each(C, t) === true) return true;
      }
      return false;
    },
    skip(days) {
      clock += days * DAY;
    },
  };
  return W;
}
const forms = (W, secs) => {
  const seen = [];
  W.run(secs, (C) => {
    if (seen[seen.length - 1] !== C.E.form) seen.push(C.E.form);
  });
  return seen;
};
const sound = (C) => {
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'pitch']) assert.ok(Number.isFinite(C.E[k]), k + ' is a number');
  for (let i = 0; i < C.n * 3; i++) assert.ok(Number.isFinite(C.FLD.p[i]), 'every grain has a place');
  for (let i = 0; i < C.WS.n * 3; i++) assert.ok(Number.isFinite(C.WS.a[i]) && Number.isFinite(C.WS.b[i]), 'every bone has a place');
};

test('in water with air above, a grown one lives the day it was described with, in order', () => {
  const W = world({ life: { xp: 17 } }),
    seen = forms(W, 150),
    day = seen.filter((f) => !isIncorp(f)).join(' ');
  assert.ok(
    /fish medusa bat spider platelet/.test(day.replace(/(\w+)( \1)+/g, '$1')),
    'swims, kicks up, flies, crawls and hangs, rests: ' + seen.join(' > '),
  );
  assert.ok(seen.some(isIncorp), 'and its day ends with a spell as a blob of itself');
  sound(W.C);
  assert.ok(Math.abs(W.C.E.x) <= 0.8 && W.C.E.y <= 0.86 && W.C.E.y >= -0.9, 'it stays in the glass');
});
test('what it can be follows how far it has grown: a sigil has only blob forms, a seed only its ideoform', () => {
  const young = world({ life: { xp: 5 } });
  assert.equal(young.C.E.form, 'ideoform', 'from before its first frame');
  const sig = forms(young, 60);
  assert.ok(sig.length > 2 && sig.every((f) => f === 'ideoform' || isIncorp(f)), sig.join(' > '));
  const seed = forms(world({ life: { xp: 0.5 } }), 30);
  assert.deepEqual([...new Set(seed)], ['ideoform']);
});
test('a dry bed gives it a different day, and no home at all another', () => {
  const terra = forms(world({ life: { xp: 17 }, env: { lqMean: 0, hm: 0.4 } }), 60);
  assert.ok(terra.includes('spider') && !terra.includes('fish') && !terra.includes('medusa'), terra.join(' > '));
  const W = world({ life: { xp: 17 }, S: { cube: false } }),
    free = forms(W, 60);
  assert.ok(free.includes('fish') && !free.includes('spider'), free.join(' > '));
  sound(W.C);
});
test('its body: grains gather on the skeleton, a change of form sheds some, and it gathers them again', () => {
  const W = world({ life: { xp: 12 }, S: { life: false } });
  W.run(14);
  const C = W.C,
    full = C.FLD.bound;
  assert.ok(full > C.GW.active * 0.7, 'nearly all its grains are on it: ' + full + ' of ' + C.GW.active);
  C.setForm('medusa');
  let least = full,
    beats = 0;
  W.run(1.2, () => {
    least = Math.min(least, C.FLD.bound);
    if (C.MO.hit && C.MO.on) beats++;
  });
  assert.ok(C.MO.on || beats >= 2, 'the change runs on its heartbeats');
  assert.ok(least < full - 20, 'the change throws grains off: ' + (full - least));
  W.run(9);
  assert.ok(!C.MO.on && C.E.form === 'medusa' && C.FLD.bound > full * 0.85, 'and it is whole again: ' + C.FLD.bound);
  assert.ok(C.eD.length === C.n * 4 && C.eP.length === C.n, 'ready to draw');
});
test('its shell follows a pattern of its own: grown from when it was born, alive all its life, gone as it fades and back when it is', () => {
  const W = world({ life: { xp: 16, born: T0 - 5 * DAY }, S: { life: false } }),
    C = W.C;
  C.setForm('fish');
  W.run(10);
  W.run(8, () => C.PL.n > 3);
  assert.ok(C.PF.kind === 'spots' && C.PF.age > 2000 && sheetAlive(C.PF) > 0.1, 'its pattern has grown: ' + sheetAlive(C.PF).toFixed(2));
  assert.ok(C.PL.pat && C.PL.n > 3 && C.PL.n < C.PL.of, 'and some of its bones carry a patch: ' + C.PL.n + ' of ' + C.PL.of);
  const mine = Float32Array.from({ length: C.PF.n }, (_, c) => sheetAt(C.PF, c));
  const V = world({ life: { xp: 16, born: T0 - 9 * DAY }, S: { life: false } });
  V.C.setForm('fish');
  V.run(10);
  let d = 0;
  for (let c = 0; c < C.PF.n; c++) d += Math.abs(mine[c] - sheetAt(V.C.PF, c));
  assert.ok(d / C.PF.n > 0.1, 'another individual has another pattern');
  W.S.shell.pattern = 'stripes';
  W.run(8);
  W.run(8, () => C.PL.n > 3); // its shell forms anew whenever its skeleton changes: give it the time
  assert.ok(
    C.PF.kind === 'stripes' && sheetAlive(C.PF) > 0.1 && C.PL.n > 3,
    'the owner can give it stripes: ' +
      C.PF.kind +
      ' ' +
      sheetAlive(C.PF).toFixed(2) +
      ' ' +
      C.PL.n +
      ' ' +
      C.E.form +
      ' fade ' +
      C.E.fade.toFixed(2),
  );
  W.S.shell.pattern = 'none';
  W.run(3);
  W.run(8, () => C.PL.n > 3);
  assert.ok(!C.PL.pat && C.PL.n > 3, 'or none: the shell is scattered as before');
  W.S.shell.pattern = 'spots';
  W.run(8);
  W.skip(9);
  W.run(40);
  assert.ok(sheetAlive(C.PF) < 0.02 && C.PL.n === 0, 'fading, its pattern dissolves and the shell with it: ' + sheetAlive(C.PF).toFixed(3));
  C.doCare('stroke', T0 + 30 * DAY);
  W.run(1);
  C.attend();
  W.run(25);
  sound(C);
  assert.ok(
    C.E.fade < 0.15 && sheetAlive(C.PF) > 0.1,
    'attended again, the pattern grows back: fade ' + C.E.fade.toFixed(2) + ', pattern ' + sheetAlive(C.PF).toFixed(2),
  );
});
test('unattended it fades: irrational, then incorporeal, then it falls apart into the sand; nothing is lost and it can be woken', () => {
  const W = world({ life: { xp: 14 } }),
    C = W.C;
  W.run(6);
  W.skip(4); // of fourteen days
  W.run(14);
  assert.ok(C.E.fade > 0.2 && C.E.fade < 0.43 && C.E.alive, 'four days: it is losing its shape');
  const odd = forms(W, 25);
  assert.ok(odd.some(isIncorp), 'its forms are no longer its creatures: ' + odd.join(' > '));
  W.skip(4);
  W.run(20);
  assert.equal(C.E.form, 'aurora', 'eight days: a white vapour');
  assert.ok(C.EN.white > 0.5);
  W.skip(7);
  W.run(40);
  assert.ok(!C.E.alive && !W.life.alive, 'fifteen days: it is gone into the sand');
  assert.ok(C.save === true, 'and the page is told to save that');
  W.run(12);
  assert.ok(C.FLD.bound < 30, 'no grain is on a body any more: ' + C.FLD.bound);
  sound(C);
  // shake the cube
  W.env.energy = 1;
  const woke = W.run(30, () => C.E.alive);
  assert.ok(woke && W.life.alive && W.life.born > T0, 'shaken, it comes back, born anew');
  W.env.energy = 0;
  W.run(10);
  assert.ok(C.E.fade < 0.05 && C.FLD.bound > 200, 'attended again, it gathers its grains');
});
test('care: a stroke gladdens it, a feed charges its inside, play makes it tumble through its forms, rest sends it to rest', () => {
  const W = world({ life: { xp: 16 } }),
    C = W.C;
  W.run(3);
  C.dirty = C.save = false;
  W.life.needs.attention = 0.3;
  C.doCare('stroke', T0 + 5000);
  assert.ok(C.E.joy > 0.5 && W.life.needs.attention > 0.3 && C.save && C.dirty && W.life.attended === T0 + 5000);
  assert.ok(C.MD.spark === 1, 'it starts at the touch');
  C.doCare('feed', T0 + 6000);
  assert.ok(C.E.fed === 1 && C.GW.charge[0] === 1);
  C.doCare('play', T0 + 7000);
  const tumble = forms(W, 6.5);
  assert.ok(tumble.length >= 4, 'a new form every second and a half: ' + tumble.join(' > '));
  W.S.rest = true;
  W.run(6);
  assert.equal(C.E.form, 'platelet', 'it rests on the surface where there is one');
  W.life.needs.rest = 0.99;
  C.dirty = false;
  W.run(0.2);
  assert.ok(!W.S.rest && C.dirty, 'rested, it gets up by itself');
});
test("its moods change what it does: lonely it comes to the viewer's side, tired it lies down unasked", () => {
  const W = world({ life: { xp: 12 }, env: { cam: [8, 0.5, 0] } }),
    C = W.C;
  W.life.needs.attention = 0.02;
  W.run(14, () => {
    W.life.needs.attention = 0.02;
  });
  assert.equal(C.E.mood, 'lonely');
  assert.ok(C.E.x > 0.4 && Math.abs(C.E.z) < 0.3, 'it waits on the side the viewer is on: x ' + C.E.x.toFixed(2));
  W.life.needs.attention = 0.9;
  W.life.needs.rest = 0.02;
  W.run(8, () => {
    if (W.life.needs.rest < 0.05) W.life.needs.rest = 0.02;
  });
  assert.equal(C.E.mood, 'tired');
  assert.ok(Math.hypot(C.E.vx, C.E.vy, C.E.vz) < 0.2, 'and does next to nothing');
});
test('a hand held still beside it is watched, then come at; none of it when the manners are off', () => {
  const W = world({ life: { xp: 14 }, S: { life: false } }),
    C = W.C;
  C.setForm('spider');
  W.run(4);
  W.env.hand = [0.9, 0.2];
  const said = new Set();
  let pushed = 0;
  W.run(9, () => {
    if (C.JS.doing) said.add(C.JS.doing);
    if (C.JS.hop) pushed = Math.hypot(C.E.vx, C.E.vz);
  });
  assert.ok(said.has('watching your hand') && said.has('pouncing'), [...said].join(', '));
  assert.ok(pushed > 0.8, 'the pounce is a push toward the hand: ' + pushed.toFixed(2));
  const Q = world({ life: { xp: 14 }, S: { life: false, manners: false }, env: { hand: [0.9, 0.2] } });
  Q.C.setForm('spider');
  Q.run(9);
  assert.deepEqual([Q.C.JS.count.pounce, Q.C.JS.watch], [0, 0]);
});
test('growth: a new step changes its limbs and what it knows, and tells the page; a form it has outgrown backwards is dropped', () => {
  const W = world({ life: { xp: 7.999 } }),
    C = W.C;
  W.run(1);
  const limbs0 = W.S.limbs,
    lv0 = C.GW.lv;
  C.dirty = false;
  W.life.xp = 20.5;
  W.run(0.5);
  assert.ok(C.GW.lv > lv0 && C.dirty && W.S.limbs >= limbs0 && C.GW.active > 0);
  W.S.life = false;
  C.setForm('spider');
  W.run(3);
  W.life.xp = 2.5;
  W.run(0.5);
  assert.equal(C.E.form, 'ideoform', 'a seed cannot stay a spider');
});
test('a body the user made stands where the ideoform would in its day, with its limbs on it', () => {
  setAnatomy(
    {
      nodes: [
        { x: 0.3, y: 0, v: 0.08 },
        { x: -0.3, y: 0, v: 0.05 },
        { x: 0, y: -0.3, v: 0.03 },
      ],
      lines: [
        [0, 1],
        [0, 2],
      ],
    },
    3,
  );
  const W = world({ life: { xp: 1.5 }, S: { limbs: 3 } }),
    seen = forms(W, 6);
  assert.ok(seen.includes('mine') && W.C.WS.n > 2, seen.join(' > '));
  sound(W.C);
  setAnatomy(null);
});
test('ten minutes of a life, sped up: nothing goes wrong, and it never leaves the glass', () => {
  const W = world({ life: { xp: 21 }, grains: 600 }),
    C = W.C;
  let lo = 9,
    hi = -9;
  for (let k = 0; k < 20; k++) {
    if (k === 6) C.doCare('play', T0);
    if (k === 9) W.env.hand = [0.5, 0];
    if (k === 12) ((W.env.hand = null), (W.env.lqMean = 0), (W.env.hm = 0.5));
    if (k === 15) W.S.cube = false;
    W.run(30, () => {
      lo = Math.min(lo, C.E.y);
      hi = Math.max(hi, C.E.y);
    });
    sound(C);
  }
  assert.ok(lo > -1.7 && hi < 1.2, 'height stayed between ' + lo.toFixed(2) + ' and ' + hi.toFixed(2));
});
console.log('\n' + (n - bad) + '/' + n + ' passed');
process.exit(bad ? 1 : 0);
