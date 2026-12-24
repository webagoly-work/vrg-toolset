// The saved cost results must say what RESULTS.md says. Reads results.json; runs nothing.   node check-results.mjs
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
const of = (name) => file.rows.filter((r) => r.case === name);
const all = (rows, f) => rows.length === 3 && rows.every(f);
const mean = (rows, f) => rows.reduce((a, r) => a + f(r), 0) / rows.length;

check('the file is a version 2 lab run with every case and seed', () => {
  assert.deepEqual([file.format, file.version], ['vrg-sandpet-lab-run', 2]);
  assert.equal(file.rows.length, 24);
});
check('the total is kept in every closed run', () => assert.ok(file.rows.every((r) => Math.abs(r.ledger - 1) < 1e-5)));
check('with no cost the turning-law bodies are free', () => assert.ok(all(of('turning, no cost'), (r) => r.reading === 'free')));
check('with a cost they are paid for, at every energy level, every seed', () => {
  for (const e of ['0.3', '0.6', '1.2']) assert.ok(all(of('turning, energy ' + e + ' each'), (r) => r.reading === 'paid for' && r.kept < 0.2), e);
});
check('they still divide under the cost', () => {
  for (const e of ['0.3', '0.6', '1.2']) assert.ok(all(of('turning, energy ' + e + ' each'), (r) => r.divisions > 0 && r.bodies > 0), e);
});
check('more energy, more bodies; plentiful energy gives the untaxed world back', () => {
  const b = (e) => mean(of('turning, energy ' + e + ' each'), (r) => r.bodies);
  assert.ok(b('0.3') < b('0.6') && b('0.6') < b('1.2'));
  assert.ok(Math.abs(b('1.2') - mean(of('turning, no cost'), (r) => r.bodies)) < 5);
});
check('the ordinary spots are paid for', () => assert.ok(all(of('spots, tap and drain (as in X0)'), (r) => r.reading === 'paid for')));
check('the closed-loop spots do not give dividing spots: none, a few blobs, or one mass', () => {
  assert.ok(all(of('spots, closed loop, matter 1.1'), (r) => r.bodies === 0));
  assert.ok(all(of('spots, closed loop, matter 1.2'), (r) => r.size > 100));
  assert.ok(all(of('spots, closed loop, matter 1.3'), (r) => r.size > 1000));
});
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
