#!/usr/bin/env node
// Keeps the two diorama pages self-contained and in step:
//  1. writes the VRG Features registry (notes/features/features.json) into both, between FEATURES-BEGIN / -END;
//  2. copies the shared blocks TOKENS, DIO-CSS and ENGINE from feature-dioramas.html (their only source)
//     into feature-city.html.
// Run after notes/features/build.js has regenerated features.json, or after editing the engine:
//   node shared/vrg-ui-kit/dioramas/build.js
'use strict';
const fs = require('fs');
const path = require('path');

// notes/ sits next to the repo (H:\VRG\Full\notes); walk up so this also works from a worktree
let SRC = '';
for (let d = path.resolve(__dirname, '..', '..', '..'); ; d = path.dirname(d)) {
  const c = path.join(path.dirname(d), 'notes', 'features', 'features.json');
  if (fs.existsSync(c)) { SRC = c; break; }
  if (path.dirname(d) === d) break;
}
const MAIN = path.join(__dirname, 'feature-dioramas.html');
const CITY = path.join(__dirname, 'feature-city.html');

const block = name => new RegExp('/\\*' + name + '-BEGIN\\*/[\\s\\S]*?/\\*' + name + '-END\\*/');
function take(html, name, file) {
  const m = html.match(block(name));
  if (!m) { console.error(name + ' markers not found in ' + file); process.exit(1); }
  return m[0];
}
function put(html, name, text, file) {
  if (!block(name).test(html)) { console.error(name + ' markers not found in ' + file); process.exit(1); }
  return html.replace(block(name), () => text);
}

let reg = null;
if (SRC) {
  const r = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  reg = {
    generated: r.generated,
    lanes: r.lanes.map(l => ({ id: l.id, name: l.name, about: l.about })),
    features: r.features.map(f => ({
      id: f.id, lane: f.lane, tier: f.tier, kind: f.kind, title: f.title, brief: f.brief, open: f.open,
      partOf: f.partOf || [], links: (f.links || []).length,
    })),
  };
} else console.warn('notes/features/features.json not found: keeping the registry already in feature-dioramas.html');

let main = fs.readFileSync(MAIN, 'utf8');
if (reg) main = put(main, 'FEATURES', '/*FEATURES-BEGIN*/const REGISTRY = ' + JSON.stringify(reg).replace(/</g, '\\u003c') + ';/*FEATURES-END*/', MAIN);
fs.writeFileSync(MAIN, main);

let city = fs.readFileSync(CITY, 'utf8');
for (const name of ['TOKENS', 'DIO-CSS', 'FEATURES', 'ENGINE']) city = put(city, name, take(main, name, MAIN), CITY);
fs.writeFileSync(CITY, city);

const n = (main.match(/"id":"[a-z]+\d+","lane"/g) || []).length;
console.log('feature-dioramas.html + feature-city.html: ' + n + ' registry features' + (reg ? ' from ' + reg.generated : ''));
