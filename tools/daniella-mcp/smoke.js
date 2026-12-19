#!/usr/bin/env node
// smoke.js — live check against daniella.hu, through the real MCP server over stdio (the same path Claude uses).
//
//   node tools/daniella-mcp/smoke.js [--data <dir>] [--fresh] [--json <out.json>]
//
// Starts server.js, then: initialize, tools/list, daniella_search for the five test parts, daniella_product for
// each, and one daniella_bom_check over the five lines. Prints a table with central stock, status, shops and the
// size of every answer (bytes and ~tokens at 4 chars/token). The first run builds the index from the sitemap
// (5 requests, ~13 MB); product pages are ~900 KB each and are read one at a time, 1.2 s apart.
// --data <dir> keeps this run's index and cache apart from the normal data folder; --fresh skips the day cache.
'use strict';
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs');

const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const PARTS = ['A9L15688', 'A9Z51440', 'SLJL-AC230-SZP', '069715L', '555259'];
const BOM = [
  '3 - Túlfeszültség-levezető T2 3P+N - (A9L15688)',
  '1 - FI-relé B 4P 40A 30mA - (A9Z51440)',
  '1 - Háromlámpás jelzőlámpa - (SLJL-AC230-SZP)',
  '1 - Plexo 55 kettős váltó - (069715L)',
  '2 - CEE dugalj 32A 5P IP44 - (555259)',
].join('\n');

const env = { ...process.env };
if (opt('--data')) env.DANIELLA_MCP_DATA = path.resolve(opt('--data'));
const child = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env, stdio: ['pipe', 'pipe', 'inherit'] });

let buf = '', nextId = 1;
const waiting = new Map();
child.stdout.setEncoding('utf8');
child.stdout.on('data', d => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    if (!line.trim()) continue;
    const m = JSON.parse(line);
    const w = waiting.get(m.id);
    if (w) { waiting.delete(m.id); w({ msg: m, bytes: Buffer.byteLength(line) }); }
  }
});
function rpc(method, params) {
  const id = nextId++;
  return new Promise(res => { waiting.set(id, res); child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
}
async function call(name, args) {
  const t0 = Date.now();
  const { msg } = await rpc('tools/call', { name, arguments: args });
  if (msg.error) throw new Error(`${name}: ${msg.error.message}`);
  const text = msg.result.content[0].text;
  if (msg.result.isError) throw new Error(`${name}: ${text}`);
  return { data: JSON.parse(text), bytes: Buffer.byteLength(text), tokens: Math.round(text.length / 4), ms: Date.now() - t0 };
}

(async () => {
  const report = { at: new Date().toISOString(), search: [], product: [], bom: null };
  await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'smoke', version: '1' } });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const tl = await rpc('tools/list', {});
  console.log(`tools/list: ${tl.msg.result.tools.map(t => t.name).join(', ')} (${tl.bytes} bytes)`);

  for (const p of PARTS) {
    const r = await call('daniella_search', { query: p, limit: 3 });
    const top = r.data.results[0] || {};
    report.search.push({ part: p, code: top.code, match: top.match, url: top.url, bytes: r.bytes, tokens: r.tokens, ms: r.ms });
    console.log(`search  ${p.padEnd(15)} -> ${String(top.code).padEnd(16)} ${String(top.match).padEnd(6)} ${r.bytes} B ~${r.tokens} tok ${r.ms} ms${r.data.note ? '  (' + r.data.note + ')' : ''}`);
  }
  for (const p of PARTS) {
    const r = await call('daniella_product', { part: p, fresh: argv.includes('--fresh') });
    const d = r.data, s = d.stock || {};
    report.product.push({ part: p, mpn: d.mpn, name: d.name, central: s.central, delivery: s.delivery, status: s.status, shops_total: s.shops_total,
      price_gross: d.price && d.price.gross, docs: (d.docs || []).length, page_kb: d.page_kb, cached_min: d.cached_min, bytes: r.bytes, tokens: r.tokens, ms: r.ms });
    console.log(`product ${p.padEnd(15)} central ${String(s.central).padStart(3)} ${String(s.delivery).padEnd(22)} ${String(s.status).padEnd(10)} shops ${String(s.shops_total).padStart(3)}  ${r.bytes} B ~${r.tokens} tok ${r.ms} ms${d.cached_min !== undefined ? ' (cache)' : ` (page ${d.page_kb} KB)`}`);
  }
  const b = await call('daniella_bom_check', { text: BOM, alternatives: 'list' });
  report.bom = { summary: b.data.summary, verdicts: b.data.lines.map(l => `${l.part}: ${l.verdict}`), bytes: b.bytes, tokens: b.tokens, ms: b.ms, pages_fetched: b.data.pages_fetched };
  console.log(`bom     5 lines -> ${b.data.lines.map(l => l.verdict).join(', ')}  ${b.bytes} B ~${b.tokens} tok ${b.ms} ms, pages fetched ${b.data.pages_fetched}`);
  if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(report, null, 2));
  child.stdin.end();
})().catch(e => { console.error('SMOKE FAILED:', e.message); child.kill(); process.exitCode = 1; });
