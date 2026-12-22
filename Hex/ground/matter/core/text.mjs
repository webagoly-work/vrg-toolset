import { fail } from './error.mjs';
import { compare as compareBytes, need } from './bytes.mjs';

const isText = t => (typeof t === 'string' ? t : fail('argument', 'expected text'));

// ---- UTF-8 (RFC 3629), strict in both directions
export function encode(text) {
  isText(text);
  const n = text.length;
  let size = 0;
  for (let i = 0; i < n; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) size++;
    else if (c < 0x800) size += 2;
    else if (c < 0xd800 || c > 0xdfff) size += 3;
    else {
      const d = c < 0xdc00 && i + 1 < n ? text.charCodeAt(i + 1) : 0;
      if (d < 0xdc00 || d > 0xdfff) fail('text.surrogate', `half a character at position ${i}`, i);
      size += 4; i++;
    }
  }
  const out = new Uint8Array(size);
  for (let i = 0, p = 0; i < n; i++) {
    let c = text.charCodeAt(i);
    if (c < 0x80) out[p++] = c;
    else if (c < 0x800) { out[p++] = 0xc0 | c >> 6; out[p++] = 0x80 | c & 63; }
    else if (c < 0xd800 || c > 0xdfff) { out[p++] = 0xe0 | c >> 12; out[p++] = 0x80 | c >> 6 & 63; out[p++] = 0x80 | c & 63; }
    else {
      c = 0x10000 + ((c - 0xd800) << 10) + (text.charCodeAt(++i) - 0xdc00);
      out[p++] = 0xf0 | c >> 18; out[p++] = 0x80 | c >> 12 & 63; out[p++] = 0x80 | c >> 6 & 63; out[p++] = 0x80 | c & 63;
    }
  }
  return out;
}

export function decode(bytes) {
  need(bytes);
  const n = bytes.length, parts = [];
  let units = [], i = 0;
  const bad = at => fail('text.utf8', `not UTF-8 at byte ${at}`, at);
  while (i < n) {
    const a = bytes[i], at = i;
    if (a < 0x80) { units.push(a); i++; }
    else {
      // The allowed range of the second byte rules out overlong forms, surrogates and anything above U+10FFFF.
      let more, lo = 0x80, hi = 0xbf, c;
      if (a >= 0xc2 && a <= 0xdf) { more = 1; c = a & 31; }
      else if (a >= 0xe0 && a <= 0xef) { more = 2; c = a & 15; if (a === 0xe0) lo = 0xa0; if (a === 0xed) hi = 0x9f; }
      else if (a >= 0xf0 && a <= 0xf4) { more = 3; c = a & 7; if (a === 0xf0) lo = 0x90; if (a === 0xf4) hi = 0x8f; }
      else bad(at);
      for (let k = 1; k <= more; k++) {
        const b = i + k < n ? bytes[i + k] : 0;
        if (b < lo || b > hi) bad(at);
        lo = 0x80; hi = 0xbf; c = c << 6 | b & 63;
      }
      i += more + 1;
      if (c < 0x10000) units.push(c); else { c -= 0x10000; units.push(0xd800 | c >> 10, 0xdc00 | c & 1023); }
    }
    if (units.length > 4096) { parts.push(String.fromCharCode.apply(null, units)); units = []; }
  }
  parts.push(String.fromCharCode.apply(null, units));
  return parts.join('');
}

// ---- comparing: never changes what is stored
export const normalise = text => { encode(text); return text.normalize('NFC'); };
export const same = (a, b) => normalise(a) === normalise(b);

// ---- the Hungarian order "hu-1" (SPEC §3.3)
const SIGNS = ' _-,;:!?.\'"()[]{}@*/\\&#%`^+<=>|~$';                                       // weights 0x02 to 0x22
const LETTERS = 'a b c cs d dz dzs e f g gy h i j k l ly m n ny o ö p q r s sz t ty u ü v w x y z zs'.split(' ');   // 0x40 to 0x64
const MARKS = [0x301, 0x300, 0x306, 0x302, 0x30c, 0x30a, 0x308, 0x30b, 0x303];            // weights 0x10 to 0x18
const PRIMARY = new Map(LETTERS.map((l, i) => [l, 0x40 + i]));
const DIAERESIS = 0x308, DOUBLE_ACUTE = 0x30b;
const isMark = c => c >= 0x300 && c <= 0x36f;

export function sortKey(text) {
  const original = encode(text), signs = [];
  for (const ch of text.normalize('NFD')) {
    const c = ch.codePointAt(0);
    if (isMark(c) && signs.length) signs[signs.length - 1].marks.push(c);
    else { const low = c >= 65 && c <= 90 ? ch.toLowerCase() : ch; signs.push({ ch, c, low, upper: low !== ch, marks: [] }); }
  }
  const one = [], two = [], three = [];
  const bare = k => (k < signs.length && signs[k].marks.length === 0 ? signs[k].low : '');
  const multi = k => {                                                                     // the letter of 2 or 3 signs that starts at k
    const a = bare(k), b = bare(k + 1);
    if (!a || !b) return '';
    if (a + b === 'dz' && bare(k + 2) === 's') return 'dzs';
    return PRIMARY.has(a + b) ? a + b : '';
  };
  const letterCase = (k, n) => { let u = 0; for (let j = k; j < k + n; j++) u += signs[j].upper ? 1 : 0; return u === 0 ? 2 : u === n ? 4 : 3; };
  for (let i = 0; i < signs.length;) {
    const s = signs[i], twin = bare(i) && bare(i) === bare(i + 1) ? multi(i + 1) : '', m = twin || multi(i);
    if (m) {
      if (twin) { one.push(PRIMARY.get(m)); two.push(2); three.push(s.upper ? 6 : 5); i++; }   // ssz is sz + sz
      one.push(PRIMARY.get(m)); two.push(2); three.push(letterCase(i, m.length)); i += m.length;
      continue;
    }
    let marks = s.marks, base = 2, letter = s.low;
    if (letter === 'o' || letter === 'u') {
      const k = marks.findIndex(c => c === DIAERESIS || c === DOUBLE_ACUTE);
      if (k >= 0) { letter = letter === 'o' ? 'ö' : 'ü'; if (marks[k] === DOUBLE_ACUTE) base = 3; marks = marks.filter((_, j) => j !== k); }
    }
    if (PRIMARY.has(letter) && (s.c < 128)) one.push(PRIMARY.get(letter));
    else if (s.c >= 48 && s.c <= 57) one.push(s.c);
    else if (SIGNS.includes(s.ch)) one.push(2 + SIGNS.indexOf(s.ch));
    else if (s.c < 0x80) one.push(1);                                                      // control characters
    else one.push(...encode(s.ch));                                                        // everything else, by code point
    two.push(base, ...marks.map(c => (MARKS.includes(c) ? 0x10 + MARKS.indexOf(c) : 0x20 + (c - 0x300))));
    three.push(s.upper ? 3 : 2);
    i++;
  }
  const out = new Uint8Array(one.length + two.length + three.length + 3 + original.length);
  let p = 0;
  for (const level of [one, two, three]) { out.set(level, p); p += level.length + 1; }     // the byte after each level stays 0
  out.set(original, p);
  return out;
}
export const compare = (a, b) => compareBytes(sortKey(a), sortKey(b));
export const sort = list => list.map(t => [sortKey(t), t]).sort((a, b) => compareBytes(a[0], b[0])).map(x => x[1]);
