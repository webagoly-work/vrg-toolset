// R3, SPEC §3.4: the orders against the real systems this PC has, on pairs chosen to be awkward (the layer's own test draws random ones).
//   node 30-orders-real.mjs            Windows itself (needs Windows) and ICU (Node's own, for hu-macos-1)
// For each class: how many pairs the real system orders, how many hu-…-1 orders the other way, and the first few of those.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { text } from '../../../../Hex/ground/matter/core/index.mjs';

const classes = new Map();
const add = (cls, a, b) => { if (a === b || a.includes('\0') || b.includes('\0')) return; if (!classes.has(cls)) classes.set(cls, []); classes.get(cls).push([a, b]); };
const words = (alphabet, max) => { let level = [''], all = []; for (let n = 1; n <= max; n++) { level = level.flatMap(w => alphabet.map(c => w + c)); all = all.concat(level); } return all; };
const allPairs = (cls, list) => { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) add(cls, list[i], list[j]); };
let seed = 20261222; const rnd = n => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % n; };
const some = (cls, list, n) => { for (let i = 0; i < n; i++) add(cls, list[rnd(list.length)], list[rnd(list.length)]); };

// A. leading zeros against what follows the number
for (const p of ['', 'a', 'file']) for (const [z1, z2] of [['01', '1'], ['001', '1'], ['001', '01'], ['00', '0'], ['010', '10'], ['007', '7'], ['0', '00']])
  for (const [t1, t2] of [['b', 'a'], ['a', 'b'], ['', 'a'], ['a', ''], ['.txt', 'a.txt'], [' b', ' a'], ['-2', '-1'], ['x1', 'x01'], ['', '']]) add('A zeros against the rest', p + z1 + t1, p + z2 + t2);
