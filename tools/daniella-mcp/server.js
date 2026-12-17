#!/usr/bin/env node
// server.js — Daniella (daniella.hu, electrical wholesaler) stock lookup as a local MCP server. Plain Node 18+,
// no dependencies; protocol core shared/mcp-stdio.js. Three tools, compact JSON answers, never page HTML:
//   daniella_search     part number or words -> product pages (a local index from the site's sitemap; the
//                       query itself never leaves this machine)
//   daniella_product    one product page -> name, part number, central-warehouse and shop stock, delivery, docs
//   daniella_bom_check  "qty - name - (part)" lines -> stock table + Daniella's own "similar" alternatives
//
//   node tools/daniella-mcp/server.js            (stdio; see README.md for registration)
//   node tools/daniella-mcp/server.js --build-index   (fetch the sitemap once and exit)
//
// Polite client (lib/client.js): daniella.hu only, one request at a time, 1.2 s apart, robots.txt honoured,
// no cookies, no login, no ordering. Cache + index live in the user's data folder (lib/store.js).
'use strict';
const path = require('path');
const { createServer } = require(path.join(__dirname, '..', '..', 'shared', 'mcp-stdio'));
const { createClient } = require('./lib/client');
const { createStore } = require('./lib/store');
const { createService } = require('./lib/service');

const VERSION = '1.0.0';
const log = s => process.stderr.write('[daniella-mcp] ' + s + '\n');
const compact = o => ({ text: JSON.stringify(o) });

function makeServer(svc) {
  return createServer({
    name: 'vrg-daniella', title: 'Daniella stock lookup (private)', version: VERSION,
    instructions: [
      'daniella.hu stock lookup. Prefer part numbers. Per BOM line at most 2 searches + 1 product read;',
      'for lists use daniella_bom_check. Stock: "N db, 24 óra" = central warehouse (status central);',
      '"0 db, X munkanap" = orderable in X working days (orderable); "Keresse kollégánkat!" = not orderable',
      'online (ask_staff). Shop stock (shops_total) is in Daniella shops, not the central warehouse.',
      'Never put client names, addresses or job details into a query.',
    ].join(' '),
    tools: [
      {
        name: 'daniella_search', title: 'Find Daniella product pages',
        description: 'Find daniella.hu product pages for a manufacturer part number (best: "A9L15688", "069715L") or 2-3 plain words (accents optional). Searches a local index built from the daniella.hu sitemap; the query is not sent anywhere. Returns [{code, url, match}] where match "code" = exact part number.',
        inputSchema: { type: 'object', properties: {
          query: { type: 'string', description: 'part number, Daniella code or a few words' },
          limit: { type: 'integer', minimum: 1, maximum: 20, description: 'max results (default 5)' },
        }, required: ['query'], additionalProperties: false },
        annotations: { readOnlyHint: true, openWorldHint: true },
        call: async a => compact(await svc.searchTool(a)),
      },
      {
        name: 'daniella_product', title: 'Read one Daniella product',
        description: 'Read one daniella.hu product: name, manufacturer part number, EAN, gross price, central-warehouse stock with delivery time and decoded status (central / orderable / ask_staff / none / unknown), stock in Daniella shops (largest first), datasheet/certificate links, Daniella\'s "similar" codes. Give exactly one of url, code (Daniella code, e.g. SCHA9L15688) or part (manufacturer part number). Cached for a day unless fresh:true.',
        inputSchema: { type: 'object', properties: {
          url: { type: 'string', description: 'https://www.daniella.hu/<slug>-id-<code>' },
          code: { type: 'string', description: 'Daniella code, e.g. SCHA9L15688' },
          part: { type: 'string', description: 'manufacturer part number, e.g. A9L15688' },
          fresh: { type: 'boolean', description: 'ignore the one-day cache' },
          shops: { type: 'integer', minimum: 0, maximum: 42, description: 'how many shop rows to return (default 8)' },
        }, additionalProperties: false },
        annotations: { readOnlyHint: true, openWorldHint: true },
        call: async a => compact(await svc.productTool(a)),
      },
      {
        name: 'daniella_bom_check', title: 'Check a material list at Daniella',
        description: 'Stock check for a material list, one item per line: "quantity - name - (part number)" (also "2 db name PART", tab-separated). Per line: code, url, central stock, delivery, status, shops_total and a verdict (ok / short / shops_only / orderable / ask_staff / none / not_found / need_part_number / stock_unknown). alternatives: "list" (default) adds Daniella\'s similar products as links, "check" also reads up to 2 of them, "none" skips. Lines without a part number get candidates only, never a guess.',
        inputSchema: { type: 'object', properties: {
          text: { type: 'string', description: 'the list, one item per line' },
          alternatives: { type: 'string', enum: ['none', 'list', 'check'] },
          max_lines: { type: 'integer', minimum: 1, maximum: 40, description: 'lines to check (default 25)' },
        }, required: ['text'], additionalProperties: false },
        annotations: { readOnlyHint: true, openWorldHint: true },
        call: async a => compact(await svc.bomTool(a)),
      },
    ],
  });
}

if (require.main === module) {
  const store = createStore();
  const svc = createService({ client: createClient(), store, log });
  if (process.argv.includes('--build-index')) {
    svc.buildIndex().then(i => { log(`index: ${i.count} products in ${store.dir}`); }, e => { log('failed: ' + e.message); process.exitCode = 1; });
  } else {
    log(`v${VERSION} ready; data in ${store.dir}`);
    makeServer(svc).listen();
  }
}

module.exports = { makeServer, VERSION };
