// Kézjel teszter · Két kéz (WP M76): one hand works, the other sets the context (as one hand holds the paper and the
// other writes). The working hand (right by default) drives the cursor, the clicks and the pen; the other hand's pose
// is a modifier:
//   open      normal
//   fist      clutch: the cursor stands still while the working hand moves (like lifting the mouse)
//   two       scroll: the working hand's up / down is scrolling, the cursor stands
//   1 / 3 / 4 fingers   a tool number (Rajz: the colour), shown on the stage
//   pinch     the other hand pinched: Rajz can take it as "pen down"
// Both hands pinched = grab the board: move (midpoint), zoom (distance) and rotate (angle) at once, as two fingers
// on a touchscreen. The tracker reads two hands only with Beállítások → Két kéz (hands2) on.
{
  'use strict';
  const A = window.__kezjelTester, { T, mods, bus, K } = A, $ = (id) => document.getElementById(id), esc = A.esc, clamp = A.clamp;
  const td = (key, label, def, min, max, step, unit) => T.def(key, { group: 'Két kéz', label, def, min, max, step, unit: unit || '' });
  td('two.open', 'Módosító: nyújtott ujj', 0.75, 0.5, 0.95, 0.01);
  td('two.pinch', 'Csippentés (mindkét kéz)', 0.3, 0.15, 0.5, 0.01, '× tenyér');
  td('two.hold', 'Módosító: tartás, mielőtt érvényes', 160, 0, 600, 10, 'ms');
  td('two.scroll', 'Görgetés: lépésköz', 0.025, 0.005, 0.08, 0.001, 'képsz.');
  mods.def('two', { label: 'Két kéz: munka + módosító', desc: 'a munkakéz mutat és kattint, a másik keze módot vált (kuplung, görgetés, eszköz), két csippentés = mozgatás, nagyítás, forgatás', group: 'Felismerők', on: false });
  const cfg = () => A.cfg();
  if (!cfg().two) cfg().two = { work: 'Right' };
  const on = () => mods.on('two');

  // which hand works: the handedness label (with the 'oldal' flip), else the one on the working side of the picture
  function isWork(h) {
    let hd = h.handed || 'Right'; if (cfg().side === 'flip') hd = hd === 'Left' ? 'Right' : 'Left';
    return hd === cfg().two.work;
  }
  const prevPick = A.HOOKS.pick;
  A.HOOKS.pick = (h1, h2) => {
    if (prevPick) [h1, h2] = prevPick(h1, h2);
    if (!on() || !h1 || !h2) return [h1, h2];
    if (!isWork(h1) && isWork(h2)) return [h2, h1];
    return [h1, h2];
  };

  const MODS = {
    open: { name: 'nyitott', how: 'normál', col: '#e6e6e3' },
    fist: { name: 'ököl', how: 'kuplung: a kurzor áll', col: '#d6c28f' },
    two: { name: 'két ujj', how: 'görgetés a munkakézzel', col: '#a9bad3' },
    pinch: { name: 'csippent', how: 'Rajz: toll le (ha így választod)', col: '#9fc8a6' },
    n1: { name: '1 ujj', how: 'eszköz 1', col: '#bdb4d8' }, n3: { name: '3 ujj', how: 'eszköz 3', col: '#bdb4d8' }, n4: { name: '4 ujj', how: 'eszköz 4', col: '#bdb4d8' },
    none: { name: '—', how: 'nincs második kéz', col: '#7a7a77' },
  };
  function modOf(h) {
    const f = K.measure(h), q = T.v('two.open'), s = f.straight.map((v) => v > q), th = f.thumbStraight > 0.8;
    if (f.pinchIndex < T.v('two.pinch')) return { id: 'pinch', f };
    const n = s.filter(Boolean).length;
    if (n === 0) return { id: 'fist', f };
    if (n === 4) return { id: 'open', f };
    if (n === 2 && s[0] && s[1]) return { id: 'two', f };
    if (n === 1 && s[0]) return { id: 'n1', f };
    if (n === 3 && s[0] && s[1] && s[2]) return { id: 'n3', f };
    return { id: th && n >= 3 ? 'n4' : 'open', f };
  }

  const st = { mod: 'none', cand: null, candAt: 0, scroll: 0, scrollRef: null, board: { x: 0.5, y: 0.5, s: 1, r: 0 }, grab: null, n: {}, last: '—', tool: 0 };
  const prevHold = A.HOOKS.hold;
  A.HOOKS.hold = () => prevHold() || (on() && (st.mod === 'fist' || st.mod === 'two' || !!st.grab));
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const pinchPt = (h) => mid(h.image[4], h.image[8]);

  A.HOOKS.frame.push(({ hand, hand2, f, t, attOk }) => {
    if (!on()) { st.mod = 'none'; st.grab = null; return; }
    // the modifier, debounced: a pose counts once it has held for two.hold ms
    const m = hand2 && attOk ? modOf(hand2) : { id: 'none' };
    if (m.id !== st.cand) { st.cand = m.id; st.candAt = t; }
    if (st.cand !== st.mod && t - st.candAt >= T.v('two.hold')) {
      st.mod = st.cand; st.n[st.mod] = (st.n[st.mod] || 0) + 1;
      if (st.mod === 'n1') st.tool = 1; else if (st.mod === 'n3') st.tool = 3; else if (st.mod === 'n4') st.tool = 4;
      if (st.mod !== 'none') { bus.emit('two:' + st.mod, { tool: st.tool }); st.last = MODS[st.mod].name; }
      st.scrollRef = null;
    }
    // scroll: the working hand's knuckle height, in steps
    if (st.mod === 'two' && hand) {
      const im = hand.image, y = (im[5][1] + im[9][1] + im[13][1] + im[17][1]) / 4, sg = cfg().yflip ? -1 : 1;
      if (st.scrollRef == null) st.scrollRef = y;
      const stp = T.v('two.scroll'), dy = (st.scrollRef - y) * sg;   // hand up = scroll up (+)
      if (Math.abs(dy) > stp) { const n = Math.trunc(dy / stp); st.scroll += n; st.scrollRef -= n * stp * sg; bus.emit(n > 0 ? 'two:scroll+' : 'two:scroll-', { n: Math.abs(n), at: st.scroll }); st.last = `görgetés ${st.scroll}`; }
    }
    // both hands pinched: grab the board; move, zoom, rotate together
    const both = hand && hand2 && f && attOk && f.pinchIndex < T.v('two.pinch') && st.cand === 'pinch';
    if (both) {
      const a = pinchPt(hand), b = pinchPt(hand2), c = mid(a, b), dist = Math.hypot(a[0] - b[0], a[1] - b[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (!st.grab) { st.grab = { c, dist, ang, b0: Object.assign({}, st.board), t0: t }; bus.emit('two:grab'); st.last = 'megfogva'; }
      const g = st.grab, mx = cfg().facing === 'user' ? -1 : 1;
      let da = ang - g.ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      st.board = { x: clamp(g.b0.x + (c[0] - g.c[0]) * mx, 0.05, 0.95), y: clamp(g.b0.y + (c[1] - g.c[1]), 0.05, 0.95), s: clamp(g.b0.s * dist / Math.max(g.dist, 1e-3), 0.25, 4), r: g.b0.r + da * mx };
    } else if (st.grab) {
      const g = st.grab; st.grab = null;
      bus.emit('two:release', { zoom: +(st.board.s / g.b0.s).toFixed(2), rot: Math.round((st.board.r - g.b0.r) * 180 / Math.PI), dx: +(st.board.x - g.b0.x).toFixed(3), dy: +(st.board.y - g.b0.y).toFixed(3), dur: Math.round(t - g.t0) });
      st.last = `elengedve · ${(st.board.s / g.b0.s).toFixed(2)}× · ${Math.round((st.board.r - g.b0.r) * 180 / Math.PI)}°`;
    }
  });

  // ---- the stage: who is who, the modifier chip, the board
  A.HOOKS.draw.push((g, px, d, t, Wc, Hc) => {
    if (!on()) return;
    const mono = (sz) => `600 ${sz * d}px "Cascadia Mono",Consolas,ui-monospace,monospace`;
    const h = A.lastHand(), h2 = A.lastHand2();
    g.textAlign = 'center'; g.font = mono(10);
    if (h) { const p = px(h.image[0]); g.fillStyle = '#f2f2ef'; g.fillText('MUNKA', p[0], p[1] + 18 * d); }
    if (h2) {
      const p = px(h2.image[0]), m = MODS[st.mod] || MODS.none;
      g.fillStyle = m.col; g.fillText(`MÓDOSÍTÓ · ${m.name.toUpperCase()}`, p[0], p[1] + 18 * d);
      g.fillStyle = '#7a7a77'; g.fillText(m.how, p[0], p[1] + 31 * d);
    }
    if ($('p-two').classList.contains('on') || st.grab) {
      const b = st.board, c = [b.x * Wc, b.y * Hc], R = Math.min(Wc, Hc) * 0.12 * b.s;
      g.save(); g.translate(c[0], c[1]); g.rotate(b.r);
      g.strokeStyle = st.grab ? '#9fc8a6' : 'rgba(230,230,227,.4)'; g.lineWidth = (st.grab ? 1.6 : 1) * d; g.setLineDash(st.grab ? [] : [3 * d, 4 * d]);
      g.strokeRect(-R, -R * 0.7, 2 * R, 1.4 * R); g.setLineDash([]);
      g.fillStyle = st.grab ? 'rgba(159,200,166,.5)' : 'rgba(230,230,227,.25)';
      for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) { g.beginPath(); g.arc(i * R / 3.5, j * R / 3.5, 0.9 * d, 0, 6.283); g.fill(); }
      g.fillStyle = '#d4b48f'; g.fillRect(-R, -R * 0.7, 6 * d, 6 * d);   // a corner mark, so rotation reads
      g.restore();
      if (st.grab && h && h2) { const a = px(pinchPt(h)), bb = px(pinchPt(h2)); g.strokeStyle = 'rgba(159,200,166,.6)'; g.lineWidth = 1 * d; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(bb[0], bb[1]); g.stroke(); }
    }
    if (st.mod === 'two') { g.fillStyle = '#a9bad3'; g.font = mono(12); g.fillText(`GÖRGETÉS ${st.scroll}`, Wc / 2, Hc - 40 * d); }
  });

  // ---- the panel
  function renderStatic() {
    $('twoWork').value = cfg().two.work;
    $('twoOn').textContent = on() && mods.on('hands2') ? 'Két kéz: be' : 'Két kéz bekapcsolása';
    $('twoOn').classList.toggle('ghost', !(on() && mods.on('hands2')));
  }
  function renderLive() {
    $('twoLive').innerHTML = Object.entries(MODS).filter(([k]) => k !== 'none').map(([k, m]) => `<div class="strip" style="cursor:default"><i class="lamp${st.mod === k ? ' hot' : ''}"></i>
      <span><b>${esc(m.name)}</b><small>${esc(m.how)}</small></span><span class="val"><big>${st.n[k] || 0}</big></span></div>`).join('');
    const b = st.board;
    $('twoBoard').textContent = `${b.s.toFixed(2).replace('.', ',')}× · ${Math.round(b.r * 180 / Math.PI)}° · ${Math.round(b.x * 100)}, ${Math.round(b.y * 100)}`;
    $('twoMod').textContent = (MODS[st.mod] || MODS.none).name; $('twoLast').textContent = st.last; $('twoScroll').textContent = String(st.scroll);
    $('twoTool').textContent = st.tool ? String(st.tool) : '—';
  }
  $('twoWork').addEventListener('change', () => { cfg().two.work = $('twoWork').value; A.save(); });
  $('twoOn').addEventListener('click', () => { const v = !(on() && mods.on('hands2')); mods.set('two', v); mods.set('hands2', v); renderStatic(); });
  $('twoRst').addEventListener('click', () => { st.board = { x: 0.5, y: 0.5, s: 1, r: 0 }; });
  setInterval(() => { if ($('p-two').classList.contains('on')) { renderLive(); renderStatic(); } }, 150);
  renderStatic(); renderLive();

  // ---- the tab's demo: the working hand moves; the other hand: fist (clutch), two (scroll), 3 fingers (a tool),
  // then both pinch and the board is moved, zoomed and turned
  const { P } = A, ss = (k) => k * k * (3 - 2 * k);
  const H2 = (pose, o) => () => Object.assign({ pose, pos: [0.075, 0.03, 0.46], pitch: 20 }, o || {});
  const W = (k, o) => Object.assign(P(-0.035 + 0.04 * Math.sin(k * 6.283), 0.01 * Math.cos(k * 6.283), 0.06), o || {});
  A.DEMOS.two = [
    [900, 'point', (k) => W(k), null, H2('open')],
    [1300, 'point', (k) => W(k), null, H2('fist')],
    [400, 'point', () => W(0), null, H2('open')],
    [300, 'point', () => W(0), null, H2('two')], [1400, 'point', (k) => W(0, { pos: [-0.035, 0.01 - 0.06 * Math.sin(k * Math.PI), 0.44] }), null, H2('two')],
    [700, 'point', () => W(0), null, () => ({ pose: 'open', curl: [5, 5, 5, 85], thumb: 'tucked', pos: [0.075, 0.03, 0.46], pitch: 20 })],
    [500, 'open', () => W(0), null, H2('open')],
    [400, 'pinch', () => ({ pos: [-0.02, 0.02, 0.44], pitch: 30 }), null, H2('pinch', { pos: [0.06, 0.02, 0.44], pitch: 30 })],
    [1500, 'pinch', (k) => ({ pos: [-0.02 - 0.03 * ss(k), 0.02 + 0.02 * ss(k), 0.44], pitch: 30 }), null, (k) => ({ pose: 'pinch', pos: [0.06 + 0.03 * ss(k), 0.02 - 0.02 * ss(k), 0.44], pitch: 30 })],
    [500, 'open', null, null, H2('open')], [500, null, null],
  ];
  const prevDemo = A.HOOKS.demoPick;
  A.HOOKS.demoPick = () => (prevDemo && prevDemo()) || ($('p-two').classList.contains('on') ? 'two' : null);
  A.two = { st, MODS, modOf };
}
