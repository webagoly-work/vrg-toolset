// R1, SPEC §9: the ID. Each block prints what the JavaScript does; L1-PROOF.md says what the text leaves open.
//   node 10-id.mjs
import { id, value, bytes, fingerprint, plain, MatterError } from '../../../../Hex/ground/matter/core/index.mjs';

const A = id.ALPHABET;
const attempt = f => { try { return f(); } catch (e) { return e instanceof MatterError ? 'ERROR ' + e.code : 'THROWS ' + e.message; } };
// a small fixed-seed generator (mulberry32), so that the run repeats
const mulberry = a => n => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return Math.floor(((t ^ t >>> 14) >>> 0) / 4294967296 * n); };
const say = (name, ...rest) => console.log(name.padEnd(34), ...rest);

// ---- the check character, as the text gives it (not the code's own function)
const twice = c => { const s = c << 1; return c >= 16 ? s ^ 37 : s; };
const checkOf = d => { let c = 0; for (const x of d) c = twice(c) ^ x; return twice(c); };
const textOf = d => [...d, checkOf(d)].map(x => A[x]).join('').replace(/(.{4})(?=.)/g, '$1-');

// 1. the text's rule gives the vectors' IDs
say('1 text rule = code', id.read(textOf([...'000G40R40M30E209185'].map(c => A.indexOf(c)))));

// 2. every single wrong character and every swap of two (any distance), proved by the weights and tried on random IDs
{
  // weight of position i (0..19) = the value that a 1 at that position adds to the sum: all 20 must differ and none be 0
  const w = []; for (let i = 0; i < 19; i++) { const d = Array(19).fill(0); d[i] = 1; w.push(checkOf(d)); } w.push(1);
  say('2 weights distinct, non-zero', new Set(w).size === 20 && !w.includes(0), w.join(' '));
  const rnd = mulberry(12345);
  let single = 0, swaps = 0, missed = 0;
  for (let t = 0; t < 400; t++) {
    const d = Array.from({ length: 19 }, () => rnd(32)), full = [...d, checkOf(d)];
    for (let i = 0; i < 20; i++) for (let x = 0; x < 32; x++) if (x !== full[i]) { const f = [...full]; f[i] = x; single++; if (checkOf(f.slice(0, 19)) === f[19]) missed++; }
    for (let i = 0; i < 20; i++) for (let j = i + 1; j < 20; j++) if (full[i] !== full[j]) { const f = [...full]; [f[i], f[j]] = [f[j], f[i]]; swaps++; if (checkOf(f.slice(0, 19)) === f[19]) missed++; }
  }
  say('2 single + any swap', `${single} + ${swaps} tried, ${missed} missed`);
}

// 3. what slips through: two wrong characters, a shifted run, a character left out and another added
{
  const rnd = mulberry(99);
  let two = 0, twoMiss = 0, rot = 0, rotMiss = 0;
  for (let t = 0; t < 20000; t++) {
    const d = Array.from({ length: 19 }, () => rnd(32)), full = [...d, checkOf(d)];
    const f = [...full], i = rnd(20); let j = rnd(20); while (j === i) j = rnd(20);
    f[i] ^= 1 + rnd(31); f[j] ^= 1 + rnd(31); two++; if (checkOf(f.slice(0, 19)) === f[19]) twoMiss++;
    const g = [...full], a = rnd(18), b = a + 2 + rnd(18 - a); g.splice(b, 0, g.splice(a, 1)[0]);       // one character typed late: a run moves left by one
    if (g.join() !== full.join()) { rot++; if (checkOf(g.slice(0, 19)) === g[19]) rotMiss++; }
  }
  say('3 two wrong characters', `${twoMiss} of ${two} slip through (1 in ${(two / twoMiss).toFixed(1)})`);
  say('3 a character typed late', `${rotMiss} of ${rot} slip through (1 in ${(rot / rotMiss).toFixed(1)})`);
}

// 4. clash: n IDs out of 2^95 - 1
{
  const N = 2 ** 95;
  for (const n of [1e6, 1e9, 1e12]) say('4 clash among ' + n.toExponential(0), 'about 1 in ' + (2 * N / (n * n)).toExponential(2));
}

