// favorites.js — the Kedvencek on the frame page (WP-70, docs/desktop/FAVORITES.md). The store is main's (lib/favorites.js, IPC fav.*);
// here: the list (the Irányítópult's first section and the ★ popover of the top strip, Ctrl+Alt+F), the ☆/★ stars other parts of the
// page place next to things (VRGFav.star), and the ＋ Hozzáadás picker (catalog, pane kinds, installed programs, powerwords, a URL).
// Opening a favourite goes the way its kind already opens: a catalog id → VRGDesk.open, a pane → the frame, a URL → the browser
// pane, a program → programs.launch, a powerword → the clipboard. The page never names a path (CONTRACT §3).
//   window.VRGFav = { items(), has(ref), toggle(ref, label), open(ref), star(ref, label), section(), button(), popover(), refresh() }
(function () {
  'use strict';
  const vrg = window.vrg;
  const h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const k of Object.keys(attrs || {})) {
      const v = attrs[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c && c.nodeType ? c : document.createTextNode(String(c)));
    return e;
  };
  const call = (fn, p) => (vrg && vrg.call ? vrg.call('fav', fn, p || {}) : Promise.resolve({ ok: false, hu: 'Nincs héj.' }));
  const toast = (ok, hu, en) => { if (window.VRGToasts) window.VRGToasts.toast({ ok, hu, en: en || hu }); };
  const KIND_HU = { cat: 'katalógus', pane: 'panel', prog: 'program', url: 'link', word: 'rövidkód' };
  const KIND_ICON = { cat: '◧', pane: '▭', prog: '▶', url: '↗', word: '❝' };
  const PANE_HU = { home: 'Kezdőlap', empty: 'Üres', files: 'Fájlok', term: 'Terminál', web: 'Böngésző', mail: 'Posta', stack: 'Kontextuscsomag', chat: 'Claude', note: 'Jegyzet', git: 'Git', feed: 'Hírfolyam', sessions: 'Munkamenetek', controller: 'Vezérlő' };
  const kindOf = ref => String(ref).slice(0, String(ref).indexOf(':'));
  const valOf = ref => String(ref).slice(String(ref).indexOf(':') + 1);
  const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const S = { items: [], loaded: false, boxes: new Set(), pop: null, renaming: '', adding: new WeakMap() };

  // ------------------------------------------------------------ the store, through main
  async function refresh() {
    const r = await call('list');
    if (r && Array.isArray(r.items)) { S.items = r.items; S.loaded = true; paint(); }
    return S.items;
  }
  const has = ref => S.items.some(x => x.ref === ref);
  async function apply(p) {
    const r = await p;
    if (!r || r.ok === false) { if (!r || r.err !== 'cancelled') toast(false, (r && r.hu) || 'Nem sikerült.', 'Failed.'); return r; }
    await refresh();
    return r;
  }
  async function toggle(ref, label) {
    const r = await apply(call('toggle', label ? { ref, label } : { ref }));
    if (r && r.ok !== false) toast(true, r.on ? '★ Kedvencekhez adva: ' + (label || valOf(ref)) : 'Kivéve a kedvencek közül: ' + (label || valOf(ref)), r.on ? 'Starred.' : 'Unstarred.');
    return r;
  }
  const move = (ref, to) => apply(call('move', { ref, to: Math.max(0, to) }));
  const remove = ref => apply(call('remove', { ref }));
  const rename = (ref, label) => apply(call('rename', { ref, label }));
  async function exportFav() { const r = await call('export'); if (r && r.ok) toast(true, r.count + ' kedvenc exportálva: ' + r.file, 'Exported.'); else if (r && r.err !== 'cancelled') toast(false, (r && r.hu) || 'Nem sikerült.'); return r; }
  async function importFav() {
    const r = await call('import');
    if (r && r.ok) { await refresh(); toast(true, r.added + ' új kedvenc' + (r.skipped ? ', ' + r.skipped + ' már megvolt vagy hibás' : ''), 'Imported.'); }
    else if (r && r.err !== 'cancelled') toast(false, (r && r.hu) || 'Nem sikerült.');
    return r;
  }

  // ------------------------------------------------------------ opening
  async function open(ref) {
    const k = kindOf(ref), v = valOf(ref), D = window.VRGDesk;
    closePopover();
    if (k === 'cat' && D) return D.open(v);
    if (k === 'pane' && D) return D.apply({ do: 'pane', kind: v });
    if (k === 'url' && D) return D.apply({ do: 'web', url: v });
    if (k === 'prog') { const r = vrg && await vrg.call('programs', 'launch', { id: v }); if (r && r.hu) toast(r.ok !== false, r.hu, r.en); return !!(r && r.ok !== false); }
    if (k === 'word') {
      let ok = false;
      try { await navigator.clipboard.writeText(v); ok = true; } catch (e) {}
      document.body.dataset.favCopied = ok ? v : '';
      toast(ok, ok ? 'Másolva: ' + v : 'Nem sikerült másolni.', ok ? 'Copied.' : 'Copy failed.');
      return ok;
    }
    return false;
  }

  // ------------------------------------------------------------ the star other parts of the page place next to a thing
  function star(ref, label) {
    const on = has(ref);
    return h('button', { type: 'button', class: 'fav-star', 'data-fav-ref': ref, 'data-fav-label': label || '', 'aria-pressed': String(on),
      title: on ? 'Kivétel a kedvencek közül' : 'Kedvencekhez (★)', 'aria-label': 'Kedvenc: ' + (label || valOf(ref)),
      onclick: e => { e.stopPropagation(); e.preventDefault(); toggle(ref, label); } }, on ? '★' : '☆');
  }
  function paintStars() {
    for (const b of document.querySelectorAll('.fav-star[data-fav-ref]')) {
      const on = has(b.dataset.favRef);
      b.textContent = on ? '★' : '☆';
      b.setAttribute('aria-pressed', String(on));
      b.title = on ? 'Kivétel a kedvencek közül' : 'Kedvencekhez (★)';
    }
    const tb = document.querySelector('[data-role="fav-button"] .n');
    if (tb) tb.textContent = S.items.length ? String(S.items.length) : '';
  }
  function paint() { for (const b of [...S.boxes]) { if (!b.isConnected) S.boxes.delete(b); else drawList(b); } paintStars(); }

  // ------------------------------------------------------------ the ＋ picker: what can be starred, searched
  async function candidates() {
    const D = window.VRGDesk, out = [];
    for (const it of (D && D.items()) || []) if (it.opens) out.push({ ref: 'cat:' + it.id, label: it.hu, hint: it.label || it.type });
    for (const k of Object.keys(PANE_HU)) out.push({ ref: 'pane:' + k, label: PANE_HU[k], hint: 'panel' });
    try {
      const r = vrg && await vrg.call('programs', 'list', { level: (D && D.level()) || 'user' });
      for (const p of (r && r.programs) || []) if (p.installed) out.push({ ref: 'prog:' + p.id, label: p.name, hint: 'program' });
    } catch (e) {}
    const pw = window.VRG_POWERWORDS;
    for (const w of (pw && pw.words) || []) if (w && typeof w.word === 'string') out.push({ ref: 'word:' + w.word, label: w.word, hint: 'rövidkód · ' + (w.callsIn || '').slice(0, 60) });
    return out.filter(c => !has(c.ref));
  }
  function picker(box) {
    const st = { list: [], sel: 0, all: null };
    const inp = h('input', { type: 'search', 'data-role': 'fav-add-q', placeholder: 'Mit tegyek a kedvencek közé? (név, rövidkód vagy https://…)', 'aria-label': 'Keresés a hozzáadáshoz', autocomplete: 'off' });
    const ul = h('ul', { class: 'fav-pick', 'data-role': 'fav-add-list', role: 'listbox' });
    const close = () => { S.adding.delete(box); drawList(box); const b = box.querySelector('[data-role="fav-add"]'); if (b) b.focus(); };
    const add = async c => { if (!c) return; await toggle(c.ref, c.label); S.adding.delete(box); drawList(box); };
    const draw = () => {
      const q = inp.value.trim(), terms = fold(q).split(/\s+/).filter(Boolean);
      const list = (st.all || []).filter(c => terms.every(t => fold(c.label + ' ' + c.hint + ' ' + c.ref).includes(t))).slice(0, 12);
      if (/^https?:\/\/\S+$/i.test(q)) list.unshift({ ref: 'url:' + q, label: q.replace(/^https?:\/\//i, '').replace(/\/$/, ''), hint: 'link' });
      st.list = list; st.sel = Math.min(st.sel, Math.max(0, list.length - 1));
      ul.textContent = '';
      if (!list.length) ul.append(h('li', { class: 'fav-empty' }, st.all ? 'Nincs találat.' : 'Betöltés…'));
      list.forEach((c, i) => ul.append(h('li', { role: 'option', 'data-pick': c.ref, 'aria-selected': String(i === st.sel), onmousedown: e => { e.preventDefault(); add(c); } },
        h('span', { class: 'k' }, KIND_ICON[kindOf(c.ref)] || '·'), h('span', { class: 'l' }, c.label), h('span', { class: 'hint' }, c.hint))));
    };
    inp.addEventListener('input', () => { st.sel = 0; draw(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); st.sel = Math.max(0, Math.min(st.list.length - 1, st.sel + (e.key === 'ArrowDown' ? 1 : -1))); draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); add(st.list[st.sel]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    });
    candidates().then(all => { st.all = all; draw(); });
    draw();
    setTimeout(() => inp.focus(), 0);
    return h('div', { class: 'fav-add', 'data-role': 'fav-add-box' }, inp, ul);
  }

  // ------------------------------------------------------------ the list (the section and the popover draw the same)
  function row(it, i, box) {
    const k = kindOf(it.ref);
    if (S.renaming === it.ref) {
      const inp = h('input', { type: 'text', 'data-role': 'fav-rename', value: it.label, maxlength: 60, 'aria-label': 'Új név' });
      const done = async save => { S.renaming = ''; if (save) await rename(it.ref, inp.value); else drawList(box); focusRow(box, it.ref); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); done(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } });
      inp.addEventListener('blur', () => { if (S.renaming === it.ref) done(true); });
      setTimeout(() => { inp.focus(); inp.select(); }, 0);
      return h('li', { class: 'fav-row editing', 'data-fav': it.ref }, h('span', { class: 'k' }, KIND_ICON[k] || '·'), inp);
    }
    const n = S.items.length;
    const li = h('li', { class: 'fav-row', 'data-fav': it.ref, tabindex: '0', draggable: 'true', role: 'listitem', title: (KIND_HU[k] || k) + ' · ' + valOf(it.ref) + '\nEnter: megnyitás · F2: átnevezés · Del: törlés · Alt+↑↓: sorrend' },
      h('button', { type: 'button', class: 'open', tabindex: '-1', onclick: () => open(it.ref) }, h('span', { class: 'k', 'aria-hidden': 'true' }, KIND_ICON[k] || '·'), h('span', { class: 'l' }, it.label), h('span', { class: 'hint' }, KIND_HU[k] || k)),
      h('span', { class: 'acts' },
        h('button', { type: 'button', tabindex: '-1', 'data-act': 'up', title: 'Feljebb (Alt+↑)', disabled: i === 0, onclick: () => move(it.ref, i - 1).then(() => focusRow(box, it.ref)) }, '↑'),
        h('button', { type: 'button', tabindex: '-1', 'data-act': 'down', title: 'Lejjebb (Alt+↓)', disabled: i === n - 1, onclick: () => move(it.ref, i + 1).then(() => focusRow(box, it.ref)) }, '↓'),
        h('button', { type: 'button', tabindex: '-1', 'data-act': 'rename', title: 'Átnevezés (F2)', onclick: () => { S.renaming = it.ref; drawList(box); } }, '✎'),
        h('button', { type: 'button', tabindex: '-1', 'data-act': 'remove', title: 'Törlés a kedvencek közül (Del)', onclick: () => remove(it.ref).then(() => focusRow(box, (S.items[i] || S.items[i - 1] || {}).ref)) }, '✕')));
    li.addEventListener('keydown', e => {
      if (e.target !== li) return;
      const sib = d => { const x = d > 0 ? li.nextElementSibling : li.previousElementSibling; if (x && x.classList.contains('fav-row')) x.focus(); };
      if (e.key === 'Enter') { e.preventDefault(); open(it.ref); }
      else if (e.key === 'F2') { e.preventDefault(); S.renaming = it.ref; drawList(box); }
      else if (e.key === 'Delete') { e.preventDefault(); remove(it.ref).then(() => focusRow(box, (S.items[i] || S.items[i - 1] || {}).ref)); }
      else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.altKey) { e.preventDefault(); move(it.ref, i + (e.key === 'ArrowUp' ? -1 : 1)).then(() => focusRow(box, it.ref)); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); sib(e.key === 'ArrowDown' ? 1 : -1); }
    });
    li.addEventListener('dragstart', e => { e.dataTransfer.setData('text/vrg-fav', it.ref); e.dataTransfer.effectAllowed = 'move'; li.classList.add('drag'); });
    li.addEventListener('dragend', () => li.classList.remove('drag'));
    li.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('text/vrg-fav')) { e.preventDefault(); li.classList.add('over'); } });
    li.addEventListener('dragleave', () => li.classList.remove('over'));
    li.addEventListener('drop', e => { e.preventDefault(); li.classList.remove('over'); const ref = e.dataTransfer.getData('text/vrg-fav'); if (ref && ref !== it.ref) move(ref, i).then(() => focusRow(box, ref)); });
    return li;
  }
  function focusRow(box, ref) { if (!ref) return; const e = [...box.querySelectorAll('.fav-row')].find(x => x.dataset.fav === ref); if (e) e.focus(); }
  function drawList(box) {
    box.textContent = '';
    box.append(h('div', { class: 'fav-head', 'data-role': 'fav-head' },
      h('span', { class: 'sub' }, S.items.length + ' kedvenc'), h('span', { class: 'sp' }),
      h('button', { type: 'button', class: 'go', 'data-role': 'fav-add', 'aria-expanded': String(S.adding.has(box)), onclick: () => { if (S.adding.has(box)) S.adding.delete(box); else S.adding.set(box, true); drawList(box); } }, '＋ Hozzáadás'),
      h('button', { type: 'button', 'data-role': 'fav-export', title: 'Export (vrg-favorites v1)', onclick: exportFav }, 'Exportálás…'),
      h('button', { type: 'button', 'data-role': 'fav-import', title: 'Behívás: az újak a lista végére kerülnek', onclick: importFav }, 'Behívás…')));
    if (S.adding.has(box)) box.append(picker(box));
    if (!S.items.length) {
      box.append(h('div', { class: 'fav-empty', 'data-role': 'fav-empty' }, 'Még nincs kedvenc. Csillagozz meg (☆) egy csempét, programot vagy rövidkódot, vagy használd a ＋ Hozzáadás gombot.', h('span', { class: 'en' }, 'No favourites yet: star (☆) a tile, a program or a powerword, or use ＋.')));
      return;
    }
    box.append(h('ol', { class: 'fav-list', 'data-role': 'fav-list', role: 'list' }, S.items.map((it, i) => row(it, i, box))));
  }
  function listBox() { const b = h('div', { class: 'fav-box', 'data-role': 'favorites' }); S.boxes.add(b); drawList(b); if (!S.loaded) refresh(); return b; }
  const section = () => [listBox()];

  // ------------------------------------------------------------ the ★ in the top strip and its popover (Ctrl+Alt+F)
  function button() {
    return h('button', { type: 'button', 'data-role': 'fav-button', 'data-w': 'w:fav', title: 'Kedvencek (Ctrl+Alt+F) / Favourites', 'aria-haspopup': 'dialog', onclick: e => { e.stopPropagation(); popover(e.currentTarget); } },
      '★', h('span', { class: 'n' }, S.items.length ? String(S.items.length) : ''), h('span', { class: 'lbl' }, ' Kedvencek'));
  }
  function closePopover() {
    if (!S.pop) return;
    const p = S.pop; S.pop = null;
    p.box.remove();
    document.removeEventListener('pointerdown', p.away, true); document.removeEventListener('keydown', p.esc, true);
    if (vrg && vrg.layout && vrg.layout.palette) vrg.layout.palette({ open: false });      // the native views come back
    if (p.back && p.back.isConnected) p.back.focus();
  }
  function popover(anchor) {
    if (S.pop) { closePopover(); return null; }
    const back = anchor || document.activeElement;
    const list = listBox();
    const box = h('div', { class: 'fav-pop', 'data-role': 'fav-pop', role: 'dialog', 'aria-label': 'Kedvencek' }, h('div', { class: 'fav-title' }, '★ Kedvencek'), list);
    const away = e => { if (!box.contains(e.target) && !(anchor && anchor.contains(e.target))) closePopover(); };
    const esc = e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.stopPropagation(); closePopover(); } };
    const a = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: window.innerWidth / 2 - 180, bottom: 60 };
    box.style.left = Math.round(Math.max(8, Math.min(a.left, window.innerWidth - 400))) + 'px';
    box.style.top = Math.round(a.bottom + 4) + 'px';
    if (vrg && vrg.layout && vrg.layout.palette) vrg.layout.palette({ open: true });       // native views would cover the popover
    document.body.append(box);
    document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', esc, true);
    S.pop = { box, away, esc, back };
    refresh().then(() => { const f = box.querySelector('.fav-row') || box.querySelector('[data-role="fav-add"]'); if (f) f.focus(); });
    return box;
  }
  document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.altKey && !e.shiftKey && !e.metaKey && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      if (S.pop) { closePopover(); return; }
      popover(document.querySelector('[data-role="topstrip"]:not([hidden]) [data-role="fav-button"]') || document.querySelector('[data-role="fav-button"]'));
    }
  }, true);

  // ------------------------------------------------------------ look
  document.head.append(h('style', { 'data-role': 'fav-style' }, `
    .fav-star { border: 0; background: transparent; color: var(--mv-faint); font-size: 13px; line-height: 1; padding: 0 3px; cursor: pointer; }
    .fav-star[aria-pressed="true"] { color: var(--mv-warm); }
    .fav-star:hover { color: var(--mv-accent); }
    .tile { position: relative; }
    .tile > .fav-star { position: absolute; top: 3px; right: 3px; z-index: 1; }
    .prog > .fav-star { position: absolute; top: 2px; left: 2px; }
    .fav-box { display: flex; flex-direction: column; gap: 6px; }
    .fav-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .fav-head .sp { flex: 1; }
    .fav-head .sub { color: var(--mv-dim); font-size: 11.5px; }
    .fav-head button, .fav-row .acts button { background: var(--mv-panel-solid); color: var(--mv-text); border: 1px solid var(--mv-line-strong); border-radius: 0; padding: 2px 9px; font: 12px var(--mv-sans, sans-serif); cursor: pointer; }
    .fav-head button:hover, .fav-row .acts button:hover:not(:disabled) { border-color: var(--mv-accent); }
    .fav-head button.go { color: var(--mv-accent); border-color: var(--mv-accent); }
    .fav-row .acts button:disabled { opacity: .3; cursor: default; }
    .fav-add input, .fav-row.editing input { background: var(--mv-panel-solid); color: var(--mv-text); border: 1px solid var(--mv-accent); border-radius: 0; }
    .fav-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
    .fav-row { display: flex; align-items: center; gap: 4px; border: 1px solid var(--mv-line); background: var(--mv-panel); outline: none; }
    .fav-row:focus-visible, .fav-row:hover { border-color: var(--mv-accent); background: var(--mv-accent-soft); }
    .fav-row.over { box-shadow: inset 0 2px 0 var(--mv-accent); }
    .fav-row.drag { opacity: .45; }
    .fav-row .open { flex: 1; display: flex; align-items: baseline; gap: 8px; min-width: 0; border: 0; background: transparent; padding: 5px 8px; text-align: left; color: var(--mv-text); cursor: pointer; }
    .fav-row .k { color: var(--mv-accent); width: 1.1em; text-align: center; }
    .fav-row .l { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fav-row .hint, .fav-pick .hint { color: var(--mv-faint); font-size: 10.5px; text-transform: uppercase; letter-spacing: .06em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .fav-row .acts { display: flex; gap: 2px; padding-right: 4px; opacity: .35; }
    .fav-row:hover .acts, .fav-row:focus-within .acts, .fav-row:focus .acts { opacity: 1; }
    .fav-row .acts button { padding: 0 6px; font-size: 11px; }
    .fav-row.editing input { flex: 1; margin: 2px 4px; }
    .fav-empty { color: var(--mv-dim); padding: 10px 4px; }
    .fav-empty .en { display: block; color: var(--mv-faint); font-size: 11px; }
    .fav-add { display: flex; flex-direction: column; gap: 3px; }
    .fav-add input { padding: 4px 6px; }
    .fav-pick { list-style: none; margin: 0; padding: 0; max-height: 260px; overflow: auto; border: 1px solid var(--mv-line); }
    .fav-pick li { display: grid; grid-template-columns: 1.2em minmax(0, auto) 1fr; gap: 8px; align-items: baseline; padding: 3px 6px; cursor: pointer; }
    .fav-pick li[aria-selected="true"], .fav-pick li:hover { background: var(--mv-accent-soft); }
    .fav-pick .k { color: var(--mv-accent); }
    .fav-pop { position: fixed; z-index: 60; width: 380px; max-height: 70vh; overflow: auto; padding: 8px; background: var(--mv-panel-solid); border: 1px solid var(--mv-line-strong); }
    .fav-pop .fav-title { font: 600 12px var(--mv-voice, sans-serif); text-transform: uppercase; letter-spacing: .1em; color: var(--mv-accent); margin-bottom: 6px; }
    [data-role="fav-button"] .n { margin-left: 3px; font: 10px var(--mv-mono, monospace); color: var(--mv-warm); }
  `));

  if (vrg && vrg.on) vrg.on('fav', 'changed', m => { if (m && Array.isArray(m.items)) { S.items = m.items; S.loaded = true; paint(); } });
  window.VRGFav = { items: () => S.items.slice(), has, toggle, open, star, section, button, popover, closePopover, refresh, move, remove, rename, exportFav, importFav, state: () => ({ items: S.items.length, loaded: S.loaded, pop: !!S.pop }) };
  refresh();
})();
