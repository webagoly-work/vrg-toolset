// Runs the browser pet's own modules and writes their answers as golden.h, which host_test.cpp checks the C++ against.
//   node golden.mjs <SandPet dir>    (SandPet/ is on branch claude/peaceful-tesla-ogtqkl; golden.h was made at 34c1c4bd)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const dir = path.resolve(process.argv[2] || '../../../SandPet');
const load = (f) => import(pathToFileURL(path.join(dir, f)).href);
const N = await load('src/modules/needs.js'),
  L = await load('src/modules/life.js'),
  G = await load('src/modules/growth.js'),
  H = await load('src/modules/echo.js');
const rows = (name, type, a) => `static const double ${name}[][${type}] = {\n${a.map((r) => '  {' + r.map((v) => +v.toFixed(9)).join(', ') + '},').join('\n')}\n};\n`;
let out = '// made by golden.mjs from the browser modules: do not edit\n';
// drift: [attention, rest, curiosity, hours, doing] -> [a, r, c, mood(last content, joy 0), growthRate]
const MOODS = ['', 'tired', 'lonely', 'bored', 'joyful', 'content'],
  DOING = ['active', 'resting', 'away'],
  drift = [];
for (const [a, r, c] of [[0.8, 0.9, 0.7], [0.31, 0.21, 0.31], [1, 0.1, 0], [0.5, 0.5, 0.5]])
  for (const h of [0, 0.05, 0.5, 3, 30])
    for (let d = 0; d < 3; d++) {
      const n = N.driftNeeds({ attention: a, rest: r, curiosity: c }, h, DOING[d]);
      drift.push([a, r, c, h, d, n.attention, n.rest, n.curiosity, MOODS.indexOf(N.moodOf(n, 0, 'content')), N.growthRate(n)]);
    }
out += rows('G_DRIFT', 10, drift);
// away: a new life seen at 1000 and opened h hours later -> [h, xp, alive, attention, rest, curiosity]
const away = [];
for (const h of [0.01, 1, 20, 60, 100, 400]) {
  const life = L.newLife(1000);
  L.away(life, 1000, 1000 + h * 36e5);
  away.push([h, life.xp, life.alive ? 1 : 0, life.needs.attention, life.needs.rest, life.needs.curiosity]);
}
out += rows('G_AWAY', 6, away);
const level = [0, 0.999, 1, 7, 23.999, 24.999, 99, -3].map((x) => [x, G.levelOf(x)]);
out += rows('G_LEVEL', 2, level);
// phase rules: [level, h01, agit, ph, dt] -> [front, target, relaxed, agitation]
const ph = [];
for (const l of [0, 0.3, 0.7, 1])
  for (const h of [0, 0.5, 1])
    for (const a of [0, 0.6, 1.2]) {
      const t = H.phaseTarget(l, h, a);
      ph.push([l, h, a, 0.4, 1 / 30, H.frontLevel(l, h), t, H.relaxPhase(0.4, t, 1 / 30), H.agitationStep(a, 0.1, 1 / 30)]);
    }
out += rows('G_PHASE', 9, ph);
// a record the browser writes, for the C++ reader
const life = L.newLife(5000);
life.xp = 11.25;
life.needs.rest = 0.5;
out += `static const char *const G_RECORD = ${JSON.stringify(JSON.stringify(L.dumpLife(life, 6000)))};\n`;
fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'golden.h'), out);
