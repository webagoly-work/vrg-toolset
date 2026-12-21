// MindSpace · files: the backend of the file panel (DESIGN.md §17). No DOM: a page and Node both use it.
//   files.import  a File / Blob list → idea records. A text kind is read into the idea's text; anything else comes in as
//                 a reference (name, size, type, SHA-256), never copied into the store. A MindSpace export or an
//                 Időkapszula JSON brings its own ideas back (the round trip).
//   files.export  the ideas → one file per format: MindSpace JSON, the source capsule, the vrg-otlettar store, a MindMap
//                 map, Markdown, CSV, OPML. (A picture of the space is the page's own: the frontend's export menu.)
// Browser: window.MindSpaceFiles (needs window.MindSpaceFiletypes; window.Otlettar for store and MindMap).
// Node: require() and pass { types, core }.
'use strict';
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MindSpaceFiles = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const FORMAT = { format: 'mindspace-export', version: 1 };
  const TEXT_KINDS = new Set(['text', 'markup', 'data', 'code', 'script', 'diagram', 'message', 'calendar']);
  const TEXT_EXT = new Set(['csv', 'tsv', 'svg', 'gpx', 'kml', 'geojson', 'ics', 'vcf', 'mindmap']);
  const LIMIT = { text: 1200, read: 2 * 1024 * 1024, hash: 64 * 1024 * 1024, files: 200 };

  const human = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' kB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB';
  async function sha256(buf) {
    const c = globalThis.crypto && globalThis.crypto.subtle; if (!c) return null;
    const h = new Uint8Array(await c.digest('SHA-256', buf));
    return Array.from(h, b => b.toString(16).padStart(2, '0')).join('');
  }
  const isText = c => TEXT_KINDS.has(c.category) || TEXT_EXT.has(c.ext);

  // a MindSpace export or a capsule → the ideas inside it, else null
  function ideasIn(text) {
    let j; try { j = JSON.parse(text); } catch { return null; }
    if (j && j.format === FORMAT.format && j.version === FORMAT.version && Array.isArray(j.ideas)) return j.ideas;
    if (j && j.tipus === 'otletter' && Array.isArray(j.otletek)) return j.otletek;
    return null;
  }
  function cleanIdea(o) {
    if (!o || typeof o.szoveg !== 'string' || !o.szoveg.trim()) return null;
    const out = { szoveg: o.szoveg.slice(0, LIMIT.text) };
    if (o.id && typeof o.id === 'string') out.id = o.id.slice(0, 40);
    if (o.test && typeof o.test === 'object') out.test = o.test;
    if (o.hely && isFinite(o.hely.x) && isFinite(o.hely.y) && isFinite(o.hely.z)) out.hely = { x: +o.hely.x, y: +o.hely.y, z: +o.hely.z };
    if (isFinite(o.ido)) out.ido = +o.ido;
    if (Array.isArray(o.szulok)) out.szulok = o.szulok.filter(x => typeof x === 'string').slice(0, 2);
    if (o.fajl && typeof o.fajl === 'object') out.fajl = cleanFile(o.fajl);
    return out;
  }
  function cleanFile(f) {
    const s = v => (typeof v === 'string' ? v.slice(0, 200) : null);
    return { nev: s(f.nev) || 'fájl', ext: s(f.ext) || '', kat: s(f.kat) || 'unknown', meret: Math.max(0, +f.meret || 0), tipus: s(f.tipus) || '',
      sha256: /^[0-9a-f]{64}$/.test(f.sha256 || '') ? f.sha256 : null, mod: isFinite(f.mod) ? +f.mod : null, szoveges: !!f.szoveges, csonkitva: !!f.csonkitva };
  }

  // files: an array (or FileList) of File / Blob-with-name. Returns { ideas, skipped }.
  async function importFiles(files, opts = {}) {
    const types = opts.types || (typeof window !== 'undefined' && window.MindSpaceFiletypes);
    if (!types) throw new Error('files: the file-type classifier is not loaded');
    const list = Array.from(files || []).slice(0, LIMIT.files), ideas = [], skipped = [];
    for (const f of list) {
      const name = String(f.name || 'névtelen'), c = types.classify(name), size = +f.size || 0;
      const fajl = { nev: c.name, ext: c.ext, kat: c.category, meret: size, tipus: String(f.type || ''), sha256: null, mod: isFinite(f.lastModified) ? f.lastModified : null, szoveges: false, csonkitva: false };
      try {
        if (size <= LIMIT.hash) fajl.sha256 = await sha256(await f.arrayBuffer());
        if (isText(c) && size <= LIMIT.read) {
          const text = (await f.text()).replace(/^\uFEFF/, '');
          const inner = /^(json|otletter|txt)$/.test(c.ext) || c.ext === '' || c.category === 'data' ? ideasIn(text) : null;
          if (inner) { for (const o of inner) { const x = cleanIdea(o); if (x) ideas.push(Object.assign(x, { forras: c.name })); } continue; }
          const body = text.trim();
          fajl.szoveges = true; fajl.csonkitva = body.length + c.name.length + 2 > LIMIT.text;
          ideas.push({ szoveg: (c.name + (body ? '\n\n' + body : '')).slice(0, LIMIT.text), fajl });
        } else {
          ideas.push({ szoveg: `${c.name} · ${c.hu} · ${human(size)}`, fajl });
        }
      } catch (e) { skipped.push({ name, why: String(e && e.message || e) }); }
    }
    if (files && files.length > LIMIT.files) skipped.push({ name: `+${files.length - LIMIT.files}`, why: `egyszerre legfeljebb ${LIMIT.files} fájl` });
    return { ideas, skipped };
  }

  // ---- export
  const FORMATS = [
    { id: 'mindspace', hu: 'MindSpace (JSON)', ext: 'mindspace.json', mime: 'application/json', about: 'Everything, file references included; brings itself back in.' },
    { id: 'kapszula', hu: 'Időkapszula (JSON)', ext: 'otletter.json', mime: 'application/json', about: 'The source format ({ tipus: "otletter" }), readable by the original page.' },
    { id: 'otlettar', hu: 'Ötlettár-tár', ext: 'otlettar.json', mime: 'application/json', about: 'The vrg-otlettar store the Tér reads.', needs: 'core' },
    { id: 'mindmap', hu: 'MindMap térkép', ext: 'mindmap.json', mime: 'application/json', about: 'A map for the VRG MindMap.', needs: 'core' },
    { id: 'md', hu: 'Markdown', ext: 'md', mime: 'text/markdown', about: 'One heading per idea.' },
    { id: 'csv', hu: 'CSV', ext: 'csv', mime: 'text/csv', about: 'One row per idea, for a spreadsheet.' },
    { id: 'opml', hu: 'OPML vázlat', ext: 'opml', mime: 'text/x-opml', about: 'An outline: fused ideas sit under their parents.' },
  ];
  const nameOf = o => (o.test && o.test.nev) || o.szoveg.split('\n')[0].slice(0, 60);
  const day = ms => (isFinite(ms) && ms > 0 ? new Date(ms).toISOString().slice(0, 10) : '');
  const xml = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);
  const cell = s => { s = String(s == null ? '' : s); return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const plain = L => L.map(o => ({ id: o.id, szoveg: o.szoveg, test: o.test || null, hely: o.hely, ido: o.ido, szulok: o.szulok || [], magok: o.magok || [] }));

  function exportAs(fmt, ideas, opts = {}) {
    const L = (ideas || []).filter(o => o && typeof o.szoveg === 'string');
    const F = FORMATS.find(f => f.id === fmt); if (!F) throw new Error('files: no export format ' + fmt);
    const stamp = day(opts.now || Date.now()), base = (opts.name || 'mindspace') + '-' + stamp;
    const core = opts.core || (typeof window !== 'undefined' && window.Otlettar);
    if (F.needs === 'core' && !core) throw new Error('files: ' + fmt + ' needs the Ötlettár core');
    const capsule = () => ({ tipus: 'otletter', v: 1, ido: opts.now || Date.now(), otletek: plain(L) });
    let text;
    if (fmt === 'mindspace') text = JSON.stringify(Object.assign({}, FORMAT, { ido: opts.now || Date.now(), ideas: L.map(o => Object.assign(plain([o])[0], o.fajl ? { fajl: cleanFile(o.fajl) } : {})) }), null, 1);
    else if (fmt === 'kapszula') text = JSON.stringify(capsule(), null, 1);
    else if (fmt === 'otlettar') text = core.serialize(core.importCapsule(capsule()));
    else if (fmt === 'mindmap') text = JSON.stringify(core.toMindMap(core.importCapsule(capsule()), { title: opts.title || 'MindSpace', today: stamp }).doc, null, 1);
    else if (fmt === 'md') {
      const out = ['# ' + (opts.title || 'MindSpace'), ''];
      for (const o of L) {
        out.push('## ' + nameOf(o).replace(/\n/g, ' '), '');
        const meta = [day(o.ido), o.test && o.test.forma, o.fajl && ('`' + o.fajl.nev + '` · ' + human(o.fajl.meret))].filter(Boolean);
        if (meta.length) out.push('*' + meta.join(' · ') + '*', '');
        out.push(o.szoveg, '');
      }
      text = out.join('\n');
    } else if (fmt === 'csv') {
      const rows = [['id', 'nev', 'szoveg', 'forma', 'datum', 'szulok', 'fajl', 'meret', 'sha256']];
      for (const o of L) rows.push([o.id, nameOf(o), o.szoveg, o.test && o.test.forma, day(o.ido), (o.szulok || []).join(' '), o.fajl && o.fajl.nev, o.fajl && o.fajl.meret, o.fajl && o.fajl.sha256]);
      text = '\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
    } else if (fmt === 'opml') {
      const by = new Map(L.map(o => [o.id, o])), kids = new Map();
      for (const o of L) for (const p of o.szulok || []) if (by.has(p)) { (kids.get(p) || kids.set(p, []).get(p)).push(o); break; }
      const roots = L.filter(o => !(o.szulok || []).some(p => by.has(p)));
      const seen = new Set();
      const node = (o, d) => { if (seen.has(o.id)) return ''; seen.add(o.id); const k = kids.get(o.id) || [], pad = '  '.repeat(d);
        const a = `${pad}<outline text="${xml(nameOf(o))}" _note="${xml(o.szoveg)}"${o.fajl ? ` _file="${xml(o.fajl.nev)}"` : ''}`;
        return k.length ? a + '>\n' + k.map(x => node(x, d + 1)).join('') + pad + '</outline>\n' : a + '/>\n'; };
      text = `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n<head><title>${xml(opts.title || 'MindSpace')}</title><dateCreated>${new Date(opts.now || Date.now()).toUTCString()}</dateCreated></head>\n<body>\n${roots.map(o => node(o, 1)).join('')}</body>\n</opml>\n`;
    }
    return { name: base + '.' + F.ext, mime: F.mime, text };
  }

  return { FORMAT, FORMATS, TEXT_KINDS, LIMIT, importFiles, exportAs, ideasIn, cleanIdea, human };
});
