/* PNG in and out, no dependencies. Writes RGB; reads 8-bit grey, RGB, RGBA and palette pictures that are not interlaced. */
'use strict';
const zlib = require('zlib');
const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const chunk = (type, data) => { const t = Buffer.concat([Buffer.from(type, 'latin1'), data]), o = Buffer.alloc(data.length + 12); o.writeUInt32BE(data.length, 0); t.copy(o, 4); o.writeUInt32BE(zlib.crc32(t) >>> 0, data.length + 8); return o; };

function write(rgb, w, h, scale = 1) {
  const W = w * scale, H = h * scale, raw = Buffer.alloc(H * (W * 3 + 1));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = ((Math.floor(y / scale)) * w + Math.floor(x / scale)) * 3, d = y * (W * 3 + 1) + 1 + x * 3;
    raw[d] = rgb[s]; raw[d + 1] = rgb[s + 1]; raw[d + 2] = rgb[s + 2];
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([SIG, chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function read(buf) {
  if (!buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG picture');
  let p = 8, w = 0, h = 0, depth = 0, type = 0, lace = 0, pal = null; const idat = [];
  while (p + 8 <= buf.length) {
    const len = buf.readUInt32BE(p), t = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; lace = d[12]; }
    else if (t === 'PLTE') pal = d; else if (t === 'IDAT') idat.push(d); else if (t === 'IEND') break;
    p += len + 12;
  }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (depth !== 8 || lace || !ch || (type === 3 && !pal)) throw new Error('this kind of PNG is not supported');
  if (!w || !h || w * h > 5e7) throw new Error('the picture is too large');
  const stride = w * ch, raw = zlib.inflateSync(Buffer.concat(idat), { maxOutputLength: h * (stride + 1) + 64 });
  if (raw.length < h * (stride + 1)) throw new Error('the picture file is cut short');
  const px = Buffer.alloc(h * stride), rgb = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? px[y * stride + i - ch] : 0, b = y ? px[(y - 1) * stride + i] : 0, c = i >= ch && y ? px[(y - 1) * stride + i - ch] : 0;
      let add = 0;
      if (f === 1) add = a; else if (f === 2) add = b; else if (f === 3) add = (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[y * stride + i] = raw[y * (stride + 1) + 1 + i] + add;
    }
  }
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = type === 3 ? pal[px[i] * 3 + k] : ch < 3 ? px[i * ch] : px[i * ch + k];
  return { rgb, w, h };
}
module.exports = { write, read };
