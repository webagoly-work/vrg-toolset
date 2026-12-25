import { fail } from './error.mjs';
import { compare as compareBytes, need } from './bytes.mjs';
import * as orders from './orders.mjs';
import { nfc } from './unicode.mjs';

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
export const normalise = text => { encode(text); return nfc(text); };
export const same = (a, b) => normalise(a) === normalise(b);

// ---- orders (SPEC §3.3 and §3.4). Without a name it is hu-1. Keys of two orders cannot be compared: store the name beside them.
// The key: each level of the order followed by 0, then the text itself, so that only identical texts are equal.
export function sortKey(text, order) {
  const { levels } = orders.find(order), original = encode(text), all = levels(text, encode);
  const out = new Uint8Array(all.reduce((n, l) => n + l.length + 1, original.length));
  let p = 0;
  for (const level of all) { out.set(level, p); p += level.length + 1; }                   // the byte after each level stays 0
  out.set(original, p);
  return out;
}
export const compare = (a, b, order) => compareBytes(sortKey(a, order), sortKey(b, order));
export const sort = (list, order) => { orders.find(order); return list.map(t => [sortKey(t, order), t]).sort((a, b) => compareBytes(a[0], b[0])).map(x => x[1]); };
export { list as orders } from './orders.mjs';
