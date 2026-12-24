// The saved X4 results must say what RESULTS.md says. Reads results.json; runs nothing.   node check-results.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = JSON.parse(readFileSync(new URL('./results.json', import.meta.url), 'utf8'));
let failed = 0;
const check = (name, fn) => {
  try {
    fn();
    console.log('ok    ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
  }
};
const of = (arm, wound) => file.rows.filter((r) => r.arm === arm && r.wound === wound && r.recovered !== null);
const mean = (rows, f) => rows.reduce((a, r) => a + f(r), 0) / rows.length;

check('the file is a lab run with five seeds for every arm and wound', () => {
  assert.equal(file.format, 'vrg-sandpet-lab-run');
  assert.equal(file.rows.length, 5 * (1 + 2 + 3 + 3 + 3));
});
check('the control never heals', () => assert.ok(of('frozen', 'wiped').every((r) => r.recovered === 0 && r.time === null)));
check('every sham of a world without random drift reads exactly 1', () => {
  for (const arm of ['spots', 'trail', 'turning']) assert.ok(of(arm, 'none (sham)').every((r) => r.recovered === 1 && r.time === 0), arm);
});
check('spots refill the wound in every seed', () => assert.ok(of('spots', 'wiped').length === 5 && of('spots', 'wiped').every((r) => r.recovered > 0.85 && r.time !== null)));
check('the trail network heals when its matter is kept, and less when it is removed', () => {
  assert.ok(of('trail', 'scattered').every((r) => r.recovered > 0.8));
  assert.ok(mean(of('trail', 'removed'), (r) => r.recovered) < mean(of('trail', 'scattered'), (r) => r.recovered));
});
check('turning law, no cost: the wound never gets back to 0.8, in any seed, either wound', () => {
  for (const wound of ['scattered', 'removed']) assert.ok(of('turning', wound).length === 5 && of('turning', wound).every((r) => r.time === null && r.recovered < 0.5), wound);
});
check('turning law, no cost: the world keeps most of its bodies when matter is kept, fewer when it is removed', () => {
  assert.ok(of('turning', 'scattered').every((r) => r.bodies > 0.85));
  assert.ok(mean(of('turning', 'removed'), (r) => r.bodies) < 0.8);
});
check('turning law, with cost: after removal the world keeps almost none of its bodies, in every seed', () => {
  assert.ok(of('taxed', 'removed').length === 5 && of('taxed', 'removed').every((r) => r.bodies < 0.1));
});
check('turning law, with cost: the sham itself drifts, so the wound measure is not trusted there', () => {
  const sham = of('taxed', 'none (sham)').map((r) => r.recovered);
  assert.ok(Math.max(...sham) - Math.min(...sham) > 0.5);
  assert.ok(of('taxed', 'none (sham)').every((r) => r.bodies > 0.9 && r.bodies < 1.2));
});
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
