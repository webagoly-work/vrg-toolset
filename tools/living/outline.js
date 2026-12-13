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

// A line-by-line brace counter that skips what is not code: strings, comments and (in JS) regex literals and template
// literal text (a template's ${ ... } is code again). It keeps its state across lines (block comments, templates,
// PowerShell here-strings and <# #> blocks span lines). scan(line) -> { opens, closes }. Our own code, not a parser:
// a regex is told from a division by the token before the slash, as the usual lexer heuristic does.
const REGEX_BEFORE = new Set(['return', 'typeof', 'case', 'in', 'of', 'new', 'delete', 'void', 'throw', 'yield', 'await', 'else', 'do', 'instanceof']);
function braceScanner(lang) {
  const js = lang === 'js', hash = lang === 'ps1' || lang === 'sh', cLike = !hash && lang !== 'bat' && lang !== 'py';
  // mode: null (code), 'block' (/* */), 'tpl' (`...`), 'psblock' (<# #>), 'here' (PS here-string, ends on a line
  // starting with '@ or "@), 'raw' (Go `...`), 'triple' (Kotlin """...""")
  let mode = null, hereEnd = '';
  const tplDepth = [];                 // for each open ${ inside a template: its brace depth
  let prev = '';                       // the last significant token (a punctuation char or a word), for the regex rule
  const regexOk = () => !prev || /^[(,=:[!&|?{};+\-*%<>~^]$/.test(prev) || REGEX_BEFORE.has(prev);
  return function scan(s) {
    let opens = 0, closes = 0, i = 0;
    const n = s.length;
    if (mode === 'here') { if (s.startsWith(hereEnd)) { mode = null; i = 2; } else return { opens, closes }; }
    while (i < n) {
      const c = s[i], c2 = s[i + 1];
      if (mode === 'block') { if (c === '*' && c2 === '/') { mode = null; i += 2; } else i++; continue; }
      if (mode === 'psblock') { if (c === '#' && c2 === '>') { mode = null; i += 2; } else i++; continue; }
      if (mode === 'raw') { if (c === '`') mode = null; i++; continue; }
      if (mode === 'triple') { if (s.startsWith('"""', i)) { mode = null; i += 3; } else i++; continue; }
      if (mode === 'tpl') {
        if (c === '\\') { i += 2; continue; }
        if (c === '`') { mode = null; prev = ')'; i++; continue; }
        if (c === '$' && c2 === '{') { tplDepth.push(0); mode = null; prev = '{'; i += 2; continue; }
        i++; continue;
      }
      // code
      if (c === ' ' || c === '\t') { i++; continue; }
      if (cLike && c === '/' && c2 === '/') break;
      if (cLike && c === '/' && c2 === '*') { mode = 'block'; i += 2; continue; }
      if (lang === 'ps1' && c === '<' && c2 === '#') { mode = 'psblock'; i += 2; continue; }
      if (lang === 'ps1' && c === '@' && (c2 === "'" || c2 === '"') && s.slice(i + 2).trim() === '') { mode = 'here'; hereEnd = c2 + '@'; break; }
      if (hash && c === '#' && (i === 0 || /[\s;({]/.test(s[i - 1])) && !(lang === 'sh' && s[i - 1] === '{')) break;
      if (js && c === '`') { mode = 'tpl'; i++; continue; }
      if (lang === 'go' && c === '`') { mode = 'raw'; i++; continue; }
      if (lang === 'kt' && s.startsWith('"""', i)) { mode = 'triple'; i += 3; continue; }
      if (c === '"' || (c === "'" && lang !== 'rs' && lang !== 'kt' && lang !== 'cs' && lang !== 'c' && lang !== 'go')) {
        // a string to its closing quote on this line (PowerShell escapes with a backtick, the rest with a backslash)
        const esc = lang === 'ps1' ? '`' : '\\';
        let j = i + 1;
        while (j < n && s[j] !== c) j += s[j] === esc ? 2 : 1;
        i = j + 1; prev = ')'; continue;
      }
      if (c === "'") {
        // a char literal in the C family ('x', '\n', '{'); a Rust lifetime ('a) is not one
        const m = /^'(?:\\.[^']*|[^\\'])'/.exec(s.slice(i, i + 12));
        if (m) { i += m[0].length; prev = ')'; continue; }
        i++; prev = "'"; continue;
      }
      if (js && c === '/' && regexOk()) {
        // a regex literal: to the closing slash outside a [class], then its flags
        let j = i + 1, cls = false, ok = false;
        while (j < n) {
          const d = s[j];
          if (d === '\\') { j += 2; continue; }
          if (d === '[') cls = true; else if (d === ']') cls = false;
          else if (d === '/' && !cls) { ok = true; break; }
          j++;
        }
        if (ok) { j++; while (j < n && /[a-z]/i.test(s[j])) j++; i = j; prev = ')'; continue; }
        // no closing slash on the line: not a regex after all
      }
      if (/[\w$]/.test(c)) { let j = i; while (j < n && /[\w$]/.test(s[j])) j++; prev = s.slice(i, j); i = j; continue; }
      if (c === '{') { opens++; if (tplDepth.length) tplDepth[tplDepth.length - 1]++; }
      else if (c === '}') {
        if (tplDepth.length && tplDepth[tplDepth.length - 1] === 0) { tplDepth.pop(); mode = 'tpl'; i++; continue; }
        closes++; if (tplDepth.length) tplDepth[tplDepth.length - 1]--;
      }
      prev = c; i++;
    }
    return { opens, closes };
  };
}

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
  // no deeper; a braced block to its closing brace (braces in strings, comments and regex literals do not count, see
  // braceScanner; still an estimate, not a parser); a row whose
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
      const scan = braceScanner(lang);
      for (let n = start; n < lines.length && n < start + 5000; n++) {
        if (!seen && n > start && !(n === start + 1 && /^\s*\{/.test(lines[n]))) break;   // no block opened: a one-statement row
        const d = scan(lines[n]);
        if (d.opens) seen = true;
        open += d.opens - d.closes;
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

module.exports = { outlineOf, lineOf, rowAt, createFocus, braceScanner, HOT_EDITS, WINDOW, GLOW };
