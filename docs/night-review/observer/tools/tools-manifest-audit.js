#!/usr/bin/env node
// Observer probe (part 05 tools): list vendor-manifest.json components that fetch-vendor.js would
// download, with how they are pinned. Read-only.
//   node docs/night-review/observer/tools/tools-manifest-audit.js
'use strict';
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..', '..', '..', '..');
const m = JSON.parse(fs.readFileSync(path.join(REPO, 'vendor-manifest.json'), 'utf8'));
console.log('format=' + m.format + ' version=' + m.version + ' vendorDir=' + m.vendorDir + ' components=' + m.components.length);
const keys = new Set();
const rows = [];
for (const c of m.components) {
  Object.keys(c).forEach(k => keys.add(k));
  const src = c.source || 'github';
  let pin;
  if (c.vendor !== 'fetch') pin = '-';
  else if (src === 'npm') pin = /^\d+\.\d+\.\d+$/.test(c.npmVersion || '') ? 'npm exact ' + c.npmVersion : 'npm LOOSE ' + c.npmVersion;
  else pin = c.refType === 'tag' ? 'tag ' + c.ref : 'BRANCH ' + c.ref;
  rows.push([c.slug, c.vendor, src, pin, c.license === null ? 'NULL' : String(c.license), c.target || '']);
}
for (const r of rows) console.log(r.map((v, i) => String(v).padEnd([24, 10, 7, 22, 26, 0][i])).join(' '));
const f = rows.filter(r => r[1] === 'fetch');
console.log('\nfetch: ' + f.length + ', on a branch: ' + f.filter(r => r[3].startsWith('BRANCH')).map(r => r[0]).join(', '));
console.log('fetch with null/NOASSERTION license: ' + f.filter(r => /NULL|NOASSERTION/.test(r[4])).map(r => r[0]).join(', '));
console.log('integrity field in manifest: ' + [...keys].filter(k => /integr|sha/i.test(k)).join(',') || 'none');
console.log('all keys: ' + [...keys].join(','));
