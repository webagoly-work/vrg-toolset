// node --test Vezerlomezo/test/*.test.js — P7: E9 the karantén target (Windows Sandbox), E11 voice, E10 the phone mirror.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const M = require('../model.js');
const L = require('../lib/launch.js');
const { createContain, wsbXml } = require('../lib/contain.js');
const REPO = path.join(__dirname, '..', '..');

const tmp = p => fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-p7-' + p + '-'));
function gitRepo() {
  const d = tmp('wl');
  const g = (...a) => cp.execFileSync('git', a, { cwd: d });
  g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't');
  fs.writeFileSync(path.join(d, 'a.txt'), 'one\n'); fs.writeFileSync(path.join(d, '.gitignore'), 'secret.json\n');
  fs.writeFileSync(path.join(d, 'secret.json'), '{"token":"x"}');
  g('add', '-A'); g('commit', '-qm', 'base');
  return d;
}
function kit() {   // a Containment kit + a <full>\tools with node and git, in a temp folder
  const full = tmp('full');
  fs.mkdirSync(path.join(full, 'tools', 'node'), { recursive: true }); fs.writeFileSync(path.join(full, 'tools', 'node', 'node.exe'), '');
  fs.mkdirSync(path.join(full, 'tools', 'git', 'cmd'), { recursive: true });
  const root = path.join(full, 'Containment'); fs.mkdirSync(root);
  fs.copyFileSync(path.join(REPO, 'Containment', 'profiles.json'), path.join(root, 'profiles.json'));
  return { full, root };
}
const pack = target => {
  const p = M.blankPack(); p.id = 'probe'; p.title = 'Próba'; p.session.target = target; p.session.permissionMode = 'auto';
  p.workpoint = { kind: 'repo', worktree: '', cwd: '.' }; p.mods = { load: 'plugin-dir', use: ['vrg-guard', 'vrg-link'] }; return p;
};

// ------------------------------------------------------------------ E9
test('E9: the agent profile exists: network on, clipboard off, inbox and outbox', () => {
  const b = JSON.parse(fs.readFileSync(path.join(REPO, 'Containment', 'profiles.json'), 'utf8')).profiles.find(p => p.id === 'agent');
  assert.ok(b && b.network && !b.clipboard && b.inbox && b.outbox);
});

test('E9: preflight for karantén: a copy of HEAD, login inside, no guard or automain warning; a free folder is NO-GO', () => {
  const wl = { id: 'main', kind: 'local', isMain: true, branch: 'main', path: 'H:\\x', dirty: 2, ahead: 0 };
  const ch = M.preflight({ pack: pack('karanten'), worklines: [wl], request: 'próba', mods: [], accounts: { A: true, B: false } });
  const ids = ch.map(c => c.id + ':' + c.state);
  assert.ok(ids.includes('contain:go') && ids.includes('containDirty:warn') && ids.includes('containLogin:info'));
  assert.ok(!ids.some(i => /^(guard|automain|dirty|target):/.test(i)), ids.join(' '));
  const free = M.preflight({ pack: Object.assign(pack('karanten'), { workpoint: { kind: 'free', worktree: '', cwd: '.' } }), worklines: [{ id: 'free', kind: 'free', path: 'H:\\free' }], request: 'x', mods: [] });
  assert.ok(free.some(c => c.id === 'contain' && c.state === 'nogo'));
  assert.match(M.command(pack('karanten'), { worklines: [wl] }).text, /Windows Sandbox/);
});

test('E9: a karantén ticket carries no mods and no account folder; a terminal ticket still does', () => {
  const wl = { id: 'main', kind: 'local', isMain: true, branch: 'main', path: '/w' };
  const mods = [{ name: 'vrg-guard', dir: '/m/g' }, { name: 'vrg-link', dir: '/m/l' }];
  const p = pack('karanten'); p.session.account = 'B';
  const k = L.makeTicket({ pack: p, worklines: [wl], accountsDir: { B: '/b' }, mods, promptText: 'x' });
  assert.equal(k.ok, true, k.hu);
  assert.deepEqual(k.ticket.plugins, []); assert.equal(k.ticket.configDir, null); assert.equal(k.ticket.target, 'karanten'); assert.equal(k.ticket.worktreePath, '/w');
  assert.equal(L.makeTicket({ pack: pack('terminal'), worklines: [wl], mods, promptText: 'x' }).ticket.plugins.length, 2);
  assert.equal(L.makeTicket({ pack: pack('asztal'), worklines: [wl], mods, promptText: 'x' }).ok, false);
});

