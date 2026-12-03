#!/usr/bin/env node
// Observer probe (read-only for the repo): is shared/vrg-ui-kit/gallery.html what gallery/build.js makes now?
// Builds into a temp file beside this probe (deleted at the end), rewrites its relative paths to the kit-root
// form the committed file uses, and compares. node docs/night-review/observer/tools/uikit-gallery-fresh.js
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const REPO = path.resolve(__dirname, '..', '..', '..', '..');
const KIT = path.join(REPO, 'shared', 'vrg-ui-kit');
const tmp = path.join(__dirname, '_tmp-gallery.html');
try {
  const r = spawnSync(process.execPath, [path.join(KIT, 'gallery', 'build.js'), '--out', tmp], { encoding: 'utf8' });
  // process.exitCode, never process.exit(): exit() inside try skips the finally that removes the temp file
  if (r.status !== 0) { console.log('build failed: ' + r.stderr); process.exitCode = 2; }
  else {
    const prefix = path.relative(path.dirname(tmp), KIT).split(path.sep).join('/') + '/';
    const fresh = fs.readFileSync(tmp, 'utf8').split(prefix).join('');
    const have = fs.readFileSync(path.join(KIT, 'gallery.html'), 'utf8');
    if (fresh === have) console.log('gallery.html fresh');
    else {
      const A = have.split('\n'), B = fresh.split('\n');
      let n = 0;
      for (let i = 0; i < Math.max(A.length, B.length); i++) if (A[i] !== B[i]) { if (n < 5) console.log(`line ${i + 1}\n  have ${JSON.stringify((A[i] || '').slice(0, 140))}\n  want ${JSON.stringify((B[i] || '').slice(0, 140))}`); n++; }
      console.log(`STALE gallery.html: ${n} differing lines (have ${A.length}, fresh ${B.length})`);
      process.exitCode = 1;
    }
  }
} finally { try { fs.unlinkSync(tmp); } catch (e) { /* none */ } }
