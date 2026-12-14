// VRG Listák (WP M78): the Desktop page of the Jegyzetek list view. The same notes as the phone (`vrg-note` v1, a
// list = a note whose body is task lines) and the same rules (Notes/lib/notelist.js = kit-core NoteList.kt).
// Storage: this browser (localStorage, the phone hub's own shape `vrg-notes` v1); Behozás reads the phone's
// hub.json, one note or a Markdown list; ⇪ writes them back. The sync to the `vrg-notes` branch comes later.
(function () {
  'use strict';
  const L = window.VrgNoteList;
  const kit = L.kitFrom(window.VRG_LISTKIT);
  const $ = id => document.getElementById(id);
  const KEY = 'vrg-listak', PREFS = 'vrg-listak-prefs';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = d => Math.round(d).toLocaleString('hu-HU') + ' Ft';
  const qtyText = i => (i.qty == null && i.unit == null ? null : L.fmt(i.qty == null ? 1 : i.qty) + (i.unit ? ' ' + i.unit : ''));

  // ---- storage -------------------------------------------------------------------------------------------------
  let store = null, persistent = true;
  try { store = window.localStorage; store.setItem('vrg-probe', '1'); store.removeItem('vrg-probe'); } catch (e) { persistent = false; }
  function load(k, d) { try { const v = persistent && store.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { if (persistent) try { store.setItem(k, JSON.stringify(v)); } catch (e) { persistent = false; showStore(); } }

  const hub = load(KEY, { kind: 'vrg-notes', v: 1, notes: [], made: [] });
  if (hub.kind !== 'vrg-notes') { hub.kind = 'vrg-notes'; hub.notes = []; }
  hub.made = hub.made || [];
  const prefs = Object.assign({ sort: 'category', hideDone: false, order: [], open: null }, load(PREFS, {}));
  const persist = () => save(KEY, hub), persistPrefs = () => save(PREFS, prefs);

  const live = n => !n.trashed && !n.purged;
  const isListNote = n => live(n) && (L.isList(n.body) || (!n.body.trim() && hub.made.includes(n.id)));
  const lists = () => hub.notes.filter(isListNote).sort((a, b) => (b.pinned - a.pinned) || b.updated - a.updated);
  const cur = () => hub.notes.find(n => n.id === prefs.open && live(n)) || null;
  const shown = n => (n.title || '').trim() || (L.items(n.body, kit)[0] || {}).name || 'Névtelen lista';

  // ---- undo ----------------------------------------------------------------------------------------------------
  let undo = null, toastTimer = 0;
  function toast(text, before) {
    undo = before == null ? null : { id: prefs.open, body: before };
    $('toastText').textContent = text;
    $('undoBtn').hidden = !undo;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('toast').hidden = true; undo = null; }, 6000);
  }
  function doUndo() {
    if (!undo) return;
    const n = hub.notes.find(x => x.id === undo.id);
    if (n) { n.body = undo.body; touch(n); }
    undo = null; $('toast').hidden = true; render();
  }

  function touch(n) { n.updated = Date.now(); n.dirty = true; persist(); }
  function commit(body, said) {
    const n = cur(); if (!n || body === n.body) return;
    const before = n.body;
    n.body = body; touch(n);
    if (said) toast(said, before);
    render();
  }

  // ---- the lists -----------------------------------------------------------------------------------------------
  function renderSide() {
    const q = L.fold($('findList').value.trim());
    $('lists').innerHTML = lists().filter(n => !q || L.fold(shown(n) + '\n' + n.body).includes(q)).map(n => {
      const t = L.totals(L.items(n.body, kit));
      return '<div class="li' + (n.id === prefs.open ? ' sel' : '') + '" data-id="' + esc(n.id) + '"><b>' + (n.pinned ? '📌 ' : '') + esc(shown(n)) + '</b>' +
        '<div class="meta"><span>' + t.done + '/' + t.total + '</span><span class="mini"><i style="width:' + (t.total ? 100 * t.done / t.total : 0) + '%"></i></span>' +
        (t.priced ? '<span>' + money(t.sum) + '</span>' : '') + '</div></div>';
    }).join('') || '<p class="muted">Még nincs lista.</p>';
  }

  function newList() {
    const now = Date.now();
    const n = { kind: 'vrg-note', v: 1, id: 'n' + now.toString(36), title: '', body: '', tags: [], created: now, updated: now, device: 'Desktop', dirty: true };
    hub.notes.push(n); hub.made.push(n.id); prefs.open = n.id; persist(); persistPrefs(); render();
    $('title').focus();
  }

  // ---- one list ------------------------------------------------------------------------------------------------
  let focusLine = null, rawMode = false;
  const bodies = () => hub.notes.filter(n => live(n) && L.isList(n.body)).map(n => n.body);

  function render() {
    renderSide();
    const n = cur();
    $('empty').hidden = !!n; $('list').hidden = !n;
    if (!n) return;
    if (document.activeElement !== $('title')) $('title').value = n.title || '';
    const items = L.items(n.body, kit), t = L.totals(items);
    $('bar').style.width = (t.total ? 100 * t.done / t.total : 0) + '%';
    $('count').textContent = t.done + ' / ' + t.total + ' kész';
    $('sum').textContent = t.priced ? 'Összesen ' + money(t.sum) + (t.openSum && t.openSum !== t.sum ? ' · hátra ' + money(t.openSum) : '') : '';
    document.querySelectorAll('#sortSeg button').forEach(b => b.classList.toggle('on', b.dataset.sort === prefs.sort));
    $('orderBtn').hidden = prefs.sort !== 'category';
    $('hideDone').hidden = $('clearDone').hidden = !t.done;
    $('hideDone').textContent = prefs.hideDone ? 'Kész mutatása (' + t.done + ')' : 'Kész elrejtése';
    $('hideDone').classList.toggle('on', prefs.hideDone);
    $('clearDone').textContent = 'Kész törlése (' + t.done + ')';
    $('allDone').hidden = !t.total;
    $('allDone').textContent = t.open ? 'Mind kész' : 'Mind vissza';
    $('textMode').classList.toggle('on', rawMode);
    $('raw').hidden = !rawMode; $('items').hidden = rawMode;
    if (rawMode) { if (document.activeElement !== $('raw')) $('raw').value = n.body; return; }

    const learned = L.learned(bodies(), kit);
    const secs = L.sections(items, kit, prefs.sort, prefs.order, learned, prefs.hideDone);
    let html = '';
    for (const s of secs) {
      if (s.done) html += '<div class="sec" style="color:var(--vk-text-faint)"><i style="background:var(--vk-text-faint)"></i>✓ A kosárban <span class="n">' + s.items.length + '</span></div>';
      else if (s.cat) html += '<div class="sec" style="color:' + s.cat.color + '"><i style="background:' + s.cat.color + '"></i>' + esc(s.cat.sym + ' ' + s.cat.label) + ' <span class="n">' + s.items.length + '</span></div>';
      for (const i of s.items) {
        const c = L.categoryOf(i, kit, learned), q = qtyText(i);
        const sub = [prefs.sort !== 'category' && !i.done ? c.sym + ' ' + c.label : null,
          i.price != null ? money(i.price * (i.qty == null ? 1 : i.qty)) + ((i.qty == null ? 1 : i.qty) !== 1 ? ' (' + L.fmt(i.price) + ' Ft/' + (i.unit || 'db') + ')' : '') : null,
          i.note || null].filter(Boolean).join(' · ');
        html += '<div class="it' + (i.done ? ' done' : '') + (focusLine === i.line ? ' focus' : '') + '" data-line="' + i.line + '" tabindex="0"' +
          (prefs.sort === 'manual' && !i.done ? ' draggable="true"' : '') + '>' +
          '<span class="ring" style="border-color:' + c.color + '">' + (i.done ? '✓' : '') + '</span>' +
          '<span class="txt"><div class="nm">' + esc(i.name) + '</div>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</span>' +
          (i.done ? (q ? '<span class="q muted">' + esc(q) + '</span>' : '')
            : '<button class="st" data-step="-1" title="Kevesebb">−</button><span class="q">' + esc(q || '1') + '</span><button class="st" data-step="1" title="Több">+</button>') +
          '<button class="st ed" data-edit title="Szerkesztés">✎</button></div>';
      }
    }
    $('items').innerHTML = html || '<p class="muted">Üres lista. Írd be fent, mi kell — vagy válassz a javaslatokból (↓).</p>';
  }

  function addText(text) {
    const n = cur(); if (!n) return;
    const r = L.add(n.body, text, kit, L.learned(bodies(), kit));
    if (!r) return;
    hub.made = hub.made.filter(x => x !== n.id);   // a body with items is a list by itself now
    commit(r.body);
    focusLine = r.line;
    if (r.merged) toast(r.item.name + ': ' + (qtyText(r.item) || '1') + ' (már a listán volt)');
    render();
  }

  // ---- the add bar: preview and suggestions ----------------------------------------------------------------
  let sugg = [], act = -1;
  function renderAdd() {
    const n = cur(), v = $('add').value;
    if (v.trim()) {
      const p = L.parse(v, kit), c = L.categoryOf(p, kit, L.learned(bodies(), kit));
      $('preview').textContent = '→ ' + p.name.charAt(0).toUpperCase() + p.name.slice(1) + (qtyText(p) ? ' · ' + qtyText(p) : '') +
        (p.price != null ? ' · ' + L.fmt(p.price) + ' Ft' : '') + ' · ' + c.sym + ' ' + c.label;
    } else $('preview').textContent = '';
    sugg = n && document.activeElement === $('add') ? L.suggest(v, bodies(), L.items(n.body, kit), kit, 8) : [];
    if (act >= sugg.length) act = sugg.length - 1;
    $('sugg').hidden = !sugg.length;
    $('sugg').innerHTML = (v.trim() ? '' : '<li class="muted" style="cursor:default">Gyakori tételeid</li>') + sugg.map((s, i) => {
      const c = kit.category(s.cat) || L.categoryOf({ name: s.name }, kit);
      return '<li data-i="' + i + '"' + (i === act ? ' class="act"' : '') + '><span>' + (s.onList ? '＋ ' : '') + esc(s.name) + (s.unit ? ' <span class="muted">(' + esc(s.unit) + ')</span>' : '') + '</span>' +
        '<span class="tag">' + (s.onList ? '✓ listán: ' + L.fmt(s.qty == null ? 1 : s.qty) + ' · ' : '') + esc(c.sym + ' ' + c.label) + '</span></li>';
    }).join('');
  }
  function pick(s) { addText(s.name + (s.unit ? ' · 1 ' + s.unit : '') + (s.cat ? ' · @' + s.cat : '')); $('add').value = ''; act = -1; renderAdd(); }

  $('add').addEventListener('input', () => { act = -1; renderAdd(); });
  $('add').addEventListener('focus', renderAdd);
  $('add').addEventListener('blur', () => setTimeout(() => { $('sugg').hidden = true; }, 150));
  $('add').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' && sugg.length) { act = (act + 1) % sugg.length; renderAdd(); e.preventDefault(); }
    else if (e.key === 'ArrowUp' && sugg.length) { act = act <= 0 ? sugg.length - 1 : act - 1; renderAdd(); e.preventDefault(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (act >= 0 && sugg[act]) pick(sugg[act]);
      else if ($('add').value.trim()) { addText($('add').value); $('add').value = ''; renderAdd(); }
    } else if (e.key === 'Escape') { $('add').value = ''; act = -1; renderAdd(); }
  });
  $('sugg').addEventListener('mousedown', e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(sugg[+li.dataset.i]); } });

  // ---- item rows -------------------------------------------------------------------------------------------
  const lineOf = el => { const it = el.closest('.it'); return it ? +it.dataset.line : null; };
  $('items').addEventListener('click', e => {
    const ln = lineOf(e.target); if (ln == null) return;
    const n = cur();
    focusLine = ln;
    const st = e.target.closest('[data-step]');
    if (st) return commit(L.step(n.body, ln, +st.dataset.step, kit));
    if (e.target.closest('[data-edit]')) return openEdit(ln);
    commit(L.toggle(n.body, ln, kit));
  });
  $('items').addEventListener('dblclick', e => { const ln = lineOf(e.target); if (ln != null && !e.target.closest('button')) { commit(L.toggle(cur().body, ln, kit)); openEdit(ln); } });
  $('items').addEventListener('keydown', e => {
    const ln = lineOf(e.target); if (ln == null) return;
    const n = cur(), it = L.items(n.body, kit).find(i => i.line === ln);
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); commit(L.toggle(n.body, ln, kit)); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); commit(L.remove(n.body, ln, kit), it.name + ' törölve'); }
    else if (e.key === '+' || e.key === '-') commit(L.step(n.body, ln, e.key === '+' ? 1 : -1, kit));
    else if (e.key === 'F2' || e.key === 'e') openEdit(ln);
    else return;
    focusLine = ln;
    const el = document.querySelector('.it[data-line="' + ln + '"]'); if (el) el.focus();
  });
  // drag to reorder (Saját sorrend)
  let dragLine = null;
  $('items').addEventListener('dragstart', e => { dragLine = lineOf(e.target); e.target.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; });
  $('items').addEventListener('dragover', e => {
    const it = e.target.closest('.it'); if (dragLine == null || !it) return;
    e.preventDefault(); document.querySelectorAll('.it.over').forEach(x => x.classList.remove('over')); it.classList.add('over');
  });
  $('items').addEventListener('drop', e => {
    const to = lineOf(e.target); e.preventDefault();
    if (dragLine != null && to != null) commit(L.move(cur().body, dragLine, to));
    dragLine = null;
  });
  $('items').addEventListener('dragend', () => { dragLine = null; render(); });

  // ---- the edit sheet ----------------------------------------------------------------------------------------
  let editLine = null, editCat = null;
  const f = $('edit');
  f.unit.innerHTML = '<option value="">—</option>' + kit.units.map(u => '<option>' + esc(u.id) + '</option>').join('');
  function catChips() {
    const auto = kit.categorize(f.name.value, L.learned(bodies(), kit));
    $('catChips').innerHTML = kit.categories.map(c => '<button type="button" data-cat="' + c.id + '" class="' + ((editCat || auto) === c.id ? 'on' : '') +
      '" style="border-color:' + c.color + '">' + esc(c.sym + ' ' + c.label) + (editCat == null && c.id === auto ? ' (auto)' : '') + '</button>').join('');
  }
  function openEdit(ln) {
    const i = L.items(cur().body, kit).find(x => x.line === ln); if (!i) return;
    editLine = ln; editCat = i.cat;
    f.name.value = i.name; f.qty.value = i.qty == null ? '' : L.fmt(i.qty); f.unit.value = i.unit || '';
    f.price.value = i.price == null ? '' : L.fmt(i.price); f.note.value = i.note || '';
    catChips(); $('sheet').hidden = false; f.name.focus();
  }
  const numOf = s => { const v = Number(String(s).trim().replace(',', '.')); return String(s).trim() && isFinite(v) ? v : null; };
  f.addEventListener('submit', e => {
    e.preventDefault();
    const n = cur(), i = L.items(n.body, kit).find(x => x.line === editLine);
    if (i) commit(L.update(n.body, { ...i, name: f.name.value.trim() || i.name, qty: numOf(f.qty.value), unit: f.unit.value || null,
      price: numOf(f.price.value), cat: editCat, note: f.note.value.trim() }, kit));
    $('sheet').hidden = true;
  });
  f.name.addEventListener('input', catChips);
  $('catChips').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    editCat = b.dataset.cat === kit.categorize(f.name.value, L.learned(bodies(), kit)) ? null : b.dataset.cat; catChips();
  });
  f.addEventListener('click', e => {
    const b = e.target.closest('[data-step]'); if (!b) return;
    const u = kit.unit(f.unit.value), s = u ? u.step : 1, q = (numOf(f.qty.value) == null ? 1 : numOf(f.qty.value)) + s * +b.dataset.step;
    if (q >= s) f.qty.value = L.fmt(q);
  });
  $('cancelEdit').onclick = () => { $('sheet').hidden = true; };
  $('delItem').onclick = () => { const i = L.items(cur().body, kit).find(x => x.line === editLine); $('sheet').hidden = true; if (i) commit(L.remove(cur().body, editLine, kit), i.name + ' törölve'); };
  $('sheet').addEventListener('mousedown', e => { if (e.target === $('sheet')) $('sheet').hidden = true; });

  // ---- category order ----------------------------------------------------------------------------------------
  const orderIds = () => [...new Set(prefs.order.concat(kit.categories.map(c => c.id)))].filter(id => kit.category(id));
  function renderOrder() {
    $('orderList').innerHTML = orderIds().map((id, i, a) => { const c = kit.category(id); return '<li draggable="true" data-id="' + id + '"><i style="background:' + c.color + '"></i><span>' +
      esc(c.sym + ' ' + c.label) + '</span>' + (i ? '<button data-mv="-1">▲</button>' : '') + (i < a.length - 1 ? '<button data-mv="1">▼</button>' : '') + '</li>'; }).join('');
  }
  function setOrder(ids) { prefs.order = ids; persistPrefs(); renderOrder(); render(); }
  $('orderBtn').onclick = () => { renderOrder(); $('orderSheet').hidden = false; };
  $('orderClose').onclick = () => { $('orderSheet').hidden = true; };
  $('orderReset').onclick = () => setOrder([]);
  $('orderList').addEventListener('click', e => {
    const b = e.target.closest('[data-mv]'); if (!b) return;
    const ids = orderIds(), i = ids.indexOf(b.closest('li').dataset.id), j = i + +b.dataset.mv;
    ids.splice(j, 0, ids.splice(i, 1)[0]); setOrder(ids);
  });
  let dragCat = null;
  $('orderList').addEventListener('dragstart', e => { dragCat = e.target.closest('li').dataset.id; });
  $('orderList').addEventListener('dragover', e => e.preventDefault());
  $('orderList').addEventListener('drop', e => {
    const li = e.target.closest('li'); if (!li || !dragCat) return;
    const ids = orderIds(); ids.splice(ids.indexOf(dragCat), 1); ids.splice(ids.indexOf(li.dataset.id), 0, dragCat); dragCat = null; setOrder(ids);
  });

  // ---- list-level actions ----------------------------------------------------------------------------------------
  $('sortSeg').addEventListener('click', e => { const b = e.target.closest('[data-sort]'); if (b) { prefs.sort = b.dataset.sort; persistPrefs(); render(); } });
  $('hideDone').onclick = () => { prefs.hideDone = !prefs.hideDone; persistPrefs(); render(); };
  $('clearDone').onclick = () => { const t = L.totals(L.items(cur().body, kit)); commit(L.clearDone(cur().body, kit), t.done + ' kész tétel törölve'); };
  $('allDone').onclick = () => { const t = L.totals(L.items(cur().body, kit)); commit(L.setAll(cur().body, !!t.open, kit), t.open ? 'Minden tétel kész' : 'Minden tétel vissza a listára'); };
  $('title').addEventListener('input', () => { const n = cur(); if (n) { n.title = $('title').value; touch(n); renderSide(); } });
  $('textMode').onclick = () => { rawMode = !rawMode; render(); };
  $('raw').addEventListener('input', () => { const n = cur(); if (n) { n.body = $('raw').value; touch(n); renderSide(); } });
  $('copyText').onclick = async () => {
    const n = cur();
    // Markdown: pasted into the phone's Gyorsjegyzet (or shared to VRG Mobile) it is a list there too
    const md = (n.title ? '# ' + n.title.trim() + '\n' : '') + L.items(n.body, kit).filter(i => !i.done).map(i => L.line(i)).join('\n');
    try { await navigator.clipboard.writeText(md); toast('Vágólapon (Markdown): a telefon Jegyzetekbe beillesztve is lista.'); }
    catch (e) { toast('A vágólap nem érhető el.'); }
  };
  $('trashList').onclick = () => { const n = cur(); if (!n) return; n.trashed = true; touch(n); prefs.open = null; persistPrefs(); toast('A lista a kukában.'); render(); };
  $('newList').onclick = newList;
  $('findList').addEventListener('input', renderSide);
  $('lists').addEventListener('click', e => { const li = e.target.closest('.li'); if (li) { prefs.open = li.dataset.id; rawMode = false; focusLine = null; persistPrefs(); render(); } });
  $('undoBtn').onclick = doUndo;
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && undo && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); doUndo(); }
    if (e.key === 'Escape') { $('sheet').hidden = true; $('orderSheet').hidden = true; }
  });

  // ---- import / export -----------------------------------------------------------------------------------------
  function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const clean = n => { const o = { ...n }; delete o.dirty; delete o.sha; delete o.unread; return o; };
  $('exportOne').onclick = () => { const n = cur(); if (n) download((shown(n).replace(/[^\p{L}\p{N}]+/gu, '-') || 'lista') + '.vnote.json', JSON.stringify(clean(n), null, 1)); };
  $('exportAll').onclick = () => download('vrg-listak.json', JSON.stringify({ kind: 'vrg-notes', v: 1, notes: hub.notes.filter(live).map(clean) }, null, 1));
  $('importBtn').onclick = () => $('importFile').click();
  $('importFile').addEventListener('change', async () => {
    const file = $('importFile').files[0]; if (!file) return;
    const text = await file.text(); $('importFile').value = '';
    let got = [];
    try {
      const o = JSON.parse(text);
      if (o.kind === 'vrg-notes') got = o.notes || [];
      else if (o.kind === 'vrg-note') got = [o];
      else return toast('Ismeretlen fájl: ' + (o.kind || o.format || '?') + ' (vrg-notes vagy vrg-note kell).');
    } catch (e) {
      // a Markdown list: "# Cím" + task lines
      const lines = text.replace(/\r/g, '').split('\n');
      const title = (lines.find(l => /^#\s/.test(l)) || '').replace(/^#+\s*/, '') || file.name.replace(/\.\w+$/, '');
      const body = lines.filter(l => !/^#\s/.test(l)).join('\n').trim();
      if (!L.isList(body)) return toast('A fájlban nincs lista (- [ ] sorok).');
      const now = Date.now();
      got = [{ kind: 'vrg-note', v: 1, id: 'n' + now.toString(36), title, body, tags: [], created: now, updated: now, device: 'Desktop' }];
    }
    let added = 0, newer = 0;
    for (const n of got) {
      if (!n || !n.id || n.kind && n.kind !== 'vrg-note') continue;
      const have = hub.notes.find(x => x.id === n.id);
      if (!have) { hub.notes.push({ ...n, dirty: true }); added++; }
      else if ((n.updated || 0) > (have.updated || 0)) { Object.assign(have, n, { dirty: true }); newer++; }
    }
    persist(); render();
    toast(added + ' új, ' + newer + ' frissebb jegyzet behozva' + (got.length ? ' (' + got.filter(n => n && L.isList(n.body || '')).length + ' lista).' : '.'));
  });

  function showStore() {
    $('storeNote').textContent = persistent ? 'A listák ebben a böngészőben vannak (localStorage). Telefonra: ⧉ Másolás vagy ⇪ Fájl.'
      : '⚠ Ez a böngésző nem ment (file:// oldal?). Nyisd meg kiszolgálva, vagy mentsd ki: ⇪ Mind ki.';
  }
  showStore();
  if (!lists().length && !hub.notes.length) {
    // a first look: one example list, so the controls are visible at once
    const now = Date.now();
    hub.notes.push({ kind: 'vrg-note', v: 1, id: 'n' + now.toString(36), title: 'Példa: anyaglista', tags: [], created: now, updated: now, device: 'Desktop', dirty: true,
      body: ['- [ ] NYM-J 3x1,5 · 50 m · 180 Ft', '- [ ] Wago 221-413 · 20 db · 85 Ft', '- [ ] Szerelvénydoboz · 6 db', '- [x] Kismegszakító B16 · 2 db · 1890 Ft', '- [ ] Kábelkötegelő · 1 csomag // fekete, 200 mm', '- [ ] Kávé'].join('\n') });
    prefs.open = hub.notes[0].id; persist(); persistPrefs();
  }
  render();
})();
