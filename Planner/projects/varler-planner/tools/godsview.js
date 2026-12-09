#!/usr/bin/env node
// godsview.js — Planner 2.0, phase P3: the god's view.
//
// Reads docs/planner-2/census/census.json (P0) and the family reviews docs/planner-2/review/R*.md (P1/P2) and writes
// one self-contained page, docs/planner-2/godsview/index.html, with three zoom levels:
//   1. the VRG tools around the Planner,
//   2. the subsystem families with the data flows between them (module A reads a global of module B),
//   3. the modules of one family, with the review's findings and keep/merge/drop verdicts where they live.
// Every figure is regenerated on each run. No network, no libraries; the page opens from file://.
//
//   node tools/godsview.js            # writes docs/planner-2/godsview/index.html
//   node tools/godsview.js --out <file>
//
// Nothing in src/ is read except through the census, and nothing in src/ is changed.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const P2 = path.join(ROOT, 'docs', 'planner-2');

// The families of the P1 fork map (README §7). A module belongs to exactly one family.
const FAMILIES = [
  { id: 'R1', name: 'Core & model + Interaction', review: 'R1-core-model.md',
    mods: ['00-core', '00b-i18n', '01-schema', '02-state', '03-geometry', '11b-backup', '08-interaction'] },
  { id: 'R2', name: 'Workflow & wiring (in-app)', review: 'R2-wiring-ui.md',
    mods: ['08c-', '08d-', '08e-', '08f-', '08fz-', '08g-', '08h-', '08i-', '08ia-', '08j-', '08k-', '08l-', '08m-', '08n-',
      '08o-', '08oa-', '08ob-', '08oc-', '08od-', '08oe-', '08of-', '08og-', '08oh-'] },
  { id: 'R3', name: 'Wiring engine (tools/baseline)', review: 'R3-wiring-engine.md', engine: true, mods: [] },
  { id: 'R4', name: 'Electrical domain', review: 'R4-electrical.md',
    mods: ['05-totals', '05h-', '05i-', '05j-', '05k-', '05p-', '05q-', '05r-', '05s-', '05t-', '05u-', '05v-', '05w-', '05x-',
      '06a-', '06b-', '10-lamps', '10b-'] },
  { id: 'R5', name: 'Rendering, views, surface editors', review: 'R5-render-editors.md',
    mods: ['04-render', '05z-', '05zb-', '06c-', '06d-', '06e-', '05b-', '06-wall', '06f-', '07-plane'] },
  { id: 'R6', name: 'Command surface + links & devices', review: 'R6-command-surface.md',
    mods: ['05c-', '05cb-', '05d-', '05db-', '05dd-', '05e-', '09-', '11-controls', '11c-', '11s-', '11t-', '11u-', '12-', '13-',
      '05f-', '05g-', '07a-', '07b-', '07d-', '07e-', '08b-'] },
  { id: 'R7', name: 'Stack, cinema, sketch import', review: 'R7-stack-cinema-sketch.md',
    mods: ['05l-', '05m-', '05n-', '05o-', '08r-', '08ra-', '08rb-', '08s-', '08ca-', '08cb-', '08p-', '08q-', '05y-'] },
];

// Zoom 1: what sits around the Planner, and which family it meets (README §2, §4, §5; repo CLAUDE.md).
const TOOLS = [
  { id: 'sketcher', name: 'Sketcher (phone)', fam: 'R7', dir: 'in', what: 'survey sketch handed over to the Planner' },
  { id: 'mobile', name: 'VRG Mobile, phone link', fam: 'R6', dir: 'both', what: 'phone camera, gyro and remote control' },
  { id: 'cyd', name: 'CYD and gamepad', fam: 'R6', dir: 'in', what: 'hardware controllers; the future console board' },
  { id: 'mcp', name: 'Planner MCP (on hold)', fam: 'R6', dir: 'both', what: 'agents driving registered actions (P-4)' },
  { id: 'bridge', name: 'BRIDGE standards', fam: 'R7', dir: 'in', what: 'the layer stack, one layer per role' },
  { id: 'inventory', name: 'Inventory', fam: 'R4', dir: 'out', what: 'reads the device list; must share one taxonomy' },
  { id: 'kit', name: 'Workflow Kit, budget', fam: 'R3', dir: 'out', what: 'quantities and the money path' },
  { id: 'rajztar', name: 'Rajztár (drawings)', fam: 'R5', dir: 'out', what: 'sheets and views handed over (D11/D12)' },
  { id: 'archive', name: 'Archive, Kapu', fam: 'R5', dir: 'out', what: 'published pages and the access page' },
];

