// The canonical byte form of a value: deterministic CBOR (RFC 8949 §4.2.1) without floats. SPEC §7.
import { fail, MatterError } from './error.mjs';
import { compare, need } from './bytes.mjs';
import { decode as fromUtf8, encode as utf8 } from './text.mjs';
import { Num, of as num } from './number.mjs';
import { Typed } from './typed.mjs';
import { isCanonical, typed } from './kinds.mjs';
import * as id from './id.mjs';
import * as fingerprint from './fingerprint.mjs';

export const DEPTH = 64;
const MAX = (1n << 64n) - 1n;
export const isMap = v => { if (typeof v !== 'object' || v === null) return false; const p = Object.getPrototypeOf(v); return p === null || p === Object.prototype; };

// ---- writing
class Out {
  constructor() { this.b = new Uint8Array(256); this.n = 0; }
  room(k) { if (this.n + k > this.b.length) { const b = new Uint8Array(Math.max(this.b.length * 2, this.n + k)); b.set(this.b); this.b = b; } }
  byte(x) { this.room(1); this.b[this.n++] = x; }
  bytes(x) { this.room(x.length); this.b.set(x, this.n); this.n += x.length; }
  head(major, n) {                                                                         // n: a number, or a BigInt from 2^53 up
    const m = major << 5;
    if (n < 24) this.byte(m | Number(n));
    else { const k = n < 0x100 ? 1 : n < 0x10000 ? 2 : n < 0x100000000 ? 4 : 8; this.byte(m | 24 + Math.log2(k)); let x = BigInt(n); this.room(k); for (let i = k - 1; i >= 0; i--) { this.b[this.n + i] = Number(x & 255n); x >>= 8n; } this.n += k; }
  }
  text(s) { const b = utf8(s); this.head(3, b.length); this.bytes(b); }
}
function integer(out, c) {
  const minus = c < 0n, n = minus ? -1n - c : c;
  if (n <= MAX) return out.head(minus ? 1 : 0, n);
  let h = n.toString(16); if (h.length % 2) h = '0' + h;
  out.head(6, minus ? 3 : 2); out.head(2, h.length / 2);
  for (let i = 0; i < h.length; i += 2) out.byte(parseInt(h.slice(i, i + 2), 16));
}
function number(out, x) {
  const { c, e } = num(x);
  if (e === 0) return integer(out, c);
  if (e > 0 && e < 20) { const w = c * 10n ** BigInt(e); if (w <= MAX && w >= -1n - MAX) return integer(out, w); }
  out.head(6, 4); out.head(4, 2); integer(out, BigInt(e)); integer(out, c);
}
function put(out, v, depth) {
  if (v === null) return out.byte(0xf6);
  if (v === false) return out.byte(0xf4);
  if (v === true) return out.byte(0xf5);
  if (typeof v === 'string') return out.text(v);
  if (typeof v === 'number' && Number.isSafeInteger(v)) return out.head(v < 0 ? 1 : 0, v < 0 ? -1 - v : v);
  if (typeof v === 'number' || typeof v === 'bigint' || v instanceof Num) return number(out, v);
  if (v instanceof Uint8Array) { out.head(2, v.length); return out.bytes(v); }
  if (v instanceof Typed) {
    if (v.kind === 'instant') { out.head(6, 0); return out.text(v.text); }
    if (v.kind === 'date') { out.head(6, 1004); return out.text(v.text); }
    const parts = v.kind === 'id' ? [id.pack(v.text)] : v.kind === 'fingerprint' ? fingerprint.pack(v.text) : [v.text];
    out.head(6, 27); out.head(4, 1 + parts.length); out.text('hex/' + v.kind);
    for (const x of parts) if (typeof x === 'string') out.text(x); else { out.head(2, x.length); out.bytes(x); }
    return undefined;
  }
  if (depth >= DEPTH) fail('value.depth', `nested more than ${DEPTH} deep`);
  if (Array.isArray(v)) { out.head(4, v.length); for (let i = 0; i < v.length; i++) put(out, v[i], depth + 1); return undefined; }
  if (!isMap(v)) fail('value.kind', `cannot be part of a value: ${typeof v === 'object' ? Object.prototype.toString.call(v) : typeof v}`);
  const keys = sortedKeys(v);
  out.head(5, keys.length);
  for (const [b, k] of keys) { out.head(3, b.length); out.bytes(b); put(out, v[k], depth + 1); }
  return undefined;
}
// The order of the encoded keys: shorter keys (in UTF-8 bytes) first, then byte by byte.
export const sortedKeys = map => Object.keys(map).map(k => [utf8(k), k]).sort((a, b) => a[0].length - b[0].length || compare(a[0], b[0]));
export function encode(v) { const out = new Out(); put(out, v, 0); return out.b.slice(0, out.n); }

