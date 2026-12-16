// The service and the MCP server, offline: a fake fetch serves the fixtures; the data folder is a temp dir.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');
const { createClient, parseRobots, robotsAllows, UA } = require('../lib/client');
const { createStore } = require('../lib/store');
const { createService } = require('../lib/service');
const { makeServer } = require('../server');

const FX = path.join(__dirname, 'fixtures');
const pageGz = name => fs.readFileSync(path.join(FX, name + '.html.gz'));
const PAGES = {
  scha9l15688: 'a9l15688', scha9z51440: 'a9z51440', trasljlac230szp: 'sljlac230szp',
  leg069715l: '069715l', leg555259: '555259', scha9l15582: 'a9l15582',
};

// A sitemap that is the sample repeated under made-up codes, so the index passes its 1000-product floor.
function bigSitemap() {
  const xml = fs.readFileSync(path.join(FX, 'sitemap-sample.xml'), 'utf8');
  let fill = '';
  for (let i = 0; i < 1100; i++) fill += `<url><loc>https://daniella.hu/filler-product-${i}-id-zzz${i}</loc></url>\n`;
  return zlib.gzipSync(xml.replace('</urlset>', fill + '</urlset>'));
}

function fakeFetch(log, { robots = 'User-agent: *\nSitemap: https://daniella.hu/sitemap/siteindex.xml\n' } = {}) {
  const sm = bigSitemap();
  return async (url, init) => {
    log.push({ url, ua: init.headers['User-Agent'] });
    const u = new URL(url);
    const reply = (status, buf) => ({ status, url, arrayBuffer: async () => buf });
    if (u.pathname === '/robots.txt') return reply(200, Buffer.from(robots));
    if (u.pathname === '/sitemap/siteindex.xml') return reply(200, Buffer.from('<sitemapindex><sitemap><loc>https://daniella.hu/sitemap/sitemap1.xml.gz</loc></sitemap></sitemapindex>'));
    if (u.pathname === '/sitemap/sitemap1.xml.gz') return reply(200, sm);
    const code = (u.pathname.match(/-id-([a-z0-9]+)$/) || [])[1];
    if (code && PAGES[code]) return reply(200, zlib.gunzipSync(pageGz(PAGES[code])));
    return reply(404, Buffer.from('<html>404</html>'));
  };
}

