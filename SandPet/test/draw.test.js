// What was page-only and is now modules: the cube in the hand (cube.js), the hand on the glass (hand.js), the real-grain bed's
// numbers (sand.js), the anatomy table (table.js), the panel's lines (say.js), and the shaders as text (shaders.js).
// node test/draw.test.js
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fluidShare, turnStep, setMoves, pullOf, swirlStep, energyOf, bedTop, cubeState } from '../src/modules/cube.js';
import { dragLook, dragTilt, zoomWheel, zoomPinch, isTap, rayOf, rayHit } from '../src/modules/hand.js';
import { grainsFor, calm, howFluid, sandParams, packGrains } from '../src/modules/sand.js';
import { tableView, tablePx, tableUnit, markStart, markStep, onTable, applyTaps } from '../src/modules/table.js';
import { ratioText, volText, moodText, tierText, engineText, skinText, shellText, tableText, tableHelp } from '../src/modules/say.js';
import { GLSL } from '../src/modules/shaders.js';
import { grownSheet, liveSheet, stepSheet, sheetAt, sheetAlive, sheetSample, sheetSound } from '../src/modules/fields.js';
import { newPlates, stepPlates } from '../src/modules/plates.js';
import { newSkeleton, addBone } from '../src/modules/skeleton.js';
import { newSettings, packSettings, readSettings } from '../src/modules/settings.js';
import { cameraOf, tiltRows } from '../src/modules/view.js';
import { newBed, bedFresh, bedStir, bedTopAt, HMAX } from '../src/modules/bed.js';
import { newMatter, derive } from '../src/modules/matter.js';
import { newGrains, fillGrains, stepGrains } from '../src/modules/grains.js';
import { toAnatomy, traitsOf, limbsOf } from '../src/modules/anatomy.js';
import { growthOf } from '../src/modules/growth.js';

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
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, (m || '') + ' ' + a + ' is not ' + b);

