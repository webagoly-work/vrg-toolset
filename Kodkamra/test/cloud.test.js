// node --test Kodkamra/test/ : seam S1, the cloud and its file
import test from 'node:test';
import assert from 'node:assert/strict';
import { newCloud, withColumn, columnOf, hasColumn, subsetCloud, mergeClouds, boundsOf, checkCloud, packCloud, readCloud, CLOUD_FORMAT } from '../src/modules/cloud.js';
import { kkRng } from '../src/modules/kk-util.js';

function someCloud(n, seed = 7) {
  const r = kkRng(seed);
  let c = newCloud(n, { units: 'm', up: 'y' });
  c = withColumn(c, 'P', 3, 'f32', Float32Array.from({ length: n * 3 }, () => r() * 4 - 2));
  c = withColumn(c, 'Cd', 3, 'f32', Float32Array.from({ length: n * 3 }, () => r()));
  c = withColumn(c, 'heat', 1, 'f32', Float32Array.from({ length: n }, () => r() * 900));
  c = withColumn(c, 'element', 1, 'u8', Uint8Array.from({ length: n }, () => Math.floor(r() * 6)));
  return withColumn(c, 'id', 1, 'u32', Uint32Array.from({ length: n }, (_, i) => 4000000000 - i));
}

test('cloud: a new cloud is a cloud, and only P must be there', () => {
  const c = newCloud(5);
  assert.equal(checkCloud(c), '');
  assert.equal(c.format, CLOUD_FORMAT);
  assert.deepEqual(Object.keys(c.columns), ['P']);
});
test('cloud: a missing column reads as its stated default; one with no default is refused', () => {
  const c = newCloud(3);
  assert.equal(hasColumn(c, 'Cd'), false);
  assert.deepEqual([...columnOf(c, 'Cd').data], [1, 1, 1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual([...columnOf(c, 'size').data], [1, 1, 1]);
  assert.deepEqual([...columnOf(c, 'v').data], new Array(9).fill(0));
  assert.throws(() => columnOf(c, 'heat'), /no default/);
});
test('cloud: setting a column leaves the cloud it was given as it was', () => {
  const a = newCloud(2),
    b = withColumn(a, 'size', 1, 'f32', [2, 3]);
  assert.equal(hasColumn(a, 'size'), false);
  assert.equal(b.columns.P, a.columns.P, 'the untouched column is shared');
  assert.throws(() => withColumn(a, 'size', 1, 'f32', [1, 2, 3]), /numbers/);
});
test('cloud: a subset keeps every column in step', () => {
  const c = someCloud(50),
    idx = [49, 0, 7, 7, 21],
    s = subsetCloud(c, idx);
  assert.equal(checkCloud(s), '');
  assert.equal(s.n, 5);
  idx.forEach((i, k) => {
    for (const [name, col] of Object.entries(c.columns)) for (let j = 0; j < col.size; j++) assert.equal(s.columns[name].data[k * col.size + j], col.data[i * col.size + j], name);
  });
  assert.throws(() => subsetCloud(c, [50]), /no point/);
});
test('cloud: two clouds merge; a column one lacks comes from its default; unlike units are refused', () => {
  const a = someCloud(4),
    b = withColumn(newCloud(2, { units: 'm', up: 'y' }), 'size', 1, 'f32', [5, 6]);
  assert.throws(() => mergeClouds(a, b), /no default/, 'heat has no default, so b cannot supply it');
  const a2 = withColumn(newCloud(3, { units: 'm', up: 'y' }), 'Cd', 3, 'f32', new Float32Array(9).fill(0.25)),
    m = mergeClouds(a2, b);
  assert.equal(checkCloud(m), '');
  assert.equal(m.n, 5);
  assert.deepEqual([...m.columns.size.data], [1, 1, 1, 5, 6]);
  assert.deepEqual([...m.columns.Cd.data.slice(9)], [1, 1, 1, 1, 1, 1]);
  assert.throws(() => mergeClouds(a2, newCloud(1, { units: 'mm', up: 'y' })), /cannot merge/);
});
test('cloud: the bounds are the box round every point', () => {
  const c = withColumn(newCloud(3), 'P', 3, 'f32', [0, 1, 2, -3, 5, 0, 1, -1, 9]);
  assert.deepEqual(boundsOf(c), { lo: [-3, -1, 0], hi: [1, 5, 9] });
  assert.deepEqual(boundsOf(newCloud(0)), { lo: [0, 0, 0], hi: [0, 0, 0] });
});
test('cloud: the check names what is wrong', () => {
  const c = someCloud(4);
  assert.match(checkCloud({ ...c, format: 'x' }), /not a vrg-cloud/);
  assert.match(checkCloud({ ...c, version: 2 }), /version 2/);
  assert.match(checkCloud({ ...c, up: 'north' }), /up/);
  assert.match(checkCloud({ ...c, n: 5 }), /numbers for 5 points/);
  assert.match(checkCloud({ ...c, columns: { ...c.columns, Cd: { size: 4, type: 'f32', data: new Float32Array(16) } } }), /Cd must be/);
});
test('cloud file: the round trip is exact, for every column type and an empty cloud', () => {
  for (const n of [0, 1, 3, 1000]) {
    const c = someCloud(n),
      bytes = packCloud(c),
      back = readCloud(bytes);
    assert.equal(checkCloud(back), '');
    assert.equal(back.n, n);
    assert.equal(back.units, 'm');
    assert.equal(back.up, 'y');
    assert.deepEqual(Object.keys(back.columns), Object.keys(c.columns));
    for (const [name, col] of Object.entries(c.columns)) assert.deepEqual(back.columns[name], col, name + ' at n=' + n);
  }
});
test('cloud file: it opens with format and version, and the columns start on a multiple of 8 bytes', () => {
  const bytes = packCloud(someCloud(3)),
    nl = bytes.indexOf(10),
    head = new TextDecoder().decode(bytes.subarray(0, nl));
  assert.ok(head.startsWith('{"format":"vrg-cloud","version":1,'), head.slice(0, 40));
  assert.equal((nl + 1) % 8, 0);
  assert.equal(bytes.length % 4, 0);
});
test('cloud file: an unknown format or version, or a cut file, is refused', () => {
  const bytes = packCloud(someCloud(10)),
    swap = (from, to) => {
      const t = new TextDecoder('latin1').decode(bytes).replace(from, to);
      return Uint8Array.from(t, (ch) => ch.charCodeAt(0));
    };
  assert.throws(() => readCloud(swap('vrg-cloud', 'vrg-clowd')), /format vrg-clowd/);
  assert.throws(() => readCloud(swap('"version":1', '"version":9')), /version 9/);
  assert.throws(() => readCloud(bytes.subarray(0, bytes.length - 40)), /ends inside/);
  assert.throws(() => readCloud(new TextEncoder().encode('ply\nformat ascii 1.0\n')), /not a vrg-cloud file/);
});