// B. hyphen and apostrophe: where, how many, which
allPairs('B hyphen and apostrophe', words(['a', 'b', '-', "'"], 4));
allPairs('B2 hyphen, digits', words(['a', '1', '-', '0'], 4));
allPairs('B3 the four late signs', words(['a', '-', "'", '\u2013', '\u2014'], 3));
// C. long letters in every mixture of capitals, each against probes that show where it stands
{
  const probes = ['c', 'cz', 'cs', 'csa', 'csz', 'ct', 'd', 'dz', 'dzz', 'dzs', 'dzt', 'e', 's', 'sy', 'sz', 'sza', 'szz', 't', 'z', 'zs', 'zsa', 'zz', 'zt', 'cscs', 'szsz', 'zszs', 'dzdz', 'dzsdzs', 'cc', 'ss', 'zz', 'dd'];
  for (const w of words(['c', 'C', 's', 'S', 'z', 'Z', 'd', 'D'], 4)) for (const p of probes) add('C long letters, capitals', w, p);
  const probes2 = ['g', 'gy', 'gya', 'gz', 'gx', 'h', 'gygy', 'gg', 'n', 'ny', 'nz', 'nyny', 'o', 'l', 'ly', 'lz', 'lyly', 'm', 't', 'ty', 'tz', 'tyty', 'u'];
  for (const w of [...words(['g', 'G', 'y', 'Y'], 4), ...words(['n', 'N', 'y', 'Y'], 4), ...words(['l', 'L', 'y', 'Y'], 4), ...words(['t', 'T', 'y', 'Y'], 4)]) for (const p of probes2) add('C2 gy ny ly ty, capitals', w, p);
}
// D. marks: one or two of the named ones on a letter, both spellings
{
  const marks = ['', '\u0301', '\u0300', '\u0307', '\u0302', '\u0308', '\u030c', '\u0306', '\u0303', '\u030a', '\u0328', '\u0327', '\u030b', '\u0304'];
  for (const base of ['a', 'o', 'u', 'e', 'c', 'l', 'd', 'O', 'U']) {
    const forms = []; for (const m of marks) { forms.push('x' + base + m + 'y'); if (m) forms.push(('x' + base + m + 'y').normalize('NFC')); }
    for (const m of marks.slice(1)) for (const k of marks.slice(1)) if (m !== k) forms.push('x' + base + m + k + 'y');
    const unique = [...new Set(forms)];
    allPairs('D marks on one letter', unique.slice(0, 27)); some('D2 two marks', unique, 1500);
  }
  allPairs('D3 strokes', ['xly', 'x\u0142y', 'xLy', 'x\u0141y', 'xdy', 'x\u0111y', 'xoy', 'x\u00f8y', 'x\u00f6y', 'x\u0151y', 'xmy', 'xpy', 'xey', 'xl\u0301y', 'xd\u030cy', 'xzy']);
}
// E. the signs of the table, and the rest of ASCII, alone and inside a word
{
  const signs = [...' \u00a0!"#$%&()*,./:;?@[\\]^_`{|}~\u2018\u2019\u201c\u201d\u201e\u00a3\u20ac+<=>\u00b1\u00ab\u00bb\u00d7\u00a7\u00b0\u2026', "'", '-', '\u2013', '\u2014', 'a', 'z', '0', '9', 'A', '\u00e9'];
  allPairs('E signs alone', signs); allPairs('E2 signs inside a word', signs.map(s => 'a' + s + 'b'));
  for (const s of signs) for (const w of ['ab', 'a b', 'a', 'ac', 'a1b', 'aab']) add('E3 a sign against a word', 'a' + s + 'b', w);
}
// F. control characters and DEL: ASCII that no table names
{
  const ctl = ['\u0001', '\t', '\n', '\r', '\u001f', '\u007f', ' ', '', 'a', '!', '0', '-'];
  allPairs('F control characters alone', ctl); allPairs('F2 control characters inside a word', ctl.map(c => 'a' + c + 'b'));
  for (const c of ctl.slice(0, 6)) for (const w of ['ab', 'a b', 'az', 'a', 'b', 'a!b']) { add('F3 control against a word', 'a' + c + 'b', w); add('F3 control against a word', 'a' + c + 'z', w); }
}
// G. the empty text, texts of late signs only, long texts
allPairs('G empty and late-only', ['', '-', "'", '--', "-'", "'-", 'a', '-a', 'a-', ' ', '0', '\u2013']);
{ const a = 'a'.repeat(300); allPairs('G2 a hyphen after 255 places', [a + 'b', a + '-b', a + 'b-', '-' + a + 'b', a.slice(1) + '-ab', 'a'.repeat(254) + '-' + 'a'.repeat(46) + 'b', 'a'.repeat(255) + '-' + 'a'.repeat(45) + 'b', 'a'.repeat(256) + '-' + 'a'.repeat(44) + 'b']); }
// H. digits next to letters and signs
allPairs('H digits and letters', words(['1', '2', '0', 'a', ' ', '.'], 3));
allPairs('H2 numbers of 18 to 21 digits (declared to differ from 20 on)', ['9'.repeat(18), '1' + '0'.repeat(18), '9'.repeat(19), '1' + '0'.repeat(19), '2' + '0'.repeat(19), '9'.repeat(20), '1' + '0'.repeat(20), '9'.repeat(21)].flatMap(n => [n, 'a' + n, n + 'a']));

const total = [...classes.values()].reduce((n, l) => n + l.length, 0);
console.log(`${total} pairs in ${classes.size} classes`);
const show = s => JSON.stringify(s.length > 40 ? s.slice(0, 18) + '…' + s.slice(-18) : s);
function report(title, order, answer, named) {            // answer(cls, i) → -1, 0, 1 by the real system
  console.log(`\n== ${title} against ${order}`);
  for (const [cls, list] of classes) {
    let seen = 0; const wrong = [];
    list.forEach(([a, b], i) => { const want = answer(cls, i); if (want === 0) return; seen++; const got = text.compare(a, b, order); if (got !== want) wrong.push(`${show(a)} ${want < 0 ? '<' : '>'} ${show(b)}`); });
    console.log(`${cls.padEnd(58)} ${String(wrong.length).padStart(6)} of ${String(seen).padStart(6)} the other way` + (wrong.length ? '   e.g. ' + wrong.slice(0, 4).join('   ') : ''));
    if (cls[0] === 'D' && wrong.length && named) {
      // by the marks in the pair: all named in the order's table (and no second mark on an ö or ü), or not
      const kinds = new Map();
      list.forEach(([a, b], i) => {
        const want = answer(cls, i); if (want === 0 || text.compare(a, b, order) === want) return;
        const marks = [...(a + b).normalize('NFD')].filter(c => c >= '\u0300' && c <= '\u036f'), perLetter = s => Math.max(...s.normalize('NFD').split(/[^\u0300-\u036f]/).map(m => m.length));
        const unnamed = [...new Set(marks.filter(m => !named.includes(m)))].map(m => 'U+0' + m.codePointAt(0).toString(16)).sort().join(' ');
        const umlaut = /[ou][\u0300-\u036f]+[\u0308\u030b]|[ou][\u0308\u030b][\u0300-\u036f]/i.test(a.normalize('NFD') + ' ' + b.normalize('NFD'));
        const key = (unnamed ? 'a mark the table does not name (' + unnamed + ')' : 'only named marks') + (Math.max(perLetter(a), perLetter(b)) > 1 ? ', two on one letter' : ', one per letter') + (umlaut ? ', an o or u with two marks, one of them diaeresis or double acute' : '');
        kinds.set(key, (kinds.get(key) || 0) + 1);
      });
      for (const [k, n] of [...kinds].sort((x, y) => y[1] - x[1])) console.log(`      ${String(n).padStart(6)}  ${k}`);
    }
  }
}

