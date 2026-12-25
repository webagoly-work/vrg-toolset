import { fail } from './error.mjs';

export const isBytes = b => b instanceof Uint8Array;
export const need = b => (isBytes(b) ? b : fail('argument', 'expected bytes (a Uint8Array)'));

const HEX = Array.from({ length: 256 }, (_, i) => (i < 16 ? '0' : '') + i.toString(16));
export function toHex(b) { need(b); let s = ''; for (let i = 0; i < b.length; i++) s += HEX[b[i]]; return s; }

const nibble = c => (c >= 48 && c <= 57 ? c - 48 : c >= 97 && c <= 102 ? c - 87 : c >= 65 && c <= 70 ? c - 55 : -1);
export function fromHex(s) {
  if (typeof s !== 'string') fail('argument', 'expected hex text');
  if (s.length % 2) fail('bytes.hex', 'odd number of hex characters', s.length);
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < s.length; i++) {
    const n = nibble(s.charCodeAt(i));
    if (n < 0) fail('bytes.hex', `not a hex character at position ${i}`, i);
    out[i >> 1] = out[i >> 1] << 4 | n;
  }
  return out;
}

// -1, 0 or 1: by the first byte that differs; if none does, the shorter one is first.
export function compare(a, b) {
  need(a); need(b);
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  return a.length === b.length ? 0 : a.length < b.length ? -1 : 1;
}
export const equal = (a, b) => compare(a, b) === 0;
export function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + need(p).length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
