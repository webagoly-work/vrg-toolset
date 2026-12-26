// node --test Kodkamra/test/ : seam S2, sources. The fact every source owes: a known object comes back at its known
// size and place, within a stated error.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SOURCES, readPly, writePly, readXyz, readColmapPoints, readHouse3d, sampleMesh, boxMesh, shapeCloud, SHAPES } from '../src/modules/sources.js';
import { checkCloud, boundsOf, columnOf } from '../src/modules/cloud.js';
import { checkSource } from '../src/modules/contracts.js';

const near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, (what || '') + ' ' + a + ' is not within ' + e + ' of ' + b);
const sizeOf = (c) => {
  const { lo, hi } = boundsOf(c);
  return hi.map((v, k) => v - lo[k]);
};

test('sources: every registered source keeps the contract', () => {
  for (const [k, s] of Object.entries(SOURCES)) {
    assert.equal(checkSource(s), '', k);
    assert.equal(s.kind, k);
  }
  assert.match(checkSource({ kind: 'x' }), /load\(\) is missing/);
});
test('known object: a sampled 2 x 1 x 0.5 m box comes back at that size, centred, every point on a face', () => {
  const c = sampleMesh(boxMesh(2, 1, 0.5), { n: 20000, seed: 3 });
  assert.equal(checkCloud(c), '');
  assert.equal(c.units, 'm');
  const s = sizeOf(c),
    { lo, hi } = boundsOf(c);
  [2, 1, 0.5].forEach((want, k) => {
    near(s[k], want, 0.002, 'side ' + k);
    near((lo[k] + hi[k]) / 2, 0, 0.002, 'centre ' + k);
  });
  const P = c.columns.P.data,
    N = c.columns.N.data,
    h = [1, 0.5, 0.25],
    faces = {};
  for (let i = 0; i < c.n; i++) {
    const on = [0, 1, 2].filter((k) => Math.abs(Math.abs(P[i * 3 + k]) - h[k]) < 1e-5);
    assert.ok(on.length >= 1, 'point ' + i + ' is on no face');
    const k = [0, 1, 2].find((j) => Math.abs(N[i * 3 + j]) > 0.99);
    assert.ok(Math.sign(N[i * 3 + k]) === Math.sign(P[i * 3 + k]), 'the normal points out');
    faces[k] = (faces[k] || 0) + 1;
  }
  // evenly over the area: the two 2 x 1 faces hold 4/7 of the points
  near(faces[2] / c.n, 4 / 7, 0.02, 'share on the largest faces');
});
test('known object: each shape has its stated size, and the same seed gives the same cloud', () => {
  const want = { box: [2, 1, 0.5], sphere: [2, 2, 2], torus: [2, 1, 2], disc: [2, 0, 2] };
  for (const shape of SHAPES) {
    const c = shapeCloud({ shape, n: 20000, size: [2, 1, 0.5], seed: 5 });
    assert.equal(checkCloud(c), '', shape);
    sizeOf(c).forEach((v, k) => near(v, want[shape][k], 0.02, shape + ' side ' + k));
    assert.deepEqual(shapeCloud({ shape, n: 20000, size: [2, 1, 0.5], seed: 5 }).columns.P, c.columns.P, shape + ' repeats');
    assert.notDeepEqual(shapeCloud({ shape, n: 20000, size: [2, 1, 0.5], seed: 6 }).columns.P, c.columns.P, shape + ' differs by seed');
  }
  const P = shapeCloud({ shape: 'sphere', n: 2000, size: [3, 0, 0] }).columns.P.data;
  for (let i = 0; i < 2000; i++) near(Math.hypot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), 1.5, 1e-5, 'radius');
  assert.throws(() => shapeCloud({ shape: 'teapot' }), /no shape/);
});
test('ply: a cloud written and read back is the same to a float and a colour byte', () => {
  const c = shapeCloud({ shape: 'torus', n: 500, size: [2, 0.6, 0] }),
    back = readPly(writePly(c));
  assert.equal(checkCloud(back), '');
  assert.equal(back.n, 500);
  for (let i = 0; i < 1500; i++) {
    near(back.columns.P.data[i], c.columns.P.data[i], 1e-6, 'P');
    near(back.columns.N.data[i], c.columns.N.data[i], 1e-6, 'N');
    assert.equal(back.columns.Cd.data[i], 1);
  }
});
test('ply: a binary file with doubles, bytes and an extra property is read', () => {
  const pts = [
      [1.5, -2, 3, 255, 0, 51, 0.75],
      [0, 0.25, -4, 0, 102, 255, 0.5],
    ],
    head = 'ply\nformat binary_little_endian 1.0\nelement vertex 2\nproperty double x\nproperty double y\nproperty double z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nproperty float confidence\nelement face 0\nproperty list uchar int vertex_indices\nend_header\n',
    hb = new TextEncoder().encode(head),
    buf = new Uint8Array(hb.length + 2 * 31),
    dv = new DataView(buf.buffer);
  buf.set(hb);
  pts.forEach((p, i) => {
    const o = hb.length + i * 31;
    for (let k = 0; k < 3; k++) dv.setFloat64(o + k * 8, p[k], true);
    for (let k = 0; k < 3; k++) dv.setUint8(o + 24 + k, p[3 + k]);
    dv.setFloat32(o + 27, p[6], true);
  });
  const c = readPly(buf);
  assert.equal(checkCloud(c), '');
  assert.deepEqual([...c.columns.P.data], [1.5, -2, 3, 0, 0.25, -4]);
  assert.deepEqual([...c.columns.Cd.data].map((v) => Math.round(v * 255)), [255, 0, 51, 0, 102, 255]);
  assert.deepEqual([...c.columns.confidence.data], [0.75, 0.5]);
});
test('ply: what is not a readable PLY is refused', () => {
  assert.throws(() => readPly('hello'), /not a PLY/);
  assert.throws(() => readPly('ply\nformat binary_big_endian 1.0\nelement vertex 0\nproperty float x\nproperty float y\nproperty float z\nend_header\n'), /is not read/);
  assert.throws(() => readPly('ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nend_header\n1\n'), /x y z/);
  assert.throws(() => readPly('ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nend_header\n1 2 3\n'), /rows for 2/);
});
test('xyz: points with and without colour; comments skipped; a bad row is named', () => {
  const c = readXyz('# a scan\n1 2 3 255 0 0\n\n4,5,6,0,255,0\n// end\n');
  assert.equal(checkCloud(c), '');
  assert.equal(c.up, 'z');
  assert.deepEqual([...c.columns.P.data], [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...c.columns.Cd.data], [1, 0, 0, 0, 1, 0]);
  assert.equal(readXyz('1 2 3\n').columns.Cd, undefined);
  assert.throws(() => readXyz('1 2 3\n1 two 3\n'), /row 2/);
});
test('colmap: points3D as text and as .bin give the same cloud, with the error kept', () => {
  const pts = [
      [7, 1.25, -0.5, 3, 200, 100, 50, 0.75, [1, 10, 2, 20]],
      [9, 0, 2, -1, 0, 255, 25, 1.5, [3, 30]],
    ],
    text = '# 3D point list with one line of data per point:\n#   POINT3D_ID, X, Y, Z, R, G, B, ERROR, TRACK[] as (IMAGE_ID, POINT2D_IDX)\n' + pts.map((p) => [...p.slice(0, 8), ...p[8]].join(' ')).join('\n') + '\n',
    size = 8 + pts.reduce((s, p) => s + 51 + p[8].length * 4, 0),
    bin = new Uint8Array(size),
    dv = new DataView(bin.buffer);
  dv.setBigUint64(0, BigInt(pts.length), true);
  let o = 8;
  for (const p of pts) {
    dv.setBigUint64(o, BigInt(p[0]), true);
    for (let k = 0; k < 3; k++) dv.setFloat64(o + 8 + k * 8, p[1 + k], true);
    for (let k = 0; k < 3; k++) dv.setUint8(o + 32 + k, p[4 + k]);
    dv.setFloat64(o + 35, p[7], true);
    dv.setBigUint64(o + 43, BigInt(p[8].length / 2), true);
    p[8].forEach((v, k) => dv.setUint32(o + 51 + k * 4, v, true));
    o += 51 + p[8].length * 4;
  }
  const a = readColmapPoints(text),
    b = readColmapPoints(bin);
  for (const c of [a, b]) {
    assert.equal(checkCloud(c), '');
    assert.equal(c.up, '-y');
    assert.equal(c.units, 'unit');
    assert.deepEqual([...c.columns.P.data], [1.25, -0.5, 3, 0, 2, -1]);
    assert.deepEqual([...c.columns.err.data], [0.75, 1.5]);
  }
  assert.deepEqual(a.columns, b.columns);
  assert.deepEqual(readColmapPoints(new TextEncoder().encode(text)).columns, a.columns, 'text handed over as bytes');
});
test('known object: the Sketcher\'s scan of a 4 x 3 x 2.6 m room comes back in metres at that size', () => {
  const file = new URL('../../Sketcher/test/fixtures/ar-scan.house3d.json', import.meta.url),
    c = readHouse3d(fs.readFileSync(file, 'utf8'));
  assert.equal(checkCloud(c), '');
  assert.equal(c.units, 'm');
  assert.equal(c.up, 'y');
  assert.equal(c.n, 4600);
  const s = sizeOf(c);
  near(s[0], 4, 0.05, 'length');
  near(s[1], 2.6, 0.1, 'height'); // the scan's points stop 5 cm short of floor and ceiling together
  near(s[2], 3, 0.05, 'width');
  assert.ok(columnOf(c, 'Cd').data.every((v) => v >= 0 && v <= 1));
  assert.throws(() => readHouse3d({ kind: 'vrg-house3d', v: 2, pts: [] }), /v 2/);
  assert.throws(() => readHouse3d({ kind: 'other' }), /not a vrg-house3d/);
});
