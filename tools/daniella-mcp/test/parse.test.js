// node --test tools/daniella-mcp/test — parsers on saved daniella.hu pages (fetched 2026-12-16).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const P = require('../lib/parse');
const { readNuxt } = require('../lib/nuxt');

const FX = path.join(__dirname, 'fixtures');
const page = name => zlib.gunzipSync(fs.readFileSync(path.join(FX, name + '.html.gz'))).toString('utf8');
const URLS = {
  a9l15688: 'https://www.daniella.hu/acti9-ipf-tulfeszultseg-korlatozo-fixbetetes-40ka-3p-n-340v-a9l15688-schneider-id-scha9l15688',
  a9z51440: 'https://www.daniella.hu/acti9-iid-aram-vedokapcsolo-b-osztaly-4p-40a-30ma-a9z51440-schneider-id-scha9z51440',
  sljlac230szp: 'https://www.daniella.hu/sorolhato-ledes-jelzolampa-sarga-zold-voros-3-230v-ac-sljl-ac230-szp-tracon-id-trasljlac230szp',
  '069715l': 'https://www.daniella.hu/plexo-55-falon-kivuli-kettos-valtokapcsolo-10a-osszeszerelt-szurke-069715l-legrand-id-leg069715l',
  '555259': 'https://www.daniella.hu/legrand-555259-p17-tempra-pro-dafr-324k06m-400v-ip44-rogzitheto-aljzat-id-leg555259',
  a9l15582: 'https://www.daniella.hu/acti9-ipf-tulfeszultseg-korlatozo-fixbetetes-40ka-3p-340v-a9l15582-schneider-id-scha9l15582',
};

test('productUrl accepts product pages only and normalises them', () => {
  assert.deepEqual(P.productUrl('https://daniella.hu/Legrand-555259-x-id-LEG555259?utm=1#a'),
    { url: 'https://www.daniella.hu/legrand-555259-x-id-leg555259', slug: 'legrand-555259-x', code: 'leg555259' });
  assert.equal(P.productUrl('https://www.daniella.hu/akcios-termekek'), null);
  assert.equal(P.productUrl('https://evil.example/x-id-leg555259'), null);
  assert.equal(P.productUrl('https://daniella.hu.evil.example/x-id-leg555259'), null);
  assert.equal(P.productUrl('not a url'), null);
});

test('parseSitemap keeps product URLs, drops categories and image locs', () => {
  const e = P.parseSitemap(fs.readFileSync(path.join(FX, 'sitemap-sample.xml'), 'utf8'));
  assert.ok(e.length >= 15);
  assert.ok(e.every(x => /^[a-z0-9]+$/.test(x.code) && !x.slug.includes('/')));
  assert.ok(e.some(x => x.code === 'scha9l15688'));
  assert.ok(!e.some(x => x.slug.startsWith('akcios-termekek')));
});

test('decodeStock: the three wordings and the unknown case', () => {
  assert.equal(P.decodeStock(3, '24 óra').status, 'central');
  const o = P.decodeStock(0, '6 munkanap');
  assert.equal(o.status, 'orderable'); assert.equal(o.days, 6);
  assert.equal(P.decodeStock(0, 'Keresse kollégánkat!').status, 'ask_staff');
  assert.equal(P.decodeStock(0, '').status, 'none');
  assert.equal(P.decodeStock(undefined, '').status, 'unknown');
});

test('readNuxt decodes the state without eval', () => {
  const n = readNuxt(page('a9l15688'));
  assert.ok(n.state.products.products.SCHA9L15688);
  assert.equal(n.state.stocks.warehouses.byId['86'].type, 'CENTRAL');
  assert.equal(readNuxt('<html>no state</html>'), null);
});

test('readNuxt: member assignments before return, void 0, Array(n), escapes', () => {
  const src = 'x<script>window.__NUXT__=(function(a,b,c){b[0]={k:a,"q-r":"\\u002Fx\\n"};c.z=void 0;return {b:b,c:c,n:-1.5e1,t:true}}(null,Array(1),{}));</script>';
  const n = readNuxt(src);
  assert.deepEqual(n.b[0], { k: null, 'q-r': '/x\n' });
  assert.equal(n.n, -15); assert.equal(n.t, true);
  assert.ok('z' in n.c && n.c.z === undefined);
});

