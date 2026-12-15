// VRG Tablet — the Desktop face: an empty canvas, filled by what the Tablet launches. Windows sit on a grid of 1×1 cells.
const desk = (() => {
  const host = $('desk'), tabs = $('ctabs'), empty = $('desk-empty');
  const GW = 320, GH = 228, GAP = 14, PADX = 24, PADY = 24;
  let canvases = [], active = null, uid = 0, sessionCanvas = null, z = 10;
  const cell = (x, y) => ({ left: PADX + x * (GW + GAP), top: PADY + y * (GH + GAP) });
  const size = (w, hh) => ({ width: w * GW + (w - 1) * GAP, height: hh * GH + (hh - 1) * GAP });

  function newCanvas(name, fromTablet) {
    const c = { id: 'c' + Date.now().toString(36) + (uid++), name: name || 'Vászon ' + (canvases.length + 1), windows: [], fromTablet: !!fromTablet };
    canvases.push(c); show(c.id); if (fromTablet) sessionCanvas = c.id; autosave(); return c;
  }
  function show(id) { active = id; renderTabs(); renderWindows(); }
  const cur = () => canvases.find(c => c.id === active);
  function renderTabs() {
    tabs.innerHTML = '';
    canvases.forEach(c => { const b = h('button', { class: c.id === active ? 'on' : '', title: 'Dupla kattintás: átnevezés' }, c.name + (c.windows.length ? ' · ' + c.windows.length : ''),
      h('span', { class: 'x', title: 'Vászon bezárása', onclick: e => { e.stopPropagation(); closeCanvas(c.id); } }, '×'));
      b.onclick = () => show(c.id); b.ondblclick = () => { const n = prompt('A vászon neve', c.name); if (n) { c.name = n.trim().slice(0, 40) || c.name; renderTabs(); autosave(); } };
      tabs.append(b); });
  }
  function closeCanvas(id) {
    const c = canvases.find(x => x.id === id); if (!c) return;
    for (const w of [...c.windows]) closeWin(c, w, true);
    canvases = canvases.filter(x => x !== c); if (sessionCanvas === id) sessionCanvas = null;
    if (!canvases.length) newCanvas('Vászon 1'); else if (active === id) show(canvases[canvases.length - 1].id); else renderTabs();
    autosave();
  }
  // the first free cell, row by row, as wide as the desk allows
  function freeCell(c, w = 1, hh = 1) {
    const cols = Math.max(1, Math.floor((host.clientWidth - PADX * 2 + GAP) / (GW + GAP)));
    const busy = (x, y) => c.windows.some(o => x < o.x + o.w && x + w > o.x && y < o.y + o.h && y + hh > o.y);
    for (let y = 0; y < 60; y++) for (let x = 0; x + w <= Math.max(cols, w); x++) if (!busy(x, y)) return { x, y };
    return { x: 0, y: 0 };
  }
  function targetCanvas() {
    if (SET.canvasMode === 'active' && cur()) return cur();
    if (SET.canvasMode === 'session' && sessionCanvas && canvases.some(c => c.id === sessionCanvas)) return canvases.find(c => c.id === sessionCanvas);
    const c = cur();
    if (c && !c.windows.length) { c.fromTablet = true; sessionCanvas = c.id; return c; }   // an empty canvas is taken as is
    return newCanvas('Tablet · ' + new Date().toTimeString().slice(0, 5), true);
  }
  function findUnit(id) { for (const c of canvases) { const w = c.windows.find(o => o.unit === id); if (w) return { c, w }; } return null; }
  function open(id) {
    const f = findUnit(id); if (f) { show(f.c.id); focusWin(f.w); return; }
    const c = targetCanvas(), p = freeCell(c);
    const w = { uid: 'w' + (uid++), unit: id, x: p.x, y: p.y, w: 1, h: 1 };
    c.windows.push(w); if (c.id === active) mount(c, w); else show(c.id);
    renderTabs(); autosave();
  }
  function closeWin(c, w, quiet) {
    c.windows = c.windows.filter(o => o !== w); if (w.el) w.el.remove();
    if (!findUnit(w.unit)) setRunning(w.unit, false);
    if (!quiet) { renderTabs(); empty.hidden = !!cur()?.windows.length; autosave(); }
  }
  function focusWin(w) { host.querySelectorAll('.win').forEach(e => e.classList.remove('focus')); if (w.el) { w.el.classList.add('focus'); w.el.style.zIndex = ++z; w.el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
  function place(w) { Object.assign(w.el.style, Object.fromEntries(Object.entries({ ...cell(w.x, w.y), ...size(w.w, w.h) }).map(([k, v]) => [k, v + 'px']))); }

  // ---------------------------------------------------------------- window content by kind
  const FOLDER = '<svg viewBox="0 0 30 30"><path d="M3 8h9l2 3h13v14H3z"/></svg>', FILE = '<svg viewBox="0 0 30 30"><path d="M8 3h10l5 5v19H8z"/><path d="M18 3v5h5"/></svg>';
  function content(u, x) {
    const body = h('div', { class: 'wb' });
    const srv = u.id.startsWith('srv:') && D.servers.find(s => 'srv:' + s.id === u.id);
    const url = srv ? 'http://127.0.0.1:' + srv.port + srv.open : u.href;
    const folderish = (u.kind === 'folder' || (!x.console && u.consoles.length && !url)) && u.kind !== 'provider';
    if (folderish) {
      const grid = h('div', { class: 'folder' });
      if (u.href) grid.append(h('button', { onclick: () => window.open(u.href, '_blank', 'noopener'), html: FILE + '<span>' + esc(u.hu) + '</span>' }));
      u.consoles.forEach(c => grid.append(h('button', { onclick: () => launch(c.id), title: c.label, html: (c.consoles ? FOLDER : FILE) + '<span>' + esc(c.hu) + '</span>' })));
      if (!grid.children.length) { body.append(h('div', { class: 'card' }, h('span', { class: 'fk-cap' }, 'Adattár'), h('div', { class: 'name' }, u.hu),
        h('div', { class: 'note' }, 'Megnyitás: ' + (u.note || 'az Asztalból')), u.brief ? h('div', { class: 'note' }, u.brief) : null)); return body; }
      body.append(grid); return body;
    }
    if (url && !SHELL) { body.append(h('iframe', { src: url, title: u.hu, loading: 'lazy', referrerpolicy: 'no-referrer' })); return body; }
    // a provider (third-party program) or a unit only the shell / START can open: a card that says how
    const isProv = u.kind === 'provider';
    body.append(h('div', { class: 'card' },
      h('span', { class: 'fk-cap' }, isProv ? 'Beszállító · harmadik fél' : (u.label || '')),
      h('div', { class: 'name' }, u.hu),
      h('div', { class: 'note' }, SHELL ? 'Átadva az Asztal héjának.' : (u.note ? 'Indítás: ' + u.note : 'Az Asztalból nyílik.')),
      u.brief ? h('div', { class: 'note' }, u.brief) : null,
      h('div', { class: 'acts' }, url ? h('button', { class: 'fk-btn', onclick: () => window.open(url, '_blank', 'noopener') }, 'Külön ablakban') : null,
        h('button', { class: 'fk-btn', onclick: () => { flip(false); goPage(x.d.page); } }, x.d.code + ' oldal'))));
    return body;
  }
  function mount(c, w) {
    const x = UNITS.get(w.unit); if (!x) return;
    const u = x.u;
    const el = h('div', { class: 'win', 'data-uid': w.uid });
    const head = h('div', { class: 'wh' }, h('i', { class: 'dot run' }), h('span', { class: 't', title: u.hu }, u.hu),
      h('button', { title: 'Méret: 1×1 → 2×1 → 2×2', onclick: () => { const seq = [[1, 1], [2, 1], [2, 2]], i = seq.findIndex(s => s[0] === w.w && s[1] === w.h); [w.w, w.h] = seq[(i + 1) % seq.length]; place(w); autosave(); } }, '⤢'),
      u.href ? h('button', { title: 'Külön ablakban', onclick: () => window.open(u.href, '_blank', 'noopener') }, '↗') : null,
      h('button', { class: 'cl', title: 'Bezárás (leállítja a futást)', onclick: () => closeWin(c, w) }, '×'));
    const rz = h('div', { class: 'rz', title: 'Átméretezés rácsra' });
    el.append(head, content(u, x), rz); w.el = el; host.append(el); place(w); empty.hidden = true;
    el.addEventListener('pointerdown', () => focusWin(w));
    // drag by the title bar, snapping to the grid on release
    head.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; head.setPointerCapture(e.pointerId); el.classList.add('drag');
      const sx = e.clientX, sy = e.clientY, l0 = el.offsetLeft, t0 = el.offsetTop;
      const mv = ev => { el.style.left = l0 + ev.clientX - sx + 'px'; el.style.top = Math.max(0, t0 + ev.clientY - sy) + 'px'; };
      const up = () => { head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); el.classList.remove('drag');
        w.x = Math.max(0, Math.round((el.offsetLeft - PADX) / (GW + GAP))); w.y = Math.max(0, Math.round((el.offsetTop - PADY) / (GH + GAP))); place(w); autosave(); };
      head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up); });
    rz.addEventListener('pointerdown', e => { e.stopPropagation(); rz.setPointerCapture(e.pointerId); el.classList.add('drag');
      const sx = e.clientX, sy = e.clientY, w0 = el.offsetWidth, h0 = el.offsetHeight;
      const mv = ev => { el.style.width = Math.max(GW * .6, w0 + ev.clientX - sx) + 'px'; el.style.height = Math.max(GH * .6, h0 + ev.clientY - sy) + 'px'; };
      const up = () => { rz.removeEventListener('pointermove', mv); rz.removeEventListener('pointerup', up); el.classList.remove('drag');
        w.w = Math.max(1, Math.min(4, Math.round((el.offsetWidth + GAP) / (GW + GAP)))); w.h = Math.max(1, Math.min(4, Math.round((el.offsetHeight + GAP) / (GH + GAP)))); place(w); autosave(); };
      rz.addEventListener('pointermove', mv); rz.addEventListener('pointerup', up); });
  }
  function renderWindows() {
    host.querySelectorAll('.win').forEach(e => e.remove());
    const c = cur(); if (!c) return; c.windows.forEach(w => mount(c, w)); empty.hidden = !!c.windows.length;
  }

  on('launch', ({ id }) => open(id));
  $('desk-new').onclick = () => newCanvas();
  $('desk-save').onclick = () => saveSlot('Asztal · ' + new Date().toLocaleString('hu-HU'));
  hooks.snapshotDesk = () => ({ active, sessionCanvas, canvases: canvases.map(c => ({ id: c.id, name: c.name, fromTablet: c.fromTablet, windows: c.windows.map(({ uid, unit, x, y, w, h }) => ({ uid, unit, x, y, w, h })) })) });
  hooks.restoreDesk = s => {
    host.querySelectorAll('.win').forEach(e => e.remove());
    canvases = (s && Array.isArray(s.canvases) ? s.canvases : []).map(c => ({ ...c, windows: (c.windows || []).filter(w => UNITS.has(w.unit)).map(w => ({ ...w })) }));
    if (!canvases.length) canvases = [{ id: 'c0', name: 'Vászon 1', windows: [], fromTablet: false }];
    sessionCanvas = s && s.sessionCanvas; active = canvases.some(c => c.id === s?.active) ? s.active : canvases[0].id;
    renderTabs(); renderWindows();
  };
  return { newCanvas, open, show, focusUnit: id => { const f = findUnit(id); if (f) { show(f.c.id); focusWin(f.w); } },
    closeUnit: id => { const f = findUnit(id); if (f) { const was = active; show(f.c.id); closeWin(f.c, f.w); if (was !== f.c.id) show(was); } else setRunning(id, false); },
    init() { if (!canvases.length) hooks.restoreDesk(null); } };
})();
