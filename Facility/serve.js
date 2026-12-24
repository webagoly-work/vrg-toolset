// The VRG Facility on 127.0.0.1:8826, with its live view (the running Claude Code sessions as people at work).
//   node Facility/serve.js [--port 8826] [--no-open] [--minutes 45]
// GET /side      the section (side view), what opens first        GET / the map of the tools with its own live view
// GET /api/live   SSE; its `page` event carries the built pages' time, so an open page can load a newer one itself
//               : a `vrg-facility-live` snapshot (live.js) whenever it changes
// It also serves the repo root, so the page's repo-relative fallback links (../../Planner/..., ../../Calculator/...) open the real tools.
// Reads transcripts, never writes. Loopback only; the Host header must be this port's (no DNS rebinding); no CORS headers.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { createLive } = require('./live.js');
const os = require('os');
const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2), arg = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const PORT = Number(arg('--port') || process.env.PORT || 8826);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const PAGE = '/Facility/dist/vrg-facility.html', SIDE = '/Facility/dist/vrg-facility-side.html';

function createServer({ live, port, every = 800 }) {
  const HOSTS = new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);
  const clients = new Set(); let last = '', timer = null, built = '';
  const stamp = () => { try { return [PAGE, SIDE].map(p => Math.round(fs.statSync(path.join(ROOT, p)).mtimeMs)).join('-'); } catch (e) { return built; } };
  const page = () => 'event: page\ndata: ' + built + '\n\n';
  const tick = () => {
    let snap; try { snap = live.poll(); } catch (e) { return; }
    const { at, ...body } = snap, key = JSON.stringify(body);
    if (key === last) return;
    last = key; for (const c of clients) c.write('data: ' + JSON.stringify(snap) + '\n\n');
  };
  const stop = res => { clients.delete(res); if (!clients.size) { clearInterval(timer); timer = null; last = ''; } };
  const server = http.createServer((req, res) => {
    if (!HOSTS.has(String(req.headers.host || '').toLowerCase())) { res.writeHead(403).end('host'); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400).end('bad request'); return; }
    if (rel === '/') { res.writeHead(302, { Location: PAGE }).end(); return; }
    if (rel === '/side') { res.writeHead(302, { Location: SIDE }).end(); return; }
    if (rel === '/api/live') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      clients.add(res); req.on('close', () => stop(res)); built = stamp();
      try { res.write('data: ' + JSON.stringify(live.poll()) + '\n\n'); } catch (e) { res.write(': unreadable\n\n'); }
      res.write(page());
      if (!timer) { let n = 0; timer = setInterval(() => { tick(); if (n % 4 === 3) { const b = stamp(); if (b !== built) { built = b; for (const c of clients) c.write(page()); } } if (++n % 20 === 0) for (const c of clients) c.write(': beat\n\n'); }, every); }
      return;
    }
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT + path.sep) || /(^|[\\/])\.[^\\/]/.test(path.relative(ROOT, file))) { res.writeHead(403).end('forbidden'); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404).end('not found'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(buf);
    });
  });
  server.on('close', () => clearInterval(timer));
  return server;
}

if (require.main === module) {
  const home = path.join(os.homedir(), '.claude');
  const live = createLive({ activeMs: Math.max(1, Number(arg('--minutes')) || 45) * 60000, devNight: path.join(home, 'skills', 'dev-night'),
    roots: [{ account: 'A', dir: process.env.CLAUDE_CONFIG_DIR || home }, { account: 'B', dir: path.join(path.dirname(ROOT), 'home', 'claude-account-b') }] });
  const server = createServer({ live, port: PORT });
  server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? 'Port ' + PORT + ' is in use: is the Facility already running?' : e.message); process.exit(1); });
  server.listen(PORT, '127.0.0.1', () => {
    const url = 'http://localhost:' + PORT + '/side';
    console.log('VRG Letesitmeny: ' + url);
    console.log('Terkep:          http://localhost:' + PORT + PAGE + '#live');
    if (!argv.includes('--no-open') && process.platform === 'win32') require('child_process').spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  });
}
module.exports = { createServer };
