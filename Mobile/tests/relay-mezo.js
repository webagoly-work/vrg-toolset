#!/usr/bin/env node
// Mobile/tests/relay-mezo.js — the Vezérlőmező mirror for the phone (Vezérlőmező P7 E10, WP M75; relay-mezo.js).
// The answer's shape check, and the relay against a stubbed board: the mirror passes through only as vrg-mezo-mirror v1, an
// answer fetches the board's token and posts it (the token never comes back), and a board that is down reads as "nem fut".
// Then the real thing: a fixtures board (Vezerlomezo/serve.js) and a real relay: off without --mezo, an untrusted phone refused, a
// paired phone reading the mirror and stopping a blocked linked session with B (the andon reaches the session's next ping).
//
//   node Mobile/tests/relay-mezo.js
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), crypto = require('crypto');
const { spawn } = require('child_process');
const REPO = path.resolve(__dirname, '..', '..');
const TOOLS = path.join(REPO, 'Planner/projects/varler-planner/tools');
const Z = require(path.join(TOOLS, 'relay-mezo.js'));
const WS = require(path.join(REPO, 'Planner/projects/varler-planner/node_modules/ws'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-mezo-'));

function get(port, p) {
  return new Promise((res, rej) => {
    const req = http.request({ host: '127.0.0.1', port, path: p }, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res({ status: r.statusCode, body: b })); });
    req.on('error', rej); req.end();
  });
}
function phone(port) {
  const ws = new WS(`ws://127.0.0.1:${port}`);
  const got = []; let seq = 0;
  ws.on('message', d => { try { got.push(JSON.parse(d.toString())); } catch (e) { } });
  const send = (type, payload, to) => ws.send(JSON.stringify(Object.assign({ v: 1, from: 'phone', seq: ++seq, t: Date.now(), type, payload }, to ? { to } : {})));
  const wait = async (type, n, ms) => {
    for (let i = 0; i < (ms || 4000) / 50; i++) { const m = got.filter(x => x.type === type); if (m.length >= (n || 1)) return m[m.length - 1]; await sleep(50); }
    return null;
  };
  const c = { ws, got, send, wait };
  c.ready = new Promise(r => ws.on('open', r)).then(async () => { send('hello', { role: 'phone', app: 'vrg-mobile', caps: ['mezo'] }); c.welcome = await wait('welcome'); return c; });
  return c;
}
async function pairPhone(port) {
  const a = await phone(port).ready;
  const code = /&c=([0-9a-f]{32})/.exec(JSON.parse((await get(port, '/pair/code.json')).body).link)[1];
  const key = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  a.send('pair', { code, device: 'Teszt telefon', pub: key.publicKey.export({ format: 'der', type: 'spki' }).toString('base64') }, 'relay');
  return { a, paired: await a.wait('paired') };
}
function relay(port, env) {
  const r = spawn(process.execPath, [path.join(TOOLS, 'phone-relay-server.js'), String(port)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: Object.assign({}, process.env, { RELAY_PAIRED_FILE: path.join(TMP, `paired-${port}.json`), RELAY_OPEN_DRY: '1', RELAY_PORTS: '', RELAY_CLAUDE: '', RELAY_FILES: '',
      RELAY_MEZO: '', RELAY_BOARD_DIR: path.join(TMP, `board-${port}`) }, env),
  });
  r.log = ''; r.stdout.on('data', d => r.log += d); r.stderr.on('data', d => r.log += d);
  return r;
}
function boardPost(port, p, body) {
  return new Promise((res, rej) => {
    const data = JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port, method: 'POST', path: p, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } },
      r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res(JSON.parse(b))); });
    req.on('error', rej); req.end(data);
  });
}

let fails = 0, count = 0;
const ok = (c, m) => { count++; console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };

