/* VRG UI Kit — components/hexnav.js — hex navigation cells in a honeycomb (Technician Pack home, UI-BRIEF §4).
     var nav = VK.hexnav.mount(el, {
       label: 'Modulok',
       cells: [{id:'station', label:'Állomás', sub:'vezérlés', key:1, icon:'station', state:'selected'},
               {id:'monitor', label:'Monitor', sub:'3 feladat', key:3, icon:'monitor', state:'running', progress:.62},
               {id:'snippets', label:'Parancstár', sub:'L4 · GPO', key:6, state:'blocked', why:'ExecutionPolicy csoportházirendből.'},
               {id:'settings', label:'Beállítás', key:8, icon:'settings', small:true}, …],
       layout: 'auto',          // 'auto' (honeycomb; < 720 px viewport → two-column hex column) | 'comb' | 'column'
       globalKeys: false,       // true: digits 1–9 work anywhere on the page (not inside text fields)
       static: false,           // true: a still preview (role=img, no tab stops, no keys), e.g. in Settings
       onOpen: function (cell, i) {} })
     nav.update(cells) → true when it redrew every cell (set or layout changed), false when it patched cells in place ·
     nav.setState(id, state, patch) · nav.select(id) · nav.focus(id, {silent}) · nav.open(id) · nav.cells() ·
     nav.layout() → 'comb'|'column' · nav.destroy()
   Layout: cell 0 in the centre, cells 1–6 on the ring (up, up-right, down-right, down, down-left, up-left), later cells
   (small:true) outside the ring. The two-column column (< 720 px) reads by key: 1,2 / 3,4 / 5,6 / 7,8, and the DOM
   order is the visual order. Keys: digits = the cell with that key, arrows = the geometric neighbour, Enter/Space =
   open, Home = first, Esc = back to the centre. One tab stop (roving tabindex). Opening also fires 'vk:hexnav-open'
   (bubbles, detail {id, cell}) on el. VK.hexnav.badge(state, size) → a small flat-top hex status badge (SVG).
   States: idle · selected · running · warn · blocked · unavail · planned (badges also: ok · fail · here · untried).
   Depends on: nothing (base.css for the type). */
