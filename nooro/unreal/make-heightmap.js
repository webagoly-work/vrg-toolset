#!/usr/bin/env node
/* Nooro dunes -> Unreal Landscape heightmap (.r16, 16-bit little-endian raw).
 * The same dune formula the WebGL page uses (index.html, dunes0), so the walk in Unreal
 * crosses the same sand. 1 Nooro unit = 1 metre.
 *
 * Axes: Nooro is x right, y up, -z forward. Unreal is X forward, Y right, Z up.
 *   UE X = -z,  UE Y = x,  UE Z = y   (meaning is kept: forward stays forward, right stays right)
 * Pixel column = UE X, pixel row = UE Y (how the Landscape importer reads a raw heightmap).
 *
 * Usage: node make-heightmap.js [outDir] [size=4033] [metresPerQuad=1]
 *   size must be an Unreal landscape size (505, 1009, 2017, 4033, 8129).
 * Writes nooro-dunes-<size>.r16 and nooro-dunes-<size>.json (import settings + the walking path).
 */
const fs = require('fs'), path = require('path');
const outDir = path.resolve(process.argv[2] || path.join(__dirname, 'out'));
const N = +(process.argv[3] || 4033), M = +(process.argv[4] || 1);
if (![505, 1009, 2017, 4033, 8129].includes(N)) { console.error('size must be one of 505 1009 2017 4033 8129'); process.exit(1); }

const S = Math.sin, A = Math.abs;
const pathX = z => 60 * S(z * .0021) + 25 * S(z * .0057 + 1);
function dunes0(x, z) { // copied from index.html; keep the two in step
  const qx = x * .011, qz = z * .011; const wx = qx + .55 * S(qz * 1.3 + 1.7), wz = qz + .55 * S(qx * 1.1 + .4);
  const a = 1 - A(S(wx * .9 + wz * .42)), b = 1 - A(S(wx * 1.7 - wz * .95 + 2.1)), c = S(wx * .37 + wz * .21 + .5);
  return 18 * a ** 1.6 + 7 * b ** 1.6 + 10 * c;
}

// The walk starts at z = -1550 and heads to -z. Put the start 300 m in from the near edge.
const S0 = 1550, span = (N - 1) * M;
const ueX0 = S0 - 300;            // UE X of column 0  (= -z)
const ueY0 = -span / 2;           // UE Y of row 0     (= x), path near the middle
// Z scale 100 = 1/128 m per step around 32768: range +-256 m, resolution 7.8 mm.
const ZS = 100, perM = 12800 / ZS;
const buf = Buffer.alloc(N * N * 2);
let lo = 1e9, hi = -1e9;
for (let r = 0; r < N; r++) {
  const x = ueY0 + r * M;
  for (let c = 0; c < N; c++) {
    const z = -(ueX0 + c * M), h = dunes0(x, z);
    if (h < lo) lo = h; if (h > hi) hi = h;
    buf.writeUInt16LE(Math.max(0, Math.min(65535, Math.round(32768 + h * perM))), (r * N + c) * 2);
  }
}
fs.mkdirSync(outDir, { recursive: true });
const base = path.join(outDir, 'nooro-dunes-' + N);
fs.writeFileSync(base + '.r16', buf);
const walk = [];
for (let z = -S0; z > -(ueX0 + span) + 50; z -= 25) walk.push([-z, pathX(z)]);
fs.writeFileSync(base + '.json', JSON.stringify({
  format: 'nooro-heightmap', version: 1,
  // UE 5.8's raw importer reads a same-named .json next to the .r16 and needs these three fields
  width: N, height: N, bpp: 16,
  source: 'nooro/index.html dunes0()', unitsPerMetre: 1, size: N, metresPerQuad: M,
  axes: 'UE X = -z, UE Y = x, UE Z = y',
  import: { file: path.basename(base) + '.r16', scale: [M * 100, M * 100, ZS],
    location_cm: [ueX0 * 100, ueY0 * 100, 0], note: 'Landscape > Import from File; set Scale and Location as given' },
  heightRange_m: [+lo.toFixed(2), +hi.toFixed(2)],
  walk_ueXY_m: walk.map(p => [+p[0].toFixed(1), +p[1].toFixed(1)])
}, null, 1));
console.log('wrote', base + '.r16', (buf.length / 1048576).toFixed(1) + ' MB', 'heights', lo.toFixed(1), '..', hi.toFixed(1), 'm');
