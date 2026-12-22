/* The seal: text + signing key -> 64x64 picture, and back. Seal version 1.
   core (session, start, user) + detail (everything else) are signed together with Ed25519, whose signature is always the same
   for the same text. The signature and the core sit in the 1024 corner pixels, whose place never changes. The signature is
   also the seed of the line. The detail sits beside the line, so it can be read only once the line has been redrawn.
   The reader needs only the public key. The text is coded, not secret: anyone with the reader can read it. */
'use strict';
const crypto = require('crypto');
const rs = require('./rs.js'), draw = require('./draw.js'), png = require('./png.js');
const V = 1, CORE_ROOM = rs.K - 1 - 4 - 64 - 1, DETAIL_ROOM = rs.K - 1;
/* where things are: cells (even, even) are always line; corners (odd, odd) are always code; the links between cells are either */
const CORNERS = [], LINKS = [];
for (let i = 0; i < 4096; i++) { const x = i & 1, y = (i >> 6) & 1; if (x && y) CORNERS.push(i); else if (x !== y) LINKS.push(i); }
const canon = (o) => JSON.stringify(Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]])));
const sha = (...p) => { const h = crypto.createHash('sha256'); p.forEach((x) => h.update(x)); return h.digest(); };
const publicOf = (key) => (key.type === 'private' ? crypto.createPublicKey(key) : key);
const keyId = (key) => sha(publicOf(key).export({ type: 'spki', format: 'der' })).subarray(0, 4);
const field = (text, room, what) => { const t = Buffer.from(text, 'utf8'); if (t.length > room) throw new Error(`the ${what} text is ${t.length} bytes, room for ${room}`); const b = Buffer.alloc(room + 1); b[0] = t.length; t.copy(b, 1); return b; };
const message = (id, core, detail) => Buffer.concat([Buffer.from('hexseal seal v' + V + '\0'), id, core, detail]);
/* the text is mixed with a stream made from the signature, only so that empty room is colourful too; it hides nothing */
const mix = (signature, name, b) => { const g = draw.generator(sha('hexseal ' + name + ' v' + V + '\0', signature)); return Buffer.from(b.map((v) => v ^ g.byte())); };
const seedOf = (signature) => sha('hexseal line v' + V + '\0', signature);

const pour = (px, places, block, tail) => places.forEach((i, n) => { px[i] = 1 + (n < 1020 ? (block[n >> 2] >> (6 - 2 * (n % 4))) & 3 : tail()); });
const scoop = (px, places) => { const b = Buffer.alloc(255); for (let n = 0; n < 1020; n++) b[n >> 2] |= ((px[places[n]] || 1) - 1) << (6 - 2 * (n % 4)); return b; };

/* core = the seed code: which session, whose, when. detail = everything else. */
function compose(id, signature, core, detail) {
  const A = rs.encode(Buffer.concat([Buffer.from([V]), id, signature, mix(signature, 'core', core)])), B = rs.encode(mix(signature, 'detail', detail));
  const l = draw.line(seedOf(signature)), m = draw.mask(l.path), px = new Uint8Array(4096); // 0 = line, 1..4 = code
  pour(px, CORNERS, A, l.tail); pour(px, LINKS.filter((i) => !m[i]), B, l.tail);
  return { px, palette: l.palette, path: l.path };
}
function paint(core, detail, privateKey) {
  const c = field(core, CORE_ROOM, 'core'), d = field(detail, DETAIL_ROOM, 'detail'), id = keyId(privateKey);
  return compose(id, crypto.sign(null, message(id, c, d), privateKey), c, d);
}
const colours = (p) => { const o = Buffer.alloc(4096 * 3); p.px.forEach((v, i) => draw.PALETTES[p.palette][v].forEach((c, k) => { o[i * 3 + k] = c; })); return o; };
const toPng = (p, scale = 8) => png.write(colours(p), 64, 64, scale);

