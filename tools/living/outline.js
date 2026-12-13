// outline.js - the living console's file outline (the plan's reading aid 7, "inside a file"): when one file is edited a
// lot (3 edits within 10 minutes), the console shows its outline - its functions (or a document's headings) as rows, sized
// by their length - and the function each edit touched glows in the colour of the session that touched it, fading over a
// minute. Its building on the map is framed. You start to see where in a file the work happens.
//
// The outline is read from the file as it is now (a replay shows today's file), by a few regular expressions per
// language: not a parser, it misses some on purpose and never runs anything. Local only: the phone gets the rows' line
// spans and, with labels on, the names (as it gets folder names), never the code itself. Our own code; ASCII source.
'use strict';
const fs = require('fs');
const path = require('path');

const KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'else', 'do', 'try', 'with', 'new', 'typeof', 'await']);
const JS = [
  /^(\s*)(?:export\s+)?(?:default\s+)?(?:async\s+)?function\*?\s+([\w$]+)/,
  /^(\s*)(?:export\s+)?(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>|[\w$]+\s*=>)/,
  /^(\s*)(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([\w$]+)/,
  /^(\s*)[\w$]+(?:\.[\w$]+)*\.([\w$]+)\s*=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>)/,
  /^(\s+)(?:async\s+)?(?:static\s+)?(?:get\s+|set\s+)?([\w$]+)\s*\([^)]*\)\s*\{\s*$/,
];
const RULES = {
  js: JS,
  kt: [/^(\s*)(?:(?:private|public|internal|protected|override|suspend|inline|open|abstract|operator)\s+)*fun\s+(?:<[^>]*>\s*)?(?:[\w.]+\.)?(\w+)/,
    /^(\s*)(?:(?:private|public|internal|data|sealed|abstract|open|enum|inner)\s+)*(?:class|object|interface)\s+(\w+)/],
  py: [/^(\s*)(?:async\s+)?def\s+(\w+)/, /^(\s*)class\s+(\w+)/],
  ps1: [/^(\s*)function\s+([\w-]+)/i],
  go: [/^()func\s+(?:\([^)]*\)\s*)?(\w+)/, /^()type\s+(\w+)\s+(?:struct|interface)/],
  rs: [/^(\s*)(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+(\w+)/, /^(\s*)(?:pub\s+)?(?:struct|enum|trait|impl)\s+(\w+)/],
  cs: [/^(\s*)(?:(?:public|private|protected|internal|static|virtual|override|async|abstract|sealed)\s+)+[\w<>\[\],.?]+\s+(\w+)\s*\([^;]*$/,
    /^(\s*)(?:(?:public|private|protected|internal|static|abstract|sealed|partial)\s+)*(?:class|struct|interface|enum)\s+(\w+)/],
  c: [/^()(?:static\s+|inline\s+|extern\s+)*[A-Za-z_][\w\s\*&:<>,]*?\b(\w+)\s*\([^;{]*\)\s*\{?\s*$/],
  md: [/^()(#{1,3})\s+(.+?)\s*#*\s*$/],
  sh: [/^(\s*)(?:function\s+)?(\w+)\s*\(\)\s*\{/],
  bat: [/^()(:[A-Za-z_]\w*)\s*$/],
};
const EXT = { js: 'js', mjs: 'js', cjs: 'js', jsx: 'js', ts: 'js', tsx: 'js', vue: 'js', svelte: 'js', html: 'js', htm: 'js',
  kt: 'kt', kts: 'kt', java: 'cs', py: 'py', ps1: 'ps1', psm1: 'ps1', go: 'go', rs: 'rs', cs: 'cs', c: 'c', h: 'c', cpp: 'c', hpp: 'c',
  cc: 'c', ino: 'c', md: 'md', sh: 'sh', cmd: 'bat', bat: 'bat' };
const MAX_ROWS = 60;

// the outline of a text: [{ name, line, end, depth }] (lines 1-based, end inclusive), or null when the language is unknown
function outlineOf(text, file) {
  const lang = EXT[(path.extname(file).slice(1) || '').toLowerCase()];
  if (!lang) return null;
  const rules = RULES[lang], lines = String(text).split(/\r?\n/), rows = [];
  for (let n = 0; n < lines.length; n++) {
    const s = lines[n];
    if (s.length > 400) continue;
    for (const re of rules) {
      const m = re.exec(s); if (!m) continue;
      if (lang === 'md') { rows.push({ name: m[3].replace(/[`*_]/g, ''), line: n + 1, depth: m[2].length - 1 }); break; }
      const name = m[2];
      if (!name || KEYWORDS.has(name)) continue;
      rows.push({ name, line: n + 1, depth: Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2)) });
      break;
    }
  }
  // where a row ends: a heading runs to the next heading of its level or higher; a Python block to the next line indented
  // no deeper; a braced block to its closing brace (strings and comments are not understood: an estimate); a row whose
  // first lines open no brace is one statement and ends on its own line
  const ind = (s) => s.replace(/\t/g, '    ').match(/^\s*/)[0].length;
  for (let k = 0; k < rows.length; k++) {
    const r = rows[k], start = r.line - 1;
    let end = lines.length;
    if (lang === 'md' || lang === 'bat') {
      for (let j = k + 1; j < rows.length; j++) if (rows[j].depth <= r.depth) { end = rows[j].line - 1; break; }
    } else if (lang === 'py') {
      const i0 = ind(lines[start]); end = start + 1;
      for (let n = start + 1; n < lines.length; n++) { if (!lines[n].trim()) continue; if (ind(lines[n]) <= i0) break; end = n + 1; }
    } else {
      let open = 0, seen = false; end = start + 1;
      for (let n = start; n < lines.length && n < start + 5000; n++) {
        if (!seen && n > start && !(n === start + 1 && /^\s*\{/.test(lines[n]))) break;   // no block opened: a one-statement row
        for (const ch of lines[n]) { if (ch === '{') { open++; seen = true; } else if (ch === '}') open--; }
        if (seen && open <= 0) { end = n + 1; break; }
        end = n + 1;
      }
      if (!seen) end = start + 1;
    }
    r.end = Math.max(r.line, end);
  }
  // too many rows: keep the longest, in file order
  if (rows.length > MAX_ROWS) {
    const keep = new Set(rows.map((r, k) => [r.end - r.line, k]).sort((a, b) => b[0] - a[0]).slice(0, MAX_ROWS).map((x) => x[1]));
    return { lines: lines.length, rows: rows.filter((_, k) => keep.has(k)) };
  }
  return { lines: lines.length, rows };
}

// the line a piece of new text sits on in the file (the first line of the edit's new_string), 0 when not found
function lineOf(text, needle) {
  const first = String(needle || '').split(/\r?\n/).map((s) => s.trim()).find((s) => s.length >= 6);
  if (!first) return 0;
  const lines = String(text).split(/\r?\n/);
  for (let n = 0; n < lines.length; n++) if (lines[n].includes(first)) return n + 1;
  return 0;
}
// the innermost row around a line, -1 when none
function rowAt(ol, line) {
  let best = -1;
  if (!ol || !line) return best;
  ol.rows.forEach((r, k) => { if (line >= r.line && line <= r.end && (best < 0 || r.depth >= ol.rows[best].depth)) best = k; });
  return best;
}

// the tracker: feed it every event; it says which file to outline and what glows
const HOT_EDITS = 3, WINDOW = 10 * 60000, GLOW = 60000;
function createFocus(read) {
  read = read || ((f) => fs.readFileSync(f, 'utf8'));
  const heat = new Map();               // file -> [edit times]
  const cache = new Map();              // file -> { mtime, ol, text }
  let cur = null;                       // { file, ol, glow: Map(row -> { t, lane }), last, pos, text, edit }
  let editSeq = 0;
  function load(file) {
    let st; try { st = fs.statSync(file); } catch (e) { return null; }
    if (st.size > 2 * 1024 * 1024) return null;
    const c = cache.get(file);
    if (c && c.mtime === st.mtimeMs) return c;
    let text; try { text = read(file); } catch (e) { return null; }
    const v = { mtime: st.mtimeMs, ol: outlineOf(text, file), text };
    cache.set(file, v); if (cache.size > 40) cache.delete(cache.keys().next().value);
    return v;
  }
  return {
    // ev: { t, kind, where (the file), lane, needle (edit's new text), line (a read's offset) }, pos: its map place
    note(ev, pos) {
      const file = ev.where;
      if (!file || !/\.[a-z0-9]+$/i.test(file) || (ev.kind !== 'edit' && ev.kind !== 'read')) return false;
      const key = file.toLowerCase();
      if (ev.kind === 'edit') {
        const ts = (heat.get(key) || []).filter((x) => ev.t - x < WINDOW); ts.push(ev.t); heat.set(key, ts);
        if (heat.size > 200) heat.delete(heat.keys().next().value);
        if (ts.length >= HOT_EDITS && (!cur || cur.key !== key)) {
          const v = load(file);
          if (v && v.ol && v.ol.rows.length) cur = { key, file, ol: v.ol, glow: new Map(), last: ev.t, pos, text: v.text, edit: null };
        }
      }
      if (!cur || cur.key !== key) return false;
      const v = load(file); if (v && v.ol && v.ol.rows.length) cur.ol = v.ol;
      const line = ev.kind === 'edit' ? lineOf(v ? v.text : '', ev.needle) : (ev.line || 0);
      const row = rowAt(cur.ol, line);
      if (row >= 0) cur.glow.set(row, { t: ev.t, lane: ev.lane, kind: ev.kind });
      if (ev.kind === 'edit') {
        cur.last = ev.t;
        // for the code seed (seed.js): the text as it is now, the edited line and its row's span; local only
        cur.text = v ? v.text : cur.text;
        cur.edit = { seq: ++editSeq, t: ev.t, line, span: row >= 0 ? [cur.ol.rows[row].line, cur.ol.rows[row].end] : null, lane: ev.lane };
      }
      if (pos) cur.pos = pos;
      return true;
    },
    // the current outline, or null once its file has had no edit for WINDOW
    state(now) {
      if (cur && now - cur.last > WINDOW) cur = null;
      return cur;
    },
    // 0..1: how brightly a row glows now
    glowOf(row, now) { const g = cur && cur.glow.get(row); return g ? Math.max(0, 1 - (now - g.t) / GLOW) : 0; },
  };
}

module.exports = { outlineOf, lineOf, rowAt, createFocus, HOT_EDITS, WINDOW, GLOW };
