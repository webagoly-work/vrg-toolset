#!/usr/bin/env node
// Ötlettér · a static server for the Tér, on 127.0.0.1 only (no dependencies).
//   node Otletter/app/serve.js [--port 8127] [--store <file>]
// It serves the Otletter/ folder (the page is /app/, the core /core/). GET /app/api/info says whether a store file is
// kept ({ format: 'otletter-serve', version: 1, store }). With --store, GET / PUT /app/api/store keeps the
// vrg-otlettar store in that file (checked with the core reader before it is written; written atomically). Without
// --store the page keeps the store in localStorage. Keep the store file outside the repo: it is personal data.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const O = require('../core/otlettar-core.js');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };
const MAX_BODY = 20 * 1024 * 1024;

function createServer(opts) {
  opts = opts || {};
  const storeFile = opts.store ? path.resolve(opts.store) : null;
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const send = (code, body, type) => { res.writeHead(code, { 'content-type': type || 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(body); };
    if (url.pathname === '/' || url.pathname === '/app') { res.writeHead(302, { location: '/app/' }); return res.end(); }

    if (url.pathname === '/app/api/info') return send(200, JSON.stringify({ format: 'otletter-serve', version: 1, store: !!storeFile }), TYPES['.json']);
    if (url.pathname === '/app/api/store') {
      if (!storeFile) return send(404, 'no --store: the page keeps the store in localStorage');
      if (req.method === 'HEAD') return send(200, '');
      if (req.method === 'GET') {
        if (!fs.existsSync(storeFile)) return send(204, '');
        return send(200, fs.readFileSync(storeFile), TYPES['.json']);
      }
      if (req.method === 'PUT') {
        let size = 0; const chunks = [];
        req.on('data', c => { size += c.length; if (size > MAX_BODY) { send(413, 'too large'); req.destroy(); } else chunks.push(c); });
        req.on('end', () => {
          if (size > MAX_BODY) return;
          const text = Buffer.concat(chunks).toString('utf8');
          try { O.readStore(text); } catch (e) { return send(400, 'not a vrg-otlettar store: ' + e.message); }
          const tmp = storeFile + '.tmp';
          fs.mkdirSync(path.dirname(storeFile), { recursive: true });
          fs.writeFileSync(tmp, text); fs.renameSync(tmp, storeFile);
          send(204, '');
        });
        return;
      }
      return send(405, 'GET, HEAD or PUT');
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'GET or HEAD');
    let rel; try { rel = decodeURIComponent(url.pathname); } catch (e) { return send(400, 'bad path'); }
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(ROOT, '.' + rel);
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return send(403, 'outside Otletter/');
    if (rel.split('/').some(p => p.startsWith('.'))) return send(403, 'hidden path');
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return send(404, 'not found');
      res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).pipe(res);
    });
  });
}

if (require.main === module) {
  const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
  const port = +opt('port', 8127), store = opt('store', null);
  const srv = createServer({ store });
  srv.listen(port, '127.0.0.1', () => {
    const p = srv.address().port;
    console.log(`Otletter: http://127.0.0.1:${p}/app/` + (store ? `  (store: ${path.resolve(store)})` : '  (store: the browser localStorage)'));
  });
}
module.exports = { createServer };
