// Dev-only static server for the VRG Facility on 127.0.0.1:8822. It serves the repo root, so the page's repo-relative
// fallback links (../../Planner/..., ../../Calculator/...) open the real tools.  node Facility/serve.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 8822);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400).end('bad request'); return; }
  if (rel === '/') { res.writeHead(302, { Location: '/Facility/dist/vrg-facility.html' }).end(); return; }
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) || /(^|[\\/])\.(git|claude)([\\/]|$)/.test(path.relative(ROOT, file))) { res.writeHead(403).end('forbidden'); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(buf);
  });
}).listen(PORT, '127.0.0.1', () => console.log('VRG Facility dev: http://127.0.0.1:' + PORT + '/'));