test('E9: stage writes a read-only inbox (HEAD only, nothing gitignored), a .wsb with the right maps, and run.cmd in CRLF', () => {
  const wlDir = gitRepo(); const { full, root } = kit();
  fs.writeFileSync(path.join(wlDir, 'a.txt'), 'dirty, not committed\n');
  const C = createContain({ repo: path.join(full, 'Planner_VRG_U100'), full, root });
  const ticket = { id: '20261203-230000-abcd', title: 'Próba', model: 'sonnet', effort: 'high', permissionMode: 'auto', branch: 'main', repo: path.join(full, 'Planner_VRG_U100') };
  const st = C.stage({ ticket, prompt: 'Tedd "ezt" meg\nkét sorban', settings: { effortLevel: 'high' }, worktreePath: wlDir });
  assert.equal(st.ok, true, st.hu);
  const names = cp.execFileSync('tar', ['-tf', path.join(st.inbox, 'work.tar')]).toString().split('\n').filter(Boolean);
  assert.ok(names.includes('a.txt') && !names.includes('secret.json'), names.join(','));
  const job = JSON.parse(fs.readFileSync(path.join(st.inbox, 'job.json'), 'utf8'));
  assert.equal(job.format, 'vrg-contain-job'); assert.equal(job.permissionMode, 'auto'); assert.match(job.head, /^[0-9a-f]{40}$/);
  const xml = fs.readFileSync(st.wsb, 'utf8');
  assert.match(xml, /<Networking>Enable<\/Networking>/); assert.match(xml, /<ClipboardRedirection>Disable<\/ClipboardRedirection>/);
  const maps = [...xml.matchAll(/<SandboxFolder>([^<]+)<\/SandboxFolder><ReadOnly>(\w+)/g)].map(m => m[1] + '=' + m[2]);
  assert.deepEqual(maps, ['C:\\Containment\\inbox=true', 'C:\\Containment\\outbox=false', 'C:\\vrg\\node=true', 'C:\\vrg\\git=true']);
  assert.match(xml, new RegExp('<HostFolder>' + st.outbox.replace(/[\\.]/g, '\\$&') + '</HostFolder>'), 'only this run\'s outbox is writable');
  const run = fs.readFileSync(path.join(st.inbox, 'run.cmd'), 'utf8');
  assert.ok(run.includes('\r\n') && !/[^\r]\n/.test(run), 'run.cmd is CRLF');
  assert.ok(/^[\x00-\x7f]*$/.test(run), 'run.cmd is ASCII');
  assert.equal(fs.readFileSync(path.join(st.inbox, 'start.js'), 'utf8'), fs.readFileSync(path.join(REPO, 'Vezerlomezo', 'contain', 'start.js'), 'utf8'));
  assert.equal(C.stage({ ticket, prompt: 'x', worktreePath: tmp('nogit') }).ok, false);
  assert.match(C.spawnArgs(st.wsb)[0], /WindowsSandbox\.exe$/);
});

