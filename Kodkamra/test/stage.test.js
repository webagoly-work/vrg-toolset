// node --test Kodkamra/test/ : seam S7', the stage's arithmetic, and the scenes the page starts with.
// Its facts: the cloud's centre stays fixed under orbit; pick returns the point drawn under the pointer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { orbitCamera, cameraVP, projectPoint, pixelScale, fitDistance, orbitDrag, pickPoint, glassLines, CAM_PITCH } from '../src/modules/camera.js';
import { SCENES, SCENE_NAMES } from '../src/modules/scenes.js';
import { checkRecipe, evaluate, stackRecipe } from '../src/modules/recipe.js';
import { checkCloud, boundsOf, newCloud, withColumn } from '../src/modules/cloud.js';
import { MORPHS } from '../src/modules/morph-paired.js';
import { GLASS_GLSL, glslDeclares } from '../src/modules/look.js';
import { shapeCloud } from '../src/modules/sources.js';

const near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, (what || '') + ' ' + a + ' is not within ' + e + ' of ' + b);
const W = 800, H = 600;

test('stage: the target stays in the middle of the screen however the camera is turned', () => {
  for (const target of [[0, 0, 0], [1, -2, 0.5]])
    for (let yaw = -4; yaw < 4; yaw += 0.7)
      for (const pitch of [-1.4, -0.5, 0, 0.9, 1.45]) {
        const { vp } = cameraVP({ yaw, pitch, dist: 5, target }, W / H),
          [x, y, d] = projectPoint(vp, target, W, H);
        near(x, W / 2, 1e-2, 'x');
        near(y, H / 2, 1e-2, 'y');
        near(d, 5, 1e-4, 'distance');
      }
});
test('stage: up on the screen is up in the world, right is right, and nearer is larger', () => {
  const cam = { yaw: 0.6, pitch: 0.3, dist: 5 },
    { vp } = cameraVP(cam, W / H),
    k = orbitCamera(cam),
    mid = projectPoint(vp, [0, 0, 0], W, H);
  assert.ok(projectPoint(vp, [0, 1, 0], W, H)[1] < mid[1], 'y goes up');
  assert.ok(projectPoint(vp, k.r, W, H)[0] > mid[0], 'the camera\'s right is to the right');
  assert.ok(projectPoint(vp, k.f.map((v) => -v), W, H)[2] < mid[2], 'towards the camera is nearer');
  near(Math.hypot(...k.C), 5, 1e-9, 'it is at its distance');
  // one unit across, at distance 1, covers pixelScale pixels
  const flat = cameraVP({ yaw: 0, pitch: 0, dist: 1 }, W / H, 0.9).vp;
  near(projectPoint(flat, [0.1, 0, 0], W, H)[0] - W / 2, 0.1 * pixelScale(H), 1e-2, 'pixels');
});
test('stage: a drag turns it, the pitch stops short of the top, the zoom keeps its limits', () => {
  let cam = { yaw: 0, pitch: 0, dist: 5 };
  cam = orbitDrag(cam, 100, 0);
  assert.ok(cam.yaw < 0 && cam.pitch === 0);
  cam = orbitDrag(cam, 0, 99999);
  assert.equal(cam.pitch, CAM_PITCH);
  assert.equal(orbitDrag(cam, 0, 0, 1000).dist, 0.5);
  assert.equal(orbitDrag(cam, 0, 0, 0.0001).dist, 40);
  near(orbitDrag(cam, 0, 0, 2).dist, 2.5, 1e-9);
});
test('stage: from the fitting distance a box is wholly on the screen, from any side, wide or tall', () => {
  const b = { lo: [-1.3, -1.3, -1.3], hi: [1.3, 1.3, 1.3] },
    corners = [...Array(8)].map((_, i) => [i & 1 ? 1.3 : -1.3, i & 2 ? 1.3 : -1.3, i & 4 ? 1.3 : -1.3]);
  for (const [w, h] of [[800, 600], [390, 844]]) {
    const dist = fitDistance(b, w / h);
    for (let yaw = 0; yaw < 6.3; yaw += 0.5)
      for (const pitch of [-1.2, 0, 0.6, 1.4]) {
        const { vp } = cameraVP({ yaw, pitch, dist }, w / h);
        for (const c of corners) {
          const [x, y, d] = projectPoint(vp, c, w, h);
          assert.ok(d > 0 && x >= -0.5 && x <= w + 0.5 && y >= -0.5 && y <= h + 0.5, 'a corner is off a ' + w + ' by ' + h + ' screen');
        }
      }
  }
});
test('stage: pick returns the point drawn under the pointer, the nearer of two, and none in empty space', () => {
  const c = shapeCloud({ shape: 'sphere', n: 3000, size: [2, 0, 0], seed: 4 }),
    cam = { yaw: 0.4, pitch: 0.2, dist: 6 },
    { vp } = cameraVP(cam, W / H),
    k = orbitCamera(cam),
    P = c.columns.P.data,
    opts = { size: 0.02, slack: 0 };
  let tried = 0;
  for (let i = 0; i < c.n; i += 13) {
    // a point on the side facing the camera, away from the rim, has nothing in front of it
    if (P[i * 3] * k.f[0] + P[i * 3 + 1] * k.f[1] + P[i * 3 + 2] * k.f[2] > -0.5) continue;
    const [x, y] = projectPoint(vp, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], W, H),
      got = pickPoint(c, vp, W, H, x, y, opts),
      g = projectPoint(vp, [P[got * 3], P[got * 3 + 1], P[got * 3 + 2]], W, H);
    assert.ok(got >= 0);
    assert.ok(Math.hypot(g[0] - x, g[1] - y) <= 6, 'the picked point is drawn at the pointer');
    assert.ok(g[2] <= projectPoint(vp, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], W, H)[2] + 1e-6, 'and none nearer was passed over');
    tried++;
  }
  assert.ok(tried > 40, tried + ' points tried');
  assert.equal(pickPoint(c, vp, W, H, 5, 5, opts), -1);
  // two points in one line of sight: the nearer wins
  const two = withColumn(newCloud(2, { units: 'stage' }), 'P', 3, 'f32', [...k.f, ...k.f.map((v) => -v)]);
  assert.equal(pickPoint(two, vp, W, H, W / 2, H / 2, opts), 1);
  assert.equal(pickPoint(two, vp, W, H, W / 2 + 40, H / 2, opts), -1);
  assert.equal(pickPoint(two, vp, W, H, W / 2 + 40, H / 2, { size: 0.02, slack: 45 }), 1, 'a finger may miss by the slack');
});
test('stage: the glass is twelve edges, each along one axis, on the box', () => {
  const g = glassLines([-1, -2, -3], [1, 2, 3]);
  assert.equal(g.length, 12 * 2 * 3);
  for (let e = 0; e < 12; e++) {
    const a = [...g.slice(e * 6, e * 6 + 3)], b = [...g.slice(e * 6 + 3, e * 6 + 6)];
    assert.equal(a.filter((v, k) => v !== b[k]).length, 1);
    for (const p of [a, b]) p.forEach((v, k) => assert.equal(Math.abs(v), k + 1));
  }
  const set = GLASS_GLSL.uniforms({ vp: new Float32Array(16) }, [1, 1, 1, 1]);
  for (const u of Object.keys(set)) assert.ok(glslDeclares(GLASS_GLSL.vs + GLASS_GLSL.fs, 'uniform', u), u);
  assert.ok(glslDeclares(GLASS_GLSL.vs, 'in', 'aP'));
});
test('scenes: each is a recipe that runs, stands upright in stage units, fits the glass, and has about the points asked for', () => {
  assert.deepEqual(Object.keys(SCENES).sort(), Object.keys(SCENE_NAMES).sort());
  const assets = { loaded: { ...shapeCloud({ shape: 'box', n: 500, size: [10, 30, 20] }), up: 'z', units: 'mm' } };
  for (const [name, make] of Object.entries(SCENES)) {
    const r = make(8000);
    assert.equal(checkRecipe(r), '', name);
    const c = evaluate(r, 0, { assets }),
      { lo, hi } = boundsOf(c);
    assert.equal(checkCloud(c), '', name);
    assert.equal(c.units, 'stage');
    assert.equal(c.up, 'y');
    near(Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), 2, 1e-4, name + ' longest side');
    lo.forEach((v, k) => near(v, -hi[k], 1e-4, name + ' is centred'));
    if (name !== 'loaded') assert.ok(c.n > 5000 && c.n < 12000, name + ' has ' + c.n);
  }
  // the dropped file stood on z: after `upright` its 20-long side is the height... its 30-long side lay along y, now along -z
  const b = boundsOf(evaluate(SCENES.loaded(), 0, { assets }));
  near(b.hi[1] - b.lo[1], (20 / 30) * 2, 1e-3, 'z became up');
  near(b.hi[2] - b.lo[2], 2, 1e-3, 'y became depth');
});
test('scenes: the house has a ridge along its length, over the middle, and walls under the eaves', () => {
  const c = evaluate(SCENES.house(20000)),
    P = c.columns.P.data,
    top = boundsOf(c).hi[1];
  let lo = Infinity, hi = -Infinity, off = 0, ridge = 0;
  for (let i = 0; i < c.n; i++)
    if (P[i * 3 + 1] > top - 0.03) {
      ridge++;
      lo = Math.min(lo, P[i * 3]);
      hi = Math.max(hi, P[i * 3]);
      off = Math.max(off, Math.abs(P[i * 3 + 2]));
    }
  assert.ok(ridge > 20 && hi - lo > 1.1 && off < 0.05, 'ridge of ' + ridge + ' points, ' + (hi - lo).toFixed(2) + ' long, ' + off.toFixed(3) + ' off the middle');
});
test('scenes: any two can be morphed into each other, and the way stays inside the glass', () => {
  const clouds = ['house', 'ring', 'ball', 'slab'].map((s) => evaluate(SCENES[s](3000)));
  for (let i = 0; i < clouds.length; i++) {
    const M = MORPHS.paired.plan(clouds[i], clouds[(i + 1) % clouds.length]),
      P = M.at(0.5, ['Cd']).columns;
    assert.deepEqual(Object.keys(P).sort(), ['Cd', 'P'], 'only the columns asked for are worked out');
    assert.ok(M.bounds.lo.every((v) => v >= -1.0001) && M.bounds.hi.every((v) => v <= 1.0001));
  }
});
test('operators: upright turns every axis to y, with the normals; fit keeps the shape', () => {
  for (const up of ['x', '-x', 'y', '-y', 'z', '-z']) {
    const k = 'xyz'.indexOf(up.replace('-', '')),
      s = up[0] === '-' ? -1 : 1,
      p = [0, 0, 0];
    p[k] = s * 3;
    let c = withColumn(newCloud(1, { up }), 'P', 3, 'f32', p);
    c = withColumn(c, 'N', 3, 'f32', p.map((v) => v / 3));
    const o = evaluate(stackRecipe([['asset', { name: 'c' }], ['upright', {}]]), 0, { assets: { c } });
    assert.equal(o.up, 'y');
    assert.deepEqual([...o.columns.P.data].map((v) => v + 0), [0, 3, 0], up);
    assert.deepEqual([...o.columns.N.data].map((v) => v + 0), [0, 1, 0], up + ' normal');
  }
  const f = boundsOf(evaluate(stackRecipe([['shape', { shape: 'box', size: [4, 2, 1] }], ['transform', { move: [7, 7, 7] }], ['fit', { size: 1 }]])));
  [1, 0.5, 0.25].forEach((want, k) => near(f.hi[k] - f.lo[k], want, 1e-3, 'side ' + k));
});
