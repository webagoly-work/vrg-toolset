#!/usr/bin/env node
// VRG Kamera teszter: checks Mobile/web/kamera/features.js and prints it as a Markdown table (the devline report's
// features table). Checks: unique ids, a known status, a card for every testable / partly row, a reason for every partly
// / native row, and every named card implemented by one of the hub's card files (KC.card('<id>', ...)).
//   node Mobile/kamera/table.js            the table on stdout, the check result on stderr
//   node Mobile/kamera/table.js --check    only the checks; exit 1 when one fails
'use strict';
const fs = require('fs');
const path = require('path');
const WEB = path.join(__dirname, '..', 'web', 'kamera');
const doc = require(path.join(WEB, 'features.js'));
if (doc.format !== 'vrg-kamera-features' || doc.version !== 1) throw new Error('features.js: unknown format');
const F = doc.features;

// the cards the hub implements: every KC.card('<id>', ...) in kamera/*.js
const cards = new Set();
for (const f of fs.readdirSync(WEB)) {
  if (!/\.js$/.test(f)) continue;
  // a card is KC.card('<id>', …), or made by a card maker such as shotList('<id>', …) in cards-top.js
  for (const m of fs.readFileSync(path.join(WEB, f), 'utf8').matchAll(/(?:KC\.card|shotList)\('([\w-]+)'/g)) cards.add(m[1]);
}
const problems = [];
const seen = new Set();
for (const r of F) {
  if (seen.has(r.id)) problems.push(`duplicate id ${r.id}`);
  seen.add(r.id);
  if (!['t', 'p', 'n'].includes(r.st)) problems.push(`${r.id}: unknown status ${r.st}`);
  if (r.st !== 'n' && !r.card) problems.push(`${r.id}: testable / partly without a card`);
  if (r.st === 'n' && r.card) problems.push(`${r.id}: native only but names card ${r.card}`);
  if (r.st !== 't' && !r.why) problems.push(`${r.id}: ${r.st === 'p' ? 'partly' : 'native'} without a reason`);
  if (r.st === 'p' && !r.nat) problems.push(`${r.id}: partly without what the native app adds`);
  if (r.card && !cards.has(r.card)) problems.push(`${r.id}: card ${r.card} is not implemented`);
  if (!Array.isArray(r.src) || !r.src.length || r.src.some((s) => !/^[KOVSTZF]:/.test(s))) problems.push(`${r.id}: bad sources`);
}
const used = new Set(F.map((r) => r.card).filter(Boolean));
for (const c of cards) if (!used.has(c)) problems.push(`card ${c} is implemented but no feature row names it`);

const ST = { t: 'testable', p: 'partly', n: 'native' };
const count = (s) => F.filter((r) => r.st === s).length;
const summary = `${F.length} features: ${count('t')} testable, ${count('p')} partly, ${count('n')} native only; ${used.size} cards named, ${cards.size} implemented`;
if (process.argv.includes('--check')) {
  console.log(problems.length ? problems.map((p) => 'FAIL ' + p).join('\n') : 'ok   ' + summary);
  process.exit(problems.length ? 1 : 0);
}
// the order the hub shows: the top 10, the Founder's, then by potency; native only last
const order = (r) => (r.st === 'n' ? 1e4 : r.top ? r.top : r.fnd ? 20 : 100 - (r.pot || 0) * 10);
const rows = F.map((r, i) => [r, i]).sort((a, b) => order(a[0]) - order(b[0]) || a[1] - b[1]).map((x) => x[0]);
const esc = (s) => String(s).replace(/\|/g, '\\|');
const out = ['| # | Feature | Source | Status | Card | Note |', '|---|---|---|---|---|---|'];
rows.forEach((r, i) => {
  const rank = r.top ? `top ${r.top}` : r.fnd ? 'Founder' : r.st === 'n' ? '' : `p${r.pot}`;
  const note = r.st === 'p' ? `${r.why} Native: ${r.nat}.` : r.why || '';
  out.push(`| ${i + 1} | ${esc(r.hu)} (\`${r.id}\`) | ${esc(r.src.join(', '))} | ${ST[r.st]}${rank ? ' · ' + rank : ''} | ${r.card ? '`' + r.card + '`' : '—'} | ${esc(note)} |`);
});
console.log(out.join('\n'));
console.error(summary + (problems.length ? `\n${problems.length} problems:\n  ` + problems.join('\n  ') : ''));
