#!/usr/bin/env node
// Observer probe (part 05 tools): what does `tools/anonymise.js --check` let through?
// Uses a made-up code QZX77 in a throwaway map; never touches the real map.
//   node docs/night-review/observer/tools/tools-anon-check-probe.js
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const REPO = path.resolve(__dirname, '..', '..', '..', '..');
const DIR = path.join(__dirname, '_anon-probe');
fs.rmSync(DIR, { recursive: true, force: true });
fs.mkdirSync(DIR, { recursive: true });
const map = path.join(DIR, 'map.json');
fs.writeFileSync(map, JSON.stringify({ codes: [{ from: 'QZX77', to: 'job_a' }] }));
const cases = {
  'upper.txt': 'job QZX77 here',
  'lower.txt': 'job qzx77 here',
  'mixed.txt': 'job Qzx77 here',
  'QZX77-notes.txt': 'clean content',
  'utf16.txt': Buffer.from('﻿job QZX77 here', 'utf16le')
};
for (const [n, c] of Object.entries(cases)) fs.writeFileSync(path.join(DIR, n), c);
const run = files => spawnSync(process.execPath, [path.join(REPO, 'tools', 'anonymise.js'), '--map', map, '--check', ...files], { encoding: 'utf8' });
for (const n of Object.keys(cases)) {
  const r = run([path.join(DIR, n)]);
  console.log(n.padEnd(18) + ' exit ' + r.status + (r.status === 1 ? '  (refused)' : r.status === 0 ? '  (PASSES)' : ''));
}
const gone = run([path.join(DIR, 'deleted.txt')]);
console.log('deleted.txt'.padEnd(18) + ' exit ' + gone.status + '  stderr: ' + (gone.stderr.split('\n').find(l => /Error/.test(l)) || '').trim());
const empty = path.join(DIR, 'empty-map.json');
fs.writeFileSync(empty, JSON.stringify({ codes: [] }));
const e = spawnSync(process.execPath, [path.join(REPO, 'tools', 'anonymise.js'), '--map', empty, '--check', path.join(DIR, 'upper.txt')], { encoding: 'utf8' });
console.log('empty map'.padEnd(18) + ' exit ' + e.status + '  stderr: ' + (e.stderr.split('\n').find(l => /Error/.test(l)) || '').trim());
fs.rmSync(DIR, { recursive: true, force: true });
