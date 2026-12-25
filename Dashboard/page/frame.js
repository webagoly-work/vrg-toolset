// frame.js — boots the frame page: loads the tree, mounts the panes, persists the tree, reports the rects of view-backed panes.
// A pane module is a classic script panes/<kind>.js registering  VRGPanes[kind] = { mount(el, state, api), unmount(), state() }.
// One instance is made per pane (Object.create), so a module can keep per-pane data on `this`.
(function () {
  'use strict';
  const lib = window.VRGLayoutLib;
  const vrg = window.vrg;
  const P = window.VRGPanes = window.VRGPanes || {};
  const root = document.getElementById('root');
  const panes = new Map();                                   // pane id → { kind, body, inst }
  const loading = new Map();                                 // kind → Promise (script loaded or failed)
  let L = null, saveTimer = 0, boundsRaf = 0;
  const sent = new Map();                                    // viewId → last rect JSON

  // the Kezdőlap is a WebContentsView placed by main: the pane is only a box whose rect is reported
  P.home = { mount(el) { el.dataset.view = 'home'; }, unmount() {}, state() { return {}; } };

  const log = (level, msg) => { try { vrg && vrg.call('app', 'log', { level, msg: String(msg).slice(0, 500) }); } catch (e) {} };

  function loadKind(kind) {
    if (P[kind]) return Promise.resolve(true);
    if (!loading.has(kind)) {
      loading.set(kind, new Promise(res => {
        const s = document.createElement('script');
        s.src = 'panes/' + kind + '.js';
        s.onload = () => res(!!P[kind]);
        s.onerror = () => res(false);
        document.head.append(s);
      }));
    }
    return loading.get(kind);
  }

  function api(id) {
    return {
      id, vrg,
      replace: kind => L.commit(lib.replace(L.tree(), id, kind)),
      setState: s => { const t = lib.setState(L.tree(), id, s); if (t !== L.tree()) L.commit(t); },
      has: kind => lib.panes(L.tree()).some(p => p.kind === kind),
      open: (kind, state) => openKind(kind, state),                // a new tab next to the focused pane (term: Ctrl+Shift+T, profile menu)
    };
  }

  function drop(id) {
    const e = panes.get(id);
    if (!e) return;
    try { e.inst && e.inst.unmount && e.inst.unmount(); } catch (err) { log('error', 'unmount ' + id + ': ' + err.message); }
    e.body.remove();
    panes.delete(id);
  }

  // owner 'tree' = the split layout (pruned with it); 'sheet' = a window on a Lap (WP-46), which the Sheets layer mounts and drops itself
  function getBody(pane, owner, mkApi) {
    let e = panes.get(pane.id);
    if (e && e.kind !== pane.kind) { drop(pane.id); e = null; }
    if (e) return e.body;
    const body = document.createElement('div');
    body.dataset.pane = pane.id; body.dataset.kind = pane.kind;
    e = { kind: pane.kind, body, inst: null, owner: owner === 'sheet' ? 'sheet' : 'tree', api: typeof mkApi === 'function' ? mkApi : api };
    panes.set(pane.id, e);
    loadKind(pane.kind).then(ok => {
      if (panes.get(pane.id) !== e) return;
      if (!ok) { body.textContent = 'Ez a panel még nem érhető el.'; body.title = 'This pane is not available yet.'; return; }
      e.inst = Object.create(P[pane.kind]);
      try { e.inst.mount(body, pane.state, e.api(pane.id)); } catch (err) { body.textContent = 'Hiba a panel indításakor.'; log('error', 'mount ' + pane.kind + ': ' + err.message); }
      if (pane.kind === 'term') decorateClaude(e.inst);
      scheduleBounds();
    });
    return body;
  }

  // ------------------------------------------------------------ persistence (debounced 500 ms)
  function snapshot() {
    let t = JSON.parse(JSON.stringify(L.tree()));
    for (const p of lib.panes(t)) {
      const e = panes.get(p.id);
      if (!e || !e.inst || !e.inst.state) continue;
      try { const s = e.inst.state(); const n = lib.setState(t, p.id, s || {}); if (n !== t) t = JSON.parse(JSON.stringify(n)); } catch (err) {}
    }
    return t;
  }
  function save() { saveTimer = 0; if (vrg && lib.validate(snapshot()).ok) vrg.layout.set(snapshot()); }
  function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 500); }

  // ------------------------------------------------------------ rects of view-backed panes
  function reportBounds() {
    boundsRaf = 0;
    if (!vrg || !vrg.layout) return;
    const seen = new Set();
    for (const el of document.querySelectorAll('#root [data-view], [data-role="sh-layer"] [data-view]')) {
      const id = el.dataset.view;
      const r = el.getBoundingClientRect();
      const shown = !el.closest('[hidden]') && !el.closest('[data-face="1"]') && r.width > 0 && r.height > 0;   // WP-67: a window showing its face hides its native view
      seen.add(id);
      send(id, shown ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : { x: 0, y: 0, w: 0, h: 0 });
    }
    for (const id of sent.keys()) if (!seen.has(id)) send(id, { x: 0, y: 0, w: 0, h: 0 });
  }
  function send(id, rect) {
    const j = JSON.stringify(rect);
    if (sent.get(id) === j) return;
    sent.set(id, j);
    vrg.layout.bounds(id, rect).then(r => { if (!r || r.ok === false) sent.delete(id); });
  }
  function scheduleBounds() { if (!boundsRaf) boundsRaf = setTimeout(reportBounds, 16); }   // not rAF: a hidden window never fires it

  // ------------------------------------------------------------ boot
  async function boot() {
    let tree = null;
    try { const r = vrg && await vrg.layout.get(); if (r && r.ok && r.tree) tree = r.tree; } catch (e) {}
    if (!tree || !lib.validate(tree).ok) tree = lib.defaultTree();
    L = window.VRGLayout.create({
      root, getBody,
      onChange: (t, live) => { scheduleBounds(); if (!live) scheduleSave(); },
      onPanes: ids => { for (const id of [...panes.keys()]) if (!ids.has(id) && panes.get(id).owner !== 'sheet') drop(id); scheduleBounds(); },
    });
    L.set(tree);
    const paneOf = id => lib.panes(L.tree()).find(p => p.id === id) || null;
    const SH = () => window.VRGSheets || null;
    window.VRGFrame = { tree: () => L.tree(), save, panes: () => [...panes.keys()], open: openKind, pane: id => (panes.get(id) || {}).inst || null,
      close: id => { if (isSheetPane(id)) return SH().close(id); L.commit(lib.close(L.tree(), id)); },
      // the VRG Asztal's dock (WP-42): what each pane is, and focusing one; a sheet window answers through the Sheets layer (WP-46)
      kindOf: id => (paneOf(id) || {}).kind || (isSheetPane(id) ? panes.get(id).kind : ''),
      stateOf: id => (paneOf(id) || {}).state || (isSheetPane(id) && SH() ? SH().stateOf(id) : null),
      focused: () => (SH() && SH().on() ? SH().focused() : L.focused()),
      focus: id => { if (isSheetPane(id)) return SH().focus(id); if (!paneOf(id)) return false; if (SH()) SH().showTree(); L.commit(lib.focus(L.tree(), id)); L.focusPane(id); return true; },
      // the pane host the Sheets layer mounts its windows with (WP-46): the same pane modules, one instance per window
      host: { body: (pane, mkApi) => getBody(pane, 'sheet', mkApi), drop, inst: id => (panes.get(id) || {}).inst || null, has: id => panes.has(id) },
      bounds: scheduleBounds, openKindInTree };
    window.addEventListener('resize', scheduleBounds);
    window.addEventListener('scroll', scheduleBounds, true);
    new ResizeObserver(scheduleBounds).observe(root);
    // a pane that swaps its view box (web: tab switch, a menu replacing the view) changes data-view / hidden, not the size
    new MutationObserver(scheduleBounds).observe(root, { subtree: true, attributes: true, attributeFilter: ['data-view', 'hidden'] });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && saveTimer) { clearTimeout(saveTimer); save(); } });
    scheduleBounds();
    if (vrg && vrg.on) vrg.on('layout', 'open', m => (m && m.kind === 'workspaces' ? showWorkspaces()           // palette "Munkaterek" (DESK-Q93, WP-35a)
      : m && m.kind === 'term' && typeof m.term === 'string' ? (m.launch ? adoptLaunch(m).catch(e => log('error', 'launch: ' + e.message)) : adoptTerm(m)) : openKind(m.kind, m.state)));
    // "Terminál itt" (files pane): the files pane fires  vrg-open-term  with detail { at: <dir handle> }
    document.addEventListener('vrg-open-term', e => openKind('term', { prof: 'pwsh', at: e.detail && e.detail.at }));
    initPalette();
    initSelection();
    initSearch();
    window.VRGFrame.launch = pullLaunch;                                  // `--open-claude`: main answers once it has a spec, else { err: 'none' }
    pullLaunch();
    window.VRGFrame.search = openSearch;
    window.VRGFrame.openSide = url => (typeof url === 'string' && /^https?:\/\//i.test(url) ? openSide(url.slice(0, 4000)) : false);
    window.VRGFrame.ctxAdd = ctxAdd;
    document.addEventListener('vrg-ctx-add', e => { if (e.detail) ctxAdd(e.detail); });
    // DESK-Q74 B (WP-35a): mail() opens the webmail as in WP-26 (no argument → Gmail web, 'outlook', or a 'web:<id>' preset);
    // the Posta pane opens from the palette ("Posta", pane:mail) or with mail('posta'), which focuses an open one first
    window.VRGFrame.mail = (acc) => {
      if (acc === 'posta') {
        const id = findKind('mail');
        if (id) { focusPane(id); return true; }
        return !!openKind('mail', {});
      }
      if (typeof acc === 'string' && /^web:[a-z0-9_-]{1,40}$/.test(acc)) return openWeb(acc);
      return openWeb('web:' + (acc === 'outlook' ? 'outlook' : 'gmail'));
    };
    document.addEventListener('vrg-open-mail', e => { window.VRGFrame.mail(e.detail && e.detail.acc); });
    window.VRGFrame.workspaces = showWorkspaces;
    window.VRGFrame.openWorkspace = openWorkspace;
    document.addEventListener('vrg-workspaces', e => { showWorkspaces(e.detail && e.detail.line); });
    if (vrg && vrg.on) vrg.on('layout', 'workspace', m => { applyWorkspace(m); });
    window.VRGFrame.chat = openChat;
    window.VRGFrame.note = openNote;
    document.addEventListener('vrg-note', e => { if (e.detail) openNote(e.detail); });
    window.VRGFrame.openUrl = url => (typeof url === 'string' && /^https?:\/\//i.test(url) ? openWeb(url.slice(0, 4000)) : false);
    window.addEventListener('vrg-ctx-attach', e => { if (e.detail && typeof e.detail.packId === 'string') openChat({ kind: 'pack', packId: e.detail.packId }); });
    // the VRG Böngésző's Küldés Claude-nak (T5): main made the pack; the chat opens with it attached, nothing is sent yet
    if (vrg && vrg.on) vrg.on('browser', 'claude', m => { if (m && typeof m.packId === 'string' && /^p[0-9a-f]{16}$/.test(m.packId)) openChat({ kind: 'pack', packId: m.packId }); });
    document.addEventListener('vrg-chat-attach', e => { if (e.detail) openChat(e.detail); });
    document.body.dataset.ready = '1';
  }

  // ------------------------------------------------------------ selection menu (WP-19)
  // A right-click on selected text in a local pane asks main for the native menu; a pane that handled the click itself (term, files) has
  // called preventDefault already. Inputs keep the normal menu. The choice comes back as  sel.pick { action, text }.
  function initSelection() {
    if (!vrg || !vrg.sel) return;
    document.addEventListener('contextmenu', e => {
      if (e.defaultPrevented || (e.target.closest && e.target.closest('input, textarea, [contenteditable="true"]'))) return;
      const text = String(window.getSelection ? window.getSelection() : '');
      if (!text.trim()) return;
      e.preventDefault();
      vrg.sel.menu(text.slice(0, 65536), 'frame');
    });
    if (vrg.on) vrg.on('sel', 'pick', onPick);
  }
  // Google / AI keresés: a web pane (made if none is open) takes a new tab on the search; the other actions wait for their WP
  async function onPick(m) {
    if (m && m.action === 'search.inner' && typeof m.text === 'string') { openSearch(m.text); return; }
    if (m && m.action === 'ctx' && typeof m.text === 'string') { ctxAdd(m.text); return; }
    if (m && m.action === 'chat' && typeof m.text === 'string') { openChat({ kind: 'sel', text: m.text }); return; }
    if (m && m.action === 'note' && typeof m.text === 'string') { openNote({ text: m.text, source: noteSource(m) }); return; }
    if (!m || typeof m.text !== 'string' || (m.action !== 'google' && m.action !== 'ai')) return;
    openWeb('srch:' + m.action + ':' + m.text.slice(0, 300));
  }
  // the note's source line from where the text was selected (DESK-Q65 B): a terminal, the chat, a file name, a web page URL; the frame itself has none
  function noteSource(m) {
    if (m.origin === 'term' || m.origin === 'chat') return { kind: m.origin, ref: '' };
    if (m.origin === 'file') return { kind: 'file', ref: m.text.slice(0, 200) };
    if (m.origin === 'web' && typeof m.ref === 'string' && /^https?:\/\//i.test(m.ref)) return { kind: 'url', ref: m.ref.slice(0, 500) };
    return undefined;
  }
  // a web pane (made if none is open) takes the target (an http(s) URL or srch:<id>:<words>) in a new tab
  // DESK-Q82 B (WP-35a): the quick bar's  ai <q>  /  ? <q>  opens in a narrow browser pane on the right (34 %, DESK-Q06 A). The pane made for
  // it is remembered and reused while it exists; otherwise the focused group is split and the right half becomes a browser pane.
  const SIDE_RATIO = 0.66;
  let sideWeb = '';
  async function openSide(target) {
    if (typeof target !== 'string' || !target) return false;
    if (sheetsOn()) return openWeb(target);
    let id = sideWeb && panes.has(sideWeb) && panes.get(sideWeb).kind === 'web' ? sideWeb : '';
    if (!id) {
      const t0 = L.tree(), at = lib.find(t0, L.focused()) || lib.find(t0, lib.panes(t0)[0].id);
      if (!at) return openWeb(target);
      const before = new Set(lib.panes(t0).map(p => p.id));
      let t = lib.split(t0, at.pane.id, 'h');
      const fresh = lib.panes(t).find(p => !before.has(p.id));
      if (!fresh) return openWeb(target);                                  // no room (depth / pane limits): a normal tab
      t = lib.replace(t, fresh.id, 'web', {});
      const hit = lib.find(t, fresh.id);
      if (hit && hit.path !== '') t = lib.setRatio(t, hit.path.slice(0, -1), SIDE_RATIO);
      else if (t.root && t.root.dir) t = lib.setRatio(t, '', SIDE_RATIO);
      L.commit(t);
      L.focusPane(fresh.id);
      id = sideWeb = fresh.id;
    } else L.focusPane(id);
    let inst = null;
    for (let i = 0; i < 100 && !(inst && inst.openTarget); i++) { await new Promise(r => setTimeout(r, 50)); inst = (panes.get(id) || {}).inst; }
    if (!inst || !inst.openTarget) return false;
    inst.openTarget(target);
    return true;
  }

  async function openWeb(target) {
    let id = findKind('web');
    if (id) focusPane(id); else id = openKind('web', {});
    if (!id) return false;
    let inst = null;
    for (let i = 0; i < 100 && !(inst && inst.openTarget); i++) { await new Promise(r => setTimeout(r, 50)); inst = (panes.get(id) || {}).inst; }
    if (!inst || !inst.openTarget) return false;
    inst.openTarget(target);
    return true;
  }

  // ------------------------------------------------------------ side chat (WP-24)
  // "Claude oldalchat": the chat pane (made if none is open) starts a new thread with the chip attached; nothing is sent until Enter.
  // chip = { kind:'sel', text } | { kind:'pack', packId } | { kind:'file', handle, name }. Fired by the selection menu, by the stack pane's
  // "Csatolás a csevegéshez" (vrg-ctx-attach, detail { packId }) and by any pane through  vrg-chat-attach  (detail = a chip).
  async function openChat(chip) {
    let id = findKind('chat');
    if (id) focusPane(id); else id = openKind('chat', {});
    if (!id) return false;
    let inst = null;
    for (let i = 0; i < 100 && !(inst && inst.attach && inst.input); i++) { await new Promise(r => setTimeout(r, 50)); inst = (panes.get(id) || {}).inst; }
    if (!inst || !inst.attach) return false;
    if (chip) inst.attach(chip); else { inst.newThread(); }
    return true;
  }

  // ------------------------------------------------------------ dev notes (WP-25)
  // "Mentés fejlesztői jegyzetként": a small dialog (panes/note.js, loaded on first use). draft = { text, source?:{ kind, ref }, label? }.
  // Fired by the selection menu, by any pane through  vrg-note  (detail = a draft) and as  VRGFrame.note(draft).
  let noteLoad = null;
  async function openNote(draft) {
    if (!window.VRGNote) {
      noteLoad = noteLoad || new Promise(res => { const s = document.createElement('script'); s.src = 'panes/note.js'; s.onload = () => res(true); s.onerror = () => res(false); document.head.appendChild(s); });
      if (!(await noteLoad) || !window.VRGNote) { noteLoad = null; return false; }
    }
    window.VRGNote.open(draft || {});
    return true;
  }

  // ------------------------------------------------------------ context pack (WP-22)
  // "Csomaghoz adás": the stack pane (made if none is open) takes the node ids in the text, or the text as a "kézi jegyzet".
  // Also reachable as  VRGFrame.ctxAdd(text | { nodes: [{ id, title?, layer? }] })  and the  vrg-ctx-add  event (detail = the same), for search hits.
  async function ctxAdd(what) {
    let id = findKind('stack');
    if (id) focusPane(id); else id = openKind('stack', {});
    if (!id) return false;
    let inst = null;
    for (let i = 0; i < 100 && !(inst && inst.addText); i++) { await new Promise(r => setTimeout(r, 50)); inst = (panes.get(id) || {}).inst; }
    if (!inst || !inst.addText) return false;
    if (typeof what === 'string') await inst.addText(what);
    else if (what && Array.isArray(what.nodes)) inst.add(what.nodes);
    return true;
  }

  // ------------------------------------------------------------ internal search (WP-20)
  // "Belső keresés" is a panel over the layout (not a layout pane kind): Ctrl+Shift+F, or the selection menu. Esc / Bezár closes it.
  let searchBox = null, searchInst = null;
  // openSearch(q, { only? }): only 'code' = the code index alone (the quick bar's  k , DESK-Q84 C); without it both halves
  async function openSearch(q, o) {
    const opts = { only: o && (o.only === 'code' || o.only === 'stack') ? o.only : '' };
    if (searchBox && searchInst) { searchInst.focus(); if (q) searchInst.run(q, opts); return searchBox; }
    if (!(await loadKind('search'))) { log('warn', 'search pane not available'); return null; }
    if (searchBox) return searchBox;
    const box = document.createElement('div');
    box.dataset.pane = 'search-panel'; box.dataset.kind = 'search'; box.setAttribute('role', 'dialog'); box.title = 'Internal search';
    box.style.cssText = 'position:fixed;inset:48px 5% 5% 5%;z-index:50;overflow:auto';
    const close = () => { try { searchInst.unmount(); } catch (e) {} box.remove(); searchBox = searchInst = null; };
    document.body.append(box);
    searchBox = box; searchInst = Object.create(P.search);
    searchInst.mount(box, {}, { vrg, close });
    searchInst.focus();
    if (q) searchInst.run(q, opts);
    return box;
  }
  function initSearch() {
    document.addEventListener('keydown', e => {
      if (e.ctrlKey && e.shiftKey && !e.altKey && (e.key === 'F' || e.key === 'f')) { e.preventDefault(); openSearch(String(window.getSelection ? window.getSelection() : '').trim().slice(0, 300)); }
    });
  }

  // ------------------------------------------------------------ saved workspaces (WP-34)
  // "Munkatér mentése…" and the "Munkaterek" list are one small panel over the layout: VRGFrame.workspaces() or the  vrg-workspaces  event.
  // Opening takes main's reply (the saved tree, the NEW terminal sessions main started, the tab URLs, the cluster) and applies it here;
  // a  cont:<line>  act with a bound workspace arrives the same way as the event  layout.workspace.
  let wsBox = null;
  async function applyWorkspace(r) {
    if (!r || r.ok === false || !r.tree || !lib.validate(r.tree).ok) return false;
    if (window.VRGSheets) window.VRGSheets.showTree();
    L.commit(r.tree);
    for (const t of Array.isArray(r.terms) ? r.terms : []) if (t && typeof t.term === 'string') await adoptTerm({ term: t.term, prof: t.prof });
    for (const u of Array.isArray(r.tabs) ? r.tabs : []) if (typeof u === 'string') await openWeb(u);
    const hasStack = lib.panes(r.tree).some(p => p.kind === 'stack' && p.state && Array.isArray(p.state.nodes) && p.state.nodes.length);
    if (r.cluster && Array.isArray(r.cluster.ids) && r.cluster.ids.length && !hasStack) await ctxAdd({ nodes: r.cluster.ids.map(id => ({ id })) });
    return true;
  }
  async function openWorkspace(id) {
    const r = await vrg.layout.openWorkspace(id);
    const ok = await applyWorkspace(r);
    if (!ok) log('warn', 'workspace did not open: ' + (r && r.err));
    return ok;
  }
  function closeWorkspaces() { if (wsBox) { wsBox.remove(); wsBox = null; } }
  async function showWorkspaces(line) {
    if (!vrg || !vrg.layout || !vrg.layout.workspaces) return null;
    closeWorkspaces();
    const box = wsBox = document.createElement('div');
    box.dataset.pane = 'workspaces-panel'; box.dataset.role = 'workspaces'; box.setAttribute('role', 'dialog'); box.title = 'Saved workspaces';
    box.style.cssText = 'position:fixed;inset:48px 25% auto 25%;z-index:50;overflow:auto;max-height:80%';
    const h = document.createElement('h3'); h.textContent = 'Munkaterek'; h.title = 'Workspaces';
    const form = document.createElement('form'); form.dataset.role = 'ws-save';
    const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 60; inp.placeholder = 'Munkatér mentése…'; inp.title = 'Save workspace';
    const go = document.createElement('button'); go.type = 'submit'; go.textContent = 'Mentés'; go.title = 'Save';
    const x = document.createElement('button'); x.type = 'button'; x.textContent = 'Bezár'; x.title = 'Close'; x.addEventListener('click', closeWorkspaces);
    const ul = document.createElement('ul'); ul.dataset.role = 'ws-list';
    form.append(inp, go, x);
    box.append(h, form, ul);
    const draw = async () => {
      const r = await vrg.layout.workspaces();
      ul.textContent = '';
      for (const w of (r && r.workspaces) || []) {
        const li = document.createElement('li'); li.dataset.ws = w.id;
        const b = document.createElement('button'); b.type = 'button'; b.textContent = w.name; b.title = 'Munkatér megnyitása';
        b.addEventListener('click', async () => { if (await openWorkspace(w.id)) closeWorkspaces(); });
        li.append(b);
        if (w.line) { const s = document.createElement('span'); s.textContent = ' Vonalhoz kötve: ' + w.line; s.title = 'Bound to line ' + w.line; li.append(s); }
        ul.append(li);
      }
    };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const name = inp.value.trim();
      if (!name) return;
      clearTimeout(saveTimer); saveTimer = 0;
      const snap = snapshot();
      if (lib.validate(snap).ok) await vrg.layout.set(snap);        // main saves the stored tree, so it must be current
      const r = await vrg.layout.saveWorkspace(name, typeof line === 'string' ? line : undefined);
      if (r && r.ok === false) { inp.title = r.hu || ''; return; }
      inp.value = '';
      draw();
    });
    document.body.append(box);
    await draw();
    inp.focus();
    return box;
  }

  // ------------------------------------------------------------ palette (WP-08)
  // The keymap comes with vrg.layout.palette() (no extra channel). A fresh page also lifts a hide left over from a closed palette.
  async function initPalette() {
    if (!vrg || !vrg.layout || !window.VRGPalette) return;
    try { await vrg.layout.palette({ open: false }); } catch (e) {}
    try { const r = await vrg.layout.palette(); if (r && r.ok && r.keymap) window.VRGPalette.setKeymap(r.keymap); } catch (e) {}
  }

  // layout.open from main (a palette "pane:<kind>" command): a new tab in the focused group; the Kezdőlap is only focused
  function isSheetPane(id) { const e = panes.get(id); return !!(e && e.owner === 'sheet' && window.VRGSheets); }
  function sheetsOn() { return !!(window.VRGSheets && window.VRGSheets.on()); }
  function findKind(kind) {
    if (sheetsOn()) return window.VRGSheets.findKind(kind);
    return [...panes.keys()].find(k => panes.get(k).owner !== 'sheet' && panes.get(k).kind === kind) || '';
  }
  function focusPane(id) { if (isSheetPane(id)) window.VRGSheets.focus(id); else L.focusPane(id); }
  function openKind(kind, state) {
    if (!L || typeof kind !== 'string' || !lib.KINDS.includes(kind)) return '';
    if (sheetsOn()) {
      const id = window.VRGSheets.openKind(kind, state);
      if (id) return id;
      window.VRGSheets.showTree();                                        // the Lap is full: the Munkapad takes it, shown
    }
    return openKindInTree(kind, state);
  }
  function openKindInTree(kind, state) {
    if (!L || typeof kind !== 'string' || !lib.KINDS.includes(kind)) return '';
    const t = JSON.parse(JSON.stringify(L.tree()));
    const all = lib.panes(t);
    if (kind === 'home' && all.some(p => p.kind === 'home')) { L.commit(lib.focus(L.tree(), all.find(p => p.kind === 'home').id)); L.focusPane('home'); return 'home'; }
    const at = lib.find(t, L.focused()) || lib.find(t, all[0].id);
    const used = new Set(all.map(p => p.id));
    let id = kind === 'home' ? 'home' : '';
    for (let i = 1; !id; i++) if (!used.has(kind + '-' + i)) id = kind + '-' + i;
    const s = state && typeof state === 'object' && !Array.isArray(state) ? JSON.parse(JSON.stringify(state)) : {};
    at.node.items.push({ id, kind, state: s });
    at.node.active = at.node.items.length - 1;
    if (!lib.validate(t).ok) return '';
    L.commit(t);
    L.focusPane(id);
    return id;
  }

  // ------------------------------------------------------------ embedded Claude Code (WP-16)
  // main opened the session (lib/claudeterm.js) and sends  layout.open { kind:'term', term, prof }: a new term pane takes it over
  // instead of starting a shell of its own. The pane has no `adopt` of its own (panes/term.js is not part of this WP), so the frame
  // builds the xterm through the pane's own methods and sets the session id.
  const libBase = () => new URL('../../tools/js-libs/', document.baseURI).href;
  const loadedLibs = {};
  function loadScript(url) {
    if (!loadedLibs[url]) loadedLibs[url] = new Promise(res => { const s = document.createElement('script'); s.src = url; s.onload = () => res(true); s.onerror = () => res(false); document.head.append(s); });
    return loadedLibs[url];
  }
  async function ensureXterm() {
    if (window.Terminal && window.FitAddon && window.FitAddon.FitAddon) return true;
    let libs = {};
    try { const i = await vrg.app.info(); libs = (i && i.libs) || {}; } catch (e) {}
    const xt = /^file:/i.test(libs.xterm || '') ? libs.xterm : libBase() + 'xterm/lib/xterm.js';
    const fit = /^file:/i.test(libs.fit || '') ? libs.fit : libBase() + 'xterm-addon-fit/lib/addon-fit.js';
    if (!window.Terminal && !(await loadScript(xt))) return false;
    if (!(window.FitAddon && window.FitAddon.FitAddon) && !(await loadScript(fit))) return false;
    return !!window.Terminal;
  }
  async function adoptTerm(m) {
    // WP-48: a server console only shows a session main keeps running; a pane that cannot be set up must never stop the server
    // … nor a launched session (`--open-claude`): it keeps running in main and the next launch() adopts it again
    const drop = () => { if (typeof m.server !== 'string' && !m.launch) { try { vrg.term.kill(m.term); } catch (e) {} } };
    // m.into: an idle term window that is already there (the session view's centre, adoptLaunch); else a new pane
    const into = typeof m.into === 'string' && panes.has(m.into) && panes.get(m.into).kind === 'term' ? m.into : '';
    const id = into || openKind('term', {});                   // no prof: the pane stays idle (its profile menu is hidden below)
    if (!id) { drop(); return ''; }
    // WP-51: the labels main knows (a resumed session: local, account, its title and id) go onto the window when it sits on a Lap
    if (m.deco && typeof m.deco === 'object' && window.VRGSheets && window.VRGSheets.decorate) { try { window.VRGSheets.decorate(id, m.deco); } catch (e) {} }
    let inst = null;
    for (let i = 0; i < 100 && !(inst && inst.root && inst.host); i++) { await new Promise(r => setTimeout(r, 50)); inst = (panes.get(id) || {}).inst; }
    if (!inst || !inst.root) { drop(); return id; }
    if (into && m.launch) inst.state = () => ({});             // own property, set before prof: this window never saves a profile (adoptLaunch)
    inst.prof = typeof m.prof === 'string' ? m.prof : 'claude-a';
    inst.menu.hidden = true;
    if (typeof m.server === 'string' && inst.serverMode) inst.serverMode({ id: m.server, title: typeof m.title === 'string' ? m.title : m.server });   // WP-48
    if (!(await ensureXterm()) || !inst.root) { drop(); if (inst.note) { inst.note.hidden = false; inst.note.textContent = 'A terminál ebben a buildben nem érhető el.'; } return id; }
    if (inst.note) inst.note.hidden = true;
    if (!inst.term) inst.build();
    else if (into) inst.term.reset();                          // an idle window may have printed a note before
    inst.exited = false; inst.id = m.term; inst.root.dataset.term = m.term;
    if (typeof m.replay === 'string' && m.replay) inst.term.write(m.replay);   // a server console: what the server printed before the pane opened
    inst.fit(true); inst.term.focus();
    decorateClaude(inst);
    return id;
  }

  // `--open-claude` (shell/lib/openclaude.js): main started a Claude session and sends it with  launch { view, session, title }. It goes into
  // the centre terminal of that Lap preset (session-default: Changes, Files and Environment around it), on a session Lap bound to the
  // session id, so a reloaded page or a restarted shell finds the same Lap again instead of making another. The window saves no profile:
  // after a restart it waits idle for the next launch and never starts a fresh Claude by itself. No preset or no Lapok: a plain pane.
  // the Lapok layer loads after this script: wait for it (≤ 5 s) and for its boot, or a launch at page boot lands on the hidden Munkapad
  async function sheetsReady() {
    for (let i = 0; i < 200 && !window.VRGSheets; i++) await new Promise(r => setTimeout(r, 25));
    if (window.VRGSheets) { try { await window.VRGSheets.ready; } catch (e) {} }
    return window.VRGSheets || null;
  }
  async function adoptLaunch(m) {
    const SH = m.launch.view ? await sheetsReady() : null;
    const shown = [...panes.keys()].find(k => { const i = panes.get(k).inst; return !!(i && i.id === m.term); });
    if (shown) { focusPane(shown); return shown; }             // this page already shows it (launch() asked twice): nothing new
    let into = '';
    if (SH && SH.sessionView) { try { into = await SH.sessionView(m.launch.view, m.launch.session, m.launch.title); } catch (e) { into = ''; } }
    return adoptTerm({ ...m, into });
  }
  // the page asks main for the launch: at boot, and again from VRGFrame.launch() (a reload adopts the same running terminal)
  async function pullLaunch() {
    if (!vrg || !vrg.call) return null;
    await sheetsReady();                                        // the session Lap needs the Lapok layer: ask only once it is there
    try { return await vrg.call('layout', 'launch', {}); } catch (e) { return null; }
  }

  // the A/B account switch in the tab strip of a Claude term pane: it only changes the setting claude.account (the next start uses it)
  function decorateClaude(inst) {
    if (!inst || !inst.bar || !/^claude-/.test(inst.prof || '') || inst.bar.querySelector('[data-role="claude-account"]')) return;
    const box = document.createElement('span'); box.dataset.role = 'claude-account'; box.title = 'Claude account';
    const btns = {};
    const mark = a => { for (const k of Object.keys(btns)) btns[k].setAttribute('aria-pressed', String(k === a)); };
    for (const a of ['A', 'B']) {
      const b = btns[a] = document.createElement('button'); b.type = 'button'; b.textContent = a; b.dataset.account = a; b.title = 'Claude account ' + a;
      b.addEventListener('click', () => { mark(a); try { vrg.call('app', 'setting', { k: 'claude.account', v: a }); } catch (e) {} });
      box.append(b);
    }
    inst.bar.append(box);
    mark(/-b$/.test(inst.prof) ? 'B' : 'A');
    try { vrg.call('app', 'setting', { k: 'claude.account' }).then(r => { if (r && (r.v === 'A' || r.v === 'B')) mark(r.v); }).catch(() => {}); } catch (e) {}
  }

  const wbar = document.getElementById('wbar');
  if (vrg && wbar) {
    wbar.addEventListener('click', e => { const b = e.target.closest('button[data-w]'); if (b) vrg.win(b.dataset.w); });
    wbar.addEventListener('dblclick', e => { if (!e.target.closest('button')) vrg.win('max'); });
  }
  boot();
})();
