#!/usr/bin/env node
/* Kokpit (PromptHarness) — standalone server: the prompt-dressing control board.
     node PromptHarness/serve.js [--port 8816] [--no-open]          http://localhost:8816
   GET /            the page        GET /catalog.js, /engine.js, /cockpit.js, /cockpit.css
   GET /szotar.html the Szótár (dictionary of prompt words), with /szotar.json and /szotar-lib.js
   GET /api/lists   { agents:[{ name, desc }], skills:[{ name, desc }] }   (names only; read from .claude/agents and .claude/skills)
   GET /api/env     the Path view's env in the Vezérlő's shape, all unknown here: the standalone page reads no settings files (WP-68)
   The page keeps its work and saved templates in this browser's localStorage (served over http, so it persists).
   Loopback only, and the Host header must be this port's; no CORS headers. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { lists, defaultDirs } = require('./lists.js');

const HERE = __dirname, REPO = path.resolve(HERE, '..');
const argv = process.argv.slice(2);
const arg = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const PORT = Number(arg('--port') || process.env.VRG_KOKPIT_PORT || 8816);
const FILES = { '/': 'index.html', '/index.html': 'index.html', '/catalog.js': 'catalog.js', '/engine.js': 'engine.js', '/cockpit.js': 'cockpit.js', '/cockpit.css': 'cockpit.css',
  '/path.js': 'path.js', '/pathview.js': 'pathview.js', '/instruments.js': 'instruments.js', '/icons.js': '../shared/fenyjel/icons.js',
  // the Szótár (szotar/): the dictionary page, its data and its renderer
  '/szotar.html': 'szotar/szotar.html', '/szotar.json': 'szotar/szotar.json', '/szotar-lib.js': 'szotar/szotar-lib.js' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`, `[::1]:${PORT}`]);

const server = http.createServer((req, res) => {
  if (!HOSTS.has(String(req.headers.host || ''))) { res.writeHead(403); res.end(); return; }
  if (req.method !== 'GET') { res.writeHead(405); res.end(); return; }
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/lists') {
    const body = JSON.stringify(lists({ dirs: defaultDirs(REPO, os.homedir()) }));
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(body); return;
  }
  if (url.pathname === '/api/env') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(require('./env.js').UNKNOWN)); return;
  }
  const f = FILES[url.pathname];
  if (!f) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)], 'cache-control': 'no-store' });
  fs.createReadStream(path.join(HERE, f)).pipe(res);
});

if (require.main === module) {
  server.listen(PORT, '127.0.0.1', () => {
    const url = `http://localhost:${PORT}/`;
    console.log('Kokpit: ' + url);
    if (!argv.includes('--no-open') && process.platform === 'win32') require('child_process').spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  });
}
module.exports = { server };
