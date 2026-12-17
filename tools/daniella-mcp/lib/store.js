// store.js — what the server keeps between runs, in the user's data folder (never the repo):
//   %LOCALAPPDATA%\vrg-daniella-mcp (Windows) or ~/.cache/vrg-daniella-mcp; DANIELLA_MCP_DATA overrides.
//   index.tsv     the product index from the sitemap (format line: vrg-daniella-index 1)
//   cache.json    { format: "vrg-daniella-cache", version: 1, products: { CODE: { at, rec } }, parts: { part: CODE } }
// Product records are served from the cache for a day; entries older than a week are dropped on save.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { loadIndex } = require('./search');
const { norm } = require('./parse');

const CACHE_FORMAT = 'vrg-daniella-cache', CACHE_VERSION = 1;
const DAY = 24 * 3600e3;

function dataDir() {
  if (process.env.DANIELLA_MCP_DATA) return path.resolve(process.env.DANIELLA_MCP_DATA);
  const base = process.env.LOCALAPPDATA || path.join(os.homedir(), '.cache');
  return path.join(base, 'vrg-daniella-mcp');
}

function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

function createStore(dir = dataDir(), now = Date.now) {
  const CACHE = path.join(dir, 'cache.json'), INDEX = path.join(dir, 'index.tsv');
  let cache = null, index = null, indexMtime = 0;

  function readCache() {
    if (cache) return cache;
    cache = { format: CACHE_FORMAT, version: CACHE_VERSION, products: {}, parts: {} };
    try {
      const j = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
      if (j.format === CACHE_FORMAT && j.version === CACHE_VERSION) cache = { ...cache, ...j };
    } catch { /* first run or unreadable: start empty */ }
    return cache;
  }
  function saveCache() {
    const c = readCache();
    for (const [k, v] of Object.entries(c.products)) if (now() - v.at > 7 * DAY) delete c.products[k];
    for (const [k, v] of Object.entries(c.parts)) if (!c.products[v]) delete c.parts[k];
    writeAtomic(CACHE, JSON.stringify(c));
  }

  return {
    dir,
    // -> { rec, ageMs } or null (missing or older than maxAgeMs)
    getProduct(code, maxAgeMs = DAY) {
      const e = readCache().products[String(code).toUpperCase()];
      if (!e || now() - e.at > maxAgeMs) return null;
      return { rec: e.rec, ageMs: now() - e.at };
    },
    putProduct(rec) {
      if (!rec || !rec.code) return;
      const c = readCache();
      c.products[rec.code] = { at: now(), rec };
      if (rec.mpn) c.parts[norm(rec.mpn)] = rec.code;
      saveCache();
    },
    // part number -> Daniella code, learnt from product pages read before
    codeForPart(part) { return readCache().parts[norm(part)] || null; },

    index() {
      let st;
      try { st = fs.statSync(INDEX); } catch { return null; }
      if (!index || st.mtimeMs !== indexMtime) { index = loadIndex(fs.readFileSync(INDEX, 'utf8')); indexMtime = st.mtimeMs; }
      return index;
    },
    indexAgeMs() { const i = this.index(); return i ? now() - Date.parse(i.builtAt) : Infinity; },
    saveIndex(text) { writeAtomic(INDEX, text); index = null; },
  };
}

module.exports = { createStore, dataDir, DAY };