// 5. read: what "hyphens" and "space" cover; the text names U+002D, space, tab, CR, LF, U+00A0, U+202F
const ok = '000G-40R4-0M30-E209-1853';
for (const [name, ch] of [['U+2010 hyphen', '\u2010'], ['U+2011 no-break hyphen', '\u2011'], ['U+2013 en dash', '\u2013'], ['U+2212 minus', '\u2212'], ['U+00AD soft hyphen', '\u00ad'],
  ['U+2009 thin space', '\u2009'], ['U+200B zero-width space', '\u200b'], ['U+FEFF at the start', '\ufeff'], ['U+000C form feed', '\f'], ['U+00A0', '\u00a0'], ['U+202F', '\u202f']]) {
  say('5 read with ' + name, attempt(() => id.read(ch === '\ufeff' ? ch + ok : ok.replace(/-/g, ch))));
}
say('5 read full-width digits', attempt(() => id.read('０００G-40R4-0M30-E209-1853')));
say('5 read only hyphens', attempt(() => id.read('----')));
say('5 read 20 x O', attempt(() => id.read('OOOOOOOOOOOOOOOOOOOO')));
say('5 read 21 zeros', attempt(() => id.read('0'.repeat(21))));
say('5 read 19 zeros + 1', attempt(() => id.read('0'.repeat(19) + '1')));

// 6. make: what "missing" covers
const host = h => ({ randomBytes: () => bytes.fromHex(h) });
say('6 make with 13 bytes', attempt(() => id.make(host('000102030405060708090a0b0c'))));
say('6 make with 11 bytes', attempt(() => id.make(host('000102030405060708090a'))));
say('6 make, 11 same + last differs', attempt(() => id.make(host('5555555555555555555555' + '54'))));
say('6 make, same bytes twice', id.make(host('0102030405060708090a0b0c')) === id.make(host('0102030405060708090a0b0c')) ? 'a stuck source is not noticed (as the text says: it rests on the host)' : '');

// 7. derive
say('7 derive NFC / NFD of "é"', id.derive('src', '\u00e9'), id.derive('src', 'e\u0301'));
say('7 derive, case of the old name', id.derive('src', 'VRG-0001'), id.derive('src', 'vrg-0001'));
say('7 derive, trailing space', id.derive('src', 'VRG-0001 '));
say('7 derive("a","bc") vs ("ab","c")', id.derive('a', 'bc'), id.derive('ab', 'c'));
say('7 derive half a surrogate', attempt(() => id.derive('src', '\ud800')));
{
  // the derived ID is the first 95 bits of the fingerprint of an ordinary value
  const fp = fingerprint.ofValue(['hex/derived-id', 'otlettar', 'o-m1abc01']), first = bytes.fromHex(fp.slice(8, 8 + 24));
  say('7 derive = ofValue of a list', id.derive('otlettar', 'o-m1abc01'), id.make({ randomBytes: () => first }), fp.slice(0, 40) + '…');
}

// 8. the ID inside a value: how many bytes
{
  const v = plain.read('{"$id":"000G-40R4-0M30-E209-1853"}'), b = value.encode(v);
  say('8 an ID in the byte form', b.length + ' bytes for 12 bytes of content: ' + bytes.toHex(b));
  const f = value.encode(plain.read('{"$fingerprint":"sha-256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"}'));
  say('8 a fingerprint in the byte form', f.length + ' bytes for 32 bytes of content');
  say('8 lenient in the text form', plain.write(plain.read('{"$id":"oooG 4or4 om3o e2o9 l853"}')));
  say('8 nil ID as a typed value', attempt(() => plain.read('{"$id":"0000-0000-0000-0000-0000"}')));
}

// 9. IDs sorted by the default order are not in ID order (cs, dz, gy, sz, ty, zs are letters)
{
  const { text } = await import('../../../../Hex/ground/matter/core/index.mjs');
  const mk = body => textOf([...body].map(c => A.indexOf(c)));
  const list = [mk('CZ00000000000000000'), mk('CS00000000000000000'), mk('D000000000000000000'), mk('C900000000000000000')];
  say('9 hu-1', text.sort(list).join('  '));
  say('9 codepoint-1', text.sort(list, 'codepoint-1').join('  '));
}
