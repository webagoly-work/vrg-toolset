// Sand pet lab: every check in one go.
//   node docs/research/sand-pet-lab/check.mjs           all of them (about four minutes)
//   node docs/research/sand-pet-lab/check.mjs --quick   only those that take seconds
// Exit 1 when any fails. The long experiment runs (run.mjs in each folder) are not started from here.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CHECKS = [
  { file: 'x3/test.mjs', what: 'X3 parts: neighbour search, the three particle rules', quick: true },
  { file: 'x3-cost/test.mjs', what: 'cost: the taxed particles and the closed-loop spots', quick: true },
  { file: 'x3-cost/check-results.mjs', what: 'cost: the saved results say what the write-up says', quick: true },
  { file: 'x4/test.mjs', what: 'X4 parts: the wound, the twin, forks, the trail network', quick: true },
  { file: 'x4/check-results.mjs', what: 'X4: the saved results say what the write-up says', quick: true },
  { file: 'x2/test.mjs', what: 'X2 parts: kernel, conservation, repeatability', quick: true },
  { file: 'x0/test.mjs', what: 'X0: three instruments on the three reference worlds' },
  { file: 'x0/departure.test.mjs', what: 'fourth instrument: parts, calibration, the X0 worlds' },
  { file: 'x1/test.mjs', what: 'X1: update order' },
];

const quick = process.argv.includes('--quick');
let failed = 0;
for (const c of CHECKS.filter((x) => !quick || x.quick)) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('./' + c.file, import.meta.url))], { encoding: 'utf8' });
  const ok = r.status === 0;
  if (!ok) failed++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + c.file.padEnd(28) + String(Math.round((Date.now() - t0) / 1000)).padStart(4) + ' s  ' + c.what);
  if (!ok) console.log((r.stdout + r.stderr).split('\n').filter((l) => /FAIL|Error|^\s{6}/.test(l)).slice(0, 12).join('\n'));
}
console.log(failed ? '\n' + failed + ' file(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
