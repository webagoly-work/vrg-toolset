// Sand pet lab, experiment X1: the checks.   node test.mjs   (about two minutes; exit 1 when one fails)
import assert from 'node:assert/strict';
import { runAll, tables } from './run.mjs';
import { SCHEMES } from './rules.mjs';

const rows = runAll();
console.log(tables(rows) + '\n');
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
const of = (rule, scheme) => rows.filter((r) => r.rule === rule && r.scheme === scheme);
const all = (rs, f = (r) => r.holds) => rs.length > 0 && rs.every(f);
const none = (rs, f = (r) => r.holds) => rs.length > 0 && !rs.some(f);

check('the control works: a glider holds under the synchronous tick and under no other order', () => {
  assert.ok(all(of('glider', 'sync')));
  assert.ok(none(of('glider', 'order')) && none(of('glider', 'half')));
});
check('the control works: a settled Life soup is sparse only under the synchronous tick', () => {
  assert.ok(all(of('soup', 'sync'), (r) => r.density < 0.1));
  assert.ok(all(of('soup', 'order'), (r) => r.density > 0.25) && all(of('soup', 'half'), (r) => r.density > 0.25));
});
check('Gray-Scott spots keep the dividing signature in every update order, every seed', () => {
  for (const s of SCHEMES) assert.ok(all(of('spots', s)), s);
});
check('the cyclic automaton stays patterned and turning in every update order', () => {
  for (const s of SCHEMES) assert.ok(all(of('waves', s)), s);
});
check('its clockwork (every cell in step, the picture repeating) exists only under the synchronous tick', () => {
  assert.ok(all(of('waves', 'sync'), (r) => r.inStep));
  assert.ok(none(of('waves', 'order'), (r) => r.inStep) && none(of('waves', 'half'), (r) => r.inStep));
});
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
