#!/usr/bin/env node
// Kézjel (WP M76): replays fixtures/hands-v1.json through the JS engine (engine.js). The Kotlin engine
// replays the same file in gesture-core's FixtureTest. "wheel:+" / "wheel:-" match any run of notches
// in that direction (the count depends on float rounding; the direction must not).
'use strict';
const fs = require('fs');
const path = require('path');
const K = require('./engine');

const doc = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'hands-v1.json'), 'utf8'));
if (doc.format !== 'vrg-hand-fixture' || doc.version !== 1) throw new Error('unknown fixture format');

function same(got, want) {
  if (got.length !== want.length) return false;
  return want.every((w, i) => w === 'wheel:+' ? /^wheel:[1-9]/.test(got[i]) : w === 'wheel:-' ? /^wheel:-/.test(got[i]) : w === got[i]);
}

let fail = 0;
for (const c of doc.cases) {
  const s = K.replay(c);
  const ok = same(s.events, c.expect.events) && s.move === c.expect.move;
  if (!ok) fail++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.name.padEnd(20)} ${ok ? '' : `got [${s.events.join(' ')}] move=${s.move}, want [${c.expect.events.join(' ')}] move=${c.expect.move}`}`);
}

// Calibration: two strokes in an arbitrary camera set-up give back right = +x, forward = −y.
const r = [0.1, 0.02, 0.01], f = [0.01, -0.05, 0.12];
const m = K.calibrate(r, f);
const [rx, ry] = K.applyAxes(m, ...r), [fx, fy] = K.applyAxes(m, ...f);
const calOk = Math.abs(rx - Math.hypot(...r)) < 1e-9 && Math.abs(ry) < 1e-9 && Math.abs(fx) < 1e-9 && Math.abs(fy + Math.hypot(...r)) < 1e-9;
console.log(`${calOk ? 'ok  ' : 'FAIL'} calibrate`);
if (!calOk) fail++;
if (K.calibrate(r, [0.2, 0.04, 0.02]) !== null) { console.log('FAIL calibrate-parallel'); fail++; } else console.log('ok   calibrate-parallel');

// The tester's core (tester/core.js): thresholds with defaults and stacked overrides, module switches, the bus.
let extra = 0;
{
  extra++;
  global.localStorage = { getItem: () => null, setItem: () => {} };
  delete require.cache[require.resolve('./tester/core.js')]; require('./tester/core.js');
  const { T, mods, over, bus, match } = global.KezjelCore;
  T.def('x.a', { def: 0.3, min: 0, max: 1, step: 0.01 }); mods.def('m1', { on: true });
  const seen = []; bus.on((e) => seen.push(e.key));
  over.push({ T: { 'x.a': 0.5 }, mods: { m1: false } });
  const inPack = T.v('x.a') === 0.5 && mods.on('m1') === false;
  over.pop();
  bus.emit('pinch:pi');
  const ok = inPack && T.v('x.a') === 0.3 && mods.on('m1') && seen[0] === 'pinch:pi' && match('flick:*', 'flick:W↑') && match(['a', 'shape:Kör'], 'shape:Kör') && !match('*', 'sys:x');
  console.log(`${ok ? 'ok  ' : 'FAIL'} tester-core`); if (!ok) fail++;
}
// Every threshold a pack or the analyser names must exist in the registry (a typo would silently tune nothing).
{
  extra++;
  const src = fs.readdirSync(path.join(__dirname, 'tester')).filter((f) => f.endsWith('.js')).map((f) => 'tester/' + f).map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  const defined = new Set([...src.matchAll(/td\('[^']*', '([\w.]+)'/g), ...src.matchAll(/td\('([\w.]+)', '[^']/g), ...src.matchAll(/T\.def\('([\w.]+)'/g)].map((m) => m[1]));
  const named = [fs.readFileSync(path.join(__dirname, 'tester', 'packs.js'), 'utf8'), fs.readFileSync(path.join(__dirname, 'analyze.js'), 'utf8')].join('\n');
  const refs = new Set(); for (const m of named.matchAll(/(?:tune: |: )\[([^\]]*)\]/g)) for (const k of m[1].matchAll(/'([a-z0-9]+\.[\w.]+)'/g)) refs.add(k[1]);
  const missing = [...refs].filter((k) => !defined.has(k));
  const ok = defined.size > 40 && refs.size > 20 && !missing.length;
  console.log(`${ok ? 'ok  ' : 'FAIL'} pack-thresholds ${ok ? '' : `defined ${defined.size}, named ${refs.size}, missing: ${missing.join(', ')}`}`); if (!ok) fail++;
}

// The lab page's copies of engine.js and synth.js must be current.
if (require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'sync-web.js'), '--check'], { stdio: 'inherit' }).status !== 0) fail++;

console.log(fail ? `${fail} failed` : `all ${doc.cases.length + 2 + extra} passed`);
process.exit(fail ? 1 : 0);