const SEV = ['blocker', 'major', 'minor'];

function cells(line) {
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return s.split(/(?<!\\)\|/).map(c => c.trim());
}

// Pull the §3 findings table and the §4 keep/merge/drop table out of a review written from review/TEMPLATE.md.
function parseReview(md) {
  const out = { findings: [], verdicts: [], redteam: null, title: null };
  const t = md.match(/^#\s+(.+)$/m); if (t) out.title = t[1].trim();
  const rt = md.match(/red-teamed:\s*([^\n*]+)/i); if (rt) out.redteam = rt[1].trim().replace(/[`*]+$/, '');
  let section = 0;
  for (const raw of md.split(/\r?\n/)) {
    const h = raw.match(/^##\s+(\d+)\./); if (h) { section = +h[1]; continue; }
    if (!raw.trim().startsWith('|') || /^\|\s*:?-{2,}/.test(raw.trim())) continue;
    const c = cells(raw);
    if (section === 3 && c.length >= 5 && /^R\d+-F\d+/i.test(c[0].replace(/[*`]/g, ''))) {
      const sc = c[2].toLowerCase();
      const sev = /withdrawn/.test(sc) ? 'withdrawn' : (sc.match(/blocker|major|minor/) || ['minor'])[0];
      const evidence = c.slice(4).join(' | ');
      // full names (`06c-view-core.js:7`, `plan.js:66`) and the short module numbers (`08d:124`), in the evidence
      // and in the finding's own text (some reviews write "as cited")
      const hay = c[3] + ' ' + evidence;
      const full = [...hay.matchAll(/([\w./-]+\.js)\b/g)].map(m => path.basename(m[1]));
      const short = [...hay.matchAll(/(?<![\w.-])(\d\d[a-z]{0,2}):\d/g)].map(m => m[1] + '-');
      const files = [...new Set([...full, ...short])];
      out.findings.push({ id: c[0].replace(/[*`]/g, ''), principle: c[1], severity: sev, text: c[3], evidence, files });
    } else if (section === 4 && c.length >= 3 && !/^part$/i.test(c[0])) {
      const v = (c[1].toLowerCase().match(/keep|merge|drop|rewrite|split/) || [c[1].toLowerCase()])[0];
      out.verdicts.push({ part: c[0], verdict: v, why: c[2], where: c[3] || '' });
    }
  }
  return out;
}

function familyOf(file) {
  // a prefix ending in '-' is a module number ('08o-' is not '08oa-'); a longer prefix names the file
  const hits = FAMILIES.filter(f => f.mods.some(p => file.startsWith(p)));
  return hits.length === 1 ? hits[0].id : null;
}

function engineFiles(root) {
  const dir = path.join(root, 'tools', 'baseline');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().map(f => ({
    file: 'baseline/' + f, lines: fs.readFileSync(path.join(dir, f), 'utf8').split('\n').length - 1,
    purpose: 'wiring engine (tools/baseline)', fanIn: 0, fanOut: 0, writes: [], actions: 0, specs: 0,
  }));
}

function buildModel(census, reviews, engine) {
  const fams = FAMILIES.map(f => ({ id: f.id, name: f.name, modules: [], lines: 0, actions: 0, writes: [],
    findings: [], verdicts: [], redteam: null, reviewed: false }));
  const byId = Object.fromEntries(fams.map(f => [f.id, f]));
  const unassigned = [];
  const modFam = {};
  for (const m of census.modules) {
    const fid = familyOf(m.file);
    if (!fid) { unassigned.push(m.file); continue; }
    modFam[m.file] = fid;
    const f = byId[fid];
    f.modules.push({ file: m.file, lines: m.lines, purpose: m.purpose || '', fanIn: m.fanIn, fanOut: m.fanOut,
      writes: m.writes || [], actions: (m.actions || []).length, specs: (m.specs || []).length, findings: [] });
  }
  for (const e of engine) byId.R3.modules.push({ ...e, findings: [] });
  // data flows between families: A reads B's globals → an edge A → B weighted by the names read
  const flows = {};
  for (const m of census.modules) {
    const a = modFam[m.file]; if (!a) continue;
    for (const u of m.uses || []) {
      const b = modFam[u.file]; if (!b || a === b) continue;
      const k = a + '>' + b; flows[k] = (flows[k] || 0) + (u.names || []).length;
    }
  }
  // the engine enters the build through 08fz and is called from the R2 modules
  if (engine.length) flows['R2>R3'] = Math.max(flows['R2>R3'] || 0, 1);
  for (const f of fams) {
    f.lines = f.modules.reduce((s, m) => s + m.lines, 0);
    f.actions = f.modules.reduce((s, m) => s + m.actions, 0);
    f.writes = [...new Set(f.modules.flatMap(m => m.writes))].sort();
    const r = reviews[f.id];
    if (r) {
      f.reviewed = true; f.findings = r.findings; f.verdicts = r.verdicts; f.redteam = r.redteam;
      for (const fd of r.findings) for (const file of fd.files) {
        // a finding may cite a module of another family: it is shown in its own family's table, and on the module
        // only when the module belongs to that family
        const m = f.modules.find(x => x.file === file || x.file === 'baseline/' + file || (file.endsWith('-') && x.file.startsWith(file)));
        if (m && !m.findings.includes(fd.id)) m.findings.push(fd.id);
      }
    }
  }
  const allFindings = fams.flatMap(f => f.findings);
  const tally = Object.fromEntries(SEV.map(s => [s, allFindings.filter(x => x.severity === s).length]));
  const writers = {};
  for (const m of census.modules) for (const c of m.writes || []) (writers[c] = writers[c] || []).push(m.file);
  return { commit: census.commit, made: census.made, totals: census.totals, actionKinds: kinds(census.actions || []),
    families: fams, flows: Object.entries(flows).map(([k, w]) => ({ from: k.split('>')[0], to: k.split('>')[1], w })),
    tools: TOOLS, tally, writers, unassigned, engineLines: engine.reduce((s, e) => s + e.lines, 0) };
}

function kinds(actions) {
  const k = {}; for (const a of actions) k[a.kind] = (k[a.kind] || 0) + 1; return k;
}

function readReviews(dir) {
  const out = {};
  for (const f of FAMILIES) {
    const p = path.join(dir, f.review);
    if (fs.existsSync(p)) out[f.id] = parseReview(fs.readFileSync(p, 'utf8'));
  }
  return out;
}

function renderHtml(model) {
  const json = JSON.stringify(model).replace(/</g, '\\u003c');
  const tpl = fs.readFileSync(path.join(P2, 'godsview', 'template.html'), 'utf8');
  return tpl.replace('/*__MODEL__*/null', () => json);   // a function: review text may hold $& or $'
}

function main(argv) {
  const out = argv.includes('--out') ? path.resolve(argv[argv.indexOf('--out') + 1]) : path.join(P2, 'godsview', 'index.html');
  const census = JSON.parse(fs.readFileSync(path.join(P2, 'census', 'census.json'), 'utf8'));
  if (census.format !== 'planner-census') throw new Error('not a planner-census file: ' + census.format);
  const model = buildModel(census, readReviews(path.join(P2, 'review')), engineFiles(ROOT));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, renderHtml(model));
  const f = model.tally;
  console.log(`godsview: ${model.families.length} families, ${census.modules.length} modules + ${model.families[2].modules.length} engine files,`
    + ` findings ${f.blocker} blocker / ${f.major} major / ${f.minor} minor -> ${path.relative(ROOT, out)}`);
  if (model.unassigned.length) console.log('unassigned modules: ' + model.unassigned.join(', '));
}

module.exports = { FAMILIES, TOOLS, parseReview, familyOf, buildModel, renderHtml };
if (require.main === module) main(process.argv.slice(2));