// ---- reading: refuses anything encode would not have written
export function decode(bytes) {
  need(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), end = bytes.length;
  let p = 0;
  const canon = at => fail('value.not-canonical', `not in canonical form at byte ${at}`, at), cut = () => fail('value.cut-short', `cut short at byte ${end}`, end);
  const take = n => { if (n > end - p) cut(); p += Number(n); return bytes.subarray(p - Number(n), p); };
  const head = () => {
    const at = p, b = take(1)[0], major = b >> 5, info = b & 31;
    if (major === 7) return info === 20 || info === 21 || info === 22 ? { major, n: info, at } : info > 27 && info < 31 ? fail('value.unsupported', `reserved byte at ${at}`, at) : fail('value.unsupported', `unsupported simple value or float at byte ${at}`, at);
    if (info < 24) return { major, n: info, at };
    if (info === 31) return major >= 2 && major <= 5 ? canon(at) : fail('value.unsupported', `reserved byte at ${at}`, at);
    if (info > 27) fail('value.unsupported', `reserved length at byte ${at}`, at);
    const k = 1 << info - 24; take(k);
    const n = k === 1 ? bytes[p - 1] : k === 2 ? view.getUint16(p - 2) : k === 4 ? view.getUint32(p - 4) : view.getBigUint64(p - 8);
    if (n < (k === 1 ? 24 : k === 2 ? 0x100 : k === 4 ? 0x10000 : 0x100000000)) canon(at);
    return { major, n, at };
  };
  const text = n => { const at = p; try { return fromUtf8(take(n)); } catch (e) { if (e.code === 'text.utf8') fail('text.utf8', `not UTF-8 at byte ${at + e.at}`, at + e.at); throw e; } };
  const textItem = () => { const h = head(); return h.major === 3 ? text(h.n) : fail('value.unsupported', `expected text at byte ${h.at}`, h.at); };
  const big = (h, minus) => {                                                              // the content of tag 2 or 3
    const b = head(); if (b.major !== 2) fail('value.unsupported', `expected bytes at ${b.at}`, b.at);
    const raw = take(b.n); if (raw.length < 9 || raw[0] === 0) canon(h.at);
    if (raw.length > 15) fail('number.too-long', `number too long at byte ${h.at}`, h.at);
    let n = 0n; for (const x of raw) n = n << 8n | BigInt(x);
    return minus ? -1n - n : n;
  };
  const whole = () => {                                                                    // an integer or a bignum, as a BigInt
    const h = head();
    if (h.major === 0) return BigInt(h.n);
    if (h.major === 1) return -1n - BigInt(h.n);
    if (h.major === 6 && (h.n === 2 || h.n === 3)) return big(h, h.n === 3);
    return fail('value.unsupported', `expected a whole number at byte ${h.at}`, h.at);
  };
  const same = (h, v) => { if (compare(encode(v), bytes.subarray(h.at, p))) canon(h.at); return v; };   // small items: write it again and compare
  const known = (h, kind, t) => {
    let ok; try { ok = isCanonical(kind, t); } catch (e) { if (e instanceof MatterError) e.at = h.at; throw e; }
    return ok ? typed(kind, t) : canon(h.at);
  };
  const packed = (h, kind, parts) => {                                                     // an ID or a fingerprint, after its kind
    let b = head(), name = null;
    if (b.major === 3) {
      name = text(b.n);
      if (parts === 1) fail('value.not-canonical', `the ${kind} at byte ${h.at} is written as text, the form given up on 2026-12-23`, h.at);
      b = head();
    } else if (parts === 2) fail('value.unsupported', `expected the name of a method at byte ${b.at}`, b.at);
    if (b.major !== 2) fail('value.unsupported', `expected bytes at ${b.at}`, b.at);
    const raw = take(b.n);
    try { return typed(kind, kind === 'id' ? id.unpack(raw) : fingerprint.unpack(name, raw)); } catch (e) { if (e instanceof MatterError) e.at = h.at; throw e; }
  };
  const item = depth => {
    const h = head(), { major, n } = h;
    if (major === 7) return n === 20 ? false : n === 21 ? true : null;
    if (major === 0) return n <= Number.MAX_SAFE_INTEGER ? Number(n) : num(BigInt(n));
    if (major === 1) return n < Number.MAX_SAFE_INTEGER ? -1 - Number(n) : num(-1n - BigInt(n));
    if (major === 2) return take(n).slice();
    if (major === 3) return text(n);
    if (major === 6) {
      if (n === 2 || n === 3) return same(h, num(big(h, n === 3)));
      if (n === 0) return known(h, 'instant', textItem());
      if (n === 1004) return known(h, 'date', textItem());
      const a = n === 4 || n === 27 ? head() : fail('value.unsupported', `unknown tag ${n} at byte ${h.at}`, h.at);
      if (a.major !== 4 || (a.n !== 2 && (n !== 27 || a.n !== 3))) fail('value.unsupported', `expected a pair at byte ${a.at}`, a.at);
      if (n === 27) {
        const name = textItem(); if (!name.startsWith('hex/')) fail('value.unsupported', `foreign object at byte ${h.at}`, h.at);
        const kind = name.slice(4);
        if (a.n === 3 && kind !== 'fingerprint') fail('value.unsupported', `expected a pair at byte ${a.at}`, a.at);
        if (kind === 'id' || kind === 'fingerprint') return packed(h, kind, a.n - 1);
        const t = textItem();
        return kind === 'instant' || kind === 'date' ? canon(h.at) : known(h, kind, t);
      }
      const e = whole(), c = whole();
      if (e > 400n || e < -400n) fail('number.range', `number out of range at byte ${h.at}`, h.at);
      return same(h, num(`${c}e${e}`));
    }
    if (depth >= DEPTH) fail('value.depth', `nested more than ${DEPTH} deep at byte ${h.at}`, h.at);
    if (n > (end - p) / (major === 5 ? 2 : 1)) cut();                                      // each item takes at least one byte: a false count costs nothing
    if (major === 4) { const a = []; for (let i = 0; i < n; i++) a.push(item(depth + 1)); return a; }
    const map = Object.create(null); let before = null;                                    // no prototype, so "__proto__" is an ordinary key
    for (let i = 0; i < n; i++) {
      const at = p, k = textItem(), raw = bytes.subarray(at, p);
      if (before && compare(before, raw) >= 0) canon(at);                                  // wrong order, or the same key twice
      before = raw; map[k] = item(depth + 1);
    }
    return map;
  };
  const v = item(0);
  if (p < end) fail('value.trailing', `${end - p} bytes after the value`, p);
  return v;
}
export const equal = (a, b) => compare(encode(a), encode(b)) === 0;