(async () => {
  ok(JSON.stringify(Z.cleanAnswer({ id: 'link:abc123', sha: '0123456789ab', choice: 'B', note: 'x'.repeat(500), extra: 1 })) ===
    JSON.stringify({ id: 'link:abc123', sha: '0123456789ab', choice: 'B', note: 'x'.repeat(200) }), 'cleanAnswer keeps four fields, cuts the note');
  for (const bad of [null, {}, { id: 'link:abc123', sha: '0123456789ab', choice: 'D' }, { id: 'link:abc123', sha: 'XYZ', choice: 'A' },
    { id: 'cmd:abc123', sha: '0123456789ab', choice: 'A' }, { id: 'link:../../x', sha: '0123456789ab', choice: 'A' }])
    ok(Z.cleanAnswer(bad) === null, 'cleanAnswer refuses ' + JSON.stringify(bad));

  // the shared fixture the phone's MezoMsgs test reads (WP M75): the board's own builder made it, so the shape is the board's
  const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'mezo-mirror-v1.json'), 'utf8'));
  const d0 = fx.decisions[0];
  ok(fx.format === 'vrg-mezo-mirror' && fx.version === 1 && d0 && /^link:/.test(d0.id) && /^[0-9a-f]{12}$/.test(d0.sha) && d0.options.map(o => o.key).join('') === 'ABC',
    'fixtures/mezo-mirror-v1.json: the format, a decision with id, sha and A/B/C');
  ok(['band', 'top', 'preflight', 'night', 'contain'].every(k => k in fx) && fx.top.every(r => r.kind && r.state && r.hu), 'the fixture: band, top rows, preflight, night, karantén');

  const seen = [];
  const board = (m, v) => async (port, method, p, body) => {
    seen.push([method, p, body]);
    if (p === '/api/mirror') return { status: 200, body: m };
    if (p === '/api/config') return { status: 200, body: { token: 'tok' } };
    return { status: 200, body: v };
  };
  const mir = { format: 'vrg-mezo-mirror', version: 1, decisions: [] };
  let r = await Z.createMezo({ request: board(mir) }).mirror();
  ok(r.ok && r.mirror === mir, 'the mirror passes through');
  r = await Z.createMezo({ request: board({ format: 'other', version: 1 }) }).mirror();
  ok(!r.ok && /ismeretlen/.test(r.reason), 'another format is refused');
  seen.length = 0;
  r = await Z.createMezo({ request: board(mir, { ok: true, applied: true, hu: 'Rendben.', token: 'leak?' }) }).answer({ id: 'link:abc123', sha: '0123456789ab', choice: 'A' });
  ok(r.ok && r.applied && r.hu === 'Rendben.' && !('token' in r), 'an answer: ok, applied, the board\'s words, no token back');
  ok(seen[1][1] === '/api/mirror/answer' && seen[1][2].token === 'tok' && seen[1][2].choice === 'A', 'the answer is posted with the board\'s token');
  const down = async () => { throw new Error('ECONNREFUSED'); };
  r = await Z.createMezo({ request: down }).answer({ id: 'link:abc123', sha: '0123456789ab', choice: 'B' });
  ok(!r.ok && /nem fut/.test(r.reason), 'a board that is down: "nem fut"');

  // ---- the real relay against a fixtures board ---------------------------------------------------------
  console.log('phone-relay-server.js + Vezerlomezo/serve.js (fixtures)');
  const R = require(path.join(REPO, 'Vezerlomezo', 'lib', 'rules.js'));
  const rulesFile = path.join(TMP, 'rules.json');   // the 3-refusal stop rule off, so the session stays "blocked" for the phone
  R.save(rulesFile, Object.assign({}, R.DEFAULTS, { rules: R.DEFAULTS.rules.map(x => Object.assign({}, x, { on: false })) }));
  const { createServer } = require(path.join(REPO, 'Vezerlomezo', 'serve.js'));
  const bs = createServer({ fixtures: true, ticketsDir: path.join(TMP, 't'), runsDir: path.join(TMP, 'r'), rulesFile, port: 1 }).server;
  await new Promise(r => bs.listen(0, '127.0.0.1', r));
  const bport = bs.address().port; bs.setPort(bport);
  const sid = 'mezo0001';
  for (const ev of [{ kind: 'start', ticket: '', cwd: 'C:\\x', model: 'opus' }, { kind: 'turn-start', turn: 't1' }])
    await boardPost(bport, '/api/link', Object.assign({ session: sid }, ev));
  for (let i = 0; i < 3; i++) await boardPost(bport, '/api/link', { session: sid, kind: 'tool', tool: 'Bash', denied: true });

  const off = relay(47396, { VRG_MEZO_PORT: String(bport) });
  await sleep(900);
  const o = await pairPhone(47396);
  o.a.send('mezo.mirror', {}, 'relay');
  const om = await o.a.wait('mezo');
  ok(om && om.payload.ok === false && om.payload.on === false && /--mezo/.test(om.payload.reason), 'off without --mezo, and says how to turn it on');
  o.a.ws.close(); off.kill();

  const on = relay(47397, { RELAY_MEZO: '1', VRG_MEZO_PORT: String(bport) });
  await sleep(900);
  const u = await phone(47397).ready;
  u.send('mezo.mirror', {}, 'relay');
  const um = await u.wait('mezo');
  ok(um && um.payload.trusted === false && !um.payload.mirror, 'an untrusted phone is refused');
  u.ws.close();
  const { a: ph, paired } = await pairPhone(47397);
  ok(paired && paired.payload.ok, 'the phone pairs');
  ph.send('mezo.mirror', {}, 'relay');
  const m1 = await ph.wait('mezo');
  const mm = m1 && m1.payload.mirror;
  const d = mm && mm.decisions.find(x => x.id === 'link:' + sid);
  ok(m1 && m1.payload.ok && mm.format === 'vrg-mezo-mirror' && d && d.state === 'blocked', 'the mirror arrives with the blocked session as a decision');
  ok(!JSON.stringify(mm).includes('C:\\\\x'), 'the linked session\'s folder is not in it');
  ph.send('mezo.answer', { id: d.id, sha: '000000000000', choice: 'B' }, 'relay');
  const a0 = await ph.wait('mezo.answered');
  ok(a0 && a0.payload.ok === false && a0.payload.err === 'changed', 'an answer to another sha is refused: "changed"');
  ph.send('mezo.answer', { id: d.id, sha: d.sha, choice: 'B', note: 'Állj, megnézem.' }, 'relay');
  const a1 = await ph.wait('mezo.answered', 2);
  ok(a1 && a1.payload.ok && a1.payload.applied && !('token' in a1.payload), 'B with the right sha: applied, no token in the answer');
  ph.send('mezo.mirror', {}, 'relay');
  const m2 = await ph.wait('mezo', 2);
  ok(m2 && !m2.payload.mirror.decisions.some(x => x.id === d.id) && m2.payload.mirror.top.some(x => x.id === sid && x.state === 'stopping'), 'while it stops, it is no decision (LEÁLLÍTÁS… in the top rows)');
  const ping = await boardPost(bport, '/api/link', { session: sid, kind: 'ping' });
  ok(ping.stop === true && /megnézem/.test(ping.note || ''), 'the session\'s next ping carries the stop and the note');
  ok(/Vezérlőmező tükör a telefonon: BEKAPCSOLVA/.test(on.log) && JSON.parse((await get(47397, '/whoami')).body).mezo === true, 'the banner and /whoami say it is on');
  ph.ws.close(); on.kill(); bs.close();
  await sleep(300);
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* a file still open */ }

  console.log(fails ? `\n${fails} of ${count} FAILED` : `\nall ok (${count})`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
