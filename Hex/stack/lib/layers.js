// Hex Stack (from the VRG Stack): one adapter per layer. Each reads its own source as it is and returns
//   { nodes: [{ id, kind, title, brief, t, state, own: [keys], text, extra }], edges: [{ a, b, rel }] }
// Adapters never write to a source. Node ids are "<layer code>:<local id>" and stay stable
// as long as the source's own ids do.
'use strict';

const C = require('./common');
const { read, exists, git, clip, day, fold, normPath, REPO, NOTES, MEMORY, CLAUDE_HOME, FULL, fs, path } = C;

/* Rows like "f12" in a mindmap source are only unique inside that source, so ids get the layer code. */
const node = (L, id, o) => Object.assign({ id: `${L}:${id}`, own: [], text: '', state: '', t: '', brief: '' }, o);
const fresh = mod => { delete require.cache[require.resolve(mod)]; return require(mod); };
const frontmatter = s => {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(s); const o = {};
  if (m) for (const l of m[1].split(/\r?\n/)) { const k = /^(\w+):\s*(.*)$/.exec(l); if (k) o[k[1]] = k[2].replace(/^["']|["']$/g, ''); }
  return o;
};
const firstPara = s => clip(s.replace(/^---[\s\S]*?---/, '').replace(/^#.*$/gm, '').replace(/^>.*$/gm, '').trim().split(/\r?\n\s*\r?\n/)[0] || '', 260);
const heading = (s, fb) => (/^#\s+(.+)$/m.exec(s) || [])[1] || fb;

/* ============================================================ F · Featured (top: what the user touches) */
function featured() {
  const src = fresh(NOTES + '/features/features.json');
  const tierName = { 1: 'in use', 2: 'built', 3: 'in development', 4: 'planned', 5: 'idea' };
  const nodes = [], edges = [];
  for (const f of src.features) {
    nodes.push(node('F', f.id, {
      kind: f.kind, title: f.title, brief: f.brief, state: tierName[f.tier] || '', tier: f.tier, lane: f.lane,
      own: ['ft:' + f.id], text: [f.title, f.brief, f.open, f.next].join(' \n'),
      extra: { open: f.open, next: f.next },
    }));
    for (const l of f.links || []) edges.push({ a: 'F:' + f.id, b: 'F:' + l.to, rel: l.kind });
  }
  return { nodes, edges, lanes: src.lanes };
}

/* ============================================================ I · Ideas (why things exist, on a time axis) */
function ideas() {
  const kept = REPO + '/Otletter/timeline/data.js';                  // kept up to date in the repo; the notes' copy stopped on 2026-11-02
  const src = fresh(exists(kept) ? kept : NOTES + '/idea-timeline/data.js');
  const type = { B: 'built', D: 'document', I: 'inferred', X: 'dormant', Q: 'question' };
  const nodes = src.NODES.map(([id, lane, date, ty, title, brief, evidence, fate]) => node('I', id, {
    kind: type[ty] || ty, title, brief, t: date.replace('~', ''), lane, state: fate ? clip(fate, 80) : '',
    text: [title, brief, evidence, fate].join(' \n'), extra: { evidence, inferredDate: date.startsWith('~') },
  }));
  const edges = src.LINKS.map(([a, b, rel, inf]) => ({ a: 'I:' + a, b: 'I:' + b, rel: rel + (inf ? '?' : '') }));
  return { nodes, edges };
}

/* ============================================================ Q · Decisions (questions asked, answers given) */
// Decision files differ in shape, so this reads them loosely: every "<NS>-Qn" or a bold local
// "Qn" at the start of a line is one decision; it counts as answered when its own text block
// carries "= X", "Answered", "Válasz" or a struck-through option. Marked ≈ until a file
// declares its namespace explicitly (see LAYERS.md, Q layer).
const DECISION_FILES_EXTRA = [
  FULL + '/Varler_Workflow_Kit/DECISIONS_L1-L18.md',
];
const NS_BY_FILE = [ // a local "Q01" in these files belongs to this namespace
  [/docs\/hub\//, 'HUB'], [/docs\/solomon\//, 'SOL'], [/docs\/council\//, 'COUNCIL'], [/docs\/mobile\//, 'MOB'],
  [/docs\/city\//, 'CITY'], [/views\//, 'D-V'], [/round-2026-10-18/, 'R1018'], [/round-2026-10-22-villany/, 'R1022'],
  [/docs\/mcp\//, 'MCP'], [/BRIDGE/, 'BRIDGE'], [/Workflow_Kit/, 'KIT'], [/varler-planner\/docs\/DECISIONS/, 'PLN'],
];
// One decision file, parsed: shared by the Q adapter below and the write gateway (lib/edit.js), so a written answer is
// read back by exactly the rules that will read it on the next build.
const LEAD = /^[\s|>#*\-]+/;
function decisionIdOf(rest, ns) {
  let m;
  if ((m = /^([A-Z][A-Z0-9]{0,11}(?:-[A-Z0-9]{1,8}){0,2})-Q-?(\d{1,3})([a-z]?)\b/.exec(rest))) return { id: C.qid(m[1], m[2], m[3]), raw: m[0] };
  if ((m = /^D-V(\d+[a-z]?)-(\d+[a-z]?)\b/.exec(rest))) return { id: `D-V${m[1]}-${m[2]}`, raw: m[0] };
  if ((m = /^Q-?([A-Z]{0,2})(\d{1,3})([a-z]?)\b/.exec(rest))) return { id: `${ns}-Q${m[1]}${parseInt(m[2], 10)}${m[3]}`, raw: m[0] };
  if (ns === 'KIT' && (m = /^L-(\d{1,2})\b/.exec(rest))) return { id: `KIT-L${m[1]}`, raw: m[0] };
  return null;
}
function parseDecisionFile(txt, rel) {
  const ns = (NS_BY_FILE.find(([rx]) => rx.test(rel)) || [, 'X'])[1];
  const items = new Map();
  const lines = txt.split(/\r?\n/);
  const idOf = rest => { const r = decisionIdOf(rest, ns); return r ? r.id : null; };
  let section = ''; // "## Answered …" / "## Open …" headings decide for the items under them
  lines.forEach((l, i) => {
    const h = /^#{1,3}\s+(.*)$/.exec(l);
    if (h && !idOf(h[1].replace(/^\*\*/, ''))) { section = /answer|válasz|decided|döntött/i.test(h[1]) ? 'answered' : /\bopen\b|nyitott|held open|waiting/i.test(h[1]) ? 'open' : section; return; }
    const id = idOf(l.replace(LEAD, '')); if (!id) return;
    // the item's own text: up to the next item or heading, at most 8 lines
    let end = i + 1; while (end < lines.length && end < i + 8 && !/^#{1,3}\s/.test(lines[end]) && !idOf(lines[end].replace(LEAD, ''))) end++;
    const block = lines.slice(i, end).join('\n');
    const own = /=\s*\**[A-F]\b|answered|válasz|döntés:|~~|\bchose\b|\bdecided\b|\|\s*\*\*[A-F]\b|^\|[^|]+\|\s*[A-F]\b/i.test(l + '\n' + block);
    const answered = section === 'open' ? /answered|=\s*\**[A-F]\b/i.test(l) : own || section === 'answered';
    const prev = items.get(id);
    const title = clip(l.replace(LEAD, '').replace(/\*\*/g, '').replace(/^\|/, '').replace(/\s*\|\s*/g, ' · '), 120);
    if (!prev) items.set(id, { id, line: i + 1, title, answered, block });
    else if (answered) prev.answered = true;
  });
  // answer tables: "| S1 | **B** | …" under an Answers heading answers Q-S1 / Q01 / Q-02
  section = '';
  lines.forEach(l => {
    const h = /^#{1,3}\s+(.*)$/.exec(l); if (h) { section = /answer|válasz/i.test(h[1]) ? 'answered' : ''; return; }
    if (section !== 'answered') return;
    const m = /^\|\s*\**(?:Q-?)?([A-Z]{0,2})-?(\d{1,3})([a-z]?)\**\s*\|\s*\**([A-F])\b/.exec(l); if (!m) return;
    const it = items.get(`${ns}-Q${m[1]}${parseInt(m[2], 10)}${m[3]}`); if (it) it.answered = true;
  });
  // a file-wide default ("Unanswered = A", "took every open question at its recommended answer")
  const byDefault = /unanswered\s*=\s*\**A|every open question at its recommended/i.test(txt);
  for (const it of items.values()) if (!it.answered && byDefault) it.byDefault = true;
  return { ns, items, lines };
}

function decisions(facts) {
  const files = facts.files.filter(f => /decisions/i.test(f) && /\.md$/.test(f)).concat(DECISION_FILES_EXTRA.filter(exists));
  const nodes = [], edges = [];
  for (const f of files) {
    const abs = f.includes(':') ? f : REPO + '/' + f;
    const rel = normPath(f);
    const txt = read(abs);
    const fileId = 'file.' + rel.replace(/[^\w]+/g, '_').slice(-60);
    const { ns, items } = parseDecisionFile(txt, rel);
    nodes.push(node('Q', fileId, {
      kind: 'decision-file', title: heading(txt, path.basename(rel)), brief: `${items.size} decisions in ${rel}`,
      own: ['p:' + rel], t: '', text: txt.slice(0, 1500), extra: { path: rel, ns },
    }));
    for (const it of items.values()) {
      const nid = 'Q:' + it.id;
      if (nodes.some(n => n.id === nid)) { edges.push({ a: 'Q:' + fileId, b: nid, rel: 'holds' }); continue; }
      nodes.push({ id: nid, kind: 'decision', title: it.id + ' — ' + clip(it.title.replace(/^[A-Z0-9\-]+\s*/, '').replace(/^[\s—:.·\-]+/, ''), 100),
        brief: clip(it.block, 240), state: it.answered ? 'answered' : it.byDefault ? 'default A' : 'open≈', own: ['q:' + it.id], t: '',
        text: it.block, extra: { path: rel, line: it.line } });
      edges.push({ a: 'Q:' + fileId, b: nid, rel: 'holds' });
    }
  }
  return { nodes, edges };
}

/* ============================================================ L · DevLog (the work process: lines + sessions) */
function devlog() {
  const { LANES, LINES, ASSIGN } = fresh(NOTES + '/devlog/lines.js');
  const sessions = fresh(NOTES + '/devlog/sessions.json');
  const nodes = [], edges = [];
  for (const l of LINES) {
    nodes.push(node('L', l.id, {
      kind: 'line', title: l.name, brief: l.brief, state: l.status, lane: l.lane, own: ['ln:' + l.id],
      text: [l.name, l.brief, (l.milestones || []).map(m => m.join(' ')).join('\n'), (l.remaining || []).join('\n'), l.nextStep, (l.notes || []).join('\n')].join('\n'),
      t: (l.milestones || []).length ? '2026-' + l.milestones[l.milestones.length - 1][0] : '',
      extra: { nextStep: l.nextStep, remaining: l.remaining || [], notes: l.notes || [], doc: `notes/devlog/lines/${l.id}.md` },
    }));
    if (l.from) edges.push({ a: 'L:' + l.from[0], b: 'L:' + l.id, rel: 'fork' });
    if (l.by) edges.push({ a: 'L:' + l.id, b: 'L:' + l.by[0], rel: l.status === 'overruled' ? 'overruled-by' : 'absorbed-by' });
    for (const [n] of l.next || []) edges.push({ a: 'L:' + l.id, b: 'L:' + n, rel: 'next' });
    for (const [n] of l.feeds || []) edges.push({ a: 'L:' + l.id, b: 'L:' + n, rel: 'feeds' });
  }
  const lineOf = s => { const a = ASSIGN[s.id.slice(0, 8)]; return Array.isArray(a) ? a.map(x => x[1]) : a ? [a] : []; };
  for (const s of sessions) {
    const sid = s.id.slice(0, 8);
    const prompts = s.prompts || [];
    const files = [...new Set(prompts.flatMap(p => p.files || []))];
    nodes.push(node('L', 's' + sid, {
      kind: 'session', title: s.title || s.aiTitle || sid, t: day(s.start),
      brief: clip(prompts[0] ? prompts[0].text : '', 220), state: `${prompts.length} prompts`,
      own: ['s:' + sid], text: [s.title, s.aiTitle, prompts.map(p => p.text + '\n' + (p.reply || '')).join('\n'), files.join('\n')].join('\n'),
      extra: { project: s.project, cwd: s.cwd, start: s.start, end: s.end, prompts: prompts.length, files: files.slice(0, 40), forkOf: s.forkOf },
    }));
    for (const ln of lineOf(s)) if (ln) edges.push({ a: 'L:s' + sid, b: 'L:' + ln, rel: 'on-line' });
    if (s.forkOf) edges.push({ a: 'L:s' + String(s.forkOf).slice(0, 8), b: 'L:s' + sid, rel: 'fork' });
  }
  return { nodes, edges, lanes: LANES };
}

/* ============================================================ A · Agentic backbone (what agents read and run on) */
function agentic(facts) {
  const nodes = [], edges = [];
  const add = (id, o) => { nodes.push(node('A', id, o)); return 'A:' + id; };
  // memory: one fact per file, [[links]] between them
  const mems = new Map();
  for (const d of MEMORY) if (exists(d)) for (const f of fs.readdirSync(d)) if (f.endsWith('.md') && f !== 'MEMORY.md') mems.set(f, d);
  for (const [f, MEM] of mems) {
    const txt = read(MEM + '/' + f); const fm = frontmatter(txt); const slug = f.replace(/\.md$/, '');
    const type = (/type:\s*(\w+)/.exec(txt) || [])[1] || 'memory';
    add('mem.' + slug, { kind: 'memory/' + type, title: slug, brief: clip(fm.description || firstPara(txt), 240), own: ['m:' + slug, 'p:' + MEM + '/' + f],
      t: day((/modified:\s*(\S+)/.exec(txt) || [])[1]), text: txt, extra: { path: MEM + '/' + f } });
  }
  const repoMd = (rx, kind, idp, ownKey) => facts.files.filter(f => rx.test(f)).forEach(f => {
    const txt = read(REPO + '/' + f); const base = path.basename(f, '.md'); const fm = frontmatter(txt);
    add(idp + base, { kind, title: fm.name || heading(txt, base), brief: clip(fm.description || firstPara(txt), 240),
      own: ['p:' + f].concat(ownKey ? [ownKey(base)] : []), text: txt, extra: { path: f } });
  });
  repoMd(/^\.claude\/agents\/[^/]+\.md$/, 'agent', 'agent.', b => 'ag:' + b);
  repoMd(/^docs\/hub\/agents\/[^/]+\.md$/, 'brief', 'brief.', b => 'br:' + b);
  repoMd(/^GO-[A-Z0-9]+\.md$/, 'codephrase (live)', 'go.', b => 'go:' + b.slice(3));
  repoMd(/^docs\/go-archive\/GO-[A-Z0-9]+\.md$/, 'codephrase (archived)', 'goarch.', b => 'go:' + b.slice(3).replace(/-\d{4}-\d\d-\d\d$/, ''));
  repoMd(/(^|\/)CLAUDE\.md$/, 'house rules (CLAUDE.md)', 'claude.', null);
  repoMd(/^docs\/council\/[^/]+\.md$/, 'council doc', 'council.', null);
  repoMd(/^docs\/workflow\/[^/]+\.md$/, 'workflow doc', 'wf.', null);
  // the agent tools: scripts that exist so a session spends fewer tokens or stays inside rules
  for (const t of ['vrg-ctx', 'brief-state', 'council-gate', 'standin', 'solomon', 'anonymise', 'check-start', 'divergence']) {
    const f = `tools/${t}.js`; if (!facts.paths.has(f)) continue;
    const txt = read(REPO + '/' + f);
    const doc = (txt.match(/^\/\/.*$/gm) || []).slice(0, 14).map(l => l.replace(/^\/\/\s?-*/, '')).join(' ');
    add('tool.' + t, { kind: 'agent tool', title: f, brief: clip(doc, 240), own: ['p:' + f], text: doc, extra: { path: f } });
  }
  // the Workflow Kit (outside the repo): its top documents
  const KIT = FULL + '/Varler_Workflow_Kit';
  if (exists(KIT)) for (const f of fs.readdirSync(KIT).filter(f => f.endsWith('.md'))) {
    const txt = read(KIT + '/' + f);
    add('kit.' + f.replace(/\.md$/, ''), { kind: 'workflow kit', title: 'Workflow Kit · ' + heading(txt, f), brief: firstPara(txt),
      own: ['p:' + KIT + '/' + f], text: txt, extra: { path: KIT + '/' + f } });
  }
  // scheduled tasks + skills
  const ST = CLAUDE_HOME + '/scheduled-tasks';
  if (exists(ST)) for (const d of fs.readdirSync(ST)) {
    const f = `${ST}/${d}/SKILL.md`; if (!exists(f)) continue; const txt = read(f); const fm = frontmatter(txt);
    add('sched.' + d, { kind: 'scheduled task', title: d, brief: clip(fm.description || firstPara(txt), 240), own: ['p:' + f], text: txt, extra: { path: f } });
  }
  // skills, plugins and custom slash commands (2026-11-25, so a /deep-research turn lands somewhere): the Claude home
  // and the repo's .claude. A skill owns sk:<name> (and sk:<plugin>:<name>), a plugin pl:<name>; a skill is part of its plugin.
  const findIn = (dir, test, depth, out = []) => {
    if (depth < 0 || !exists(dir)) return out;
    let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
    for (const e of ents) {
      const f = dir + '/' + e.name;
      if (e.isDirectory() && !e.isSymbolicLink() && !/^(node_modules|\.git)$/.test(e.name)) findIn(f, test, depth - 1, out);
      else if (e.isFile() && test(f)) out.push(f);
    }
    return out;
  };
  const seenSkill = new Set(), plugins = new Map(), manifests = new Map();
  // a plugin's name is in its manifest (.claude-plugin/plugin.json) above the skills folder; synced plugins sit in id-named folders
  const pluginName = (dir, fallback) => {
    if (manifests.has(dir)) return manifests.get(dir);
    let name = fallback;
    for (let d = dir, i = 0; i < 3 && d.includes('/'); i++, d = d.slice(0, d.lastIndexOf('/'))) {
      const m = d + '/.claude-plugin/plugin.json';
      if (exists(m)) { try { name = JSON.parse(read(m)).name || name; } catch { /* a broken manifest keeps the folder name */ } break; }
    }
    manifests.set(dir, name); return name;
  };
  const addSkill = (f, kind) => {
    const seg = f.split('/'), isCmd = /\/commands\/[^/]+\.md$/.test(f);
    const name = isCmd ? path.basename(f, '.md') : seg[seg.length - 2];
    const at = seg.lastIndexOf(isCmd ? 'commands' : 'skills');
    const plugin = kind === 'plugin' && at > 0 ? pluginName(seg.slice(0, at).join('/'), seg[at - 1]) : '';
    const key = (plugin ? plugin + ':' : '') + name;
    if (seenSkill.has(key)) return; seenSkill.add(key);
    const txt = read(f), fm = frontmatter(txt);
    const id = add('skill.' + key.replace(/:/g, '.'), { kind: isCmd ? 'command' : plugin ? 'plugin skill' : 'skill', title: '/' + (fm.name || name) + (plugin ? ' · ' + plugin : ''),
      brief: clip(fm.description || firstPara(txt), 240), own: ['sk:' + name, 'p:' + normPath(f)].concat(plugin ? ['sk:' + key] : []), text: fm.description || '', extra: { path: normPath(f) } });
    if (plugin) {
      if (!plugins.has(plugin)) plugins.set(plugin, add('plugin.' + plugin, { kind: 'plugin', title: plugin + ' (plugin)', brief: '', own: ['pl:' + plugin], text: '' }));
      edges.push({ a: id, b: plugins.get(plugin), rel: 'part' });
    }
  };
  const isSkill = f => /\/SKILL\.md$/.test(f), isCmd = f => /\/commands\/[^/]+\.md$/.test(f);
  for (const root of [REPO + '/.claude/skills', CLAUDE_HOME + '/skills']) findIn(root, isSkill, 4).forEach(f => addSkill(f, 'skill'));
  for (const root of [REPO + '/.claude/commands', CLAUDE_HOME + '/commands']) findIn(root, isCmd, 2).forEach(f => addSkill(f, 'skill'));
  findIn(CLAUDE_HOME + '/plugins', f => isSkill(f) || isCmd(f), 8).sort().reverse().forEach(f => addSkill(f, 'plugin'));
  // the generators of the other layers are agentic machinery too: each map is a script
  for (const [id, dir, what] of [['gen.features', 'features', 'Featured map'], ['gen.devlog', 'devlog', 'DevLog lines + sessions'],
    ['gen.devrep', 'devrep', 'DevRep git map'], ['gen.ideas', 'idea-timeline', 'Idea timeline'], ['gen.dashboard', 'dashboard', 'Desktop Dashboard data'], ['gen.stack', 'stack', 'This stack']]) {
    add(id, { kind: 'generator', title: `notes/${dir}/build.js`, brief: `Rebuilds the ${what}.`, own: ['p:' + NOTES + '/' + dir], text: what });
  }
  // memory [[links]] become horizontal edges in the join (they are ref keys m:…)
  return { nodes, edges };
}

/* ============================================================ R · DevRepo (git: what was committed when) */
function devrepo() {
  const SEP = '\x1e', US = '\x1f';
  const raw = git('log', '--all', '--date=iso-strict', `--format=${SEP}%h${US}%p${US}%ad${US}%an${US}%D${US}%s${US}%b`, '--name-only');
  const tldr = fresh(NOTES + '/devrep/notes.js');
  const nodes = [], edges = [];
  for (const rec of raw.split(SEP).filter(Boolean)) {
    const [h, parents, date, author, refs, subject, rest] = rec.split(US);
    const lines = (rest || '').split('\n');
    // after the body git prints a blank line, then the file list
    const files = []; const body = [];
    let inFiles = false;
    for (const l of lines) { if (!inFiles && l === '' && body.length) inFiles = true; (inFiles && l ? files : body).push(l); }
    const h7 = h.slice(0, 7);
    const ps = parents.trim() ? parents.trim().split(' ') : [];
    const tl = tldr['S' + h7] || tldr['M' + h7];
    nodes.push(node('R', h7, {
      kind: ps.length > 1 ? 'merge' : tl ? 'session start' : 'commit', title: subject, t: day(date),
      brief: clip(tl || body.join(' '), 240), state: refs ? clip(refs, 60) : '', own: ['c:' + h7],
      text: [subject, body.join('\n'), files.join('\n')].join('\n'),
      extra: { date, author, files: files.filter(Boolean).slice(0, 60), nFiles: files.filter(Boolean).length, tldr: tl || '' },
    }));
    for (const p of ps) edges.push({ a: 'R:' + p.slice(0, 7), b: 'R:' + h7, rel: ps.length > 1 && p !== ps[0] ? 'merged-in' : 'parent' });
  }
  return { nodes, edges };
}

/* ============================================================ C · Code (the repo as a tree of modules) */
// Folders down to three levels (Vendor and dist stay one node each). A file is not a node:
// a mention of a file lands on its folder here, or on the document itself in the Globe.
function code(facts, commitsByPath) {
  const nodes = [], edges = [];
  const depth = d => d.split('/').length;
  // a heavy folder (vendored code, build output, fonts …) is one node; nothing below it
  const HEAVY = /^(Vendor|node_modules|dist|lib|vendor|_build|assets|fonts|img|build|out|res|gradle)$/;
  const shallow = d => { const seg = d.split('/'); return seg.length <= 3 && !seg.slice(0, -1).some(s => HEAVY.test(s)); };
  const dirs = [...facts.dirs].filter(d => (shallow(d) && !/(^|\/)\./.test(d)) || d === '.claude' || d === '.claude/agents').sort();
  const stats = new Map(dirs.map(d => [d, { files: 0, bytes: 0, ext: {}, last: '' }]));
  for (const f of facts.files) {
    let d = f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '';
    while (d && !stats.has(d)) d = d.includes('/') ? d.slice(0, d.lastIndexOf('/')) : '';
    const s = d ? stats.get(d) : null; if (!s) continue;
    s.files++; const e = (/\.(\w+)$/.exec(f) || [, '-'])[1]; s.ext[e] = (s.ext[e] || 0) + 1;
    const last = commitsByPath.get(f); if (last && last > s.last) s.last = last;
  }
  // roll counts up so a module node says how big it is with everything under it
  const total = new Map();
  for (const d of dirs) { let t = 0, last = ''; for (const [k, s] of stats) if (k === d || k.startsWith(d + '/')) { t += s.files; if (s.last > last) last = s.last; } total.set(d, { t, last }); }
  for (const d of dirs) {
    const s = stats.get(d); const tt = total.get(d);
    const top = Object.entries(s.ext).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([e, n]) => `${n} .${e}`).join(', ');
    let readme = '';
    for (const r of ['README.md', 'CLAUDE.md']) if (facts.paths.has(d + '/' + r)) { readme = firstPara(read(REPO + '/' + d + '/' + r)); break; }
    nodes.push(node('C', d, {
      kind: depth(d) === 1 ? 'module' : 'folder', title: d, brief: readme || `${tt.t} files${top ? ' (here: ' + top + ')' : ''}`,
      t: tt.last, state: `${tt.t} files`, own: ['p:' + d], text: d.replace(/[\/_\-]/g, ' ') + ' ' + readme, extra: { files: tt.t, here: s.files },
    }));
    if (d.includes('/')) { const parent = d.slice(0, d.lastIndexOf('/')); if (stats.has(parent)) edges.push({ a: 'C:' + parent, b: 'C:' + d, rel: 'contains' }); }
  }
  // Függőségek (ROADMAP 2.8, lib/imports.js): the files that import or are imported, below their folders
  const I = require('./imports');
  const txt = f => { try { return read(REPO + '/' + f); } catch { return null; } };
  const ignored = ps => { let o = ''; try { o = require('child_process').execFileSync('git', ['-C', REPO, 'check-ignore', '--stdin'], { input: ps.join('\n'), encoding: 'utf8' }); } catch (e) { o = (e && e.stdout) || ''; } return new Set(o.split(/\r?\n/).filter(Boolean)); };
  const imp = I.layer(I.scan(facts.files, txt, { ignored }), new Set(dirs));
  for (const n of imp.nodes) { const last = commitsByPath.get(n.extra.path); nodes.push({ ...n, t: last || '' }); }
  edges.push(...imp.edges);
  return { nodes, edges };
}

/* ============================================================ G · Data Globe (the documents: Solomon's corpus) */
// Solomon's review list is refreshed by hand, so every other tracked .md joins by itself, dated by its last commit, state 'unlisted'.
function globe(facts, commitsByPath = new Map()) {
  const sig = fresh(REPO + '/Solomon/data/signals.json');
  const nodes = [], edges = [];
  for (const s of sig.sections) nodes.push(node('G', 'sec.' + s.id, { kind: 'section', title: s.n, brief: s.summary || `${s.docs} documents, not reviewed yet`,
    t: s.reviewed || '', state: s.reviewed ? 'reviewed' : 'unreviewed', text: s.n + ' ' + (s.summary || '') }));
  for (const d of sig.docs) {
    const abs = REPO + '/' + d.p; if (!exists(abs)) continue;
    const txt = read(abs);
    nodes.push(node('G', d.p, { kind: 'document', title: heading(txt, d.t), brief: firstPara(txt), t: d.d, state: d.s,
      own: ['p:' + d.p], text: txt.slice(0, 60000), extra: { path: d.p, section: d.s, cited: d.i } }));
    edges.push({ a: 'G:sec.' + d.s, b: 'G:' + d.p, rel: 'holds' });
  }
  const listed = new Set(sig.docs.map(d => d.p));
  for (const p of facts.files) {
    if (!/\.md$/i.test(p) || listed.has(p) || !exists(REPO + '/' + p)) continue;
    const txt = read(REPO + '/' + p);
    nodes.push(node('G', p, { kind: 'document', title: heading(txt, path.basename(p, '.md')), brief: firstPara(txt), t: day(commitsByPath.get(p)), state: 'unlisted',
      own: ['p:' + p], text: txt.slice(0, 60000), extra: { path: p } }));
  }
  for (const s of sig.signals) {
    nodes.push(node('G', 'sig.' + s.id, { kind: 'signal/' + s.type, title: s.title, state: s.stage,
      brief: clip([s.a && `${s.a.p}:${s.a.line} ${s.a.text}`, s.b && `↔ ${s.b.p}:${s.b.line} ${s.b.text}`].filter(Boolean).join(' '), 260),
      text: JSON.stringify(s), extra: { type: s.type, stage: s.stage } }));
    for (const side of [s.a, s.b]) if (side && side.p) edges.push({ a: 'G:sig.' + s.id, b: 'G:' + side.p, rel: 'flags' });
  }
  return { nodes, edges, generated: sig.generated, commit: sig.commit };
}

/* ============================================================ T · Teendők (open work; S3, lib/todo.js) */
function todo(facts) {
  const T = require('./todo');
  const opt = f => { try { return fresh(f); } catch { return null; } };   // a missing source leaves its items out, not the layer
  const roadmaps = facts.files.filter(f => /(^|\/)ROADMAP[^/]*\.md$/i.test(f)).map(f => ({ file: f, text: read(REPO + '/' + f) }));
  const c = T.collect({ threads: opt(NOTES + '/devlog/threads.js'), lines: opt(NOTES + '/devlog/lines.js'), roadmaps });
  return T.layer(c.raw, c.built);
}

/* ============================================================ N · Belépők (entry points; S11, lib/entry.js) */
function entry() {
  const json = f => { try { return JSON.parse(read(REPO + '/' + f)); } catch { return null; } };
  return require('./entry').layer({ menu: json('launcher/vrg-menu.json'), catalog: json('launcher/vrg-catalog.json'),
    mobile: read(REPO + '/Mobile/android/kit-core/src/main/kotlin/hu/vrg/mobile/core/Feature.kt') || '' });
}

/* ============================================================ P · Próbák (tests and checks; S12, lib/probe.js) */
function probeInputs(facts) {
  const json = f => { try { return JSON.parse(read(REPO + '/' + f)); } catch { return null; } };
  const workflows = {}, txt = f => { try { return read(REPO + '/' + f); } catch { return ''; } };
  for (const f of facts.files) if (/^\.github\/workflows\/[^/]+\.ya?ml$/.test(f)) workflows[f] = txt(f);
  return { menu: json('launcher/vrg-menu.json'), pkg: d => json((d ? d + '/' : '') + 'package.json'), workflows };
}
function probeResults() {
  const f = path.join(require('../config').data, 'probes.jsonl');
  let txt = ''; try { txt = fs.readFileSync(f, 'utf8'); } catch { return []; }
  return txt.split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}
function probe(facts) {
  const P = require('./probe'), txt = f => { try { return read(REPO + '/' + f); } catch { return ''; } };
  const suites = P.suites(facts.files, probeInputs(facts));
  // stale: a commit after the run's own touched the suite or the code its files require
  let head = ''; try { head = git('rev-parse', 'HEAD').trim(); } catch { head = ''; }
  const memo = new Map();
  const reqDirs = S => { const d = new Set([S.dir]); for (const f of S.files) for (const r of P.requires(f, txt(f), x => facts.paths.has(x))) if (facts.paths.has(r)) d.add(r.slice(0, r.lastIndexOf('/')) || r); return [...d]; };
  const stale = (S, r) => {
    if (!r.head || r.head === head) return false;
    const k = S.dir + '@' + r.head; if (memo.has(k)) return memo.get(k);
    let n = 0; try { n = +git('rev-list', '--count', `${r.head}..HEAD`, '--', ...reqDirs(S)).trim(); } catch { n = 0; }   // a run on a commit this clone lacks: not judged
    memo.set(k, n > 0); return n > 0;
  };
  return P.layer({ suites, results: probeResults(), stale, read: txt, has: f => facts.paths.has(f) });
}

/* ============================================================ W · Szereplők (people and roles; S19, lib/people.js) */
function people() {
  const W = require('./people');
  return W.layer(W.read({ repo: REPO }));
}

/* ============================================================ O · Külső (outside; S18, lib/outside.js) */
function outside(facts) {
  const O = require('./outside'), json = f => { try { return JSON.parse(read(f)); } catch { return null; } };
  const settings = [REPO + '/.claude/settings.json', REPO + '/.claude/settings.local.json', CLAUDE_HOME + '/settings.json'].map(json);
  return O.layer(O.read({ repo: REPO, files: facts.files, grep: O.grepper(REPO, a => git(...a)), settings }));
}

/* ============================================================ V · Látvány (the look; S17, lib/look.js) */
function look(facts) {
  const V = require('./look');
  return V.layer(V.read({ repo: REPO, files: facts.files, visualBase: require('../config').sources.visualBase }));
}

/* ============================================================ D · Eszközök (devices; S16, lib/devices.js) */
function devices(facts) {
  const D = require('./devices');
  return D.layer(D.read({ repoFiles: facts.files, dataDir: require('../config').sources.boardData }));
}

/* ============================================================ M · Munkák (client jobs; S15, lib/jobs.js) */
function jobs() {
  const J = require('./jobs'), dir = require('../config').sources.jobs;
  return J.layer(fs.existsSync(dir) ? J.read(dir) : []);
}

/* ============================================================ K · Kisokos (the work knowledge: core, axes, cards) */
// Reads Kisokos/ through its own loader (Kisokos/kisokos.js), so the Stack and the Kisokos checker agree on
// ids, places and sizes. The core is one node; every axis, term node, volume, card and outside knowledge base
// is one node. A card's place is its gravity: 'gravitates' to the core (with the pole it leans to) or to a term.
function kisokos() {
  const KL = fresh(path.join(REPO, 'Kisokos', 'kisokos.js'));   
  const K = KL.load();
  const nodes = [], edges = [];
  const flat = o => Object.values(o || {}).map(v => Array.isArray(v) ? v.join(' ') : v && typeof v === 'object' ? flat(v) : String(v || '')).join(' \n');
  nodes.push(node('K', 'core', { kind: 'core', title: K.map.core.title, brief: K.map.core.sub, state: 'core', text: K.map.core.title + ' ' + K.map.core.sub }));
  for (const ax of K.map.axes) {
    nodes.push(node('K', 'axis.' + ax.n, { kind: 'axis', title: `${ax.hu}: ${ax.A} ↔ ${ax.B}`, brief: ax.q, text: [ax.hu, ax.q, ax.A, ax.B].join(' ') }));
    edges.push({ a: 'K:axis.' + ax.n, b: 'K:core', rel: 'on-axis' });
  }
  for (const t of K.terms) {
    nodes.push(node('K', 'term.' + t.id, { kind: 'term', title: t.title, brief: t.desc, state: `ring ${t.ring}`, lane: `${t.axis}${t.pole}`,
      text: [t.title, t.desc, t.axisName, t.poleName].join(' \n'), extra: { axis: t.axis, pole: t.pole, ring: t.ring, vols: t.vols } }));
    edges.push({ a: 'K:term.' + t.id, b: 'K:axis.' + t.axis, rel: 'on-axis' });
  }
  for (const v of K.map.volumes) {
    const n = K.cards.filter(c => c.vol === v.id).length;
    nodes.push(node('K', 'vol.' + v.id, { kind: 'volume', title: v.hu, brief: n ? `${n} cards` : 'no cards yet', state: n ? 'started' : 'planned',
      own: v.dir ? ['p:Kisokos/' + v.dir] : [], text: v.hu }));
  }
  const toPlace = (id, pl) => pl.core ? { a: id, b: 'K:core', rel: 'gravitates', w: 1 } : { a: id, b: 'K:term.' + pl.term, rel: 'gravitates', w: 1 };
  for (const c of K.cards) {
    const id = 'K:card.' + c.gid;
    nodes.push(node('K', 'card.' + c.gid, { kind: 'card/' + c.kind, title: c.title, brief: clip(c.recognise || c.holds || c.what || c.how || c.scope || (c.body && c.body[0]) || c.mode || c.thread || '', 260),   // what / how: lamp and line cards
      t: c.added, state: c.reviewed ? 'reviewed' : 'draft', lane: c.place.core || c.place.term,
      text: [c.title, (c.aka || []).join(', '), flat(c), c.file].join(' \n'), extra: { file: c.file, vol: c.vol, cubes: c.cubes } }));
    edges.push({ a: 'K:vol.' + c.vol, b: id, rel: 'holds' }, toPlace(id, c.place));
    const refs = new Set([...(c.drill && c.drill.bits || []), ...Object.values(c.anchors || {}).filter(Array.isArray).flat(), ...(c.screws || []), ...(c.with || [])]);
    for (const r of refs) if (K.cards.some(x => x.vol === c.vol && x.id === r)) edges.push({ a: id, b: `K:card.${c.vol}.${r}`, rel: 'uses' });
    for (const r of c.related || []) if (K.cards.some(x => x.vol === c.vol && x.id === r)) edges.push({ a: id, b: `K:card.${c.vol}.${r}`, rel: 'rokon' });
    for (const f of (KL.XREFS || {})[c.kind] || []) for (const r of c[f] || []) if (K.cards.some(x => x.gid === r)) edges.push({ a: id, b: 'K:card.' + r, rel: 'uses' });   // into another volume
  }
  // Készlet links (Kisokos/keszlet.json): a card with stocked products points at the Készlet knowledge base, weighted by count
  if (K.sources.some(s => s.id === 'keszlet')) for (const c of K.cards) if (c.stock && c.stock.length) edges.push({ a: 'K:card.' + c.gid, b: 'K:src.keszlet', rel: 'keszletben', w: c.stock.length });
  for (const s of K.sources) {
    const id = 'K:src.' + s.id;
    nodes.push(node('K', 'src.' + s.id, { kind: 'knowledge base', title: s.title, brief: s.sub + ' — ' + s.why, state: `overlap ${s.place.overlap || 0}`,
      lane: s.place.term || s.place.core, text: [s.title, s.sub, s.why, s.paths.join(' ')].join(' \n'), extra: { paths: s.paths, cubes: s.cubes } }));
    edges.push(toPlace(id, s.place));
  }
  return { nodes, edges };
}

module.exports = { featured, look, jobs, devices, outside, people, entry, probe, probeInputs, probeResults, ideas, todo, decisions, devlog, agentic, devrepo, code, globe, parseDecisionFile, decisionIdOf, DECISION_FILES_EXTRA, kisokos };