test('E9: start.js (what runs in the sandbox) unpacks, runs claude with the prompt as one argument, and returns a patch', () => {
  const wlDir = gitRepo(); const { full, root } = kit();
  const C = createContain({ repo: path.join(full, 'r'), full, root });
  const ticket = { id: '20261203-231500-wxyz', title: 'Próba', model: 'opus', effort: 'high', permissionMode: 'auto', branch: 'main', repo: '/r/Planner_VRG_U100' };
  const prompt = 'Írd át "a.txt"-t\n& del *';
  const st = C.stage({ ticket, prompt, settings: {}, worktreePath: wlDir });
  // a fake claude: records its argv, edits a file, writes a transcript where claude would
  const home = tmp('home'), fake = path.join(tmp('fake'), 'claude.js');
  fs.writeFileSync(fake, "const fs=require('fs'),p=require('path');fs.writeFileSync('a.txt','two\\n');fs.writeFileSync('new.txt','x\\n');" +
    "const d=p.join(process.env.VRG_CONTAIN_HOME,'.claude','projects','w');fs.mkdirSync(d,{recursive:true});fs.writeFileSync(p.join(d,'s.jsonl'),JSON.stringify(process.argv.slice(2))+'\\n');");
  const env = Object.assign({}, process.env, { VRG_CONTAIN_IN: st.inbox, VRG_CONTAIN_OUT: st.outbox, VRG_CONTAIN_WORK: tmp('work'), VRG_CONTAIN_CLAUDE: fake, VRG_CONTAIN_HOME: home });
  cp.execFileSync(process.execPath, [path.join(st.inbox, 'start.js')], { env, stdio: 'pipe' });
  const r = JSON.parse(fs.readFileSync(path.join(st.outbox, 'result.json'), 'utf8'));
  assert.equal(r.format, 'vrg-contain-result'); assert.equal(r.exit, 0); assert.equal(r.files, 2);
  const patch = fs.readFileSync(path.join(st.outbox, 'work.patch'), 'utf8');
  assert.match(patch, /\+two/); assert.match(patch, /new file mode/);
  const argv = JSON.parse(fs.readFileSync(path.join(st.outbox, 'transcripts', 's.jsonl'), 'utf8'));
  assert.equal(argv[argv.length - 1], prompt, 'the prompt arrives whole, quotes, newline and & included');
  assert.deepEqual(argv.slice(0, 4), ['--model', 'opus', '--permission-mode', 'auto']);
  // the patch applies to the host's work line
  cp.execFileSync('git', ['apply', '--check', path.join(st.outbox, 'work.patch')], { cwd: wlDir });
  const res = C.results();
  assert.equal(res[0].id, ticket.id); assert.equal(res[0].state, 'kesz'); assert.equal(res[0].files, 2); assert.ok(res[0].patchBytes > 0);
});