test('cube: the two homes the Founder named come out of the same two numbers', () => {
  near(fluidShare(0.5, 1), 0.5, 1e-9, 'half filled, 1 : 1');
  near(fluidShare(1 / 3, 3), 1, 1e-9, 'Aqua-Terra: a third as sand, full as water');
  assert.equal(fluidShare(0.6, 3), 1, 'never more than the cube');
  near(bedTop(1 / 3, 1, 0), HMAX / 3, 1e-9);
  near(bedTop(1 / 3, 1, 1), HMAX, 1e-9);
});
test('cube: a set change eases from one state to the other in its time and then ends; left to itself it goes round', () => {
  const o = { L: 0, anim: { from: 0, to: 1, t: 0, d: 2 }, auto: true, autoT: 0 };
  turnStep(o, 1, false);
  near(o.L, 0.5, 1e-9);
  assert.ok(o.anim && o.autoT === 0, 'a set change comes before the slow one');
  turnStep(o, 1, false);
  assert.ok(o.L === 1 && o.anim === null);
  const seen = [];
  for (let i = 0; i < 300; i++) seen.push(turnStep(o, 0.1, false).L);
  assert.ok(Math.min(...seen) === 0 && Math.max(...seen) === 1, 'in thirty seconds it has been both sand and fluid');
  const slow = { L: 0, anim: null, auto: true, autoT: 0 };
  turnStep(slow, 3, true);
  near(slow.autoT, 3 / 48, 1e-9, 'slower where less motion is asked for');
  const still = turnStep({ L: 0.3, anim: null, auto: false, autoT: 0 }, 5, false);
  assert.equal(still.L, 0.3);
});
test('cube: a swirl walks the tilt round in a circle and ends; a shake rattles sideways and ends', () => {
  let turned = 0,
    last = null,
    big = 0;
  for (let t = 0.7; t < 3.3; t += 0.02) {
    const m = setMoves(t, 9, false),
      a = Math.atan2(m.ovB, m.ovA);
    near(Math.hypot(m.ovA, m.ovB), 0.2, 1e-6);
    if (last != null) turned += Math.atan2(Math.sin(a - last), Math.cos(a - last));
    last = a;
  }
  assert.ok(turned > 4 * Math.PI, 'more than twice round: ' + (turned / 2 / Math.PI).toFixed(1));
  assert.deepEqual(setMoves(5, 9, false), { ovA: 0, ovB: 0, shakeE: 0, sx: 0 });
  for (let t = 0; t < 1.6; t += 0.01) big = Math.max(big, Math.abs(setMoves(9, t, false).sx));
  assert.ok(big > 0.8 && setMoves(9, 0.5, false).shakeE === 1 && setMoves(9, 2, false).shakeE === 0);
  assert.ok(Math.abs(setMoves(9, 0.5, true).sx) <= 0.5 + 1e-9);
});
test('cube: level, nothing pulls sideways; tilted, the bed is pulled to the low side; a turning tilt sets the bed turning', () => {
  assert.deepEqual(
    pullOf(tiltRows(0, 0)).map((v) => Math.abs(v)),
    [0, 1, 0],
  );
  const p = pullOf(tiltRows(0.5, 0));
  assert.ok(Math.abs(p[2]) > 0.4 && Math.abs(p[0]) < 1e-9 && p[1] < 1, p.join());
  assert.ok(pullOf(tiltRows(1.5, 0))[1] === 0.35, 'it never pulls less than a little downward');
  const spin = (lq, secs) => {
    let w = 0,
      px = 0.2,
      pz = 0;
    for (let i = 0; i < secs * 60; i++) {
      const a = (i / 60) * 5,
        gx = 0.2 * Math.cos(a),
        gz = 0.2 * Math.sin(a);
      w = swirlStep(w, px, pz, gx, gz, 1 / 60, lq);
      px = gx;
      pz = gz;
    }
    return w;
  };
  assert.ok(spin(1, 3) > spin(0, 3) * 3 && spin(0, 3) > 0, 'fluid ' + spin(1, 3).toFixed(2) + ', sand ' + spin(0, 3).toFixed(2));
  let w = spin(1, 3);
  for (let i = 0; i < 300; i++) w = swirlStep(w, 0, 0, 0, 0, 1 / 60, 1);
  assert.ok(Math.abs(w) < 0.2, 'left alone it runs down');
  assert.deepEqual([energyOf(0, 0), energyOf(9, 0), energyOf(0.5, 0.2).toFixed(2)], [0, 1, '0.55']);
  assert.deepEqual(
    [cubeState(0, false), cubeState(1, true), cubeState(0.5, true), cubeState(0.5, false)],
    ['Sand', 'Fluid', 'Turning to fluid', 'Settling to sand'],
  );
});
test('hand: a drag looks round or tilts, within limits; the wheel and a pinch come nearer, within limits', () => {
  near(dragLook(1, 0.3, 100, 0)[0], 0.2, 1e-9);
  assert.equal(dragLook(1, 0.3, 100, 0)[1], 0.3);
  assert.deepEqual([dragLook(0, 0, 0, 9999)[1], dragLook(0, 0, 0, -9999)[1]], [1.2, -0.1]);
  const front = dragTilt(0, 0, 0, 50, 0),
    back = dragTilt(0, 0, Math.PI, 50, 0);
  assert.ok(front[1] < 0 && back[1] > 0 && Math.abs(front[0]) < 1e-9, 'the same drag tips it the same way on the screen from either side');
  assert.deepEqual(dragTilt(0, 0, 0, 9999, 9999), [0.96, -0.96]);
  assert.ok(zoomWheel(8, 1) > 8 && zoomWheel(8, -1) < 8 && zoomWheel(14, 1) === 14 && zoomWheel(5, -1) === 5);
  near(zoomPinch(8, 100, 200), 5, 1e-9, 'fingers twice as far apart, but no nearer than the limit');
  near(zoomPinch(8, 100, 80), 10, 1e-9);
  assert.equal(zoomPinch(8, 0, 80), 8, 'the first touch of a pinch changes nothing');
  assert.deepEqual([isTap(2, 3, 200), isTap(9, 0, 200), isTap(0, 0, 500)], [true, false, false]);
});
test('hand: a touch in the middle of the screen meets the bed in the middle of the cube, one to the side meets it to that side', () => {
  const k = cameraOf(0, 0.36, 8.2),
    R = tiltRows(0, 0),
    flat = () => -0.5;
  const mid = rayHit(rayOf(k, R, 0, -0.05, 1.5), 8.2, flat),
    right = rayHit(rayOf(k, R, 0.25, -0.05, 1.5), 8.2, flat);
  assert.ok(mid && Math.abs(mid[0]) < 0.05 && Math.abs(mid[1] + 0.5) < 0.05, 'middle: ' + mid);
  assert.ok(right && right[0] > mid[0] + 0.3, 'to the right: ' + right);
  assert.equal(rayHit(rayOf(k, R, 0.95, 0.9, 1.5), 8.2, flat), null, 'a touch off the cube meets nothing');
  const hill = rayHit(rayOf(k, R, 0, -0.05, 1.5), 8.2, () => 0.2);
  assert.ok(hill[1] > mid[1] + 0.3 && hill[2] > mid[2], 'a higher bed is met sooner');
  const tilted = rayHit(rayOf(k, tiltRows(0, 0.5), 0, -0.05, 1.5), 8.2, flat);
  assert.ok(tilted && Math.abs(tilted[0] - mid[0]) > 0.05, 'in a tilted cube the same touch lands elsewhere in the cube');
});
test('bed: a stir dents it under the finger, loosens it round about, and leaves the rest alone', () => {
  const B = bedFresh(newBed(48), { vs: 0.5, vf: 0.5, L: 1 }),
    before = bedTopAt(B, 0.3, -0.2),
    far = bedTopAt(B, -0.8, 0.8);
  bedStir(B, 0.3, -0.2);
  assert.ok(bedTopAt(B, 0.3, -0.2) < before - 0.01 && bedTopAt(B, -0.8, 0.8) === far);
  const G = B.G,
    c = Math.round(((0.3 + 1) / 2) * (G - 1)) + Math.round(((-0.2 + 1) / 2) * (G - 1)) * G;
  assert.ok(B.agit[c] === 0.5 && B.act[c] > 0.3 && B.agit[0] === 0);
  bedStir(B, 1, 1);
  for (const x of B.h) assert.ok(Number.isFinite(x) && x >= 0);
  near(bedTopAt(B, 5, 5), bedTopAt(B, 1, 1), 1e-9, 'a point outside is read at the wall');
});
test('sand: finer matter and a finer setting give more grains, within limits; a stir loosens the bed for a while', () => {
  assert.ok(grainsFor(32768, 0.2) > grainsFor(32768, 0.5) && grainsFor(32768, 0.5) > grainsFor(32768, 0.9));
  assert.ok(grainsFor(65536, 0.5) > grainsFor(32768, 0.5) && grainsFor(32768, 0.5) > grainsFor(16384, 0.5));
  assert.ok(grainsFor(65536, 0) <= 9000 && grainsFor(16384, 1) >= 300);
  assert.deepEqual([howFluid(0, 0, 0, 1), howFluid(1, 0, 0, 1)], [0, 1]);
  assert.ok(howFluid(0, 0.5, 0, 1) > 0.2 && howFluid(0, 0, 1, 1) > 0.4 && howFluid(0, 1, 1, 0) === 0, 'matter that does not loosen stays sand');
  assert.ok(calm(0.5, 0.985, 1) < 0.1 && calm(0.01, 1, 1) === 0);
});
test('sand: as sand it has friction and cling and no fluid forces; as fluid it has none and the grains swell to the room asked for', () => {
  const MQ = derive(newMatter('damp')),
    s = sandParams(MQ, 0, [0.1, 1, 0], { vol: 0.25, grVol: 0.25, swirlW: 2, trueFluid: true }),
    f = sandParams(MQ, 1, [0.1, 1, 0], { vol: 0.75, grVol: 0.25, swirlW: 2, trueFluid: true, push: [0, 0, 0, 0.1] });
  assert.ok(s.mu > 0.3 && s.coh > 0 && s.fluid === 0 && s.push === null);
  assert.ok(f.mu === 0 && f.coh === 0 && f.fluid === 1 && f.visc >= 0.3 && f.push);
  near(s.rs, 1, 1e-9);
  near(f.rs, Math.cbrt(3), 1e-9, 'three times the room');
  assert.ok(s.g[1] < 0 && s.g[0] > 0 && f.swirl > s.swirl);
  assert.equal(sandParams(MQ, 1, [0, 1, 0], { vol: 0.5, grVol: 0.25, swirlW: 0, trueFluid: false }).fluid, 0);
  const GS = newGrains(400);
  fillGrains(GS, 0.25, 0.25);
  for (let i = 0; i < 30; i++) stepGrains(GS, 1 / 60, s);
  const out = packGrains(GS, new Float32Array(400 * 5));
  assert.ok(
    out.every(Number.isFinite) && out[3] === GS.r[0] && out[0] === GS.p[0],
    'the engine takes these numbers, and the grains are packed for drawing',
  );
});
test('table: a point of the body goes to the screen and back; up on the table is up on the screen', () => {
  const V = tableView(800, 500);
  assert.deepEqual(tablePx(V, 0, 0), [400, 250]);
  assert.ok(tablePx(V, 0, 0.5)[1] < 250 && tablePx(V, 0.5, 0)[0] > 400);
  const back = tableUnit(V, ...tablePx(V, 0.37, -0.21));
  near(back[0], 0.37, 1e-9);
  near(back[1], -0.21, 1e-9);
  near(tableView(300, 900).k, 300 / 1.7, 1e-9, 'the smaller side sets the scale');
  assert.deepEqual([onTable(2), onTable(-2), onTable(0.3)], [0.9, -0.9, 0.3]);
});
test('table: a mark follows a steadied hand, takes a point only once it has moved, and is thinner where the hand is quick', () => {
  const draw = (smooth, dtStep) => {
    const c = markStart(0, 0, { tool: 'pen', thick: 0.05, pressure: null, t: 0 });
    let t = 0,
      added = 0;
    for (let i = 1; i <= 40; i++) {
      t += dtStep;
      if (markStep(c, i * 0.01, i % 2 ? 0.01 : -0.01, { smooth, thick: 0.05, min: 0.004, pressure: null, t })) added++;
    }
    const ys = c.pts.map((p) => Math.abs(p.y)),
      ws = c.pts.slice(5).map((p) => p.w);
    return { c, added, wobble: Math.max(...ys), w: ws.reduce((a, b) => a + b, 0) / ws.length };
  };
  const rough = draw(0, 0.02),
    steady = draw(0.9, 0.02);
  assert.ok(rough.added === 40 && rough.c.pts.length === 41);
  assert.ok(steady.wobble < rough.wobble * 0.6, 'steadied: ' + steady.wobble.toFixed(4) + ' against ' + rough.wobble.toFixed(4));
  assert.ok(draw(0, 0.004).w < draw(0, 0.08).w, 'a quick hand draws thinner');
  const c = markStart(0, 0, { tool: 'pen', thick: 0.05, pressure: null, t: 0 });
  assert.equal(markStep(c, 0.001, 0, { smooth: 0, thick: 0.05, min: 0.004, pressure: null, t: 0.1 }), false);
  assert.equal(c.pts.length, 1);
});
test('table: one tap selects or joins, two grow, three shrink, a tap on the table adds a node joined to the chosen one', () => {
  const A = {
    format: 'vrg-sandpet-anatomy',
    version: 1,
    name: 'Mine',
    nodes: [
      { x: 0, y: 0, v: 0.05 },
      { x: 0.3, y: 0, v: 0.05 },
    ],
    lines: [],
  };
  let sel = applyTaps(A, -1, 0, 1, [0, 0]);
  assert.equal(sel, 0, 'selected');
  sel = applyTaps(A, sel, 1, 1, [0.3, 0]);
  assert.ok(sel === 1 && A.lines.length === 1, 'tapping another joins them');
  sel = applyTaps(A, 0, 1, 1, [0.3, 0]);
  assert.equal(A.lines.length, 0, 'and again parts them');
  assert.equal(applyTaps(A, 1, 1, 1, [0, 0]), -1, 'a tap on the chosen one lets it go');
  const v = A.nodes[0].v;
  assert.equal(applyTaps(A, 1, 0, 2, [0, 0]), 1, 'growing does not change what is chosen');
  assert.ok(A.nodes[0].v > v);
  applyTaps(A, -1, 0, 3, [0, 0]);
  applyTaps(A, -1, 0, 5, [0, 0]);
  assert.ok(A.nodes[0].v < v);
  sel = applyTaps(A, 1, -1, 1, [0.5, 0.2]);
  assert.ok(sel === 2 && A.nodes.length === 3 && A.lines.some((l) => l.includes(1) && l.includes(2)));
  assert.equal(A.nodes[2].v, A.nodes[1].v, 'a new node takes the size of the one it grows from');
});
test('say: the panel says what is so', () => {
  assert.deepEqual([ratioText(3), ratioText(1), ratioText(0.5), ratioText(2.8)], ['1 : 3', '1 : 1', '2 : 1', '1 : 2.8']);
  assert.equal(volText(0.25, 2), 'As fluid it takes 50% of the cube.');
  assert.match(volText(0.5, 3), /100% of the cube, because the cube is then full\./);
  assert.match(moodText(true, 'lonely', { attention: 0, rest: 1, curiosity: 1 }), /^Mood: wants company\. Growing at 83% speed\.$/);
  assert.match(moodText(false, '', {}), /^Asleep/);
  assert.match(tierText(5, growthOf(5, 8192)), /^Sigil: 3 inner swarms, [\d,]+ grains awake\. \w+ comes at step \d+\.$/);
  assert.match(tierText(1, growthOf(1, 8192)), /^Seed: 1 inner swarm, /);
  assert.doesNotMatch(tierText(25, growthOf(25, 8192)), /comes at step/);
  assert.match(engineText('grains', 3000, true), /^3,000 grains.*press and draw/);
  assert.match(engineText('grains', 3000, false), /slippery balls/);
  assert.match(engineText('bed', 0, true), /^One surface/);
  assert.match(engineText('grains', 3000, true, 14), /each drawn as 14 fine grains \(42,000 in all\)/);
  assert.match(skinText({ amt: 0, hide: false }), /^Off/);
  assert.match(skinText({ amt: 0.5 }), /show through/);
  assert.match(skinText({ amt: 1, hide: true }), /hidden/);
  assert.match(shellText(3, { n: 0, of: 0 }, 'fish'), /first patch comes at step 8/);
  assert.match(shellText(12, { n: 4, of: 11 }, 'fish'), /^4 of 11 bones/);
  assert.match(shellText(12, { n: 0, of: 0 }, 'orb'), /blob form/);
  assert.match(shellText(12, { n: 0, of: 0 }, 'bat'), /forming/);
});
test('say: the anatomy page says what lies on the table and what the hand can do', () => {
  assert.match(tableText('look', 'fish', 23, null, null, 0), /^Angelfish: 23 bones inside it/);
  assert.equal(tableText('draw', 'fish', 23, null, null, 0), 'Nothing on the table yet.');
  const strokes = [{ tool: 'pen', pts: Array.from({ length: 30 }, (_, i) => ({ x: -0.4 + i * 0.03, y: 0.05 * Math.sin(i), w: 0.04, t: i * 0.03 })) }],
    A = toAnatomy(strokes, 'Mine'),
    t = traitsOf(strokes);
  const said = tableText('draw', 'fish', 23, A, t, limbsOf(A));
  assert.match(
    said,
    new RegExp(
      '^' +
        A.nodes.length +
        ' nodes, ' +
        A.lines.length +
        ' lines, ' +
        limbsOf(A) +
        ' limbs\\. Drawn .+: it will hold together \\d+%, be \\d+% restless, \\d+% supple',
    ),
  );
  assert.match(tableText('edit', 'fish', 23, A, null, 3), /limbs\.$/);
  assert.ok(new Set(['look', 'draw', 'edit'].map(tableHelp)).size === 3);
});
test('fields: a pattern forms by itself from a seed, the same for the same seed and another for another; it stays sound', () => {
  for (const kind of ['spots', 'stripes']) {
    const A = grownSheet(48, 32, kind, 7),
      B = grownSheet(48, 32, kind, 7),
      C2 = grownSheet(48, 32, kind, 8);
    assert.ok(sheetSound(A), kind + ' is sound');
    const share = sheetAlive(A);
    assert.ok(share > 0.1 && share < 0.6, kind + ' covers part of the sheet, not all: ' + share.toFixed(2));
    let same = 0,
      other = 0;
    for (let c = 0; c < A.n; c++) ((same += Math.abs(sheetAt(A, c) - sheetAt(B, c))), (other += Math.abs(sheetAt(A, c) - sheetAt(C2, c))));
    assert.ok(same === 0 && other / A.n > 0.1, kind + ': same seed same pattern, another seed another (' + (other / A.n).toFixed(2) + ')');
    // it has a grain of its own: neighbours agree far more often than cells far apart
    let near2 = 0,
      far = 0;
    for (let c = 0; c < A.n; c++) {
      const i = c % 48,
        j = (c / 48) | 0,
        on = sheetAt(A, c) > 0.5;
      if (on === sheetAt(A, ((i + 1) % 48) + j * 48) > 0.5) near2++;
      if (on === sheetAt(A, ((i + 17) % 48) + ((j + 11) % 32) * 48) > 0.5) far++;
    }
    assert.ok(near2 > far * 1.15, kind + ' is patches, not noise: ' + near2 + ' against ' + far);
  }
  assert.equal(sheetAlive(grownSheet(48, 32, 'none', 7)), 0);
});
test('fields: it lives on slowly at its own pace whatever the frame rate, and with the reaction turned down it dissolves', () => {
  const F = grownSheet(48, 32, 'spots', 3),
    was = Float32Array.from({ length: F.n }, (_, c) => sheetAt(F, c)),
    age = F.age;
  for (let i = 0; i < 600; i++) liveSheet(F, 1 / 60, 1);
  const G = grownSheet(48, 32, 'spots', 3);
  for (let i = 0; i < 100; i++) liveSheet(G, 1 / 10, 1);
  assert.ok(Math.abs(F.age - age - 300) <= 2 && Math.abs(G.age - F.age) <= 2, 'ten seconds are ' + (F.age - age) + ' steps at either rate');
  let moved = 0;
  for (let c = 0; c < F.n; c++) moved += Math.abs(sheetAt(F, c) - was[c]);
  assert.ok(
    sheetAlive(F) > 0.1 && sheetSound(F) && moved / F.n < 0.2,
    'still there, and not much changed in ten seconds: ' + (moved / F.n).toFixed(3),
  );
  liveSheet(F, 100, 1);
  assert.ok(F.age - age <= 310, 'a long pause is not caught up in one frame');
  for (const kind of ['spots', 'stripes']) {
    const D = grownSheet(48, 32, kind, 3);
    stepSheet(D, 1500, 0);
    assert.ok(sheetAlive(D) < 0.01 && sheetSound(D), kind + ' dissolves: ' + sheetAlive(D));
  }
  const s = grownSheet(48, 32, 'stripes', 3);
  near(sheetSample(s, 0.5 / 48, 0.5 / 32), sheetAt(s, 0), 1e-6, 'at the middle of a cell it is that cell');
  near(sheetSample(s, 1 + 0.5 / 48, -1 + 0.5 / 32), sheetAt(s, 0), 1e-6, 'and the sheet wraps round');
});
test('plates: the shell follows the pattern: bones under it come first, as many as before, neighbours together, and it does not flicker', () => {
  const K = newSkeleton();
  for (let j = 0; j < 6; j++) for (let i = 0; i < 12; i++) addBone(K, i * 0.1, j * 0.1, 0, i * 0.1 + 0.08, j * 0.1, 0, 0.04, 0.04, 0, 1);
  for (let i = 0; i < 8; i++) addBone(K, 0, 0, 0, 1, 0, 0, 0.1, 0.1, 3, 1);
  K.sig = 'a';
  const left = (x) => (x < 0.5 ? 1 : 0), // a pattern that covers the left half of the sheet
    run = (at, cov) => {
      const PL = newPlates();
      for (let i = 0; i < 200; i++) stepPlates(PL, K, cov, 0.05, at);
      return PL;
    };
  const P = run(left, 0.4),
    Q = run(null, 0.4);
  assert.ok(Math.abs(P.n - Q.n) <= 6 && P.n > 20 && P.n < 50, 'as many patches with a pattern as without: ' + P.n + ' and ' + Q.n);
  let onLeft = 0;
  for (let b = 0; b < 72; b++) if (P.v[b] > 0.5 && K.a[b * 3] < 0.55) onLeft++;
  assert.equal(onLeft, P.n, 'every one of them under the pattern');
  for (let b = 72; b < 80; b++) assert.equal(P.v[b], 0, 'an inner swarm never carries one');
  let scattered = 0;
  for (let b = 0; b < 72; b++) if (Q.v[b] > 0.5 && K.a[b * 3] < 0.55) scattered++;
  assert.ok(scattered < Q.n, 'without a pattern they are scattered over the whole body');
  // a real pattern: neighbours get theirs together more often than scattered ones do
  const F = grownSheet(48, 32, 'spots', 5),
    R = run((x, y) => sheetSample(F, x, y), 0.4),
    pairs = (PL) => {
      let n = 0;
      for (let j = 0; j < 6; j++) for (let i = 0; i < 11; i++) if (PL.v[j * 12 + i] > 0.5 === PL.v[j * 12 + i + 1] > 0.5) n++;
      return n;
    };
  assert.ok(pairs(R) > pairs(Q), 'neighbours agree: ' + pairs(R) + ' against ' + pairs(Q) + ' when scattered');
  // a pattern that wavers a little does not make the shell flicker: a bone with its patch holds on to it
  const PL = run((x) => 0.5 - Math.abs(x - 0.3), 0.3),
    had = Array.from(PL.v.slice(0, 72), (v) => v > 0.5);
  let flips = 0;
  for (let i = 0; i < 100; i++) {
    stepPlates(PL, K, 0.3, 0.05, (x) => 0.5 - Math.abs(x - 0.3) + 0.02 * Math.sin(i * 1.7 + x * 40));
    for (let b = 0; b < 72; b++) if (PL.v[b] > 0.5 !== had[b]) flips++;
  }
  assert.ok(flips < 40, flips + ' flips in a hundred frames');
});
test('settings and say: the pattern is kept with the shell, an unknown one is not taken, and the panel names it', () => {
  const S = newSettings(false);
  assert.equal(S.shell.pattern, 'spots');
  S.shell.pattern = 'stripes';
  const T = newSettings(false);
  readSettings(T, JSON.parse(JSON.stringify(packSettings(S))));
  assert.equal(T.shell.pattern, 'stripes');
  const U = newSettings(false);
  readSettings(U, { ...packSettings(S), shell: { cover: 0.5, pattern: 'plaid' } });
  assert.ok(U.shell.pattern === 'spots' && U.shell.cover === 0.5);
  assert.match(shellText(12, { n: 4, of: 11 }, 'fish', 'spots'), /where its spots lie/);
  assert.match(shellText(12, { n: 4, of: 11 }, 'fish', 'stripes'), /along its stripes/);
  assert.match(shellText(12, { n: 4, of: 11 }, 'fish', 'none'), /scattered/);
});
// the page's own code, to check the shaders against what it asks of them
const parts = fs
  .readdirSync(new URL('../src/parts/', import.meta.url))
  .map((f) => fs.readFileSync(new URL('../src/parts/' + f, import.meta.url), 'utf8'))
  .join('\n');
