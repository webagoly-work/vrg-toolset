#!/usr/bin/env node
// Mobile/tests/relay-driver.js - the Hajtómű channel on a real relay (MULTI-LEVEL-CONTROL VZ-13; WP M74's Hajtómű panel).
// An untrusted phone is refused; a paired phone lists the drivers and the runs (from vrg-run records in a temp folder) and reads
// one run's parts; start/stop are refused without --drivers, and with RELAY_DRIVERS=1 start (dry: VRG_DRIVER_DRY) and stop work.
//   node Mobile/tests/relay-driver.js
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
const runrec = require(path.join(REPO, 'tools/driver/runrec.js'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-rdriver-'));
const RUNS = path.join(TMP, 'runs');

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
  c.ready = new Promise(r => ws.on('open', r)).then(async () => { send('hello', { role: 'phone', app: 'vrg-mobile', caps: ['driver'] }); c.welcome = await wait('welcome'); return c; });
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
      RELAY_MEZO: '', RELAY_BOARD_DIR: path.join(TMP, `board-${port}`), VRG_REVIEW_DIR: path.join(TMP, 'review'), VRG_RUNS_DIR: RUNS, VRG_DRIVER_DRY: '1', RELAY_DRIVERS: '' }, env),
  });
  r.log = ''; r.stdout.on('data', d => r.log += d); r.stderr.on('data', d => r.log += d);
  return r;
}

let fails = 0, count = 0;
const ok = (c, m) => { count++; console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };

(async () => {
  // the fixture run is the night a start at 05:30 would make, whatever the clock says now
  const U = runrec.parseUntil('05:30');
  const ev = (event, role, more) => runrec.record(Object.assign({ event, driver: 'night-review', role, until: U }, more || {}), { dir: RUNS });
  ev('start', 'quality', { total: 2 }); ev('part-start', 'quality', { part: 'planner-src' });
  ev('part-ok', 'quality', { part: 'planner-src', note: 'exit=0 turns=12 cost=$0.40' }); ev('part-start', 'quality', { part: 'launcher' });
  ev('start', 'observer', { total: 2 });
  const RUN = runrec.runIdOf('night-review', U);

  // ---- read only (no --drivers) ----
  let r = relay(47386, {});
  await sleep(900);
  const u = await phone(47386).ready;
  u.send('driver.list', {}, 'relay');
  const ul = await u.wait('driver');
  ok(ul && ul.payload.ok === false && ul.payload.trusted === false && !ul.payload.runs, 'an untrusted phone is refused');
  u.ws.close();
  let { a: ph, paired } = await pairPhone(47386);
  ok(paired && paired.payload.ok, 'the phone pairs');
  ph.send('driver.list', {}, 'relay');
  const L = (await ph.wait('driver')).payload;
  ok(L.ok && L.control === false && L.drivers[0].id === 'night-review' && L.drivers[0].until === '07:00', 'list: the allow-listed drivers, control off');
  ok(L.runs[0].id === RUN && L.runs[0].roles.quality.current === 'launcher' && L.runs[0].roles.quality.done === 1, 'list: the run summary with the current part');
  ph.send('driver.status', { run: RUN }, 'relay');
  const S = (await ph.wait('driver.status')).payload;
  ok(S.ok && S.run.roles.quality.parts.map(p => p.id + ':' + p.state).join(',') === 'planner-src:done,launcher:running', 'status: each part with its state');
  ph.send('driver.status', { run: '../etc' }, 'relay');
  ok((await ph.wait('driver.status', 2)).payload.code === 400, 'status: a bad run id is refused');
  ph.send('driver.start', { driver: 'night-review', until: '07:00' }, 'relay');
  const st0 = (await ph.wait('driver.started')).payload;
  ok(st0.ok === false && st0.code === 403 && /--drivers/.test(st0.reason), 'start without --drivers: refused');
  ph.send('driver.stop', { run: RUN }, 'relay');
  ok((await ph.wait('driver.stopped')).payload.code === 403, 'stop without --drivers: refused');
  ok(JSON.parse((await get(47386, '/whoami')).body).drivers === false, '/whoami says drivers: false');
  ph.ws.close(); r.kill(); await sleep(300);

  // ---- with --drivers ----
  r = relay(47385, { RELAY_DRIVERS: '1' });
  await sleep(900);
  ({ a: ph } = await pairPhone(47385));
  ph.send('driver.list', {}, 'relay');
  ok((await ph.wait('driver')).payload.control === true, 'list: control on');
  ph.send('driver.start', { driver: 'rm-rf', until: '07:00' }, 'relay');
  ok((await ph.wait('driver.started')).payload.code === 403, 'start: an unknown driver is refused');
  ph.send('driver.start', { driver: 'night-review', until: '7 óra' }, 'relay');
  ok((await ph.wait('driver.started', 2)).payload.code === 400, 'start: until must be HH:mm');
  ph.send('driver.start', { driver: 'night-review', until: '05:30' }, 'relay');
  ok((await ph.wait('driver.started', 3)).payload.code === 409, 'start: refused while that night\'s run is going');
  ph.send('driver.stop', { run: RUN }, 'relay');
  const sp = (await ph.wait('driver.stopped')).payload;
  ok(sp.ok && sp.run === RUN && runrec.read(RUN, { dir: RUNS }).stopRequested, 'stop: the request is in the run record');
  ev('finish', 'quality'); ev('finish', 'observer');
  ph.send('driver.start', { driver: 'night-review', until: '05:30' }, 'relay');
  const st = (await ph.wait('driver.started', 4)).payload;
  ok(st.ok && st.dry && st.until === '05:30' && /night-review$/.test(st.run), 'start: accepted (dry run: no process)');
  ok(JSON.parse((await get(47385, '/whoami')).body).drivers === true, '/whoami says drivers: true');
  ph.ws.close(); r.kill();
  await sleep(300);
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* a file still open */ }
  console.log(fails ? `\n${fails} of ${count} FAILED` : `\nall ok (${count})`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
