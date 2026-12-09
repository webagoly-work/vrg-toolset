#!/usr/bin/env node
// census.js — Planner 2.0, phase P0: a factual, repeatable map of the Planner as it is.
//
// Static half (no build needed): every module in build order with its size, its top-level names,
// which other modules it reads (a global of module B named in module A = an edge A → B), which
// model collections it writes, and its tests (a spec that names one of its globals).
// Live half (needs dist/ and jsdom): the action registry booted in jsdom, each action mapped to
// the module that declares it and classified from its code (dialog / pointer tool / confirm /
// download / plain), as the Planner MCP pack's census did on 2026-10-19.
//
//   node tools/census.js                 # writes docs/planner-2/census/census.json + CENSUS.md
//   node tools/census.js --no-live       # static half only
//   node tools/census.js --out <dir>
//
// The JSON opens {format:'planner-census', version:1} (repo CLAUDE.md, "File formats"). Nothing in
// src/ is changed. Heuristics are labelled as such in the report; the numbers are counts, not
// judgements — the judgements belong to the P1 review and the P2 red team.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const TESTS = path.join(ROOT, 'tests');
const argv = process.argv.slice(2);
const OUT = path.resolve(argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : path.join(ROOT, 'docs', 'planner-2', 'census'));
const LIVE = !argv.includes('--no-live');

const MODULE_RE = /^\d\d[a-z]{0,2}-.*\.js$/;          // the rule build.js and check-globals.js apply
const files = fs.readdirSync(SRC).filter(f => MODULE_RE.test(f)).sort();
const DECL = [
  /^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/,
  /^class\s+([A-Za-z_$][\w$]*)/,
  /^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/,
];
const MORE = /,\s*([A-Za-z_$][\w$]*)\s*=(?!=)/g;

// strip comments and string contents so a name in a comment or a label is not counted as a use
function codeOnly(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1')
    .replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, '""');
}

