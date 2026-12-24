// A small ARMv4 interpreter with a fake Windows CE (coredll) around it: runs the real device binary on the PC, no window.
// It covers what TinyCC generates and what HexCE calls, nothing more. It is a test tool, not proof for the real device.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const MAGIC = 0xE00000, STUB = 0xE10000, SIZE = 0x1000000;

class Emu {
  // opt: exe, root (PC folder that plays the device's root "\"), self (device path of the exe), now (Date), readonly
  constructor(opt) {
    Object.assign(this, { root: null, self: '\\SD\\igo8\\igo8.exe', now: new Date(Date.UTC(2026, 6, 1, 10, 20, 30)) }, opt);
    this.mem = new Uint8Array(SIZE); this.dv = new DataView(this.mem.buffer); this.r = new Int32Array(16);
    this.n = this.z = this.c = this.v = 0; this.heap = 0x800000; this.names = []; this.handles = new Map(); this.hn = 0x100;
    this.screen = new Uint16Array(320 * 240); this.dirty = false; this.script = []; this.calls = {}; this.started = []; this.tick = 1000; this.steps = 0; this.exited = false; this.visible = true;
    const b = fs.readFileSync(this.exe), pe = b.readUInt32LE(0x3c), o = pe + 24, base = b.readUInt32LE(o + 28);
    if (b.readUInt16LE(pe + 4) !== 0x1c0) throw new Error('not ARM');
    for (let i = 0; i < b.readUInt16LE(pe + 6); i++) { const s = o + b.readUInt16LE(pe + 20) + i * 40, raw = b.readUInt32LE(s + 20), n = Math.min(b.readUInt32LE(s + 16), b.readUInt32LE(s + 8) || 1e9); this.mem.set(b.subarray(raw, raw + n), base + b.readUInt32LE(s + 12)); }
    let d = base + b.readUInt32LE(o + 104);
    for (; this.u32(d + 12); d += 20) {
      const dll = this.str(base + this.u32(d + 12)); if (!/^coredll/i.test(dll)) throw new Error('unexpected DLL ' + dll);
      for (let t = base + (this.u32(d) || this.u32(d + 16)), a = base + this.u32(d + 16); this.u32(t); t += 4, a += 4) { this.names.push(this.str(base + this.u32(t) + 2)); this.w32(a, STUB + (this.names.length - 1) * 4); }
    }
    this.entry = base + b.readUInt32LE(o + 16); this.r[13] = 0xDF0000;
  }
  u32(a) { return this.dv.getUint32(a, true); } w32(a, v) { this.dv.setUint32(a, v >>> 0, true); }
  u16(a) { return this.dv.getUint16(a, true); } w16(a, v) { this.dv.setUint16(a, v & 0xFFFF, true); }
  str(a) { let s = ''; while (this.mem[a]) s += String.fromCharCode(this.mem[a++]); return s; }
  wstr(a) { let s = ''; for (let c; (c = this.u16(a)); a += 2) s += String.fromCharCode(c); return s; }
  putw(a, s) { for (const ch of s) { this.w16(a, ch.charCodeAt(0)); a += 2; } this.w16(a, 0); }
  addr(a, n) { a >>>= 0; if (a < 0x10000 || a + n > SIZE) throw new Error(`bad address 0x${a.toString(16)} at pc 0x${(this.pc || 0).toString(16)}`); if (n > 1 && a & (n - 1)) throw new Error(`unaligned ${n}-byte access 0x${a.toString(16)} at pc 0x${this.pc.toString(16)}`); return a; }
  call(fn, ...args) { const save = this.r.slice(), fl = [this.n, this.z, this.c, this.v]; args.forEach((x, i) => { this.r[i] = x; }); this.r[14] = MAGIC; this.r[15] = fn; this.loop(); const ret = this.r[0]; this.r.set(save); [this.n, this.z, this.c, this.v] = fl; return ret; }
  run() { this.r[14] = MAGIC; this.r[15] = this.entry; this.loop(); return this; }
  loop() {
    const r = this.r;
    while (!this.exited) {
      const pc = r[15] >>> 0; if (pc === MAGIC) return;
      if (pc >= STUB) { const nm = this.names[(pc - STUB) >> 2]; this.calls[nm] = (this.calls[nm] || 0) + 1; if (!this['x' + nm]) throw new Error('no fake for ' + nm); const v = this['x' + nm](r[0], r[1], r[2], r[3], i => this.u32((r[13] >>> 0) + i * 4)); r[0] = v === undefined ? 0 : v; r[1] = r[2] = r[3] = r[12] = 0xDEAD0001 | 0; r[15] = r[14]; continue; }
      if (++this.steps > 4e9) throw new Error('runs too long');
      this.pc = pc; this.step(this.u32(this.addr(pc, 4)), pc);
    }
  }
  cond(c) { const { n, z, c: cy, v } = this; let t; switch (c >> 1) { case 0: t = z; break; case 1: t = cy; break; case 2: t = n; break; case 3: t = v; break; case 4: t = cy && !z; break; case 5: t = n === v; break; case 6: t = n === v && !z; break; default: return true; } return c & 1 ? !t : !!t; }
  step(op, pc) {
    const r = this.r; r[15] = pc + 8; let next = pc + 4;
    if (!this.cond(op >>> 28)) { r[15] = next; return; }
    const set = (d, v) => { if (d === 15) next = v & ~3; else r[d] = v; };
    const k = (op >>> 25) & 7;
    if ((op & 0x0FFFFFF0) === 0x012FFF10) next = r[op & 15] & ~3;
    else if (k === 0 && (op & 0x90) === 0x90) {
      if ((op & 0x0FC000F0) === 0x00000090) { const v = Math.imul(r[op & 15], r[(op >> 8) & 15]) + (op & 0x200000 ? r[(op >> 12) & 15] : 0) | 0; r[(op >> 16) & 15] = v; if (op & 0x100000) { this.n = v < 0 ? 1 : 0; this.z = v === 0 ? 1 : 0; } }
      else if ((op & 0x0F8000F0) === 0x00800090) { const s = op & 0x400000, a = r[op & 15], b = r[(op >> 8) & 15]; const p = s ? BigInt(a) * BigInt(b) : BigInt(a >>> 0) * BigInt(b >>> 0); r[(op >> 12) & 15] = Number(BigInt.asIntN(32, p)); r[(op >> 16) & 15] = Number(BigInt.asIntN(32, p >> 32n)); }
      else { const sh = (op >> 5) & 3, rn = (op >> 16) & 15, rd = (op >> 12) & 15; if (!sh) throw new Error('opcode ' + op.toString(16)); const off = op & 0x400000 ? ((op >> 4) & 0xF0) | (op & 15) : r[op & 15]; const e = op & 0x800000 ? r[rn] + off : r[rn] - off, a = op & 0x1000000 ? e : r[rn];
        if (op & 0x100000) { const v = sh === 1 ? this.u16(this.addr(a, 2)) : sh === 2 ? (this.mem[this.addr(a, 1)] << 24) >> 24 : (this.u16(this.addr(a, 2)) << 16) >> 16; if (!(op & 0x1000000) || op & 0x200000) r[rn] = e; set(rd, v); }
        else { this.w16(this.addr(a, 2), r[rd]); if (!(op & 0x1000000) || op & 0x200000) r[rn] = e; } }
    } else if (k <= 1) {
      let b, sc = this.c;
      if (k === 1) { const ro = (op >> 7) & 30; b = op & 255; if (ro) { b = (b >>> ro) | (b << (32 - ro)); sc = b < 0 ? 1 : 0; } }
      else { const byReg = op & 16; let v = r[op & 15], n = byReg ? r[(op >> 8) & 15] & 255 : (op >> 7) & 31; if (byReg && (op & 15) === 15) v += 4; const t = (op >> 5) & 3;
        if (!byReg && !n && t) n = t === 3 ? -1 : 32;
        if (n === -1) { b = (this.c << 31) | (v >>> 1); sc = v & 1; } else if (!n) b = v;
        else if (t === 0) { b = n < 32 ? v << n : 0; sc = n <= 32 ? (n === 32 ? v & 1 : (v >>> (32 - n)) & 1) : 0; }
        else if (t === 1) { b = n < 32 ? v >>> n : 0; sc = n <= 32 ? (v >>> (n - 1)) & 1 : 0; }
        else if (t === 2) { b = v >> Math.min(n, 31); sc = (v >> Math.min(n - 1, 31)) & 1; }
        else { n &= 31; b = n ? (v >>> n) | (v << (32 - n)) : v; sc = b < 0 ? 1 : 0; } }
      b |= 0; const a = r[(op >> 16) & 15], rd = (op >> 12) & 15, S = op & 0x100000, code = (op >> 21) & 15; let v, cc = sc, vv = this.v;
      const add = (x, y, ci) => { const u = (x >>> 0) + (y >>> 0) + ci; v = u | 0; cc = u > 0xFFFFFFFF ? 1 : 0; vv = (~(x ^ y) & (x ^ v)) < 0 ? 1 : 0; };
      switch (code) { case 0: case 8: v = a & b; break; case 1: case 9: v = a ^ b; break; case 2: case 10: add(a, ~b, 1); break; case 3: add(b, ~a, 1); break; case 4: case 11: add(a, b, 0); break; case 5: add(a, b, this.c); break; case 6: add(a, ~b, this.c); break; case 7: add(b, ~a, this.c); break; case 12: v = a | b; break; case 13: v = b; break; case 14: v = a & ~b; break; default: v = ~b; }
      if (code >= 8 && code <= 11) { if (!S) throw new Error('opcode ' + op.toString(16)); } else set(rd, v);
      if (S) { this.n = v < 0 ? 1 : 0; this.z = v === 0 ? 1 : 0; this.c = cc; this.v = vv; }
    } else if (k === 2 || k === 3) {
      if (k === 3 && op & 16) throw new Error('opcode ' + (op >>> 0).toString(16));
      let off = op & 0xFFF; if (k === 3) { const v = r[op & 15], n = (op >> 7) & 31, t = (op >> 5) & 3; off = t === 0 ? v << n : t === 1 ? (n ? v >>> n : 0) : t === 2 ? v >> (n || 31) : (v >>> n) | (v << (32 - n)); }
      const rn = (op >> 16) & 15, rd = (op >> 12) & 15, e = op & 0x800000 ? r[rn] + off : r[rn] - off, a = op & 0x1000000 ? e : r[rn], B = op & 0x400000, wb = !(op & 0x1000000) || op & 0x200000;
      if (op & 0x100000) { const v = B ? this.mem[this.addr(a, 1)] : this.u32(this.addr(a, 4)); if (wb) r[rn] = e; set(rd, v); }
      else { if (B) this.mem[this.addr(a, 1)] = r[rd]; else this.w32(this.addr(a, 4), r[rd] + (rd === 15 ? 4 : 0)); if (wb) r[rn] = e; }
    } else if (k === 4) {
      const rn = (op >> 16) & 15, U = op & 0x800000, P = op & 0x1000000, list = []; for (let i = 0; i < 16; i++) if ((op >> i) & 1) list.push(i);
      let a = U ? r[rn] : r[rn] - list.length * 4; const end = U ? r[rn] + list.length * 4 : a; if (U ? P : !P) a += 4;
      const vals = op & 0x100000 ? null : list.map(i => r[i] + (i === 15 ? 4 : 0)); if (op & 0x200000) r[rn] = end;
      list.forEach((i, j) => { const q = this.addr(a + j * 4, 4); if (vals) this.w32(q, vals[j]); else set(i, this.u32(q)); });
    } else if (k === 5) { if (op & 0x1000000) r[14] = pc + 4; next = pc + 8 + ((op << 8) >> 6); }
    else throw new Error('opcode ' + (op >>> 0).toString(16) + ' at ' + pc.toString(16));
    r[15] = next;
  }
  // ---- fake coredll
  pcPath(p) { return path.join(this.root, ...p.split('\\').filter(Boolean)); }
  newh(o) { this.handles.set(++this.hn, o); return this.hn; }
  xGetModuleFileNameW(h, p) { this.putw(p, this.self); return this.self.length; }
  xCreateCompatibleDC() { return 0x51; } xSelectObject() { return 1; }
  xCreateDIBSection(dc, bi, u, pp) { const w = this.dv.getInt32(bi + 4, true), h = Math.abs(this.dv.getInt32(bi + 8, true)); if (this.u16(bi + 14) !== 16) throw new Error('want 16 bit'); this.fb = this.heap; this.heap += w * h * 2; this.w32(pp, this.fb); return 0x52; }
  xRegisterClassW(c) { this.proc = this.u32(c + 4); return 1; } xCreateWindowExW() { this.dirty = true; return 0x77; }
  xDefWindowProcW() { return 0; } xSetForegroundWindow() { return 1; } xShowWindow(h, c) { this.visible = !!c; return 1; } xUpdateWindow() { return 1; } xSetTimer() { return 1; }
  xGetSystemMetrics(i) { return i ? 240 : 320; } xInvalidateRect() { this.dirty = true; return 1; }
  xBeginPaint() { return 0x53; } xEndPaint() { this.dirty = false; return 1; }
  xBitBlt() { this.screen.set(new Uint16Array(this.mem.buffer, this.fb, 320 * 240)); return 1; }
  xPostQuitMessage() { this.quit = true; } xTranslateMessage() { return 1; }
  xDispatchMessageW(m) { return this.call(this.proc, this.u32(m), this.u32(m + 4), this.u32(m + 8), this.u32(m + 12)); }
  xGetMessageW(m) {
    if (this.quit) return 0;
    const send = (msg, wp, lp) => { this.w32(m, 0x77); this.w32(m + 4, msg); this.w32(m + 8, wp); this.w32(m + 12, lp); return 1; };
    if (this.dirty) return send(0x0F, 0, 0);
    while (this.script.length) { const s = this.script[0];
      if (typeof s === 'function') { this.script.shift(); s(this); continue; }
      if (typeof s === 'number') { if (s <= 0) { this.script.shift(); continue; } this.script[0]--; this.tick += 200; this.now = new Date(+this.now + 200); return send(0x113, 1, 0); }
      this.script.shift(); return send(0x201, 1, (s[1] << 16) | s[0]); }
    return 0;
  }
  xGetSystemTime(p) { const d = this.now;[d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDay(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), 0].forEach((v, i) => this.w16(p + i * 2, v)); }
  xGetTickCount() { return this.tick; }
  xGlobalMemoryStatus(p) { this.w32(p + 8, 64 << 20); this.w32(p + 12, 30 << 20); }
  xGetVersionExW(p) { this.w32(p + 4, 4); this.w32(p + 8, 20); this.w32(p + 12, 1088); this.w32(p + 16, 3); return 1; }
  xCreateFileW(np, acc, sh, sec, st) { const n = this.wstr(np), disp = st(0); if (/^[A-Z]{3}\d:$/.test(n)) return this.ports && this.ports[n] ? this.newh({ port: this.ports[n], pos: 0 }) : -1;
    const f = this.pcPath(n); if (acc >>> 0 === 0x80000000) return fs.existsSync(f) && fs.statSync(f).isFile() ? this.newh({ f, data: fs.readFileSync(f), pos: 0 }) : -1;
    if (this.readonly || !fs.existsSync(path.dirname(f))) return -1; const data = disp === 2 || !fs.existsSync(f) ? Buffer.alloc(0) : fs.readFileSync(f); fs.writeFileSync(f, data); return this.newh({ f, data, pos: 0, w: true }); }
  xReadFile(h, b, n, got) { const o = this.handles.get(h); if (!o) return 0; let src; if (o.port) { src = o.baud === o.port.baud ? Buffer.from(o.port.data).subarray(o.pos, o.pos + Math.min(n, 60)) : Buffer.from([0xF3, 0x11]); if (o.baud === o.port.baud) o.pos = (o.pos + src.length) % o.port.data.length; } else { src = o.data.subarray(o.pos, o.pos + n); o.pos += src.length; } this.mem.set(src, b); this.w32(got, src.length); return 1; }
  xWriteFile(h, b, n, got) { const o = this.handles.get(h); if (!o || !o.w) return 0; o.data = Buffer.concat([o.data.subarray(0, o.pos), Buffer.from(this.mem.subarray(b, b + n))]); o.pos += n; fs.writeFileSync(o.f, o.data); this.w32(got, n); return 1; }
  xSetFilePointer(h, d, hi, how) { const o = this.handles.get(h); o.pos = (how === 2 ? o.data.length : how === 1 ? o.pos : 0) + d; return o.pos; }
  xCloseHandle(h) { this.handles.delete(h); return 1; }
  xCreateDirectoryW(p) { if (this.readonly) return 0; try { fs.mkdirSync(this.pcPath(this.wstr(p))); return 1; } catch { return 0; } }
  find(o, p) { const e = o.list.shift(); if (!e) return 0; this.w32(p, e.dir ? 0x10 : 0x20); this.w32(p + 32, e.size); this.putw(p + 40, e.name); return 1; }
  xFindFirstFileW(np, p) { const f = this.pcPath(this.wstr(np)), dir = path.dirname(f), pat = new RegExp('^' + path.basename(f).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$', 'i'); if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return -1;
    const o = { list: fs.readdirSync(dir).filter(x => pat.test(x)).map(name => { const s = fs.statSync(path.join(dir, name)); return { name, dir: s.isDirectory(), size: s.size }; }) }; return this.find(o, p) ? this.newh(o) : -1; }
  xFindNextFileW(h, p) { return this.find(this.handles.get(h), p); } xFindClose(h) { this.handles.delete(h); return 1; }
  xCreateProcessW(p, c, a, b, st) { this.started.push(this.wstr(p)); const pi = st(5); this.w32(pi, this.newh({ proc: true })); this.w32(pi + 4, this.newh({ thread: true })); return 1; }
  xWaitForSingleObject() { return this.procDone ? 0 : 258; }
  xGetCommState() { return 1; } xSetCommState(h, d) { this.handles.get(h).baud = this.u32(d + 4); return 1; } xSetCommTimeouts() { return 1; }
  xRegOpenKeyExW(k, n, o, s, out) { this.w32(out(0), 0x99); return 0; }
  xRegEnumValueW(k, i, nm, nl, st) { const v = [['Launch20', 'device.exe'], ['Launch50', 'shell.exe']][i]; if (!v) return 259; this.putw(nm, v[0]); this.w32(st(1), 1); this.putw(st(2), v[1]); return 0; }
  xRegCloseKey() { return 0; } xExitThread() { this.exited = true; }
  // ---- picture
  png(file, zoom = 2) {
    const w = 320 * zoom, h = 240 * zoom, raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = this.screen[Math.floor(y / zoom) * 320 + Math.floor(x / zoom)], q = y * (w * 3 + 1) + 1 + x * 3; raw[q] = (c >> 11) << 3; raw[q + 1] = ((c >> 5) & 63) << 2; raw[q + 2] = (c & 31) << 3; }
    const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + d.length + 4); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(zlib.crc32(b) >>> 0, 8 + d.length); return o; };
    const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
    fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  }
}
module.exports = { Emu };
