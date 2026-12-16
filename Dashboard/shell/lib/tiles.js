// tiles.js — the tile catalogue of the Asztal 2.0 (A2-2, ARCHITECTURE-2 §4): config/tiles.json, `{ "format": "vrg-tile", "version": 1,
// "tiles": [...] }`. Pure functions, shared by main and check-catalog (CommonJS) and the frame page (classic script, window.VRGTilesLib).
// A tile type is declared once; the faces offer the tiles of their scope, Lapok 2 (sheets.js) places them as windows.
//   tile = { id, hu, en?, scope, group, open, state?, feed?, size:{ w, h }, level, when?, own?, from? }
//     id     [a-z0-9-]{1,32}, unique                       hu / en  the titles (Hungarian first, as everywhere)
//     scope  'session' | 'overview' | 'both' (= session + overview) | 'tablet', or a list of faces ['session','overview','tablet']
//     group  [a-z-]{1,20}: where the tile sits in a face's tile menu
//     open   'pane:<kind>' | 'cat:<catalogue id>' — what Lapok already accepts; a cat: item must open as a window
//     state  the window state it opens with (default {}); feed = the session-model channels it reads (§5), e.g. 'session.files'
//     size   its preferred tile in cells (1..12 each)      level  user | dev | all (it shows from its own level up)
//     when   a context key that must hold for it to be offered (e.g. 'session.cwd'); own = 'run' | 'view' (left out: from the pane kind)
//     from   where it comes from in the code (free text, for people)
// readTiles(json, { kinds, catalog }) → { ok:true, tiles:[clean tile + faces], bad:[{ id, err }] } | { ok:false, err } — another format or
// version is refused whole; a bad tile is listed, the rest are read. The catalogue gains no field: a tile that is a catalogue item names it
// by cat:.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VRGTilesLib = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const FORMAT = 'vrg-tile', VERSION = 1;
  const FACES = ['session', 'overview', 'tablet'];
  const SCOPES = ['session', 'overview', 'both', 'tablet'];
  const LEVELS = ['user', 'dev', 'all'];
  const OWNS = ['run', 'view'];
  const KEYS = ['id', 'hu', 'en', 'scope', 'group', 'open', 'state', 'feed', 'size', 'level', 'when', 'own', 'from'];
  const REQUIRED = ['id', 'hu', 'scope', 'group', 'open', 'size', 'level'];
  const ID = /^[a-z0-9-]{1,32}$/, GROUP = /^[a-z-]{1,20}$/, CHANNEL = /^[a-z]{1,20}(\.[a-z]{1,20}){0,3}$/;
  const OPEN = /^(pane:[a-z]{1,10}|cat:[a-z0-9:_./-]{1,80})$/;          // = sheets.js OPEN
  const MAX_TILES = 200, MAX_FEEDS = 8, MAX_STATE = 8192, MAX_DIM = 12, MAX_TITLE = 60, MAX_FROM = 200;
  // the session-model channels known so far (ARCHITECTURE-2 §5; the session model may add more: an unknown channel is a warning, not an error)
  const CHANNELS = ['session.who', 'session.where', 'session.cwd', 'session.state', 'session.activity', 'session.usage', 'session.files',
    'session.lines', 'sessions.list', 'git.status', 'fs.roots', 'servers.list', 'feeds.items', 'board.lanes'];
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const clone = v => JSON.parse(JSON.stringify(v));
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  const okTitle = s => typeof s === 'string' && s.trim().length > 0 && s.length <= MAX_TITLE && !/[\u0000-\u001f]/.test(s);
  const okState = s => { if (!plain(s)) return false; try { return JSON.stringify(s).length <= MAX_STATE; } catch (e) { return false; } };
  // the faces a scope stands for
  function facesOf(scope) {
    if (scope === 'both') return ['session', 'overview'];
    if (typeof scope === 'string') return SCOPES.includes(scope) ? [scope] : null;
    if (!Array.isArray(scope) || !scope.length || new Set(scope).size !== scope.length || !scope.every(f => FACES.includes(f))) return null;
    return FACES.filter(f => scope.includes(f));
  }

  // one tile → '' (fine) | an error word. o = { kinds?:[pane kinds], catalog?: Map id → { win } | (id) → item | null }
  function validTile(t, o) {
    const opt = o || {};
    if (!plain(t)) return 'tile';
    if (!REQUIRED.every(k => has(t, k)) || !Object.keys(t).every(k => KEYS.includes(k))) return 'keys';
    if (typeof t.id !== 'string' || !ID.test(t.id)) return 'id';
    if (!okTitle(t.hu) || (has(t, 'en') && !okTitle(t.en))) return 'title';
    if (!facesOf(t.scope)) return 'scope';
    if (typeof t.group !== 'string' || !GROUP.test(t.group)) return 'group';
    if (typeof t.open !== 'string' || !OPEN.test(t.open)) return 'open';
    if (t.open.startsWith('pane:') && Array.isArray(opt.kinds) && !opt.kinds.includes(t.open.slice(5))) return 'kind';
    if (t.open.startsWith('cat:') && opt.catalog) {
      const id = t.open.slice(4);
      const it = typeof opt.catalog === 'function' ? opt.catalog(id) : opt.catalog.get(id);
      if (!it) return 'cat-missing';
      if (it.win !== true) return 'cat-not-window';
    }
    if (has(t, 'state') && !okState(t.state)) return 'state';
    if (has(t, 'feed') && !(Array.isArray(t.feed) && t.feed.length <= MAX_FEEDS && t.feed.every(c => typeof c === 'string' && CHANNEL.test(c)) && new Set(t.feed).size === t.feed.length)) return 'feed';
    if (!plain(t.size) || Object.keys(t.size).length !== 2 || !int(t.size.w, 1, MAX_DIM) || !int(t.size.h, 1, MAX_DIM)) return 'size';
    if (!LEVELS.includes(t.level)) return 'level';
    if (has(t, 'when') && !(typeof t.when === 'string' && CHANNEL.test(t.when))) return 'when';
    if (has(t, 'own') && !OWNS.includes(t.own)) return 'own';
    if (has(t, 'from') && !(typeof t.from === 'string' && t.from.length <= MAX_FROM && !/[\u0000-\u001f]/.test(t.from))) return 'from';
    return '';
  }

  // the whole file → { ok, tiles, bad, warn } | { ok:false, err }. tiles carry `faces` (the scope as a list), state {} and feed [] filled in.
  function readTiles(j, o) {
    if (!plain(j)) return { ok: false, err: 'not-an-object' };
    if (j.format !== FORMAT) return { ok: false, err: 'format' };
    if (j.version !== VERSION) return { ok: false, err: 'version' };
    if (!Array.isArray(j.tiles) || j.tiles.length > MAX_TILES) return { ok: false, err: 'tiles' };
    const tiles = [], bad = [], warn = [], ids = new Set();
    for (const t of j.tiles) {
      const id = plain(t) && typeof t.id === 'string' ? t.id : '?';
      const e = validTile(t, o) || (ids.has(t.id) ? 'duplicate-id' : '');
      if (e) { bad.push({ id, err: e }); continue; }
      ids.add(t.id);
      const c = clone(t);
      c.faces = facesOf(t.scope);
      if (!has(c, 'state')) c.state = {};
      if (!has(c, 'feed')) c.feed = [];
      for (const ch of c.feed) if (!CHANNELS.includes(ch)) warn.push({ id: t.id, msg: 'unknown channel ' + ch });
      tiles.push(c);
    }
    return { ok: true, tiles, bad, warn };
  }

  // the tiles a face offers at a level (user < dev < all), in file order; `ctx` = the context keys that hold (a tile with `when` needs its key)
  function tilesFor(tiles, face, level, ctx) {
    const lv = LEVELS.indexOf(level || 'user');
    const keys = ctx instanceof Set ? ctx : new Set(Array.isArray(ctx) ? ctx : []);
    return (tiles || []).filter(t => t.faces.includes(face) && LEVELS.indexOf(t.level) <= lv && (!t.when || !ctx || keys.has(t.when)));
  }
  const byId = (tiles, id) => (tiles || []).find(t => t.id === id) || null;
  // the tile a window is (for its title and feeds): the first tile with the same open whose state, if it declares one, the window's state
  // contains (so pane:empty + { tile: 'env' } is the Environment tile, pane:empty + {} the blank one). `face` (the sheet's) prefers the
  // tiles that face offers: pane:git is Changes on a session sheet and Repositories on the overview.
  function tileOfWin(tiles, win, face) {
    if (!win || typeof win.open !== 'string') return null;
    const st = plain(win.state) ? win.state : {};
    const fit = t => t.open === win.open && Object.keys(t.state).every(k => JSON.stringify(st[k]) === JSON.stringify(t.state[k]));
    let cands = (tiles || []).filter(fit);
    if (face && cands.some(t => t.faces.includes(face))) cands = cands.filter(t => t.faces.includes(face));
    return cands.sort((a, b) => Object.keys(b.state).length - Object.keys(a.state).length)[0] || null;
  }
  // a tile as a Lapok 2 preset window at (c, r), at its preferred size or `size`: { open, state, c, r, w, h, own? }
  function presetWin(tile, c, r, size) {
    const s = plain(size) ? size : tile.size;
    const w = { open: tile.open, state: clone(tile.state || {}), c, r, w: s.w, h: s.h };
    if (tile.own) w.own = tile.own;
    return w;
  }

  return { FORMAT, VERSION, FACES, SCOPES, LEVELS, CHANNELS, facesOf, validTile, readTiles, tilesFor, byId, tileOfWin, presetWin };
});
