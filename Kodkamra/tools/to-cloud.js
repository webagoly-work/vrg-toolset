#!/usr/bin/env node
// node Kodkamra/tools/to-cloud.js <file> [out.vcloud] [--as ply|xyz|colmap|house3d] : any readable source as a vrg-cloud file.
// The source is chosen by the file's name (points3D.txt / points3D.bin -> colmap, .ply, .xyz, .json -> house3d) or by --as.
import fs from 'node:fs';
import path from 'node:path';
import { SOURCES } from '../src/modules/sources.js';
import { packCloud, boundsOf } from '../src/modules/cloud.js';

const args = process.argv.slice(2),
  asAt = args.indexOf('--as'),
  as = asAt >= 0 ? args.splice(asAt, 2)[1] : null,
  [file, out] = args;
if (!file) {
  console.error('usage: node Kodkamra/tools/to-cloud.js <file> [out.vcloud] [--as ply|xyz|colmap|house3d]');
  process.exit(2);
}
const base = path.basename(file).toLowerCase(),
  kind = as || (base.startsWith('points3d') ? 'colmap' : base.endsWith('.ply') ? 'ply' : base.endsWith('.xyz') ? 'xyz' : base.endsWith('.json') ? 'house3d' : null);
if (!kind || !SOURCES[kind] || kind === 'mesh' || kind === 'shape') {
  console.error('to-cloud: cannot tell what ' + base + ' is; say it with --as ply|xyz|colmap|house3d');
  process.exit(2);
}
try {
  const c = SOURCES[kind].load(new Uint8Array(fs.readFileSync(file))),
    target = out || file.replace(/(\.[^./\\]+)?$/, '.vcloud'),
    b = boundsOf(c);
  fs.writeFileSync(target, packCloud(c));
  console.log(target + ': ' + c.n + ' points, columns ' + Object.keys(c.columns).join(' ') + ', units ' + c.units + ', up ' + c.up);
  console.log('size ' + b.hi.map((v, k) => (v - b.lo[k]).toFixed(3)).join(' x '));
} catch (e) {
  console.error('to-cloud: ' + e.message);
  process.exit(1);
}
