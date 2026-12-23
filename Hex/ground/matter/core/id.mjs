import { fail, show } from './error.mjs';
import { isBytes } from './bytes.mjs';
import { sha256 } from './sha256.mjs';
import { nfc } from './unicode.mjs';
import * as value from './value.mjs';

// 19 characters of 5 random bits (95 bits) and a check character, in five groups of four.
export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';                                // Crockford's base 32: no I, L, O, U
const LENGTH = 20, FORM = /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){4}$/;

// Horner's rule in GF(32) with x^5 + x^2 + 1. Every position gets a different weight, so any one wrong character and any
// two swapped characters change the result.
const twice = c => (c << 1 ^ (c & 16 ? 0x25 : 0)) & 31;
const checkOf = digits => twice(digits.reduce((c, d) => twice(c) ^ d, 0));

function fromBits(b) {                                                                     // the first 95 bits, highest bit first
  const d = [];
  for (let i = 0; i < 19; i++) { const at = i * 5, k = at >> 3; d.push((b[k] << 8 | b[k + 1]) >> 11 - (at & 7) & 31); }
  if (d.every(x => x === 0)) return null;
  return [...d, checkOf(d)].map(x => ALPHABET[x]).join('').replace(/(.{4})(?=.)/g, '$1-');
}

export function make(host) {
  const b = host.randomBytes(12);
  if (!isBytes(b) || b.length !== 12 || b.every(x => x === b[0])) fail('host.random', 'the random bytes are missing or all the same');
  return fromBits(b) || fail('host.random', 'the random bytes are empty');
}

// The same old name from the same source always gets the same new ID, on every device, also when one of them writes é as two characters
// (a file name from a Mac). For moving old records over.
export const derive = (source, name) => {
  if (typeof source !== 'string' || typeof name !== 'string' || !source || !name) fail('argument', 'expected a source and a name, both text');
  return fromBits(sha256(value.encode(['hex/derived-id', nfc(source), nfc(name)]))) || fail('id.nil', 'the name leads to an ID of zeros');   // 1 in 2^95
};

// Reads what a person typed: any case, white space and hyphens anywhere, I and L for 1, O for 0. Only a to z become capitals, so that
// letters such as ı and ſ, which some languages turn into I and S, are refused everywhere.
export function read(text) {
  if (typeof text !== 'string') fail('argument', 'expected ID text');
  const raw = text.replace(/[ \t\r\n\u00a0\u202f\u2010\u2011-]/g, '').replace(/[a-z]/g, c => c.toUpperCase()).replace(/[IL]/g, '1').replace(/O/g, '0');
  const wrong = [...raw].find(c => !ALPHABET.includes(c));
  if (wrong) fail('id.character', `${show(wrong)} cannot be in an ID`);
  if (raw.length !== LENGTH) fail('id.length', `${raw.length} characters instead of ${LENGTH}`);
  const d = [...raw].map(c => ALPHABET.indexOf(c));
  if (d.every(x => x === 0)) fail('id.nil', 'an ID of zeros');
  if (checkOf(d.slice(0, 19)) !== d[19]) fail('id.check', `mistyped: ${show(text)}`);
  return raw.replace(/(.{4})(?=.)/g, '$1-');
}
// The 12 bytes that stand for an ID inside the byte form of a value (SPEC §7): the 95 bits and a 0. The check character is not stored.
export function pack(text) {
  const b = new Uint8Array(12), t = read(text).replace(/-/g, '');
  for (let i = 0; i < 95; i++) if (ALPHABET.indexOf(t[Math.floor(i / 5)]) >> 4 - i % 5 & 1) b[i >> 3] |= 128 >> (i & 7);
  return b;
}
export function unpack(b) {
  if (b.length !== 12) fail('id.length', `${b.length} bytes instead of 12`);
  if (b[11] & 1) fail('value.not-canonical', 'the last bit of an ID is not 0');
  return fromBits(b) || fail('id.nil', 'an ID of zeros');
}
export const isCanonical = text => FORM.test(text) && read(text) === text;
