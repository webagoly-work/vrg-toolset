// What used to be page code and is now modules: the light bed, the camera's arithmetic, the settings record, the status line.
// node test/page.test.js
import assert from 'node:assert/strict';
import { HMAX, newBed, bedFresh, bedStep } from '../src/modules/bed.js';
import { cameraOf, tiltRows, viewOf, persp, mul, fovOf, project, norm, cross } from '../src/modules/view.js';
import { SET_KEYS, newSettings, packSettings, readSettings, applyView, VIEWS, VIEW_NAMES } from '../src/modules/settings.js';
import { doingText, readout } from '../src/modules/say.js';
import { newMatter, derive } from '../src/modules/matter.js';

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
const sum = (a) => a.reduce((s, x) => s + x, 0),
  spread = (a) => Math.max(...a) - Math.min(...a),
  near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, (m || '') + ' ' + a + ' is not ' + b);
const bedOf = (kind, L, vs = 0.25, vf = 0.7) => {
  const B = bedFresh(newBed(32), { vs, vf, L }),
    c = { swirlW: 0, shakeE: 0, L, vs, vf, MQ: derive(newMatter(kind)), T: 0 };
  return {
    B,
    c,
    run: (k, gx = 0, gz = 0) => {
      for (let i = 0; i < k; i++) bedStep(B, gx, gz, 1, c);
    },
  };
};

