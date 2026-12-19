#!/usr/bin/env node
// VRG Kamera teszter: only Mobile/web is published, so the Sketcher's pure-maths libraries the hub's measuring cards use
// are copied next to it (Mobile/web/kamera/lib/). `--check` (run by the tests) fails when a copy is stale. Edit the
// originals, never the copies. (The Kézjel hand pipeline comes from mobile/kezjel/, copied there by
// Mobile/gesture/sync-web.js.)
//   node Mobile/kamera/sync.js [--check]
'use strict';
const fs = require('fs');
const path = require('path');
const REPO = path.join(__dirname, '..', '..');
const LIB = path.join(__dirname, '..', 'web', 'kamera', 'lib');
const FILES = ['Sketcher/lib/marker.js', 'Sketcher/lib/plane.js'];
const check = process.argv.includes('--check');
let stale = 0;
for (const f of FILES) {
  const want = `// GENERATED copy of ${f} by Mobile/kamera/sync.js; edit the original.\n` + fs.readFileSync(path.join(REPO, f), 'utf8');
  const dst = path.join(LIB, path.basename(f));
  const have = fs.existsSync(dst) ? fs.readFileSync(dst, 'utf8') : null;
  if (have === want) continue;
  if (check) { console.log(`stale: Mobile/web/kamera/lib/${path.basename(f)} (run node Mobile/kamera/sync.js)`); stale++; continue; }
  fs.mkdirSync(LIB, { recursive: true });
  fs.writeFileSync(dst, want);
  console.log(`wrote Mobile/web/kamera/lib/${path.basename(f)}`);
}
if (check) { console.log(stale ? `${stale} stale` : 'kamera lib copies current'); process.exit(stale ? 1 : 0); }
