// nuxt.js — reads the `window.__NUXT__=(function(a,b,…){…; return {…}}(null,false,…))` state that a
// Nuxt 2 server-rendered page carries, WITHOUT running it. A small parser for the subset of JavaScript
// that Nuxt's serializer (devalue) writes: literals, object and array literals, identifiers bound to the
// function's parameters, member assignments (`x[0]={…}; y.key=…;`) before the `return`, `void 0`, and
// `Array(n)`. Anything else throws, and the caller falls back to the rendered HTML.
//
// Never eval / vm: the page is remote content.
'use strict';

const IDENT = /[A-Za-z_$][\w$]*/y;
const NUM = /-?(?:0[xX][0-9a-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/y;

class Reader {
  constructor(src, i, scope) { this.s = src; this.i = i; this.scope = scope || new Map(); }
  fail(msg) { throw new Error(`nuxt: ${msg} at ${this.i}: ${JSON.stringify(this.s.slice(this.i, this.i + 40))}`); }
  ws() { const s = this.s; while (this.i < s.length && /\s/.test(s[this.i])) this.i++; }
  peek() { this.ws(); return this.s[this.i]; }
  eat(ch) { if (this.peek() !== ch) this.fail(`expected ${ch}`); this.i++; }
  ident() { this.ws(); IDENT.lastIndex = this.i; const m = IDENT.exec(this.s); if (!m) return null; this.i = IDENT.lastIndex; return m[0]; }

  string() {
    const s = this.s, q = s[this.i++];
    let out = '';
    for (;;) {
      const c = s[this.i++];
      if (c === undefined) this.fail('unterminated string');
      if (c === q) return out;
      if (c !== '\\') { out += c; continue; }
      const e = s[this.i++];
      if (e === 'n') out += '\n'; else if (e === 'r') out += '\r'; else if (e === 't') out += '\t';
      else if (e === 'b') out += '\b'; else if (e === 'f') out += '\f'; else if (e === 'v') out += '\v';
      else if (e === '0' && !/\d/.test(s[this.i])) out += '\0';
      else if (e === 'x') { out += String.fromCharCode(parseInt(s.substr(this.i, 2), 16)); this.i += 2; }
      else if (e === 'u') {
        if (s[this.i] === '{') { const j = s.indexOf('}', this.i); out += String.fromCodePoint(parseInt(s.slice(this.i + 1, j), 16)); this.i = j + 1; }
        else { out += String.fromCharCode(parseInt(s.substr(this.i, 4), 16)); this.i += 4; }
      }
      else if (e === '\r' || e === '\n') { if (e === '\r' && s[this.i] === '\n') this.i++; }
      else out += e;
    }
  }

  value() {
    const c = this.peek();
    if (c === '"' || c === "'") return this.string();
    if (c === '{') return this.object();
    if (c === '[') return this.array();
    if (c === '-' || c === '.' || (c >= '0' && c <= '9')) {
      NUM.lastIndex = this.i; const m = NUM.exec(this.s); if (!m) this.fail('bad number');
      this.i = NUM.lastIndex; return Number(m[0]);
    }
    const id = this.ident();
    if (id === null) this.fail('unexpected character');
    if (id === 'true') return true;
    if (id === 'false') return false;
    if (id === 'null') return null;
    if (id === 'undefined') return undefined;
    if (id === 'void') { this.value(); return undefined; }
    if (id === 'Array' && this.peek() === '(') { this.i++; const n = this.peek() === ')' ? 0 : this.value(); this.eat(')'); return new Array(typeof n === 'number' ? n : 0); }
    if (id === 'Object' && this.peek() === '(') { this.i++; this.eat(')'); return {}; }
    let v = this.scope.get(id);
    for (;;) {                                   // member reads: a.b / a[0]
      const p = this.peek();
      if (p === '.') { this.i++; const k = this.ident(); v = v == null ? undefined : v[k]; }
      else if (p === '[') { this.i++; const k = this.value(); this.eat(']'); v = v == null ? undefined : v[k]; }
      else break;
    }
    return v;
  }

  key() {
    const c = this.peek();
    if (c === '"' || c === "'") return this.string();
    if (c >= '0' && c <= '9') { NUM.lastIndex = this.i; const m = NUM.exec(this.s); this.i = NUM.lastIndex; return String(Number(m[0])); }
    const id = this.ident(); if (id === null) this.fail('bad key'); return id;
  }

  object() {
    this.eat('{');
    const o = {};
    for (;;) {
      if (this.peek() === '}') { this.i++; return o; }
      const k = this.key();
      this.eat(':');
      o[k] = this.value();
      const p = this.peek();
      if (p === ',') { this.i++; continue; }
      if (p === '}') { this.i++; return o; }
      this.fail('expected , or }');
    }
  }

  array() {
    this.eat('[');
    const a = [];
    for (;;) {
      const p = this.peek();
      if (p === ']') { this.i++; return a; }
      if (p === ',') { this.i++; a.push(undefined); continue; }
      a.push(this.value());
      const q = this.peek();
      if (q === ',') { this.i++; continue; }
      if (q === ']') { this.i++; return a; }
      this.fail('expected , or ]');
    }
  }
}

// Index just past the `}` that closes the block opening at `i` (s[i] === '{'); skips string literals.
function blockEnd(s, i) {
  let depth = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'") { const q = c; for (i++; i < s.length && s[i] !== q; i++) if (s[i] === '\\') i++; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i + 1;
  }
  return -1;
}

// The page's Nuxt state as a plain object, or null when the page has none. Throws on a shape it cannot read.
function readNuxt(html) {
  const START = 'window.__NUXT__=(function(';
  const s0 = html.indexOf(START);
  if (s0 < 0) return null;
  const pEnd = html.indexOf(')', s0 + START.length);
  const params = html.slice(s0 + START.length, pEnd).split(',').map(x => x.trim()).filter(Boolean);
  const bodyStart = html.indexOf('{', pEnd);
  const bodyEnd = blockEnd(html, bodyStart);
  if (bodyEnd < 0) throw new Error('nuxt: function body not closed');

  const ar = new Reader(html, bodyEnd);
  ar.eat('(');
  const args = [];
  while (ar.peek() !== ')') { args.push(ar.value()); if (ar.peek() === ',') ar.i++; }
  const scope = new Map(params.map((p, k) => [p, args[k]]));

  const r = new Reader(html, bodyStart + 1, scope);
  for (;;) {                                     // statements: target = value ; … return value
    const id = r.ident();
    if (id === null) r.fail('expected a statement');
    if (id === 'return') return r.value();
    let obj = null, key = id, holder = scope;
    for (;;) {
      const p = r.peek();
      if (p !== '.' && p !== '[') break;
      const base = holder === scope ? scope.get(key) : holder[key];
      r.i++;
      const k = p === '.' ? r.ident() : r.value();
      if (p === '[') r.eat(']');
      holder = base; key = k; obj = base;
    }
    r.eat('=');
    const v = r.value();
    if (obj === null) scope.set(key, v); else if (obj != null) obj[key] = v;
    const p = r.peek();
    if (p === ';' || p === ',') r.i++;
  }
}

module.exports = { readNuxt, Reader, blockEnd };
