// node --test Vezerlomezo/test/*.test.js — P9: a launch offered to the phone (MULTI-LEVEL-CONTROL §4.4, "runs approved from the phone").
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { createMirror, LAUNCH_OPTIONS, OFFER_MS } = require('../lib/mirror.js');
const REPO = path.join(__dirname, '..', '..');
const tmp = p => fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-p9-' + p + '-'));

test('mirror: an offer is one launch:<id> decision with B as the default; names and counts only; it lapses after 30 minutes', () => {
  let t = 1e12;
  const X = createMirror({ now: () => t });
  assert.equal(X.build({}).decisions.length, 0);
  const r = X.setOffer({ pack: { secret: 'the request text' }, acks: ['dirty'], rev: 'r1', title: 'GO MOBILE', workline: 'main', words: 12, checks: [{ id: 'dirty', state: 'warn', hu: '3 változás' }] });
  assert.ok(r.ok && /^[0-9a-f]{12}$/.test(r.id));
  const d = X.build({}).decisions[0];
  assert.equal(d.id, 'launch:' + r.id); assert.equal(d.state, 'offer');
  assert.deepEqual(d.options, LAUNCH_OPTIONS); assert.equal(d.options.find(o => o.default).key, 'B');
  assert.match(d.why, /main · 12 szó · nyugtázva: 1/);
  assert.ok(!JSON.stringify(X.build({})).includes('the request text'), 'the pack body never goes out');
  assert.equal(X.offerState().title, 'GO MOBILE');
  t += OFFER_MS + 1;
  assert.equal(X.build({}).decisions.length, 0); assert.equal(X.offerState(), null);
});

test('mirror answers: B hides it until offered again, C withdraws it, A hands the offer to the server once; a stale sha is refused', () => {
  const X = createMirror({ now: () => 1e12 });
  X.setOffer({ pack: {}, acks: [], rev: 'r1', title: 'x', workline: 'main', words: 1, checks: [] });
  const d = X.build({}).decisions[0];
  const cur = { link: [], triage: undefined };
  assert.equal(X.answer({ id: d.id, sha: 'aaaaaaaaaaaa', choice: 'A' }, cur, null).err, 'changed');
  assert.equal(X.answer({ id: d.id, sha: d.sha, choice: 'B' }, cur, null).applied, true);
  assert.equal(X.build({}).decisions.length, 0, 'B: hidden');
  assert.ok(X.offerState(), 'B: still offered on the PC');
  X.setOffer({ pack: {}, acks: [], rev: 'r1', title: 'x', workline: 'main', words: 1, checks: [] });
  const d2 = X.build({}).decisions[0];
  assert.notEqual(d2.id, d.id, 'a new offer is a new decision');
  const a = X.answer({ id: d2.id, sha: d2.sha, choice: 'A', note: 'mehet' }, cur, null);
  assert.equal(a.applied, false); assert.equal(a.launch.rev, 'r1'); assert.equal(a.note, 'mehet');
  assert.equal(X.offerState(), null, 'taken off the board');
  X.restoreOffer(a.launch); assert.ok(X.offerState(), 'a failed launch puts it back');
  const d3 = X.build({}).decisions[0];
  assert.equal(X.answer({ id: d3.id, sha: d3.sha, choice: 'C' }, cur, null).applied, true);
  assert.equal(X.offerState(), null);
});

// ------------------------------------------------------------------ the server (fixtures) and the relay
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
const pack = () => { const gm = JSON.parse(fs.readFileSync(path.join(packsDir, 'go-mobile.json'), 'utf8')); gm.prompt.workspace.prompts[0].text = 'GO MOBILE: folytasd az M75-öt a telefonon.'; return gm; };
const ACKS = ['dirty', 'automain'];

test('server: an offer needs the token and a GO preflight here; the phone starts it through the relay, once', async () => {
  assert.equal((await req('POST', '/api/mirror/offer', { body: { pack: pack(), acks: ACKS } })).code, 400, 'no token');
  const hold = (await req('POST', '/api/mirror/offer', { body: { token, pack: pack(), acks: [] } })).json;
  assert.equal(hold.ok, false); assert.match(hold.hu, /TARTÁS/);
  const r = (await req('POST', '/api/mirror/offer', { body: { token, pack: pack(), acks: ACKS } })).json;
  assert.equal(r.ok, true, r.hu);
  const st = (await req('GET', '/api/offer')).json;
  assert.equal(st.offer.id, r.id); assert.deepEqual(st.launched, []);
  const Z = require(path.join(REPO, 'Planner', 'projects', 'varler-planner', 'tools', 'relay-mezo.js'));
  const relay = Z.createMezo({ port });
  const m = (await relay.mirror()).mirror;
  const d = m.decisions.find(x => x.id === 'launch:' + r.id);
  assert.ok(d, 'the mirror carries the offer'); assert.ok(!JSON.stringify(m).includes('folytasd az M75'), 'never the request text');
  const go = await relay.answer({ id: d.id, sha: d.sha, choice: 'A', note: 'mehet' });
  assert.equal(go.ok, true, go.hu); assert.equal(go.applied, true); assert.match(go.hu, /Próbaindítás a PC-n: /);
  const after = (await req('GET', '/api/offer')).json;
  assert.equal(after.offer, null); assert.equal(after.launched[0].note, 'mehet'); assert.equal(after.launched[0].pack, 'go-mobile');
  assert.equal((await req('GET', '/api/launches')).json.launches[0].id, after.launched[0].id, 'the ticket is in the launch log');
  const again = await relay.answer({ id: d.id, sha: d.sha, choice: 'A' });
  assert.equal(again.ok, false); assert.equal(again.err, 'gone', 'one offer, one launch');
});

