// relay-living.js - the living console's channel of the phone relay (docs/living/PHONE-STREAM.md, route A).
//
//   living.open {} -> living {ok, port, path, started, proxy:{on, token}} | {ok:false, code, reason}
//
// The phone does not get a stream of its own here: it opens the living console's phone page (tools/living/phone.html)
// through the relay's /p/<port>/ proxy, which already admits paired phones only. This module makes sure the living
// server is there: when nothing answers on its port it starts `living.js --serve <port> --headless --bind 127.0.0.1`
// (this PC only; the relay is the way in) and stops it again when the relay stops. The living server takes the relay's
// x-vrg-via header from 127.0.0.1 instead of its ?k= token (living.js viaRelay). Trusted phones only; needs --ports.
'use strict';
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..', '..', '..');
const LIVING = path.join(REPO, 'tools', 'living', 'living.js');

// GET /core.js answers 200 without a token only on the living server, so it tells ours from any other program on the port
function probe(port, ms) {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/core.js', timeout: ms || 800 }, (r) => {
      let head = ''; r.on('data', (d) => { if (head.length < 200) head += d; }); r.on('end', () => resolve(r.statusCode === 200 && /LivingCore|living console/.test(head)));
    });
    req.on('timeout', () => req.destroy()); req.on('error', () => resolve(false));
  });
}

function createLiving(opts = {}) {
  const port = opts.port || Number(process.env.VRG_LIVING_PORT) || 8822;
  let child = null;

  async function ensure() {
    if (await probe(port)) return { ok: true, started: false };
    if (!child || child.exitCode != null) {
      child = spawn(process.execPath, [LIVING, '--serve', String(port), '--headless', '--bind', '127.0.0.1'],
        { stdio: 'ignore', windowsHide: true, env: Object.assign({}, process.env, opts.env || {}) });
      child.on('error', () => { child = null; });
    }
    for (let i = 0; i < 25; i++) { await new Promise((r) => setTimeout(r, 200)); if (await probe(port, 400)) return { ok: true, started: true }; }
    return { ok: false, code: 503, reason: 'Az Élő konzol nem indult el a PC-n (port ' + port + ' foglalt vagy a Node hibát adott).' };
  }

  // the answer to living.open; `token` is the relay's proxy pass for this phone (relay-ports.js createGate)
  async function open(proxyOn, token) {
    if (!proxyOn) return { ok: false, code: 403, reason: 'Az Élő konzol a relé proxyján át nyílik: a relét --ports kapcsolóval kell indítani (Mobile\\mobile.cmd relay így indítja).' };
    const r = await ensure();
    if (!r.ok) return r;
    return { ok: true, port, path: '/', started: r.started, proxy: { on: true, token } };
  }

  function stop() { if (child && child.exitCode == null) { try { child.kill(); } catch (e) { /* already gone */ } } child = null; }

  return { open, ensure, stop, port };
}

module.exports = { createLiving, probe };