const PROG = { pG: 'bedGrains', pP: 'grains', pBl: 'blur', pSk: 'skin', pW: 'fluid', pB: 'box', pL: 'lines', pM: 'mote', pR: 'ring', pE: 'entity', pGP: 'gpuGrains' };
test('shaders: every program has a vertex and a fragment shader that are whole', () => {
  for (const p in PROG)
    assert.ok(new RegExp('const ' + p + ' = prog\\(\\.\\.\\.GLSL\\.' + PROG[p] + '\\)').test(parts), p + ' is made from GLSL.' + PROG[p]);
  assert.deepEqual(Object.keys(GLSL).sort(), Object.values(PROG).sort(), 'no shader the page does not use');
  for (const [name, [v, f]] of Object.entries(GLSL)) {
    for (const [kind, s] of [
      ['vertex', v],
      ['fragment', f],
    ]) {
      assert.match(s, /void main\s*\(\s*\)/, name + ' ' + kind + ' has a main');
      for (const [a, b] of ['{}', '()', '[]']) assert.equal(s.split(a).length, s.split(b).length, name + ' ' + kind + ': ' + a + b + ' balance');
      assert.doesNotMatch(s, /\$\{|undefined|NaN/, name + ' ' + kind + ' was put together whole');
    }
    assert.match(v, /gl_Position\s*=/, name + ' places its points');
    assert.match(f, /\bout vec4 \w+/, name + ' gives a colour');
  }
});
test('shaders: every uniform the page sets, and every attribute it feeds, is declared in that program', () => {
  let uniforms = 0,
    attrs = 0;
  const declared = (src, kind, id) => new RegExp('\\b' + kind + '\\b[^;]*\\b' + id + '\\b[^;]*;').test(src);
  for (const p in PROG) {
    const [v, f] = GLSL[PROG[p]],
      both = v + '\n' + f;
    const used = new Set();
    for (const m of parts.matchAll(new RegExp('\\b' + p + '\\.u\\.(\\w+)|\\b' + p + "\\.u\\['(\\w+)", 'g'))) used.add(m[1] || m[2]);
    for (const u of used) {
      assert.ok(declared(both, 'uniform', u), PROG[p] + ' has no uniform ' + u);
      uniforms++;
    }
    const fed = new Set();
    for (const m of parts.matchAll(new RegExp('getAttribLocation\\(' + p + "\\.p, '(\\w+)'", 'g'))) fed.add(m[1]);
    for (const m of parts.matchAll(new RegExp('vao\\(\\s*' + p + ',\\s*\\[([^;]*?)\\]\\s*[,)]', 'gs')))
      for (const a of m[1].matchAll(/\['(\w+)'/g)) fed.add(a[1]);
    for (const a of fed) {
      assert.ok(declared(v, 'in', a), PROG[p] + ' has no attribute ' + a);
      attrs++;
    }
  }
  assert.ok(uniforms > 60 && attrs >= 10, uniforms + ' uniforms and ' + attrs + ' attributes checked');
});
console.log('\n' + (n - bad) + '/' + n + ' passed');
process.exit(bad ? 1 : 0);
