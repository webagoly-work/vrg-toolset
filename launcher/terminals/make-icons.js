#!/usr/bin/env node
// make-icons.js - the VRG terminal family's icons, drawn as 32x32 pixel art (the Melyviz 8-bit look) and packed into .ico.
//   node launcher/terminals/make-icons.js            -> launcher/terminals/icons/<type>.ico + preview.png (the sheet)
// One shared frame for every type (a dark badge, the accent border, a terminal title strip with three lights, a ">_" prompt
// under the sign) so they read as one family; the inner sign (types.json "glyph") and the accent ("hex") tell them apart.
// No dependencies: PNG by zlib, ICO with PNG entries (16 32 48 64 128 256).
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const N = 32;
// 14 x 14 signs: '#' accent, '+' light, '.' empty
const GLYPHS = {
  crown: [
    '..............',
    '.#....##....#.',
    '###..####..###',
    '.#....##....#.',
    '.##...##...##.',
    '.###.####.###.',
    '.############.',
    '.############.',
    '.##+###+###+#.',
    '.############.',
    '..............',
    '.############.',
    '.++++++++++++.',
    '..............',
  ],
  branch: [
    '..##......##..',
    '.#++#....#++#.',
    '.#++#....#++#.',
    '..##......##..',
    '..##......##..',
    '..##......##..',
    '..##.....##...',
    '..##....##....',
    '..##..###.....',
    '..##.##.......',
    '..####........',
    '..##..........',
    '.#++#.........',
    '..##..........',
  ],
  plug: [
    '...##....##...',
    '...##....##...',
    '...##....##...',
    '.############.',
    '.#++++++++++#.',
    '.############.',
    '.############.',
    '..##########..',
    '...########...',
    '.....####.....',
    '......##......',
    '......##......',
    '......##......',
    '......##......',
  ],
  antenna: [
    '..#........#..',
    '.#..#....#..#.',
    '#..#..##..#..#',
    '#.#..#++#..#.#',
    '#.#..#++#..#.#',
    '#..#..##..#..#',
    '.#..#.##.#..#.',
    '..#...##...#..',
    '......##......',
    '.....####.....',
    '.....#..#.....',
    '....##..##....',
    '...##....##...',
    '..##########..',
  ],
  moon: [
    '.....####.....',
    '...###.......+',
    '..###.......+++',
    '.###.........+',
    '.###..........',
    '###...........',
    '###...........',
    '###.........+.',
    '###........+++',
    '.###........+.',
    '.####.......#.',
    '..#####...###.',
    '...#########..',
    '.....#####....',
  ],
  shield: [
    '..##########..',
    '.############.',
    '.#####++#####.',
    '.#####++#####.',
    '.###++++++###.',
    '.###++++++###.',
    '.#####++#####.',
    '.#####++#####.',
    '.############.',
    '..##########..',
    '...########...',
    '....######....',
    '.....####.....',
    '......##......',
  ],
  house: [
    '......##......',
    '.....####.....',
    '....######..#.',
    '...########.#.',
    '..##########..',
    '.############.',
    '##############',
    '..##########..',
    '..##++##++##..',
    '..##++##++##..',
    '..##########..',
    '..#####++###..',
    '..#####++###..',
    '..#####++###..',
  ],
};

function hexRgb(h) { const n = parseInt(String(h).replace('#', ''), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)); }

