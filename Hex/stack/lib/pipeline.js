// Hex Stack: the build, as guarded stages. From the VRG Stack's lib/pipeline.js, without its pages, search, packs and reports.
//   layers -> join -> recordings -> pillars -> open work and signals -> validate -> analytics -> graph -> history -> health
// Sources are read, never written. A layer whose source fails keeps the last good data. If the build fails, the last good stack stays.
'use strict';

const fs = require('fs');
const path = require('path');
const CFG = require('../config');
const X = require('./fsx');
const C = require('./common');
const L = require('./layers');
const META = require('./meta');
const ENT = require('../entities');
const H = require('./health');
const { join, knownSig } = require('./join');
const { pillars } = require('./pillars');
const { futas } = require('./futas');
const REC = require('./record');
const G = require('./graph');
const M = require('./metrics');
const { louvain } = require('./louvain');
const EN = require('./enrich');
const EV = require('./events');

const LNAME = Object.fromEntries(META.map(m => [m.code, m.en])); LNAME.E = 'Pillar';

async function run({ quiet = false, rerecord = false } = {}) {
  const log = quiet ? () => {} : m => console.log(m);
  fs.mkdirSync(CFG.out, { recursive: true });
  return X.withLock(CFG.out, CFG.health.lockStaleMin, async () => {
    const t0 = Date.now();
    const hc = H.collector();
    try {
    const prevRaw = X.readJson(path.join(CFG.out, 'stack.json'));
    const prev = prevRaw && Array.isArray(prevRaw.nodes) ? prevRaw : null;

    /* ---- 1. layers, each guarded */
    const facts = await hc.stage('repo facts (git ls-files)', () => C.repoFacts());
    const layers = {};
    layers.R = await hc.stage('layer R · DevRepo', () => L.devrepo(), { fallback: () => H.carryForward(prev, 'R') });
    const commitsByPath = new Map();
    for (const n of layers.R.nodes) for (const f of (n.extra && n.extra.files) || []) if (!commitsByPath.has(f) || commitsByPath.get(f) < n.t) commitsByPath.set(f, n.t);
    const adapters = { W: () => L.people(), F: () => L.featured(), V: () => L.look(facts), M: () => L.jobs(), D: () => L.devices(facts), O: () => L.outside(facts), N: () => L.entry(), P: () => L.probe(facts), I: () => L.ideas(), T: () => L.todo(facts), Q: () => L.decisions(facts), L: () => L.devlog(), A: () => L.agentic(facts), C: () => L.code(facts, commitsByPath), G: () => L.globe(facts, commitsByPath), K: () => L.kisokos() };
    for (const code of LAYER8.filter(c => c !== 'R')) layers[code] = await hc.stage(`layer ${code} · ${LNAME[code]}`, adapters[code], { fallback: () => H.carryForward(prev, code) });
    const ordered = {}; for (const c of LAYER8) ordered[c] = layers[c];

    /* ---- 2–6. join, recordings, U, pillars, analytics, the graph (shared with the incremental build) */
    const A = await assemble(ordered, facts, prev, hc, log, { record: true, rerecord, analytics: true, cache: true });
    const { J, nodes, index, graph, g, communities, metrics } = A; const edges = A.edges;

    for (const [code, k] of Object.entries(graph.kept)) if (k.changed) hc.info('hand-kept', `${code} comes from ${k.file}, last changed ${k.changed}: a build cannot make it newer`);

    /* ---- 7. history */
    await hc.stage('events + snapshot', () => { const s = EV.record(prev, graph); log(`events: ${Object.entries(s.counts).map(([k, v]) => k + ' ' + v).join(', ') || 'no change'}`); });

    const ms = Date.now() - t0;
    const worst = H.write(hc, { ms, metrics });
    log(`${graph.nodes.length} nodes, ${edges.length} links, ${Object.keys(index.sessions).length} recorded sessions, ${(ms / 1000).toFixed(0)} s, health: ${worst}`);
    return { graph, worst };
    } catch (e) {
      hc.fail('pipeline', `build stopped: ${String(e && e.message || e).split(/\r?\n/)[0]} — out/ keeps the last good files`);
      try { H.write(hc); } catch {}
      throw e;
    }
  });
}