test('server: a NO-GO pack cannot be offered and leaves the earlier offer; withdraw removes it', async () => {
  const gm = pack();
  const r = (await req('POST', '/api/mirror/offer', { body: { token, pack: gm, acks: ACKS } })).json;
  assert.equal(r.ok, true, r.hu);
  // a NO-GO pack (a drive root as writable) cannot be offered, and the refusal leaves the earlier offer in place
  const bad = pack(); bad.fence = { writable: ['H:\\'], deny: [] };
  const no = (await req('POST', '/api/mirror/offer', { body: { token, pack: bad, acks: ACKS } })).json;
  assert.equal(no.ok, false); assert.match(no.hu, /NO-GO/);
  assert.equal((await req('GET', '/api/offer')).json.offer.id, r.id, 'a refused offer leaves the earlier one in place');
  assert.equal((await req('POST', '/api/mirror/offer', { body: { token, withdraw: true } })).json.ok, true);
  assert.equal((await req('GET', '/api/offer')).json.offer, null);
  assert.equal((await req('GET', '/api/mirror')).json.decisions.filter(d => d.id.startsWith('launch:')).length, 0);
});

test('relay-mezo: launch:<id> passes the shape check; anything else after the prefix does not', () => {
  const Z = require(path.join(REPO, 'Planner', 'projects', 'varler-planner', 'tools', 'relay-mezo.js'));
  assert.ok(Z.cleanAnswer({ id: 'launch:0123456789ab', sha: '0123456789ab', choice: 'A' }));
  assert.equal(Z.cleanAnswer({ id: 'launch:../x', sha: '0123456789ab', choice: 'A' }), null);
  assert.equal(Z.cleanAnswer({ id: 'start:0123456789ab', sha: '0123456789ab', choice: 'A' }), null);
});

// ------------------------------------------------------------------ P9: every mod's blocks.json matches its code
test('every ModKit mod with blocks.json names the same ids and locks as its hooks (BLOCK_IDS, LOCKED), and gates the unlocked ones', () => {
  const mk = path.join(REPO, 'ModKit');
  const mods = fs.readdirSync(mk).filter(n => fs.existsSync(path.join(mk, n, 'blocks.json')));
  assert.deepEqual(mods.sort(), ['vrg-band', 'vrg-guard', 'vrg-link']);
  for (const m of mods) {
    const cat = JSON.parse(fs.readFileSync(path.join(mk, m, 'blocks.json'), 'utf8'));
    assert.equal(cat.format, 'vrg-modkit-blocks'); assert.equal(cat.version, 1); assert.equal(cat.mod, m);
    const code = fs.readdirSync(path.join(mk, m, 'hooks')).filter(f => /\.tsx?$/.test(f)).map(f => fs.readFileSync(path.join(mk, m, 'hooks', f), 'utf8')).join('\n');
    const list = re => JSON.parse('[' + re.exec(code)[1].replace(/'/g, '"') + ']');
    const ids = list(/BLOCK_IDS = \[([^\]]*)\]/), locked = list(/LOCKED: ReadonlySet<string> = new Set\(\[([^\]]*)\]\)/);
    assert.deepEqual(cat.blocks.map(b => b.id), ids, m);
    assert.deepEqual(cat.blocks.filter(b => b.locked).map(b => b.id).sort(), locked.sort(), m);
    for (const id of ids.filter(i => !locked.includes(i))) assert.match(code, new RegExp("isOn\\('" + id + "'\\)"), m + ': ' + id + ' is gated');
    const pj = JSON.parse(fs.readFileSync(path.join(mk, m, '.claude-plugin', 'plugin.json'), 'utf8'));
    assert.ok(pj.userConfig && pj.userConfig.off, m + ': the off option is declared');
  }
});

test('makeTicket: each mod in use gets its own off option, under both plugin names', () => {
  const M = require('../model.js'); const L = require('../lib/launch.js');
  const raw = JSON.parse(fs.readFileSync(path.join(REPO, 'control', 'launch', 'go-mobile.json'), 'utf8'));
  raw.mods = { use: ['vrg-guard', 'vrg-band', 'vrg-link'], load: 'plugin-dir', off: { 'vrg-band': ['go-line'], 'vrg-link': ['prompt-text', 'andon'] } };
  const MAIN = 'H:\\VRG\\Full\\Planner_VRG_U100';
  const mods = ['vrg-guard', 'vrg-band', 'vrg-link'].map(name => ({ name, dir: MAIN + '\\ModKit\\' + name,
    blocks: JSON.parse(fs.readFileSync(path.join(REPO, 'ModKit', name, 'blocks.json'), 'utf8')).blocks.map(b => ({ id: b.id, locked: !!b.locked })) }));
  const wl = [{ id: 'main', kind: 'local', isMain: true, name: 'main', branch: 'main', path: MAIN }];
  const r = L.makeTicket({ pack: M.readPack(raw), worklines: wl, accountsDir: { A: 'C:\\Users\\x\\.claude' }, repo: MAIN, mods, promptText: 'x' });
  assert.ok(r.ok, r.hu);
  assert.deepEqual(r.settings.pluginConfigs, {
    'vrg-band': { options: { off: 'go-line' } }, 'vrg-band@vrg': { options: { off: 'go-line' } },
    'vrg-link': { options: { off: 'prompt-text' } }, 'vrg-link@vrg': { options: { off: 'prompt-text' } },
  });
});
