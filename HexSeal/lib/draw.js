/* The drawing rules: 32-byte seed -> one unbroken line through a 32x32 field, and the 8 palettes. Generator version 1.
   Any change here changes every picture: freeze it, and add a new version beside it instead (test/vectors.json guards this). */
'use strict';
const crypto = require('crypto');
const SIZE = 64, FIELD = 32, COARSE = 16;

/* SHA-256 in counter mode; whole numbers without bias */
function generator(seed) {
  let n = 0, buf = Buffer.alloc(0), p = 0;
  const byte = () => { if (p === buf.length) { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(n++)); buf = crypto.createHash('sha256').update(seed).update(c).digest(); p = 0; } return buf[p++]; };
  const u32 = () => ((byte() << 24) | (byte() << 16) | (byte() << 8) | byte()) >>> 0;
  const below = (m) => { const lim = Math.floor(2 ** 32 / m) * m; let v; do v = u32(); while (v >= lim); return v % m; };
  return { byte, below };
}

/* a random spanning tree of the 16x16 grid (Wilson's walk), as "is there a link right / down". Grain: each of the 16 tiles
   prefers sideways or upright links, one seed bit per tile, so two seals look different to the eye */
function tree(g) {
  const right = new Uint8Array(256), down = new Uint8Array(256), inTree = new Uint8Array(256), next = new Int16Array(256);
  const bits = g.below(65536);
  const step = (c) => { const x = c % COARSE, y = (c / COARSE) | 0, o = []; const side = (bits >> ((y >> 2) * 4 + (x >> 2))) & 1, add = (n, w) => { while (w--) o.push(n); };
    if (y) add(c - COARSE, side ? 1 : 8); if (x) add(c - 1, side ? 8 : 1); if (x < COARSE - 1) add(c + 1, side ? 8 : 1); if (y < COARSE - 1) add(c + COARSE, side ? 1 : 8);
    return o[g.below(o.length)]; };
  inTree[g.below(256)] = 1;
  for (let i = 0; i < 256; i++) {
    for (let c = i; !inTree[c]; c = next[c]) next[c] = step(c);
    for (let c = i; !inTree[c]; c = next[c]) { inTree[c] = 1; const n = next[c], lo = Math.min(c, n); if (Math.abs(c - n) === 1) right[lo] = 1; else down[lo] = 1; }
  }
  return { right, down };
}

/* the line: the walk around that tree, 1024 cells long, as cell numbers in order; cut once, so it has two ends */
function line(seed) {
  const g = generator(seed), t = tree(g), co = (x, y) => (y >> 1) * COARSE + (x >> 1);
  const joined = (x, y, dx, dy) => { // link between (x,y) and its right or lower neighbour?
    if (dx) return x % 2 ? !!t.right[co(x, y)] : !(y % 2 ? t.down[co(x, y)] : y > 0 && t.down[co(x, y) - COARSE]);
    return y % 2 ? !!t.down[co(x, y)] : !(x % 2 ? t.right[co(x, y)] : x > 0 && t.right[co(x, y) - 1]);
  };
  const near = (c) => { const x = c % FIELD, y = (c / FIELD) | 0, o = []; if (y && joined(x, y - 1, 0, 1)) o.push(c - FIELD); if (x && joined(x - 1, y, 1, 0)) o.push(c - 1); if (x < FIELD - 1 && joined(x, y, 1, 0)) o.push(c + 1); if (y < FIELD - 1 && joined(x, y, 0, 1)) o.push(c + FIELD); return o; };
  const start = g.below(FIELD * FIELD), path = [start];
  let prev = start, cur = near(start)[g.below(2)];
  while (cur !== start) { path.push(cur); const n = near(cur); const to = n[0] === prev ? n[1] : n[0]; prev = cur; cur = to; }
  if (path.length !== FIELD * FIELD) throw new Error('the line does not fill the field');
  return { path, palette: g.below(8), tail: () => g.below(4) };
}

/* which of the 4096 pixels the line covers */
function mask(path) {
  const m = new Uint8Array(SIZE * SIZE), px = (c) => [2 * (c % FIELD), 2 * ((c / FIELD) | 0)];
  path.forEach((c, i) => { const [x, y] = px(c); m[y * SIZE + x] = 1; if (i) { const [a, b] = px(path[i - 1]); m[((y + b) / 2) * SIZE + (x + a) / 2] = 1; } });
  return m;
}

/* 8 palettes: line, then the code colours 0 to 3. The line is the lightest and the code colours differ in lightness,
   so they stay apart without colour vision. Written out as numbers: a formula could round differently one day. */
const PALETTES = [
  'ffdbe9 270b15 642724 a15421 d07ebe',
  'ffdfcb 280d02 5a3200 826a00 e47b7c',
  'fbeabe 1f1400 3c4200 427c35 d58c3b',
  'daf5cd 0b1b03 004b2c 008175 a4a537',
  'c0f9ed 001d17 004953 0077a3 51b67a',
  'c1f5ff 001a27 0e3f6a 5864b0 00b6be',
  'dbeaff 0d142c 413267 8a5296 4fa6e9',
  'fbe0ff 1e0e25 5b284c a34a62 9e8fe9'
].map((p) => p.split(' ').map((c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16))));
module.exports = { SIZE, FIELD, line, mask, PALETTES, generator };
