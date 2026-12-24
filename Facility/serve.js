// The VRG Facility on 127.0.0.1:8826, with its live view (the running Claude Code sessions as people at work).
//   node Facility/serve.js [--port 8826] [--no-open] [--minutes 45] [--phone-words none|names|all]
// GET /side      the section (side view), what opens first        GET / the map of the tools with its own live view
// GET /api/live   SSE; its `page` event carries the built pages' time, so an open page can load a newer one itself
//               : a `vrg-facility-live` snapshot (live.js) whenever it changes
// GET /phone       the phone's page (Facility/phone, docs/facility/PHONE-LIVE.md); /phone/live its own reduced stream (phone/feed.js), /phone/state one record
//               : --phone-words (or VRG_PHONE_WORDS) decides whether titles and labels go into it; without it only codenames do
// A request that came through the phone relay (x-vrg-via) gets the /phone addresses and nothing else; one with a Cloudflare header gets nothing.
// It also serves the repo root, so the page's repo-relative fallback links (../../Planner/..., ../../Calculator/...) open the real tools.
// Reads transcripts, never writes. Loopback only; the Host header must be this port's (no DNS rebinding); no CORS headers.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { createLive } = require('./live.js');
const { createPhone } = require('./phone/feed.js');
const os = require('os');
const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2), arg = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const PORT = Number(arg('--port') || process.env.PORT || 8826);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const PAGE = '/Facility/dist/vrg-facility.html', SIDE = '/Facility/dist/vrg-facility-side.html', PHONE = '/Facility/dist/vrg-facility-phone.html';
// the phone's page may load nothing, talk only to its own server, and send nothing anywhere
const PHONE_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'";
const layoutOf = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'side', 'layout.json'), 'utf8'));

// phoneEvery: token numbers and stations reach the phone at most this often; a new state or prompt goes at once. beatEvery: a sign of life
// for the phone, sent only while the transcripts can really be read, so a picture's age is never made younger than it is.
function createServer({ live, port, every = 800, words = 'none', phoneEvery = 2500, beatEvery = 4000 }) {
  const HOSTS = new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);
  const clients = new Set(); let last = '', timer = null, built = '', n = 0;
  const phone = createPhone({ layout: layoutOf(), words }), phones = new Set(); let phoneBody = '', phoneUrgent = '', phoneSent = 0, beatSent = 0;
  const stamp = () => { try { return [PAGE, SIDE, PHONE].map(p => Math.round(fs.statSync(path.join(ROOT, p)).mtimeMs)).join('-'); } catch (e) { return built; } };
  const page = () => 'event: page\ndata: ' + built + '\n\n';
  // a phone that went away without a word leaves a pile of unsent text behind: it is let go, and comes back by itself
  const tell = text => { for (const c of phones) { if (c.writableLength > 262144) { c.destroy(); continue; } c.write(text); } };
  const toPhones = snap => {
    if (!phones.size) return; const now = Date.now(), p = phone.reduce(snap), { at, ...body } = p, key = JSON.stringify(body), soon = phone.urgent(p);
    if (key !== phoneBody && (soon !== phoneUrgent || now - phoneSent >= phoneEvery)) { phoneBody = key; phoneUrgent = soon; phoneSent = beatSent = now; tell('data: ' + JSON.stringify(p) + '\n\n'); return; }
    if (now - beatSent >= beatEvery) { beatSent = now; tell('event: beat\ndata: ' + JSON.stringify({ at }) + '\n\n'); }
  };
  const tick = () => {
    let snap; try { snap = live.poll(); } catch (e) { return; }
    try { toPhones(snap); } catch (e) { /* the phone sees no beat, and says so */ }
    const { at, ...body } = snap, key = JSON.stringify(body);
    if (key === last) return;
    last = key; for (const c of clients) c.write('data: ' + JSON.stringify(snap) + '\n\n');
  };
  const stop = res => { clients.delete(res); phones.delete(res); if (!clients.size) last = ''; if (!phones.size) phoneBody = phoneUrgent = ''; if (!clients.size && !phones.size) { clearInterval(timer); timer = null; } };
  const start = () => { if (!timer) timer = setInterval(() => { tick(); if (n % 4 === 3) { const b = stamp(); if (b !== built) { built = b; for (const c of [...clients, ...phones]) c.write(page()); } } if (++n % 20 === 0) for (const c of clients) c.write(': beat\n\n'); }, every); };
  function phoneRoute(req, res, rel) {
    const head = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };
    if (rel === '/phone') {
      fs.readFile(path.join(ROOT, PHONE), (err, buf) => { if (err) { res.writeHead(404, head).end('node Facility/build.js'); return; } res.writeHead(200, { ...head, 'Content-Type': TYPES['.html'], 'Content-Security-Policy': PHONE_CSP }).end(buf); }); return;
    }
    if (rel !== '/phone/live' && rel !== '/phone/state') { res.writeHead(404, head).end('not found'); return; }
    let first; try { first = JSON.stringify(phone.reduce(live.poll())); } catch (e) { res.writeHead(503, head).end('unreadable'); return; }
    if (rel === '/phone/state' || req.method === 'HEAD') { res.writeHead(200, { ...head, 'Content-Type': TYPES['.json'] }).end(first); return; }
    res.writeHead(200, { ...head, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
    phones.add(res); req.on('close', () => stop(res)); res.on('close', () => stop(res)); if (!timer) built = stamp();
    res.write('retry: 3000\n\ndata: ' + first + '\n\n' + page()); start();
  }
  const server = http.createServer((req, res) => {
    if (!HOSTS.has(String(req.headers.host || '').toLowerCase())) { res.writeHead(403).end('host'); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    if (Object.keys(req.headers).some(k => k.startsWith('cf-'))) { res.writeHead(403).end('forbidden'); return; }
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400).end('bad request'); return; }
    if (rel === '/phone' || rel.startsWith('/phone/')) { phoneRoute(req, res, rel); return; }
    if (req.headers['x-vrg-via']) {          // from a phone, through the relay: the whole view and the repo's files stay on the PC
      if (rel === '/' || rel === '/side' || rel === PAGE || rel === SIDE) res.writeHead(302, { Location: '/phone' }).end(); else res.writeHead(403).end('forbidden'); return;
    }
    if (rel === '/') { res.writeHead(302, { Location: PAGE }).end(); return; }
    if (rel === '/side') { res.writeHead(302, { Location: SIDE }).end(); return; }
    if (rel === '/api/live') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      clients.add(res); req.on('close', () => stop(res)); built = stamp();
      try { res.write('data: ' + JSON.stringify(live.poll()) + '\n\n'); } catch (e) { res.write(': unreadable\n\n'); }
      res.write(page());
      start(); return;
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
  const server = createServer({ live, port: PORT, words: arg('--phone-words') || process.env.VRG_PHONE_WORDS || 'none' });
  server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? 'Port ' + PORT + ' is in use: is the Facility already running?' : e.message); process.exit(1); });
  server.listen(PORT, '127.0.0.1', () => {
    const url = 'http://localhost:' + PORT + '/side';
    console.log('VRG Letesitmeny: ' + url);
    console.log('Telefon:         http://localhost:' + PORT + '/phone  (a relen at; docs/facility/PHONE-LIVE.md)');
    console.log('Terkep:          http://localhost:' + PORT + PAGE + '#live');
    if (!argv.includes('--no-open') && process.platform === 'win32') require('child_process').spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  });
}
module.exports = { createServer };
