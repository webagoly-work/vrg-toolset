// builder.js: the edit mode (Szerkesztés, key E): rooms are dragged, stretched, added, renamed and removed; plan.js decides what works.
// Every change is kept in this browser at once and can be taken back; the plan can be written to a file and read from one.
(function (root) {
  'use strict';
  const VF = root.VF = root.VF || {}, K = VF.kit;
  (VF.late = VF.late || []).push(app => {
    const { S, V, store } = app, base = S.layout, $ = r => document.querySelector('[data-role="' + r + '"]'), stage = $('stage'), panel = $('edit'), key = document.querySelector('[data-do="edit"]');
    const make = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    let P = VF.plan.createPlan(base, store.get('plan', null)), on = false, pick = '', drag = null, note = P.refused ? 'A korábban mentett alaprajz ehhez a változathoz nem illik (' + P.refused + '), ezért az eredeti látszik.' : '', bad = false;
    const FOCUS = { read: 'olvasás', desk: 'írás', run: 'futtatás, tesztek', comm: 'egyeztetés' };
    function apply(save = true) { S.setLayout(P.layout); V.setLayout(P.layout); if (save) store.set('plan', P.own ? P.layout : null); if (pick && !P.room(pick)) pick = ''; V.sel.room = pick; if (app.snap.sessions.length) app.take(app.snap); else app.chrome(); show(); app.wake(); }
    function say(why, good) { note = why || good || ''; bad = !!why; if (!why) apply(); else show(); return !why; }
    if (P.own) { S.setLayout(P.layout); V.setLayout(P.layout); }

    // ---------------------------------------------------------------- the panel
    function button(text, title, f, off) { const b = make('button', '', text); b.type = 'button'; b.title = title; b.disabled = !!off; b.addEventListener('click', f); return b; }
    function field(label, el) { const l = make('label', 'field'); l.append(make('span', '', label), el); return l; }
    function places(value) { const s = make('select'); for (const [label, list] of [['Divíziók', base.divisions], ['Különleges terek', base.areas]]) { const g = make('optgroup'); g.label = label; for (const a of list) g.appendChild(new Option(a.hu, a.id)); s.appendChild(g); } s.value = value; return s; }
    function show() {
      panel.hidden = !on; key.setAttribute('aria-pressed', String(on)); if (!on) return; const had = panel.contains(document.activeElement) ? document.activeElement.dataset.id : ''; panel.textContent = ''; const r = P.room(pick), idd = (e, id) => { e.dataset.id = id; return e; };
      panel.append(make('h2', '', 'Szerkesztés')); const top = make('div', 'row'); top.append(idd(button('Vissza', 'Az utolsó változtatás visszavonása (Ctrl+Z)', () => { if (P.undo()) say('', 'Visszavonva.'); }, !P.canUndo), 'undo'), idd(button('Újra', 'A visszavont változtatás ismét (Ctrl+Y)', () => { if (P.redo()) say('', 'Újra megtéve.'); }, !P.canRedo), 'redo')); panel.append(top);
      if (r && !P.fixed(pick)) {
        const box = make('fieldset'), lim = P.limits(r); box.append(make('legend', '', r.hu)); const name = idd(make('input'), 'name'); name.type = 'text'; name.maxLength = 40; name.value = r.hu; name.addEventListener('change', () => say(P.set(pick, { hu: name.value }), 'Átnevezve.')); box.append(field('Név', name));
        const place = idd(places(r.div || r.area), 'place'); place.addEventListener('change', () => say(P.set(pick, { place: place.value }), 'Más helyhez tartozik.')); box.append(field('Hova tartozik', place)); const focus = idd(make('select'), 'focus'); for (const k in FOCUS) focus.append(new Option(FOCUS[k], k)); focus.value = r.focus || 'desk'; focus.addEventListener('change', () => say(P.set(pick, { focus: focus.value }), 'Másra való.')); box.append(field('Mire való', focus));
        for (const [k, label] of [['w', 'Szélesség'], ['h', 'Magasság']]) { const i = idd(make('input'), k); i.type = 'number'; i.step = 2; i.min = lim[k][0]; i.max = lim[k][1]; i.value = r[k]; i.addEventListener('change', () => say(P.resize(pick, k === 'w' ? Number(i.value) : r.w, k === 'h' ? Number(i.value) : r.h), 'Átméretezve.')); box.append(field(label + ' (' + lim[k].join('–') + ')', i)); }
        box.append(idd(button('Szoba törlése', 'Törlés (Delete)', () => gone()), 'del')); panel.append(box);
      } else panel.append(make('p', '', r ? r.hu + ': szerkezeti rész, nem mozdítható.' : 'Húzz egy szobát máshová, vagy a külső szélét, tetejét fogva méretezd. A szomszédok helyet adnak.'));
      const add = make('div', 'row'), kind = idd(make('select'), 'kind'); kind.setAttribute('aria-label', 'Új szoba berendezése'); for (const k of P.kinds()) kind.append(new Option(k.hu.replace(/ \d+$/, ''), k.kind)); if (show.kind) kind.value = show.kind; kind.addEventListener('change', () => { show.kind = kind.value; }); add.append(kind, idd(button('Új szoba', 'Ilyen berendezésű szoba az első szabad helyre', () => { const a = P.add(kind.value); show.kind = kind.value; if (a.id) pick = a.id; if (say(a.why, 'Új szoba készült.')) app.goTo(a.id); }), 'add')); panel.append(add);
      const file = make('div', 'row'), input = make('input'); input.type = 'file'; input.accept = '.json,application/json'; input.hidden = true; input.addEventListener('change', () => { const f = input.files[0]; if (!f) return; if (f.size > 1e6) { say('túl nagy fájl'); return; } f.text().then(t => say(P.load(t), 'Betöltve: ' + f.name)); });
      file.append(idd(button('Fájlba', 'Az alaprajz mentése fájlba', save), 'save'), idd(button('Fájlból', 'Alaprajz betöltése fájlból', () => input.click()), 'open'), idd(button('Eredeti', 'Vissza az eredeti alaprajzhoz (visszavonható)', () => { P.reset(); pick = ''; say('', 'Az eredeti alaprajz.'); }, !P.own), 'reset'), input); panel.append(file);
      const m = make('p', bad ? 'no' : ''); m.setAttribute('role', 'status'); m.textContent = note ? (bad ? 'Nem lehet: ' : '') + note : P.own ? 'Saját alaprajz, ebben a böngészőben őrizve.' : 'Az eredeti alaprajz.'; panel.append(m);
      if (had) { const e = panel.querySelector('[data-id="' + had + '"]'); if (e && !e.disabled) e.focus({ preventScroll: true }); }
    }
    function save() { const a = make('a'), url = URL.createObjectURL(new Blob([P.text()], { type: 'application/json' })); a.href = url; a.download = 'vrg-letesitmeny-alaprajz.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); note = 'Fájlba mentve: ' + a.download; bad = false; show(); }
    function gone() { if (!pick) return; const id = pick, name = P.room(id).hu; say(P.remove(id), name + ' törölve. Ctrl+Z visszahozza.'); }
    function toggle(v) { if (v === on) return; const all = Math.abs(V.cam.z - V.whole().z) < .02; on = v; drag = null; if (on) app.service(false); else note = ''; bad = false; pick = ''; app.pick({}); show(); V.inset = on && V.W > 900 ? { left: panel.offsetWidth + 12 } : {}; if (all) app.whole(); stage.style.cursor = ''; app.wake(); }
    key.addEventListener('click', () => toggle(!on));

    // ---------------------------------------------------------------- the pointer, before the page's own handlers
    const at = e => { const b = stage.getBoundingClientRect(); return V.toWorld(e.clientX - b.left, e.clientY - b.top); }, mine = e => on && !e.target.closest('.corner,.legend,.lines,.empty');
    function grip(w) { const reach = 7 / V.cam.z, l = P.layout.rooms; for (const r of l) { if (P.fixed(r.id)) continue; const out = P.sideOf(r.id) === 'left' ? r.x : r.x + r.w, inY = w.y < r.y && w.y > r.y - r.h; if (inY && Math.abs(w.x - out) < reach) return { id: r.id, how: 'w' }; if (w.x > r.x && w.x < r.x + r.w && Math.abs(w.y - r.y + r.h) < reach) return { id: r.id, how: 'h' }; } const r = l.filter(q => w.x > q.x && w.x < q.x + q.w && w.y < q.y && w.y > q.y - q.h).sort((a, b) => (b.inside ? 1 : 0) - (a.inside ? 1 : 0))[0]; return r ? { id: r.id, how: 'move' } : null; }
    stage.addEventListener('pointerdown', e => { if (!mine(e) || e.button) return; const w = at(e), g = grip(w), was = pick; note = ''; bad = false; pick = g ? g.id : '';
      // structure and soil can not be moved: there the pointer moves the picture, as always
      if (!g || P.fixed(pick)) { if (pick !== was) show(); return; }
      e.stopImmediatePropagation(); e.preventDefault(); stage.focus({ preventScroll: true }); V.sel.sid = ''; V.sel.room = pick; drag = { ...g, w0: w, now: w, far: false, r: P.room(pick) }; stage.setPointerCapture(e.pointerId); $('tip').hidden = true; app.chrome(); show(); app.wake(); }, true);
    stage.addEventListener('pointermove', e => { if (!on) return; const w = at(e); if (!drag) { if (!mine(e)) { stage.style.cursor = ''; return; } const g = grip(w); stage.style.cursor = !g || P.fixed(g.id) ? '' : g.how === 'w' ? 'ew-resize' : g.how === 'h' ? 'ns-resize' : 'move'; return; } e.stopImmediatePropagation(); drag.now = w; if (Math.hypot(w.x - drag.w0.x, w.y - drag.w0.y) * V.cam.z > 4) drag.far = true; app.wake(); }, true);
    const size = d => { const lim = P.limits(d.r), dx = d.now.x - d.w0.x, dy = d.now.y - d.w0.y, c = (v, [a, b]) => Math.max(a, Math.min(b, Math.round(v / 2) * 2)); return d.how === 'w' ? [c(d.r.w + (P.sideOf(d.id) === 'left' ? -dx : dx), lim.w), d.r.h] : [d.r.w, c(d.r.h - dy, lim.h)]; };
    const land = d => P.target(d.id, d.r.x + d.r.w / 2 + d.now.x - d.w0.x, d.r.y + d.now.y - d.w0.y);
    stage.addEventListener('pointerup', e => { if (!drag) return; e.stopImmediatePropagation(); const d = drag; drag = null; if (d.far) { if (d.how === 'move') { const t = land(d); say(t ? P.move(d.id, t.y, t.side, t.index) : 'a liftek között szerkezet áll, oda nem tehető', 'Áthelyezve.'); } else say(P.resize(d.id, ...size(d)), 'Átméretezve.'); } app.wake(); }, true);
    stage.addEventListener('pointercancel', () => { drag = null; app.wake(); }, true);
    stage.addEventListener('dblclick', e => { if (mine(e)) e.stopImmediatePropagation(); }, true);
    // ---------------------------------------------------------------- the keys
    document.addEventListener('keydown', e => {
      const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName); if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'e') { toggle(!on); e.preventDefault(); return; } if (!on || typing || e.target.getAttribute('role') === 'separator') return; const k = e.key.toLowerCase(), r = P.room(pick); let hit = true;
      if ((e.ctrlKey || e.metaKey) && k === 'z' && !e.shiftKey) { if (P.undo()) say('', 'Visszavonva.'); } else if ((e.ctrlKey || e.metaKey) && (k === 'y' || k === 'z')) { if (P.redo()) say('', 'Újra megtéve.'); }
      else if (e.key === 'Escape') { if (drag) drag = null; else if (pick) { pick = ''; app.pick({}); show(); } else toggle(false); app.wake(); } else if (r && !P.fixed(pick) && (e.key === 'Delete' || e.key === 'Backspace')) gone();
      else if (r && !P.fixed(pick) && /^Arrow/.test(e.key) && !e.ctrlKey) { const side = P.sideOf(pick), list = VF.plan.wing(P.layout, r.y, side), i = list.findIndex(q => q.id === pick), lv = P.layout.levels, out = side === 'left' ? 'ArrowLeft' : 'ArrowRight'; if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { const y = lv[lv.indexOf(r.y) + (e.key === 'ArrowUp' ? -1 : 1)]; say(y == null ? 'nincs több szint' : P.move(pick, y, side, i), 'Áthelyezve.'); } else if (e.shiftKey) say(P.resize(pick, r.w + (e.key === out ? 6 : -6), r.h), 'Átméretezve.'); else if (!i && e.key !== out) say(P.move(pick, r.y, side === 'left' ? 'right' : 'left', 0), 'Áthelyezve a másik szárnyra.'); else say(P.move(pick, r.y, side, i + (e.key === out ? 1 : -1)), 'Áthelyezve.'); }
      else hit = false; if (hit) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);

    // ---------------------------------------------------------------- the marks over the picture
    V.hooks.over.push((g, C) => {
      if (!on) return; const z = V.cam.z, px = 1 / z; g.save(); g.setLineDash([5 * px, 4 * px]); g.lineWidth = px; g.strokeStyle = K.a(C.ink, .3); for (const y of P.layout.levels) { g.beginPath(); g.moveTo(-200, y); g.lineTo(2500, y); g.stroke(); } g.setLineDash([]);
      for (const r of P.layout.rooms) if (!P.fixed(r.id)) { const out = P.sideOf(r.id) === 'left' ? r.x : r.x + r.w; g.fillStyle = K.a(C.ink, r.id === pick ? 1 : .55); g.fillRect(out - 2 * px, r.y - r.h / 2 - 9 * px, 4 * px, 18 * px); g.fillRect(r.x + r.w / 2 - 9 * px, r.y - r.h - 2 * px, 18 * px, 4 * px); }
      const d = drag; if (d && d.far) {
        const label = (t, x, y, no) => { g.font = '600 ' + 13 * px + 'px ' + VF.view.FONT; const w = g.measureText(t).width + 12 * px; g.fillStyle = C.plate; g.fillRect(x - w / 2, y - 20 * px, w, 18 * px); g.fillStyle = no ? C.fail : C.ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(t, x, y - 7 * px); };
        if (d.how === 'move') { const x = d.r.x + d.now.x - d.w0.x, y = d.r.y + d.now.y - d.w0.y, t = land(d); g.fillStyle = K.a(C.ink, .16); g.fillRect(x, y - d.r.h, d.r.w, d.r.h); g.strokeStyle = t ? C.ink : C.fail; g.lineWidth = 1.6 * px; g.strokeRect(x, y - d.r.h, d.r.w, d.r.h); label(t ? d.r.hu : 'ide nem tehető', x + d.r.w / 2, y - d.r.h, !t); if (t) { const h = Math.min(d.r.h, P.maxH(t.y)); g.fillStyle = C.ink; g.fillRect(t.x - 2.5 * px, t.y - h, 5 * px, h); g.beginPath(); g.moveTo(t.x - 8 * px, t.y - h - 9 * px); g.lineTo(t.x + 8 * px, t.y - h - 9 * px); g.lineTo(t.x, t.y - h); g.fill(); } }
        else { const [w, h] = size(d), x = P.sideOf(d.id) === 'left' ? d.r.x + d.r.w - w : d.r.x; g.strokeStyle = C.ink; g.lineWidth = 1.8 * px; g.strokeRect(x, d.r.y - h, w, h); label(w + ' × ' + h, x + w / 2, d.r.y - h); }
      } g.restore();
    });
    app.builder = { toggle, get on() { return on; }, get plan() { return P; }, get drag() { return drag; }, apply, get pick() { return pick; }, set pick(v) { pick = v; app.pick({ room: v }); show(); } };
  });
})(typeof self !== 'undefined' ? self : this);
