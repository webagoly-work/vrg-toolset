// node --test tools/godsview.test.js — the god's view generator (Planner 2.0, P3).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const G = require('./godsview.js');

const census = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'planner-2', 'census', 'census.json'), 'utf8'));

const SAMPLE = `# R9 — Sample: review (P1)

red-teamed: 2026-12-10, 3 confirmed, 1 refuted

## 3. Findings against the principles
| id | principle | severity | finding | evidence (\`file:line\`) |
|---|---|---|---|---|
| R9-F1 | P-1 | **blocker** | devices stored twice | \`src/05s-endpoints.js:120\`, \`src/10-lamps.js:44\` |
| R9-F2 | P-5 | minor | a fallback is dropped | \`tools/baseline/plan.js:300\` |
| R9-F3 | P-1 | withdrawn (RT9-2) | was wrong | \`08d:12\` |
| R9-F4 | P-4 | major (was minor) | short cite | \`08ob:221\`, \`05s:9-10\` |

## 4. Keep · merge · drop for 2.0
| part | verdict | why | where it goes in 2.0 |
|---|---|---|---|
| endpoint list | **merge** | two lists, $& and $' in text | one taxonomy |
| <script>x</script> | drop | hostile text | nowhere |
`;

test('parseReview reads the findings and verdict tables', () => {
  const r = G.parseReview(SAMPLE);
  assert.strictEqual(r.findings.length, 4);
  assert.deepStrictEqual(r.findings.map(f => f.severity), ['blocker', 'minor', 'withdrawn', 'major']);
  assert.deepStrictEqual(r.findings[3].files, ['08ob-', '05s-']);
  assert.deepStrictEqual(r.findings[0].files, ['05s-endpoints.js', '10-lamps.js']);
  assert.deepStrictEqual(r.findings[1].files, ['plan.js']);
  assert.strictEqual(r.verdicts.length, 2);
  assert.strictEqual(r.verdicts[0].verdict, 'merge');
  assert.match(r.redteam, /3 confirmed, 1 refuted/);
});

test('every census module belongs to exactly one family', () => {
  const missing = census.modules.map(m => m.file).filter(f => !G.familyOf(f));
  assert.deepStrictEqual(missing, []);
  assert.strictEqual(G.familyOf('08o-cpr.js'), 'R2');
  assert.strictEqual(G.familyOf('08oa-wf-eloplan.js'), 'R2');
  assert.strictEqual(G.familyOf('05zb-objart.js'), 'R5');
  assert.strictEqual(G.familyOf('11b-backup.js'), 'R1');
});

test('the family line totals add up to the census', () => {
  const m = G.buildModel(census, {}, []);
  const sum = m.families.reduce((s, f) => s + f.lines, 0);
  assert.strictEqual(sum, census.totals.lines);
  assert.ok(m.flows.length > 10, 'flows between families');
  assert.ok(m.flows.every(f => f.from !== f.to && f.w > 0));
});

test('findings land on the modules their evidence names', () => {
  const m = G.buildModel(census, { R4: G.parseReview(SAMPLE.replace(/R9/g, 'R4')) }, []);
  const r4 = m.families.find(f => f.id === 'R4');
  assert.deepStrictEqual(r4.modules.find(x => x.file === '05s-endpoints.js').findings, ['R4-F1', 'R4-F4']);
  assert.strictEqual(m.tally.blocker, 1);
  assert.strictEqual(m.tally.major, 1, 'a withdrawn finding is not counted');
});

test('the page is self-contained and the model cannot break out of its script', () => {
  const m = G.buildModel(census, { R4: G.parseReview(SAMPLE.replace(/R9/g, 'R4')) }, []);
  const html = G.renderHtml(m);
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(!/<script[^>]+src=/i.test(html), 'no external script');
  assert.ok(!/<link[^>]+href="https?:/i.test(html), 'no external stylesheet');
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html.replace(/<meta[^>]*>/g, '')), 'no network URL');
  assert.ok(!html.includes('<script>x</script>'), 'review text is escaped into the data');
  assert.ok(!html.includes('/*__MODEL__*/null'), 'model injected');
  assert.ok(html.includes("two lists, $& and $' in text"), 'dollar patterns survive the injection');
});
