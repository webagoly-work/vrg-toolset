// parse.js — pure parsers for daniella.hu: product URLs, the sitemap, a product page, the stock wording and
// bill-of-materials lines. No I/O here; everything is tested on saved pages (test/fixtures).
'use strict';
const { readNuxt } = require('./nuxt');

const ORIGIN = 'https://www.daniella.hu';

// "A9L-15688 " -> "a9l15688": the form part numbers and Daniella codes are compared in.
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
// Accents off, lower case: "Túlfeszültség" -> "tulfeszultseg" (slugs carry no accents).
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// A daniella.hu product URL -> { url, slug, code } (code in lower case, as in the URL); anything else -> null.
function productUrl(u) {
  let x;
  try { x = new URL(String(u).trim()); } catch { return null; }
  if (x.protocol !== 'https:' && x.protocol !== 'http:') return null;
  if (!/^(www\.)?daniella\.hu$/i.test(x.hostname)) return null;
  const m = /^\/([a-z0-9][a-z0-9-]*?)-id-([a-z0-9]+)\/?$/i.exec(x.pathname);
  if (!m) return null;
  const code = m[2].toLowerCase();
  return { url: `${ORIGIN}/${m[1].toLowerCase()}-id-${code}`, slug: m[1].toLowerCase(), code };
}

// Sitemap XML -> [{ code, slug }] for product pages only (image:loc entries and category pages are skipped).
function parseSitemap(xml) {
  const out = [];
  const re = /<loc>\s*([^<\s]+)\s*<\/loc>/g;
  let m;
  while ((m = re.exec(xml))) {
    const p = productUrl(m[1].replace(/&amp;/g, '&'));
    if (p) out.push({ code: p.code, slug: p.slug });
  }
  return out;
}

// The stock wording on a product page, decoded.
//   central > 0                    "N db, 24 óra"        -> status "central"   (in the central warehouse, 24 h)
//   central = 0, "X munkanap"      "0 db, X munkanap"    -> status "orderable" (supplier order, X working days)
//   "Keresse kollégánkat!"                                -> status "ask_staff" (not orderable online)
//   no number at all                                      -> status "unknown"
function decodeStock(central, delivery) {
  const d = String(delivery || '').replace(/\s+/g, ' ').trim();
  if (typeof central !== 'number' || !Number.isFinite(central)) return { status: 'unknown', meaning: 'stock unknown' };
  if (central > 0) return { status: 'central', meaning: `${central} db in the central warehouse, delivery ${d || '24 óra'}` };
  const w = /(\d+)\s*munkanap/i.exec(d);
  if (w) return { status: 'orderable', days: +w[1], meaning: `0 db; orderable, ${w[1]} working days` };
  if (/keresse\s+koll/.test(fold(d))) return { status: 'ask_staff', meaning: '0 db; not orderable online (Keresse kollégánkat!)' };
  return { status: 'none', meaning: '0 db; no delivery time given' };
}

