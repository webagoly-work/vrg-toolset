#!/usr/bin/env node
/* Vezérlőmező — the control field's server. This PC only (127.0.0.1); the Host header must be this port's; no CORS.
     node Vezerlomezo/serve.js [--port 8820] [--no-open] [--fixtures]          http://localhost:8820
   --fixtures (or VRG_MEZO_FIXTURES=1): situation, work lines, sessions and the night state come from Vezerlomezo/fixtures/
   (a demo of an H: day: the page can be checked anywhere). The Kokpit, the Előszűrő, Divergencia, the mods and the packs are live.

   GET  /                       the page            GET /model.js, /mezo.js, /mezo.css, the Kokpit's and FUI's files (whitelisted)
   GET  /api/situation          the Helyzet strip (alarms light the master caution)
   GET  /api/worklines          main checkout, worktrees, the free folder, the newest cloud branches
   GET  /api/sessions           SessionWatch's cards (read only)
   GET  /api/night              the night driver's parts and done marks
   GET  /api/signals            Divergencia: open signals
   GET  /api/mods               ModKit's mods and its profiles (ModKit/profiles/*.json, VM-09)
   GET  /api/env?account=A|B    the Path view's env (hook names, start modes)
   GET  /api/lists              the Kokpit's agents and skills (names)
   GET  /api/packs              the launch packs (control/launch, vrg-launch v1); refused files are listed by name
   GET  /api/config             the tokens the page resolves: accounts' folders, the repo (for --plugin-dir), fixtures flag
   POST /api/gate   { request, text, mode }   the Előszűrő's verdict on the request, the dressing of the assembled text
   POST /api/packs  { pack }                  save a pack (the old file goes to _previous/ first)
   POST /api/checks                           run tools/check-start.js and check-catalog.js (read-only checks), their tails
   POST /api/launch { pack, acks, token }     P2 (VM-07): preflight again here, write a ticket, open a terminal tab with claude
   GET  /api/launches                         the newest tickets
   POST /api/link   { session, kind, … }      VM-08: the vrg-link mod's reports; the answer carries a pending stop (andon) and a note
   POST /api/andon  { target, note, token }  stop the running turn of one linked session, or of every live one ('*')
   POST /api/workpoint { id, pack, profile, note, token }   P6 E8: write the work line's .vrg-workpoint.json (a dry run in fixtures)
   POST /api/lanes { name, token }           P3 E2: a new work lane (branch wt/<name>, worktree .claude/worktrees/<name>, from main)
   GET  /api/runs?pack= · POST /api/runs/verdict { id, tests, rework, note, token }   P4 E5: run records, per-rev summary
   GET  /api/learn · POST /api/learn { id, decision: accept|reject, token }        P4 E12: proposals, applied on accept
   GET  /api/rules / POST /api/rules { rules, token }   P3 E6: flight rules + triage thresholds (control/flight-rules.json)
   GET  /api/telemetry?night=yyyyMMdd         P6 E13: a night's runs (context curve, turns, cost) and spend per usage window
   GET  /api/stack?q=                         P6 E14: the request's VRG Stack anchors (read only; fixtures: fixtures/stack.json)
   GET  /api/agents                           P6 E1: `claude agents --json --all`, cached 15 s (fixtures: fixtures/agents.json); never attaches
   GET  /api/voice                            P7 E11: the dictation engine's status;  POST /api/voice/enable|start|chunk|stop|cancel (token): the
                                              Asztal's voice IPC over HTTP; partial / final text comes on /api/stream as `voice` events
   GET  /api/mirror                           P7 E10: the phone's view (vrg-mezo-mirror v1: triage band, top rows, A/B/C decisions, the page's
                                              preflight, night, karantén);  POST /api/mirror/preflight (page) · /api/mirror/answer (relay), token
   POST /api/mirror/offer { token, pack, acks } | { token, withdraw }   P9: offer a GO pack to the phone (decision launch:<id>, 30 min);
                                              GET /api/offer = the live offer and the launches made from the phone
   GET  /api/contain                          P7 E9: the karantén runs' outboxes (state, files changed, the patch's size; never applied)
   GET  /api/trail?session=                   P6 E4: a vrg-link session's last 60 reports, for the timeline strip
   GET  /api/link                            the linked sessions;  GET /api/stream: the same as server-sent events, on every change
   GET  /api/ticket?id=                       vrg-link, at the new session's start: the ticket's prompt, once (then .claimed)
   Launching: only a pack with target "terminal" (a terminal tab) or "karanten" (Windows Sandbox, P7 E9), only with the token /api/config hands out (new on every start), only when the
   preflight here says GO with the page's acknowledgements. Off Windows and in --fixtures it is a dry run: the ticket is written,
   nothing is started. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { execFile } = require('child_process');
const W = require('./lib/worklines.js');
const { situation } = require('./lib/situation.js');
const packs = require('./lib/packs.js');
const { createSources } = require('./lib/sources.js');
const L = require('./lib/launch.js');
const { createLink } = require('./lib/link.js');
const R = require('./lib/rules.js');
const { createLane } = require('./lib/lanes.js');
const U = require('./lib/runs.js');
const A = require('./lib/learn.js');
const WP = require('./lib/workpoint.js');
const { createStack } = require('./lib/stack.js');
const T = require('./lib/telemetry.js');
const { createAgents } = require('./lib/agents.js');
const { createContain } = require('./lib/contain.js');
const { createMirror } = require('./lib/mirror.js');
const M = require('./model.js');
const crypto = require('crypto');

const HERE = __dirname, REPO = path.resolve(HERE, '..'), FULL = path.dirname(REPO);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
function files(repo) {
  const here = p => path.join(repo, 'Vezerlomezo', p), ph = p => path.join(repo, 'PromptHarness', p), fui = p => path.join(repo, 'shared', 'fui', p);
  return {
    '/': here('index.html'), '/index.html': here('index.html'), '/mezo.js': here('mezo.js'), '/mezo.css': here('mezo.css'), '/model.js': here('model.js'),
    '/catalog.js': ph('catalog.js'), '/engine.js': ph('engine.js'), '/path.js': ph('path.js'), '/pathview.js': ph('pathview.js'), '/instruments.js': ph('instruments.js'),
    '/cockpit.js': ph('cockpit.js'), '/cockpit.css': ph('cockpit.css'), '/icons.js': path.join(repo, 'shared', 'fenyjel', 'icons.js'),
    '/fui/tokens.css': fui('tokens.css'), '/fui/fui.css': fui('fui.css'), '/fui/fui.js': fui('fui.js'),
    '/fui/xypad.css': fui('xypad/xypad.css'), '/fui/xypad.js': fui('xypad/xypad.js'), '/fui/hud.css': fui('hud/hud.css'), '/fui/hud.js': fui('hud/hud.js'),
    '/fui/iso.css': fui('iso/iso.css'), '/fui/iso.js': fui('iso/iso.js'), '/fui/mosaic.js': fui('mosaic/mosaic.js'),
    // P7 E11: the VRG Asztal's dictation page code, unchanged, over voice-bridge.js (window.vrg over HTTP)
    '/voice-bridge.js': here('voice-bridge.js'), '/voice.js': path.join(repo, 'Dashboard', 'page', 'voice.js'),
    '/voice-worklet.js': path.join(repo, 'Dashboard', 'page', 'voice-worklet.js'), '/voice.css': path.join(repo, 'Dashboard', 'page', 'voice.css'),
  };
}

function defaults() {
  const winRoot = 'H:\\VRG\\Full\\Planner_VRG_U100';
  const workRoot = process.env.VRG_WORK_ROOT || (process.platform === 'win32' && fs.existsSync(winRoot) ? winRoot : REPO);
  return {
    repo: REPO, full: FULL, workRoot,
    backupRoot: process.env.VRG_BACKUP_ROOT || path.join(path.dirname(FULL), 'Backup', 'code'),
    accountsDir: { A: process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), B: path.join(FULL, 'home', 'claude-account-b') },
    packsDir: process.env.VRG_MEZO_PACKS || path.join(REPO, 'control', 'launch'),
    fixtures: process.env.VRG_MEZO_FIXTURES === '1' || process.argv.includes('--fixtures'),
    ticketsDir: process.env.VRG_MEZO_TICKETS || '',
    rulesFile: process.env.VRG_MEZO_RULES || '',
    runsDir: process.env.VRG_MEZO_RUNS || '',
  };
}

function createServer(opts = {}) {
  const o = { ...defaults(), ...opts };
  const FILES = files(o.repo);
  const src = createSources({ repo: o.repo, full: o.full, accountsDir: o.accountsDir });
  const fixture = name => JSON.parse(fs.readFileSync(path.join(o.repo, 'Vezerlomezo', 'fixtures', name + '.json'), 'utf8'));
  const run = o.run || W.gitRunner();
  let port = o.port || 8820;
  const token = crypto.randomBytes(16).toString('hex');
  const ticketsDir = o.ticketsDir || (o.fixtures ? path.join(os.tmpdir(), 'vrg-mezo-tickets') : path.join(o.full, 'control', 'tickets'));
  const E = require(path.join(o.repo, 'PromptHarness', 'engine.js'))(require(path.join(o.repo, 'PromptHarness', 'catalog.js')));
  // E6: the flight rules; fixtures work on a throwaway copy, so saving from the demo never touches control/flight-rules.json
  const rulesFile = o.rulesFile || (o.fixtures ? path.join(os.tmpdir(), 'vrg-mezo-flight-rules.json') : path.join(o.repo, 'control', 'flight-rules.json'));
  if (o.fixtures && !o.rulesFile && !fs.existsSync(rulesFile)) R.save(rulesFile, R.DEFAULTS);
  let rules = R.load(rulesFile);
  const link = createLink({ rules: () => rules.rules });
  const stack = o.stack || createStack({ repo: o.repo, fixtures: o.fixtures });   // P6 E14
  // P6 E4: the Munkavászon (SessionCanvas) opens one session at #s=<uuid>; its port comes from the START registry (key N)
  const canvasUrl = () => {
    try {
      const m = JSON.parse(fs.readFileSync(path.join(o.repo, 'launcher', 'vrg-menu.json'), 'utf8'));
      const srv = (m.servers || []).find(x => x && x.id === 'munkavaszon' && x.port);
      return srv ? 'http://localhost:' + srv.port + '/' : '';
    } catch (e) { return ''; }
  };
  // P7 E9: the karantén target (Windows Sandbox); fixtures read a demo outbox and stage nothing
  const contain = o.contain || createContain({ repo: o.repo, full: path.dirname(o.repo), root: o.fixtures ? path.join(o.repo, 'Vezerlomezo', 'fixtures', 'contain') : undefined });
  // P7 E11: dictation into the request box. The same engine module as the VRG Asztal (Dashboard/shell/lib/voice.js over Voice/engine):
  // whisper.cpp with the model resident once switched on, the fake engine in --fixtures. Its settings live in memory (off at start).
  const voiceSubs = new Set();
  const voiceSettings = new Map([['voice.enabled', false], ['voice.lang', 'auto'], ['voice.key', 'F9'], ['voice.model', 'turbo']]);
  const voice = o.voice || require(path.join(o.repo, 'Dashboard', 'shell', 'lib', 'voice.js')).createVoice({
    repo: o.repo, full: path.dirname(o.repo), settings: { get: k => voiceSettings.get(k), set: (k, v) => voiceSettings.set(k, v) },
    emit: (type, data) => { for (const f of voiceSubs) { try { f(type, data); } catch (e) { /* a closed stream */ } } },
    spawn: (exe, args, so) => require('child_process').spawn(exe, args, so),
    env: o.fixtures ? Object.assign({}, process.env, { VRG_VOICE_ENGINE: 'fake' }) : process.env,
  });
  const VOICE_ID = /^v[0-9]{1,6}$/;
  const mirror = createMirror();                               // P7 E10: the phone's view (relay --mezo)
  const agents = o.agents || createAgents({ repo: o.repo, fixtures: o.fixtures });   // P6 E1

  // P4 E5: run records. Fixtures start from fixtures/runs/ (a measured history) copied to a throwaway folder.
  const runsDir = o.runsDir || (o.fixtures ? path.join(os.tmpdir(), 'vrg-mezo-runs') : path.join(o.full, 'control', 'runs'));
  if (o.fixtures) {
    const seed = path.join(o.repo, 'Vezerlomezo', 'fixtures', 'runs');
    const copyTree = (from, to) => { if (!fs.existsSync(from)) return; fs.mkdirSync(to, { recursive: true }); for (const n of fs.readdirSync(from)) { const f = path.join(from, n); if (fs.statSync(f).isDirectory()) copyTree(f, path.join(to, n)); else if (!fs.existsSync(path.join(to, n))) fs.copyFileSync(f, path.join(to, n)); } };
    copyTree(seed, runsDir);
  }
  const decisionsFile = path.join(runsDir, 'learn-decisions.json');
  const ticketCache = new Map();
  const ticketOf = (id, view) => {
    if (!ticketCache.has(id)) { let t = null; try { t = JSON.parse(fs.readFileSync(path.join(ticketsDir, id + '.json'), 'utf8')); } catch (e) { t = null; } if (t) ticketCache.set(id, t); else return { id, pack: view.pack || '' }; }
    return ticketCache.get(id);
  };
  let costs = { at: 0, map: new Map() };
  const costOf = sid => {
    if (Date.now() - costs.at > 30000) {
      const ss = (() => { try { return api.sessions(); } catch (e) { return null; } })();
      costs = { at: ss ? Date.now() : 0, map: new Map(((ss && ss.cards) || []).filter(c => c.cost && typeof c.cost.huf === 'number').map(c => [String(c.id).split(':').pop(), c.cost.huf])) };
    }
    return costs.map.has(sid) ? costs.map.get(sid) : null;
  };
  // every change on the link: a session that came from a launch ticket keeps its run record current
  link.subscribe(list => {
    for (const v of list) {
      if (!U.ID_RE.test(String(v.ticket || ''))) continue;
      try { U.upsert(runsDir, U.fromSession(v, { ticket: ticketOf(v.ticket, v), costHuf: costOf(v.id), prev: U.read(runsDir, v.ticket) })); } catch (e) { /* a full disk must not stop the board */ }
    }
  });
  const packList = () => packs.list(o.packsDir).packs;
  function proposals() {
    const d = A.readDecisions(decisionsFile).decided;
    return A.propose({ runs: U.list(runsDir, { limit: 200 }), rules, signals: (() => { try { return src.signals(); } catch (e) { return null; } })(), packs: packList() })
      .map(p => Object.assign(p, { status: d[p.id] ? d[p.id].status : 'open' }));
  }
  // accepting a proposal: the change goes through the same savers the page uses (packs.save keeps the old file in _previous/)
  function applyProposal(p) {
    const a = p.apply;
    if (p.kind === 'note' || !a) return { ok: true, hu: 'Tudomásul véve: a Q-sor a vágólapra másolható.' };
    if (p.kind === 'rule') {
      const r = R.save(rulesFile, { format: 'vrg-flight-rules', version: 1, triage: rules.triage, rules: rules.rules.map(x => (x.id === a.rule ? Object.assign({}, x, { value: a.value }) : x)) });
      if (r.ok) rules = r;
      return r.ok ? { ok: true, hu: 'Szabály módosítva: ' + a.rule + ' → ' + a.value + '.' } : r;
    }
    const cur = packList().find(x => x.id === a.pack);
    if (!cur) return { ok: false, hu: 'Nincs ilyen csomag: ' + a.pack + '.' };
    if (p.kind === 'switch') {
      const next = JSON.parse(JSON.stringify(cur));
      const ws = next.prompt.workspace;
      if (!ws || !Array.isArray(ws.prompts) || !ws.prompts[0]) return { ok: false, hu: 'A csomagnak nincs promptja.' };
      const pr = ws.prompts[0]; pr.pick = pr.pick || {}; pr.pick.on = [...new Set((pr.pick.on || []).concat(a.switch))];
      const r = packs.save(o.packsDir, next);
      return r.ok ? { ok: true, hu: a.switch + ' bekapcsolva: ' + cur.title + '.' } : r;
    }
    if (p.kind === 'revert') {
      const snap = U.readSnapshot(runsDir, a.pack, a.rev);
      if (!snap) return { ok: false, hu: 'Az előző változat nincs meg (' + a.rev + ').' };
      const next = JSON.parse(JSON.stringify(snap));
      next.id = cur.id; next.title = cur.title; next.note = cur.note;
      const keep = cur.prompt.workspace && cur.prompt.workspace.prompts, put = next.prompt.workspace && next.prompt.workspace.prompts;
      if (keep && put) put.forEach((x, i) => { if (keep[i]) x.text = keep[i].text; });   // the configuration comes back, the requests stay
      const r = packs.save(o.packsDir, next);
      return r.ok ? { ok: true, hu: cur.title + ': visszaállítva a ' + a.rev.slice(0, 6) + ' változatra.' } : r;
    }
    return { ok: false, hu: 'Ismeretlen javaslat.' };
  }
  if (o.fixtures) {
    // the fixture sessions behave like vrg-link: a ping every 5 s, and an andon stop ends the running turn as aborted
    for (const ev of fixture('link')) link.event(ev);
    const ids = [...new Set(fixture('link').map(ev => ev.session))];
    const beat = setInterval(() => { for (const id of ids) if (link.event({ session: id, kind: 'ping' }).stop) link.event({ session: id, kind: 'turn-end', reason: 'aborted' }); }, 5000);
    if (beat.unref) beat.unref();
  }
  const canSpawn = !o.fixtures && process.platform === 'win32';
  const spawn = o.spawn || ((exe, args) => { const c = require('child_process').spawn(exe, args, { detached: true, stdio: 'ignore', windowsHide: false }); c.unref(); return true; });

  // P6 E8: each local work line carries its .vrg-workpoint.json (read per call; fixtures keep what the page saved in memory)
  const wpSaved = new Map();
  const withWorkpoints = list => list.map(w => {
    if (w.kind !== 'local') return w;
    const wp = wpSaved.has(w.id) ? wpSaved.get(w.id) : o.fixtures ? (w.workpoint || null) : (w.exists === false ? null : WP.read(w.path));
    return Object.assign({}, w, { workpoint: wp });
  });
  const worklines = () => withWorkpoints(o.fixtures ? fixture('worklines') : W.collect({ workRoot: o.workRoot, backupRoot: o.backupRoot, full: o.full, run }));
  function saveWorkpoint(body) {
    const w = worklines().find(x => x.id === body.id);
    if (!w || w.kind !== 'local') return { ok: false, hu: 'Nincs ilyen helyi munkavonal.' };
    if (w.alarm === 'backup') return { ok: false, hu: 'BACKUP repó: oda nem írunk.' };
    if (body.pack && !packList().some(x => x.id === body.pack)) return { ok: false, hu: 'Nincs ilyen csomag: ' + body.pack + '.' };
    if (body.profile && !src.profiles().some(x => x.id === body.profile)) return { ok: false, hu: 'Nincs ilyen mod profil: ' + body.profile + '.' };
    const data = { pack: body.pack || '', profile: body.profile || '', note: typeof body.note === 'string' ? body.note : '' };
    if (o.fixtures) {   // the demo never writes into a work line: the file it would write is kept here
      const err = WP.check(Object.assign({ format: WP.FORMAT, version: WP.VERSION }, data));
      if (err.length) return { ok: false, hu: 'Munkapont: ' + err.join('; ') + '.' };
      const wp = { ok: true, pack: data.pack, profile: data.profile, note: data.note, saved: new Date().toISOString() };
      wpSaved.set(w.id, wp);
      return { ok: true, dryRun: true, workpoint: wp, hu: 'Próba: ' + w.name + '\\' + WP.FILE + ' nem íródott ki.' };
    }
    const r = WP.write(w.path, data);
    if (r.ok) wpSaved.delete(w.id);
    return r.ok ? { ok: true, workpoint: r.workpoint, hu: 'Munkapont mentve: ' + w.name + '\\' + WP.FILE + '.' } : r;
  }
  const api = {
    situation: () => {
      if (o.fixtures) return fixture('situation');
      return situation({ repo: o.repo, workRoot: o.workRoot, full: o.full, backupRoot: o.backupRoot, worklines: worklines(), accountsDir: o.accountsDir });
    },
    worklines: () => ({ worklines: worklines() }),
    sessions: () => (o.fixtures ? fixture('sessions') : src.sessions()),
    night: () => (o.fixtures ? fixture('night') : src.night()),
    signals: () => src.signals(),
    mods: () => ({ mods: src.mods(), profiles: src.profiles() }),
    env: q => src.env(q.get('account') === 'B' ? 'B' : 'A'),
    lists: () => src.lists(),
    packs: () => packs.list(o.packsDir),
    launches: () => ({ launches: L.recent(ticketsDir), dryRun: !canSpawn }),
    rules: () => ({ ...rules, metrics: R.METRICS }),
    runs: q => { const pk = /^[a-z0-9][a-z0-9-]{0,63}$/.test(q.get('pack') || '') ? q.get('pack') : ''; const all = U.list(runsDir, { pack: pk, limit: 200 }); return { runs: all.slice(0, 30), summary: U.summary(all) }; },
    learn: () => ({ proposals: proposals() }),
    telemetry: q => T.read({ nightRoot: o.nightRoot || (o.fixtures ? path.join(o.repo, 'Vezerlomezo', 'fixtures', 'night-telemetry') : path.join(o.full, 'night')), repo: o.repo, night: String(q.get('night') || '') }),
    stack: q => stack.anchors(String(q.get('q') || '').slice(0, 2000)),
    ticket: q => L.claim(ticketsDir, q.get('id')),
    link: () => ({ sessions: link.list() }),
    trail: q => link.trail(q.get('session')),                    // P6 E4: one linked session's timeline
    agents: () => agents.list(),
    contain: () => ({ results: contain.results() }),
    voice: () => voice.status(),                              // P7 E11
    offer: () => ({ offer: mirror.offerState(), launched: launchedFromPhone.slice(0, 5) }),   // P9: what the page shows of its offer
    mirror: () => mirror.build({ sessions: api.sessions(), link: link.list(), night: api.night(), contain: contain.results(), triage: rules.triage }),   // P7 E10
    config: () => ({ token, canLaunch: canSpawn, repo: o.fixtures ? 'H:\\VRG\\Full\\Planner_VRG_U100' : o.repo, accountsDir: o.fixtures ? { A: 'C:\\Users\\webag\\.claude', B: 'H:\\VRG\\Full\\home\\claude-account-b' } : o.accountsDir, fixtures: !!o.fixtures , canvas: canvasUrl() }),
  };

  const send = (res, code, body, type = 'application/json; charset=utf-8') => {
    res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
  const readBody = req => new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > 512 * 1024) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
  const node = () => { const p = path.join(path.dirname(o.repo), 'tools', 'node', 'node.exe'); return fs.existsSync(p) ? p : process.execPath; };
  const check = script => new Promise(resolve => execFile(node(), [path.join(o.repo, 'tools', script)], { cwd: o.repo, timeout: 60000, windowsHide: true, maxBuffer: 4 << 20 },
    (err, stdout, stderr) => resolve({ script, exit: err ? (typeof err.code === 'number' ? err.code : 1) : 0, tail: String(stdout + stderr).trim().split(/\r?\n/).slice(-12) })));

  const tokenOk = t => typeof t === 'string' && t.length === token.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(token));
  // the preflight again, here, from this server's own facts: what the page saw is not trusted
  const modDirs = () => src.mods().map(m => ({ name: m.name, dir: path.join(o.repo, 'ModKit', m.name), blocks: m.blocks || [] }));
  // the server's own preflight of a pack (the launch, and P9's offer to the phone, both use it)
  async function preflightOf(pack, acksIn) {
    const ws = E.readWorkspace(pack.prompt.workspace) || E.workspace();
    const pr = ws.prompts[ws.active];
    const assembled = E.assemble(pr, { target: 'desktop' });
    const gate = pr.text.trim() ? src.gate({ request: pr.text, text: assembled.text, mode: pack.prompt.gateMode }) : null;
    const wls = worklines();
    const sit = api.situation();
    const sa = pack.prompt.stack.inject && pr.text.trim() ? await stack.anchors(pr.text) : null;   // P6 E14: the Stack again, here
    const checks = M.preflight({ pack, worklines: wls, request: pr.text, check: E.check(E.clean(pr.pick)), gate: gate && gate.ok ? gate : null, mods: src.mods(), accounts: sit.accounts, anchors: sa && sa.available ? sa.anchors : undefined });
    const acks = Array.isArray(acksIn) ? acksIn.filter(a => typeof a === 'string') : [];
    return { pr, assembled, gate, wls, sa, checks, acks, v: M.verdict(checks, acks) };
  }
  async function launch(body) {
    if (!body || !tokenOk(body.token)) return { ok: false, hu: 'Érvénytelen jelző: töltsd újra a lapot.' };
    const pack = M.readPack(body.pack);
    if (!pack) return { ok: false, hu: 'Ez nem indítócsomag.' };
    const { pr, assembled, gate, wls, sa, checks, acks, v } = await preflightOf(pack, body.acks);
    if (v !== 'go') return { ok: false, verdict: v, checks, hu: v === 'nogo' ? 'NO-GO: ' + checks.filter(c => c.state === 'nogo').map(c => c.hu).join(' ') : 'TARTÁS: nyugtázatlan figyelmeztetés: ' + checks.filter(c => c.state === 'warn' && !acks.includes(c.id)).map(c => c.hu).join(' ') };
    const accountsDir = o.fixtures ? api.config().accountsDir : o.accountsDir;
    const made = L.makeTicket({ pack, worklines: wls, accountsDir, repo: o.repo, mods: modDirs(), promptText: gate && gate.ok && gate.prompt ? gate.prompt : assembled.text });
    if (!made.ok) return made;
    made.ticket.rev = U.rev(pack);                              // P4 E5: which revision of the pack ran
    if (sa && sa.available) {                                   // P6 E14: the chosen anchors ride on the ticket; vrg-link injects them
      const chosen = M.stackPick(pack, sa.anchors);
      if (chosen.length) made.ticket.stack = { anchors: chosen, text: stack.injection(chosen) };
    }
    try { U.snapshot(runsDir, pack, made.ticket.rev); } catch (e) { /* the launch does not depend on it */ }
    if (made.ticket.target === 'karanten') {                     // P7 E9: stage the sandbox, then the ticket (the record)
      const staged = o.fixtures && !o.contain ? { ok: true, dryRun: true, wsb: '', outbox: '' } : contain.stage({ ticket: made.ticket, prompt: made.prompt, settings: made.settings, worktreePath: made.ticket.worktreePath });
      if (!staged.ok) return staged;
      made.ticket.contain = { wsb: staged.wsb, outbox: staged.outbox, bytes: staged.bytes || 0 };
      L.write(ticketsDir, made);
      let up = false;
      if (canSpawn || o.spawn) { const [exe, args] = contain.spawnArgs(staged.wsb); up = !!spawn(exe, args); }
      return { ok: true, id: made.ticket.id, started: up, dryRun: !up, ticket: made.ticket, hu: up ? 'Karantén: a Windows Sandbox indul (' + made.ticket.id + '). Bent jelentkezz be; az eredmény az outboxba jön.' : 'Próbaindítás: a karantén-csomag elkészült, a Sandbox nem indult (' + made.ticket.id + ').' };
    }
    const files = L.write(ticketsDir, made);
    let started = false;
    if (canSpawn || o.spawn) { const [exe, args] = L.spawnArgs(o.repo, files.ticketPath); started = !!spawn(exe, args); }
    return { ok: true, id: made.ticket.id, started, dryRun: !started, ticket: made.ticket, hu: started ? 'Elindítva: új terminálfül (' + made.ticket.id + ').' : 'Próbaindítás: a jegy elkészült, semmi sem indult (' + made.ticket.id + ').' };
  }

  // P9: a launch offered to the phone. The pack must be GO here (with the acks the Founder gave on the PC); a karantén pack too.
  async function offer(body) {
    const pack = M.readPack(body.pack);
    if (!pack) return { ok: false, hu: 'Ez nem indítócsomag.' };
    const { pr, wls, checks, acks, v } = await preflightOf(pack, body.acks);
    if (v !== 'go') return { ok: false, verdict: v, hu: v === 'nogo' ? 'NO-GO: ez a csomag így nem ajánlható fel.' : 'TARTÁS: előbb nyugtázd a figyelmeztetéseket a PC-n.' };
    const wl = M.workpointOf(pack, wls);
    const words = (pr.text.match(/\S+/g) || []).length;
    const r = mirror.setOffer({ pack: body.pack, acks: acks.filter(a => checks.some(c => c.id === a)), rev: U.rev(pack), title: pack.title,
      workline: wl ? (wl.branch || wl.name || '') : '', words, checks: checks.filter(c => c.state !== 'go') });
    return { ...r, hu: 'Felajánlva a telefonnak 30 percre: ott a Mező döntéskártyáján indítható.' };
  }
  async function launchOffered(r) {
    const o = r.launch;
    if (!o) return { ok: false, id: r.id, choice: 'A', applied: false, err: 'gone', hu: 'A felajánlás közben lejárt vagy visszavonták.' };
    const pack = M.readPack(o.pack);   // the offer keeps the pack body it was offered with; launch() runs the whole preflight on it again
    const out = await launch({ token, pack: o.pack, acks: o.acks });
    if (!out.ok) { mirror.restoreOffer(o); return { ok: false, id: r.id, choice: 'A', applied: false, err: 'not-go', hu: 'Nem indult: ' + String(out.hu || '').slice(0, 160) }; }
    launchedFromPhone.unshift({ id: out.id, pack: pack.id, at: new Date().toISOString(), note: r.note || '' }); launchedFromPhone.length = Math.min(launchedFromPhone.length, 10);
    return { ok: true, id: r.id, choice: 'A', applied: true, ticket: out.id, hu: (out.dryRun ? 'Próbaindítás a PC-n: ' : 'Elindult a PC-n: ') + out.id + '.' };
  }
  const launchedFromPhone = [];

  const server = http.createServer(async (req, res) => {
    const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);
    if (!hosts.has(String(req.headers.host || ''))) return send(res, 403, { ok: false });
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    try {
      if (req.method === 'GET') {
        if (p === '/api/stream') {
          res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive', 'x-content-type-options': 'nosniff' });
          const push = list => res.write('event: link\ndata: ' + JSON.stringify({ sessions: list }) + '\n\n');
          push(link.list());
          const off = link.subscribe(push);
          const vpush = (type, data) => res.write('event: voice\ndata: ' + JSON.stringify({ type, data }) + '\n\n');   // P7 E11
          voiceSubs.add(vpush); req.on('close', () => voiceSubs.delete(vpush));
          const ka = setInterval(() => res.write(': ka\n\n'), 15000);
          req.on('close', () => { off(); clearInterval(ka); });
          return;
        }
        if (p.startsWith('/api/')) {
          const fn = api[p.slice(5)];
          return fn ? send(res, 200, await fn(url.searchParams)) : send(res, 404, { ok: false });
        }
        const f = FILES[p];
        if (!f) return send(res, 404, 'nincs', 'text/plain; charset=utf-8');
        res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
        return fs.createReadStream(f).on('error', () => res.end()).pipe(res);
      }
      if (req.method === 'POST') {
        // a JSON body only: a cross-site form cannot send this type without a preflight, which no CORS header here allows
        if (!/^application\/json\b/.test(String(req.headers['content-type'] || ''))) return send(res, 415, { ok: false });
        const body = await readBody(req);
        if (p === '/api/gate') return send(res, 200, src.gate({ request: body.request, text: body.text, mode: body.mode }));
        if (p === '/api/packs') { const r = packs.save(o.packsDir, body.pack); return send(res, r.ok ? 200 : 400, r); }
        if (p === '/api/link') return send(res, 200, link.event(body));
        if (p.startsWith('/api/voice/')) {                       // P7 E11: the dictation bridge (token; ids and chunks checked as main.js does)
          if (!tokenOk(body.token)) return send(res, 403, { ok: false, hu: 'Érvénytelen jelző.' });
          const act = p.slice('/api/voice/'.length);
          if (act === 'enable') return send(res, 200, await voice.enable(body.on === true));
          if (act === 'start') return send(res, 200, await voice.start({ mode: body.mode === 'command' ? 'command' : 'dictate', lang: ['auto', 'hu', 'en'].includes(body.lang) ? body.lang : undefined }));
          if (!VOICE_ID.test(String(body.id || ''))) return send(res, 400, { ok: false, hu: 'Nincs ilyen felvétel.' });
          if (act === 'chunk') return send(res, 200, typeof body.data === 'string' && body.data.length <= 90000 && /^[A-Za-z0-9+/]*={0,2}$/.test(body.data) ? voice.chunk({ id: body.id, data: body.data }) : { ok: false, hu: 'Érvénytelen hangdarab.' });
          if (act === 'stop') return send(res, 200, await voice.stop({ id: body.id }));
          if (act === 'cancel') return send(res, 200, voice.cancel({ id: body.id }));
          return send(res, 404, { ok: false });
        }
        if (p === '/api/workpoint') {   // P6 E8: the work line's own pack and mod profile (.vrg-workpoint.json in its root)
          if (!tokenOk(body.token)) return send(res, 400, { ok: false, hu: 'Érvénytelen jelző: töltsd újra a lapot.' });
          const r = saveWorkpoint(body);
          return send(res, r.ok ? 200 : 400, r);
        }
        if (p === '/api/lanes') {   // P3 E2: a new work lane (wt/<name> + .claude/worktrees/<name>, from main); a dry run in fixtures
          if (!tokenOk(body.token)) return send(res, 400, { ok: false, hu: 'Érvénytelen jelző: töltsd újra a lapot.' });
          const r = createLane({ run, workRoot: o.workRoot, plan: M.lanePlan(body.name, worklines()), dryRun: !!o.fixtures });
          return send(res, r.ok ? 200 : 400, r);
        }
        if (p === '/api/runs/verdict') {   // P4 E5: the Founder's verdict on one run
          if (!tokenOk(body.token)) return send(res, 400, { ok: false, hu: 'Érvénytelen jelző: töltsd újra a lapot.' });
          const r = U.verdict(runsDir, body.id, body);
          return send(res, r.ok ? 200 : 400, r);
        }
        if (p === '/api/learn') {   // P4 E12: accept (apply) or reject a proposal
          if (!tokenOk(body.token)) return send(res, 400, { ok: false, hu: 'Érvénytelen jelző: töltsd újra a lapot.' });
          const prop = proposals().find(x => x.id === body.id);
          if (!prop) return send(res, 404, { ok: false, hu: 'Ez a javaslat már nem áll fenn.' });
          if (prop.status !== 'open') return send(res, 400, { ok: false, hu: 'Erről már döntöttél.' });
          if (body.decision === 'reject') { A.decide(decisionsFile, prop.id, 'rejected'); return send(res, 200, { ok: true, hu: 'Elvetve.' }); }
          if (body.decision !== 'accept') return send(res, 400, { ok: false, hu: 'accept vagy reject.' });
          const r = applyProposal(prop);
          if (r.ok) A.decide(decisionsFile, prop.id, 'accepted');
          return send(res, r.ok ? 200 : 400, Object.assign({}, r, { qrow: prop.qrow }));
        }
        if (p === '/api/rules') {
          if (!tokenOk(body.token)) return send(res, 400, { ok: false, hu: 'Érvénytelen jelző: töltsd újra a lapot.' });
          const r = R.save(rulesFile, body.rules);
          if (r.ok) rules = r;
          return send(res, r.ok ? 200 : 400, r.ok ? { ...r, hu: 'Repülési szabályok mentve.' } : r);
        }
        if (p === '/api/mirror/preflight') {   // P7 E10: the page's current pack and preflight, for the phone's mirror
          if (!tokenOk(body.token)) return send(res, 400, { ok: false, hu: 'Érvénytelen jelző: töltsd újra a lapot.' });
          return send(res, 200, mirror.setPreflight(body));
        }
        if (p === '/api/mirror/answer') {      // P7 E10: an A/B/C answer from the phone (the relay holds the token)
          if (!tokenOk(body.token)) return send(res, 400, { ok: false, hu: 'Érvénytelen jelző.' });
          const r = mirror.answer(body, { link: link.list(), triage: rules.triage }, link);
          if (r.launch !== undefined) return send(res, 200, await launchOffered(r));   // P9: A on a launch offer
          return send(res, r.ok || r.err === 'not-live' ? 200 : 400, r);
        }
        if (p === '/api/mirror/offer') {       // P9: the page offers its pack to the phone (or withdraws it); GO here, or no offer
          if (!tokenOk(body.token)) return send(res, 400, { ok: false, hu: 'Érvénytelen jelző: töltsd újra a lapot.' });
          if (body.withdraw) { mirror.setOffer(null); return send(res, 200, { ok: true, hu: 'A felajánlás visszavonva.' }); }
          const r = await offer(body);
          return send(res, r.ok ? 200 : 400, r);
        }
        if (p === '/api/andon') {
          if (!tokenOk(body.token)) return send(res, 400, { ok: false, hu: 'Érvénytelen jelző: töltsd újra a lapot.' });
          return send(res, 200, link.andon(body.target === '*' ? '*' : String(body.target || ''), body.note));
        }
        if (p === '/api/launch') { const r = await launch(body); return send(res, r.ok ? 200 : 400, r); }
        if (p === '/api/checks') return send(res, 200, { ok: true, checks: await Promise.all([check('check-start.js'), check('check-catalog.js')]) });
        return send(res, 404, { ok: false });
      }
      return send(res, 405, { ok: false });
    } catch (e) {
      return send(res, 500, { ok: false, hu: String(e && e.message || e).slice(0, 160) });
    }
  });
  server.setPort = n => { port = n; };
  server.on('close', () => { voice.close().catch(() => {}); });   // P7 E11: whisper-server goes with the board
  server.link = link;
  return { server, options: o, api };
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--port');
  const port = Number(i >= 0 ? argv[i + 1] : process.env.VRG_MEZO_PORT || 8820);
  const { server, options } = createServer({ port });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}/`;
    console.log('Vezerlomezo: ' + url + (options.fixtures ? '  (fixtures)' : ''));
    if (!argv.includes('--no-open') && process.platform === 'win32') require('child_process').spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  });
}
module.exports = { createServer, defaults };