(function (root) {
  'use strict';
  var VK = root.VK = root.VK || {};
  if (VK.hexnav) return;

  var NS = 'http://www.w3.org/2000/svg';
  var STATES = ['idle', 'selected', 'running', 'warn', 'blocked', 'unavail', 'planned'];
  var STATE_HU = { idle: 'tétlen', selected: 'kijelölt', running: 'fut', warn: 'figyelmeztetés', blocked: 'blokkolt',
    unavail: 'nem elérhető', planned: 'tervezett', ok: 'rendben', fail: 'hiba', here: 'itt tartunk', untried: 'nem próbált' };
  /* line icons centred on 0,0 (about 28 units across), stroked with currentColor-like tokens by the CSS */
  var ICONS = {
    station: 'M-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M-14 0h5M9 0h5M0 -14v5M0 9v5',
    command: 'M-11 -6l6 6l-6 6M-1 8h12',
    monitor: 'M-13 2h6l3 -8l5 14l3 -6h9',
    deploy: 'M0 -12v14M-6 -4l6 6l6 -6M-12 6v6h24v-6',
    files: 'M-13 -10h10v20h-10zM3 -10h10v20h-10zM-1 0h2',
    snippets: 'M-12 -9h7v7h-7zM-3 -9h7v7h-7zM6 -9h7v7h-7zM-12 2h7v7h-7zM-3 2h7v7h-7zM6 2h7v7h-7z',
    watcher: 'M-13 0q13 -12 26 0q-13 12 -26 0zM-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    settings: 'M-11 -7h22M-11 0h22M-11 7h22M-4 -10v6M5 -3v6M-6 4v6'
  };
  var RING = [-90, -30, 30, 90, 150, 210];          // flat-top neighbours: edge midpoints
  var SAT = [0, 180, 60, 240, 300, 120];             // satellites (small cells) outside the ring

  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  /** flat-top hexagon points around cx,cy with circumradius r */
  function points(cx, cy, r) {
    var p = [];
    for (var i = 0; i < 6; i++) { var t = 60 * i * Math.PI / 180; p.push((cx + r * Math.cos(t)).toFixed(2) + ',' + (cy + r * Math.sin(t)).toFixed(2)); }
    return p.join(' ');
  }

  /** a small flat-top hex badge for a state; size in px (default 16) */
  function badge(state, size) {
    var s = svg('svg', { 'class': 'vk-hexbadge', viewBox: '-11 -11 22 22', 'aria-hidden': 'true', focusable: 'false', 'data-state': state || 'idle' });
    if (size) s.style.setProperty('--vk-hexbadge-size', size + 'px');
    svg('polygon', { 'class': 'vk-hexbadge__hex', points: points(0, 0, 9.5) }, s);
    if (state === 'ok') svg('path', { 'class': 'vk-hexbadge__mark', d: 'M-4 0l3 3l5 -6' }, s);
    else if (state === 'fail') svg('path', { 'class': 'vk-hexbadge__mark', d: 'M-3.5 -3.5l7 7M3.5 -3.5l-7 7' }, s);
    else if (state === 'here' || state === 'running') svg('circle', { 'class': 'vk-hexbadge__mark vk-hexbadge__mark--solid', cx: 0, cy: 0, r: 2.6 }, s);
    else if (state === 'warn') svg('path', { 'class': 'vk-hexbadge__mark', d: 'M0 -4v4.5M0 3.4v.1' }, s);
    else if (state === 'blocked') svg('path', { 'class': 'vk-hexbadge__mark', d: 'M-3.5 -1h7v5h-7zM-2 -1v-2a2 2 0 0 1 4 0v2' }, s);
    return s;
  }

  function narrowNow() { try { return !!(root.matchMedia && root.matchMedia('(max-width: 719.98px)').matches); } catch (e) { return false; } }

  /** positions [{x, y, r}] for the honeycomb or the two-column column */
  function layoutComb(cells) {
    var R = 62, gap = 7, d = Math.sqrt(3) * R + gap, pos = [], sat = 0;
    cells.forEach(function (c, i) {
      if (i === 0 && !c.small) { pos.push({ x: 0, y: 0, r: R }); return; }
      if (i >= 1 && i <= 6 && !c.small) { var t = RING[i - 1] * Math.PI / 180; pos.push({ x: d * Math.cos(t), y: d * Math.sin(t), r: R }); return; }
      var a = SAT[sat % SAT.length] * Math.PI / 180, k = 1.78 + 0.9 * Math.floor(sat / SAT.length); sat++;
      pos.push({ x: k * d * Math.cos(a), y: k * d * Math.sin(a), r: c.small ? 40 : R });
    });
    return pos;
  }
  /** the reading order of the two-column column: by key (1, 2, 3 …), cells without a key last, ties in ring order */
  function columnOrder(cells) {
    var idx = cells.map(function (c, i) { return i; });
    function kk(c) { var n = Number(c.key); return c.key !== undefined && c.key !== null && c.key !== '' && isFinite(n) ? n : 1e9; }
    idx.sort(function (a, b) { return (kk(cells[a]) - kk(cells[b])) || (a - b); });
    return idx;
  }
  function layoutColumn(cells, order) {
    var R = 52, gap = 6, h = Math.sqrt(3) * R + gap, dx = 1.5 * R + gap * 0.87, pos = [];
    order.forEach(function (ci, rank) {
      var col = rank % 2, row = Math.floor(rank / 2);
      pos[ci] = { x: col * dx, y: row * h + col * h / 2, r: cells[ci].small ? R * 0.78 : R };
    });
    return pos;
  }

  function mount(el, opts) {
    opts = opts || {};
    var cells = (opts.cells || []).map(function (c) { return Object.assign({}, c); });
    var focusIdx = 0, pos = [], order = [], mode = null, destroyed = false;
    el.classList.add('vk-hexnav');
    var still = !!opts.static;   // a preview (Settings): one picture, no tab stops, no keys
    var box = svg('svg', { 'class': 'vk-hexnav__svg', role: still ? 'img' : 'group', 'aria-label': opts.label || 'Modulok' });
    el.appendChild(box);

    function want() { return opts.layout === 'comb' || opts.layout === 'column' ? opts.layout : (narrowNow() ? 'column' : 'comb'); }
    function name(c) {
      var s = c.label + (c.key ? ' (' + c.key + ')' : '') + ' — ' + (STATE_HU[c.state] || c.state);
      if (c.sub) s += ', ' + c.sub;
      if (c.state === 'running' && typeof c.progress === 'number') s += ', ' + Math.round(c.progress * 100) + '%';
      if (c.why) s += '. ' + c.why;
      return s;
    }
    function glyph(g, c, p) {
      var gx = p.x + p.r * 0.42, gy = p.y - p.r * 0.62;
      if (c.state === 'warn') svg('path', { 'class': 'vk-hexnav__glyph vk-hexnav__glyph--solid', d: 'M' + (gx + 6) + ' ' + gy + 'l6 10h-12z' }, g);
      if (c.state === 'blocked') {
        svg('rect', { 'class': 'vk-hexnav__glyph', x: gx, y: gy + 3, width: 9, height: 7 }, g);
        svg('path', { 'class': 'vk-hexnav__glyph', d: 'M' + (gx + 2) + ' ' + (gy + 3) + 'v-3a2.5 2.5 0 0 1 5 0v3' }, g);
      }
    }
    function cellAttrs(g, c, i, st) {
      var a = { 'data-state': st, 'data-id': c.id, 'data-i': String(i), 'data-size': c.small ? 'small' : null,
        role: still ? null : 'button', 'aria-label': still ? null : name(c),
        'aria-disabled': st === 'unavail' || st === 'planned' ? 'true' : null };
      for (var k in a) { if (a[k] === null) g.removeAttribute(k); else g.setAttribute(k, a[k]); }
    }
    function progDash(c) { return (typeof c.progress === 'number' ? Math.round(Math.max(0, Math.min(1, c.progress)) * 100) : 0) + ' 100'; }
    /** the cell's children (the <g> itself is kept, so focus and a pending click survive a state change) */
    function drawCell(g, c, i) {
      var p = pos[i], sm = !!c.small, st = STATES.indexOf(c.state) >= 0 ? c.state : 'idle';
      c.state = st;
      while (g.firstChild) g.removeChild(g.firstChild);
      cellAttrs(g, c, i, st);
      svg('title', {}, g).textContent = c.label + (c.why ? ' — ' + c.why : '');
      svg('polygon', { 'class': 'vk-hexnav__ring', points: points(p.x, p.y, p.r + 4) }, g);
      svg('polygon', { 'class': 'vk-hexnav__hex', points: points(p.x, p.y, p.r) }, g);
      if (st === 'running') svg('polygon', { 'class': 'vk-hexnav__prog', points: points(p.x, p.y, p.r - 4), pathLength: '100',
        'stroke-dasharray': progDash(c) }, g);
      var ic = ICONS[c.icon] || (c.path ? c.path : null);
      if (ic) svg('path', { 'class': 'vk-hexnav__icon', d: ic, transform: 'translate(' + p.x + ',' + (p.y - (sm ? 6 : 16)) + ') scale(' + (sm ? 0.75 : 1) + ')' }, g);
      svg('text', { 'class': 'vk-hexnav__label', x: p.x, y: p.y + (sm ? 16 : 14) }, g).textContent = c.label;
      if (c.sub && !sm) svg('text', { 'class': 'vk-hexnav__sub', x: p.x, y: p.y + 30 }, g).textContent = c.sub;
      if (c.key && !sm) svg('text', { 'class': 'vk-hexnav__key', x: p.x, y: p.y + p.r * 0.8, 'aria-hidden': 'true' }, g).textContent = c.key;
      glyph(g, c, p);
    }
    /** a progress / sub-line change with the same state: attributes and text only, no new nodes */
    function patchCell(g, c, i) {
      var pr = g.querySelector('.vk-hexnav__prog'), sb = g.querySelector('.vk-hexnav__sub');
      if (c.state === 'running' && !pr) return false;
      if (!!sb !== !!(c.sub && !c.small)) return false;
      if (pr) pr.setAttribute('stroke-dasharray', progDash(c));
      if (sb) sb.textContent = c.sub;
      cellAttrs(g, c, i, c.state);
      return true;
    }
    function draw() {
      mode = want();
      el.setAttribute('data-layout', mode);
      while (box.firstChild) box.removeChild(box.firstChild);
      order = mode === 'column' ? columnOrder(cells) : cells.map(function (c, i) { return i; });
      pos = mode === 'column' ? layoutColumn(cells, order) : layoutComb(cells);
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      pos.forEach(function (p) { x0 = Math.min(x0, p.x - p.r); x1 = Math.max(x1, p.x + p.r); y0 = Math.min(y0, p.y - p.r); y1 = Math.max(y1, p.y + p.r); });
      var m = 10;
      if (pos.length) box.setAttribute('viewBox', (x0 - m) + ' ' + (y0 - m) + ' ' + (x1 - x0 + 2 * m) + ' ' + (y1 - y0 + 2 * m));
      if (focusIdx >= cells.length) focusIdx = 0;
      order.forEach(function (i) {   // DOM (and tab) order = visual order
        var g = svg('g', { 'class': 'vk-hexnav__cell', tabindex: still ? null : (i === focusIdx ? '0' : '-1') }, box);
        drawCell(g, cells[i], i);
      });
    }
    /** nodes()[i] = the <g> of cells[i], whatever the DOM order */
    function nodes() {
      var out = [];
      Array.prototype.forEach.call(box.querySelectorAll('.vk-hexnav__cell'), function (g) { out[+g.getAttribute('data-i')] = g; });
      return out;
    }
    function idxOfNode(g) { var i = g ? +g.getAttribute('data-i') : -1; return isFinite(i) ? i : -1; }
    var LOOK = ['id', 'label', 'icon', 'path', 'small', 'key'];
    /** new cells: keep every <g> when the set and the layout are the same; returns true when it had to redraw all */
    function update(next) {
      var nc = (next || []).map(function (c) { return Object.assign({}, c); });
      var same = nc.length === cells.length && want() === mode && box.querySelectorAll('.vk-hexnav__cell').length === cells.length;
      for (var i = 0; i < nc.length && same; i++) LOOK.forEach(function (k) { if (nc[i][k] !== cells[i][k]) same = false; });
      if (!same) { cells = nc; draw(); return true; }
      var n = nodes(), old = cells;
      cells = nc;
      cells.forEach(function (c, j) {
        if (STATES.indexOf(c.state) < 0) c.state = 'idle';
        var o = old[j];
        if (JSON.stringify(o) === JSON.stringify(c)) return;
        var light = o.state === c.state && o.why === c.why;
        if (!(light && patchCell(n[j], c, j))) drawCell(n[j], c, j);
      });
      return false;
    }
    function indexOf(id) { for (var i = 0; i < cells.length; i++) if (cells[i].id === id) return i; return typeof id === 'number' ? id : -1; }
    function focusAt(i, silent) {   // silent: a programmatic restore, no onFocus (no status / live-region rewrite)
      if (i < 0 || i >= cells.length) return;
      var n = nodes(); focusIdx = i;
      n.forEach(function (g, j) { g.setAttribute('tabindex', j === i ? '0' : '-1'); });
      if (n[i] && n[i].focus) n[i].focus();
      if (opts.onFocus && !silent) opts.onFocus(cells[i], i);
    }
    function select(id) {
      var i = indexOf(id); if (i < 0) return;
      cells.forEach(function (c) { if (c.state === 'selected') c.state = 'idle'; });
      if (cells[i].state === 'idle') cells[i].state = 'selected';
      focusIdx = i; draw();
    }
    function openAt(i) {
      var c = cells[i]; if (!c) return;
      if (c.state === 'idle' || c.state === 'selected') select(i);
      focusAt(i);
      if (opts.onOpen) opts.onOpen(c, i);
      var ev; try { ev = new CustomEvent('vk:hexnav-open', { bubbles: true, detail: { id: c.id, cell: c } }); }
      catch (e) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent('vk:hexnav-open', true, false, { id: c.id, cell: c }); }
      el.dispatchEvent(ev);
    }
    function neighbour(dir) {
      var p = pos[focusIdx], best = -1, bs = -1e9;
      pos.forEach(function (q, j) {
        if (j === focusIdx) return;
        var dx = q.x - p.x, dy = q.y - p.y, dist = Math.sqrt(dx * dx + dy * dy), dot = (dx * dir[0] + dy * dir[1]) / dist;
        if (dot < 0.3) return;
        var sc = dot * 2 - dist / 200; if (sc > bs) { bs = sc; best = j; }
      });
      return best;
    }
    function byKey(k) { for (var i = 0; i < cells.length; i++) if (String(cells[i].key) === k) return i; return -1; }
    var DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    function onKey(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;   // Shift+Arrow = region hop
      var k = e.key, dir = DIRS[k];
      if (dir) { e.preventDefault(); var b = neighbour(dir); if (b >= 0) focusAt(b); return; }
      if (k === 'Enter' || k === ' ') { e.preventDefault(); openAt(focusIdx); return; }
      if (k === 'Home') { e.preventDefault(); focusAt(0); return; }
      if (k === 'Escape') { focusAt(0); return; }
      if (/^[0-9]$/.test(k)) { var i = byKey(k); if (i >= 0) { e.preventDefault(); focusAt(i); } }
    }
    function onGlobal(e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !/^[0-9]$/.test(e.key)) return;
      var t = e.target;
      if (t && t.closest && (t.closest('input, select, textarea, [contenteditable="true"]') || el.contains(t))) return;
      var i = byKey(e.key); if (i >= 0) { e.preventDefault(); focusAt(i); }
    }
    function onClick(e) {
      var g = e.target.closest ? e.target.closest('.vk-hexnav__cell') : null; if (!g) return;
      openAt(idxOfNode(g));
    }
    function onFocusIn(e) {
      var g = e.target.closest ? e.target.closest('.vk-hexnav__cell') : null; if (!g) return;
      var i = idxOfNode(g); if (i >= 0 && i !== focusIdx) { focusIdx = i; nodes().forEach(function (n, j) { n.setAttribute('tabindex', j === i ? '0' : '-1'); }); }
    }
    if (!still) {
      box.addEventListener('keydown', onKey);
      box.addEventListener('click', onClick);
      box.addEventListener('focusin', onFocusIn);
      if (opts.globalKeys) document.addEventListener('keydown', onGlobal);
    }
    var mq = null, onMq = function () { if (!destroyed && want() !== mode) { var had = el.contains(document.activeElement); draw(); if (had) focusAt(focusIdx, true); } };
    if (!opts.layout || opts.layout === 'auto') {
      try { mq = root.matchMedia ? root.matchMedia('(max-width: 719.98px)') : null; } catch (e) { mq = null; }
      if (mq) { if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }
    }
    cells.forEach(function (c, i) { if (c.state === 'selected') focusIdx = i; });
    draw();

    return {
      el: el,
      update: update,
      setState: function (id, state, patch) {
        var i = indexOf(id); if (i < 0) return;
        var next = cells.map(function (c) { return Object.assign({}, c); });
        if (state) next[i].state = state;
        if (patch) Object.assign(next[i], patch);
        update(next);
      },
      select: select,
      focus: function (id, o) { focusAt(indexOf(id), !!(o && o.silent)); },
      open: function (id) { openAt(indexOf(id)); },
      cells: function () { return cells.map(function (c) { return Object.assign({}, c); }); },
      layout: function () { return mode; },
      destroy: function () {
        destroyed = true;
        box.removeEventListener('keydown', onKey); box.removeEventListener('click', onClick); box.removeEventListener('focusin', onFocusIn);
        if (opts.globalKeys && !still) document.removeEventListener('keydown', onGlobal);
        if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', onMq); else if (mq.removeListener) mq.removeListener(onMq); }
        if (box.parentNode) box.parentNode.removeChild(box);
        el.classList.remove('vk-hexnav'); el.removeAttribute('data-layout');
      }
    };
  }

  /** a legend <ul> of the seven cell states (badge + Hungarian label) */
  function legend(states) {
    var ul = document.createElement('ul'); ul.className = 'vk-hexnav__legend';
    (states || STATES).forEach(function (s) { var li = document.createElement('li'); li.appendChild(badge(s, 16)); li.appendChild(document.createTextNode(STATE_HU[s] || s)); ul.appendChild(li); });
    return ul;
  }

  VK.hexnav = { mount: mount, badge: badge, legend: legend, points: points, icons: ICONS, STATES: STATES, STATE_HU: STATE_HU };
})(typeof window !== 'undefined' ? window : this);
