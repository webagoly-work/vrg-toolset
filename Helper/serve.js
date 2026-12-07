#!/usr/bin/env node
// serve.js — the VRG Segéd on http://localhost:8822, bound to this PC only. The page, plus the knowledge base kept fresh:
// it is rebuilt from git and the repo when it is older than 60 s and someone asks, so "what was our last development"
// counts the commit made a minute ago.
//
//   GET  /                     helper.html (and its scripts: Helper/engine, Helper/page, Voice/command, the UI Kit tokens)
//   GET  /api/kb[?rebuild=1]   the knowledge base (vrg-helper-kb v1)
//   POST /api/ask {text, lang?} → the engine's reply. Answers only; a command comes back as {kind:'command', act, …} for the
//                               caller's host to run. This server runs nothing.
//
//   node Helper/serve.js [--port N] [--no-open]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const KB = require('./kb/build.js');
const H = require('./engine/helper.js');

const REPO = path.resolve(__dirname, '..');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const PORT = +(arg('--port') || process.env.VRG_HELPER_PORT || 8822);
const FRESH_MS = 60 * 1000;

// what may be served: these folders only, these types only
const ROOTS = ['Helper/', 'Voice/command/', 'shared/vrg-ui-kit/tokens/'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2' };

let kb = null, engine = null, builtAt = 0, building = null;
const voice = JSON.parse(fs.readFileSync(path.join(REPO, 'Voice', 'command', 'commands.json'), 'utf8'));
const helperCmds = JSON.parse(fs.readFileSync(path.join(__dirname, 'engine', 'commands.json'), 'utf8'));

function fresh(force) {
  if (!force && kb && Date.now() - builtAt < FRESH_MS) return kb;
  kb = KB.build();
  try { KB.write(kb); } catch (e) { /* the page from file:// then shows an older copy; serving goes on */ }
  engine = H.create({ kb, voice, helper: helperCmds });
  builtAt = Date.now();
  return kb;
}

function send(res, code, body, type) {
  res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req, cb) {
  let b = '';
  req.on('data', c => { b += c; if (b.length > 16384) req.destroy(); });
  req.on('end', () => { try { cb(JSON.parse(b || '{}')); } catch (e) { cb(null); } });
}
// Host header: this PC only (a page on another site must not reach the knowledge base through DNS rebinding)
const hostOk = req => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(String(req.headers.host || ''));

function handler(req, res) {
  if (!hostOk(req)) return send(res, 403, { error: 'host' });
  const [url, qs] = req.url.split('?');
  if (req.method === 'GET' && url === '/api/kb') {
    try { return send(res, 200, fresh(/(^|&)rebuild=1\b/.test(qs || ''))); } catch (e) { return send(res, 500, { error: String(e.message || e) }); }
  }
  if (req.method === 'POST' && url === '/api/ask') {
    return readBody(req, b => {
      if (!b || typeof b.text !== 'string' || b.text.length > 2000) return send(res, 400, { error: 'text' });
      try { fresh(false); send(res, 200, engine.ask(b.text, { lang: b.lang === 'en' || b.lang === 'hu' ? b.lang : undefined })); }
      catch (e) { send(res, 500, { error: String(e.message || e) }); }
    });
  }
  if (req.method !== 'GET') return send(res, 405, 'method', 'text/plain');
  let rel = url === '/' ? 'Helper/helper.html' : decodeURIComponent(url).replace(/^\/+/, '');
  if (rel === 'Helper/.cache/helper-kb.js') { try { fresh(false); } catch (e) { /* served from disk below */ } }
  const abs = path.resolve(REPO, rel);
  rel = path.relative(REPO, abs).split(path.sep).join('/');
  if (rel.startsWith('..') || !ROOTS.some(r => rel.startsWith(r)) || !TYPES[path.extname(rel)]) return send(res, 404, 'not found', 'text/plain');
  fs.readFile(abs, (err, buf) => err ? send(res, 404, 'missing ' + rel, 'text/plain') : send(res, 200, buf, TYPES[path.extname(rel)]));
}

module.exports = { handler, fresh };

if (require.main === module) {
  // the page lives at /Helper/helper.html so its relative script paths (../Voice/…) resolve; / redirects there
  const server = http.createServer((req, res) => {
    if (req.url === '/' && hostOk(req)) { res.writeHead(302, { Location: '/Helper/helper.html' }); return res.end(); }
    handler(req, res);
  });
  server.listen(PORT, '127.0.0.1', () => {
    try { fresh(true); console.log('VRG Segéd: ' + KB.summary(kb)); } catch (e) { console.log('VRG Segéd: the knowledge base did not build: ' + e.message); }
    const url = 'http://localhost:' + PORT + '/Helper/helper.html';
    console.log('VRG Segéd on ' + url);
    if (!process.argv.includes('--no-open') && process.platform === 'win32') require('child_process').spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  });
}
