#!/usr/bin/env node
// Mobile/tests/relay-living.js - the Élő konzol on a real relay (docs/living/PHONE-STREAM.md, route A).
// An untrusted phone is refused; without --ports a paired phone is told why; with --ports the relay starts the living
// server (this PC only, a test port) and hands back a pass; through /p/<port>/ the page and the event stream come
// without the living token, while straight to the living server without the token is refused.
//   node Mobile/tests/relay-living.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');
const REPO = path.resolve(__dirname, '..', '..');
const TOOLS = path.join(REPO, 'Planner/projects/varler-planner/tools');
const WS = require(path.join(REPO, 'Planner/projects/varler-planner/node_modules/ws'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-rliving-'));
const LIVING_PORT = 18822;

function get(port, p, headers, keepOpen) {
  return new Promise((res, rej) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, headers: headers || {} }, r => {
      let b = '';
      r.on('data', d => { b += d; if (keepOpen && b.length > 20) { req.destroy(); res({ status: r.statusCode, body: b, type: r.headers['content-type'] }); } });
      r.on('end', () => res({ status: r.statusCode, body: b, type: r.headers['content-type'] }));
    });
    req.on('error', e => keepOpen ? null : rej(e)); req.end();
  });
}
function phone(port) {
  const ws = new WS(`ws://127.0.0.1:${port}`);
  const got = []; let seq = 0;
  ws.on('message', d => { try { got.push(JSON.parse(d.toString())); } catch (e) { } });
  const send = (type, payload, to) => ws.send(JSON.stringify(Object.assign({ v: 1, from: 'phone', seq: ++seq, t: Date.now(), type, payload }, to ? { to } : {})));
  const wait = async (type, n, ms) => {
    for (let i = 0; i < (ms || 8000) / 50; i++) { const m = got.filter(x => x.type === type); if (m.length >= (n || 1)) return m[m.length - 1]; await sleep(50); }
    return null;
  };
  const c = { ws, got, send, wait };
  c.ready = new Promise(r => ws.on('open', r)).then(async () => { send('hello', { role: 'phone', app: 'vrg-mobile', caps: ['living'] }); c.welcome = await wait('welcome'); return c; });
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
      RELAY_MEZO: '', RELAY_DRIVERS: '', RELAY_BOARD_DIR: path.join(TMP, `board-${port}`), VRG_REVIEW_DIR: path.join(TMP, 'review'), VRG_LIVING_PORT: String(LIVING_PORT) }, env),
  });
  r.log = ''; r.stdout.on('data', d => r.log += d); r.stderr.on('data', d => r.log += d);
  return r;
}

let fails = 0, count = 0;
const ok = (c, m) => { count++; console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };

(async () => {
  // ---- without --ports ----
  let r = relay(47384, {});
  await sleep(900);
  const u = await phone(47384).ready;
  u.send('living.open', {}, 'relay');
  const ul = await u.wait('living');
  ok(ul && ul.payload.ok === false && ul.payload.trusted === false, 'an untrusted phone is refused');
  u.ws.close();
  let { a: ph, paired } = await pairPhone(47384);
  ok(paired && paired.payload.ok, 'the phone pairs');
  ph.send('living.open', {}, 'relay');
  const n0 = (await ph.wait('living')).payload;
  ok(n0.ok === false && n0.code === 403 && /--ports/.test(n0.reason), 'without --ports: refused, with the reason');
  ph.ws.close(); r.kill(); await sleep(300);

  // ---- with --ports ----
  r = relay(47383, { RELAY_PORTS: '1' });
  await sleep(900);
  ({ a: ph } = await pairPhone(47383));
  ph.send('living.open', {}, 'relay');
  const o = (await ph.wait('living', 1, 9000)).payload;
  ok(o && o.ok && o.port === LIVING_PORT && o.path === '/' && o.started === true && /^[0-9a-f]{32}$/.test(o.proxy.token), 'open: the living server started, a pass for the proxy');
  ph.send('living.open', {}, 'relay');
  const o2 = (await ph.wait('living', 2, 9000)).payload;
  ok(o2 && o2.ok && o2.started === false, 'open again: it is already running');

  const direct = await get(LIVING_PORT, '/');
  ok(direct.status === 403, 'straight to the living server without its token: 403');
  const forged = await get(LIVING_PORT, '/', { 'x-vrg-via': 'relay', 'cf-ray': 'x' });
  ok(forged.status === 403, 'a relay mark with a Cloudflare header: 403');

  const first = await get(47383, `/p/${LIVING_PORT}/?vrg_t=${o.proxy.token}`);
  ok(first.status === 302, 'through the relay: the pass becomes a cookie (302)');
  const cookie = 'vrg_ports=' + o.proxy.token;
  const page = await get(47383, `/p/${LIVING_PORT}/`, { cookie });
  ok(page.status === 200 && /LivingCore|core\.js/.test(page.body), 'through the relay: the phone page');
  const core = await get(47383, `/p/${LIVING_PORT}/core.js`, { cookie });
  ok(core.status === 200 && /createField/.test(core.body), 'through the relay: core.js');
  const ev = await get(47383, `/p/${LIVING_PORT}/events?k=`, { cookie }, true);
  ok(ev.status === 200 && /event-stream/.test(ev.type || '') && /retry: 3000/.test(ev.body), 'through the relay: the event stream');
  const nopass = await get(47383, `/p/${LIVING_PORT}/`);
  ok(nopass.status === 403, 'through the relay without a pass: 403');

  ph.ws.close(); r.kill();
  await sleep(800);
  const gone = await new Promise(res => { const q = http.get({ host: '127.0.0.1', port: LIVING_PORT, path: '/core.js', timeout: 800 }, () => res(false)); q.on('error', () => res(true)); q.on('timeout', () => { q.destroy(); res(true); }); });
  ok(gone, 'the relay stops the living server it started');
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* a file still open */ }
  console.log(fails ? `\n${fails} of ${count} FAILED` : `\nall ok (${count})`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