/* ---- steps 2–6 of a build: the join, the recordings and U, the pillars, analytics, the graph written out.
   o.record   run the recorder (full build) or read its last index (incremental)
   o.analytics PageRank + Louvain over the whole graph (full) or keep each node's last rank and community (incremental:
               stable colours between live builds, exact again on the next full build)
   o.cache    save each layer after the join, with its refs, for the next incremental build (out/layers/)
   o.reuseSig the cached known-keys sig: lets the join keep cached refs instead of reading every text again */
async function assemble(ordered, facts, prev, hc, log, o = {}) {
  const J = await hc.stage('join', () => join(ordered, facts, { reuseSig: o.reuseSig || null }));
  if (o.cache) await hc.stage('layer cache', () => saveCache(ordered, J.sig, o.cacheOnly), { optional: true });
  const { nodes } = J; let edges = J.edges;
  if (J.dangling.length) hc.warn('lineage', `${J.dangling.length} source links point at nodes that do not exist (dropped)`);
  hc.info('lineage', `${J.unresolved} mentions resolved to no node; ${J.alike} name matches (alike)`);

  /* ---- 3. recordings → U · Futás */
  const commits = ordered.R.nodes.filter(n => n.extra && n.extra.date).map(n => ({ h: n.id.slice(2), ms: Date.parse(n.extra.date), subject: n.title })).sort((a, b) => a.ms - b.ms);
  const resolve = (paths, text) => J.resolveText(paths.join(' ') + ' ' + (text || ''));
  const readIndex = () => X.readJson(path.join(REC.DIR, 'index.json'), { sessions: {} });
  const index = o.record
    ? await hc.stage('record sessions', () => REC.recordAll({ resolve, commits, force: !!o.rerecord, log }), { fallback: readIndex })
    : readIndex();
  const U = futas(index, nodes);
  for (const n of U.nodes) nodes.set(n.id, n);
  for (const e of U.edges) edges.push({ ...e, v: nodes.get(e.a).layer !== nodes.get(e.b).layer ? 1 : 0 });

  /* ---- 3b. the Founder's asks → S · Kérések (S13): a full build reads them out of the recordings and keeps them in
     out/layers/K-src.json; an incremental build reads that file (the recordings only change on a full build) */
  const KSRC = path.join(CACHE(), 'K-src.json');
  const asks = await hc.stage('layer S · Kérések', () => {
    const KA = require('./asks');
    let sessions = !o.record ? X.readJson(KSRC, null) : null;
    if (!sessions) { sessions = KA.collect(index.sessions, REC.readRecording); fs.mkdirSync(CACHE(), { recursive: true }); X.writeAtomic(KSRC, JSON.stringify(sessions)); }
    return KA.layer({ sessions, resolve: t => J.resolveText(t), has: id => nodes.has(id) });
  }, { fallback: () => ({ nodes: [], edges: [] }) });
  for (const n of asks.nodes) nodes.set(n.id, n);
  for (const e of asks.edges) if (nodes.has(e.a) && nodes.has(e.b)) edges.push({ ...e, v: nodes.get(e.a).layer !== nodes.get(e.b).layer ? 1 : 0 });
  if (asks.nodes.length) log(`S: ${asks.nodes.filter(n => n.kind !== 'cluster').length} asks, ${asks.nodes.filter(n => n.kind === 'cluster').length} clusters`);

  /* ---- 4. pillars */
  let T = null; try { const f = CFG.sources.notes + '/devlog/threads.js'; delete require.cache[require.resolve(f)]; T = require(f); } catch { T = null; }
  const threadLines = {}, threadIds = [], threadTodo = {};
  for (const a of (T && T.AREAS) || []) for (const r of a.rows) { threadIds.push(r.id); threadLines[r.id] = r.lines || []; }
  for (const n of (ordered.T && ordered.T.nodes) || []) for (const th of (n.extra && n.extra.threads) || []) (threadTodo[th] = threadTodo[th] || []).push(n.id);
  let ENTS = ENT; try { delete require.cache[require.resolve('../entities')]; delete require.cache[require.resolve('../entities.json')]; ENTS = require('../entities'); } catch { ENTS = ENT; }
  const entities = pillars(nodes, edges, ENTS, { threadLines, threadIds: threadTodo });
  if (!T) hc.warn('pillars', 'notes/devlog/threads.js could not be read: pillars got no thread lines');
  else {
    const has = new Set(ENTS.map(e => e.thread).filter(Boolean));
    const lost = threadIds.filter(t => !has.has(t));
    if (lost.length) hc.warn('pillars', `${lost.length} Thread Board threads have no pillar: ${lost.join(', ')} (add them to entities.json)`);
    const twice = entities.filter(e => e.status && e.per.F).map(e => e.id);
    if (twice.length) hc.warn('pillars', `hand status kept twice (the pillar has an F row, whose tier wins): ${twice.join(', ')}`);
    const dead = ENTS.filter(e => e.thread && !threadIds.includes(e.thread)).map(e => e.id);
    if (dead.length) hc.warn('pillars', `pillars name a thread the board does not have: ${dead.join(', ')}`);
  }

  /* ---- 4b. open work that looks done (S3): the evidence becomes links */
  const TD = require('./todo').check(nodes, edges, (ordered.T && ordered.T.built) || []);
  if (TD.looksDone.length) hc.info('todo', `${TD.looksDone.length} open-work items look done (DRIFT.md §9): ${TD.looksDone.slice(0, 6).map(t => t.title).join(', ')}`);

  /* ---- 4c. signals → J · Jelzések (S14): every warning the stack knows, on what it is about. The brief check is a child
     process (tools/brief-state.js): a full build runs it and keeps it in out/layers/J-briefs.json, an incremental one
     reads that. Health warnings count up to this point (the schema check after this is in HEALTH.md only). */
  const JB = path.join(CACHE(), 'J-briefs.json');
  const sig = await hc.stage('layer J · Jelzések', () => {
    let briefs = o.record ? null : X.readJson(JB, null);
    if (!briefs) { try { briefs = briefCheck(CFG.sources.repo); } catch { briefs = { problems: {} }; } fs.mkdirSync(CACHE(), { recursive: true }); X.writeAtomic(JB, JSON.stringify(briefs)); }
    const r = require('./signals').detect({ nodes, edges, entities, S: require('./strings'), sopts: CFG.strings || {}, looksDone: TD.looksDone, checks: o.record ? hc.checks : [], briefs });
    // the build's own health: a full build's checks; an incremental one runs fewer stages, so it keeps the last full
    // build's health signals rather than dropping them (they would come and go in the event log with every live build)
    if (!o.record) for (const n of (prev && prev.nodes) || []) if (n.layer === 'J' && n.kind === 'health') r.nodes.push({ ...n, own: n.own || [], text: n.title, extra: { sev: n.state, about: [] } });
    return r;
  }, { fallback: () => ({ nodes: [], edges: [] }) });
  for (const n of sig.nodes) nodes.set(n.id, n);
  for (const e of sig.edges) edges.push({ ...e, v: nodes.get(e.a).layer !== nodes.get(e.b).layer ? 1 : 0 });
  { const c = { red: 0, amber: 0, info: 0 }; for (const n of sig.nodes) c[n.state]++; hc.info('signals', `J: ${sig.nodes.length} signals (${c.red} red, ${c.amber} amber, ${c.info} info)`); }

  /* ---- 5. validate, then analytics on the evidence graph */
  edges = H.validate(nodes, edges, hc);
  const list = [...nodes.values()];
  const today = new Date().toISOString().slice(0, 10);
  let g = null, metrics = null, communities;
  if (o.analytics) {
    g = G.index(list, edges, { pillars: false });
    const und = g.undirected();
    const pr = M.pagerank(und);
    const com = louvain(und);
    for (const n of list) { n.rank = +(1e3 * (pr.get(n.id) || 0)).toFixed(3); n.com = com.has(n.id) ? com.get(n.id) : -1; n.para = EN.para(n, today); n.actor = EN.actor(n); }
    metrics = M.measure(und, { layer: id => nodes.get(id).layer, pillar: id => ((nodes.get(id).ent || [])[0] || id), /* a node with no pillar is its own group */ community: id => com.get(id) }, nodes);
    communities = describeCommunities(list, com);
    metrics.communities = communities.length;
  } else {
    const P = new Map(((prev && prev.nodes) || []).map(n => [n.id, n]));
    for (const n of list) { const q = P.get(n.id); n.rank = q ? q.rank : 0; n.com = q ? q.com : -1; n.para = EN.para(n, today); n.actor = EN.actor(n); }
    communities = (prev && prev.communities) || [];
  }

  /* ---- 6. the graph */
  const deg = new Map();
  for (const e of edges) for (const x of [e.a, e.b]) { const d = deg.get(x) || { h: 0, v: 0, p: 0 }; e.v === 2 ? d.p++ : e.v ? d.v++ : d.h++; deg.set(x, d); }
  const pub = n => ({ id: n.id, layer: n.layer, kind: n.kind, title: C.clip(n.title, 140), brief: C.clip(n.brief, 300), t: n.t || '', state: n.state || '',
    lane: n.lane || '', tier: n.tier || '', own: n.own, ent: n.ent || [], deg: deg.get(n.id) || { h: 0, v: 0, p: 0 },
    path: (n.extra && n.extra.path) || (n.own.find(k => k.startsWith('p:')) || '').slice(2) || '',
    rank: n.rank, com: n.com, para: n.para, actor: n.actor, ...(n.stale ? { stale: true } : {}), ...(n.evidence ? { evidence: n.evidence } : {}),
    ...(n.layer === 'T' && n.extra ? { from: n.extra.sources, labels: n.extra.labels || {} } : {}),
    ...(n.layer === 'P' && n.extra && n.extra.cmds ? { probe: { last: n.extra.last, keys: n.extra.keys, ci: n.extra.ci, stale: n.extra.stale, runner: n.extra.runner, files: n.extra.files, cmds: n.extra.cmds.map(c => c.cmd.join(' ')) } } : {}),
    ...(n.layer === 'S' && n.kind === 'cluster' && n.extra ? { k: { asks: n.extra.asks, sessions: n.extra.sessions, first: n.extra.first, last: n.extra.last } } : {}),
    ...(n.layer === 'J' && n.extra ? { about: n.extra.about } : {}),
    ...(n.layer === 'M' && n.extra ? { job: { tools: n.extra.tools, status: n.extra.status, kinds: n.extra.kinds, from: n.extra.from, to: n.extra.to, total: n.extra.total, totalDate: n.extra.totalDate, related: n.extra.related, files: n.extra.files } } : {}),
    ...(n.layer === 'D' && n.extra ? { dev: n.extra } : {}),
    ...(n.layer === 'V' && n.kind === 'look' && n.extra ? { look: { melyviz: n.extra.melyviz, kit: n.extra.kit, kitLink: n.extra.kitLink, kitLatest: n.extra.kitLatest } } : {}),
    ...(n.layer === 'V' && n.kind === 'component' && n.extra ? { look: { families: n.extra.families } } : {}),
    ...(n.layer === 'O' && n.extra ? { dep: n.extra } : {}),
    ...(n.layer === 'W' && n.extra ? { w: { role: n.extra.role, layers: n.extra.layers, signed: n.extra.signed, ownConfig: n.extra.ownConfig, head: n.extra.head } } : {}) });
  const graph = {
    about: 'Multilayer database of the VRG work. Hex Stack, generated by Hex/stack/build.js; never edit by hand.',
    schema: CFG.schema, generated: new Date().toISOString(), layers: META.map(({ page, ...m }) => m), entities, communities,
    nodes: list.map(pub), edges, kept: kept(),
  };
  // the build stamp every page shows (S7): a number that only grows, full or incremental, and when
  graph.build = Object.assign({ kind: 'full' }, o.build || {}, { no: ((prev && prev.build && prev.build.no) || 0) + 1, generated: graph.generated });
  H.compare(prev && prev.schema === CFG.schema ? prev : null, graph, hc);
  X.writeAtomic(path.join(CFG.out, 'stack.json'), JSON.stringify(graph));
  return { J, nodes, edges, index, list, g, metrics, communities, graph };
}