test('E9: start.js finds claude behind the npm shim', () => {
  const { resolveClaude } = require('../contain/start.js');
  const d = tmp('node');
  fs.mkdirSync(path.join(d, 'node_modules', '@anthropic-ai', 'claude-code'), { recursive: true });
  fs.writeFileSync(path.join(d, 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js'), '');
  fs.writeFileSync(path.join(d, 'claude.cmd'), '@ECHO off\r\nendLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*\r\n');
  const saved = process.env.VRG_CONTAIN_CLAUDE; delete process.env.VRG_CONTAIN_CLAUDE;
  try {
    const r = resolveClaude(d);
    assert.equal(r[0], path.join(d, 'node.exe'));
    assert.equal(r[1][0], path.join(d, 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js'));
    assert.equal(resolveClaude(tmp('empty')), null);
  } finally { if (saved !== undefined) process.env.VRG_CONTAIN_CLAUDE = saved; }
});

test('E9: results read an outbox as untrusted data (fixtures: one done, one still open)', () => {
  const C = createContain({ repo: REPO, root: path.join(REPO, 'Vezerlomezo', 'fixtures', 'contain') });
  const r = C.results();
  assert.deepEqual(r.map(x => x.state), ['fut', 'kesz']);
  assert.equal(r[1].files, 2); assert.equal(r[1].exit, 0);
  const xml = wsbXml({ network: false, clipboard: false }, [{ host: 'C:\\a&b', guest: 'C:\\g', readOnly: true }], 'cmd <x>', 0);
  assert.match(xml, /C:\\a&amp;b/); assert.match(xml, /cmd &lt;x&gt;/); assert.ok(!/MemoryInMB/.test(xml));
});

// ------------------------------------------------------------------ the server (fixtures)
const http = require('http');
const { createServer } = require('../serve.js');
let srv, port, token, packsDir;
test.before(async () => {
  packsDir = tmp('packs');
  for (const n of fs.readdirSync(path.join(REPO, 'control', 'launch'))) if (n.endsWith('.json')) fs.copyFileSync(path.join(REPO, 'control', 'launch', n), path.join(packsDir, n));
  srv = createServer({ fixtures: true, packsDir, ticketsDir: tmp('tickets'), runsDir: tmp('runs'), port: 1 }).server;
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  port = srv.address().port; srv.setPort(port);
  token = (await req('GET', '/api/config')).json.token;
});
test.after(() => new Promise(r => srv.close(r)));
function req(method, p, { body } = {}) {
  return new Promise((resolve, reject) => {
    const data = body == null ? null : JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: Object.assign({ host: 'localhost:' + port }, data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}) }, res => {
      let s = ''; res.setEncoding('utf8'); res.on('data', c => { s += c; });
      res.on('end', () => { let json = null; try { json = JSON.parse(s); } catch (e) { /* text */ } resolve({ code: res.statusCode, json, text: s }); });
    });
    r.on('error', reject); if (data) r.write(data); r.end();
  });
}

test('E9 server: a karantén launch is a dry run in fixtures; /api/contain lists the demo outbox', async () => {
  const gm = JSON.parse(fs.readFileSync(path.join(packsDir, 'go-mobile.json'), 'utf8'));
  gm.session.target = 'karanten';
  gm.prompt.workspace.prompts[0].text = 'GO MOBILE: próbáld ki az ismeretlen csomagot.';
  const r = await req('POST', '/api/launch', { body: { pack: gm, acks: ['containDirty', 'dirty', 'automain'], token } });
  assert.equal(r.json.ok, true, r.json.hu + ' ' + JSON.stringify(r.json.checks || []));
  assert.equal(r.json.dryRun, true); assert.equal(r.json.ticket.target, 'karanten'); assert.deepEqual(r.json.ticket.plugins, []);
  assert.match(r.json.hu, /karantén/i);
  const c = (await req('GET', '/api/contain')).json;
  assert.deepEqual(c.results.map(x => x.id), ['20261203-224010-m3k8', '20261203-221500-q7x2']);
});

// ------------------------------------------------------------------ E11: the dictation bridge (the Asztal's voice IPC over HTTP)
test('E11: /api/voice needs the token, checks ids and chunks, and runs a fake dictation to its final text', async () => {
  assert.equal((await req('POST', '/api/voice/enable', { body: { on: true } })).code, 403);
  const st0 = (await req('GET', '/api/voice')).json;
  assert.equal(st0.engine, 'fake'); assert.equal(st0.enabled, false);
  assert.equal((await req('POST', '/api/voice/start', { body: { token, mode: 'dictate' } })).json.ok, false, 'off: no recording');
  assert.equal((await req('POST', '/api/voice/enable', { body: { token, on: true } })).json.enabled, true);
  const { id } = (await req('POST', '/api/voice/start', { body: { token, mode: 'dictate', lang: 'hu' } })).json;
  assert.match(id, /^v\d+$/);
  assert.equal((await req('POST', '/api/voice/chunk', { body: { token, id: '../x', data: 'AAAA' } })).code, 400);
  assert.equal((await req('POST', '/api/voice/chunk', { body: { token, id, data: 'not base64!' } })).json.ok, false);
  const second = Buffer.alloc(32000).toString('base64');                 // 1 s of silence at 16 kHz PCM16
  for (let i = 0; i < 3; i++) assert.notEqual((await req('POST', '/api/voice/chunk', { body: { token, id, data: second } })).json.ok, false);
  const fin = (await req('POST', '/api/voice/stop', { body: { token, id } })).json;
  assert.ok(fin.text && fin.text.length > 3, JSON.stringify(fin));
  assert.equal((await req('POST', '/api/voice/enable', { body: { token, on: false } })).json.enabled, false);
});

test('E11: the page gets the Asztal\'s own voice.js and the bridge, which stays out of the Asztal', async () => {
  const html = (await req('GET', '/')).text;
  assert.ok(html.indexOf('/voice-bridge.js') < html.indexOf('/voice.js') && html.indexOf('/voice.js') < html.indexOf('/mezo.js'));
  assert.equal((await req('GET', '/voice.js')).text, fs.readFileSync(path.join(REPO, 'Dashboard', 'page', 'voice.js'), 'utf8'));
  assert.match((await req('GET', '/voice-bridge.js')).text, /if \(W\.vrg && W\.vrg\.voice\) return;/);
});

// ------------------------------------------------------------------ E10: the phone mirror (lib/mirror.js + /api/mirror)
const { createMirror } = require('../lib/mirror.js');
test('E10: decisions for blocked / burning / stalled linked sessions only; A hides it until it changes; B and C pull the andon', () => {
  let t = Date.parse('2026-12-03T22:00:00Z');
  const X = createMirror({ now: () => t });
  const s = (id, o) => Object.assign({ id, pack: 'go-mobile', cwd: 'H:\\VRG\\secret\\path', live: true, working: true, turns: 2, stops: 0, turnRefusals: 0, actAt: t, lastPrompt: 'titok' }, o);
  const link = [s('aaaa0001', { turnRefusals: 3 }), s('aaaa0002', { actAt: t - 12 * 60000 }), s('aaaa0003', {}), s('aaaa0004', { live: false })];
  const m = X.build({ sessions: { available: false }, link, night: null, contain: [], triage: null });
  assert.equal(m.format, 'vrg-mezo-mirror'); assert.equal(m.version, 1);
  assert.deepEqual(m.decisions.map(d => [d.id, d.state]), [['link:aaaa0001', 'blocked'], ['link:aaaa0002', 'stalled']]);
  assert.deepEqual(m.decisions[0].options.map(o => o.key), ['A', 'B', 'C']); assert.equal(m.decisions[0].options[0].default, true);
  assert.equal(m.band.look, 2); assert.equal(m.band.counts.working, 1); assert.equal(m.band.counts.idle, 1);
  assert.ok(!/secret|titok/.test(JSON.stringify(m)), 'no paths, no prompt text');
  const calls = [];
  const fake = { andon: (target, note) => { calls.push([target, note]); return { ok: true, n: target === '*' ? 3 : 1 }; } };
  const cur = () => ({ link, triage: null });
  const d0 = m.decisions[0];
  assert.equal(X.answer({ id: d0.id, sha: 'ffffffffffff', choice: 'B' }, cur(), fake).err, 'changed');
  assert.equal(X.answer({ id: 'link:nope0000', sha: d0.sha, choice: 'B' }, cur(), fake).err, 'gone');
  assert.equal(X.answer({ id: d0.id, sha: d0.sha, choice: 'D' }, cur(), fake).err, 'bad-request');
  assert.equal(X.answer({ id: '../x', sha: d0.sha, choice: 'A' }, cur(), fake).err, 'bad-request');
  assert.equal(calls.length, 0);
  // A: hidden while it stays the same, back when it changes
  assert.equal(X.answer({ id: d0.id, sha: d0.sha, choice: 'A' }, cur(), fake).applied, true);
  assert.deepEqual(X.build({ link, triage: null }).decisions.map(d => d.id), ['link:aaaa0002']);
  link[0].turns = 3;
  assert.deepEqual(X.build({ link, triage: null }).decisions.map(d => d.id), ['link:aaaa0001', 'link:aaaa0002']);
  // B: this session; C: every live one
  const d1 = X.build({ link, triage: null }).decisions[1];
  const b = X.answer({ id: d1.id, sha: d1.sha, choice: 'B', note: 'állj' }, cur(), fake);
  assert.equal(b.ok, true); assert.deepEqual(calls[0], ['aaaa0002', 'állj']);
  const d2 = X.build({ link, triage: null }).decisions[0];
  assert.equal(X.answer({ id: d2.id, sha: d2.sha, choice: 'C' }, cur(), fake).n, 3); assert.equal(calls[1][0], '*');
  const none = { andon: () => ({ ok: true, n: 0 }) };
  assert.equal(X.answer({ id: d2.id, sha: d2.sha, choice: 'B' }, cur(), none).err, 'not-live');
});

test('E10: the preflight the page reports is shown for 10 minutes, cleaned; cards and night and karantén are summarised', () => {
  let t = Date.parse('2026-12-03T22:00:00Z');
  const X = createMirror({ now: () => t });
  assert.equal(X.setPreflight({ verdict: 'maybe' }).ok, false);
  assert.equal(X.setPreflight({ pack: 'go-mobile', verdict: 'hold', checks: [{ id: 'dirty', state: 'warn', hu: 'piszkos' }, { id: 'x', state: 'evil', hu: 'y' }] }).ok, true);
  const sessions = JSON.parse(fs.readFileSync(path.join(REPO, 'Vezerlomezo', 'fixtures', 'sessions.json'), 'utf8'));
  const night = JSON.parse(fs.readFileSync(path.join(REPO, 'Vezerlomezo', 'fixtures', 'night.json'), 'utf8'));
  const contain = [{ id: '20261203-221500-q7x2', title: 'p', state: 'kesz', files: 2, insertions: 5, deletions: 1, patch: 'H:\\x\\work.patch', outbox: 'H:\\x' }];
  const m = X.build({ sessions, link: [], night, contain, triage: null });
  assert.deepEqual(m.preflight.checks, [{ id: 'dirty', state: 'warn', hu: 'piszkos' }]); assert.equal(m.preflight.verdict, 'hold');
  assert.equal(m.top[0].state, 'blocked'); assert.equal(m.top[0].kind, 'session'); assert.ok(m.top.length <= 6);
  assert.equal(m.night.total, 12); assert.equal(m.night.done, 12);
  assert.deepEqual(Object.keys(m.contain[0]).sort(), ['deletions', 'files', 'id', 'insertions', 'state', 'title']);
  assert.ok(!JSON.stringify(m).includes('Mobile/www'), 'a card\'s last lines stay on the PC');
  t += 11 * 60000;
  assert.equal(X.build({ link: [] }).preflight, null);
});

test('E10 server + relay: GET /api/mirror, the page\'s preflight (token), and relay-mezo.js over loopback', async () => {
  const m = (await req('GET', '/api/mirror')).json;
  assert.equal(m.format, 'vrg-mezo-mirror'); assert.ok(m.top.length > 0); assert.ok(m.night);
  assert.equal((await req('POST', '/api/mirror/preflight', { body: { verdict: 'go', checks: [] } })).code, 400);
  assert.equal((await req('POST', '/api/mirror/preflight', { body: { token, pack: 'go-mobile', verdict: 'go', checks: [] } })).json.ok, true);
  assert.equal((await req('POST', '/api/mirror/answer', { body: { id: 'link:aaaa0001', sha: '0123456789ab', choice: 'A' } })).code, 400);
  const Z = require(path.join(REPO, 'Planner', 'projects', 'varler-planner', 'tools', 'relay-mezo.js'));
  const relay = Z.createMezo({ port });
  const mm = await relay.mirror();
  assert.equal(mm.ok, true); assert.equal(mm.mirror.preflight.pack, 'go-mobile');
  const gone = await relay.answer({ id: 'link:aaaa0001', sha: '0123456789ab', choice: 'B' });
  assert.equal(gone.ok, false); assert.equal(gone.err, 'gone');
  assert.equal((await relay.answer({ id: 'link:aaaa0001; rm', sha: '0123456789ab', choice: 'B' })).reason, 'Rossz válasz.');
  const off = await Z.createMezo({ port: 1 }).mirror();
  assert.equal(off.ok, false); assert.match(off.reason, /nem fut/);
  assert.equal(Z.boardPort({ VRG_MEZO_PORT: '80' }), 8820); assert.equal(Z.boardPort({ VRG_MEZO_PORT: '9001' }), 9001);
});
