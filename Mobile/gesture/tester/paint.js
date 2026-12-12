// Kézjel teszter · Rajz (WP M76): a drawing layer that keeps what you draw (the Szókincs tab only recognises a shape
// and forgets the ink). The pen is a choice of parallel methods, each with its own lamp:
//   pinch   thumb on the index tip; how firmly = pressure (line width)
//   plane   the index pushed forward through a "paper" depth set once (Papír itt); the deeper, the firmer
//   tap     the thumb tapped on the side of the index toggles the pen, so the index draws undisturbed
//   mod     the other hand pinched (Két kéz): one hand holds the pen down, the other draws
// The point is the index tip (where the finger is on the stage) or the chosen cursor (relative, for the desk).
// A string stabiliser (lazy brush) smooths the line; the finished stroke can snap to a clean line, circle, square,
// triangle or tick. Tools without touching the phone: a wrist flick left = undo, right = redo, grab and throw =
// clear (it can be undone), the knob / the film dial = the brush size, the other hand's finger count = the colour and
// its fist = the eraser. Export as PNG or SVG.
{
  'use strict';
  const A = window.__kezjelTester, { T, mods, bus, K } = A, $ = (id) => document.getElementById(id), esc = A.esc, clamp = A.clamp;
  const td = (key, label, def, min, max, step, unit) => T.def(key, { group: 'Rajz', label, def, min, max, step, unit: unit || '' });
  td('paint.on', 'Csippentés: toll le', 0.28, 0.12, 0.5, 0.01, '× tenyér');
  td('paint.off', 'Csippentés: toll fel', 0.42, 0.2, 0.7, 0.01, '× tenyér');
  td('paint.plane', 'Papírsík: mélység', 0.07, 0.02, 0.25, 0.005, 'log');
  td('paint.tap', 'Hüvelyk az oldalán', 0.38, 0.15, 0.7, 0.01, '× tenyér');
  td('paint.settle', 'Toll le: várakozás a tinta előtt', 90, 0, 300, 10, 'ms');
  td('paint.min', 'Legrövidebb vonás', 0.02, 0.005, 0.1, 0.005, 'képsz.');
    td('paint.line', 'Egyenes: egyenesség', 0.95, 0.8, 0.995, 0.005);
  mods.def('paint', { label: 'Rajzmód', desc: 'megmaradó rajz a színpadon: toll le csippentéssel, papírsíkkal, hüvelykkoppintással vagy a másik kézzel; simítás, igazítás, export', group: 'Felismerők' });
  const cfg = () => A.cfg();
  const DEF = { pen: 'pinch', pos: 'tip', size: 4, color: 0, tool: 'pen', stab: 0.5, snap: true, dial: true, show: true, everywhere: false };
  cfg().paint = Object.assign({}, DEF, cfg().paint || {});
  const P_ = () => cfg().paint;
  const PAL = ['#f2f2ef', '#d4b48f', '#a9bad3', '#9fc8a6', '#e39d93', '#bdb4d8'];
  const PENS = [
    { id: 'pinch', name: 'Csippentés', desc: 'hüvelyk a mutató hegyén; minél szorosabb, annál vastagabb' },
    { id: 'plane', name: 'Papírsík', desc: 'a mutató előretolva egy egyszer beállított mélység mögé (Papír itt)' },
    { id: 'tap', name: 'Hüvelykkoppintás', desc: 'a hüvelyk a mutató oldalára koppint: toll le / fel, a mutató közben nyugodtan rajzol' },
    { id: 'mod', name: 'A másik kéz', desc: 'a másik kéz csippent = toll le (Két kéz kell hozzá)' },
  ];
  // the ink is for the Rajz tab: it runs there, in a training pack, in a replay, or everywhere if asked (Mindenhol)
  let packOn = false;
  bus.on((e) => { if (e.key === 'sys:packs') packOn = !!(e.detail && e.detail.on); });
  const on = () => mods.on('paint') && (P_().everywhere || packOn || A.headless() || $('p-paint').classList.contains('on'));

  // ---- state: strokes live in the picture's coordinates (0..1, as the tracker gives them), so they stay on the hand
  const st = { strokes: [], redo: [], cur: null, down: false, lamps: {}, tapOn: false, tapPrev: false, plane: null, lazy: null, euro: [new K.OneEuro(1.5, 30), new K.OneEuro(1.5, 30)],
    pen: null, press: 0, snapMsg: null, n: 0, erased: 0, last: '—' };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  function penState(hand, f, t) {
    const L = {};
    const pi = f.pinchIndex;
    L.pinch = st.lamps.pinch ? pi < T.v('paint.off') : pi < T.v('paint.on');
    if (st.plane == null) st.plane = f.logScale;
    L.plane = f.logScale - st.plane > T.v('paint.plane');
    const side = A.d3(hand.world[4], hand.world[6]) / f.palmM < T.v('paint.tap');
    if (side && !st.tapPrev) st.tapOn = !st.tapOn;
    st.tapPrev = side; L.tap = st.tapOn;
    const tw = A.two && A.two.st;
    L.mod = !!(tw && mods.on('two') && tw.mod === 'pinch');
    st.lamps = L;
    // pressure, 0.3..1
    const pen = P_().pen;
    st.press = pen === 'pinch' ? clamp(1 - (pi - 0.04) / Math.max(T.v('paint.on') - 0.04, 0.01), 0.3, 1)
      : pen === 'plane' ? clamp(0.3 + (f.logScale - st.plane - T.v('paint.plane')) * 6, 0.3, 1) : 1;
    return !!L[pen];
  }
  function penPoint(hand, active) {
    if (P_().pos === 'cursor' && active) {
      const fx = active.x / A.W, fy = active.y / A.H;
      return [cfg().facing === 'user' ? 1 - fx : fx, fy];
    }
    // pinching moves the index tip; the midpoint of thumb and index tip is what the pinch "holds"
    const im = hand.image;
    return P_().pen === 'pinch' ? [(im[4][0] + im[8][0]) / 2, (im[4][1] + im[8][1]) / 2] : [im[8][0], im[8][1]];
  }
  function lazyStep(p, t) {
    const q = [st.euro[0].filter(p[0], t), st.euro[1].filter(p[1], t)];
    if (!st.lazy) { st.lazy = q.slice(); return st.lazy; }
    const R = P_().stab * 0.025, dd = dist(q, st.lazy);
    if (dd > R) { const k = 1 - R / dd; st.lazy = [st.lazy[0] + (q[0] - st.lazy[0]) * k, st.lazy[1] + (q[1] - st.lazy[1]) * k]; }
    return st.lazy;
  }
  function size() {
    const dialHeld = (A.mr && A.mr.dial && A.mr.dial.held) || A.knob.held;
    if (P_().dial && dialHeld) P_().size = Math.round(1 + cfg().knob.value / 100 * 15);
    return P_().size;
  }
  function eraseAt(p) {
    const r = 0.03, before = st.strokes.length;
    const keep = st.strokes.filter((s) => !s.pts.some((q) => dist(q, p) < r));
    if (keep.length !== before) { st.redo = []; st.undoStack.push({ kind: 'erase', removed: st.strokes.filter((s) => !keep.includes(s)) }); st.strokes = keep; st.erased += before - keep.length; bus.emit('paint:erase', { n: before - keep.length }); }
  }
  st.undoStack = [];

  // ---- snapping a finished stroke, by geometry (the corners keep the shape's own rotation):
  //   straight: no point strays from the chord by more than paint.line × its length
  //   closed + no corner + round enough = ellipse; closed + 3 corners = triangle; closed + 4 = quadrilateral;
  //   open + 1 corner = a tick (two straight legs); open + 2..4 corners = a polyline through them
  function resample(pts, n) {
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + dist(pts[i], pts[i - 1]));
    const tot = L[L.length - 1] || 1, out = []; let j = 1;
    for (let k = 0; k < n; k++) {
      const s = tot * k / (n - 1); while (j < pts.length - 1 && L[j] < s) j++;
      const u = (s - L[j - 1]) / Math.max(L[j] - L[j - 1], 1e-9); out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * u, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * u]);
    }
    return out;
  }
  const asp = (p) => [p[0] * 4 / 3, p[1]], unasp = (p) => [p[0] * 3 / 4, p[1]];   // measure angles in true proportions (4:3 picture)
  // Ramer–Douglas–Peucker: the fewest points that keep the stroke within eps; a polygon drawn by hand comes out as
  // its corners, a round shape needs many points at any useful eps
  function rdp(q, eps) {
    if (q.length < 3) return q.slice();
    const a = q[0], z = q[q.length - 1], L = dist(a, z) || 1e-9;
    let m = -1, md = 0;
    for (let i = 1; i < q.length - 1; i++) { const dd = Math.abs((q[i][0] - a[0]) * (z[1] - a[1]) - (q[i][1] - a[1]) * (z[0] - a[0])) / L; if (dd > md) { md = dd; m = i; } }
    if (md <= eps) return [a, z];
    return rdp(q.slice(0, m + 1), eps).slice(0, -1).concat(rdp(q.slice(m), eps));
  }
  function rdpClosed(q, eps) {                             // split at the point farthest from the start, simplify both halves
    let m = 0, md = 0; q.forEach((p, i) => { const dd = dist(p, q[0]); if (dd > md) { md = dd; m = i; } });
    const v = rdp(q.slice(0, m + 1), eps).slice(0, -1).concat(rdp(q.slice(m).concat([q[0]]), eps).slice(0, -1));
    // merge vertices closer than eps (the seam can leave two)
    return v.filter((p, i) => dist(p, v[(i + 1) % v.length]) > eps);
  }
  function snapStroke(s) {
    const raw = s.pts; if (raw.length < 6) return null;
    // trim the ends (closing and opening a pinch hooks the line) and smooth lightly before looking for corners
    const q0 = resample(raw.map(asp), 80), bx = q0.map((p) => p[0]), by = q0.map((p) => p[1]);
    const diag0 = Math.hypot(Math.max(...bx) - Math.min(...bx), Math.max(...by) - Math.min(...by)) || 1;
    const shut = dist(q0[0], q0[79]) < 0.22 * diag0;       // closed is judged on the whole stroke, before any trimming
    let q = q0.slice(3, 77);
    if (shut) {                                            // a closed stroke often runs past its start: cut it where it comes back nearest
      let j = 79, best = 9; for (let i = 48; i < 80; i++) { const dd = dist(q0[i], q0[0]); if (dd < best) { best = dd; j = i; } }
      q = q0.slice(0, j + 1);
    }
    q = q.map((p, i) => { const w = []; for (let d = -2; d <= 2; d++) { const j = shut ? (i + d + q.length) % q.length : i + d; if (j >= 0 && j < q.length) w.push(q[j]); } return [w.reduce((m, v) => m + v[0], 0) / w.length, w.reduce((m, v) => m + v[1], 0) / w.length]; });
    q = resample(q, 64);
    const a = q[0], z = q[q.length - 1], chord = dist(a, z);
    const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
    // straight: the largest distance from the chord, against the chord's length
    if (!shut && chord > 0.5 * diag) {
      const ux = (z[0] - a[0]) / chord, uy = (z[1] - a[1]) / chord;
      const dev = Math.max(...q.map((p) => Math.abs((p[0] - a[0]) * uy - (p[1] - a[1]) * ux)));
      if (dev / chord < 1 - T.v('paint.line') + 0.02) return { name: 'Egyenes', pts: [unasp(a), unasp(z)] };
    }
    const eps = 0.07 * diag;
    if (shut) {
      const v = rdpClosed(q, eps);
      if (v.length === 3 || v.length === 4) return { name: v.length === 3 ? 'Háromszög' : 'Négyszög', pts: v.concat([v[0]]).map(unasp) };
      if (v.length < 5) return null;
      // round: an axis-aligned ellipse through the centre and the spread; accept it if the stroke stays near it
      const cx = xs.reduce((m, x) => m + x, 0) / xs.length, cy = ys.reduce((m, y) => m + y, 0) / ys.length;
      const RX = Math.sqrt(2 * xs.reduce((m, x) => m + (x - cx) * (x - cx), 0) / xs.length), RY = Math.sqrt(2 * ys.reduce((m, y) => m + (y - cy) * (y - cy), 0) / ys.length);
      const res = q.reduce((m, p) => m + Math.abs(Math.hypot((p[0] - cx) / RX, (p[1] - cy) / RY) - 1), 0) / q.length;
      if (res > 0.14) return null;
      const round = Math.abs(RX - RY) / Math.max(RX, RY) < 0.18, R0 = (RX + RY) / 2;
      return { name: round ? 'Kör' : 'Ellipszis', pts: Array.from({ length: 49 }, (_, i) => unasp([cx + Math.cos(i / 48 * 6.283) * (round ? R0 : RX), cy + Math.sin(i / 48 * 6.283) * (round ? R0 : RY)])) };
    }
    const v = rdp(q, eps);
    if (v.length === 3) return { name: 'Pipa', pts: v.map(unasp) };
    if (v.length >= 4 && v.length <= 6) return { name: 'Tört vonal', pts: v.map(unasp) };
    return null;
  }
  function endStroke(t) {
    const s = st.cur; st.cur = null; if (!s) return;
    let len = 0; for (let i = 1; i < s.pts.length; i++) len += dist(s.pts[i], s.pts[i - 1]);
    if (len < T.v('paint.min')) { st.strokes.pop(); return; }
    if (P_().snap) {
      const sn = snapStroke(s);
      if (sn) { s.raw = s.pts; s.pts = sn.pts; s.snap = sn.name; st.snapMsg = { name: sn.name, t }; bus.emit('paint:snap:' + sn.name); st.last = `igazítva: ${sn.name}`; }
    }
    st.undoStack.push({ kind: 'add', stroke: s }); st.redo = [];
    bus.emit('paint:up', { n: s.pts.length, snap: s.snap || null });
  }
  function undo() {
    const u = st.undoStack.pop(); if (!u) return;
    if (u.kind === 'add') st.strokes = st.strokes.filter((s) => s !== u.stroke);
    else st.strokes = st.strokes.concat(u.removed);
    st.redo.push(u); bus.emit('paint:undo'); st.last = 'vissza';
  }
  function redo() {
    const u = st.redo.pop(); if (!u) return;
    if (u.kind === 'add') st.strokes.push(u.stroke); else st.strokes = st.strokes.filter((s) => !u.removed.includes(s));
    st.undoStack.push(u); bus.emit('paint:redo'); st.last = 'újra';
  }
  function clear() {
    if (!st.strokes.length) return;
    st.undoStack.push({ kind: 'erase', removed: st.strokes.slice() }); st.strokes = []; st.redo = []; bus.emit('paint:clear'); st.last = 'törölve (visszavonható)';
  }
  bus.on((e) => {
    if (!on()) return;
    if (e.key === 'flick:W←') undo(); else if (e.key === 'flick:W→') redo();
    else if (e.key.startsWith('mr:throw')) clear();
  });

  A.HOOKS.frame.push(({ hand, f, t, attOk, active }) => {
    if (!on()) return;
    // the other hand chooses: its finger count = colour, its fist = eraser (Két kéz)
    const tw = A.two && mods.on('two') ? A.two.st : null;
    if (tw && tw.tool && tw.tool !== st.modTool) { st.modTool = tw.tool; P_().color = (tw.tool - 1) % PAL.length; }
    st.erasing = P_().tool === 'erase' || !!(tw && tw.mod === 'fist');
    if (!hand || !f || !attOk) { if (st.down) { st.down = false; endStroke(t); } st.pen = null; st.lazy = null; return; }
    const down = penState(hand, f, t);
    // closing a pinch moves the point it holds: the ink waits until the pen has settled, and starts there (not where
    // the string trailed)
    if (down && !st.down && !st.settle) st.settle = t + T.v('paint.settle');
    if (!down) st.settle = 0;
    if (st.settle && t < st.settle) { st.lazy = null; st.pen = penPoint(hand, active); return; }
    const p = lazyStep(penPoint(hand, active), t);
    st.pen = p;
    if (st.erasing) { if (down) eraseAt(p); if (st.down) { st.down = false; endStroke(t); } return; }
    if (down && !st.down) {
      st.down = true; st.settle = 0; st.cur = { c: P_().color, w: size(), pts: [p.slice()], pr: [st.press] }; st.strokes.push(st.cur); st.n++;
      bus.emit('paint:down', { pen: P_().pen }); st.last = 'toll le';
    } else if (down && st.cur) {
      const lp = st.cur.pts[st.cur.pts.length - 1];
      if (dist(lp, p) > 0.002) { st.cur.pts.push(p.slice()); st.cur.pr.push(st.press); }
      st.cur.w = size();
    } else if (!down && st.down) { st.down = false; endStroke(t); }
  });

  // ---- drawing
  function strokePath(g, s, map, scale) {
    const pts = s.pts.map(map);
    g.strokeStyle = PAL[s.c] || PAL[0]; g.lineCap = 'round'; g.lineJoin = 'round';
    if (s.snap || !s.pr) { g.lineWidth = s.w * scale; g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); return; }
    for (let i = 1; i < pts.length; i++) {                 // pressure: each segment its own width
      g.lineWidth = s.w * scale * (s.pr[i] || 1); g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke();
    }
  }
  A.HOOKS.draw.push((g, px, d, t, Wc, Hc) => {
    if (!on() || !P_().show) return;
    const tabOn = $('p-paint').classList.contains('on');
    if (!tabOn && !st.strokes.length) return;
    g.save();
    for (const s of st.strokes) strokePath(g, s, px, d * 0.9);
    if (st.pen && (tabOn || st.down)) {
      const q = px(st.pen), er = st.erasing;
      g.strokeStyle = er ? '#e39d93' : st.down ? PAL[P_().color] : 'rgba(230,230,227,.6)'; g.lineWidth = 1.2 * d;
      g.beginPath(); g.arc(q[0], q[1], er ? 0.03 * Math.min(Wc, Hc) * 1.3 : (size() * 0.9 * d) / 2 + 5 * d, 0, 6.283); g.stroke();
      if (st.down && !er) { g.fillStyle = PAL[P_().color]; g.beginPath(); g.arc(q[0], q[1], 2 * d, 0, 6.283); g.fill(); }
    }
    if (st.snapMsg && t - st.snapMsg.t < 900) {
      g.globalAlpha = 1 - (t - st.snapMsg.t) / 900; g.fillStyle = '#d4b48f'; g.textAlign = 'center';
      g.font = `600 ${12 * d}px "Cascadia Mono",Consolas,ui-monospace,monospace`; g.fillText(`IGAZÍTVA · ${st.snapMsg.name.toUpperCase()}`, Wc / 2, 40 * d); g.globalAlpha = 1;
    }
    g.restore();
  });

  // ---- export: the strokes as they look on the stage (mirrored like the stage when it is mirrored)
  function exportView() {
    const W0 = 1280, H0 = 960, mir = cfg().mirror && A.mode() !== 'video';
    return { W0, H0, map: (p) => [mir ? W0 - p[0] * W0 : p[0] * W0, p[1] * H0] };
  }
  function toPNG() {
    const { W0, H0, map } = exportView(), c = document.createElement('canvas'); c.width = W0; c.height = H0;
    const g = c.getContext('2d'); g.fillStyle = '#161616'; g.fillRect(0, 0, W0, H0);
    for (const s of st.strokes) strokePath(g, s, map, 1.6);
    c.toBlob((b) => A.download(`rajz-${A.stamp()}.png`, b), 'image/png');
  }
  function toSVG() {
    const { W0, H0, map } = exportView();
    const paths = st.strokes.map((s) => `<path d="${s.pts.map(map).map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ')}" stroke="${PAL[s.c] || PAL[0]}" stroke-width="${(s.w * 1.6).toFixed(1)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('\n');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W0} ${H0}" width="${W0}" height="${H0}">\n<rect width="100%" height="100%" fill="#161616"/>\n${paths}\n</svg>\n`;
    A.download(`rajz-${A.stamp()}.svg`, new Blob([svg], { type: 'image/svg+xml' }));
  }

  // ---- the panel
  function renderStatic() {
    const c = P_();
    $('paintPens').innerHTML = PENS.map((p) => `<div class="strip${p.id === c.pen ? ' on' : ''}" data-ppen="${p.id}"><i class="lamp" id="pl-${p.id}"></i>
      <span><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></span><span class="val"><small>${p.id === c.pen ? 'ez rajzol' : ''}</small></span></div>`).join('');
    $('paintSw').innerHTML = PAL.map((col, i) => `<button class="sw${c.tool === 'pen' && c.color === i ? ' on' : ''}" data-pcol="${i}" style="background:${col}" title="szín ${i + 1}"></button>`).join('') +
      `<button class="btn ghost sm${c.tool === 'erase' ? ' on' : ''}" data-pcol="erase">radír</button>`;
    $('paintPos').value = c.pos; $('paintSize').value = c.size; $('paintStab').value = c.stab; $('paintSnap').checked = c.snap; $('paintDial').checked = c.dial; $('paintAll').checked = c.everywhere;
  }
  function renderLive() {
    for (const p of PENS) { const el = $(`pl-${p.id}`); if (el) el.className = 'lamp' + (st.lamps[p.id] ? ' hot' : ''); }
    $('paintN').textContent = String(st.strokes.length); $('paintLast').textContent = st.last; $('paintPress').textContent = st.down ? `${Math.round(st.press * 100)}%` : '—';
    $('paintSizeV').textContent = `${P_().size}`;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-ppen]'); if (a) { P_().pen = a.dataset.ppen; A.save(); renderStatic(); return; }
    const b = e.target.closest('[data-pcol]'); if (b) { if (b.dataset.pcol === 'erase') P_().tool = P_().tool === 'erase' ? 'pen' : 'erase'; else { P_().tool = 'pen'; P_().color = +b.dataset.pcol; } A.save(); renderStatic(); }
  });
  $('paintPos').addEventListener('change', () => { P_().pos = $('paintPos').value; st.lazy = null; A.save(); });
  $('paintSize').addEventListener('input', () => { P_().size = +$('paintSize').value; A.save(); renderLive(); });
  $('paintStab').addEventListener('input', () => { P_().stab = +$('paintStab').value; A.save(); });
  $('paintSnap').addEventListener('change', () => { P_().snap = $('paintSnap').checked; A.save(); });
  $('paintDial').addEventListener('change', () => { P_().dial = $('paintDial').checked; A.save(); });
  $('paintAll').addEventListener('change', () => { P_().everywhere = $('paintAll').checked; A.save(); });
  $('bPaintPlane').addEventListener('click', () => { const f = A.lastF(); st.plane = f ? f.logScale : null; st.last = 'papírsík beállítva'; });
  $('bPaintUndo').addEventListener('click', undo); $('bPaintRedo').addEventListener('click', redo); $('bPaintClear').addEventListener('click', clear);
  $('bPaintPng').addEventListener('click', toPNG); $('bPaintSvg').addEventListener('click', toSVG);
  setInterval(() => { if ($('p-paint').classList.contains('on')) renderLive(); }, 120);
  renderStatic(); renderLive();

  // ---- the tab's demo: pinch and draw a wobbly circle (it snaps), a line, a square; a flick left undoes the square
  const { P } = A, ss = (k) => k * k * (3 - 2 * k);
  const at = (x, y, o) => Object.assign(P(x, y - 0.05, 0.05), { pitch: 25 }, o || {});   // a little higher: the ink stays clear of the bottom edge
  const circ = (k) => at(0.045 * Math.cos(k * 6.4) + 0.004 * Math.sin(k * 37), 0.04 * Math.sin(k * 6.4));
  const sq = (k) => { const c = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]], i = Math.min(3, Math.floor(k * 4)), u = k * 4 - i; return at(0.035 * (c[i][0] + (c[i + 1][0] - c[i][0]) * u), 0.03 * (c[i][1] + (c[i + 1][1] - c[i][1]) * u)); };
  A.DEMOS.paint = [
    [700, 'open', () => at(0.045, 0)], [250, 'pinch', () => circ(0)], [2200, 'pinch', (k) => circ(k)], [300, 'open', () => circ(1)], [600, 'open', () => at(-0.05, 0.06)],
    [250, 'pinch', () => at(-0.05, 0.06)], [900, 'pinch', (k) => at(-0.05 + 0.1 * ss(k), 0.06 - 0.01 * k)], [600, 'open', () => at(0.05, 0.05)],
    [400, 'open', (k) => at(0.05 - 0.085 * ss(k), 0.05 - 0.08 * ss(k))], [250, 'pinch', () => sq(0)], [2000, 'pinch', (k) => sq(k)], [400, 'open', () => sq(1)], [800, 'open', () => at(0, 0)],
    [120, 'open', (k) => at(0.05 * ss(k), 0)], [140, 'open', (k) => at(0.05 - 0.17 * ss(k), 0)], [700, 'open', () => at(-0.12, 0)], [500, 'open', (k) => at(-0.12 + 0.12 * k, 0)], [800, 'open', () => at(0, 0)],
  ];
  const prevDemo = A.HOOKS.demoPick;
  A.HOOKS.demoPick = () => (prevDemo && prevDemo()) || ($('p-paint').classList.contains('on') ? 'paint' : null);
  A.paint = { st, PENS, PAL, undo, redo, clear, snapStroke };
}
