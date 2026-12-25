// R3, SPEC §3.3 / §3.4: the orders written from the paper alone (paper-orders.mjs, by a reader who saw neither code nor vectors)
// against the layer's own. Every text where the two keys differ is a place where the text did not decide.
//   node 33-paper-vs-code.mjs
import fs from 'node:fs';
import { text, bytes } from '../../../../Hex/ground/matter/core/index.mjs';
import * as paper from './paper-orders.mjs';

const hex = b => bytes.toHex(b);
const show = s => [...s].map(c => (c >= ' ' && c <= '~' ? c : `<${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}>`)).join('');
const levelsOf = (key, t) => { const own = text.encode(t); return hex(key.subarray(0, key.length - own.length)).replace(/00/g, m => m).match(/.{2}/g)?.join(' ').replace(/ 00/g, ' |').replace(/^00/, '|') || ''; };

// ---- 1. the vectors: does the paper version give the written answers?
{
  const V = JSON.parse(fs.readFileSync(new URL('../../../../Hex/ground/matter/vectors.json', import.meta.url), 'utf8'));
  const cmp = (a, b, o) => bytes.compare(paper.sortKey(a, o), paper.sortKey(b, o));
  const run = { 'text.sortKey': (t, o) => hex(paper.sortKey(t, o)), 'text.compare': cmp, 'text.sort': (l, o) => l.map(t => [paper.sortKey(t, o), t]).sort((x, y) => bytes.compare(x[0], y[0])).map(x => x[1]) };
  for (const g of V.groups) {
    if (!run[g.call]) continue;
    let right = 0; const wrong = [];
    for (const c of g.cases) {
      if ('error' in c) { right++; continue; }
      let got; try { got = run[g.call](...c.in); } catch (e) { got = 'THROWS ' + e.message; }
      if (JSON.stringify(got) === JSON.stringify(c.out)) right++; else wrong.push(`${JSON.stringify(c.in).slice(0, 70)}`);
    }
    console.log(`1 vectors ${g.call}: paper version right on ${right} of ${g.cases.length}` + (wrong.length ? '; wrong: ' + wrong.slice(0, 6).join('  ') : ''));
  }
}

// ---- 2. keys on awkward texts, order by order
const PIECES = ['a', 'b', 'c', 's', 'z', 'd', 'g', 'y', 'o', 'u', 'A', 'C', 'S', 'Z', 'D', 'O', 'cs', 'Cs', 'CS', 'cS', 'ccs', 'Ccs', 'CCs', 'cCs', 'CCS', 'dzs', 'DZs', 'dZs', 'ddzs', 'ssz', 'Ssz', 'sSZ', 'ö', 'ő', 'Ö', 'ü', 'ű', 'é', 'á',
  '\u0301', '\u0308', '\u030b', '\u0303', '\u0304', '\u0323', '\u0335', '\u0338', '\u0142', '\u0141', '\u0111', '\u00f8', '\u00df', '0', '1', '2', '00', '01', '10', ' ', '\u00a0', '-', "'", '\u2013', '\u2014', '\u2010', '\u2011', '_', '.', ',', '!', '$', '\u00a3', '\u20ac',
  '\u2018', '\u2019', '\u201c', '\u201e', '\u2026', '\u00a7', '\u00b0', '\t', '\u0001', '\u007f', '\u044f', '\u6c34', '\u{1f600}', '%', '+', '|', '~', '\\', '&'];
let seed = 33; const rnd = n => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % n; };
const texts = new Set(PIECES);
for (const a of PIECES) for (const b of PIECES) texts.add(a + b);
while (texts.size < 60000) texts.add(Array.from({ length: 1 + rnd(5) }, () => PIECES[rnd(PIECES.length)]).join(''));

for (const order of paper.ORDERS) {
  let differ = 0, orderDiffers = 0; const smallest = [];
  for (const t of texts) {
    let p, c; try { p = hex(paper.sortKey(t, order)); } catch (e) { p = 'THROWS ' + e.message; } try { c = hex(text.sortKey(t, order)); } catch (e) { c = 'ERROR ' + e.code; }
    if (p !== c) { differ++; smallest.push(t); }
  }
  smallest.sort((x, y) => [...x].length - [...y].length || (x < y ? -1 : 1));
  // does the difference in keys change the ORDER of texts? try pairs among the differing texts and some others
  const sample = [...texts].filter((_, i) => i % 23 === 0).slice(0, 1500), pk = new Map(), ck = new Map();
  for (const t of sample) { try { pk.set(t, paper.sortKey(t, order)); ck.set(t, text.sortKey(t, order)); } catch { /* refused by one of them */ } }
  const keys = [...pk.keys()]; let pairs = 0; const eg = [];
  for (let i = 0; i < keys.length; i += 1) for (let j = i + 1; j < keys.length; j += 7) { pairs++; if (bytes.compare(pk.get(keys[i]), pk.get(keys[j])) !== bytes.compare(ck.get(keys[i]), ck.get(keys[j]))) { orderDiffers++; if (eg.length < 4) eg.push(`${show(keys[i])} / ${show(keys[j])}`); } }
  console.log(`\n2 ${order}: ${differ} of ${texts.size} texts get another key; ${orderDiffers} of ${pairs} pairs come in another order` + (eg.length ? ' (e.g. ' + eg.join(', ') + ')' : ''));
  for (const t of smallest.slice(0, 40)) {
    let p, c; try { p = levelsOf(paper.sortKey(t, order), t); } catch (e) { p = 'THROWS'; } try { c = levelsOf(text.sortKey(t, order), t); } catch (e) { c = 'ERROR ' + e.code; }
    console.log(`    ${show(t).padEnd(22)} paper ${p.padEnd(40)} code ${c}`);
  }
}
