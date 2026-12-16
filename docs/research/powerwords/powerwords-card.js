// powerwords-card.js — the Rövidkódok card (powerwords.html): search, filter by set, a word → what it calls in, click to copy.
// Data: powerwords.json fetched beside the page (the VRG Asztal serves it on vrg-app://powerwords/), else powerwords.data.js
// (a file:// page cannot fetch). Inside the Asztal the ★ marks a word as a Kedvenc through the app's own door, /__vrg/fav
// (Dashboard/shell/lib/favdoor.js); anywhere else there is no door and the stars stay hidden.
(function () {
  'use strict';
  const L = window.VRGPowerwordsLib;
  const $ = s => document.querySelector(s);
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
  const S = { words: [], filter: 'all', q: '', open: new Set(), fav: null, err: '' };
  const list = $('[data-role="list"]'), qIn = $('[data-role="q"]'), nav = $('[data-role="filters"]'), toastEl = $('#toast');

  let toastT = 0;
  function toast(t) { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 1400); }
  async function copy(word) {
    let ok = false;
    try { await navigator.clipboard.writeText(word); ok = true; } catch (e) {
      const t = h('textarea', { style: 'position:fixed;left:-999px' }); t.value = word; document.body.append(t); t.select();
      try { ok = document.execCommand('copy'); } catch (e2) {} t.remove();
    }
    toast(ok ? 'Másolva: ' + word : 'Nem sikerült másolni.');
    document.body.dataset.copied = ok ? word : '';
  }

  // ------------------------------------------------------------ the Kedvencek door (only in the Asztal)
  async function favLoad() {
    try {
      const r = await fetch('/__vrg/fav', { cache: 'no-store' });
      const j = r.ok ? await r.json() : null;
      if (j && j.ok && Array.isArray(j.words)) { S.fav = new Set(j.words); document.body.dataset.fav = '1'; }
    } catch (e) { /* not in the Asztal: no stars */ }
  }
  async function favToggle(word) {
    if (!S.fav) return;
    const on = !S.fav.has(word);
    try {
      const r = await fetch('/__vrg/fav', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ word, on }) });
      const j = await r.json();
      if (!j || !j.ok) { toast((j && j.hu) || 'Nem sikerült.'); return; }
      S.fav = new Set(j.words || []);
      toast(on ? '★ Kedvencekhez adva: ' + word : 'Kivéve a kedvencek közül: ' + word);
      draw();
    } catch (e) { toast('Nem sikerült.'); }
  }

  // ------------------------------------------------------------ drawing
  function drawFilters() {
    const c = L.counts(S.words);
    nav.textContent = '';
    for (const f of L.FILTERS) nav.append(h('button', { type: 'button', 'data-filter': f, 'aria-pressed': String(S.filter === f), title: L.FILTER_EN[f], onclick: () => { S.filter = f; drawFilters(); draw(); } },
      L.FILTER_HU[f], h('span', { class: 'c' }, String(c[f]))));
  }
  function row(w) {
    const open = S.open.has(w.word), fav = !!(S.fav && S.fav.has(w.word));
    const r = h('div', { class: 'row', tabindex: '0', role: 'listitem', 'data-word': w.word, 'data-set': w.set, 'data-status': w.status, 'aria-expanded': String(open), title: w.callsIn },
      h('button', { type: 'button', class: 'star', tabindex: '-1', 'aria-pressed': String(fav), title: fav ? 'Kivétel a kedvencek közül' : 'Kedvencekhez', 'aria-label': 'Kedvenc: ' + w.word, onclick: e => { e.stopPropagation(); favToggle(w.word); } }, fav ? '★' : '☆'),
      h('button', { type: 'button', class: 'w', tabindex: '-1', title: 'Másolás: ' + w.word, onclick: e => { e.stopPropagation(); copy(w.word); } }, w.word),
      h('span', { class: 'd' }, w.callsIn),
      h('span', { class: 'b' }, L.badge(w)));
    if (open) r.append(h('div', { class: 'more' }, w.steps.length ? h('ol', {}, w.steps.map(s => h('li', {}, s))) : null, w.source ? h('div', { class: 'src' }, 'Forrás: ' + w.source) : null));
    r.addEventListener('click', () => toggleOpen(w.word));
    return r;
  }
  function toggleOpen(word) { if (S.open.has(word)) S.open.delete(word); else S.open.add(word); draw(word); }
  function draw(focusWord) {
    const shown = L.view(S.words, { filter: S.filter, q: S.q });
    $('[data-role="count"]').textContent = shown.length + ' / ' + S.words.length;
    list.textContent = '';
    list.setAttribute('role', 'list');
    if (S.err) { list.append(h('div', { class: 'empty' }, S.err)); return; }
    if (!shown.length) { list.append(h('div', { class: 'empty' }, S.words.length ? 'Nincs találat. Próbálj rövidebb szót, vagy válaszd a Mind szűrőt.' : 'A lista üres.')); return; }
    for (const w of shown) list.append(row(w));
    if (focusWord) { const e = [...list.querySelectorAll('.row')].find(x => x.dataset.word === focusWord); if (e) e.focus(); }
  }

  // ------------------------------------------------------------ keyboard: / search, ↑↓ rows, Enter copy, Space details, S star
  qIn.addEventListener('input', () => { S.q = qIn.value; draw(); });
  qIn.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); const f = list.querySelector('.row'); if (f) f.focus(); }
    if (e.key === 'Enter') { const f = list.querySelector('.row'); if (f) copy(f.dataset.word); }
    if (e.key === 'Escape' && qIn.value) { e.preventDefault(); qIn.value = ''; S.q = ''; draw(); }
  });
  list.addEventListener('keydown', e => {
    const r = e.target.closest && e.target.closest('.row');
    if (!r) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = e.key === 'ArrowDown' ? r.nextElementSibling : r.previousElementSibling;
      if (n && n.classList.contains('row')) n.focus(); else if (e.key === 'ArrowUp') qIn.focus();
    } else if (e.key === 'Enter') { e.preventDefault(); copy(r.dataset.word); }
    else if (e.key === ' ') { e.preventDefault(); toggleOpen(r.dataset.word); }
    else if (e.key === 's' || e.key === 'S') { e.preventDefault(); favToggle(r.dataset.word); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== qIn) { e.preventDefault(); qIn.focus(); qIn.select(); }
  });

  // ------------------------------------------------------------ data
  async function load() {
    let doc = null;
    try { const r = await fetch('powerwords.json', { cache: 'no-store' }); if (r.ok) doc = await r.json(); } catch (e) { /* file:// */ }
    if (!doc) doc = window.VRG_POWERWORDS || null;
    const r = L.read(doc);
    if (!r.ok) { S.err = 'A powerwords.json nem olvasható (' + (r.err || '?') + ').'; S.words = []; }
    else S.words = r.words;
    await favLoad();
    drawFilters();
    draw();
    document.body.dataset.ready = '1';
  }
  window.VRGPowerwordsCard = { state: () => ({ words: S.words.length, filter: S.filter, q: S.q, fav: S.fav ? [...S.fav] : null }), setFilter: f => { S.filter = f; drawFilters(); draw(); } };
  load();
})();
