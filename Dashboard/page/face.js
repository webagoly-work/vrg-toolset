// face.js — the 1×1 window face on the Lapok (WP-67; the pure rules are shell/lib/face.js, window.VRGFaceLib).
// A window that shows its face covers its body with a dark card: the window's name, one sentence, and what is moving (a working pulse,
// counters, a progress bar where a real percentage exists, a small activity graph). Panes drawn in the page (terminal, mail, …) stay live
// under a dimmed, blurred layer; native views (web tabs, in-shell apps, the Kezdőlap) are hidden by the frame (frame.js reportBounds) and
// their still, captured by main (layout.snapshot, also while hidden), sits under the dark layer instead, refreshed every SNAP_MS.
//   const face = VRGFace.create({ vrg, instOf(id), catalogOf(win), titleOf(win), noteOf(win), iconOf(win), onOpen(id) })
//   face.paint(rec, win, on) · face.drop(id) · face.info(id) (for the probe)
(function () {
  'use strict';
  const FL = window.VRGFaceLib;
  const TICK_MS = 2000, SNAP_MS = 30000, PCT_MS = 6000;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const SVG = 'http://www.w3.org/2000/svg';

  function create({ vrg, instOf, catalogOf, titleOf, noteOf, iconOf, onOpen }) {
    const wins = new Map();                    // win id → { rec, win, on, face, parts, series, snapAt, snapping, views }
    const term = new Map();                    // term session id → { title, bytes, pct, pctAt }
    const jobsByView = new Map();              // web view id → { done, total, hu } of a running download
    const T = id => { let t = term.get(id); if (!t) term.set(id, t = { title: '', bytes: 0, pct: null, pctAt: 0 }); return t; };
    try {
      if (vrg && vrg.on) {
        vrg.on('term', 'data', m => { if (!m || typeof m.term !== 'string' || typeof m.data !== 'string') return; const t = T(m.term); t.bytes += m.data.length;
          const p = FL.percentIn(m.data); if (p !== null) { const now = Date.now(); t.rising = FL.rising(t.pct, t.pctAt, p, now, PCT_MS); t.pct = p; t.pctAt = now; } });
        vrg.on('term', 'title', m => { if (m && typeof m.term === 'string' && typeof m.title === 'string') T(m.term).title = m.title.slice(0, 200); });
        vrg.on('term', 'exit', m => { if (m && m.term) term.delete(m.term); });
        vrg.on('jobs', 'update', m => {
          if (!m || typeof m.view !== 'string') return;
          if (m.state === 'running' && m.total > 0) jobsByView.set(m.view, { done: m.done || 0, total: m.total, hu: m.hu || '' }); else jobsByView.delete(m.view);
        });
      }
    } catch (e) {}

    // ---- what a pane says about itself (read from its instance; no pane needs to know about faces)
    function infoOf(w, inst) {
      const o = { line: '', busy: false, counters: [], progress: null, level: 0 };
      if (!inst) return o;
      try {
        if (w.kind === 'term') {
          const t = inst.id ? T(inst.id) : null;
          const tt = FL.termTitle(t && t.title);
          const claude = /^claude-([ab])$/.exec(inst.prof || (w.state && w.state.prof) || '');
          o.line = tt.line ? (claude ? 'Claude ' + claude[1].toUpperCase() + ' · ' : '') + tt.line : (claude ? 'Claude Code, ' + claude[1].toUpperCase() + ' fiók.' : '');
          o.level = t ? t.bytes : 0;
          if (t) t.bytes = 0;
          o.busy = tt.busy || o.level > 400;
          if (t && t.rising && t.pct !== null && Date.now() - t.pctAt < PCT_MS && t.pct < 100) o.progress = { v: t.pct / 100, hu: Math.round(t.pct) + '%' };
        } else if (w.kind === 'web' && typeof inst.cur === 'function') {
          const c = inst.cur() || {};
          let host = ''; try { host = c.url ? new URL(c.url).host : ''; } catch (e) {}
          o.line = [c.title, host].filter(Boolean).join(' — ');
          o.busy = !!c.loading;
          const n = Array.isArray(inst.tabs) ? inst.tabs.length : 0;
          if (n > 1) o.counters.push({ n, hu: 'fül' });
          for (const t of inst.tabs || []) { const j = jobsByView.get(t.view); if (j) { o.progress = { v: Math.min(1, j.done / j.total), hu: j.hu || 'Letöltés' }; o.busy = true; break; } }
        } else if (w.kind === 'chat') {
          const th = inst.threads instanceof Map ? [...inst.threads.values()] : [];
          o.busy = th.some(t => t.running);
          o.line = (inst.cur && inst.cur.title) || '';
        } else if (w.kind === 'controller') {
          o.busy = !!inst.busy;
        } else if (w.kind === 'feed') {
          o.busy = !!(inst.running && inst.running.size);
        } else if (w.kind === 'mail') {
          const n = inst.list ? inst.list.querySelectorAll('[data-unread="1"]').length : 0;
          o.counters.push({ n, hu: 'olvasatlan' });
        } else if (w.kind === 'sessions') {
          const rows = Array.isArray(inst.rows) ? inst.rows : [];
          o.counters.push({ n: rows.filter(r => r && r.live).length, hu: 'élő' }, { n: rows.length, hu: 'munkamenet' });
          o.busy = !!inst.busy;
        } else if (w.kind === 'note' && inst.root) {
          const q = sel => inst.root.querySelector(sel);
          const title = q('[data-role="note-title"]'), text = q('[data-role="note-text"]');
          const first = text ? (text.value.split('\n').find(l => l.trim()) || '') : '';
          o.line = [title && title.value.trim(), first.trim()].filter(Boolean).join(' — ');
        } else if (w.kind === 'stack') {
          o.counters.push({ n: inst.items instanceof Map ? inst.items.size : 0, hu: 'csomópont' });
          if (inst.note) o.line = inst.note;
        }
      } catch (e) {}
      if (!o.level && o.busy) o.level = 1;
      o.counters = FL.counters(o.counters);
      return o;
    }

    // ---- the card
    function build(id) {
      const face = el('div'); face.dataset.role = 'sh-face'; face.tabIndex = 0;
      face.title = 'Kattintás: teljes méret · Esc: vissza / Click: full size · Esc: back';
      const bg = el('div', 'bg'), card = el('div', 'card');
      const nm = el('div', 'nm'), ic = el('i', 'ic'), b = el('b'), pulse = el('span', 'pulse');
      pulse.title = 'Dolgozik / Working';
      nm.append(ic, b, pulse);
      const ln = el('div', 'ln'), ct = el('div', 'ct');
      const pg = el('div', 'pg'), bar = el('i'), pgl = el('span');
      pg.append(bar, pgl);
      const sv = document.createElementNS(SVG, 'svg'); sv.setAttribute('class', 'sp'); sv.setAttribute('viewBox', '0 0 120 24'); sv.setAttribute('preserveAspectRatio', 'none');
      const path = document.createElementNS(SVG, 'path'); sv.append(path);
      card.append(nm, ln, ct, pg, sv);
      face.append(bg, card);
      const open = e => { e.preventDefault(); e.stopPropagation(); onOpen(id); };
      face.addEventListener('click', open);
      face.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') open(e); });
      face.addEventListener('pointerdown', e => e.stopPropagation());   // not a drag, not a focus grab of the pane under it
      return { face, parts: { bg, ic, b, pulse, ln, ct, pg, bar, pgl, sv, path } };
    }
    // a pane mounts its native view after the first paint (an app loads asynchronously): look again each time, and fetch the still at once
    function findViews(s) {
      const v = [...s.rec.body.querySelectorAll('[data-view]')].map(e => e.dataset.view).filter(Boolean);
      const isNew = v.length && !s.views.length;
      s.views = v;
      s.rec.el.dataset.faceNative = v.length ? '1' : '';
      return isNew;
    }
    function draw(s) {
      if (findViews(s)) snap(s, true);
      const { win: w, parts: p } = s;
      const inst = instOf(w.id);
      const info = infoOf(w, inst);
      s.series = FL.push(s.series, info.level);
      const cat = catalogOf(w);
      p.ic.textContent = iconOf(w);
      p.b.textContent = titleOf(w);
      p.ln.textContent = FL.sentence({ note: noteOf(w), line: info.line, catalog: cat ? (cat.hint || cat.qualifier) : '', kind: w.kind });
      p.pulse.hidden = !info.busy;
      s.face.dataset.busy = info.busy ? '1' : '';
      p.ct.replaceChildren(...info.counters.map(c => { const chip = el('span', 'chip'); chip.append(el('b', '', String(c.n)), ' ' + c.hu); return chip; }));
      p.ct.hidden = !info.counters.length;
      p.pg.hidden = !info.progress;
      if (info.progress) { p.bar.style.width = (100 * info.progress.v).toFixed(1) + '%'; p.pgl.textContent = info.progress.hu; }
      const d = FL.spark(s.series, 120, 24);
      p.sv.style.display = d ? '' : 'none';
      p.path.setAttribute('d', d);
      s.last = info;
    }
    // native views: their current still, captured by main (also while the view is hidden); a page pane needs none (it stays live under the blur)
    async function snap(s, force) {
      if (!s.views.length || s.snapping || (!force && Date.now() - s.snapAt < SNAP_MS) || !vrg || !vrg.call) return;
      s.snapping = true;
      try {
        const r = await vrg.call('layout', 'snapshot', { viewId: s.views[0] });
        const ok = r && typeof r.img === 'string' && /^data:image\/(jpeg|png);base64,/.test(r.img);
        if (ok) s.parts.bg.style.backgroundImage = 'url("' + r.img + '")';
        s.snapAt = ok ? Date.now() : Date.now() - SNAP_MS + 4000;          // a page still loading gives nothing yet: try again in a few seconds
      } catch (e) {} finally { s.snapping = false; }
    }

    function paint(rec, w, on) {
      let s = wins.get(w.id);
      if (!on) {
        if (s && s.on) {
          s.on = false; s.face.hidden = true;
          // the window shows its page again: once the view is on screen, a full-size still goes into main's keep for the next face
          if (s.views.length && vrg && vrg.call) setTimeout(() => { if (!s.on) vrg.call('layout', 'snapshot', { viewId: s.views[0] }).then(r => { if (r && r.img) { s.parts.bg.style.backgroundImage = 'url("' + r.img + '")'; s.snapAt = Date.now(); } }).catch(() => {}); }, 1500);
        }
        rec.el.dataset.face = '';
        return;
      }
      if (!s) {
        const b = build(w.id);
        s = { rec, face: b.face, parts: b.parts, series: [], snapAt: 0, snapping: false, views: [], on: false };
        // the pane's native view mounts a moment later (or after a kind change): notice it at once, not at the next tick
        s.mo = new MutationObserver(() => { if (s.on && findViews(s)) snap(s, true); });
        s.mo.observe(rec.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-view'] });
        wins.set(w.id, s);
      }
      s.rec = rec; s.win = w;
      if (s.face.parentNode !== rec.body) rec.body.append(s.face);
      rec.el.dataset.face = '1';
      const was = s.on;
      s.on = true; s.face.hidden = false;
      draw(s);
      snap(s, !was);
    }
    function drop(id) { const s = wins.get(id); if (s) { if (s.mo) s.mo.disconnect(); s.face.remove(); wins.delete(id); } }
    function tick(force) {
      if (document.hidden && !force) return;                            // nothing to draw while the Asztal is not seen (the probe forces it)
      for (const s of wins.values()) if (s.on && s.rec && !s.rec.el.hidden) { draw(s); snap(s, false); }
    }
    setInterval(tick, TICK_MS);
    return {
      paint, drop, tick,
      info: id => { const s = wins.get(id); if (!s) return null; const i = instOf(id); const t = i && i.id ? term.get(i.id) : null;
        return { on: s.on, hidden: !!(s.rec && s.rec.el.hidden), views: s.views, series: s.series.slice(), last: s.last || null, snap: !!s.parts.bg.style.backgroundImage, term: t ? { title: t.title, pct: t.pct, rising: !!t.rising } : null }; },
    };
  }
  window.VRGFace = { create };
})();
