// Self-check of paper-orders.mjs: prints what the paper implementation gives. It reads no other file.
import { levels, sortKey, ORDERS } from './paper-orders.mjs';

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join(' ');
const show = (text) => [...text].map((c) => {
  const cp = c.codePointAt(0);
  return cp > 0x20 && cp < 0x7f ? c : '<' + cp.toString(16).toUpperCase().padStart(4, '0') + '>';
}).join('');

function compareBytes(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}
const sorted = (list, order) => [...list].sort((a, b) => compareBytes(sortKey(a, order), sortKey(b, order)));

// ---- 1. the six names of 3.4, against the rows printed in the spec
const NAMES = ['file-2', 'file1', 'file10', 'file2', 'kis vir\u00e1g', 'kisebb'];
const SPEC_ROWS = {
  'hu-1': 'file-2, file1, file10, file2, kis vir\u00e1g, kisebb',
  'hu-akh-1': 'file1, file10, file-2, file2, kisebb, kis vir\u00e1g',
  'hu-windows-1': 'file1, file2, file-2, file10, kis vir\u00e1g, kisebb',
  'hu-macos-1': 'file-2, file1, file2, file10, kis vir\u00e1g, kisebb',
  'hu-linux-1': 'file1, file10, file-2, file2, kisebb, kis vir\u00e1g',
};
console.log('Node ' + process.version + ', its Unicode tables: ' + process.versions.unicode + ' (the spec names Unicode 18.0)');
console.log('ORDERS: ' + ORDERS.join(', '));
console.log('');
console.log('== 1. The six names, as each order puts them (input given in reverse) ==');
for (const order of ORDERS) {
  const mine = sorted([...NAMES].reverse(), order).join(', ');
  const row = SPEC_ROWS[order];
  const verdict = row === undefined ? 'no row in the spec' : mine === row ? 'EQUALS the spec row' : 'DIFFERS, spec row: ' + row;
  console.log(order.padEnd(13) + ' ' + mine + '   [' + verdict + ']');
}

// ---- 2. the key of one text in every order
const SAMPLE = '\u00d6ccse 02-\u0151';
console.log('');
console.log('== 2. Sort key of "' + SAMPLE + '" (hex) ==');
for (const order of ORDERS) {
  console.log(order);
  levels(SAMPLE, order).forEach((l, i) => console.log('  level ' + (i + 1) + ': ' + hex(l)));
  console.log('  key:     ' + hex(sortKey(SAMPLE, order)));
}

// ---- 3. sentences of the spec that can be tried
console.log('');
console.log('== 3. Sentences of the spec, tried ==');
const claim = (what, order, input, expected) => {
  const got = sorted(input, order).map(show).join(', ');
  console.log((got === expected.map(show).join(', ') ? 'ok   ' : 'FAIL ') + order.padEnd(13) + ' ' + what + ': ' + got);
};
claim('a and a-acute equal unless nothing else differs', 'hu-1', ['\u00e1b', 'ac', 'ab', '\u00e1'], ['\u00e1', 'ab', '\u00e1b', 'ac']);
claim('small before capital', 'hu-1', ['A', 'a'], ['a', 'A']);
claim('cs after every c', 'hu-1', ['cs', 'cz', 'c'], ['c', 'cz', 'cs']);
claim('l-stroke, d-stroke, sharp s after zs', 'hu-1', ['\u0142', '\u00df', 'zs', '\u0111'], ['zs', '\u00df', '\u0111', '\u0142']);
claim('co-op right after coop', 'hu-windows-1', ['coopa', 'co-op', 'coop', 'coo'], ['coo', 'coop', 'co-op', 'coopa']);
claim('01 before 1', 'hu-windows-1', ['1', '01'], ['01', '1']);
claim('A, then a', 'hu-windows-1', ['a', 'A'], ['A', 'a']);
claim('2 before 02', 'hu-macos-1', ['02', '2'], ['2', '02']);
claim('file10 before file2', 'hu-linux-1', ['file2', 'file10'], ['file10', 'file2']);
claim('capitals first, accented after z', 'codepoint-1', ['a', '\u00e1', 'z', 'Z'], ['Z', 'a', 'z', '\u00e1']);
const same = (a, b, order) => JSON.stringify(levels(a, order)) === JSON.stringify(levels(b, order));
console.log((same('\u00e9', 'e\u0301', 'hu-linux-1') ? 'ok   ' : 'FAIL ') + 'hu-linux-1    both spellings of e-acute give the same levels');
console.log((same('dz\u0161', 'dzs\u030c', 'hu-macos-1') && levels('dz\u0161', 'hu-macos-1')[0].length === 1 ? 'ok   ' : 'FAIL ')
  + 'hu-macos-1    dz + s-caron is one letter dzs: ' + levels('dz\u0161', 'hu-macos-1').map(hex).join(' | '));

