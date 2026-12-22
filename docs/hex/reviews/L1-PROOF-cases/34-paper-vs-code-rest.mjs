// After 33: are doubled long letters the only place where the paper version and the code part? Texts without one, and the reader's
// own probe texts (paper-orders-notes.md, GUESS 1 to 23), key by key.
//   node 34-paper-vs-code-rest.mjs
import { text, bytes } from '../../../../Hex/ground/matter/core/index.mjs';
import * as paper from './paper-orders.mjs';

const hex = b => bytes.toHex(b);
const show = s => [...s].map(c => (c >= ' ' && c <= '~' ? c : `<${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}>`)).join('');
const levels = (f, t, o) => { try { const k = f(t, o), own = text.encode(t); return (hex(k.subarray(0, k.length - own.length)).match(/.{2}/g) || []).join(' ').replace(/(^| )00/g, ' |').trim(); } catch (e) { return 'refused: ' + (e.code || e.message); } };

const PIECES = ['a', 'b', 'c', 's', 'z', 'd', 'g', 'y', 'o', 'u', 'A', 'C', 'S', 'Z', 'D', 'O', 'cs', 'Cs', 'CS', 'cS', 'dzs', 'DZs', 'dZs', 'ö', 'ő', 'Ö', 'ü', 'ű', 'é', 'á',
  '\u0301', '\u0308', '\u030b', '\u0303', '\u0304', '\u0323', '\u0335', '\u0338', '\u0142', '\u0141', '\u0111', '\u00f8', '\u00df', '0', '1', '2', '00', '01', '10', ' ', '\u00a0', '-', "'", '\u2013', '\u2014', '\u2010', '\u2011', '_', '.', ',', '!', '$', '\u00a3', '\u20ac',
  '\u2018', '\u2019', '\u201c', '\u201e', '\u2026', '\u00a7', '\u00b0', '\t', '\u0001', '\u007f', '\u044f', '\u6c34', '\u{1f600}', '%', '+', '|', '~', '\\', '&'];
let seed = 34; const rnd = n => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % n; };
const DOUBLED = /c(?=cs)|s(?=sz)|z(?=zs)|d(?=dz)|g(?=gy)|n(?=ny)|l(?=ly)|t(?=ty)/i;
const texts = new Set();
while (texts.size < 80000) { const t = Array.from({ length: 1 + rnd(6) }, () => PIECES[rnd(PIECES.length)]).join(''); if (!DOUBLED.test(t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) texts.add(t); }
for (const order of paper.ORDERS) {
  const differ = [...texts].filter(t => levels(paper.sortKey, t, order) !== levels(text.sortKey, t, order)).sort((x, y) => [...x].length - [...y].length || (x < y ? -1 : 1));
  console.log(`${order}: without a doubled long letter, ${differ.length} of ${texts.size} texts get another key`);
  for (const t of differ.slice(0, 12)) console.log(`    ${show(t).padEnd(20)} paper ${levels(paper.sortKey, t, order).padEnd(34)} code ${levels(text.sortKey, t, order)}`);
}

console.log('\nThe reader\'s probe texts: which reading did the code take?');
const probes = [['G1 a mark with nothing before it', '\u0301a', 'hu-1'], ['G2 long s + z', '\u017fz', 'hu-1'], ['G4 dzzs', 'dzzs', 'hu-1'], ['G4 cssz', 'cssz', 'hu-1'], ['G5 o, acute, diaeresis', 'o\u0301\u0308', 'hu-1'], ['G5 o, diaeresis, double acute', 'o\u0308\u030b', 'hu-1'],
  ['G5 o, double acute, diaeresis', 'o\u030b\u0308', 'hu-1'], ['G6 Ssz', 'Ssz', 'hu-1'], ['G6 sSZ', 'sSZ', 'hu-1'], ['G8 o-slash-acute', '\u01ff', 'hu-macos-1'], ['G9 CCs', 'CCs', 'hu-windows-1'], ['G9 cCs', 'cCs', 'hu-windows-1'], ['G9 CcS', 'CcS', 'hu-windows-1'], ['G9 DZs', 'DZs', 'hu-windows-1'], ['G9 dZs', 'dZs', 'hu-windows-1'],
  ['G9 CCs in macOS', 'CCs', 'hu-macos-1'], ['G10 1 + acute', '1\u0301', 'hu-windows-1'], ['G10 1 + acute', '1\u0301', 'hu-macos-1'], ['G11 Cyrillic + !', '\u044f!', 'hu-windows-1'], ['G11 Cyrillic - a', '\u044f-a', 'hu-windows-1'], ['G12 ö', '\u00f6', 'hu-windows-1'], ['G12 ö', '\u00f6', 'hu-macos-1'], ['G12 ö', '\u00f6', 'hu-linux-1'],
  ['G13 hyphen + acute', '-\u0301', 'hu-windows-1'], ['G13 hyphen + acute', '-\u0301', 'hu-linux-1'], ['G14 s-z', 's-z', 'hu-windows-1'], ['G14 1-2', '1-2', 'hu-windows-1'], ['G14 s-z', 's-z', 'hu-linux-1'], ['G15 ellipsis + acute', '\u2026\u0301', 'hu-macos-1'], ['G16 a, space+acute, b', 'a \u0301b', 'hu-akh-1'],
  ['G17 12', '12', 'hu-macos-1'], ['G19 $ + acute', '$\u0301', 'hu-linux-1'], ['G19 7', '7', 'hu-linux-1'], ['G20 ssza', 'ssza', 'hu-linux-1'], ['G20 öaö!', '\u00f6a\u00f6!', 'hu-linux-1'], ['G22 Ssz', 'Ssz', 'hu-linux-1'], ['P3 L-stroke capital', '\u0141', 'hu-akh-1'], ['P3 L-stroke capital', '\u0141', 'hu-1'], ['P5 a nbsp b', 'a\u00a0b', 'hu-1'], ['P5 a tab b', 'a\tb', 'hu-1']];
for (const [name, t, o] of probes) { const p = levels(paper.sortKey, t, o), c = levels(text.sortKey, t, o); console.log(`  ${(name + ' / ' + o).padEnd(44)} ${p === c ? 'same   ' : 'DIFFERS'} code ${c}${p === c ? '' : '   paper ' + p}`); }