// ---- Windows itself
if (process.platform === 'win32') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-l1proof-')), from = path.join(dir, 'in'), to = path.join(dir, 'out');
  const hex = s => Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('');
  try {
    const flat = [...classes].flatMap(([cls, list]) => list.map(p => [cls, p]));
    fs.writeFileSync(from, flat.map(([, [a, b]]) => hex(a) + '\t' + hex(b)).join('\n'));
    execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', fileURLToPath(new URL('30-windows.ps1', import.meta.url)), from, to], { stdio: ['ignore', 'inherit', 'inherit'] });
    const lines = fs.readFileSync(to, 'utf8').trim().split('\n');
    console.log('Windows says: user locale and version ' + lines[0]);
    const byClass = new Map(); flat.forEach(([cls], i) => { if (!byClass.has(cls)) byClass.set(cls, []); byClass.get(cls).push(lines[i + 1].split('\t').map(Number)); });
    const WIN = [...'\u0301\u0300\u0307\u0302\u0308\u030c\u0306\u0303\u030a\u0328\u0327\u030b'], MAC = [...'\u0301\u0300\u0306\u0302\u030c\u030a\u0308\u030b\u0303\u0307\u0327\u0328\u0304'];
    report('CompareStringEx(hu-HU, digits as numbers, ignore case)', 'hu-windows-1', (cls, i) => byClass.get(cls)[i][0], WIN);
    report('StrCmpLogicalW (Explorer; the user locale above)', 'hu-windows-1', (cls, i) => byClass.get(cls)[i][1]);
let differ = 0, both = 0, own = 0; const eg = [], eg2 = [];
    flat.forEach(([, [a, b]], i) => { const [x, y, z] = lines[i + 1].split('\t').map(Number); both++; if (x !== y) { differ++; if (eg.length < 6) eg.push(`${show(a)} ${show(b)}: hu-HU ${x}, Explorer ${y}`); } if (z !== y) { own++; if (eg2.length < 6) eg2.push(`${show(a)} ${show(b)}: user locale ${z}, Explorer ${y}`); } });
    console.log(`\nStrCmpLogicalW (Explorer) against CompareStringEx(hu-HU, 9): they disagree on ${differ} of ${both} pairs` + (differ ? ': ' + eg.join(' | ') : ''));
    console.log(`StrCmpLogicalW (Explorer) against CompareStringEx(the user's own locale, 9): they disagree on ${own} of ${both} pairs` + (own ? ': ' + eg2.join(' | ') : ''));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// ---- ICU (hu-macos-1 says: "The order here is ICU 78's for Hungarian with numbers by value")
{
  console.log(`\nICU ${process.versions.icu}, CLDR ${process.versions.cldr}, Unicode ${process.versions.unicode}`);
  const icu = new Intl.Collator('hu', { numeric: true });
  const lists = [...classes];
  report('ICU hu, numeric', 'hu-macos-1', (cls, i) => { const [a, b] = classes.get(cls)[i]; return Math.sign(icu.compare(a, b)); }, [...'\u0301\u0300\u0306\u0302\u030c\u030a\u0308\u030b\u0303\u0307\u0327\u0328\u0304']);
  void lists;
}
