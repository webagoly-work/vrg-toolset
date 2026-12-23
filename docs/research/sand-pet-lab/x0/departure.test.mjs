// The fourth instrument's checks.   node departure.test.mjs   (about a minute and a half; exit 1 when one fails)
import assert from 'node:assert/strict';
import { runAll, table } from './departure.mjs';

const rows = runAll();
console.log(table(rows) + '\n');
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
const of = (world) => rows.filter((r) => r.world === world);
check('noise holds nothing away from rest', () => assert.ok(of('noise').every((r) => r.reading === 'none')));
check('the frozen world holds its departure for nothing, and cutting the supply changes nothing', () =>
  assert.ok(of('frozen').every((r) => r.reading === 'free' && r.upkeep === 0 && r.kept > 0.9)));
check('the dividing world pays for its departure and loses it when the supply is cut', () =>
  assert.ok(of('dividing, early').every((r) => r.reading === 'paid for' && r.upkeep > 0 && r.kept < 0.1)));
check('so does the same world once it has filled the grid and gone flat: maintained, though no longer inventing', () =>
  assert.ok(of('dividing, filled and flat').every((r) => r.reading === 'paid for')));
check('frozen and dividing cannot be told apart by how much they hold; only upkeep and the cut tell them apart', () => {
  for (const n of [64, 96]) {
    const f = of('frozen').filter((r) => r.n === n);
    const d = of('dividing, early').filter((r) => r.n === n);
    assert.ok(f.every((r) => r.held > 0.5) && d.every((r) => r.held > 0.5));
  }
});
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