/* ---- the layer cache (out/layers/<L>.json + meta.json): each layer as the join left it (with `ref`), texts clipped.
   Written by every full build; read by runLayers. A layer whose adapter ran gets a fresh copy after the join. */
const CACHE = () => path.join(CFG.out, 'layers');
const CACHE_TEXT = 4000;
const LAYER8 = require('../schema/layers').ADAPTERS;   // every adapter layer, cached per layer (schema/layers.js; the name is older than T)
function saveCache(ordered, sig, only) {
  fs.mkdirSync(CACHE(), { recursive: true });
  for (const code of LAYER8) {
    const lay = ordered[code]; if (!lay || (only && !only.includes(code))) continue;
    const nodes = lay.nodes.map(n => ({ ...n, text: typeof n.text === 'string' ? n.text.slice(0, CACHE_TEXT) : n.text, ent: undefined, rank: undefined, com: undefined, para: undefined, actor: undefined, evidence: undefined, state: n.layer === 'T' ? 'open' : n.state }));
    X.writeAtomic(path.join(CACHE(), code + '.json'), JSON.stringify({ nodes, edges: lay.edges.filter(e => e.rel !== 'looks-done'), ...(lay.built ? { built: lay.built } : {}) }));
  }
  X.writeAtomic(path.join(CACHE(), 'meta.json'), JSON.stringify({ sig, at: new Date().toISOString(), layers: LAYER8.filter(c => ordered[c]) }));
}
/* tools/brief-state.js --check as a child process; never without --check (that rewrites the briefs) */
function briefCheck(repo) {
  const script = repo + '/tools/brief-state.js', problems = {};
  if (!fs.existsSync(script)) return { problems };
  let out = '';
  try { out = require('child_process').execFileSync(process.execPath, [script, '--check'], { cwd: repo, encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { out = e && typeof e.stdout === 'string' ? e.stdout : ''; }
  for (const l of out.split(/\r?\n/)) { const m = /HIBA\s+([\w-]+):\s*(.+)$/.exec(l); if (m) (problems[m[1]] || (problems[m[1]] = [])).push(m[2].trim()); }
  return { problems };
}

/* layers written by hand (or by a tool nobody runs any more): when their source last changed */
function kept() {
  const N = CFG.sources.notes, out = {};
  for (const [code, file] of [['L', N + '/devlog/lines.js'], ['T', N + '/devlog/threads.js'], ['F', N + '/features/features.json'], ['G', CFG.sources.repo + '/Solomon/data/signals.json']]) {
    let changed = ''; try { changed = new Date(fs.statSync(file).mtimeMs).toISOString().slice(0, 10); } catch { /* missing */ }
    if (code === 'G') changed = String((X.readJson(file, {}) || {}).generated || '').slice(0, 10);   // a checkout resets a tracked file's time
    out[code] = { file: file.split('/').slice(-2).join('/'), changed };
  }
  return out;
}

function describeCommunities(list, com) {
  const STOP = new Set(('the and for with from into one two new via per vrg varler md js html json docs readme a az és es egy hogy nem is meg the of to in on ' +
    'done project round main view plan build fix session update add notes data phase check this that what work next file files step answer answers open').split(' '));
  const groups = new Map();
  for (const n of list) { const c = com.get(n.id); if (c === undefined) continue; (groups.get(c) || groups.set(c, []).get(c)).push(n); }
  const out = [];
  for (const [id, ns] of groups) {
    if (ns.length < 3) continue;
    const layers = [...new Set(ns.map(n => n.layer))].sort();
    const pil = {}; for (const n of ns) for (const e of n.ent || []) pil[e] = (pil[e] || 0) + 1;
    const w = {}; for (const n of ns) for (const x of new Set(C.fold(n.title).split(/[^a-z0-9]+/).filter(x => x.length > 3 && !STOP.has(x) && !/^\d+$/.test(x)))) w[x] = (w[x] || 0) + 1;
    out.push({ id, size: ns.length, layers, pillars: Object.entries(pil).sort((a, b) => b[1] - a[1]).slice(0, 3),
      words: Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]),
      top: ns.sort((a, b) => b.rank - a.rank).slice(0, 6).map(n => n.id) });
  }
  return out.sort((a, b) => b.size - a.size);
}

module.exports = { run, assemble };
