// The creature's parts on their own: its day (day.js), how it moves (move.js), its manners applied to its body (manners.js).
// node test/day.test.js
import assert from 'node:assert/strict';
import { homeKind, makeDay, dayStep, ponderOn, stepDay } from '../src/modules/day.js';
import { stepMove, stepRoll } from '../src/modules/move.js';
import { stepManners } from '../src/modules/manners.js';
import { newMind, stepMind } from '../src/modules/mind.js';
import { newSpider } from '../src/modules/spider.js';
import { isIncorp } from '../src/modules/forms.js';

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
// a seeded chance, so a test sees the same day every time
const dice =
  (seed = 7) =>
  () => ((seed = (seed * 16807) % 2147483647), (seed - 1) / 2147483646);
const body = (o) =>
  Object.assign(
    {
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      walk: 0,
      inv: 0,
      hang: 0,
      form: 'ideoform',
      since: 5,
      age: 0,
      fade: 0,
      play: 0,
      playT: 0,
      oddT: 0,
      mood: 'content',
      surf: 0.4,
      goal: [0, 0, 0],
      st: { sp: 0.3 },
      kind: '',
      burst: 0,
      alive: true,
    },
    o,
  );
const world = (o = {}) => {
  const E = body(o.E),
    w = Object.assign(
      {
        S: Object.assign({ cube: true, life: true, rest: false, light: false, manners: true }, o.S),
        MD: newMind(),
        JS: newSpider(),
        AR: { lead: [0, 0, 0] },
        GW: { lv: o.lv == null ? 17 : o.lv },
        rnd: dice(o.seed),
        bedY: () => -0.9,
        floorY: () => -0.9,
        cam: [0, 0.5, 8],
        lqMean: 1,
        medC: 0.5,
        RM: false,
        forms: [],
        setForm(f) {
          if (f !== E.form) w.forms.push(f);
          E.form = f;
        },
      },
      o.w,
    );
  return { E, w };
};
const names = (p) => p.map((s) => s.f).join(' ');

