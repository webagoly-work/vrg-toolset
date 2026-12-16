// search.js — the local product index (from daniella.hu's sitemap) and the search over it. Pure: the server
// loads and saves the index; this file only turns sitemap entries into an index and answers queries.
//
// Index text format (one file, format line first, then one product per line):
//   # vrg-daniella-index 1 <builtAt ISO> <count>
//   <code>\t<slug>
'use strict';
const { ORIGIN, norm, fold } = require('./parse');

const FORMAT = 'vrg-daniella-index', VERSION = 1;

function serializeIndex(entries, builtAt = new Date().toISOString()) {
  const seen = new Set(), lines = [];
  for (const e of entries) { if (seen.has(e.code)) continue; seen.add(e.code); lines.push(e.code + '\t' + e.slug); }
  return `# ${FORMAT} ${VERSION} ${builtAt} ${lines.length}\n` + lines.join('\n') + '\n';
}

// -> { builtAt, count, codes: string[], slugs: string[] }; throws on a file that is not this format.
function loadIndex(text) {
  const nl = text.indexOf('\n');
  const head = (nl < 0 ? text : text.slice(0, nl)).trim().split(/\s+/);
  if (head[0] !== '#' || head[1] !== FORMAT) throw new Error('not a vrg-daniella-index file');
  if (Number(head[2]) !== VERSION) throw new Error(`vrg-daniella-index version ${head[2]} is not supported (want ${VERSION})`);
  const codes = [], slugs = [];
  for (const line of text.slice(nl + 1).split('\n')) {
    const t = line.indexOf('\t');
    if (t > 0) { codes.push(line.slice(0, t)); slugs.push(line.slice(t + 1).trim()); }
  }
  return { builtAt: head[3], count: codes.length, codes, slugs };
}

const urlOf = (code, slug) => `${ORIGIN}/${slug}-id-${code}`;

// Query -> ranked matches.
//   match "code"  : the query is the product's code or its part number (code = maker prefix of 2-4 letters + part)
//   match "part"  : the part number appears whole in the slug (e.g. "069715l" in "...-069715l-legrand")
//   match "words" : every word of the query appears in the slug (accents ignored)
function search(index, query, limit = 5) {
  const nq = norm(query);
  const words = fold(query).split(/[^a-z0-9]+/).filter(w => w.length >= 2);
  if (!nq) return [];
  const hits = [];
  const { codes, slugs } = index;
  for (let i = 0; i < codes.length; i++) {
    const code = codes[i], slug = slugs[i];
    let score = 0, match = null;
    if (nq.length >= 4 && code.endsWith(nq) && code.length - nq.length <= 4) { score = 100 - (code.length - nq.length); match = 'code'; }
    else if (nq.length >= 4 && slug.replace(/-/g, '').includes(nq) && words.length <= 2) {
      const whole = ('-' + slug + '-').includes('-' + words.join('-') + '-');
      score = whole ? 70 : 50; match = 'part';
    }
    else if (words.length >= 2) {
      const parts = slug.split('-');
      let all = true, exact = 0;
      for (const w of words) {
        if (parts.includes(w)) exact++;
        else if (!slug.includes(w)) { all = false; break; }
      }
      if (all) { score = 20 + exact * 2; match = 'words'; }
    }
    if (match) hits.push({ i, score, match });
  }
  hits.sort((a, b) => b.score - a.score || slugs[a.i].length - slugs[b.i].length);
  return hits.slice(0, limit).map(h => ({ code: codes[h.i].toUpperCase(), url: urlOf(codes[h.i], slugs[h.i]), match: h.match }));
}

// code (any case) -> URL, or null when the index does not have it.
function urlForCode(index, code) {
  const c = norm(code);
  const i = index.codes.indexOf(c);
  return i < 0 ? null : urlOf(index.codes[i], index.slugs[i]);
}

module.exports = { FORMAT, VERSION, serializeIndex, loadIndex, search, urlForCode, urlOf };