test('bed: a new bed takes the room of its state, with dunes as sand and level as fluid', () => {
  const s = bedOf('sand', 0),
    f = bedOf('sand', 1);
  near(sum(s.B.h) / s.B.NC / HMAX, 0.25, 0.02, 'sand fills its share');
  near(sum(f.B.h) / f.B.NC / HMAX, 0.7, 1e-6, 'fluid fills its larger share');
  assert.ok(spread(s.B.h) > 0.2 && spread(f.B.h) < 1e-6);
});
test('bed: sand at rest keeps its dunes and its volume; tilted it slides to the low side and holds a slope there', () => {
  const s = bedOf('sand', 0),
    v0 = sum(s.B.h);
  s.run(600);
  near(sum(s.B.h), v0, v0 * 0.01, 'volume');
  assert.ok(spread(s.B.h) > 0.1, 'the dunes stand: ' + spread(s.B.h));
  near(s.B.lqMean, 0, 0.01);
  s.run(1500, 1.2, 0);
  const G = s.B.G,
    left = sum(s.B.h.filter((_, i) => i % G < G / 2)),
    right = sum(s.B.h.filter((_, i) => i % G >= G / 2));
  assert.ok(Math.abs(left - right) > 0.12 * (left + right), 'it went to one side: ' + left.toFixed(1) + ' / ' + right.toFixed(1));
  near(sum(s.B.h), v0, v0 * 0.01, 'and none was lost');
  for (const x of s.B.h) assert.ok(x >= 0 && x <= HMAX);
});
test('bed: fluid runs level again after a tilt; as it turns from sand to fluid it grows to the fluid share', () => {
  const f = bedOf('sand', 1);
  f.run(400, 0.8, 0);
  assert.ok(spread(f.B.h) > 0.2, 'tilted, it piles to a side');
  f.run(3000);
  assert.ok(spread(f.B.h) < 0.08, 'set upright, it levels: ' + spread(f.B.h));
  near(f.B.lqMean, 1, 0.01);
  const t = bedOf('sand', 0);
  t.c.L = 1;
  t.run(600);
  near(sum(t.B.h) / t.B.NC / HMAX, 0.7, 0.02, 'room taken as fluid');
});
test('bed: what it is made of changes what it does: tilted the same, damp sand moves less than dry sand', () => {
  const moved = (kind) => {
    const b = bedOf(kind, 0),
      G = b.B.G;
    b.run(700, 1.0, 0);
    return Math.abs(sum(b.B.h.filter((_, i) => i % G < G / 2)) - sum(b.B.h.filter((_, i) => i % G >= G / 2)));
  };
  const dry = moved('sand'),
    damp = moved('damp');
  assert.ok(damp < dry * 0.9, 'damp ' + damp.toFixed(1) + ' against dry ' + dry.toFixed(1));
});
test('view: the camera looks at the cube from where it is put, with right, up and forward square to each other', () => {
  const k = cameraOf(0.62, 0.36, 8.2);
  near(Math.hypot(k.C[0], k.C[1] + 0.25, k.C[2]), 8.2, 1e-9, 'distance');
  for (const [a, b] of [
    [k.f, k.r],
    [k.f, k.u],
    [k.r, k.u],
  ])
    near(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], 0, 1e-9, 'square');
  near(Math.hypot(...k.u), 1, 1e-9);
  assert.deepEqual(norm([0, 0, 0]), [0, 0, 0]);
  assert.deepEqual(cross([1, 0, 0], [0, 1, 0]), [0, 0, 1]);
});
test('view: what it looks at is the middle of the screen; a point to its right is right of that, one above is higher', () => {
  const k = cameraOf(0.3, 0.2, 8),
    asp = 1.5,
    VP = mul(persp(fovOf(asp), asp, 0.5, 40), viewOf(k)),
    at = (p) => project(VP, p, 900, 600),
    c = at([0, -0.25, 0]);
  near(c[0], 450, 1e-3);
  near(c[1], 300, 1e-3);
  assert.ok(at([k.r[0], -0.25 + k.r[1], k.r[2]])[0] > 460);
  assert.ok(at([0, 0.5, 0])[1] < 290);
});
test('view: a narrow screen gets a wider view, never past the limit; the tilt is a rotation', () => {
  assert.equal(fovOf(1.6), 0.6);
  assert.ok(fovOf(0.45) > fovOf(0.7) && fovOf(0.7) > 0.6 && fovOf(0.05) === 1.25);
  const R = tiltRows(0.4, -0.3);
  for (let i = 0; i < 3; i++) near(Math.hypot(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]), 1, 1e-9, 'row ' + i);
  assert.deepEqual(tiltRows(0, 0), [1, -0, 0, 0, 1, -0, 0, 0, 1]);
});
test('settings: what is chosen is kept as a named record and comes back the same', () => {
  const S = newSettings(false);
  S.vs = 0.4;
  applyView(S, 'pet');
  S.limbs = 7;
  S.skin.amt = 0.8;
  S.shell.cover = 0.5;
  const o = JSON.parse(JSON.stringify(packSettings(S)));
  assert.deepEqual([o.format, o.version], ['vrg-sandpet-settings', 1]);
  assert.ok(!('life' in o) && !('L' in o) && !('limbMode' in o), 'only what is meant to be kept');
  const T = newSettings(false);
  assert.equal(readSettings(T, o), true);
  for (const k of SET_KEYS) assert.deepEqual(T[k], S[k], k);
  assert.deepEqual(T.skin, S.skin);
  assert.deepEqual(T.shell, S.shell);
});
test('settings: three views: the cube alone, the creature alone, the one in the other; an older record that had no cube is the creature alone', () => {
  const S = newSettings(false);
  assert.deepEqual([S.view, S.cube, S.pet], ['both', true, true]);
  assert.deepEqual([applyView(S, 'cube').cube, S.pet], [true, false]);
  assert.deepEqual([applyView(S, 'pet').cube, S.pet], [false, true]);
  assert.equal(applyView(S, 'nonsense').view, 'pet', 'an unknown view changes nothing');
  const T = newSettings(false);
  readSettings(T, { format: 'vrg-sandpet-settings', version: 1, cube: false });
  assert.deepEqual([T.view, T.cube, T.pet], ['pet', false, true]);
  const U = newSettings(false);
  readSettings(U, { format: 'vrg-sandpet-settings', version: 1, view: 'cube', cube: false });
  assert.deepEqual([U.view, U.cube, U.pet], ['cube', true, false], 'the view decides, not the old key');
  assert.deepEqual(Object.keys(VIEW_NAMES), VIEWS);
});
test('settings: an older record with no name is still read; another format, or a value of the wrong kind, is refused', () => {
  const S = newSettings(false);
  assert.equal(readSettings(S, { vs: 0.33, engine: 'bed', skin: { amt: 0.5, hide: 'yes' } }), true);
  assert.deepEqual([S.vs, S.engine, S.skin.amt, S.skin.hide], [0.33, 'bed', 0.5, false]);
  const T = newSettings(false);
  assert.equal(readSettings(T, { format: 'something-else', version: 1, vs: 0.9 }), false);
  assert.equal(readSettings(T, { format: 'vrg-sandpet-settings', version: 2, vs: 0.9 }), false);
  assert.equal(readSettings(T, null), false);
  readSettings(T, { vs: 'a lot', cube: 1, limbs: null });
  assert.deepEqual([T.vs, T.cube, T.limbs], [0.25, true, 5]);
  assert.ok(newSettings(true).grains < newSettings(false).grains, 'fewer grains where less motion is asked for');
});
const state = (o = {}) => ({
  E: Object.assign({ alive: true, form: 'fish', fade: 0, since: 5, play: 0, mood: 'content', ghost: 0, pres: 0, st: {} }, o.E),
  AR: Object.assign({ busy: 0 }, o.AR),
  MD: Object.assign({ doing: '' }, o.MD),
  JS: Object.assign({ doing: '' }, o.JS),
  S: Object.assign({ cube: true, limbs: 5, limbMode: 0, rest: false }, o.S),
  GW: { lv: 9, active: 4200 },
  state: 'Fluid',
  full: 0.7,
});
test('say: what it is doing is told by what matters most', () => {
  const d = (o) => doingText(state(o));
  assert.equal(d({ E: { rollT: 0.5 } }), 'rolling right round');
  assert.equal(d({ E: { since: 0.5 } }), 'changing form');
  assert.equal(d({ JS: { doing: 'watching your hand' }, MD: { doing: 'about to move' } }), 'watching your hand');
  assert.equal(d({ MD: { doing: 'about to move' } }), 'about to move');
  assert.equal(d({ E: { play: 3 }, JS: { doing: 'bobbing' } }), 'playing');
  assert.equal(d({ E: { mood: 'tired' } }), 'resting');
  assert.equal(d({ S: { rest: true } }), 'resting');
  assert.equal(d({ E: { mood: 'lonely' } }), 'waiting near you');
  assert.equal(d({ E: { form: 'spider', st: { inv: 1 } } }), 'crawling on the ceiling');
  assert.match(d({ E: { form: 'spider', st: { hang: 1 }, dwell: 3, age: 0 } }), /strand/);
  assert.equal(d({ E: { form: 'platelet', st: { float: 1 } } }), 'resting on the surface');
  assert.match(d({ E: { form: 'amoeba', arms: 1 }, AR: { busy: 2 } }), /^2 arms reaching out by themselves/);
  assert.match(d({ E: { ghost: 0.9 } }), /, as a blob of light$/);
});
test('say: the whole line names it, its mood, its step, its stage, its limbs, its grains and its home', () => {
  const t = readout(state());
  assert.match(t, /^<b>Angelfish<\/b>, /);
  assert.match(t, /Servitor, step 9\. Corporeal, 5 limbs as .+, 4,200 grains\. Cube: fluid, 70% full\.$/);
  assert.match(readout(state({ E: { fade: 0.5 } })), /Incorporeal/);
  assert.match(readout(state({ E: { form: 'orb' } })), /Incorporeal/);
  const z = readout(state({ E: { alive: false, pres: 0.4 } }));
  assert.match(z, /^<b>Asleep in the sand\.<\/b> Swirl or shake the cube, or tap the light to wake it: 40%\./);
  const free = readout(state({ E: { alive: false }, S: { cube: false } }));
  assert.match(free, /^<b>Asleep\.<\/b> Tap the light to wake it\.$/);
});
console.log('\n' + (n - bad) + '/' + n + ' passed');
process.exit(bad ? 1 : 0);