test('day: the home it is in is none, a dry bed, water with air above, or water to the top', () => {
  assert.deepEqual(
    [homeKind(false, 1, 0), homeKind(true, 0.2, 0), homeKind(true, 0.9, 0.4), homeKind(true, 0.9, 0.95)],
    ['free', 'terra', 'aqua', 'full'],
  );
});
test('day: in water with air above, its day is the one it was described with, and ends with a spell as a blob', () => {
  const { E, w } = world(),
    p = makeDay('aqua', E, w);
  assert.match(names(p), /^fish fish medusa bat spider spider platelet \w+$/);
  assert.ok(isIncorp(p[p.length - 1].f));
  assert.ok(p[4].inv && p[5].hang && p[6].float, 'it crawls the ceiling, hangs on a strand, floats');
  E.x = 0.3;
  E.z = -0.2;
  assert.deepEqual(p[2].g(), [0.3, E.surf - 0.1, -0.2], 'the medusa kicks straight up to the surface from where it is');
  near(p[6].g()[1], E.surf + 0.03, 1e-9);
  for (let i = 0; i < 30; i++) {
    const g = p[0].g();
    assert.ok(Math.abs(g[0]) <= 0.6 && g[1] <= E.surf - 0.28 + 1e-9 && g[1] >= -0.8, 'a fish swims under the surface: ' + g[1]);
  }
});
function near(a, b, e) {
  assert.ok(Math.abs(a - b) <= e, a + ' is not ' + b);
}
test('day: other homes give other days: no swimming on a dry bed, no ceiling with no home, no air to fly in water to the top', () => {
  const { E, w } = world();
  const terra = names(makeDay('terra', E, w)),
    full = names(makeDay('full', E, w)),
    free = names(makeDay('free', E, w));
  assert.ok(/^spider spider bat spider spider ideoform/.test(terra) && !/fish|medusa/.test(terra), terra);
  assert.equal(full, 'fish fish medusa platelet');
  assert.ok(/fish/.test(free) && !/spider|platelet/.test(free), free);
  assert.ok(makeDay('terra', E, w)[0].ground, 'on a dry bed it walks the ground');
});
test('day: it only takes forms it has grown into; before any creature, the blob forms are its whole day', () => {
  const young = world({ lv: 9 });
  assert.match(names(makeDay('aqua', young.E, young.w)), /^fish fish \w+$/, 'at step 9 only the fish, then a blob');
  const sigil = world({ lv: 5 }),
    p = makeDay('aqua', sigil.E, sigil.w);
  assert.ok(p.length > 2 && p[0].f === 'ideoform' && p.slice(1).every((s) => isIncorp(s.f)), names(p));
  const seed = world({ lv: 1 });
  assert.equal(names(makeDay('aqua', seed.E, seed.w)), 'ideoform');
});
test('day: a step is taken in order and round again, and sets its form, goal and stay', () => {
  const { E, w } = world();
  E.plan = makeDay('aqua', E, w);
  E.step = -1;
  const seen = [];
  for (let i = 0; i < E.plan.length + 2; i++) {
    dayStep(E, w);
    seen.push(E.form);
    assert.ok(E.st === E.plan[E.step] && E.age === 0 && E.dwell === E.st.dw && E.goal.length === 3);
  }
  assert.equal(seen.slice(0, 7).join(' '), 'fish fish medusa bat spider spider platelet');
  assert.equal(seen[E.plan.length], 'fish', 'and round again');
  dayStep(E, w, [9, 9, 9]);
  assert.deepEqual(E.goal, [9, 9, 9], 'a place already thought of is taken as it is');
});
test('day: it thinks before it goes: a place is asked for once, and given only when the thought is done', () => {
  const { E, w } = world();
  let asked = 0;
  const mk = () => (asked++, [0.5, 0.2, 0.1]);
  assert.equal(ponderOn(E, w.MD, mk), null, 'not at once');
  assert.ok(E.pend && w.MD.ph === 1 && E.pondered);
  let g = null,
    t = 0;
  for (let i = 0; i < 600 && !g; i++) {
    t += 1 / 60;
    stepMind(w.MD, 1 / 60, t, { alive: true, busy: false, mood: 'content', L: 5, yaw: 0, camYaw: 0, camPit: 0, uses: () => [0] });
    g = ponderOn(E, w.MD, mk);
  }
  assert.deepEqual(g, [0.5, 0.2, 0.1]);
  assert.ok(asked === 1 && E.pend === null && t > 0.3, 'after ' + t.toFixed(2) + ' s of thought');
});
test('day: what overrides its day, in order: vapour when far faded, odd blob forms when fading, play, rest, loneliness', () => {
  let W = world({ E: { fade: 0.6, form: 'fish' } });
  stepDay(W.E, 1 / 60, 1, W.w);
  assert.equal(W.E.form, 'aurora');
  W = world({ E: { fade: 0.3, form: 'fish' } });
  stepDay(W.E, 1 / 60, 1, W.w);
  assert.ok(isIncorp(W.E.form), 'fading, a creature loses its shape: ' + W.E.form);
  W = world({ E: { play: 4, form: 'fish' } });
  for (let i = 0; i < 200; i++) stepDay(W.E, 1 / 60, i / 60, W.w);
  assert.ok(W.w.forms.length >= 2 && !W.w.forms.includes('aurora') && W.E.st.sp === 0.55, 'play: ' + W.w.forms.join(' '));
  W = world({ E: { mood: 'tired', form: 'fish' } });
  stepDay(W.E, 1 / 60, 1, W.w);
  assert.ok(W.E.form === 'platelet' && W.E.st.float && Math.abs(W.E.goal[1] - (W.E.surf + 0.03)) < 1e-9, 'tired in water: it floats');
  W = world({ E: { mood: 'tired', form: 'spider' }, w: { lqMean: 0 } });
  stepDay(W.E, 1 / 60, 1, W.w);
  assert.ok(W.E.form === 'ideoform' && W.E.goal[1] < -0.5, 'tired on a dry bed: it settles low');
  W = world({ E: { mood: 'lonely', form: 'fish' }, w: { cam: [0, 0.5, -8] } });
  stepDay(W.E, 1 / 60, 1, W.w);
  assert.ok(W.E.goal[2] < -0.6 && Math.abs(W.E.goal[0]) < 1e-9, 'lonely: to the side the viewer is on');
  W = world({ S: { rest: true }, E: { form: 'bat' } });
  stepDay(W.E, 1 / 60, 1, W.w);
  assert.equal(W.E.form, 'platelet', 'asked to rest, it rests whatever its mood');
});
test('day: left to itself it starts its day for the home it is in, and a new day when the home changes', () => {
  const { E, w } = world();
  assert.equal(stepDay(E, 1 / 60, 0, w), 'aqua');
  assert.ok(E.kind === 'aqua' && E.step === 0 && E.form === 'fish' && E.plan.length === 8);
  w.lqMean = 0;
  assert.equal(stepDay(E, 1 / 60, 0.1, w), 'terra');
  assert.ok(E.kind === 'terra' && E.form === 'spider' && E.st.ground);
  near(E.goal[1], -0.9 + 0.16, 1e-9);
  E.age = 15;
  stepDay(E, 1 / 60, 0.2, w);
  assert.equal(E.step, 1, 'a step that takes too long is given up for the next');
});
test('day: with its life switched off it keeps the form it was given and only wanders', () => {
  const { E, w } = world({ S: { life: false }, E: { form: 'bat', age: 8 } });
  for (let i = 0; i < 900; i++) {
    stepMind(w.MD, 1 / 60, i / 60, { alive: true, busy: false, mood: 'content', L: 5, yaw: 0, camYaw: 0, camPit: 0, uses: () => [0] });
    stepDay(E, 1 / 60, i / 60, w);
    if (Math.hypot(...E.goal) > 0) E.age += 1 / 60;
  }
  assert.ok(E.form === 'bat' && w.forms.length === 0 && Math.hypot(...E.goal) > 0, 'it has somewhere to go, as a bat');
});
const go = (W, secs, each) => {
  for (let i = 0; i < secs * 60; i++) {
    stepMove(W.E, 1 / 60, W.w);
    stepRoll(W.E, 1 / 60, W.w);
    if (each) each(W.E);
  }
};
test('move: it goes to its goal and stops there, turns to face the way it goes, and stays in the glass', () => {
  const W = world({ E: { goal: [0.5, 0.3, 0.5], st: { sp: 0.4 } } });
  go(W, 1);
  near(W.E.yaw, Math.PI / 4, 0.15); // on the way, it faces where it goes
  go(W, 7);
  assert.ok(Math.hypot(W.E.x - 0.5, W.E.y - 0.3, W.E.z - 0.5) < 0.03, 'arrived: ' + [W.E.x, W.E.y, W.E.z].map((v) => v.toFixed(2)));
  assert.ok(Math.hypot(W.E.vx, W.E.vy, W.E.vz) < 0.02, 'and still');
  const out = world({ E: { goal: [3, 3, -3], st: { sp: 1 } } });
  go(out, 10);
  assert.deepEqual([out.E.x, out.E.y, out.E.z], [0.8, 0.86, -0.8], 'a goal outside is not reached');
  const free = world({ S: { cube: false }, E: { goal: [3, 0, 0], st: { sp: 1 } } });
  go(free, 10);
  assert.ok(free.E.x > 2, 'with no home there is no glass');
});
test('move: thinking it hardly moves, just after a change of form it lunges then gathers, a medusa goes in pulses', () => {
  const dist = (o, wo, secs = 1) => {
    const W = world({ E: Object.assign({ goal: [0.7, 0, 0], st: { sp: 0.4 } }, o), w: wo });
    go(W, secs);
    return W.E.x;
  };
  const plain = dist({});
  const W = world({ E: { goal: [0.7, 0, 0], st: { sp: 0.4 } } });
  W.w.MD.hold = 1;
  go(W, 1);
  assert.ok(W.E.x < plain * 0.15, 'held by a thought: ' + W.E.x.toFixed(3) + ' against ' + plain.toFixed(3));
  assert.ok(dist({ since: 0.1 }) > plain * 1.6 && dist({ since: 0.8 }) < plain * 0.5);
  assert.ok(dist({ form: 'medusa' }, { medC: 1 }) > dist({ form: 'medusa' }, { medC: 0 }) * 4, 'the stroke of the bell is what moves it');
  assert.ok(dist({ mood: 'bored' }) > plain * 1.3 && dist({}, { RM: true }) < plain * 0.75);
});
test('move: a fish pitches up as it climbs, a spider does not; it walks only on its legs; its arms can draw it aside', () => {
  const fish = world({ E: { form: 'fish', goal: [0.3, 0.8, 0], st: { sp: 0.4 } } });
  go(fish, 0.8);
  assert.ok(fish.E.pitch > 0.2, 'pitch ' + fish.E.pitch.toFixed(2));
  const sp = world({ E: { form: 'spider', goal: [0.6, 0.3, 0], st: { sp: 0.3, walk: 1 } } });
  go(sp, 0.8);
  assert.ok(Math.abs(sp.E.pitch) < 1e-9 && sp.E.walk > 0.5 && fish.E.walk === 0);
  const arms = world({ E: { arms: [1], goal: [0, 0, 0], st: { sp: 0.3 } } });
  arms.w.AR.lead = [0, 1, 0];
  go(arms, 1);
  assert.ok(arms.E.y > 0.05, 'where its arms agree, the body is drawn after: ' + arms.E.y.toFixed(3));
});
test('move: it banks into a turn; glad and moving it rolls right round once, never on the ceiling or as a spider', () => {
  const W = world({ E: { form: 'fish', goal: [0, 0, 0.7], st: { sp: 0.5 }, mood: 'joyful', nRoll: 0.2 } });
  let bank = 0,
    turned = 0,
    last = 0;
  go(W, 4, (E) => {
    bank = Math.max(bank, Math.abs(E.bank));
    turned = Math.max(turned, Math.abs(E.roll));
    last = E.roll;
  });
  assert.ok(bank > 0.05, 'bank ' + bank.toFixed(2));
  near(turned, 2 * Math.PI, 0.2);
  assert.equal(last, 0, 'and it is upright again after');
  const sp = world({ E: { form: 'spider', inv: 1, goal: [0.7, 0, 0], st: { sp: 0.5, inv: 1 }, mood: 'joyful', nRoll: 0.2 } });
  let any = 0;
  go(sp, 4, (E) => (any = Math.max(any, Math.abs(E.roll), Math.abs(E.bank))));
  assert.equal(any, 0);
});
const manners = (W, secs, hand, each) => {
  let t = 0;
  for (let i = 0; i < secs * 60; i++) {
    t += 1 / 60;
    stepManners(W.E, 1 / 60, t, { S: W.w.S, MD: W.w.MD, JS: W.w.JS, RM: W.w.RM, L: 6, gy: 0, hand, camDir: [Math.PI / 2, 0] });
    if (each) each(W.E, W.w.JS);
  }
};
test('manners: a hand to its right on the screen is seen to that side, nearer as it comes nearer', () => {
  // the viewer is along +z; to the viewer's right is -x
  const W = world({ E: { form: 'spider', yaw: Math.PI / 2 } });
  let seen = null;
  manners(W, 0.5, [0.8, 0], (E, JS) => (seen = JS));
  assert.ok(W.E.handD > 0.3 && W.E.handD < 0.4);
  manners(W, 0.2, null);
  assert.equal(W.E.handD, null, 'no hand, nothing kept of it');
  assert.ok(seen.watch >= 0);
});
test('manners: the pounce pushes the body at the hand, a start pushes it back, and both only for a body with a front', () => {
  const W = world({ E: { form: 'spider' } });
  let push = 0,
    said = new Set();
  manners(W, 9, [0.9, 0.1], (E, JS) => {
    if (JS.doing) said.add(JS.doing);
    if (JS.hop) push = Math.max(push, Math.hypot(E.vx, E.vz));
    E.vx *= 0.9;
    E.vz *= 0.9;
    E.vy *= 0.9;
  });
  assert.ok(said.has('watching your hand') && said.has('pouncing') && push > 0.5, [...said].join(', ') + ' push ' + push.toFixed(2));
  assert.ok(W.E.burst > 0, 'a pounce throws grains off');
  assert.equal(W.w.MD.lift, W.w.JS.lift, 'and the limbs it lifts are given to the skeleton');
  for (const o of [
    { E: { form: 'orb' } },
    { E: { form: 'spider', fade: 0.4 } },
    { E: { form: 'spider' }, S: { light: true } },
    { E: { form: 'spider' }, S: { manners: false } },
    { E: { form: 'spider' }, w: { RM: true } },
  ]) {
    const Q = world(o);
    manners(Q, 9, [0.9, 0.1]);
    assert.deepEqual([Q.w.JS.count.pounce, Q.E.vx, Q.E.handD], [0, 0, null], JSON.stringify(o));
  }
});
test('manners: greeted, it lifts its front pair and no other limb', () => {
  const W = world({ E: { form: 'spider' } });
  // spider.js is told the pair through its input; what it lifts when greeting shows which they were
  W.E.greet = 0.3;
  let lifted = new Set();
  manners(W, 2, null, (E, JS) => JS.lift.forEach((v, j) => v > 0.3 && lifted.add(j)));
  assert.ok(lifted.size >= 1 && lifted.size <= 2, 'limbs lifted in greeting: ' + [...lifted]);
});
console.log('\n' + (n - bad) + '/' + n + ' passed');
process.exit(bad ? 1 : 0);
