// MindSpace · Sík: a 2D view of the space, beside the free-floating 3D one. Off until a person switches it on:
// D (remembered in localStorage 'mindspace-sik'), or ?2d / #2d in the address. Keys are ignored while typing.
// The two axes:  left → right = time (when an idea was dropped in, `ido`)
//                top → bottom = lineage (upstream: the ideas it came from, `szulok`; downstream: what came from it)
// Nothing selected: every idea by time across, by generation down (seeds on top, fusions and sprouts below).
// One idea selected (a simple click): it moves to the middle and the view reorganises around it:
//   rows above = its ancestors (1, 2, … steps up), rows below = its descendants, its own row = its context (ideas
//   that share words with it, and its siblings); left = earlier, right = later. Everything unrelated settles small
//   and faint on a time rail along the bottom edge. Switching modes flies every idea between the two layouts.
// The page asks MindSpaceHook.place(o, p, view) for each idea; Sík answers while on (and while flying back).
'use strict';
(function (root) {
  const ROW_MAX = 4;

  // ------------------------------------------------------------ the layout (pure; also used by the tests)
  function ranks(list) {
    const s = list.slice().sort((a, b) => (a.ido || 0) - (b.ido || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return new Map(s.map((o, i) => [o.id, i]));
  }
  function generations(ideas) {
    const by = new Map(ideas.map(o => [o.id, o])), memo = new Map();
    const gen = (o, seen) => {
      if (memo.has(o.id)) return memo.get(o.id);
      if (seen.has(o.id)) return 0;
      seen.add(o.id);
      let d = 0; for (const pid of o.szulok || []) { const p = by.get(pid); if (p) d = Math.max(d, gen(p, seen) + 1); }
      seen.delete(o.id); memo.set(o.id, d); return d;
    };
    for (const o of ideas) gen(o, new Set());
    return memo;
  }
  // focus → { row: Map id → signed row (−n ancestors … 0 context … +n descendants) }
  function lineage(ideas, links, focusId) {
    const by = new Map(ideas.map(o => [o.id, o])), kids = new Map(), row = new Map([[focusId, 0]]);
    for (const o of ideas) for (const pid of o.szulok || []) { if (!kids.has(pid)) kids.set(pid, []); kids.get(pid).push(o.id); }
    const walk = (next, sign) => {
      let front = [focusId];
      for (let d = 1; d <= ROW_MAX && front.length; d++) {
        const nf = [];
        for (const id of front) for (const n of next(id)) if (by.has(n) && !row.has(n)) { row.set(n, sign * d); nf.push(n); }
        front = nf;
      }
    };
    walk(id => (by.get(id) && by.get(id).szulok) || [], -1);
    walk(id => kids.get(id) || [], 1);
    const f = by.get(focusId);
    for (const pid of (f && f.szulok) || []) for (const s of kids.get(pid) || []) if (!row.has(s)) row.set(s, 0);   // siblings
    for (const l of links || []) {                                                                                   // shared words
      const a = l.a && l.a.id, b = l.b && l.b.id;
      if (a === focusId && !row.has(b) && by.has(b)) row.set(b, 0);
      else if (b === focusId && !row.has(a) && by.has(a)) row.set(a, 0);
    }
    return row;
  }
  // → Map id → { x, y, s, z, role: 'focus' | 'up' | 'down' | 'context' | 'rail' | 'gen', row }
  function layout(ideas, links, focusId, W, H, o = {}) {
    const out = new Map(), n = ideas.length; if (!n) return out;
    const cx = o.cx == null ? W / 2 : o.cx, top = o.top == null ? 70 : o.top, bottom = o.bottom == null ? H - 90 : o.bottom;
    const R = ranks(ideas);
    const sOf = rPx => rPx / 78;                                   // the page's radius is (58 + 34·energy)·s ≈ 78·s
    if (!focusId || !ideas.some(x => x.id === focusId)) {
      const G = generations(ideas), rows = Math.max(...G.values()) + 1;
      const mx = Math.min(120, W * .08), span = Math.max(1, W - 2 * mx), step = n > 1 ? span / (n - 1) : 0;
      const rowH = Math.min(150, (bottom - top) / Math.max(1, rows)), y0 = (top + bottom) / 2 - (rows - 1) * rowH / 2;
      const r = Math.max(9, Math.min(34, (n > 1 ? step : 80) * .42, rowH * .32));
      for (const x of ideas) out.set(x.id, { x: n > 1 ? mx + R.get(x.id) * step : W / 2, y: y0 + G.get(x.id) * rowH, s: sOf(r), z: 600, role: 'gen', row: G.get(x.id) });
      return out;
    }
    const row = lineage(ideas, links, focusId), rel = ideas.filter(x => row.has(x.id)), RR = ranks(rel), fr = RR.get(focusId);
    let left = 0, right = 0, up = 0, down = 0;
    for (const x of rel) { const d = RR.get(x.id) - fr; left = Math.max(left, -d); right = Math.max(right, d); const w = row.get(x.id); up = Math.max(up, -w); down = Math.max(down, w); }
    const railY = o.bottom == null ? H - 34 : o.bottom - 18, usable = Math.min(cx - 40, (o.right == null ? W : o.right) - cx - 40);
    const step = Math.min(170, usable / Math.max(1, left, right));
    const mid = (top + railY - 50) / 2, rowH = Math.min(150, (railY - 50 - top) / Math.max(1, up + down));
    const cy = Math.max(top + up * rowH, Math.min(railY - 50 - down * rowH, mid));
    const r = Math.max(12, Math.min(32, step * .4, rowH * .32));
    for (const x of rel) {
      const w = row.get(x.id), focus = x.id === focusId;
      out.set(x.id, { x: cx + (RR.get(x.id) - fr) * step, y: cy + w * rowH, s: sOf(focus ? Math.min(46, r * 1.45) : r), z: focus ? 400 : 500,
        role: focus ? 'focus' : w < 0 ? 'up' : w > 0 ? 'down' : 'context', row: w });
    }
    const rest = ideas.filter(x => !row.has(x.id)), RG = ranks(ideas), mx = 40;
    for (const x of rest) out.set(x.id, { x: mx + (n > 1 ? RG.get(x.id) / (n - 1) : .5) * (W - 2 * mx), y: railY, s: sOf(6), z: 1700, role: 'rail', row: null });
    out.railY = railY;
    return out;
  }

  const api = { layout, lineage, generations, ranks };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }

  // ------------------------------------------------------------ in the page
  const store = v => { try { localStorage.setItem('mindspace-sik', v ? '1' : '0'); } catch (e) { /* this visit only */ } };
  const SW = window.MindSpace && window.MindSpace.switches;   // the switchboard and D are the same switch
  let on = false, blend = 0, last = 0, L = null, sig = '', frameAt = -1, view = null, lastFocus = null;
  const cur = new Map();
  const ease = k => 1 - Math.pow(1 - k, 3);

  function plan(v) {
    const lap = document.getElementById('lap'), open = lap && lap.classList.contains('nyitva');
    const right = open ? lap.getBoundingClientRect().left - 16 : v.W;
    const focus = v.kijelolt ? v.kijelolt.id : null;
    let s = [v.ideas.length, v.ideas.map(o => o.id + (o.szulok || []).join('')).join(','), (v.links || []).length, focus, v.W, v.H, Math.round(right)].join('|');
    const hd = document.querySelector('header'), dk = document.getElementById('dokk');
    const top = hd ? hd.getBoundingClientRect().bottom + 40 : 70, bottom = dk ? dk.getBoundingClientRect().top - 24 : v.H - 90;
    s += '|' + Math.round(top) + '|' + Math.round(bottom);
    if (s !== sig) { sig = s; L = layout(v.ideas, v.links, focus, v.W, v.H, { cx: Math.min(v.W / 2, right / 2 + 20), right, top, bottom }); }
    lastFocus = focus;
  }
  function place(o, p, v) {
    if (!on && blend <= 0) return null;
    if (v.now !== frameAt) {
      const dt = Math.min(.1, Math.max(0, (v.now - (last || v.now)) / 1000)); last = v.now; frameAt = v.now; view = v;
      blend = Math.max(0, Math.min(1, blend + (on ? dt : -dt) / .7));
      if (on) plan(v);
      if (!on && blend <= 0) { cur.clear(); return null; }
    }
    const t = on ? (L && L.get(o.id)) : null;
    let c = cur.get(o.id);
    if (!c) { c = p ? { x: p.x, y: p.y, s: p.s, z: p.z } : t ? { ...t } : null; if (!c) return null; cur.set(o.id, c); }
    const goal = t || p; if (!goal) return null;
    const dt = Math.min(.1, 1 / 60), k = 1 - Math.exp(-dt * (on ? 7 : 9));
    c.x += (goal.x - c.x) * k; c.y += (goal.y - c.y) * k; c.s += (goal.s - c.s) * k; c.z += (goal.z - c.z) * k;
    if (!on && p) { const b = ease(blend); return { x: p.x + (c.x - p.x) * b, y: p.y + (c.y - p.y) * b, s: p.s + (c.s - p.s) * b, z: p.z + (c.z - p.z) * b }; }
    return { x: c.x, y: c.y, s: c.s, z: c.z };
  }

  // the guides: two axes through the focus (or the generation rows), four words, a time rail
  function back(ctx) {
    if (blend <= 0.02 || !L) return;
    const g = ctx.g, a = ease(blend), hex = window.MindSpaceHex && window.MindSpaceHex.isOn && window.MindSpaceHex.isOn();
    const ink = hex ? '233,231,226' : '214,206,255', W = ctx.W, H = ctx.H;
    g.save(); g.globalCompositeOperation = 'source-over'; g.lineWidth = 1;
    g.font = (hex ? '500 11px "Barlow Condensed",' : '600 10.5px Syne,') + 'system-ui,sans-serif'; g.textBaseline = 'middle';
    const word = (s, x, y, al) => { g.globalAlpha = a * al; g.fillStyle = `rgb(${ink})`; g.fillText(s.toUpperCase().split('').join(hex ? '\u200a' : '\u2009'), x, y); };
    const f = lastFocus && cur.get(lastFocus);
    if (f && L.get(lastFocus)) {
      const rows = [...L.values()].filter(v => v.row != null).map(v => v.row), up = Math.min(0, ...rows), down = Math.max(0, ...rows);
      const rowH = (() => { const r = [...L.values()].find(v => v.row === 1 || v.row === -1); return r ? Math.abs(r.y - L.get(lastFocus).y) : 120; })();
      g.strokeStyle = `rgba(${ink},${.16 * a})`;
      g.setLineDash([2, 6]); g.beginPath(); g.moveTo(40, f.y); g.lineTo(W - 40, f.y); g.moveTo(f.x, f.y + up * rowH - 40); g.lineTo(f.x, f.y + down * rowH + 40); g.stroke(); g.setLineDash([]);
      for (let w = up; w <= down; w++) if (w) { g.strokeStyle = `rgba(${ink},${.05 * a})`; g.beginPath(); g.moveTo(60, f.y + w * rowH); g.lineTo(W - 60, f.y + w * rowH); g.stroke(); }
      g.textAlign = 'left'; word('← korábban', 48, f.y - 12, .5); g.textAlign = 'right'; word('később →', W - 48, f.y - 12, .5);
      g.textAlign = 'center'; if (up < 0) word('↑ előzmény', f.x, f.y + up * rowH - 52, .5); if (down > 0) word('↓ következmény', f.x, f.y + down * rowH + 52, .5);
      g.strokeStyle = `rgba(${ink},${.1 * a})`; g.beginPath(); g.moveTo(40, L.railY); g.lineTo(W - 40, L.railY); g.stroke();
    } else {
      g.strokeStyle = `rgba(${ink},${.12 * a})`; g.setLineDash([2, 6]);
      const ys = [...new Set([...L.values()].map(v => Math.round(v.y)))].sort((p, q) => p - q);
      ys.forEach((y, i) => { g.beginPath(); g.moveTo(40, y); g.lineTo(W - 40, y); g.stroke(); g.textAlign = 'left'; word(i ? i + '. nemzedék' : 'magok', 44, y - 14, .4); });
      g.setLineDash([]); g.textAlign = 'right'; if (ys.length) word('idő →', W - 44, ys[0] - 14, .4);
    }
    g.restore();
  }

  function setOn(v, quiet, by) { on = !!v; if (!quiet) store(on); if (SW && by === 'person') SW.set('gizmo.sik', on, { by }); if (on) { sig = ''; last = 0; } }
  window.MindSpaceSik = { on: () => setOn(true), off: () => setOn(false), toggle: () => setOn(!on), isOn: () => on, layout, lineage, stats: () => ({ on, blend, placed: cur.size }) };
  if (window.MindSpaceHooks) window.MindSpaceHooks.add('sik', { place, back, order: 5 });
  addEventListener('keydown', e => {
    const tg = e.target, typing = tg && (tg.tagName === 'TEXTAREA' || tg.tagName === 'INPUT' || tg.isContentEditable);
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'd' || e.key === 'D') setOn(!on, false, 'person');
  });
  let saved = null; try { saved = localStorage.getItem('mindspace-sik'); } catch (e) { /* none */ }
  if (saved === '1' || (SW && SW.isOn('gizmo.sik')) || /[?&#]2d\b/i.test(location.search + location.hash)) setOn(true, true);
  if (SW) SW.on(id => { if (id !== 'gizmo.sik' && id !== '*') return; const v = SW.isOn('gizmo.sik'); if (v !== on) setOn(v, false, 'sync'); });
})(typeof globalThis !== 'undefined' ? globalThis : this);
