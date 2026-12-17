// service.js — the three tools' logic, independent of the MCP transport (server.js wraps it; the tests drive
// it with a fake client). Every answer is a small plain object; page HTML never leaves this file.
'use strict';
const zlib = require('zlib');
const { parseSitemap, parseProductPage, parseBom, productUrl, norm } = require('./parse');
const { serializeIndex, search, urlForCode } = require('./search');
const { DAY } = require('./store');

const SITEMAP_INDEX = 'https://daniella.hu/sitemap/siteindex.xml';
const INDEX_MAX_AGE = 7 * DAY;          // rebuilt when older than this
const INDEX_MISS_AGE = DAY;             // ... or on a part-number miss when older than this
const MAX_FETCHES_PER_BOM = 60;

function createService({ client, store, log = () => {}, now = Date.now }) {
  const stamp = () => new Date(now()).toISOString();
  let building = null;

  async function buildIndex() {
    if (building) return building;
    building = (async () => {
      const t0 = Date.now();
      const si = await client.get(SITEMAP_INDEX);
      if (si.status !== 200) throw new Error(`sitemap index: HTTP ${si.status}`);
      const maps = [...si.buf.toString('utf8').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]);
      const entries = [];
      for (const m of maps) {
        const r = await client.get(m);
        if (r.status !== 200) throw new Error(`${m}: HTTP ${r.status}`);
        const xml = /\.gz$/i.test(m) || (r.buf[0] === 0x1f && r.buf[1] === 0x8b) ? zlib.gunzipSync(r.buf).toString('utf8') : r.buf.toString('utf8');
        entries.push(...parseSitemap(xml));
      }
      if (entries.length < 1000) throw new Error(`sitemap gave only ${entries.length} products; index not replaced`);
      store.saveIndex(serializeIndex(entries, stamp()));
      log(`index built: ${entries.length} products from ${maps.length} sitemaps in ${Date.now() - t0} ms`);
      return store.index();
    })();
    try { return await building; } finally { building = null; }
  }

  // The index, built on first use and when stale. -> { idx, note? }
  async function ensureIndex({ missed = false } = {}) {
    let idx = store.index(), note;
    const age = store.indexAgeMs();
    if (!idx) { idx = await buildIndex(); note = 'first use: product index built from the daniella.hu sitemap'; }
    else if (age > INDEX_MAX_AGE || (missed && age > INDEX_MISS_AGE)) {
      try { idx = await buildIndex(); note = 'product index refreshed from the sitemap'; }
      catch (e) { note = `index refresh failed (${e.message}); using the one from ${idx.builtAt}`; }
    }
    return { idx, note };
  }

  const indexInfo = idx => ({ products: idx.count, built: idx.builtAt.slice(0, 16).replace('T', ' ') });

  // ---- daniella_search ------------------------------------------------------------------------
  async function searchTool({ query, limit = 5 }) {
    const q = String(query || '').trim();
    if (!q) throw new Error('query is empty');
    let { idx, note } = await ensureIndex();
    let results = search(idx, q, limit);
    if (!results.some(r => r.match === 'code') && norm(q).length >= 4 && !/\s/.test(q)) {
      const again = await ensureIndex({ missed: true });
      if (again.idx !== idx) { idx = again.idx; note = again.note; results = search(idx, q, limit); }
    }
    const learnt = store.codeForPart(q);
    if (learnt && !results.some(r => r.code === learnt)) {
      const url = urlForCode(idx, learnt);
      if (url) results.unshift({ code: learnt, url, match: 'code' });
    }
    const out = { query: q, results: results.slice(0, limit), index: indexInfo(idx) };
    if (!results.length) out.hint = 'nothing in the index; try the bare part number, or 2-3 plain words (no accents needed)';
    if (note) out.note = note;
    return out;
  }

  // ---- daniella_product ----------------------------------------------------------------------
  async function fetchProduct(url) {
    let r = await client.get(url);
    if (r.status === 404 || r.status === 410) return { found: false, url, http: r.status };
    if (r.status !== 200) throw new Error(`HTTP ${r.status} for ${url}`);
    let rec = parseProductPage(r.buf.toString('utf8'), url);
    if (rec.stock.source === 'none') {                 // empty stock list: retry once, then say unknown
      await client.sleep(2500);
      r = await client.get(url);
      if (r.status === 200) rec = parseProductPage(r.buf.toString('utf8'), url);
      if (rec.stock.source === 'none') rec.stock.meaning = 'stock unknown (the page showed no stock list twice)';
    }
    rec.found = true;
    rec.page_kb = Math.round(r.buf.length / 1024);
    rec.checked = stamp().slice(0, 16).replace('T', ' ');
    return rec;
  }

  // -> the URL to read for {url|code|part}, or a not-found answer
  async function resolve({ url, code, part }) {
    if (url) {
      const p = productUrl(url);
      if (!p) throw new Error('not a daniella.hu product URL (https://www.daniella.hu/<slug>-id-<code>)');
      return { url: p.url, code: p.code.toUpperCase() };
    }
    let { idx } = await ensureIndex();
    if (code) {
      let u = urlForCode(idx, code);
      if (!u) { idx = (await ensureIndex({ missed: true })).idx; u = urlForCode(idx, code); }
      return u ? { url: u, code: norm(code).toUpperCase() } : { notFound: { found: false, code, hint: 'code not in the product index' } };
    }
    const learnt = store.codeForPart(part);
    if (learnt && urlForCode(idx, learnt)) return { url: urlForCode(idx, learnt), code: learnt };
    let hits = search(idx, part, 3);
    if (!hits.some(h => h.match === 'code')) { idx = (await ensureIndex({ missed: true })).idx; hits = search(idx, part, 3); }
    const exact = hits.filter(h => h.match === 'code');
    if (exact.length) return { url: exact[0].url, code: exact[0].code, also: exact.slice(1).map(h => h.code) };
    return { notFound: { found: false, part, hint: 'no exact part-number match; pick one of the candidates and pass its url', candidates: hits } };
  }

  async function productTool({ url, code, part, fresh = false, shops = 8 }) {
    const given = [url, code, part].filter(x => x !== undefined && String(x).trim() !== '');
    if (given.length !== 1) throw new Error('give exactly one of url, code or part');
    const at = await resolve({ url, code, part });
    if (at.notFound) return at.notFound;
    if (!fresh) {
      const c = store.getProduct(at.code);
      if (c) return trimShops({ ...c.rec, cached_min: Math.round(c.ageMs / 60000) }, shops);
    }
    const rec = await fetchProduct(at.url);
    if (rec.found && rec.stock.source !== 'none') store.putProduct(rec);
    if (at.also && at.also.length) rec.other_matches = at.also;
    return trimShops(rec, shops);
  }

  function trimShops(rec, n) {
    if (!rec.stock || !Array.isArray(rec.stock.shops)) return rec;
    return { ...rec, stock: { ...rec.stock, shops: rec.stock.shops.slice(0, n) } };
  }

  // ---- daniella_bom_check --------------------------------------------------------------------
  async function bomTool({ text, alternatives = 'list', max_lines = 25 }) {
    const lines = parseBom(text);
    if (!lines.length) throw new Error('no lines; expected "quantity - name - (part number)" per line');
    const { idx, note } = await ensureIndex();
    let fetched = 0;
    const budget = () => fetched < MAX_FETCHES_PER_BOM;
    const read = async (code, url) => {
      const c = store.getProduct(code);
      if (c) return c.rec;
      if (!budget()) return null;
      fetched++;
      const rec = await fetchProduct(url);
      if (rec.found && rec.stock.source !== 'none') store.putProduct(rec);
      return rec;
    };

    const rows = [];
    for (const [n, L] of lines.slice(0, max_lines).entries()) {
      const row = { n: n + 1, qty: L.qty, part: L.mpn, name: L.name };
      rows.push(row);
      if (!L.mpn) {                                    // no part number: show candidates, do not guess
        row.verdict = 'need_part_number';
        row.candidates = L.name ? search(idx, L.name, 3).map(h => ({ code: h.code, url: h.url })) : [];
        continue;
      }
      const learnt = store.codeForPart(L.mpn);
      const hit = learnt && urlForCode(idx, learnt) ? { code: learnt, url: urlForCode(idx, learnt) } : search(idx, L.mpn, 2).find(h => h.match === 'code');
      if (!hit) { row.verdict = 'not_found'; continue; }
      row.code = hit.code; row.url = hit.url;
      let rec;
      try { rec = await read(hit.code, hit.url); } catch (e) { row.verdict = 'error'; row.error = e.message; continue; }
      if (!rec) { row.verdict = 'skipped_budget'; continue; }
      if (!rec.found) { row.verdict = 'not_found'; continue; }
      const s = rec.stock;
      Object.assign(row, { central: s.central, delivery: s.delivery, status: s.status, shops_total: s.shops_total });
      if (rec.mpn && norm(rec.mpn) !== norm(L.mpn)) row.part_on_page = rec.mpn;
      const need = L.qty || 1;
      if (s.status === 'unknown') row.verdict = 'stock_unknown';
      else if (s.central >= need) row.verdict = 'ok';
      else if (s.central > 0) row.verdict = 'short';
      else if ((s.shops_total || 0) >= need) row.verdict = 'shops_only';
      else row.verdict = s.status;                     // orderable / ask_staff / none

      if (alternatives !== 'none' && row.verdict !== 'ok' && rec.similar && rec.similar.length) {
        row.alt = [];
        let tries = 0;                                 // "check" reads at most 2 alternatives per line
        for (const code of rec.similar.slice(0, 3)) {
          const url = urlForCode(idx, code);
          if (!url) continue;
          const a = { code, url };
          if (alternatives === 'check' && tries < 2) {
            tries++;
            try {
              const ar = await read(code, url);
              if (ar && ar.found) Object.assign(a, { name: ar.name, part: ar.mpn, central: ar.stock.central, status: ar.stock.status });
            } catch { /* an alternative that fails to load is just left unchecked */ }
          }
          row.alt.push(a);
        }
        if (!row.alt.length) delete row.alt;
      }
    }
    const count = v => rows.filter(r => r.verdict === v).length;
    const out = {
      lines: rows,
      summary: { lines: rows.length, ok: count('ok'), short: rows.length - count('ok'), not_found: count('not_found'), need_part_number: count('need_part_number') },
      pages_fetched: fetched,
    };
    if (lines.length > max_lines) out.truncated = `${lines.length - max_lines} more lines not checked (max_lines ${max_lines})`;
    if (note) out.note = note;
    return out;
  }

  return { searchTool, productTool, bomTool, buildIndex, ensureIndex };
}

module.exports = { createService, SITEMAP_INDEX };
