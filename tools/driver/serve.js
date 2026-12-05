#!/usr/bin/env node
// tools/driver/serve.js - driver control on http://127.0.0.1:8817 (MULTI-LEVEL-CONTROL §3.2, VZ-09; START O, catalog `hajtomu`).
//
//   GET  /api/drivers            the allow-list (Mobile/catalogue/drivers.json)
//   GET  /api/runs               vrg-run summaries, newest first
//   GET  /api/runs/<id>          one run record (vrg-run v1)
//   POST /api/runs               {driver, until:"HH:mm"} starts an allow-listed driver, detached, as START C -> N -> 1 does
//   POST /api/runs/<id>/stop     writes the driver's STOP file (the current part finishes, the closing runs still run)
//   GET  /                       a one-screen status page
//
// Local only: the caller must be this PC (127.x, ::1 or one of its own addresses), the Host header must name this PC
// (no DNS rebinding) and a POST must come from the same origin (or no Origin at all: curl, the Asztal). The M12 rule.
// It does not have to run all night: the drivers are independent processes and this only reads their records.
//   node tools/driver/serve.js [port]          VRG_DRIVER_DRY=1 starts nothing (prints what it would start)
'use strict';
const http = require('http');
const os = require('os');
const { createControl } = require('./control');

const PORT = Number(process.argv.slice(2).find(a => /^\d+$/.test(a))) || Number(process.env.DRIVER_PORT) || 8817;

function ownAddresses() {
  const out = [];
  for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) out.push(a.address);
  return out;
}
const OWN = ownAddresses();
function isLocal(ip) {
  const a = String(ip || '').replace(/^::ffff:/, '');
  return a === '::1' || a.startsWith('127.') || OWN.includes(a);
}
function isLocalHost(h) {
  const x = String(h || '').replace(/:\d+$/, '').replace(/^\[|\]$/g, '').toLowerCase();
  return x === 'localhost' || isLocal(x);
}

function createServer(control) {
  return http.createServer((req, res) => {
    const send = (code, obj, type) => {
      const body = type ? obj : JSON.stringify(obj);
      res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(body);
    };
    if (!isLocal(req.socket.remoteAddress) || !isLocalHost(req.headers.host)) { send(403, { ok: false, reason: 'csak erről a gépről' }); return; }
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    if (req.method === 'POST') {
      const origin = req.headers.origin;
      if (origin && origin !== 'http://' + req.headers.host) { send(403, { ok: false, reason: 'más eredetű kérés' }); return; }
      let body = '';
      req.on('data', d => { body += d; if (body.length > 4096) req.destroy(); });
      req.on('end', () => {
        let j = {};
        try { j = body ? JSON.parse(body) : {}; } catch (e) { send(400, { ok: false, reason: 'hibás JSON' }); return; }
        let r;
        if (p === '/api/runs') r = control.start({ driver: j.driver, until: j.until });
        else { const m = /^\/api\/runs\/([0-9a-z-]+)\/stop$/.exec(p); r = m ? control.stop({ run: m[1], by: 'serve.js' }) : { ok: false, code: 404, reason: 'nincs ilyen út' }; }
        send(r.ok ? 200 : (r.code || 400), r);
      });
      return;
    }
    if (req.method !== 'GET') { send(405, { ok: false }); return; }
    if (p === '/api/drivers') { send(200, { ok: true, drivers: control.drivers() }); return; }
    if (p === '/api/runs') { send(200, { ok: true, runs: control.runs({ limit: 20 }) }); return; }
    const m = /^\/api\/runs\/([0-9a-z-]+)$/.exec(p);
    if (m) { const r = control.run(m[1]); send(r.ok ? 200 : 404, r); return; }
    if (p === '/') { send(200, page(control), 'text/html; charset=utf-8'); return; }
    send(404, { ok: false, reason: 'nincs ilyen út' });
  });
}

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function page(control) {
  const rows = control.runs({ limit: 10 }).map(r => `<tr><td>${esc(r.id)}</td><td>${esc(r.state)}</td><td>${esc(r.until)}</td><td>` +
    Object.entries(r.roles).map(([n, v]) => `${esc(n)}: ${esc(v.state)} ${v.done}/${v.total}${v.current ? ' · ' + esc(v.current) : ''}`).join('<br>') +
    `</td><td>${r.decisions}</td></tr>`).join('') || '<tr><td colspan="5">még nincs futás</td></tr>';
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Hajtómű</title>
<style>body{font:14px system-ui;margin:16px;background:#0b1a24;color:#d7e6ee}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #234;padding:6px;text-align:left;vertical-align:top}</style>
<h1>Hajtómű · futások</h1><p>tools/driver/serve.js · ${esc(control.runsDir)}</p>
<table><tr><th>Futás</th><th>Állapot</th><th>Zárás</th><th>Szerepek</th><th>Kérdések</th></tr>${rows}</table>
<p>Hajtóművek: ${control.drivers().map(d => esc(d.id)).join(', ')}. Indítás: POST /api/runs {driver, until}; leállítás: POST /api/runs/&lt;id&gt;/stop.</p>`;
}

if (require.main === module) {
  const control = createControl();
  createServer(control).listen(PORT, '127.0.0.1', () => {
    console.log('VRG Hajtomu (driver control): http://127.0.0.1:' + PORT + '/   runs: ' + control.runsDir + (process.env.VRG_DRIVER_DRY === '1' ? '   (dry run)' : ''));
  });
}
module.exports = { createServer, isLocal, isLocalHost };
