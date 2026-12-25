// The text form of a value: JSON (RFC 8259) read without losing anything. SPEC §8.
import { fail, show } from './error.mjs';
import { fromHex, toHex } from './bytes.mjs';
import { encode as utf8 } from './text.mjs';
import { Num, of as num, write as numText } from './number.mjs';
import { Typed } from './typed.mjs';
import { typed } from './kinds.mjs';
import { DEPTH, isMap, sortedKeys } from './value.mjs';

const ESCAPE = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };

// foreign: a file HEX did not write. Every key is an ordinary key, also one that begins with $.
export const readForeign = source => read(source, { foreign: true });
export function read(source, { foreign = false } = {}) {
  if (typeof source !== 'string') fail('argument', 'expected text');
  let i = source.charCodeAt(0) === 0xfeff ? 1 : 0;                                         // a byte order mark at the start is allowed and dropped
  const bad = (what, at = i) => fail('plain.text', at >= source.length ? `the text ends too early: ${what}` : `${what} at position ${at}`, at);
  const space = () => { while (i < source.length && ' \t\n\r'.includes(source[i])) i++; };
  const string = () => {
    const start = i++; let s = '', from = i;
    for (;;) {
      if (i >= source.length) bad('a text has no closing quote', source.length);
      const c = source[i];
      if (c === '"') { s += source.slice(from, i++); break; }
      if (c < ' ') bad('a control character inside a text');
      if (c !== '\\') { i++; continue; }
      s += source.slice(from, i); const e = source[i + 1];
      if (e === 'u') { const h = source.slice(i + 2, i + 6); if (!/^[0-9a-fA-F]{4}$/.test(h)) bad('a broken \\u escape'); s += String.fromCharCode(parseInt(h, 16)); i += 6; }
      else if (Object.prototype.hasOwnProperty.call(ESCAPE, e)) { s += ESCAPE[e]; i += 2; }
      else bad('an unknown escape');
      from = i;
    }
    try { utf8(s); } catch (e) { fail(e.code, `half a character in the text at position ${start}`, start); }
    return s;
  };
  const number = () => {
    const start = i; while (i < source.length && /[-+0-9.eE]/.test(source[i])) i++;
    let x; try { x = num(source.slice(start, i)); } catch (e) { fail(e.code, `${e.message} at position ${start}`, start); }
    return simple(x);
  };
  const item = depth => {
    space(); const at = i, c = source[i];
    if (c === '"') return string();
    if (c === '-' || (c >= '0' && c <= '9')) return number();
    for (const [w, v] of [['null', null], ['true', true], ['false', false]]) if (source.startsWith(w, i)) { i += w.length; return v; }
    if (c !== '[' && c !== '{') bad(c === undefined ? 'a value is missing' : 'expected a value');
    if (depth >= DEPTH && (foreign || !typedAhead(source, i))) fail('value.depth', `nested more than ${DEPTH} deep at position ${at}`, at);
    i++; space();
    if (c === '[') {
      const a = [];
      if (source[i] === ']') { i++; return a; }
      for (;;) { a.push(item(depth + 1)); space(); if (source[i] === ',') { i++; continue; } if (source[i] === ']') { i++; return a; } bad('expected , or ]'); }
    }
    const map = Object.create(null), marked = [];
    if (source[i] === '}') { i++; return map; }
    let count = 0;
    for (;;) {
      space(); if (source[i] !== '"') bad('expected a key in quotes');
      const where = i, raw = string(), key = !foreign && raw.startsWith('$$') ? raw.slice(1) : raw;
      if (!foreign && raw[0] === '$' && raw[1] !== '$') marked.push(where);
      space(); if (source[i] !== ':') bad('expected :'); i++;
      if (key in map) fail('plain.duplicate', `the key ${show(key)} occurs twice, at position ${where}`, where);
      map[key] = item(depth + 1); count++; space();
      if (source[i] === ',') { i++; continue; }
      if (source[i] === '}') { i++; break; }
      bad('expected , or }');
    }
    if (!marked.length) return map;
    const key = Object.keys(map)[0], v = map[key];
    if (count > 1 || typeof v !== 'string') fail('plain.dollar', `a key beginning with $ at position ${marked[0]}`, marked[0]);
    try { return key === '$bytes' ? fromHex(v) : typed(key.slice(1), v); } catch (e) { fail(e.code, `${e.message} at position ${at}`, at); }
  };
  const v = item(0); space();
  if (i < source.length) bad('something follows the value');
  return v;
}
const typedAhead = (s, i) => { const r = /\{[ \t\n\r]*"(?:\$|\\u0024)(?!\$|\\u0024)/y; r.lastIndex = i; return r.test(s); };
const simple = x => { if (x.e < 0 || x.e > 15) return x; const w = x.c * 10n ** BigInt(x.e); return w <= 9007199254740991n && w >= -9007199254740991n ? Number(w) : x; };

const quote = s => { utf8(s); return JSON.stringify(s); };
// indent 0: one line. indent 1 to 8: one item per line. Keys always in canonical order, so equal values give equal text.
export function write(v, { indent = 0 } = {}) {
  const step = ' '.repeat(indent), colon = indent ? ': ' : ':';
  const put = (x, pad, depth) => {
    if (x === null || x === true || x === false) return String(x);
    if (typeof x === 'string') return quote(x);
    if (typeof x === 'number' || typeof x === 'bigint' || x instanceof Num) return numText(x);
    if (x instanceof Uint8Array) return `{"$bytes"${colon}"${toHex(x)}"}`;
    if (x instanceof Typed) return `{"$${x.kind}"${colon}${quote(x.text)}}`;
    if (depth >= DEPTH) fail('value.depth', `nested more than ${DEPTH} deep`);
    const list = Array.isArray(x);
    if (!list && !isMap(x)) fail('value.kind', `cannot be part of a value: ${typeof x}`);
    const inner = pad + step;
    const rows = list ? Array.from(x, y => put(y, inner, depth + 1)) : sortedKeys(x).map(([, k]) => quote(k[0] === '$' ? '$' + k : k) + colon + put(x[k], inner, depth + 1));
    const [open, close] = list ? '[]' : '{}';
    return !rows.length ? open + close : indent ? `${open}\n${inner}${rows.join(`,\n${inner}`)}\n${pad}${close}` : open + rows.join(',') + close;
  };
  return put(v, '', 0);
}
