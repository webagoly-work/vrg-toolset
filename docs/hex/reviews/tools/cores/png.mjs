// png.mjs: reads the pictures the rig takes (8-bit RGB or RGBA, not interlaced), so contrast is measured on what was really painted.
import fs from 'node:fs';
import zlib from 'node:zlib';

export function readPng(file) {
  const b = fs.readFileSync(file);
  let at = 8, w = 0, h = 0, type = 0; const parts = [];
  while (at < b.length) {
    const len = b.readUInt32BE(at), name = b.toString('latin1', at + 4, at + 8), data = b.subarray(at + 8, at + 8 + len);
    if (name === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); type = data[9]; if (data[8] !== 8 || data[12] !== 0 || (type !== 2 && type !== 6)) throw new Error('png: only 8-bit RGB(A), not interlaced'); }
    else if (name === 'IDAT') parts.push(data);
    at += 12 + len;
  }
  const n = type === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(parts)), line = w * n, px = Buffer.alloc(h * line);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (line + 1)], src = y * (line + 1) + 1, dst = y * line;
    for (let i = 0; i < line; i++) {
      const a = i >= n ? px[dst + i - n] : 0, up = y ? px[dst + i - line] : 0, c = i >= n && y ? px[dst + i - line - n] : 0;
      let v = raw[src + i];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      px[dst + i] = v & 255;
    }
  }
  const at2 = (x, y) => { const i = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * n; return [px[i], px[i + 1], px[i + 2]]; };
  return { w, h, at: at2 };
}

const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
export const lum = ([r, g, b]) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
export const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
export const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
export const rgbOf = text => { const m = /rgba?\(([^)]+)\)/.exec(text); if (!m) return null; const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };

// the colours inside a box, most common first: the first is the ground the text stands on
export function grounds(img, r, dpr = 1) {
  const count = new Map();
  const x0 = Math.floor(r.x * dpr), y0 = Math.floor(r.y * dpr), x1 = Math.ceil((r.x + r.w) * dpr), y1 = Math.ceil((r.y + r.h) * dpr);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const c = img.at(x, y), k = (c[0] << 16) | (c[1] << 8) | c[2]; count.set(k, (count.get(k) || 0) + 1); }
  const all = [...count].sort((a, b) => b[1] - a[1]), total = all.reduce((n, [, v]) => n + v, 0);
  return all.slice(0, 4).map(([k, v]) => ({ c: [k >> 16 & 255, k >> 8 & 255, k & 255], share: v / total }));
}