const EXPECT = {      // central warehouse on 2026-12-16 ~10:20, and what the page says next to it
  a9l15688: { mpn: 'A9L15688', central: 3, status: 'central', delivery: '24 óra', maker: 'Schneider Electric' },
  a9z51440: { mpn: 'A9Z51440', central: 6, status: 'central', delivery: '24 óra' },
  sljlac230szp: { mpn: 'SLJL-AC230-SZP', central: 0, status: 'ask_staff', delivery: 'Keresse kollégánkat!', shops_total: 13 },
  '069715l': { mpn: '069715L', central: 9, status: 'central' },
  '555259': { mpn: '555259', central: 17, status: 'central' },
  a9l15582: { mpn: 'A9L15582', central: 0, status: 'orderable', delivery: '6 munkanap', days: 6 },
};

for (const [name, ex] of Object.entries(EXPECT)) {
  test(`parseProductPage ${name}`, () => {
    const r = P.parseProductPage(page(name), URLS[name]);
    assert.equal(r.mpn, ex.mpn);
    assert.equal(r.url, URLS[name]);
    assert.equal(r.code, URLS[name].split('-id-')[1].toUpperCase());
    assert.equal(r.stock.central, ex.central);
    assert.equal(r.stock.status, ex.status);
    assert.equal(r.stock.source, 'data');
    assert.equal(r.stock_note, undefined, 'rendered block and data agree');
    if (ex.delivery) assert.equal(r.stock.delivery, ex.delivery);
    if (ex.days) assert.equal(r.stock.days, ex.days);
    if (ex.maker) assert.equal(r.maker, ex.maker);
    if (ex.shops_total !== undefined) assert.equal(r.stock.shops_total, ex.shops_total);
    assert.ok(r.name && !/Daniella Villamosság/.test(r.name));
    assert.ok(r.stock.shops.length <= 8);
    const size = JSON.stringify(r).length;
    assert.ok(size < 2500, `compact: ${size} bytes`);
  });
}

test('parseProductPage extras: docs, similar, price', () => {
  const s = P.parseProductPage(page('sljlac230szp'), URLS.sljlac230szp);
  assert.deepEqual(s.similar, ['TRASLJLAC230P', 'TRASLJLAC230Z', 'TRASLJLAC230S']);
  assert.ok(s.docs.some(d => d.kind === 'certificate' && /\.pdf$/.test(d.url)));
  assert.equal(s.price.gross, 7149);
  assert.equal(s.stock.overall, 13);
  assert.equal(P.parseProductPage(page('a9l15688'), URLS.a9l15688).stock.overall, 20, "Daniella's own total, kept as given");
  assert.equal(s.stock.shops[0].qty >= s.stock.shops[s.stock.shops.length - 1].qty, true);
  const l = P.parseProductPage(page('069715l'), URLS['069715l']);
  assert.deepEqual(l.docs.map(d => d.kind), ['manual']);
});

test('parseProductPage falls back to the rendered page when the data is unreadable', () => {
  const html = page('a9l15688').replace('productsStocks:{', 'productsStocks:@{');
  const r = P.parseProductPage(html, URLS.a9l15688);
  assert.equal(r.stock.central, 3);
  assert.equal(r.stock.source, 'page');
  assert.equal(r.mpn, 'A9L15688');
  assert.ok(r.parse_note);
});

test('parseProductPage on a page without any stock says unknown', () => {
  const r = P.parseProductPage('<html><h1>x</h1></html>', URLS.a9l15688);
  assert.equal(r.stock.status, 'unknown');
  assert.equal(r.stock.source, 'none');
});

test('parseBomLine reads the usual shapes', () => {
  assert.deepEqual(P.parseBomLine('3 - Acti9 iPF K40 3P+N - (A9L15688)'), { line: '3 - Acti9 iPF K40 3P+N - (A9L15688)', qty: 3, name: 'Acti9 iPF K40 3P+N', mpn: 'A9L15688' });
  const b = P.parseBomLine('2 db Plexo 55 kettős váltó 069715L');
  assert.equal(b.qty, 2); assert.equal(b.mpn, '069715L'); assert.equal(b.name, 'Plexo 55 kettős váltó');
  const c = P.parseBomLine('1x\tCEE dugalj 32A 5P IP44\t555259');
  assert.equal(c.qty, 1); assert.equal(c.mpn, '555259');
  const d = P.parseBomLine('1 - Háromlámpás jelzőlámpa - (SLJL-AC230-SZP)');
  assert.equal(d.mpn, 'SLJL-AC230-SZP');
  const e = P.parseBomLine('Kábelcsatorna 40x40');
  assert.equal(e.qty, null); assert.equal(e.mpn, null);
  assert.equal(P.parseBomLine('# comment'), null);
  assert.equal(P.parseBom('a\n\n  \nb').length, 2);
});
