// R3, SPEC §3.3 / §3.4: do stored keys stay right? The key begins with "Take the NFD form", and NFD is the host's.
//   node 32-keys-and-unicode.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { text, bytes } from '../../../../Hex/ground/matter/core/index.mjs';

const say = (name, ...rest) => console.log(name.padEnd(44), ...rest);
const cps = s => [...s].map(c => c.codePointAt(0).toString(16)).join(' ');
say('1 this engine', `Node ${process.version}, Unicode ${process.versions.unicode}, ICU ${process.versions.icu}; SPEC §1 names Unicode 18.0`);

// Characters that got a canonical decomposition when they were added, by the Unicode version that added them.
// An engine older than that version leaves them alone; a newer one takes them apart, so "the NFD form" differs.
const cases = [
  ['U+00E9 é (1.1)', '\u00e9'],
  ['U+1E9E capital sharp s (5.1, no decomposition)', '\u1e9e'],
  ['U+1B06 Balinese (5.0)', '\u1b06'],
  ['U+110AB Kaithi (6.1)', '\u{110ab}'],
  ['U+1134B Grantha (7.0)', '\u{1134b}'],
  ['U+11938 Dives Akuru (13.0)', '\u{11938}'],
  ['U+105C9 Todhri (16.0)', '\u{105c9}'],
  ['U+16D68 Kirat Rai (16.0)', '\u{16d68}'],
  ['U+11383 Tulu-Tigalari (16.0)', '\u{11383}'],
  ['a + U+0315 + U+0301 (order of marks)', 'a\u0315\u0301'],
  ['a + U+1AC7 (14.0, class 230) + U+0323', 'a\u1ac7\u0323'],
  ['a + U+1ACF (16.0?) + U+0323', 'a\u1acf\u0323'],
];
const here = cases.map(([, s]) => cps(s.normalize('NFD')));

let windows = null;
if (process.platform === 'win32') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-l1proof-')), from = path.join(dir, 'in'), to = path.join(dir, 'out');
  try {
    fs.writeFileSync(from, cases.map(([, s]) => cps(s)).join('\r\n') + '\r\n', 'ascii');
    execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', fileURLToPath(new URL('32-unicode.ps1', import.meta.url)), from, to], { stdio: ['ignore', 'inherit', 'inherit'] });
    windows = fs.readFileSync(to, 'ascii').trim().split(/\r?\n/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
console.log('\n2 the NFD form of one text, on two hosts of this same PC, and the hu-1 key that follows from it');
cases.forEach(([name, s], i) => {
  const other = windows ? windows[i] : '(not Windows)';
  const same = !windows || other === here[i];
  say('  ' + name, `Node: ${here[i]}`.padEnd(26), `Windows/.NET Framework: ${other}`.padEnd(40), same ? 'same' : 'DIFFERENT');
  if (!same) {
    const asWindows = String.fromCodePoint(...other.split(' ').map(h => parseInt(h, 16)));
    // what a program on the other host computes: the same rules of §3.3 on that host's NFD form. Here the engine's own NFD is
    // swapped, for this one text, for the form the other host gave.
    const levels = t => { const k = text.sortKey(t), own = text.encode(t); return bytes.toHex(k.subarray(0, k.length - own.length)); };
    const real = String.prototype.normalize, mine = levels(s);
    String.prototype.normalize = function (form) { return form === 'NFD' && String(this) === s ? asWindows : real.call(this, form); };
    let theirs; try { theirs = levels(s); } finally { String.prototype.normalize = real; }
    say('', `hu-1 key levels on Node:        ${mine}`); say('', `hu-1 key levels on that host:   ${theirs}`, mine === theirs ? '(same key)' : '(ANOTHER KEY for the same text and the same order name)');
  }
});

// 3. the names: what the text fixes about them
console.log('\n3 order names');
for (const n of ['hu-1', 'HU-1', 'hu-1 ', 'hu', 'hu-2', '', 'codepoint-1', 'hu_windows_1']) { let r; try { r = bytes.toHex(text.sortKey('a', n)).slice(0, 16) + '…'; } catch (e) { r = 'ERROR ' + e.code; } say('  sortKey("a", ' + JSON.stringify(n) + ')', r); }
say('  text.orders', text.orders().map(o => o.name).join(', '));

// 4. keys of two orders look alike: nothing in a key says which order made it
{
  const k = n => bytes.toHex(text.sortKey('ab', n));
  say('4 "ab" in hu-1 and hu-akh-1', k('hu-1') === k('hu-akh-1') ? 'the same bytes' : 'different bytes');
  say('  "a-b" in hu-1 / hu-akh-1 / hu-windows-1', k('hu-1'), '/', bytes.toHex(text.sortKey('a-b', 'hu-akh-1')), '/', bytes.toHex(text.sortKey('a-b', 'hu-windows-1')));
  const mixed = ['kis virág', 'kisebb', 'kiságy'].map((t, i) => [t, text.sortKey(t, i === 1 ? 'hu-akh-1' : 'hu-1')]).sort((x, y) => bytes.compare(x[1], y[1])).map(x => x[0]);
  say('  keys of two orders sorted together', mixed.join(', '), '(no error, no warning: just an order neither one would give)');
}

// 5. size: a key holds the text twice over
for (const t of ['a', 'Kovács János', 'árvíztűrő tükörfúrógép.pdf', 'file0010.txt']) say('5 key size of ' + JSON.stringify(t), ['hu-1', 'hu-windows-1', 'hu-linux-1', 'codepoint-1'].map(o => `${o} ${text.sortKey(t, o).length}`).join(', '), `(the text: ${text.encode(t).length} bytes)`);