// The rendered stock block: "3 db. Központi raktár 24 óra" -> { qty: 3, warehouse, delivery }. null when absent/empty.
function renderedStock(html) {
  const i = html.indexOf('type="productStocks"');
  if (i < 0) return null;
  let j = html.indexOf('type="productActions"', i);
  if (j < 0) j = i + 6000;
  const text = html.slice(i, j).replace(/^[^>]*>/, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const m = /(\d[\d\s]*)\s*db\.?\s*(Központi raktár|[^0-9]*?)\s+(\d+\s*óra|\d+\s*munkanap|Keresse kollégánkat!?)?/.exec(text);
  if (!m) return null;
  return { qty: +m[1].replace(/\s/g, ''), warehouse: (m[2] || '').trim(), delivery: (m[3] || '').trim(), text: text.slice(0, 160) };
}

const htmlDecode = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const SITE_SUFFIX = / \| Daniella Villamosság.*$/;

// A product page -> the compact product record. Never returns page HTML.
// opts.shops: how many shop rows to keep (largest first; default 8).
function parseProductPage(html, url, opts = {}) {
  const keepShops = opts.shops === undefined ? 8 : opts.shops;
  const u = url ? productUrl(url) : null;
  const rec = { code: u ? u.code.toUpperCase() : null, url: u ? u.url : url || null };
  const rendered = renderedStock(html);

  let state = null, nuxtError = null;
  try { const n = readNuxt(html); state = n && n.state; } catch (e) { nuxtError = e.message; }
  const P = state && state.products && state.products.products;
  let p = P && (rec.code && P[rec.code] ? P[rec.code] : Object.values(P)[0]);
  if (p && typeof p !== 'object') p = null;

  if (p) {
    rec.code = p.id || rec.code;
    rec.name = p.name;
    rec.mpn = p.manufacturerIndex || null;
    rec.ean = p.catalogIndex || null;
    const ch = k => ((p.characteristics || []).find(c => c.characteristicCode === k) || {}).value;
    rec.maker = (p.manufacturer && p.manufacturer.name) || ch('manufacturer') || null;
    rec.brand = (p.brand && p.brand.name) || ch('brand') || null;
    rec.series = ch('productSeries') || null;
    const cats = p.categories || [];
    rec.category = cats.length ? cats[cats.length - 1].name : null;
    rec.active = p.status ? p.status === 'ACTIVE' : null;
    if (!rec.url && p.url) rec.url = ORIGIN + p.url;
  } else {
    const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html);
    rec.name = h1 ? htmlDecode(h1[1].replace(/<[^>]*>/g, '')).replace(SITE_SUFFIX, '').trim() : null;
    const mpn = /Gyártói cikkszám:\s*<b>([^<]*)<\/b>/.exec(html);
    rec.mpn = mpn ? htmlDecode(mpn[1]).trim() : null;
  }

  // price (gross = with 27 % VAT, Ft, for one unit, as shown to a guest)
  const pr = state && state.products && state.products.prices && rec.code && state.products.prices[rec.code];
  rec.price = pr && typeof pr.priceGross === 'number' ? { gross: pr.priceGross, net: pr.priceNet, vat: pr.tax, unit: 'Ft/db' } : null;

  // stock: the Nuxt per-warehouse list first, the rendered block as cross-check and fallback
  const ps = state && state.stocks && state.stocks.productsStocks && rec.code && state.stocks.productsStocks[rec.code];
  const whs = ps && ps.warehouses && ps.warehouses.byId ? Object.values(ps.warehouses.byId) : [];
  const meta = (state && state.stocks && state.stocks.warehouses && state.stocks.warehouses.byId) || {};
  const isCentral = w => (meta[w.warehouseId] && meta[w.warehouseId].type === 'CENTRAL') || w.warehouseLabel === 'Központi raktár';
  const cw = whs.find(isCentral);
  let central = cw ? cw.quantity : (rendered ? rendered.qty : undefined);
  let delivery;
  if (typeof central === 'number' && central > 0) delivery = cw && cw.shippingTime ? `${cw.shippingTime} óra` : (rendered && rendered.delivery) || '24 óra';
  else delivery = (p && p.shippingTime) || (rendered && rendered.delivery) || '';
  if (rendered && typeof central === 'number' && rendered.qty !== central) rec.stock_note = `page shows ${rendered.qty} db, data says ${central}`;
  const shops = whs.filter(w => !isCentral(w) && w.quantity > 0).map(w => ({ shop: w.warehouseLabel, qty: w.quantity }))
    .sort((a, b) => b.qty - a.qty || a.shop.localeCompare(b.shop, 'hu'));
  const st = decodeStock(central, delivery);
  rec.stock = {
    central: typeof central === 'number' ? central : null,
    delivery: delivery || null,
    status: st.status,
    meaning: st.meaning,
    ...(st.days ? { days: st.days } : {}),
    shops_total: whs.length ? shops.reduce((a, s) => a + s.qty, 0) : null,
    overall: ps && typeof ps.overallQuantity === 'number' ? ps.overallQuantity : null,   // Daniella's own total (may include warehouses not listed)
    shops_with_stock: whs.length ? shops.length : null,
    shops: shops.slice(0, keepShops),
  };
  if (!whs.length && !rendered) rec.stock.source = 'none';
  else rec.stock.source = whs.length ? 'data' : 'page';

  // documents: datasheets / manuals and certificates (the product's own, not the site-wide PDFs)
  const docs = [];
  if (p) {
    for (const d of p.productDataSheets || []) if (d && d.url) docs.push({ kind: /használati/i.test(d.fileName || '') ? 'manual' : 'datasheet', url: d.url });
    for (const d of p.certificates || []) if (d && d.url) docs.push({ kind: 'certificate', url: d.url });
  }
  rec.docs = docs.slice(0, 6);

  // Daniella's own "similar" relations (codes only; the server turns them into URLs from the index)
  const rel = p && (p.relatedProducts || (state.products.productPage || {}).relatedProducts);
  const sim = Array.isArray(rel) ? rel.find(r => r && r.relationType === 'SIMILAR') : null;
  rec.similar = sim && Array.isArray(sim.products) ? sim.products.map(x => x.id).filter(Boolean).slice(0, 6) : [];
  if (!p && nuxtError) rec.parse_note = 'structured data unreadable; name/stock from the page text';
  return rec;
}

// "3 - Acti9 iPF K40 3P+N - (A9L15688)" and the like -> { qty, name, mpn }.
// Accepted: "<qty> [db|x|pcs] [-|;|tab] <name> [-] (<part>)" ; the part may also be the last code-like word.
function parseBomLine(line) {
  const raw = String(line).trim();
  if (!raw || /^#/.test(raw)) return null;
  let s = raw.replace(/\t+/g, ' - ');
  let qty = null;
  const q = /^(\d+(?:[.,]\d+)?)\s*(?:db\.?|x|×|pcs|pc|szett|m)?\s*(?:[-–;:|,]\s*)?/i.exec(s);
  if (q && q[0].trim()) { qty = Number(q[1].replace(',', '.')); s = s.slice(q[0].length); }
  let mpn = null;
  const par = /\(([^()]*)\)\s*$/.exec(s);
  if (par && /\d/.test(par[1]) && par[1].trim().length >= 3) { mpn = par[1].trim(); s = s.slice(0, par.index); }
  else {
    const words = s.split(/\s+/);
    for (let k = words.length - 1; k >= 0; k--) {
      const w = words[k].replace(/^[([{"']+|[)\]}"',;.]+$/g, '');
      // at least 2 letters and 2 digits, so "40x40" or "32A" stay in the name
      const codeLike = w.length >= 5 && /\d.*\d/.test(w) && /[A-Za-z].*[A-Za-z]/.test(w) && /^[A-Za-z0-9][A-Za-z0-9./-]*$/.test(w);
      if (codeLike || /^\d{6}[A-Za-z]?$/.test(w)) { mpn = w; words.splice(k, 1); s = words.join(' '); break; }
    }
  }
  const name = s.replace(/\s*[-–;|]\s*$/, '').replace(/^\s*[-–;|]\s*/, '').replace(/\s+/g, ' ').trim();
  return { line: raw, qty, name: name || null, mpn };
}

function parseBom(text) {
  return String(text || '').split(/\r?\n/).map(parseBomLine).filter(Boolean);
}

module.exports = { ORIGIN, norm, fold, productUrl, parseSitemap, decodeStock, renderedStock, parseProductPage, parseBomLine, parseBom };