function setup(opts) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daniella-mcp-test-'));
  const calls = [];
  let t = 1_800_000_000_000;
  const now = () => t;
  const client = createClient({ fetchImpl: fakeFetch(calls, opts), gapMs: 1200, now, sleep: async ms => { t += ms; } });
  const store = createStore(dir, now);
  const svc = createService({ client, store, now });
  return { dir, calls, svc, store, client, advance: ms => { t += ms; }, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('robots: parse and match', () => {
  const r = parseRobots('User-agent: *\nDisallow: /kosar\nAllow: /kosar/info\n\nUser-agent: other\nDisallow: /\n');
  assert.equal(robotsAllows(r, '/kosar/x'), false);
  assert.equal(robotsAllows(r, '/kosar/info'), true);
  assert.equal(robotsAllows(r, '/termek-id-x'), true);
  const mine = parseRobots('User-agent: vrg-daniella-mcp\nDisallow: /\nUser-agent: *\nDisallow:\n');
  assert.equal(robotsAllows(mine, '/a'), false);
});

test('client: daniella.hu only, robots first, our User-Agent, requests spaced', async () => {
  const s = setup();
  await assert.rejects(s.client.get('https://example.com/x'), /only https:\/\/daniella\.hu/);
  await assert.rejects(s.client.get('http://www.daniella.hu/x'), /only https/);
  await s.client.get('https://www.daniella.hu/a-id-leg555259');
  await s.client.get('https://www.daniella.hu/a-id-leg069715l');
  assert.equal(s.calls[0].url, 'https://www.daniella.hu/robots.txt');
  assert.ok(s.calls.every(c => c.ua === UA));
  assert.ok(!/@/.test(UA));
  assert.equal(s.client.stats.requests, 3);
  s.cleanup();
});

test('client: a robots Disallow stops the request', async () => {
  const s = setup({ robots: 'User-agent: *\nDisallow: /\n' });
  await assert.rejects(s.client.get('https://www.daniella.hu/a-id-leg555259'), /robots\.txt disallows/);
  assert.equal(s.calls.length, 1);
  s.cleanup();
});

test('search: builds the index on first use, then answers locally', async () => {
  const s = setup();
  const r = await s.svc.searchTool({ query: 'A9L15688' });
  assert.equal(r.results[0].code, 'SCHA9L15688');
  assert.match(r.note, /first use/);
  assert.ok(fs.existsSync(path.join(s.dir, 'index.tsv')));
  const before = s.calls.length;
  const r2 = await s.svc.searchTool({ query: 'SLJL-AC230-SZP', limit: 2 });
  assert.equal(r2.results[0].code, 'TRASLJLAC230SZP');
  assert.equal(r2.note, undefined);
  assert.equal(s.calls.length, before, 'no request for a search once the index exists');
  assert.ok(!s.calls.some(c => /A9L15688|SLJL/i.test(c.url.split('-id-')[0])), 'queries never go out');
  s.cleanup();
});

test('product: by part, by code, by url; cache for a day', async () => {
  const s = setup();
  const a = await s.svc.productTool({ part: 'A9L15688' });
  assert.equal(a.found, true);
  assert.equal(a.stock.central, 3);
  assert.equal(a.stock.status, 'central');
  const n = s.calls.length;
  const b = await s.svc.productTool({ code: 'SCHA9L15688' });
  assert.equal(s.calls.length, n, 'served from cache');
  assert.equal(typeof b.cached_min, 'number');
  s.advance(25 * 3600e3);
  await s.svc.productTool({ url: a.url, shops: 2 });
  assert.deepEqual(s.calls.slice(n).map(c => new URL(c.url).pathname), ['/robots.txt', new URL(a.url).pathname],
    'stale after a day: robots.txt and the page fetched again');
  const c = await s.svc.productTool({ part: 'SLJL-AC230-SZP', shops: 3 });
  assert.equal(c.stock.status, 'ask_staff');
  assert.equal(c.stock.shops.length, 3);
  assert.equal(c.stock.shops_total, 13);
  await assert.rejects(s.svc.productTool({}), /exactly one/);
  await assert.rejects(s.svc.productTool({ url: 'https://example.com/a-id-b' }), /not a daniella\.hu product URL/);
  const nf = await s.svc.productTool({ part: 'XYZ999999' });
  assert.equal(nf.found, false);
  s.cleanup();
});

test('product: a 404 page is found:false, and the cache learns part numbers', async () => {
  const s = setup();
  const r = await s.svc.productTool({ url: 'https://www.daniella.hu/nincs-ilyen-id-xyz000' });
  assert.equal(r.found, false); assert.equal(r.http, 404);
  await s.svc.productTool({ part: '069715L' });
  assert.equal(s.store.codeForPart('069715l'), 'LEG069715L');
  s.cleanup();
});

test('bom_check: the five test parts plus a line without a part number', async () => {
  const s = setup();
  const text = [
    '3 - Túlfeszültség-levezető T2 3P+N - (A9L15688)',
    '1 - FI-relé B 4P 40A 30mA - (A9Z51440)',
    '1 - Háromlámpás jelzőlámpa - (SLJL-AC230-SZP)',
    '1 db Plexo 55 kettős váltó 069715L',
    '2\tCEE dugalj 32A 5P IP44\t555259',
    '4 - Acti9 iPF 3P - (A9L15582)',
    '1 - jelzőlámpa zöld tracon',
    '1 - Nemlétező - (QQQ12345)',
  ].join('\n');
  const r = await s.svc.bomTool({ text, alternatives: 'check' });
  const v = Object.fromEntries(r.lines.map(l => [l.n, l.verdict]));
  assert.deepEqual(v, { 1: 'ok', 2: 'ok', 3: 'shops_only', 4: 'ok', 5: 'ok', 6: 'orderable', 7: 'need_part_number', 8: 'not_found' });
  assert.ok(r.lines[6].candidates.length >= 1);
  const sl = r.lines[2];
  assert.ok(sl.alt.length >= 1);
  assert.ok(sl.alt.some(a => a.code === 'TRASLJLAC230P' && /-id-trasljlac230p$/.test(a.url)));
  assert.equal(r.summary.ok, 4);
  assert.equal(r.pages_fetched, 8, '6 products + 2 alternatives of the jelzőlámpa (check reads at most 2)');
  assert.ok(JSON.stringify(r).length < 6000, 'compact');
  s.cleanup();
});

test('bom_check: max_lines and empty input', async () => {
  const s = setup();
  const r = await s.svc.bomTool({ text: '1 - a - (A9L15688)\n1 - b - (555259)', max_lines: 1, alternatives: 'none' });
  assert.equal(r.lines.length, 1);
  assert.match(r.truncated, /1 more/);
  await assert.rejects(s.svc.bomTool({ text: ' \n ' }), /no lines/);
  s.cleanup();
});

test('MCP: tools/list and a compact tools/call', async () => {
  const s = setup();
  const srv = makeServer(s.svc);
  const init = await srv.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
  assert.equal(init.serverInfo.name, 'vrg-daniella');
  const list = await srv.handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.deepEqual(list.tools.map(t => t.name), ['daniella_search', 'daniella_product', 'daniella_bom_check']);
  const res = await srv.handle({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'daniella_search', arguments: { query: '555259' } } });
  const text = res.content[0].text;
  assert.ok(!text.includes('\n'), 'one-line JSON');
  assert.equal(JSON.parse(text).results[0].code, 'LEG555259');
  await assert.rejects(srv.handle({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'daniella_search', arguments: { q: 'x' } } }), /invalid arguments/);
  s.cleanup();
});