/* picture -> { ok, text, fixed, wrongPixels } or { ok: false, why: 'unreadable' | 'unknown-key' | 'imitation' } */
function read(buf, publicKeys) {
  let img; try { img = png.read(buf); } catch (e) { return { ok: false, why: 'unreadable', detail: e.message }; }
  const s = img.w / 64;
  if (Math.abs(img.w - img.h) > img.w * 0.004 || s < 1) return { ok: false, why: 'unreadable', detail: `the picture is ${img.w}×${img.h}, not a square of at least 64×64` };
  // the average of the inner half of every cell: a screenshot that was scaled or smoothed still reads
  const rgb = new Uint8Array(4096 * 3), sy = img.h / 64, span = (i, z, max) => { const mid = Math.floor((i + 0.5) * z), lo = Math.min(mid, Math.ceil(i * z + z / 4 - 0.5)), hi = Math.max(mid, Math.floor((i + 1) * z - z / 4 - 0.5)) + 1; return [lo, Math.min(hi, max)]; };
  for (let i = 0; i < 4096; i++) {
    const [x0, x1] = span(i % 64, s, img.w), [y0, y1] = span(i >> 6, sy, img.h), t = [0, 0, 0];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) for (let k = 0; k < 3; k++) t[k] += img.rgb[(y * img.w + x) * 3 + k];
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = Math.round(t[k] / ((x1 - x0) * (y1 - y0)));
  }
  let best = null;
  draw.PALETTES.forEach((pal, pi) => {
    const px = new Uint8Array(4096); let err = 0;
    for (let i = 0; i < 4096; i++) { let bd = Infinity; pal.forEach((c, v) => { const d = (c[0] - rgb[i * 3]) ** 2 + (c[1] - rgb[i * 3 + 1]) ** 2 + (c[2] - rgb[i * 3 + 2]) ** 2; if (d < bd) { bd = d; px[i] = v; } }); err += bd; }
    if (!best || err < best.err) best = { px, palette: pi, err };
  });
  let odd = 0; for (let i = 0; i < 4096; i++) { const x = i & 1, y = (i >> 6) & 1; odd += (!x && !y && best.px[i] !== 0) || (x && y && best.px[i] === 0); }
  if (odd > 600) return { ok: false, why: 'unreadable', detail: 'this does not look like a HexSeal picture' };
  // 1. the signature and the core sit in pixels whose place never changes
  const a = rs.decode(scoop(best.px, CORNERS));
  if (!a) return { ok: false, why: 'unreadable', detail: 'too many pixels are damaged' };
  if (a.data[0] !== V) return { ok: false, why: 'unreadable', detail: 'made by a version this reader does not know' };
  const id = a.data.subarray(1, 5), signature = a.data.subarray(5, 69), c = mix(signature, 'core', a.data.subarray(69)), core = c.toString('utf8', 1, 1 + Math.min(c[0], CORE_ROOM));
  // 2. the signature redraws the line, and the line says where the detail is
  const m = draw.mask(draw.line(seedOf(signature)).path);
  const b = rs.decode(scoop(best.px, LINKS.filter((i) => !m[i])));
  if (!b) return { ok: false, why: 'unreadable', detail: 'too many pixels are damaged in the detailed text' };
  const d = mix(signature, 'detail', b.data), detail = d.toString('utf8', 1, 1 + Math.min(d[0], DETAIL_ROOM));
  // 3. the signature is what decides; the redrawn picture only counts damage
  const pub = publicKeys.find((k) => keyId(k).equals(id));
  if (!pub) return { ok: false, why: 'unknown-key', detail: 'key ' + id.toString('hex') + ' is not on this PC' };
  if (!crypto.verify(null, message(id, c, d), pub, signature)) return { ok: false, why: 'imitation', detail: 'the signature does not fit the text' };
  const again = compose(id, signature, c, d);
  let wrongPixels = 0; for (let i = 0; i < 4096; i++) wrongPixels += again.px[i] !== best.px[i];
  return { ok: true, core, detail, key: id.toString('hex'), wrongPixels };
}
module.exports = { paint, toPng, read, canon, sha, keyId };
