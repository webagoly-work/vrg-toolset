#!/usr/bin/env node
/* Szótár standalone: one self-contained HTML file that opens from file:// with no server.
     node PromptHarness/szotar/standalone.js [--out <file>]     default: PromptHarness/szotar/dist/szotar.html
   Three tabs: Szócikkek (the interactive dictionary of szotar.html: search, family chips, the same renderer from
   szotar-lib.js), Kezdő útmutató and Miért működnek (the two chapters of SZOTAR.md, rendered here from Markdown).
   Inline code in the chapters that names a Kokpit switch (`rule.scope`) links to its entry. Links to repo files become
   plain text: the file stands alone. No dependencies. */
'use strict';
const fs = require('fs'), path = require('path');
const S = require('./szotar-lib.js');

const HERE = __dirname;
const argv = process.argv.slice(2);
const OUT = path.resolve(argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : path.join(HERE, 'dist', 'szotar.html'));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A small Markdown renderer for SZOTAR.md's chapters: headings, paragraphs, lists (with wrapped lines), tables,
    bold, italic, inline code, links. `codeLink(code)` → an entry id or null. */
function markdown(md, codeLink) {
  const inline = (t) => {
    const codes = [];
    t = t.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    t = esc(t)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, label, href) => /^https?:/.test(href) ? '<a href="' + href + '" target="_blank" rel="noopener">' + label + '</a>' : label);
    return t.replace(/\u0000(\d+)\u0000/g, (m, i) => {
      const c = codes[+i], id = codeLink(c);
      return id ? '<a class="sz-ref" href="#' + esc(id) + '" data-entry="' + esc(id) + '"><code>' + esc(c) + '</code></a>' : '<code>' + esc(c) + '</code>';
    });
  };
  const lines = md.replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) { const n = Math.min(Math.max(m[1].length, 2), 5); out.push('<h' + n + '>' + inline(m[2]) + '</h' + n + '>'); i++; continue; }
    if (/^\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const body = rows.filter((r) => !/^\|[\s:|-]+\|$/.test(r));
      out.push('<table><thead><tr>' + cells(body[0]).map((c) => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>'
        + body.slice(1).map((r) => '<tr>' + cells(r).map((c) => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>');
      continue;
    }
    if ((m = /^(\s*)([-*]|\d+\.)\s+/.exec(l))) {
      const ordered = /\d/.test(m[2]);
      const items = [];
      while (i < lines.length && lines[i].trim()) {
        const x = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
        if (x) items.push(x[2]); else items[items.length - 1] += ' ' + lines[i].trim();
        i++;
      }
      out.push('<' + (ordered ? 'ol' : 'ul') + '>' + items.map((t) => '<li>' + inline(t) + '</li>').join('') + '</' + (ordered ? 'ol' : 'ul') + '>');
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\||\s*([-*]|\d+\.)\s)/.test(lines[i])) para.push(lines[i++].trim());
    out.push('<p>' + inline(para.join(' ')) + '</p>');
  }
  return out.join('\n');
}

function build() {
  const data = JSON.parse(fs.readFileSync(path.join(HERE, 'szotar.json'), 'utf8'));
  const errors = S.validate(data);
  if (errors.length) throw new Error('szotar.json: ' + errors[0]);
  const md = fs.readFileSync(path.join(HERE, 'SZOTAR.md'), 'utf8').replace(/\r/g, '');
  const cut = (from, to) => { const a = md.indexOf(from); const b = to ? md.indexOf(to, a + 1) : md.length; if (a < 0 || b < 0) throw new Error('SZOTAR.md: no "' + from + '"'); return md.slice(a, b); };
  const intro = md.slice(md.indexOf('\n') + 1, md.indexOf('\n## Kezdő útmutató'))
    .replace(/^\*A Kokpit \(PromptHarness\) szótára[\s\S]*?\*\n\n/, '');   // the "open it with serve.js" note does not apply here
  const guide = cut('## Kezdő útmutató', '\n## Miért működnek');
  const why = cut('## Miért működnek', '\n## Szócikkek');
  const byKokpit = new Map();
  for (const e of data.entries) for (const k of e.kokpit || []) if (!byKokpit.has(k)) byKokpit.set(k, e.id);
  const ids = new Set(data.entries.map((e) => e.id));
  const codeLink = (c) => byKokpit.get(c) || (ids.has(c) ? c : null);
  const chapters = { intro: markdown(intro, codeLink), guide: markdown(guide, codeLink), why: markdown(why, codeLink) };
  const lib = fs.readFileSync(path.join(HERE, 'szotar-lib.js'), 'utf8');
  const page = fs.readFileSync(path.join(HERE, 'szotar.html'), 'utf8');
  const css = /<style>([\s\S]*?)<\/style>/.exec(page)[1];
  const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
  const json = JSON.stringify(data).replace(/</g, '\\u003c');

  const html = `<!doctype html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(data.title || 'Szótár')}</title>
<style>${css}
  .tabs { display: flex; gap: 6px; margin: 0 0 8px; }
  .tab { background: var(--panel); color: var(--dim); border: 1px solid var(--line); border-radius: 6px; padding: 5px 12px; cursor: pointer; font: inherit; font-size: 14px; }
  .tab[aria-selected="true"] { color: var(--bg); background: var(--acc); border-color: var(--acc); }
  .view[hidden] { display: none; }
  #dict-bar[hidden] { display: none; }
  .doc { max-width: 980px; margin: 0 auto; padding: 10px 20px 60px; }
  .doc h2 { font-size: 22px; color: var(--acc); margin: 22px 0 8px; } .doc h3 { font-size: 18px; margin: 24px 0 6px; } .doc h4 { font-size: 16px; margin: 18px 0 4px; }
  .doc table { border-collapse: collapse; width: 100%; margin: 8px 0 12px; font-size: 14px; }
  .doc th, .doc td { border: 1px solid var(--line); padding: 6px 8px; vertical-align: top; text-align: left; }
  .doc th { background: var(--panel); color: var(--dim); font-weight: 600; }
  .doc li { margin: 3px 0; }
  .intro { background: var(--panel); border: 1px solid var(--line); border-radius: 6px; padding: 4px 16px; margin: 12px 0 4px; }
  .intro summary { cursor: pointer; color: var(--dim); padding: 6px 0; }
  a.sz-ref { text-decoration: none; } a.sz-ref code { border-bottom: 1px dotted var(--acc); }
  footer { color: var(--dim); font-size: 12px; text-align: center; padding: 20px; }
</style>
</head>
<body>
<header>
  <h1>${esc(data.title || 'Szótár')}</h1>
  <div class="tabs" role="tablist">
    <button class="tab" role="tab" data-view="dict">Szócikkek</button>
    <button class="tab" role="tab" data-view="guide">Kezdő útmutató</button>
    <button class="tab" role="tab" data-view="why">Miért működnek</button>
  </div>
  <div id="dict-bar">
    <div class="bar">
      <input id="q" type="search" placeholder="Keresés: szó, kapcsoló (pl. effort, rule.scope, BLUF)" autocomplete="off">
      <span id="count"></span>
    </div>
    <div class="bar" id="fams" style="margin-top:8px"></div>
  </div>
</header>
<section class="view" id="view-dict">
  <main>
    <details class="intro"><summary>Hogyan olvasd a szócikket</summary>${chapters.intro}</details>
    <div id="list"></div>
  </main>
</section>
<section class="view doc" id="view-guide" hidden>${chapters.guide}</section>
<section class="view doc" id="view-why" hidden>${chapters.why}</section>
<footer>Önálló változat, szerver nélkül. Forrás: PromptHarness/szotar (szotar.json, SZOTAR.md), ${esc(data.asOf || '')}.</footer>
<script id="sz-data" type="application/json">${json}</script>
<script>${safe(lib)}</script>
<script>
  'use strict';
  const S = window.VRGSzotar, data = JSON.parse(document.getElementById('sz-data').textContent);
  const list = document.getElementById('list'), q = document.getElementById('q'), fams = document.getElementById('fams'), count = document.getElementById('count');
  let family = '';
  function draw() {
    list.innerHTML = S.renderHtml(data, { q: q.value, family });
    count.textContent = list.querySelectorAll('.sz-entry').length + ' / ' + data.entries.length + ' szócikk';
    for (const b of fams.children) b.setAttribute('aria-pressed', String(b.dataset.family === family));
  }
  function chip(id, label) {
    const b = document.createElement('button'); b.className = 'chip'; b.dataset.family = id; b.textContent = label;
    b.addEventListener('click', () => { family = id; draw(); }); fams.appendChild(b);
  }
  chip('', 'Mind');
  for (const f of data.families) chip(f.id, (f.arm ? f.arm + ' ' : '') + f.hu);
  q.addEventListener('input', draw);
  draw();
  function view(v) {
    for (const t of document.querySelectorAll('.tab')) t.setAttribute('aria-selected', String(t.dataset.view === v));
    for (const s of document.querySelectorAll('.view')) s.hidden = s.id !== 'view-' + v;
    document.getElementById('dict-bar').hidden = v !== 'dict';
  }
  for (const t of document.querySelectorAll('.tab')) t.addEventListener('click', () => { view(t.dataset.view); history.replaceState(null, '', '#' + t.dataset.view); scrollTo(0, 0); });
  // a switch name in the guide jumps to its entry: clear the filters so it is shown
  function openEntry(id) {
    view('dict'); family = ''; q.value = ''; draw();
    const el = document.getElementById(id);
    if (el) { history.replaceState(null, '', '#' + id); el.scrollIntoView({ block: 'center' }); el.animate([{ outlineColor: '#3fd0ff' }, { outlineColor: 'transparent' }], 1600); }
  }
  document.addEventListener('click', (e) => { const a = e.target.closest('a.sz-ref'); if (a) { e.preventDefault(); openEntry(a.dataset.entry); } });
  const h = decodeURIComponent(location.hash.slice(1));
  if (h === 'guide' || h === 'why' || h === 'dict') view(h);
  else if (h && document.getElementById(h)) openEntry(h);
  else view('dict');
</script>
</body>
</html>
`;
  return { html, entries: data.entries.length, links: (chapters.guide + chapters.why + chapters.intro).split('class="sz-ref"').length - 1 };
}

if (require.main === module) {
  const r = build();
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, r.html);
  console.log('szotar standalone: ' + path.relative(process.cwd(), OUT) + '  ' + Math.round(Buffer.byteLength(r.html) / 1024) + ' KB, '
    + r.entries + ' entries, ' + r.links + ' switch links in the chapters');
}
module.exports = { build, markdown };
