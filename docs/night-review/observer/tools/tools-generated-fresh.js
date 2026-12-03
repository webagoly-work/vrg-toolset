#!/usr/bin/env node
// Observer probe (part 05 tools): is Mobile/catalogue/tools.json what tools/build-mobile-tools.js would write now?
// build-mobile-tools.js has no --check, so this runs it with fs writes captured in memory (nothing is written).
//   node docs/night-review/observer/tools/tools-generated-fresh.js
'use strict';
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..', '..', '..', '..');
const writes = {};
const realWrite = fs.writeFileSync, realMk = fs.mkdirSync;
fs.writeFileSync = (f, d) => { writes[path.resolve(String(f))] = String(d); };
fs.mkdirSync = () => {};
const log = console.log; console.log = () => {};
const argv = process.argv;
try {
  require(path.join(REPO, 'tools', 'build-mobile-tools.js'));
  process.argv = [argv[0], 'fetch-vendor.js', '--sync-page'];          // fetch-vendor runs its CLI on require
  require(path.join(REPO, 'tools', 'fetch-vendor.js'));
}
finally { fs.writeFileSync = realWrite; fs.mkdirSync = realMk; console.log = log; process.argv = argv; }
for (const [f, d] of Object.entries(writes)) {
  const cur = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  const rel = path.relative(REPO, f).split(path.sep).join('/');
  if (cur === d) { console.log('fresh  ' + rel); continue; }
  console.log('STALE  ' + rel);
  if (!/tools\.json$/.test(rel)) continue;
  const a = cur ? JSON.parse(cur).tools.map(t => t.name) : [], b = JSON.parse(d).tools.map(t => t.name);
  console.log('   only in the file on disk: ' + (a.filter(x => !b.includes(x)).join(', ') || '-'));
  console.log('   only in a fresh build:    ' + (b.filter(x => !a.includes(x)).join(', ') || '-'));
}
