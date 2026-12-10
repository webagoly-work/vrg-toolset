#!/usr/bin/env node
// Kézjel (WP M76): the lab page (Mobile/web/kezjel, deployed with the web app to GitHub Pages) needs the
// engine and the synthetic hand next to it, because only Mobile/web is published. This copies them there;
// `--check` (run by test.js) fails when a copy is stale. Edit Mobile/gesture/*.js, never the copies.
'use strict';
const fs = require('fs');
const path = require('path');
const WEB = path.join(__dirname, '..', 'web', 'kezjel');
const FILES = ['engine.js', 'synth.js'];
const head = '// GENERATED copy of Mobile/gesture/%s by Mobile/gesture/sync-web.js; edit the original.\n';
const check = process.argv.includes('--check');
let stale = 0;
for (const f of FILES) {
  const want = head.replace('%s', f) + fs.readFileSync(path.join(__dirname, f), 'utf8');
  const dst = path.join(WEB, f);
  const have = fs.existsSync(dst) ? fs.readFileSync(dst, 'utf8') : null;
  if (have === want) continue;
  if (check) { console.log(`stale: Mobile/web/kezjel/${f} (run node Mobile/gesture/sync-web.js)`); stale++; continue; }
  fs.mkdirSync(WEB, { recursive: true });
  fs.writeFileSync(dst, want);
  console.log(`wrote Mobile/web/kezjel/${f}`);
}
if (check) { console.log(stale ? `${stale} stale` : 'web copies current'); process.exit(stale ? 1 : 0); }
