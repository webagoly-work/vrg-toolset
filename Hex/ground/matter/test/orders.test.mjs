// The orders of SPEC §3.4 against the real systems, where this computer has them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { at } from './lib.mjs';
import { rng, text as anyText } from './random.mjs';
import { bytes, text } from '../core/index.mjs';
import { nfd } from '../core/unicode.mjs';

const LETTERS = 'a á b c cs ccs d dz ddz dzs ddzs e é f g gy ggy i í l ly lly m n ny nny o ó ö ő p r s sz ssz t ty tty u ú ü ű v z zs zzs x y'.split(' ');
const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), SIGNS = [...'§°–—‘’“”„«»€£±×'], FOREIGN = [...'àâäãåăąèêëěęìîïòôõøùûůćčçďđñńňłśšşťýÿźžżř'];
const CONTROLS = [...'\u0001\u0008\t\n\r\u000e\u001f\u007f'];
// Every Latin letter that Unicode has ready-made with one or two of the marks SPEC §3.4 names.
const NAMED = [0x300, 0x301, 0x302, 0x303, 0x304, 0x306, 0x307, 0x308, 0x30a, 0x30b, 0x30c, 0x327, 0x328], READY = [];
for (const [from, to] of [[0xc0, 0x24f], [0x1e00, 0x1eff]]) for (let c = from; c <= to; c++) {
  const s = String.fromCodePoint(c), [base, ...marks] = nfd(s);
  if ((base < '\u0080' ? marks.length : 'łđøŁĐØ'.includes(base)) && marks.every(m => NAMED.includes(m.charCodeAt(0)))) READY.push(s);
}
// Pairs of texts; half of them differ in one place only.
function pairs(seed, n) {
  const r = rng(seed), out = [];
  const caps = w => [w, w, w.toUpperCase(), w[0].toUpperCase() + w.slice(1), [...w].map(c => (r.below(2) ? c.toUpperCase() : c)).join('')][r.below(5)];
  const bit = () => { const k = r.below(12); return k < 6 ? caps(r.pick(LETTERS)) : k < 8 ? String(r.below(r.pick([10, 100, 2000]))).padStart(r.below(4), '0') : k < 10 ? r.pick(ASCII) : k === 10 ? r.pick(r.below(3) ? SIGNS : CONTROLS) : r.below(2) ? r.pick(READY) : caps(r.pick(FOREIGN)); };
  const word = () => Array.from({ length: 1 + r.below(5) }, bit);
  while (out.length < n) {
    const a = word(); let b = [...a]; const k = r.below(b.length);
    if (r.below(2)) b = word(); else if (r.below(2)) b[k] = bit(); else b.splice(k, r.below(2), bit());
    if (a.join('') !== b.join('')) out.push([a.join(''), b.join('')]);
  }
  return out;
}
function agree(list, want, order, least) {
  const wrong = []; let compared = 0;
  list.forEach(([a, b], i) => { if (want[i] === 0) return; compared++; if (text.compare(a, b, order) !== want[i]) wrong.push([a, b, want[i]]); });
  assert.deepEqual(wrong.slice(0, 12), [], `${wrong.length} of ${compared}`); assert.ok(compared > least, String(compared));
}

test('the ready-made Latin letters are all in the pairs', () => { assert.equal(READY.length, 331); });
test('hu-windows-1 agrees with Windows itself wherever Windows sees a difference', { skip: process.platform !== 'win32' && 'not Windows' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-order-')), list = pairs(1, 40000), from = path.join(dir, 'in'), to = path.join(dir, 'out');
  const hex = s => Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('');
  try {
    fs.writeFileSync(from, list.map(([a, b]) => hex(a) + '\t' + hex(b)).join('\n'));
    await promisify(execFile)('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', at('test/windows.ps1'), from, to]);
    agree(list, fs.readFileSync(to, 'utf8').trim().split('\n').map(Number), 'hu-windows-1', 35000);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('hu-macos-1 agrees with ICU, the library the Finder order is built on (this is not a Mac)', () => {
  const accents = new Intl.Collator('hu', { numeric: true, sensitivity: 'accent' }), all = new Intl.Collator('hu', { numeric: true }), list = pairs(2, 40000);
  agree(list, list.map(p => Math.sign(accents.compare(...p))), 'hu-macos-1', 35000);
  const noZeros = list.filter(p => !/(^|\D)0\d/.test(p.join(' ')));                         // ICU does not tell 2 from 02
  agree(noZeros, noZeros.map(p => Math.sign(all.compare(...p))), 'hu-macos-1', 25000);
});
test('codepoint-1 is the order of the UTF-8 bytes', () => {
  const list = pairs(3, 20000); agree(list, list.map(p => Buffer.compare(...p.map(s => Buffer.from(s)))), 'codepoint-1', 19000);
});
test('every order: keys are complete, total and agree with sorting', () => {
  const r = rng(4), names = text.orders().map(o => o.name), list = Array.from({ length: 1500 }, () => anyText(r, 10));
  assert.equal(names[0], 'hu-1');
  for (const o of names) {
    const zeros = { 'codepoint-1': 0, 'hu-linux-1': 4, 'hu-windows-1': 4 }[o] ?? 3;
    for (const t of list) {
      const k = text.sortKey(t, o), own = text.encode(t); let p = 0;
      for (let i = 0; i < zeros; i++) p = k.indexOf(0, p) + 1;                               // no level holds a 0, so the text begins after the last one
      assert.equal(bytes.toHex(k.subarray(p)), bytes.toHex(own), `${o} ${JSON.stringify(t)}`);
    }
    const sorted = text.sort(list, o);
    for (let i = 1; i < sorted.length; i++) assert.equal(text.compare(sorted[i - 1], sorted[i], o), sorted[i - 1] === sorted[i] ? 0 : -1);
  }
  for (const t of list) assert.equal(bytes.compare(text.sortKey(t), text.sortKey(t, 'hu-1')), 0);
});
