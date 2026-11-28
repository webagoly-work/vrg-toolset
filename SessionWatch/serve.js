#!/usr/bin/env node
/* Munkamenet-figyelő (SessionWatch) — standalone server: the running Claude Code sessions as cards.
     node SessionWatch/serve.js [--port 8814] [--no-open]          http://localhost:8814
   Reads, never writes: <config>/projects/<project>/<session>.jsonl of account A (~/.claude, or CLAUDE_CONFIG_DIR) and B
   (<full>/home/claude-account-b). VRG_SESSIONS_ROOTS="A=<abs dir>;B=<abs dir>" replaces them (tests).
   GET /              the page            GET /cards.js, /cards.css   the shared card code
   GET /api/cards     { ok, cards, rate, at }   (no absolute paths in it)
   Standalone it cannot answer a permission prompt (the session's terminal is another program's); the VRG Asztal's Vezérlő can.
   Loopback only, and the Host header must be this port's (no DNS rebinding); no CORS headers. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { createWatch } = require('./watch.js');

const HERE = __dirname, FULL = path.dirname(path.resolve(HERE, '..'));
const argv = process.argv.slice(2);
const arg = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const PORT = Number(arg('--port') || process.env.VRG_WATCH_PORT || 8814);

function roots() {
  const v = process.env.VRG_SESSIONS_ROOTS;
  if (v) { const r = v.split(';').map(p => /^([AB])=(.+)$/.exec(p.trim())).filter(Boolean).map(m => ({ account: m[1], dir: m[2] })); if (r.length) return r; }
  return [{ account: 'A', dir: process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude') }, { account: 'B', dir: path.join(FULL, 'home', 'claude-account-b') }];
}
const watch = createWatch({ roots });

const FILES = { '/': ['index.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/cards.js': ['cards.js', 'text/javascript; charset=utf-8'], '/cards.css': ['cards.css', 'text/css; charset=utf-8'] };
const HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`, `[::1]:${PORT}`]);

const server = http.createServer((req, res) => {
  if (!HOSTS.has(String(req.headers.host || ''))) { res.writeHead(403); res.end(); return; }
  if (req.method !== 'GET') { res.writeHead(405); res.end(); return; }
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/cards') {
    let body; try { body = JSON.stringify(watch.cards()); } catch (e) { body = JSON.stringify({ ok: false, hu: 'Nem olvasható.' }); }
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(body); return;
  }
  const f = FILES[url.pathname];
  if (!f) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': f[1], 'cache-control': 'no-store' });
  fs.createReadStream(path.join(HERE, f[0])).pipe(res);
});

if (require.main === module) {
  server.listen(PORT, '127.0.0.1', () => {
    const url = `http://localhost:${PORT}/`;
    console.log('Munkamenet-figyelo: ' + url);
    if (!argv.includes('--no-open') && process.platform === 'win32') require('child_process').spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  });
}
module.exports = { server, roots };