// ---- static half ------------------------------------------------------------------------------
const mods = files.map(f => {
  const txt = fs.readFileSync(path.join(SRC, f), 'utf8');
  const names = [];
  txt.split(/\r?\n/).forEach(ln => {
    if (ln.length > 400) return;   // a minified vendored line (the QR encoder in 05f) starts at column 0 inside a class body
    for (const re of DECL) {
      const m = re.exec(ln); if (!m) continue;
      names.push(m[1]);
      const kind = /^(const|let|var)/.test(ln);
      if (kind && !/[{(\[]/.test(ln.slice(0, ln.indexOf('=')))) {
        const head = ln.split(';')[0]; let mm; MORE.lastIndex = 0;
        while ((mm = MORE.exec(head))) if (!/[{(\[]/.test(head.slice(0, mm.index))) names.push(mm[1]);
      }
      break;
    }
  });
  const head = (txt.match(/^\/\/ (\d\d[a-z]{0,2}-[\w.-]+) — (.*)$/m) || [])[2] || '';
  return { file: f, lines: txt.split(/\r?\n/).length, bytes: Buffer.byteLength(txt), names, purpose: head.trim(), code: codeOnly(txt) };
});

const owner = new Map();   // global name -> module file (first declaration wins, as at runtime the last does; duplicates are check-globals' job)
mods.forEach(m => m.names.forEach(n => { if (!owner.has(n)) owner.set(n, m.file); }));

// the model collections: data.<key> writes (push / splice / assignment / filter-reassign)
const UKEYS = ['cables', 'paths', 'devices', 'notes', 'measures', 'openings', 'floors', 'objects', 'roofs', 'wallNotes', 'circuits', 'marks', 'traces', 'runs'];
const writeRe = k => new RegExp(`\\bdata\\.${k}\\s*(?:\\.(?:push|splice|unshift|pop|shift|sort|reverse)\\s*\\(|=(?!=))`, 'g');
const readRe = k => new RegExp(`\\bdata\\.${k}\\b`, 'g');

// one- and two-letter globals (a top-level `c`, `S`, `$`) collide with every local of that name, so they cannot be
// traced by name; they are listed as a finding of their own instead of being counted as edges (`$` and `t`, the DOM
// and i18n helpers, are real hubs and stay counted)
const SHORT = new Set([...owner.keys()].filter(n => n.length <= 2 && n !== '$' && n !== 't'));
const tokenRe = /[A-Za-z_$][\w$]*/g;
for (const m of mods) {
  const uses = new Map();
  let t; tokenRe.lastIndex = 0;
  const own = new Set(m.names);
  while ((t = tokenRe.exec(m.code))) {
    const n = t[0], o = owner.get(n);
    if (!o || o === m.file || own.has(n) || SHORT.has(n)) continue;
    if (m.code[t.index - 1] === '.') continue;                 // obj.name is a property, not the global
    if (!uses.has(o)) uses.set(o, new Set());
    uses.get(o).add(n);
  }
  m.uses = [...uses.entries()].map(([file, s]) => ({ file, names: [...s].sort() })).sort((a, b) => b.names.length - a.names.length);
  m.writes = UKEYS.filter(k => (m.code.match(writeRe(k)) || []).length);
  m.reads = UKEYS.filter(k => (m.code.match(readRe(k)) || []).length);
}
for (const m of mods) m.usedBy = mods.filter(x => x.uses.some(u => u.file === m.file)).map(x => x.file);

// tests: a spec names a global → it exercises that module (heuristic: name boundaries, ≥ 4 chars)
const specs = fs.readdirSync(TESTS).filter(f => /^spec-.*\.js$/.test(f)).sort();
const specCode = Object.fromEntries(specs.map(f => [f, codeOnly(fs.readFileSync(path.join(TESTS, f), 'utf8')).replace(/""/g, ' ') + ' ' + fs.readFileSync(path.join(TESTS, f), 'utf8')]));
for (const m of mods) {
  const ns = m.names.filter(n => n.length >= 4);
  m.specs = specs.filter(f => ns.some(n => new RegExp(`\\b${n.replace(/\$/g, '\\$')}\\b`).test(specCode[f])));
}

// ---- live half ---------------------------------------------------------------------------------
async function live() {
  let JSDOM;
  try { ({ JSDOM } = require('jsdom')); } catch { return { skipped: 'jsdom not installed (npm ci)' }; }
  const dist = path.join(ROOT, 'dist', 'varler_planner.html');
  if (!fs.existsSync(dist)) return { skipped: 'no dist/varler_planner.html (node build.js)' };
  const { VirtualConsole } = require('jsdom');
  const vc = new VirtualConsole();                                      // page noise stays out of the report
  const dom = new JSDOM(fs.readFileSync(dist, 'utf8'), { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/', virtualConsole: vc });
  const w = dom.window;
  await new Promise(r => setTimeout(r, 400));
  w.confirm = () => true; w.alert = () => {}; w.prompt = () => null;
  try { w.hardResetWorkspace(); } catch { /* an empty plan is what the census wants anyway */ }
  const ctx = w.actionCtx();
  const srcText = Object.fromEntries(mods.map(m => [m.file, fs.readFileSync(path.join(SRC, m.file), 'utf8')]));
  const rows = w.eval('ACTIONS').map(a => {
    const run = String(a.run || '');
    const idq = new RegExp(`id\\s*:\\s*['"]${a.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`);
    // an id built in a loop ('mode.'+k) is traced by its literal prefix
    const pre = a.id.includes('.') ? a.id.slice(0, a.id.lastIndexOf('.') + 1) : null;
    const preq = pre && new RegExp(`['"\`]${pre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`$]`);
    const file = (mods.find(m => idq.test(srcText[m.file])) || mods.find(m => preq && /registerActions?\s*\(/.test(srcText[m.file]) && preq.test(srcText[m.file])) || {}).file || null;
    const kind = /openModal\s*\(|\bmodal\w*\s*\(/.test(run) ? 'dialog'
      : /ToolStart\s*\(|setMode\s*\(|toolStart\s*\(|rbPick\s*\(|opnTool\s*\(/.test(run) ? 'tool'
      : /\bconfirm\s*\(/.test(run) ? 'confirm'
      : /download\s*\(|svgToPng\s*\(|Export\w*\s*\(|export\w*\s*\(/i.test(run) ? 'file'
      : /\.click\s*\(\s*\)/.test(run) ? 'button'
      : 'plain';
    let enabled; try { enabled = w.actionEnabled(a, ctx); } catch { enabled = false; }
    return { id: a.id, label: a.label || '', group: a.group || '', file, kind, need: !!a.need, keys: a.keys ? String(a.keys) : '', enabled };
  });
  const out = { version: w.eval('typeof VERSION!=="undefined"?VERSION:null'), schema: w.eval('typeof SCHEMA_VERSION!=="undefined"?SCHEMA_VERSION:null'), actions: rows };
  w.close();
  return out;
}

// ---- report ------------------------------------------------------------------------------------
(async () => {
  const L = LIVE ? await live() : { skipped: '--no-live' };
  const actionsByFile = {};
  (L.actions || []).forEach(a => { (actionsByFile[a.file || '?'] = actionsByFile[a.file || '?'] || []).push(a); });
  const json = {
    format: 'planner-census', version: 1,
    made: new Date().toISOString(),
    commit: (() => { try { return require('child_process').execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { return null; } })(),
    planner: { version: L.version || null, schema: L.schema || null },
    shortGlobals: [...SHORT].map(n => ({ name: n, file: owner.get(n) })),
    totals: { modules: mods.length, lines: mods.reduce((s, m) => s + m.lines, 0), bytes: mods.reduce((s, m) => s + m.bytes, 0), globals: owner.size, specs: specs.length, actions: (L.actions || []).length },
    live: L.skipped ? { skipped: L.skipped } : { ok: true },
    modules: mods.map(m => ({ file: m.file, purpose: m.purpose, lines: m.lines, bytes: m.bytes, globals: m.names.length, names: m.names,
      fanOut: m.uses.length, fanIn: m.usedBy.length, uses: m.uses, usedBy: m.usedBy, writes: m.writes, reads: m.reads, specs: m.specs,
      actions: (actionsByFile[m.file] || []).map(a => a.id) })),
    actions: L.actions || [],
  };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'census.json'), JSON.stringify(json, null, 1) + '\n');

  // the markdown digest: what a reader needs on one page
  const T = json.totals, md = [];
  const kinds = {}; json.actions.forEach(a => { kinds[a.kind] = (kinds[a.kind] || 0) + 1; });
  md.push('# Planner census (P0)', '',
    `*Made by \`node tools/census.js\` at commit \`${json.commit}\`, ${json.made.slice(0, 10)}. Facts and counts only; the`,
    `heuristics are named where they are used. Regenerate it rather than editing it.*`, '',
    `**${T.modules} modules · ${T.lines.toLocaleString('en')} lines · ${(T.bytes / 1024 / 1024).toFixed(2)} MB of source · ${T.globals} top-level names in one shared scope · ${T.specs} specs · ${T.actions} registered actions**`,
    `(Planner ${json.planner.version || '?'}, schema ${json.planner.schema || '?'})`, '');
  if (json.actions.length) {
    md.push('## Actions by kind (heuristic over each `run`\'s code)', '', '| kind | count | meaning |', '|---|---|---|');
    const mean = { plain: 'runs straight through', tool: 'starts a pointer tool or mode', dialog: 'opens a dialog', confirm: 'asks confirm()', file: 'ends in a download / export', button: 'clicks a DOM button' };
    Object.entries(kinds).sort((a, b) => b[1] - a[1]).forEach(([k, n]) => md.push(`| ${k} | ${n} | ${mean[k] || ''} |`));
    md.push('', `${json.actions.filter(a => a.need).length} actions need a selection first; ${json.actions.filter(a => !a.file).length} could not be traced to a module.`, '');
  }
  if (json.shortGlobals.length) md.push(`## One- and two-letter globals (${json.shortGlobals.length})`, '',
    'Each shares the one scope with every local of the same name; a missing `let` anywhere writes to it.', '',
    ...json.shortGlobals.map(g => `- \`${g.name}\` in \`${g.file}\``), '');
  md.push('## Modules in build order', '', 'fan-in = how many modules read its globals · fan-out = how many it reads · writes = model collections it changes', '',
    '| module | lines | globals | fan-in | fan-out | actions | specs | writes |', '|---|---:|---:|---:|---:|---:|---:|---|');
  json.modules.forEach(m => md.push(`| \`${m.file}\` | ${m.lines} | ${m.globals} | ${m.fanIn} | ${m.fanOut} | ${m.actions.length} | ${m.specs.length} | ${m.writes.join(', ')} |`));
  const byIn = [...json.modules].sort((a, b) => b.fanIn - a.fanIn).slice(0, 12);
  const byLines = [...json.modules].sort((a, b) => b.lines - a.lines).slice(0, 12);
  const writers = UKEYS.map(k => [k, json.modules.filter(m => m.writes.includes(k)).map(m => m.file)]);
  const untested = json.modules.filter(m => !m.specs.length && m.lines > 60);
  md.push('', '## Hubs: the most-read modules', '', ...byIn.map(m => `- \`${m.file}\` — read by ${m.fanIn} modules (${m.purpose || 'no header line'})`));
  md.push('', '## The largest modules', '', ...byLines.map(m => `- \`${m.file}\` — ${m.lines} lines, ${m.globals} globals`));
  md.push('', '## Who writes the model', '', 'A collection written from many modules has no single owner: every writer must keep its invariants.', '',
    '| collection | writers | modules |', '|---|---:|---|', ...writers.map(([k, w]) => `| \`${k}\` | ${w.length} | ${w.map(f => f.replace(/\.js$/, '')).join(', ')} |`));
  md.push('', `## Modules over 60 lines that no spec names (${untested.length})`, '',
    '*Heuristic: a spec counts for a module when it names one of the module\'s globals of 4+ characters.*', '',
    ...untested.map(m => `- \`${m.file}\` (${m.lines} lines)`), '');
  fs.writeFileSync(path.join(OUT, 'CENSUS.md'), md.join('\n'));
  process.stdout.write(`census: ${T.modules} modules, ${T.lines} lines, ${T.globals} globals, ${T.specs} specs, ${T.actions} actions -> ${path.relative(process.cwd(), OUT)}\n`);
})().catch(e => { console.error(e.stack || e); process.exit(1); });