function draw(type) {
  const px = Array.from({ length: N * N }, () => [0, 0, 0, 0]);
  const set = (x, y, c, a = 255) => { if (x >= 0 && y >= 0 && x < N && y < N) px[y * N + x] = [c[0], c[1], c[2], a]; };
  const acc = hexRgb(type.hex), navy = [10, 18, 38], deep = mix(navy, acc, 0.16), strip = mix(navy, acc, 0.55);
  const light = mix(acc, [255, 255, 255], 0.65), shade = mix(navy, acc, 0.35);
  // the badge: a rounded square, 2px accent border (corner radius 5), dark body with a faint accent tint
  const inside = (x, y, m, r) => {
    const lo = m, hi = N - 1 - m;
    if (x < lo || x > hi || y < lo || y > hi) return false;
    const cx = x < lo + r ? lo + r : x > hi - r ? hi - r : x, cy = y < lo + r ? lo + r : y > hi - r ? hi - r : y;
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.5;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (inside(x, y, 3, 4)) set(x, y, y > 22 ? mix(deep, navy, 0.5) : deep);
    else if (inside(x, y, 1, 5)) set(x, y, (x + y) % 2 && (y > 26) ? mix(acc, navy, 0.25) : acc);
  }
  // the terminal title strip with its three lights (the family mark)
  for (let y = 3; y <= 6; y++) for (let x = 4; x <= 27; x++) if (inside(x, y, 3, 4)) set(x, y, strip);
  [[6, 5], [9, 5], [12, 5]].forEach(([x, y], i) => { set(x, y, i === 0 ? light : acc); set(x + 1, y, i === 0 ? light : acc); set(x, y - 1, mix(acc, navy, 0.3)); set(x + 1, y - 1, mix(acc, navy, 0.3)); });
  // the sign
  const g = GLYPHS[type.glyph] || GLYPHS.crown;
  const ox = 9, oy = 8;
  g.forEach((row, j) => [...row].slice(0, 14).forEach((ch, i) => {
    if (ch === '#') { set(ox + i + 1, oy + j + 1, shade); set(ox + i, oy + j, acc); }   // a 1px drop shadow under the accent
    else if (ch === '+') set(ox + i, oy + j, light);
  }));
  // the prompt line ">_"
  const pr = ['#...', '.#..', '..#.', '.#..', '#..#'], cur = [160, 170, 190];
  pr.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') set(5 + i, 23 + j, i === 3 ? acc : cur); }));
  for (let x = 9; x <= 12; x++) set(x, 27, acc);
  return px;
}

// ---------------------------------------------------------------- PNG / ICO
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, c]); }
function png(w, h, getPx) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; for (let x = 0; x < w; x++) { const p = getPx(x, y); p.forEach((v, i) => { raw[y * (w * 4 + 1) + 1 + x * 4 + i] = v; }); } }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function sized(px, s) {
  if (s >= N) { const k = s / N; return png(s, s, (x, y) => px[Math.floor(y / k) * N + Math.floor(x / k)]); }
  const k = N / s;   // 16: average each 2x2 block, colour weighted by alpha
  return png(s, s, (x, y) => {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const p = px[(y * k + j) * N + x * k + i]; r += p[0] * p[3]; g += p[1] * p[3]; b += p[2] * p[3]; a += p[3]; }
    return a ? [Math.round(r / a), Math.round(g / a), Math.round(b / a), Math.round(a / (k * k))] : [0, 0, 0, 0];
  });
}
function ico(px) {
  const sizes = [16, 32, 48, 64, 128, 256].filter(s => s >= N || N % s === 0 || s === 48);
  const imgs = sizes.map(s => (s === 48 ? png(48, 48, (x, y) => px[Math.floor(y * N / 48) * N + Math.floor(x * N / 48)]) : sized(px, s)));
  const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4);
  let off = 6 + 16 * imgs.length; const dir = [];
  imgs.forEach((d, i) => { const e = Buffer.alloc(16); const s = sizes[i] >= 256 ? 0 : sizes[i]; e[0] = s; e[1] = s; e[2] = 0; e[3] = 0; e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(d.length, 8); e.writeUInt32LE(off, 12); off += d.length; dir.push(e); });
  return Buffer.concat([head, ...dir, ...imgs]);
}

function main() {
  const types = JSON.parse(fs.readFileSync(path.join(__dirname, 'types.json'), 'utf8')).types;
  const out = path.join(__dirname, 'icons'); fs.mkdirSync(out, { recursive: true });
  const all = types.map(t => ({ t, px: draw(t) }));
  for (const { t, px } of all) fs.writeFileSync(path.join(out, t.id + '.ico'), ico(px));
  // the sheet: every icon at 4x and at 1x, side by side on the Melyviz dark
  const sc = 4, pad = 8, cell = N * sc + pad, W = cell * all.length + pad, H = N * sc + pad * 3 + N;
  const bg = [6, 10, 22, 255];
  const sheet = png(W, H, (x, y) => {
    const col = Math.floor((x - pad) / cell), lx = x - pad - col * cell;
    if (col >= 0 && col < all.length && lx >= 0) {
      const ly = y - pad;
      if (lx < N * sc && ly >= 0 && ly < N * sc) { const p = all[col].px[Math.floor(ly / sc) * N + Math.floor(lx / sc)]; if (p[3]) return p; }
      const sy = y - (pad * 2 + N * sc);
      if (lx < N && sy >= 0 && sy < N) { const p = all[col].px[sy * N + lx]; if (p[3]) return p; }
    }
    return bg;
  });
  fs.writeFileSync(path.join(out, 'preview.png'), sheet);
  console.log('icons: ' + all.map(a => a.t.id + '.ico').join(' ') + ' + preview.png in ' + out);
}

if (require.main === module) main();
module.exports = { draw, GLYPHS, N };
