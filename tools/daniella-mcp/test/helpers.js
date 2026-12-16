// Shared by the offline tests: a fake fetch that serves the saved fixtures, and a service on a temp data folder.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');
const { createClient } = require('../lib/client');
const { createStore } = require('../lib/store');
const { createService } = require('../lib/service');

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

module.exports = { setup, fakeFetch, PAGES, FX };
