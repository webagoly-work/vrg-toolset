// sheets.js — the Lapok (Sheets) of the VRG Asztal's workspace (WP-46), grown into Lapok 2 (Asztal 2.0, A2-1): pure functions, shared
// by main (CommonJS) and the frame page (classic script, window.VRGSheetsLib). A sheet is a cols × rows grid (1..12 each, 4 × 4 when
// not given); every window on it has a tile (c, r, w, h in cells) and tiles never overlap. One window per sheet may be `max`: it covers
// the whole grid and the others wait under it with their tiles unchanged.
//   doc   = { v:2, active, bar, sheets:[sheet], mine:[preset] }      active = a sheet id, '' = the Munkapad (the old split tree)
//   sheet = { id, name, wins:[win], focus, face, cols, rows }          bar = where the sheet tabs sit: 'top' | 'bottom'
//           face = 'overview' | 'session' | 'free'; a session sheet may carry `session` (the Claude Code session id it shows)
//   win   = { id, kind, open, state, c, r, w, h, max, own }            id = a pane id, unique over all sheets; open = how it was opened
//           own = 'run' (the window started something: closing it asks, then stops that) | 'view' (closing only closes it)
//   preset= { id, name, wins:[{ open, state, c, r, w, h, own? }], focus?, face?, cols?, rows? }   open = 'pane:<kind>' | 'cat:<catalog id>'
//   Board labels (WP-51, optional keys): sheet.board = { kind?:'sessions', show:{ origin, color, title, note } } turns the labels on for a
//   sheet; win.deco = { origin?, machine?, account?, session?, title?, note?, color?, show?:{ origin?, color?, title?, note? } } holds a
//   window's own values and overrides (absent = automatic / the board's switch). label() merges them with what the pane reports.
// Format versions: v1 (WP-46: every sheet 4 × 4, no face, no own) is still valid and still read. Every op takes a v1 or a v2 doc and
// returns a v2 doc (migrate() upgrades: a sheet gets face 'overview' when it is a sessions board, else 'free', and 4 × 4; a window gets
// own = ownOf(kind)). When an op cannot apply, the SAME doc object comes back, v1 or v2.
// validate() → { ok:true } | { ok:false, err }. Every op returns a new valid doc, or the SAME doc object when it cannot apply.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VRGSheetsLib = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const N = 4;                                                       // the default grid: 4 × 4 cells (v1 sheets are always this)
  const VERSION = 2, MIN_DIM = 1, MAX_DIM = 12;
  const KINDS = ['home', 'empty', 'files', 'term', 'web', 'mail', 'stack', 'chat', 'note', 'git', 'feed', 'app', 'sessions', 'controller'];   // = layout.js KINDS
  const FACES = ['overview', 'session', 'free'];
  const OWNS = ['run', 'view'];
  const RUN_KINDS = ['term'];                                        // kinds whose window starts a process of its own
  const MAX_SHEETS = 12, MAX_PRESETS = 24, MAX_STATE = 8192, MAX_NAME = 40;
  const SHEET_ID = /^s[0-9]{1,4}$/, PANE_ID = /^[a-z0-9-]{1,40}$/, PRESET_ID = /^[a-z0-9-]{1,24}$/, SESSION_ID = /^[A-Za-z0-9._-]{1,64}$/;
  const OPEN = /^(pane:[a-z]{1,10}|cat:[a-z0-9:_./-]{1,80})$/;
  const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const sameKeys = (o, keys) => { const k = Object.keys(o); return k.length === keys.length && keys.every(x => has(o, x)); };
  // every required key there, nothing outside required + optional
  const keysIn = (o, req, opt) => req.every(x => has(o, x)) && Object.keys(o).every(k => req.includes(k) || opt.includes(k));
  const clone = v => JSON.parse(JSON.stringify(v));
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  const okName = s => typeof s === 'string' && s.trim().length > 0 && s.length <= MAX_NAME && !/[\u0000-\u001f]/.test(s);
  const okState = s => { if (!plain(s)) return false; try { return JSON.stringify(s).length <= MAX_STATE; } catch (e) { return false; } };
  const okDim = v => int(v, MIN_DIM, MAX_DIM);
  const ownOf = kind => (RUN_KINDS.includes(kind) ? 'run' : 'view');

  // ------------------------------------------------------------ the grid of a sheet
  const DEF = { cols: N, rows: N };
  // a sheet's (or a preset's) grid; v1 sheets and presets without cols / rows are 4 × 4
  const dims = s => ({ cols: s && okDim(s.cols) ? s.cols : N, rows: s && okDim(s.rows) ? s.rows : N });
  const fullOf = s => { const g = dims(s); return { c: 0, r: 0, w: g.cols, h: g.rows }; };

  // ------------------------------------------------------------ tiles
  const okTile = (t, g) => { const { cols, rows } = g || DEF; return int(t.c, 0, cols - 1) && int(t.r, 0, rows - 1) && int(t.w, 1, cols) && int(t.h, 1, rows) && t.c + t.w <= cols && t.r + t.h <= rows; };
  const overlap = (a, b) => a.c < b.c + b.w && b.c < a.c + a.w && a.r < b.r + b.h && b.r < a.r + a.h;
  const tileOf = w => ({ c: w.c, r: w.r, w: w.w, h: w.h });
  const sameTile = (a, b) => a.c === b.c && a.r === b.r && a.w === b.w && a.h === b.h;
  const FULL = { c: 0, r: 0, w: N, h: N };                           // the full 4 × 4 grid (fullOf(sheet) for any grid)
  // the cells (row by row) → the id of the window whose tile holds it ('' = free); `except` is left out (the window being moved / resized)
  function occupancy(sheet, except) {
    const { cols, rows } = dims(sheet);
    const g = new Array(cols * rows).fill('');
    for (const w of sheet.wins) {
      if (w.id === except) continue;
      for (let r = w.r; r < w.r + w.h; r++) for (let c = w.c; c < w.c + w.w; c++) if (r < rows && c < cols) g[r * cols + c] = w.id;
    }
    return g;
  }
  const fits = (sheet, t, except) => okTile(t, dims(sheet)) && !sheet.wins.some(w => w.id !== except && overlap(w, t));
  // the cell a new window takes: `prefer` when it is free, else the first free cell row by row; null when the sheet is full
  function freeCell(sheet, prefer) {
    const { cols, rows } = dims(sheet), g = occupancy(sheet);
    if (prefer && int(prefer.c, 0, cols - 1) && int(prefer.r, 0, rows - 1) && !g[prefer.r * cols + prefer.c]) return { c: prefer.c, r: prefer.r };
    const i = g.indexOf('');
    return i < 0 ? null : { c: i % cols, r: Math.floor(i / cols) };
  }

  // ------------------------------------------------------------ board labels (WP-51)
  const INFOS = ['origin', 'color', 'title', 'note'];                 // the four kinds of label a board shows or hides
  const ORIGINS = ['local', 'cloud', 'machine'];                       // H: here · a cloud session · another machine (Remote Control)
  const COLORS = ['ice', 'warm', 'violet', 'ok', 'warn', 'crit', 'grey'];
  const ORIGIN_COLOR = { local: 'ice', cloud: 'violet', machine: 'warm' };
  const ORIGIN_HU = { local: 'Helyi', cloud: 'Felhő', machine: 'Gép' };
  const DECO_TEXT = { machine: 40, title: 80, note: 200, session: 60 };
  const okText = (v, n) => typeof v === 'string' && v.length <= n && !/[\u0000-\u001f]/.test(v);
  const okShow = (o, allowAbsent) => plain(o) && Object.keys(o).every(k => INFOS.includes(k) && typeof o[k] === 'boolean') && (allowAbsent || INFOS.every(k => has(o, k)));
  function validDeco(d) {
    if (!plain(d)) return false;
    for (const k of Object.keys(d)) {
      if (k === 'origin') { if (!ORIGINS.includes(d.origin)) return false; }
      else if (k === 'color') { if (!COLORS.includes(d.color)) return false; }
      else if (k === 'account') { if (d.account !== 'A' && d.account !== 'B') return false; }
      else if (k === 'show') { if (!okShow(d.show, true)) return false; }
      else if (has(DECO_TEXT, k)) { if (!okText(d[k], DECO_TEXT[k])) return false; }
      else return false;
    }
    return true;
  }
  const validBoard = b => plain(b) && Object.keys(b).every(k => k === 'show' || k === 'kind') && okShow(b.show, false) && (!has(b, 'kind') || b.kind === 'sessions');

  // ------------------------------------------------------------ validation
  const WIN_KEYS = ['id', 'kind', 'open', 'state', 'c', 'r', 'w', 'h', 'max'];
  function validWin(w, ids, g, v) {
    if (!plain(w) || !keysIn(w, v === 1 ? WIN_KEYS : WIN_KEYS.concat('own'), ['deco'])) return 'win-keys';
    if (has(w, 'deco') && !validDeco(w.deco)) return 'deco';
    if (typeof w.id !== 'string' || !PANE_ID.test(w.id)) return 'win-id';
    if (ids.has(w.id)) return 'duplicate-id';
    ids.add(w.id);
    if (!KINDS.includes(w.kind)) return 'kind';
    if (typeof w.open !== 'string' || !OPEN.test(w.open)) return 'open';
    if (!okState(w.state)) return 'state';
    if (!okTile(w, g)) return 'tile';
    if (typeof w.max !== 'boolean') return 'max';
    if (v !== 1 && !OWNS.includes(w.own)) return 'own';
    return '';
  }
  // a preset may name the window that gets the focus when it opens: focus = an index into wins (the Dev/Code browser, ready to type).
  // v1 presets (WP-46) have no face / cols / rows and no own on their windows; validPreset(p, 1) checks that older shape.
  function validPreset(p, v) {
    const v1 = v === 1;
    if (!plain(p) || !keysIn(p, ['id', 'name', 'wins'], v1 ? ['focus'] : ['focus', 'face', 'cols', 'rows'])) return 'preset-keys';
    if (typeof p.id !== 'string' || !PRESET_ID.test(p.id) || !okName(p.name) || !Array.isArray(p.wins)) return 'preset';
    if ((has(p, 'cols') && !okDim(p.cols)) || (has(p, 'rows') && !okDim(p.rows))) return 'preset-grid';
    if (has(p, 'face') && !FACES.includes(p.face)) return 'preset-face';
    const g = dims(p);
    if (p.wins.length > g.cols * g.rows) return 'preset';
    if (has(p, 'focus') && !(Number.isInteger(p.focus) && p.focus >= 0 && p.focus < p.wins.length)) return 'preset-focus';
    const placed = [];
    for (const w of p.wins) {
      if (!plain(w) || !keysIn(w, ['open', 'state', 'c', 'r', 'w', 'h'], v1 ? [] : ['own']) || typeof w.open !== 'string' || !OPEN.test(w.open) || !okState(w.state) || !okTile(w, g)) return 'preset-win';
      if (has(w, 'own') && !OWNS.includes(w.own)) return 'preset-win';
      if (placed.some(t => overlap(t, w))) return 'preset-overlap';
      placed.push(w);
    }
    return '';
  }
  function validSheet(s, sids, ids, v) {
    if (v === 1) { if (!plain(s) || !keysIn(s, ['id', 'name', 'wins', 'focus'], ['board'])) return 'sheet-keys'; }
    else {
      if (!plain(s) || !keysIn(s, ['id', 'name', 'wins', 'focus', 'face', 'cols', 'rows'], ['board', 'session'])) return 'sheet-keys';
      if (!FACES.includes(s.face)) return 'face';
      if (has(s, 'session') && (s.face !== 'session' || typeof s.session !== 'string' || !SESSION_ID.test(s.session))) return 'session';
      if (!okDim(s.cols) || !okDim(s.rows)) return 'grid';
    }
    if (has(s, 'board') && !validBoard(s.board)) return 'board';
    if (typeof s.id !== 'string' || !SHEET_ID.test(s.id) || sids.has(s.id)) return 'sheet-id';
    sids.add(s.id);
    if (!okName(s.name)) return 'name';
    const g = dims(s);
    if (!Array.isArray(s.wins) || s.wins.length > g.cols * g.rows) return 'wins';
    for (const w of s.wins) { const e = validWin(w, ids, g, v); if (e) return e; }
    for (let i = 0; i < s.wins.length; i++) for (let j = i + 1; j < s.wins.length; j++) if (overlap(s.wins[i], s.wins[j])) return 'overlap';
    if (s.wins.filter(w => w.max).length > 1) return 'two-max';
    if (typeof s.focus !== 'string' || (s.focus && !s.wins.some(w => w.id === s.focus))) return 'focus';
    return '';
  }
  function validate(doc) {
    const bad = err => ({ ok: false, err });
    if (!plain(doc) || !sameKeys(doc, ['v', 'active', 'bar', 'sheets', 'mine']) || (doc.v !== 1 && doc.v !== VERSION)) return bad('doc');
    const v = doc.v;
    if (doc.bar !== 'top' && doc.bar !== 'bottom') return bad('bar');
    if (!Array.isArray(doc.sheets) || doc.sheets.length > MAX_SHEETS) return bad('sheets');
    if (!Array.isArray(doc.mine) || doc.mine.length > MAX_PRESETS) return bad('mine');
    const sids = new Set(), ids = new Set(), sessions = new Set();
    for (const s of doc.sheets) {
      const e = validSheet(s, sids, ids, v); if (e) return bad(e);
      if (v !== 1 && has(s, 'session')) { if (sessions.has(s.session)) return bad('duplicate-session'); sessions.add(s.session); }
    }
    if (typeof doc.active !== 'string' || (doc.active && !sids.has(doc.active))) return bad('active');
    const pids = new Set();
    for (const p of doc.mine) { const e = validPreset(p, v); if (e) return bad(e); if (pids.has(p.id)) return bad('preset-id'); pids.add(p.id); }
    return { ok: true };
  }

  // ------------------------------------------------------------ the v1 → v2 migration
  // a valid v1 doc → a new v2 doc; a v2 doc → itself; anything else → null
  function migrate(doc) {
    if (!validate(doc).ok) return null;
    if (doc.v === VERSION) return doc;
    const d = clone(doc);
    d.v = VERSION;
    for (const s of d.sheets) {
      s.face = s.board && s.board.kind === 'sessions' ? 'overview' : 'free';
      s.cols = N; s.rows = N;
      for (const w of s.wins) w.own = ownOf(w.kind);
    }
    return validate(d).ok ? d : null;
  }
  // an op written for v2 docs, made to take v1 docs too: the doc is migrated first, and when the op does not apply the caller's own doc
  // object comes back (so `next === doc` still means "nothing changed")
  const up = fn => function (doc) {
    if (!plain(doc) || doc.v !== 1) return fn.apply(null, arguments);
    const m = migrate(doc);
    if (!m) return doc;
    const args = Array.prototype.slice.call(arguments); args[0] = m;
    const out = fn.apply(null, args);
    return out === m ? doc : out;
  };

  // ------------------------------------------------------------ helpers over a doc
  const empty = () => ({ v: VERSION, active: '', bar: 'top', sheets: [], mine: [] });
  const sheetOf = (doc, sid) => doc.sheets.find(s => s.id === sid) || null;
  function findWin(doc, wid) {
    for (const s of doc.sheets) { const w = s.wins.find(x => x.id === wid); if (w) return { sheet: s, win: w }; }
    return null;
  }
  const wins = doc => doc.sheets.flatMap(s => s.wins);
  // edit a copy of one sheet; `fn(sheet)` returns false when the op does not apply → the same doc comes back
  function edit(doc, sid, fn) {
    const d = clone(doc), s = sheetOf(d, sid);
    if (!s || fn(s, d) === false) return doc;
    return validate(d).ok ? d : doc;
  }
  function editWin(doc, wid, fn) {
    const hit = findWin(doc, wid);
    if (!hit) return doc;
    return edit(doc, hit.sheet.id, s => fn(s.wins.find(w => w.id === wid), s));
  }
  // a pane id no window and no `taken` id uses: w-<kind>-<n>
  function newPaneId(doc, kind, taken) {
    const used = new Set([...wins(doc).map(w => w.id), ...(taken || [])]);
    for (let i = 1; ; i++) { const id = 'w-' + kind + '-' + i; if (!used.has(id)) return id; }
  }
  function newSheetId(doc) {
    const used = new Set(doc.sheets.map(s => s.id));
    for (let i = 1; ; i++) if (!used.has('s' + i)) return 's' + i;
  }
  function uniqueName(doc, name) {
    const base = String(name || 'Lap').trim().slice(0, MAX_NAME - 4) || 'Lap';
    const used = new Set(doc.sheets.map(s => s.name));
    if (!used.has(base)) return base;
    for (let i = 2; ; i++) if (!used.has(base + ' ' + i)) return base + ' ' + i;
  }
  // a ready window as v2 wants it: own filled in from its kind when the caller left it out
  const withOwn = w => (plain(w) && !has(w, 'own') ? { ...w, own: ownOf(w.kind) } : w);
  const sessionSheet = (doc, session) => (session ? doc.sheets.find(s => s.session === session) || null : null);

  // ------------------------------------------------------------ sheets
  // wins = ready windows (ids, tiles) — e.g. from a preset the page resolved; they are checked like any other.
  // o = { face?, cols?, rows?, session? } (Lapok 2); without it the sheet is a 4 × 4 'free' sheet, as in 1.x
  function addSheet(doc, name, wins0, o) {
    if (doc.sheets.length >= MAX_SHEETS) return doc;
    const opt = plain(o) ? o : {};
    const d = clone(doc), id = newSheetId(d);
    const s = { id, name: uniqueName(d, name), wins: clone(wins0 || []).map(withOwn), focus: '', face: has(opt, 'face') ? opt.face : 'free',
      cols: has(opt, 'cols') ? opt.cols : N, rows: has(opt, 'rows') ? opt.rows : N };
    if (has(opt, 'session')) s.session = opt.session;
    d.sheets.push(s);
    d.active = id;
    return validate(d).ok ? d : doc;
  }
  function removeSheet(doc, sid) {
    if (!sheetOf(doc, sid)) return doc;
    const d = clone(doc), i = d.sheets.findIndex(s => s.id === sid);
    d.sheets.splice(i, 1);
    if (d.active === sid) d.active = d.sheets.length ? d.sheets[Math.min(i, d.sheets.length - 1)].id : '';
    return d;
  }
  const renameSheet = (doc, sid, name) => (okName(name) ? edit(doc, sid, s => { s.name = name.trim(); }) : doc);
  function activate(doc, sid) {
    if (sid !== '' && !sheetOf(doc, sid)) return doc;
    if (doc.active === sid) return doc;
    const d = clone(doc); d.active = sid; return d;
  }
  function moveSheet(doc, sid, delta) {
    const i = doc.sheets.findIndex(s => s.id === sid), j = i + delta;
    if (i < 0 || j < 0 || j >= doc.sheets.length) return doc;
    const d = clone(doc); d.sheets.splice(j, 0, d.sheets.splice(i, 1)[0]); return d;
  }
  const setBar = (doc, bar) => (bar === 'top' || bar === 'bottom') && bar !== doc.bar ? { ...clone(doc), bar } : doc;
  // the sheet's face; `session` binds a session sheet to a session id (omitted = keep the old one if the face stays 'session'). Leaving
  // the 'session' face drops the binding.
  function setFace(doc, sid, face, session) {
    if (!FACES.includes(face)) return doc;
    return edit(doc, sid, s => {
      let next = face !== 'session' ? undefined : session !== undefined ? session : s.face === 'session' ? s.session : undefined;
      if (next === null || next === '') next = undefined;
      if (s.face === face && s.session === next) return false;
      s.face = face;
      if (next === undefined) delete s.session; else s.session = next;
    });
  }
  // bind (or, with '' / null, unbind) the session a session sheet shows; one sheet per session (validate refuses a second)
  const bindSession = (doc, sid, session) => {
    const s = sheetOf(doc, sid);
    return s && s.face === 'session' ? setFace(doc, sid, 'session', session === null || session === '' ? null : session) : doc;
  };
  // a new grid for a sheet; refused (same doc) while a window's tile would not fit in it
  const setGrid = (doc, sid, cols, rows) => (okDim(cols) && okDim(rows) ? edit(doc, sid, s => { if (s.cols === cols && s.rows === rows) return false; s.cols = cols; s.rows = rows; }) : doc);

  // ------------------------------------------------------------ windows
  // a new window at `cell` (or the first free cell), one cell big; opened = it covers the sheet (max), as the Founder asked.
  // own: 'run' | 'view' (left out = ownOf(kind): a terminal runs, the rest view)
  function openWin(doc, sid, { id, kind, open, state, own }, cell, o) {
    const s0 = sheetOf(doc, sid);
    if (!s0 || findWin(doc, id)) return doc;
    const at = freeCell(s0, cell);
    if (!at) return doc;
    const max = !(o && o.max === false);
    return edit(doc, sid, s => {
      if (max) for (const w of s.wins) w.max = false;
      s.wins.push({ id, kind, open, state: state || {}, c: at.c, r: at.r, w: 1, h: 1, max, own: own === undefined ? ownOf(kind) : own });
      s.focus = id;
    });
  }
  function closeWin(doc, wid) {
    return editWin(doc, wid, (w, s) => { s.wins = s.wins.filter(x => x.id !== wid); if (s.focus === wid) s.focus = s.wins.length ? s.wins[s.wins.length - 1].id : ''; });
  }
  // what closing a window means (K6): a view window just closes; a run window asks first, then the caller stops what it started
  //   → null (no such window) | { id, own, ask, kind, open, state }
  function closePlan(doc, wid) {
    const hit = findWin(doc, wid);
    if (!hit) return null;
    const w = hit.win, own = w.own || ownOf(w.kind);
    return { id: w.id, own, ask: own === 'run', kind: w.kind, open: w.open, state: clone(w.state) };
  }
  const focusWin = (doc, wid) => editWin(doc, wid, (w, s) => { if (s.focus === wid) return false; s.focus = wid; });
  const maximize = (doc, wid) => editWin(doc, wid, (w, s) => { if (w.max) return false; for (const x of s.wins) x.max = false; w.max = true; s.focus = wid; });
  const restore = (doc, wid) => editWin(doc, wid, w => { if (!w.max) return false; w.max = false; });
  // back to one cell at the tile's top-left (the cell is the window's own, so it is always free)
  const minimize = (doc, wid) => editWin(doc, wid, w => { if (!w.max && w.w === 1 && w.h === 1) return false; w.max = false; w.w = 1; w.h = 1; });
  const toggleMax = (doc, wid) => { const h = findWin(doc, wid); return !h ? doc : h.win.max ? minimize(doc, wid) : maximize(doc, wid); };
  const setState = (doc, wid, state) => (okState(state) ? editWin(doc, wid, w => { if (JSON.stringify(w.state) === JSON.stringify(state)) return false; w.state = clone(state); }) : doc);
  // a new kind starts over: fresh state, and own follows the new kind
  const setKind = (doc, wid, kind, open) => (KINDS.includes(kind) && OPEN.test(open || '') ? editWin(doc, wid, w => { w.kind = kind; w.open = open; w.state = {}; w.own = ownOf(kind); }) : doc);
  const setOwn = (doc, wid, own) => (OWNS.includes(own) ? editWin(doc, wid, w => { if (w.own === own) return false; w.own = own; }) : doc);

  // the tile a resize drag asks for: `edge` is the one grabbed (n s e w ne nw se sw), `cell` the cell under the pointer. The edges not
  // grabbed stay put; a grabbed edge goes to the pointer, never past the opposite edge. Cells other windows hold are not taken: of
  // the reachable tiles (each grabbed edge between where it was and where it was pulled) the free one nearest the pull wins, the larger
  // on a tie — so a window stops against its neighbour instead of jumping over it. → a tile, or null when the edge is unknown.
  function resizeTarget(sheet, wid, edge, cell) {
    const w = sheet.wins.find(x => x.id === wid);
    if (!w || !EDGES.includes(edge) || !cell) return null;
    const { cols, rows } = dims(sheet);
    const pc = Math.max(0, Math.min(cols - 1, cell.c | 0)), pr = Math.max(0, Math.min(rows - 1, cell.r | 0));
    let L = w.c, R = w.c + w.w - 1, T = w.r, B = w.r + w.h - 1;
    const want = { L, R, T, B };
    if (edge.includes('e')) want.R = Math.max(pc, L);
    if (edge.includes('w')) want.L = Math.min(pc, R);
    if (edge.includes('s')) want.B = Math.max(pr, T);
    if (edge.includes('n')) want.T = Math.min(pr, B);
    const span = (a, b) => { const out = []; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.push(i); return out; };
    let best = null;
    for (const l of span(L, want.L)) for (const r of span(R, want.R)) for (const t of span(T, want.T)) for (const b of span(B, want.B)) {
      if (r < l || b < t) continue;
      const tile = { c: l, r: t, w: r - l + 1, h: b - t + 1 };
      if (!fits(sheet, tile, wid)) continue;
      const miss = Math.abs(l - want.L) + Math.abs(r - want.R) + Math.abs(t - want.T) + Math.abs(b - want.B), area = tile.w * tile.h;
      if (!best || miss < best.miss || (miss === best.miss && area > best.area)) best = { tile, miss, area };
    }
    return best ? best.tile : tileOf(w);
  }
  function resize(doc, wid, edge, cell) {
    const hit = findWin(doc, wid);
    if (!hit || hit.win.max) return doc;
    const t = resizeTarget(hit.sheet, wid, edge, cell);
    if (!t || sameTile(t, hit.win)) return doc;
    return editWin(doc, wid, w => { Object.assign(w, t); });
  }
  // a move drag: the tile's top-left goes to `cell` (clamped so the tile stays on the grid). Free → it moves. Covered by exactly one
  // window of the same size that fits where this one was → the two swap. Anything else → null (the move is refused).
  function moveTarget(sheet, wid, cell) {
    const w = sheet.wins.find(x => x.id === wid);
    if (!w || !cell) return null;
    const { cols, rows } = dims(sheet);
    const t = { c: Math.max(0, Math.min(cols - w.w, cell.c | 0)), r: Math.max(0, Math.min(rows - w.h, cell.r | 0)), w: w.w, h: w.h };
    if (sameTile(t, w)) return { tile: t, swap: '' };
    if (fits(sheet, t, wid)) return { tile: t, swap: '' };
    const hit = sheet.wins.filter(x => x.id !== wid && overlap(x, t));
    // the other window is exactly where this one goes and just as big, so it can take this one's tile: tiles never overlap, so that
    // tile is free once both are lifted
    if (hit.length === 1 && sameTile(hit[0], t)) return { tile: t, swap: hit[0].id, back: tileOf(w) };
    return null;
  }
  function move(doc, wid, cell) {
    const hit = findWin(doc, wid);
    if (!hit || hit.win.max) return doc;
    const m = moveTarget(hit.sheet, wid, cell);
    if (!m || (sameTile(m.tile, hit.win) && !m.swap)) return doc;
    return edit(doc, hit.sheet.id, s => {
      const w = s.wins.find(x => x.id === wid);
      if (m.swap) Object.assign(s.wins.find(x => x.id === m.swap), m.back);
      Object.assign(w, m.tile);
    });
  }
  // a window from one sheet to another: it keeps its tile when that is free there, else it takes the first free cell (one cell big)
  function moveToSheet(doc, wid, sid) {
    const hit = findWin(doc, wid), to = sheetOf(doc, sid);
    if (!hit || !to || hit.sheet.id === sid) return doc;
    let tile = tileOf(hit.win);
    if (!fits(to, tile)) { const at = freeCell(to); if (!at) return doc; tile = { c: at.c, r: at.r, w: 1, h: 1 }; }
    const d = clone(doc), from = sheetOf(d, hit.sheet.id), dest = sheetOf(d, sid);
    const w = from.wins.find(x => x.id === wid);
    from.wins = from.wins.filter(x => x.id !== wid);
    if (from.focus === wid) from.focus = from.wins.length ? from.wins[from.wins.length - 1].id : '';
    if (w.max) for (const x of dest.wins) x.max = false;
    dest.wins.push({ ...w, ...tile });
    dest.focus = wid;
    return validate(d).ok ? d : doc;
  }

  // what is drawn: each window's tile on screen (the full grid when max) and whether another max window hides it
  function view(sheet) {
    const top = sheet.wins.find(w => w.max);
    return sheet.wins.map(w => ({ id: w.id, rect: w.max ? fullOf(sheet) : tileOf(w), max: w.max, covered: !!top && top.id !== w.id }));
  }

  // ------------------------------------------------------------ board labels: ops and the merge
  // patch the window's deco: a key set to null (or '' for a text) goes back to automatic; an empty deco is removed
  function setDeco(doc, wid, patch) {
    if (!plain(patch)) return doc;
    return editWin(doc, wid, w => {
      const d = plain(w.deco) ? clone(w.deco) : {};
      for (const k of Object.keys(patch)) {
        const v = patch[k];
        if (k === 'show' && plain(v)) {
          const sh = plain(d.show) ? d.show : {};
          for (const i of Object.keys(v)) { if (v[i] === null) delete sh[i]; else sh[i] = v[i]; }
          if (Object.keys(sh).length) d.show = sh; else delete d.show;
        } else if (v === null || v === '') delete d[k];
        else d[k] = typeof v === 'string' ? v.trim() : v;
      }
      if (Object.keys(d).length) w.deco = d; else if (has(w, 'deco')) delete w.deco; else return false;
    });
  }
  // the sheet's board: { show } on, null off; a missing show key keeps the old switch (all on for a new board)
  function setBoard(doc, sid, board) {
    return edit(doc, sid, s => {
      if (board === null) { if (!has(s, 'board')) return false; delete s.board; return; }
      if (!plain(board)) return false;
      const old = plain(s.board) ? s.board : { show: { origin: true, color: true, title: true, note: true } };
      const nb = { ...clone(old), ...(has(board, 'kind') ? { kind: board.kind } : {}), show: { ...old.show, ...(plain(board.show) ? board.show : {}) } };
      s.board = nb;
    });
  }
  const boardOf = (doc, kind) => doc.sheets.find(s => s.board && s.board.kind === kind) || null;
  // what a window's labels say: sheet.board + win.deco + `auto` (what the pane reports: { origin?, account?, title?, url? })
  //   → { on, show:{ origin, color, title, note }, origin, originText, color, title, note }   (on = false: no board on this sheet)
  function label(sheet, win, auto) {
    const b = sheet && plain(sheet.board) ? sheet.board : null;
    const d = win && plain(win.deco) ? win.deco : {};
    const a = plain(auto) ? auto : {};
    const origin = d.origin || (ORIGINS.includes(a.origin) ? a.origin : '');
    const account = d.account || (a.account === 'A' || a.account === 'B' ? a.account : '');
    const machine = d.machine || '';
    const originText = !origin ? '' : origin === 'machine' ? 'Gép' + (machine ? ': ' + machine : '') : ORIGIN_HU[origin] + (origin === 'local' && account ? ' · ' + account : '');
    const color = d.color || ORIGIN_COLOR[origin] || 'grey';
    const title = d.title || (typeof a.title === 'string' ? a.title.slice(0, DECO_TEXT.title) : '');
    const note = d.note || '';
    const show = {};
    for (const i of INFOS) show[i] = !!b && (plain(d.show) && typeof d.show[i] === 'boolean' ? d.show[i] : !!b.show[i]);
    if (!originText) show.origin = false;
    if (!title) show.title = false;
    if (!note) show.note = false;
    return { on: !!b, show, origin, originText, color, title, note };
  }

  // ------------------------------------------------------------ presets
  // a preset's windows as they are, with fresh pane ids; `resolve(open)` → { kind, open, state } | null (a cat: item the page could not
  // turn into a window is left out). The page resolves cat: items first (it asks main), so this stays pure. A window's own comes from
  // the preset when it names one, else from its kind.
  // a preset as validPreset wants it: the keys it knows (a shipped preset also carries en and level for the menus)
  const corePreset = p => { if (!plain(p)) return p; const o = {}; for (const k of ['id', 'name', 'wins', 'focus', 'face', 'cols', 'rows']) if (has(p, k)) o[k] = p[k]; return o; };
  function fromPreset(doc, preset0, resolve, taken) {
    const preset = corePreset(preset0);
    if (validPreset(preset)) return null;
    const out = [], used = new Set(taken || []);
    for (const pw of preset.wins) {
      const r = resolve ? resolve(pw) : (/^pane:/.test(pw.open) ? { kind: pw.open.slice(5), open: pw.open, state: pw.state } : null);
      if (!r || !KINDS.includes(r.kind)) continue;
      const id = newPaneId({ sheets: [{ wins: out }].concat(doc.sheets) }, r.kind, used);
      used.add(id);
      out.push({ id, kind: r.kind, open: r.open || pw.open, state: clone(r.state || pw.state || {}), c: pw.c, r: pw.r, w: pw.w, h: pw.h, max: false, own: pw.own || ownOf(r.kind) });
    }
    return out;
  }
  // the sheet options a preset carries, for addSheet: { face, cols, rows } (a 1.x preset → a 4 × 4 'free' sheet)
  const presetSheet = p => ({ face: plain(p) && FACES.includes(p.face) ? p.face : 'free', cols: dims(p).cols, rows: dims(p).rows });
  // a new sheet from a preset in one step (fromPreset + addSheet with the preset's grid and face, focus as the preset names it);
  // o = { name?, session?, taken? }. → the new doc, or the same doc when the preset is bad or the sheet cannot be added
  function addFromPreset(doc, preset0, resolve, o) {
    const opt = plain(o) ? o : {};
    const preset = corePreset(preset0);
    const ws = fromPreset(doc, preset, resolve, opt.taken);
    if (!ws) return doc;
    const so = presetSheet(preset);
    if (so.face === 'session' && opt.session) so.session = opt.session;
    const d = addSheet(doc, opt.name || preset.name, ws, so);
    if (d === doc) return doc;
    const f = presetFocus(preset, ws);
    return f ? focusWin(d, f) : d;
  }
  // the sheet as a preset of the user's own (Mentés sablonként); same id → replaced. A Lapok 2 sheet keeps its grid and face when they
  // are not the 1.x defaults, and a window its own when it is not what its kind gives.
  function savePreset(doc, sid, id, name) {
    const s = sheetOf(doc, sid);
    if (!s || !PRESET_ID.test(id || '') || !okName(name)) return doc;
    const p = { id, name: name.trim(), wins: s.wins.map(w => Object.assign({ open: w.open, state: clone(w.state), c: w.c, r: w.r, w: w.w, h: w.h }, w.own && w.own !== ownOf(w.kind) ? { own: w.own } : {})) };
    const fi = s.wins.findIndex(w => w.id === s.focus);
    if (fi >= 0) p.focus = fi;                                           // the focused window comes back focused
    if (s.face && s.face !== 'free') p.face = s.face;
    const g = dims(s);
    if (g.cols !== N || g.rows !== N) { p.cols = g.cols; p.rows = g.rows; }
    const d = clone(doc);
    const i = d.mine.findIndex(x => x.id === id);
    if (i >= 0) d.mine[i] = p; else { if (d.mine.length >= MAX_PRESETS) return doc; d.mine.push(p); }
    return validate(d).ok ? d : doc;
  }
  // the window of a sheet made by fromPreset that the preset focuses ('' = none): found by its tile, since unresolved items are skipped
  function presetFocus(preset, wins) {
    const pw = preset && Number.isInteger(preset.focus) ? preset.wins[preset.focus] : null;
    const w = pw && wins.find(x => x.c === pw.c && x.r === pw.r);
    return w ? w.id : '';
  }
  const removePreset = (doc, id) => (doc.mine.some(p => p.id === id) ? { ...clone(doc), mine: doc.mine.filter(p => p.id !== id).map(clone) } : doc);

  // ------------------------------------------------------------ the shipped presets (config/presets-2.json, `vrg-sheet-presets` v1)
  const SHIPPED_FORMAT = 'vrg-sheet-presets', SHIPPED_VERSION = 1, LEVELS = ['user', 'dev', 'all'];
  // the file's JSON → { ok:true, presets:[{ id, name, en, level, face, cols, rows, focus?, wins }], bad:[{ id, err }] } | { ok:false, err }.
  // A preset is in the core shape addFromPreset takes (name = the Hungarian title) plus en and level; a bad one is listed, not thrown.
  // A file of another format or a newer version is refused whole.
  function readShipped(j) {
    if (!plain(j)) return { ok: false, err: 'not-an-object' };
    if (j.format !== SHIPPED_FORMAT) return { ok: false, err: 'format' };
    if (j.version !== SHIPPED_VERSION) return { ok: false, err: 'version' };
    if (!Array.isArray(j.presets)) return { ok: false, err: 'presets' };
    const presets = [], bad = [], ids = new Set();
    for (const p of j.presets) {
      const id = plain(p) && typeof p.id === 'string' ? p.id : '?';
      if (!plain(p)) { bad.push({ id, err: 'preset' }); continue; }
      const core = { id: p.id, name: p.hu, wins: p.wins };
      for (const k of ['focus', 'face', 'cols', 'rows']) if (has(p, k)) core[k] = p[k];
      const e = validPreset(core) || (!FACES.includes(p.face) ? 'preset-face' : '') || (!LEVELS.includes(p.level) ? 'level' : '') ||
        (has(p, 'en') && !okName(p.en) ? 'en' : '') || (ids.has(p.id) ? 'preset-id' : '');
      if (e) { bad.push({ id, err: e }); continue; }
      ids.add(p.id);
      presets.push(Object.assign(clone(core), { cols: dims(core).cols, rows: dims(core).rows, en: p.en || '', level: p.level }));
    }
    return { ok: true, presets, bad };
  }
  // the shipped presets one face offers, at a level (user < dev < all; a preset shows from its own level up)
  const shippedFor = (presets, face, level) => (presets || []).filter(p => p.face === face && LEVELS.indexOf(p.level) <= LEVELS.indexOf(level || 'user'));

  return {
    N, VERSION, MIN_DIM, MAX_DIM, KINDS, FACES, OWNS, EDGES, MAX_SHEETS, MAX_PRESETS, FULL,
    validate, validPreset, corePreset, migrate, empty, sheetOf, findWin, wins, occupancy, freeCell, fits, overlap, okTile, newPaneId,
    dims, fullOf, ownOf, sessionSheet, presetSheet, closePlan,
    addSheet: up(addSheet), removeSheet: up(removeSheet), renameSheet: up(renameSheet), activate: up(activate), moveSheet: up(moveSheet), setBar: up(setBar),
    setFace: up(setFace), bindSession: up(bindSession), setGrid: up(setGrid),
    openWin: up(openWin), closeWin: up(closeWin), focusWin: up(focusWin), maximize: up(maximize), restore: up(restore), minimize: up(minimize),
    toggleMax: up(toggleMax), setState: up(setState), setKind: up(setKind), setOwn: up(setOwn),
    resizeTarget, resize: up(resize), moveTarget, move: up(move), moveToSheet: up(moveToSheet), view,
    fromPreset, presetFocus, addFromPreset: up(addFromPreset), savePreset: up(savePreset), removePreset: up(removePreset),
    SHIPPED_FORMAT, SHIPPED_VERSION, readShipped, shippedFor,
    INFOS, ORIGINS, COLORS, ORIGIN_COLOR, validDeco, validBoard, setDeco: up(setDeco), setBoard: up(setBoard), boardOf, label,
  };
});
