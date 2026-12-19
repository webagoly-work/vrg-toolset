// szotar-lib.js — Szótár (the Kokpit's dictionary of prompt words, settings and powerwords): check and render szotar.json.
// Pure functions, no DOM, no I/O; node (build.js, the test) and the page (szotar.html) share it.
//   const S = require('./szotar-lib.js')  |  window.VRGSzotar
//   S.validate(data, { kokpitIds }) → [error strings]   (empty = valid; kokpitIds = a Set of the Kokpit catalog's option ids)
//   S.entriesMarkdown(data)       → the entry chapter of SZOTAR.md (build.js writes it between the markers)
//   S.renderHtml(data, { q, family }) → the page's list as an HTML string (escaped), filtered by a search text and a family
//   S.search(data, q)             → the entries whose word, aka, what or when contains every word of q (case and accent folded)
// Format: { format: 'vrg-szotar', version: 1, levels, families, sources, entries }. A reader refuses any other format.
(function (root) {
  'use strict';
  const FORMAT = 'vrg-szotar', VERSION = 1;
  const REQUIRED = ['id', 'word', 'family', 'kind', 'what', 'when', 'example', 'strength', 'strengthNote', 'sideEffects', 'evidence'];
  const LISTS = ['aka', 'pairs', 'clashes', 'kokpit', 'sources'];

  const ids = list => new Set((list || []).map(x => x.id));

  function validate(data, opts) {
    const errs = [], o = opts || {};
    if (!data || typeof data !== 'object') return ['not an object'];
    if (data.format !== FORMAT) return ['format is ' + JSON.stringify(data.format) + ', expected ' + FORMAT];
    if (data.version !== VERSION) return ['version ' + data.version + ' is not readable (expected ' + VERSION + ')'];
    const lv = data.levels || {};
    const strengths = ids(lv.strength), evidence = ids(lv.evidence), kinds = ids(lv.kind), fams = ids(data.families), srcs = ids(data.sources);
    for (const [k, set] of [['levels.strength', strengths], ['levels.evidence', evidence], ['levels.kind', kinds], ['families', fams], ['sources', srcs]])
      if (!set.size) errs.push(k + ' is empty');
    const entries = Array.isArray(data.entries) ? data.entries : [];
    if (!entries.length) errs.push('no entries');
    const all = new Set(), words = new Map();
    for (const e of entries) {
      const at = e && e.id ? e.id : '(entry without id)';
      if (all.has(e.id)) errs.push(at + ': duplicate id');
      all.add(e.id);
      if (!/^sz\.[a-z]+\.[a-z0-9-]+$/.test(e.id || '')) errs.push(at + ': id must be sz.<family>.<slug>');
      else if (e.id.split('.')[1] !== { permission: 'perm', effort: 'effort', context: 'ctx', method: 'meth', verification: 'check', output: 'out', handoff: 'hand', codeword: 'code' }[e.family] && e.id.split('.')[1] !== e.family)
        errs.push(at + ': id prefix does not match family ' + e.family);
      for (const k of REQUIRED) if (typeof e[k] !== 'string' || !e[k].trim()) errs.push(at + ': missing ' + k);
      for (const k of LISTS) if (e[k] !== undefined && !Array.isArray(e[k])) errs.push(at + ': ' + k + ' must be a list');
      if (!(e.sources || []).length) errs.push(at + ': no source');
      if (e.family && !fams.has(e.family)) errs.push(at + ': unknown family ' + e.family);
      if (e.kind && !kinds.has(e.kind)) errs.push(at + ': unknown kind ' + e.kind);
      if (e.strength && !strengths.has(e.strength)) errs.push(at + ': unknown strength ' + e.strength);
      if (e.evidence && !evidence.has(e.evidence)) errs.push(at + ': unknown evidence ' + e.evidence);
      for (const s of e.sources || []) if (!srcs.has(s)) errs.push(at + ': unknown source ' + s);
      if (o.kokpitIds) for (const k of e.kokpit || []) if (!o.kokpitIds.has(k)) errs.push(at + ': no Kokpit switch ' + k);
      const w = fold(e.word || '');
      if (words.has(w)) errs.push(at + ': same word as ' + words.get(w));
      words.set(w, e.id);
    }
    for (const e of entries) for (const k of ['pairs', 'clashes']) for (const t of e[k] || []) {
      if (!all.has(t)) errs.push(e.id + ': ' + k + ' ' + t + ' not found');
      if (t === e.id) errs.push(e.id + ': ' + k + ' itself');
    }
    for (const e of entries) for (const t of e.pairs || []) if ((e.clashes || []).includes(t)) errs.push(e.id + ': ' + t + ' both pairs and clashes');
    for (const f of data.families || []) if (!entries.some(e => e.family === f.id)) errs.push('family ' + f.id + ' has no entry');
    return errs;
  }

  // ---- search
  const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function hay(e) { return fold([e.word, ...(e.aka || []), e.what, e.when, ...(e.kokpit || [])].join(' ')); }
  function search(data, q) {
    const words = fold(q || '').split(/\s+/).filter(Boolean);
    return (data.entries || []).filter(e => { const h = hay(e); return words.every(w => h.includes(w)); });
  }

  // ---- markdown (SZOTAR.md's entry chapter)
  const label = (list, id) => { const x = (list || []).find(y => y.id === id); return x ? (x.hu || x.id) : id; };
  const wordOf = (data, id) => { const e = (data.entries || []).find(x => x.id === id); return e ? e.word : id; };
  // markdown text: a bare <X> would be read as an HTML tag; escape it outside `code` spans only
  const t = s => String(s).split('`').map((p, i) => (i % 2 ? p : p.replace(/</g, '&lt;'))).join('`');
  const mdCell = s => t(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');

  function entriesMarkdown(data) {
    const lv = data.levels || {}, out = [];
    const count = (data.entries || []).length;
    out.push('*' + count + ' szócikk, ' + (data.families || []).length + ' családban. Generálta: `node PromptHarness/szotar/build.js` a `szotar.json`-ból; kézzel ne szerkeszd.*', '');
    out.push('| Család | Kar | Szócikkek |', '|---|---|---|');
    for (const f of data.families) {
      const es = data.entries.filter(e => e.family === f.id);
      out.push('| [' + f.hu + '](#' + anchor(f) + ') | ' + (f.arm || '') + ' | ' + es.map(e => mdCell(e.word)).join(' · ') + ' |');
    }
    out.push('');
    for (const f of data.families) {
      out.push('### ' + f.hu + ' (' + f.en + ')', '', t(f.about), '');
      for (const e of data.entries.filter(x => x.family === f.id)) {
        out.push('#### ' + t(e.word), '');
        const tags = ['**' + label(lv.strength, e.strength) + '**', label(lv.kind, e.kind), 'bizonyíték: ' + e.evidence];
        if ((e.kokpit || []).length) tags.push('Kokpit: ' + e.kokpit.map(k => '`' + k + '`').join(', '));
        out.push(tags.join(' · '), '');
        if ((e.aka || []).length) out.push('*Más néven:* ' + e.aka.map(a => '`' + a + '`').join(', '), '');
        out.push('- **Mit tesz:** ' + t(e.what));
        out.push('- **Mikor:** ' + t(e.when));
        out.push('- **Példa:** ' + (e.example.includes('\n') ? '\n\n  ```\n  ' + e.example.split('\n').join('\n  ') + '\n  ```' : '`' + e.example.replace(/`/g, "'") + '`'));
        out.push('- **Erősség:** ' + t(e.strengthNote));
        out.push('- **Mellékhatás:** ' + t(e.sideEffects));
        if ((e.pairs || []).length) out.push('- **Párja:** ' + e.pairs.map(x => t(wordOf(data, x))).join(', '));
        if ((e.clashes || []).length) out.push('- **Ütközik:** ' + e.clashes.map(x => t(wordOf(data, x))).join(', '));
        out.push('- **Forrás:** ' + e.sources.map(s => '`' + s + '`').join(', '), '');
      }
    }
    out.push('### Források', '', '| id | Mi ez | Hol |', '|---|---|---|');
    for (const s of data.sources) out.push('| `' + s.id + '` | ' + mdCell(s.title) + ' | ' + (s.path ? '`' + (s.repo && s.repo !== 'webagoly-work/vrg-toolset' ? s.repo + ': ' : '') + s.path + '`' + (s.ref ? ' (' + s.ref + ')' : '') : s.repo) + ' |');
    return out.join('\n') + '\n';
  }
  function anchor(f) { return fold(f.hu + ' ' + f.en).replace(/[^a-z0-9 -]/g, '').trim().replace(/\s+/g, '-'); }

  // ---- html (the page's list)
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function renderHtml(data, opts) {
    const o = opts || {}, lv = data.levels || {};
    let list = o.q ? search(data, o.q) : data.entries.slice();
    if (o.family) list = list.filter(e => e.family === o.family);
    if (!list.length) return '<p class="sz-empty">Nincs találat.</p>';
    const out = [];
    for (const f of data.families) {
      const es = list.filter(e => e.family === f.id);
      if (!es.length) continue;
      out.push('<section class="sz-fam" data-family="' + esc(f.id) + '"><h2>' + esc(f.hu) + ' <small>' + esc(f.en) + (f.arm ? ' · ' + esc(f.arm) : '') + '</small></h2><p class="sz-about">' + esc(f.about) + '</p>');
      for (const e of es) {
        const rel = k => (e[k] || []).map(id => '<a href="#' + esc(id) + '">' + esc(wordOf(data, id)) + '</a>').join(', ');
        out.push('<article class="sz-entry" id="' + esc(e.id) + '" data-strength="' + esc(e.strength) + '">'
          + '<h3>' + esc(e.word) + ' <span class="sz-badge sz-' + esc(e.strength) + '">' + esc(label(lv.strength, e.strength)) + '</span>'
          + '<span class="sz-kind">' + esc(label(lv.kind, e.kind)) + '</span><span class="sz-ev">' + esc(e.evidence) + '</span></h3>'
          + ((e.aka || []).length ? '<p class="sz-aka">' + e.aka.map(a => '<code>' + esc(a) + '</code>').join(' ') + '</p>' : '')
          + '<dl><dt>Mit tesz</dt><dd>' + esc(e.what) + '</dd><dt>Mikor</dt><dd>' + esc(e.when) + '</dd>'
          + '<dt>Példa</dt><dd><pre>' + esc(e.example) + '</pre></dd><dt>Erősség</dt><dd>' + esc(e.strengthNote) + '</dd>'
          + '<dt>Mellékhatás</dt><dd>' + esc(e.sideEffects) + '</dd>'
          + ((e.pairs || []).length ? '<dt>Párja</dt><dd>' + rel('pairs') + '</dd>' : '')
          + ((e.clashes || []).length ? '<dt>Ütközik</dt><dd>' + rel('clashes') + '</dd>' : '')
          + ((e.kokpit || []).length ? '<dt>Kokpit</dt><dd>' + e.kokpit.map(k => '<code>' + esc(k) + '</code>').join(' ') + '</dd>' : '')
          + '<dt>Forrás</dt><dd>' + e.sources.map(s => '<code title="' + esc((data.sources.find(x => x.id === s) || {}).title) + '">' + esc(s) + '</code>').join(' ') + '</dd></dl></article>');
      }
      out.push('</section>');
    }
    return out.join('\n');
  }

  const S = { FORMAT, VERSION, validate, search, entriesMarkdown, renderHtml, fold, esc };
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
  if (root) root.VRGSzotar = S;
})(typeof window !== 'undefined' ? window : null);
