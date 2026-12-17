#!/usr/bin/env node
// web.js — "VRG Alkatrész-kereső": one local page for the Daniella lookup, on 127.0.0.1 only. It calls the very same
// lib/service.js the MCP server uses (no second search implementation): the search bar runs daniella_search, a row's
// stock runs daniella_product, the list box runs daniella_bom_check. A private tool in VRG's own look (shared/fekete);
// every result links out to its real daniella.hu page, and the page says the data comes from daniella.hu.
//
//   node tools/daniella-mcp/web.js [--port 8141]        then open http://127.0.0.1:8141/
//
// Routes: GET /  ·  GET /fekete.css  ·  GET /api/search?q=&limit=  ·  GET /api/product?code=|url=|part=[&fresh=1]
//         POST /api/bom {text, alternatives?, max_lines?}
// Only Host 127.0.0.1:<port> / localhost:<port> is answered (no DNS rebinding); nothing is written but the cache.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { createClient } = require('./lib/client');
const { createStore } = require('./lib/store');
const { createService } = require('./lib/service');

const PAGE = path.join(__dirname, 'web', 'index.html');
const CSS = path.join(__dirname, '..', '..', 'shared', 'fekete', 'fekete.css');
const DEFAULT_PORT = 8141;

// "kismegszakito-1c-10a-6ka-…-a9f74110-schneider" -> "kismegszakito 1c 10a 6ka … a9f74110 schneider" (accents are not in slugs)
const slugTitle = url => (url.split('/').pop() || '').replace(/-id-[a-z0-9]+$/, '').replace(/-keszlet-erejeig$/, '').replace(/-/g, ' ');

// A search hit, plus what the day cache already knows about it (name, part number, stock): no request is made here.
function enrich(store, hit) {
  const row = { code: hit.code, url: hit.url, match: hit.match, title: slugTitle(hit.url) };
  const c = store.getProduct(hit.code);
  if (c) Object.assign(row, brief(c.rec), { cached_min: Math.round(c.ageMs / 60000) });
  return row;
}
const brief = r => ({ name: r.name, maker: r.maker, mpn: r.mpn, stock: r.stock && {
  central: r.stock.central, delivery: r.stock.delivery, status: r.stock.status, meaning: r.stock.meaning,
  shops_total: r.stock.shops_total, shops: (r.stock.shops || []).slice(0, 5) }, price: r.price && r.price.gross });

function createWebServer({ svc, store }) {
  let server = null;
  const okHost = h => { const p = server.address().port; return h === `127.0.0.1:${p}` || h === `localhost:${p}`; };
  const send = (res, status, body, type = 'application/json; charset=utf-8') => {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  const readBody = req => new Promise((resolve, reject) => {
    let b = '';
    req.setEncoding('utf8');
    req.on('data', d => { b += d; if (b.length > 100000) { reject(new Error('body too large')); req.destroy(); } });
    req.on('end', () => resolve(b));
  });

  server = http.createServer(async (req, res) => {
    try {
      if (!okHost(String(req.headers.host || '').toLowerCase())) return send(res, 421, { error: 'local use only' });
      const u = new URL(req.url, 'http://127.0.0.1');
      const q = k => u.searchParams.get(k);
      if (req.method === 'GET' && u.pathname === '/') return send(res, 200, fs.readFileSync(PAGE), 'text/html; charset=utf-8');
      if (req.method === 'GET' && u.pathname === '/fekete.css') return send(res, 200, fs.readFileSync(CSS), 'text/css; charset=utf-8');
      if (req.method === 'GET' && u.pathname === '/api/search') {
        const limit = Math.min(20, Math.max(1, parseInt(q('limit'), 10) || 8));
        const r = await svc.searchTool({ query: q('q') || '', limit });
        return send(res, 200, { ...r, results: r.results.map(h => enrich(store, h)) });
      }
      if (req.method === 'GET' && u.pathname === '/api/product') {
        const a = {};
        for (const k of ['code', 'url', 'part']) if (q(k)) a[k] = q(k);
        if (q('fresh') === '1') a.fresh = true;
        a.shops = 8;
        return send(res, 200, await svc.productTool(a));
      }
      if (req.method === 'POST' && u.pathname === '/api/bom') {
        const b = JSON.parse(await readBody(req) || '{}');
        const alt = ['none', 'list', 'check'].includes(b.alternatives) ? b.alternatives : 'list';
        return send(res, 200, await svc.bomTool({ text: String(b.text || ''), alternatives: alt, max_lines: Math.min(40, Math.max(1, b.max_lines | 0 || 25)) }));
      }
      return send(res, 404, { error: 'not found' });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  });
  return server;
}

if (require.main === module) {
  const i = process.argv.indexOf('--port');
  const port = i > 0 ? parseInt(process.argv[i + 1], 10) : DEFAULT_PORT;
  const store = createStore();
  const svc = createService({ client: createClient(), store, log: s => console.error('[daniella-web] ' + s) });
  createWebServer({ svc, store }).listen(port, '127.0.0.1', () => {
    console.error(`[daniella-web] http://127.0.0.1:${port}/  (data in ${store.dir}; Ctrl+C stops it)`);
  });
}

module.exports = { createWebServer, slugTitle, DEFAULT_PORT };
