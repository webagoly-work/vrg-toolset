#!/usr/bin/env node
// serve.js — the Kulcstartó setup page's tiny local server (PLAN-USB K-3). Zero dependencies, offline.
//
//   node ServiceKit/usb/keyring/serve.js [--port 8818] [--vault <path\to\vault.kdbx>] [--no-open]
//
// Serves setup.html and its scripts on 127.0.0.1 only (localStorage and WebCrypto need a real origin, not
// file://), the two vendored libraries from Vendor/ (node tools/fetch-vendor.js kdbxweb hash-wasm), and, when
// --vault is given, GET / PUT of that one vault file so the page can load and save the stick's vault.
//
// The server never sees a passphrase, a PIN or a plain secret: the page encrypts in the browser and only the
// KDBX bytes travel. It refuses to write anything that is not a KDBX 4 file, and the previous vault is kept as
// <vault>.bak before a save replaces it (nothing is lost).
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
const USB = path.join(HERE, '..');
const REPO = path.join(USB, '..', '..');
const VENDOR = path.join(REPO, 'Vendor');
const DEFAULT_PORT = 8818;
const MAX_VAULT = 16 * 1024 * 1024;

// Only these paths are served: an allow-list, not a folder, so nothing else in the repo leaks out.
const ROUTES = {
  '/': [path.join(HERE, 'setup.html'), 'text/html; charset=utf-8'],
  '/setup.css': [path.join(HERE, 'setup.css'), 'text/css; charset=utf-8'],
  '/setup.js': [path.join(HERE, 'setup.js'), 'text/javascript; charset=utf-8'],
  '/lib/model.js': [path.join(HERE, 'model.js'), 'text/javascript; charset=utf-8'],
  '/lib/tokens.js': [path.join(HERE, 'tokens.js'), 'text/javascript; charset=utf-8'],
  '/lib/formats.js': [path.join(USB, 'formats', 'formats.js'), 'text/javascript; charset=utf-8'],
  '/profile.json': [path.join(HERE, 'profile.json'), 'application/json; charset=utf-8'],
  '/vendor/kdbxweb.min.js': [path.join(VENDOR, 'kdbxweb', 'dist', 'kdbxweb.min.js'), 'text/javascript; charset=utf-8'],
  '/vendor/argon2.umd.min.js': [path.join(VENDOR, 'hash-wasm', 'dist', 'argon2.umd.min.js'), 'text/javascript; charset=utf-8'],
  '/vendor/LICENSE-kdbxweb.txt': [path.join(VENDOR, 'kdbxweb', 'LICENSE'), 'text/plain; charset=utf-8'],
  '/vendor/LICENSE-hash-wasm.txt': [path.join(VENDOR, 'hash-wasm', 'LICENSE'), 'text/plain; charset=utf-8']
};

const SECURITY = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self'; img-src 'self' data:; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store'
};

// KDBX 4: signature 0x9AA2D903 0xB54BFB67, then minor (u16) and major (u16) version, little-endian.
function isKdbx4(buf) {
  return buf.length > 12 && buf.readUInt32LE(0) === 0x9AA2D903 && buf.readUInt32LE(4) === 0xB54BFB67 && buf.readUInt16LE(10) === 4;
}

function vendorMissing() {
  return ['/vendor/kdbxweb.min.js', '/vendor/argon2.umd.min.js'].filter(r => !fs.existsSync(ROUTES[r][0]));
}

function createServer(opts) {
  const vault = opts.vault ? path.resolve(opts.vault) : null;
  const port = opts.port;
  const allowedHosts = new Set(['127.0.0.1:' + port, 'localhost:' + port]);

  return http.createServer((req, res) => {
    const send = (code, body, type, extra) => {
      res.writeHead(code, Object.assign({ 'Content-Type': type || 'text/plain; charset=utf-8' }, SECURITY, extra));
      res.end(body);
    };
    // DNS rebinding: a foreign page that points its own name at 127.0.0.1 still sends its own Host header.
    if (!allowedHosts.has(String(req.headers.host || '').toLowerCase())) return send(421, 'wrong host');
    const url = new URL(req.url, 'http://127.0.0.1');

    if (url.pathname === '/api/info' && req.method === 'GET') {
      return send(200, JSON.stringify({ vault: !!vault, vaultExists: !!vault && fs.existsSync(vault), vaultName: vault ? path.basename(vault) : null, vendorMissing: vendorMissing() }), 'application/json');
    }

    if (url.pathname === '/api/vault') {
      if (!vault) return send(404, 'no --vault given');
      if (req.method === 'GET') {
        if (!fs.existsSync(vault)) return send(404, 'no vault yet');
        return send(200, fs.readFileSync(vault), 'application/octet-stream');
      }
      if (req.method === 'PUT') {
        // A cross-site page cannot send this header without a CORS preflight, which this server never answers.
        if (req.headers['x-kulcstarto'] !== '1' || (req.headers.origin && !allowedHosts.has(req.headers.origin.replace(/^http:\/\//, '')))) return send(403, 'refused');
        const chunks = []; let size = 0;
        req.on('data', c => { size += c.length; if (size <= MAX_VAULT) chunks.push(c); });
        req.on('end', () => {
          if (size > MAX_VAULT) return send(413, 'too large');
          const buf = Buffer.concat(chunks);
          if (!isKdbx4(buf)) return send(400, 'not a KDBX 4 file');
          fs.mkdirSync(path.dirname(vault), { recursive: true });
          const tmp = vault + '.tmp';
          fs.writeFileSync(tmp, buf);
          if (fs.existsSync(vault)) fs.copyFileSync(vault, vault + '.bak');
          fs.renameSync(tmp, vault);
          send(200, JSON.stringify({ saved: buf.length }), 'application/json');
        });
        return;
      }
      return send(405, 'GET or PUT');
    }

    if (req.method !== 'GET') return send(405, 'GET only');
    const route = ROUTES[url.pathname];
    if (!route) return send(404, 'not found');
    fs.readFile(route[0], (err, buf) => {
      if (err) return send(404, url.pathname.startsWith('/vendor/') ? 'missing: run node tools/fetch-vendor.js kdbxweb hash-wasm' : 'not found');
      send(200, buf, route[1]);
    });
  });
}

module.exports = { createServer, isKdbx4, DEFAULT_PORT };

if (require.main === module) {
  const args = process.argv.slice(2);
  const val = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const port = Number(val('--port')) || DEFAULT_PORT;
  const vault = val('--vault');
  const missing = vendorMissing();
  if (missing.length) console.log('WARNING: vendored libraries missing (' + missing.join(', ') + '). Run: node tools/fetch-vendor.js kdbxweb hash-wasm');
  createServer({ port, vault }).listen(port, '127.0.0.1', () => {
    const u = 'http://127.0.0.1:' + port + '/';
    console.log('Kulcstarto setup page: ' + u + (vault ? '  (vault: ' + vault + ')' : '  (no --vault: download only)'));
    if (!args.includes('--no-open') && process.platform === 'win32') require('child_process').spawn('cmd', ['/c', 'start', '', u], { detached: true, stdio: 'ignore' }).unref();
  });
}
