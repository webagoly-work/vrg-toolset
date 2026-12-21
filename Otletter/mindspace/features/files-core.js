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
    // src: the index of the file a file idea came from (the caller pairs it with that file's handle; it is not stored)
    for (const [src, f] of list.entries()) {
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
          ideas.push({ szoveg: (c.name + (body ? '\n\n' + body : '')).slice(0, LIMIT.text), fajl, src });
        } else {
          ideas.push({ szoveg: `${c.name} · ${c.hu} · ${human(size)}`, fajl, src });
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

  // ---- a vector picture of the space (the PNG is the page's own pixels; this is the same moment as shapes)
  // scene: { W, H, t, bodies: [{ id, x, y, z, r, szin, szin2, nev, forma, ext }] (far → near), threads: [{ a, b, seed, n, sz }] }
  // Positions, sizes, depth fog, colours and thread curves are the frame's own. The stars and the nebula are drawn
  // from a seed with the source's star colours, because the page keeps its star field to itself. No text on the
  // picture (the source has none on its canvas): each body's name is its <title>.
  const STAR = ['#9bb0ff', '#aabfff', '#cad7ff', '#f8f7ff', '#fff4ea', '#ffe7c4', '#ffd2a1', '#ffb56c'];
  const hex = c => (/^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : '#7cf5d4');
  const n2 = v => Math.round(v * 100) / 100;
  function seeded(s) { let x = s >>> 0 || 1; return () => (x = Math.imul(x ^ x >>> 15, 2246822507) ^ Math.imul(x ^ x >>> 13, 3266489909), ((x ^= x >>> 16) >>> 0) / 4294967296); }
  function sceneSVG(scene, opts = {}) {
    const W = Math.max(1, Math.round(scene.W || 1280)), H = Math.max(1, Math.round(scene.H || 800)), t = +scene.t || 0;
    const B = (scene.bodies || []).filter(b => isFinite(b.x) && isFinite(b.y) && b.r > .3);
    const by = new Map(B.map(b => [b.id, b])), clamp = v => Math.max(0, Math.min(1, v));
    const fog = z => (1 - .6 * clamp((z - 900) / 1700)) * clamp((z - 80) / 260);
    const defs = [], body = [], R = seeded(opts.seed || 7);
    const glow = (id, c) => defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="1"/><stop offset=".1" stop-color="${c}" stop-opacity=".85"/><stop offset=".28" stop-color="${c}" stop-opacity=".38"/><stop offset=".55" stop-color="${c}" stop-opacity=".1"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`);
    const seen = new Set(), glowOf = c => { c = hex(c); const id = 'k' + c.slice(1); if (!seen.has(id)) { seen.add(id); glow(id, c); } return id; };
    // the ground: the page colour and a soft nebula in the source's violet and blue
    defs.push('<radialGradient id="nebA" cx=".3" cy=".35" r=".6"><stop offset="0" stop-color="#5b3cff" stop-opacity=".26"/><stop offset="1" stop-color="#5b3cff" stop-opacity="0"/></radialGradient>',
      '<radialGradient id="nebB" cx=".72" cy=".62" r=".55"><stop offset="0" stop-color="#3b8cff" stop-opacity=".24"/><stop offset="1" stop-color="#3b8cff" stop-opacity="0"/></radialGradient>',
      '<radialGradient id="nebC" cx=".55" cy=".2" r=".4"><stop offset="0" stop-color="#7cf5d4" stop-opacity=".07"/><stop offset="1" stop-color="#7cf5d4" stop-opacity="0"/></radialGradient>');
    const stars = [];
    const nStars = Math.round(W * H / 2600);
    for (let i = 0; i < nStars; i++) {
      const fen = Math.pow(R(), 6), c = STAR[(R() * R() * STAR.length * 1.6 | 0) % STAR.length], x = n2(R() * W), y = n2(R() * H);
      const r = n2(.35 + fen * 1.6), a = n2(.25 + .75 * Math.min(1, fen * 3 + R() * .4));
      stars.push(fen > .35 ? `<circle cx="${x}" cy="${y}" r="${n2(r * 4)}" fill="url(#${glowOf(c)})" opacity="${a}"/>` : `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${a}"/>`);
    }
    // the threads: the frame's quadratic curves, a gradient from one body's colour to the other's
    const threads = [];
    (scene.threads || []).forEach((l, i) => {
      let A = by.get(l.a), Bb = by.get(l.b); if (!A || !Bb) return; if (l.sz < 0) [A, Bb] = [Bb, A];
      const dx = Bb.x - A.x, dy = Bb.y - A.y; if (Math.hypot(dx, dy) < 4) return;
      const hull = Math.sin(t * .6 + (l.seed || 0) * 6.283) * .12 + .08, cx = (A.x + Bb.x) / 2 - dy * hull, cy = (A.y + Bb.y) / 2 + dx * hull;
      const nn = Math.min(3, l.n || 1), w = l.sz ? 1.8 : .8 + nn * .45, al = Math.max(.25, 1 - Math.max(0, (Math.max(A.z, Bb.z) - 900) / 1700)) * (l.sz ? .45 : .2 + .06 * nn);
      defs.push(`<linearGradient id="f${i}" gradientUnits="userSpaceOnUse" x1="${n2(A.x)}" y1="${n2(A.y)}" x2="${n2(Bb.x)}" y2="${n2(Bb.y)}"><stop offset="0" stop-color="${hex(A.szin)}"/><stop offset="1" stop-color="${hex(Bb.szin)}"/></linearGradient>`);
      threads.push(`<path d="M${n2(A.x)} ${n2(A.y)}Q${n2(cx)} ${n2(cy)} ${n2(Bb.x)} ${n2(Bb.y)}" stroke="url(#f${i})" stroke-width="${n2(w)}" opacity="${n2(al)}" fill="none"/>`);
      const u = .5, q = [(1 - u) * (1 - u) * A.x + 2 * (1 - u) * u * cx + u * u * Bb.x, (1 - u) * (1 - u) * A.y + 2 * (1 - u) * u * cy + u * u * Bb.y];
      threads.push(`<circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="${l.sz ? 6 : 4}" fill="url(#${glowOf(A.szin)})" opacity=".9"/><circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="1.6" fill="#ffffff" opacity=".9"/>`);
    });
    // the bodies, far to near: the deep halo, the bright glow and a lit ball (the source's korong and golyo)
    glowOf('#ffffff');
    B.forEach((b, i) => {
      const a = fog(b.z || 1000); if (a <= .01) return;
      const c1 = hex(b.szin), c2 = hex(b.szin2), r = b.r;
      defs.push(`<radialGradient id="g${i}" cx=".33" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="${c1}"/><stop offset="1" stop-color="${mixHex(c1, '#000000', .8)}"/></radialGradient>`);
      const name = xml(b.nev || '') + (b.ext ? ' · .' + xml(b.ext) : '');
      body.push(`<g id="${xml(String(b.id || 'b' + i))}" data-forma="${xml(b.forma || '')}" opacity="${n2(a)}"><title>${name}</title>` +
        `<circle cx="${n2(b.x)}" cy="${n2(b.y)}" r="${n2(r * 2.1)}" fill="url(#${glowOf(c2)})" opacity=".42"/>` +
        `<circle cx="${n2(b.x)}" cy="${n2(b.y)}" r="${n2(r * 1.15)}" fill="url(#${glowOf(c1)})" opacity=".85"/>` +
        `<circle cx="${n2(b.x)}" cy="${n2(b.y)}" r="${n2(r * .34)}" fill="url(#g${i})"/>` +
        `<circle cx="${n2(b.x)}" cy="${n2(b.y)}" r="${n2(r * .5)}" fill="url(#kffffff)" opacity=".35"/></g>`);
    });
    // a chosen theme (opts.look: { id, hue, saturate, curtains }) turns the whole space, as the page's CSS filter does,
    // and lays its curtains over it; without one the picture is the Original
    const L = opts.look && isFinite(opts.look.hue) ? opts.look : null;
    let open = '', close = '', sky = '';
    if (L) {
      defs.push(`<filter id="tema" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="hueRotate" values="${n2(L.hue)}"/><feColorMatrix type="saturate" values="${n2(L.saturate == null ? 1 : L.saturate)}"/></filter>`,
        '<filter id="fenyBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="42"/></filter>');
      open = `<g id="tema-${xml(String(L.id || 'tema'))}" filter="url(#tema)">`; close = '</g>';
      sky = '<g id="feny" style="mix-blend-mode:screen" filter="url(#fenyBlur)">' + (L.curtains || []).map((k, i) => {
        const w = Math.max(.05, +k.w || .25) * W, h = H * .78, top = -H * .12;
        defs.push(`<linearGradient id="fg${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hex(k.color)}" stop-opacity="0"/><stop offset=".38" stop-color="${hex(k.color)}"/><stop offset="1" stop-color="${hex(k.color)}" stop-opacity="0"/></linearGradient>`);
        return `<ellipse cx="${n2((+k.x || .5) * W)}" cy="${n2(top + h / 2)}" rx="${n2(w / 2)}" ry="${n2(h / 2)}" fill="url(#fg${i})" opacity="${n2(+k.a || .1)}"/>`;
      }).join('') + '</g>';
    }
    const title = xml(opts.title || 'MindSpace'), when = new Date(opts.now || Date.now()).toISOString().slice(0, 16).replace('T', ' ');
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<title>${title} · ${when}</title>
<desc>${B.length} ötlet a térben. Helyek, méretek, színek és fonalak a pillanatból; a csillagok és a köd a forrás színeivel rajzolva.</desc>
<defs>${defs.join('')}</defs>
${open}<g id="hatter"><rect width="${W}" height="${H}" fill="#06050d"/><rect width="${W}" height="${H}" fill="url(#nebA)"/><rect width="${W}" height="${H}" fill="url(#nebB)"/><rect width="${W}" height="${H}" fill="url(#nebC)"/></g>
<g id="csillagok" style="mix-blend-mode:screen">${stars.join('')}</g>
<g id="fonalak" style="mix-blend-mode:screen">${threads.join('')}</g>
<g id="testek" style="mix-blend-mode:screen">${body.join('\n')}</g>${close}${sky}
</svg>
`;
  }
  function mixHex(a, b, k) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), C = p(b); return '#' + A.map((v, i) => Math.round(v + (C[i] - v) * k).toString(16).padStart(2, '0')).join(''); }

  return { FORMAT, FORMATS, TEXT_KINDS, LIMIT, importFiles, exportAs, ideasIn, cleanIdea, human, sceneSVG };
});