// ---- 4. the ends of the tables (a wrong count in a list would show here)
console.log('');
console.log('== 4. Ends of the sign lists ==');
console.log('hu-1 level 1 of "$" (spec: 22): ' + hex(levels('$', 'hu-1')[0]) + ', of zs (spec: 64): ' + hex(levels('zs', 'hu-1')[0]));
console.log('hu-windows-1 level 1 of the ellipsis, last of 46 signs: ' + hex(levels('\u2026', 'hu-windows-1')[0]));
console.log('hu-macos-1 level 1 of the euro sign, last of 43 signs: ' + hex(levels('\u20ac', 'hu-macos-1')[0]));
console.log('hu-linux-1 level 4 of the ellipsis, last of 80 late signs: ' + hex(levels('\u2026', 'hu-linux-1')[3]));

// ---- 5. the texts named in the notes, under the reading this implementation took
console.log('');
console.log('== 5. Probe texts of the notes (levels, "|" between levels) ==');
const PROBES = [
  ['G1', '\u0301a', ['hu-1']],
  ['G2', '\u017fz', ['hu-1']],
  ['G2', '\u0414', ['hu-macos-1']],
  ['G4', 'dzzs', ['hu-1']],
  ['G5', 'o\u0301\u0308', ['hu-1']],
  ['G5', 'o\u0308\u030b', ['hu-1']],
  ['G5', 'o\u0323\u0308', ['hu-1']],
  ['G6', 'Ssz', ['hu-1']],
  ['G6', 'sSZ', ['hu-1']],
  ['G8', '\u01ff', ['hu-macos-1']],
  ['G9', 'cCs', ['hu-windows-1']],
  ['G9', 'CCs', ['hu-windows-1']],
  ['G9', 'DZs', ['hu-windows-1']],
  ['G9', 'dZs', ['hu-windows-1']],
  ['G10', '1\u0301', ['hu-windows-1', 'hu-macos-1']],
  ['G11', '\u044f!', ['hu-windows-1']],
  ['G12', '\u00f6', ['hu-windows-1', 'hu-macos-1', 'hu-linux-1']],
  ['G13', '-\u0301', ['hu-windows-1', 'hu-linux-1']],
  ['G14', 's-z', ['hu-windows-1', 'hu-linux-1']],
  ['G14', '1-2', ['hu-windows-1']],
  ['G15', '\u2026\u0301', ['hu-macos-1']],
  ['G16', 'a \u0301b', ['hu-akh-1']],
  ['G16', 's-z', ['hu-akh-1']],
  ['G17', '12', ['hu-macos-1']],
  ['G19', '$\u0301', ['hu-linux-1']],
  ['G20', 'ssza', ['hu-linux-1']],
  ['G20', '\u00f6a', ['hu-linux-1']],
  ['G22', 'Ssz', ['hu-linux-1']],
  ['P3', '\u0141', ['hu-1', 'hu-akh-1']],
  ['P5', 'a\u00a0b', ['hu-1']],
];
for (const [tag, text, orders] of PROBES) {
  for (const order of orders) {
    console.log(tag.padEnd(4) + show(text).padEnd(22) + order.padEnd(13) + levels(text, order).map(hex).join(' | '));
  }
}
