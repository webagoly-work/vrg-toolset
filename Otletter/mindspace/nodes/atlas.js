// MindSpace · the node atlas as assets (DESIGN.md §15): what the specimen page exports.
//   manifest()  the description: every category with its body, motion, palettes and extensions, the whole-name and
//               double-extension tables, each extension's own colours, and which picture shows which category / body.
//               { format: 'mindspace-atlas', version: 1 }. Another program can express a file by extension from it
//               alone: name → (names | double | last extension) → category → picture and colours.
//   zip()       a plain ZIP (stored, no compression: PNGs are compressed already) from [{ name, data: Uint8Array }].
//   lookup()    the reader's side: a file name → its category entry, from a manifest (no filetypes.js needed).
// No DOM: the pictures are drawn by the specimen page and handed in as bytes.
'use strict';
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MindSpaceAtlas = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const FORMAT = { format: 'mindspace-atlas', version: 1 };
  const CAT_DIR = 'kategoriak/', IDEA_DIR = 'otlet-testek/';

  // F = MindSpaceFiletypes; bodies = [{ id, label }] (App.bodies); ideas = { forma: hu label }; opts: theme, sprite
  function manifest(F, { bodies = [], ideas = {}, theme = null, sprite = { size: 256 }, now = Date.now() } = {}) {
    const label = new Map(bodies.map(b => [b.id, b.label]));
    return Object.assign({}, FORMAT, {
      made: new Date(now).toISOString(),
      source: { filetypes: F.FORMAT, extensions: F.extensions().length },
      theme: theme || { id: 'original' },
      sprite: Object.assign({ ground: 'transparent', blend: 'lighter (additive): lay them on a dark ground' }, sprite),
      sheet: 'atlasz-lap.png',
      categories: F.CATEGORIES.map(c => ({
        id: c.id, hu: c.hu, en: c.en, body: c.body, bodyLabel: label.get(c.body) || c.body,
        mozgas: c.mozgas, energia: c.energia, pal: c.pal, colours: c.pal[F.hash(c.id) % c.pal.length],   // a file with no extension (a whole name, a folder)
        ext: c.ext.slice(), picture: CAT_DIR + c.id + '.png',
      })),
      ideaBodies: Object.entries(ideas).map(([forma, hu]) => ({ forma, hu, picture: IDEA_DIR + forma + '.png' })),
      names: Object.assign({}, F.NAMES),
      double: Object.assign({}, F.DOUBLE),
      // the colours each extension really gets (its own, or the one its category's palettes give it)
      extColours: Object.fromEntries([...F.extensions(), ...Object.keys(F.DOUBLE)].map(e => [e, F.classify('x.' + e).palette])),
      fallback: (F.CATEGORIES.find(c => !c.ext.length && c.id !== 'folder') || {}).id || null,
    });
  }

  // the reader's side: a file name → { category, colours, picture }, with nothing but the manifest
  function lookup(m, name) {
    if (!m || m.format !== FORMAT.format || m.version !== FORMAT.version) throw new Error('not a mindspace-atlas v1');
    // the same order as filetypes.js classify(): folder, double extension, whole name, last extension, unknown
    const raw = String(name || ''), low = (raw.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || raw).toLowerCase();
    const byId = id => m.categories.find(c => c.id === id), byExt = e => m.categories.find(c => c.ext.includes(e)) || null;
    let cat = null, ext = '';
    if (/[\\/]$/.test(raw)) cat = byId('folder');
    if (!cat) for (const d of Object.keys(m.double)) if (low.endsWith('.' + d) && low.length > d.length + 1) { cat = byId(m.double[d]); ext = d; break; }
    if (!cat && m.names[low]) { cat = byId(m.names[low]); ext = ''; }
    if (!cat) {
      const dot = low.lastIndexOf('.'); ext = dot >= 0 ? low.slice(dot + 1) : '';
      if (dot === 0 && !byExt(ext)) ext = '';
      cat = (ext && byExt(ext)) || (dot === 0 ? byId('data') : null);
    }
    if (!cat) cat = byId(m.fallback);
    const pal = (ext && m.extColours[ext]) || (cat && cat.colours) || null;
    return cat && { category: cat.id, hu: cat.hu, body: cat.body, colours: pal, picture: cat.picture, ext };
  }

  // ---- ZIP, stored: local headers, the central directory, the end record (APPNOTE 6.3, no zip64, no encryption)
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  const utf8 = s => new TextEncoder().encode(s);
  function zip(entries, { date = new Date() } = {}) {
    const d = date, dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dosDate = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const parts = [], central = []; let off = 0;
    const seen = new Set();
    for (const e of entries) {
      const name = String(e.name).replace(/\\/g, '/'); if (!name || seen.has(name) || /(^|\/)\.\.(\/|$)/.test(name) || name.startsWith('/')) throw new Error('bad or repeated name: ' + name);
      seen.add(name);
      const nb = utf8(name), data = e.data instanceof Uint8Array ? e.data : utf8(String(e.data)), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
      parts.push(new Uint8Array(h.buffer), nb, data); central.push(new Uint8Array(c.buffer), nb);
      off += 30 + nb.length + data.length;
    }
    const cdSize = central.reduce((s, p) => s + p.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
    const all = [...parts, ...central, new Uint8Array(end.buffer)], out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
    let at = 0; for (const p of all) { out.set(p, at); at += p.length; }
    return out;
  }

  return { FORMAT, CAT_DIR, IDEA_DIR, manifest, lookup, zip, crc32 };
});
