// Kézjel teszter · Kamera helyzete (WP M76): where the phone stands decides how the hand is read.
//   front  the phone in front of the hands, palm or fingertips towards it (the set-up so far)
//   top    the phone on a stand in front of you and above, looking down at the hands resting on the desk
//   tilt   about 45° between the two: the fingertips' lift shows best here
// From above the desk becomes a touchpad: the resting hand slides = the cursor, a finger lifted and put down = a
// tap (index = left click, middle = right click), the index + middle out and slid = scroll, the whole hand lifted =
// the clutch (move the hand without moving the cursor, like lifting a mouse). A finger's lift is its angle out of
// the palm plane, towards the back of the hand, measured on the world points; a 2 s calibration with both hands flat
// on the desk learns each finger's resting angle and the hand's resting size (the lift of the whole hand).
{
  'use strict';
  const A = window.__kezjelTester, { T, mods, bus } = A, $ = (id) => document.getElementById(id), esc = A.esc, clamp = A.clamp;
  const td = (key, label, def, min, max, step, unit) => T.def(key, { group: 'Asztal (felülről)', label, def, min, max, step, unit: unit || '' });
  td('desk.up', 'Koppintás: ujj felemelve', 14, 4, 40, 1, '°');
  td('desk.down', 'Koppintás: ujj vissza', 6, 1, 20, 1, '°');
  td('desk.tap', 'Koppintás: legfeljebb', 450, 150, 1200, 10, 'ms');
  td('desk.lift', 'Kéz felemelve (kuplung)', 0.07, 0.02, 0.25, 0.005, 'log');
  td('desk.scroll', 'Görgetés: lépésköz', 0.025, 0.005, 0.08, 0.001, 'képsz.');
  td('desk.auto', 'Nyugalmi szög követése', 0.02, 0, 0.1, 0.005, '/képkocka');
  mods.def('desk', { label: 'Asztal-érintőpad', desc: 'felülről: ujjemelés = koppintás, két ujj = görgetés, kézemelés = kuplung', group: 'Felismerők' });

  const PRESETS = [
    { id: 'front', name: 'Szemből', desc: 'a telefon a kezek előtt, tenyér vagy ujjhegyek felé; a kurzor függőlegese a mélységből (előre-hátra)', ysrc: 'depth', yflip: false,
      how: 'Állítsd a telefont az egér helyére, a képernyővel feléd. A kéz a lencse előtt lebeg.' },
    { id: 'top', name: 'Felülről', desc: 'állványon, előtted és fölötted, lefelé néz a pihenő kezekre; az asztal érintőpad', ysrc: 'img', yflip: true,
      how: 'Állvány vagy hajlítható kar: a telefon kb. 30–40 cm-rel az asztal fölött, előtted, a képernyő feléd, a kamera lefelé a kezekre. A kezek az asztalon pihennek, tenyérrel lefelé.' },
    { id: 'tilt', name: 'Ferdén (45°)', desc: 'a kettő között: az ujjemelés itt látszik a legjobban; az asztal érintőpad', ysrc: 'img', yflip: true,
      how: 'A telefon kb. 45°-ban, 20–25 cm magasan, a kezek előtt. A koppintáshoz ez a legmegbízhatóbb, mert az ujj emelése oldalról is látszik.' },
  ];
  const cfg = () => A.cfg();
  if (!cfg().cam) cfg().cam = 'front';
  if (!cfg().desk) cfg().desk = { cal: null };
  const preset = () => PRESETS.find((p) => p.id === cfg().cam) || PRESETS[0];
  const onDesk = () => cfg().cam !== 'front' && mods.on('desk');
  function applyPreset(id) {
    const p = PRESETS.find((x) => x.id === id) || PRESETS[0];
    cfg().cam = p.id; cfg().ysrc = p.ysrc; cfg().yflip = p.yflip;
    if ($('sY')) $('sY').value = p.ysrc;
    A.save(); bus.emit('cam:' + p.id); renderStatic();
  }

  // ---- measures
  const FN = ['Mutató', 'Középső', 'Gyűrűs', 'Kisujj'];
  const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const vnorm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // each finger's lift: the angle of MCP -> tip out of the palm plane, + = towards the back of the hand (up off the desk)
  function lifts(h) {
    // sideOf's n points out of the back of the hand, but its sign rests on the handedness label, which a camera can get
    // wrong; palm down under a camera above, the back is the side facing the camera (−z), so take that one
    const w = h.world, n = A.sideOf(h).n, back = n[2] < 0 ? n : n.map((v) => -v);
    return [0, 1, 2, 3].map((i) => { const dv = vnorm(vsub(w[8 + 4 * i], w[5 + 4 * i])); return Math.asin(clamp(dv[0] * back[0] + dv[1] * back[1] + dv[2] * back[2], -1, 1)) * 180 / Math.PI; });
  }
  const knc = (h) => { const im = h.image; return [(im[5][0] + im[9][0] + im[13][0] + im[17][0]) / 4, (im[5][1] + im[9][1] + im[13][1] + im[17][1]) / 4]; };

  // ---- state
  const st = { base: [0, 0, 0, 0], up: [0, 0, 0, 0], lift: [0, 0, 0, 0], taps: [0, 0, 0, 0], tapAt: [0, 0, 0, 0], tapPt: [null, null, null, null],
    scale0: null, lifted: false, liftN: 0, scroll: 0, scrollRef: null, scrollOn: false, cal: null, last: '—' };
  if (cfg().desk.cal) { st.base = cfg().desk.cal.base.slice(); st.scale0 = cfg().desk.cal.scale; }
  const prevHold = A.HOOKS.hold;
  A.HOOKS.hold = () => prevHold() || (onDesk() && (st.lifted || st.scrollOn));
  const prevNoFlick = A.HOOKS.noFlick;
  A.HOOKS.noFlick = () => prevNoFlick() || onDesk();          // from above, a finger lifted to tap would read as a finger flick

  A.HOOKS.frame.push(({ hand, f, t, label, attOk }) => {
    if (!onDesk() || !hand || !f) { st.up = [0, 0, 0, 0]; st.scrollRef = null; st.scrollOn = false; return; }
    const L = lifts(hand); st.lift = L;
    // calibration: average the lifts and the size while the hands lie flat
    if (st.cal) {
      if (t < st.cal.until) { st.cal.n++; L.forEach((v, i) => { st.cal.sum[i] += v; }); st.cal.s += f.logScale; return; }
      if (st.cal.n > 5) {
        st.base = st.cal.sum.map((v) => v / st.cal.n); st.scale0 = st.cal.s / st.cal.n;
        cfg().desk.cal = { base: st.base.map((v) => +v.toFixed(1)), scale: +st.scale0.toFixed(3), at: new Date().toISOString() }; A.save();
        bus.emit('desk:cal', { base: cfg().desk.cal.base });
      }
      st.cal = null; renderStatic();
    }
    if (st.scale0 == null) st.scale0 = f.logScale;
    if (!st.baseSet) { st.baseSet = true; if (!cfg().desk.cal) st.base = L.slice(); }   // uncalibrated: the first resting angles
    if (!attOk) return;
    // the whole hand lifted off the desk (towards the camera above) = clutch
    const lifted = f.logScale - st.scale0 > T.v('desk.lift');
    if (lifted !== st.lifted) { st.lifted = lifted; if (lifted) st.liftN++; bus.emit(lifted ? 'desk:lift' : 'desk:land'); st.last = lifted ? 'kéz fel' : 'kéz le'; }
    if (lifted) { st.up = [0, 0, 0, 0]; return; }
    // the resting size drifts with the hand's place on the desk: follow it slowly while the hand rests
    st.scale0 += (f.logScale - st.scale0) * 0.01;
    // two fingers out and slid = scroll
    const two = label === 'TWO';
    if (two) {
      const y = knc(hand)[1];
      if (st.scrollRef == null) st.scrollRef = y;
      const stp = T.v('desk.scroll'), dy = (y - st.scrollRef) * (cfg().yflip ? -1 : 1);
      if (Math.abs(dy) > stp) { const n = Math.trunc(dy / stp); st.scroll += n; st.scrollRef += n * stp * (cfg().yflip ? -1 : 1); bus.emit(n > 0 ? 'desk:scroll+' : 'desk:scroll-', { n: Math.abs(n), at: st.scroll }); st.last = `görgetés ${st.scroll}`; }
      st.scrollOn = true; st.up = [0, 0, 0, 0]; return;
    }
    st.scrollRef = null; st.scrollOn = false;
    // finger taps: up past base + up, back under base + down inside the window
    const auto = T.v('desk.auto');
    for (let i = 0; i < 4; i++) {
      const rel = L[i] - st.base[i];
      if (!st.up[i] && rel > T.v('desk.up')) { st.up[i] = t; }
      else if (st.up[i] && rel < T.v('desk.down')) {
        const dur = t - st.up[i]; st.up[i] = 0;
        if (dur <= T.v('desk.tap')) {
          st.taps[i]++; st.tapAt[i] = t; st.tapPt[i] = hand.image[8 + 4 * i].slice(0, 2);
          bus.emit('desk:tap' + (i + 1), { dur, button: i === 0 ? 'left' : i === 1 ? 'right' : null }); st.last = `${FN[i]} koppint`;
        }
      }
      if (!st.up[i] && rel < T.v('desk.up') / 2) st.base[i] += rel * (rel < 0 ? auto * 4 : auto);   // the resting angle follows slowly (faster downwards: the desk is the floor)
    }
  });

  // ---- the stage: a lift gauge at each fingertip, a ripple on a tap, the clutch and scroll state
  A.HOOKS.draw.push((g, px, d, t) => {
    if (!onDesk()) return;
    const h = A.lastHand(); if (!h) return;
    const mono = (sz) => `600 ${sz * d}px "Cascadia Mono",Consolas,ui-monospace,monospace`;
    for (let i = 0; i < 4; i++) {
      const p = px(h.image[8 + 4 * i]), rel = st.lift[i] - st.base[i], k = clamp(rel / T.v('desk.up'), 0, 1.4);
      g.strokeStyle = 'rgba(230,230,227,.25)'; g.lineWidth = 1 * d; g.beginPath(); g.arc(p[0], p[1], 9 * d, -Math.PI / 2, Math.PI * 1.5); g.stroke();
      g.strokeStyle = st.up[i] ? '#d6c28f' : k >= 1 ? '#d6c28f' : '#a9bad3'; g.lineWidth = 2 * d;
      g.beginPath(); g.arc(p[0], p[1], 9 * d, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(k, 1)); g.stroke();
      const age = t - st.tapAt[i];
      if (st.tapPt[i] && age < 500) {
        const q = px(st.tapPt[i]); g.globalAlpha = 1 - age / 500; g.strokeStyle = i === 0 ? '#9fc8a6' : i === 1 ? '#e39d93' : '#f2f2ef';
        g.lineWidth = 1.6 * d; g.beginPath(); g.arc(q[0], q[1], (10 + age / 12) * d, 0, 6.283); g.stroke(); g.globalAlpha = 1;
      }
    }
    if (st.lifted || st.scrollOn) {
      const c = px(knc(h)); g.font = mono(11); g.textAlign = 'center'; g.fillStyle = st.lifted ? '#d6c28f' : '#a9bad3';
      g.fillText(st.lifted ? 'KUPLUNG · a kurzor áll' : `GÖRGETÉS ${st.scroll}`, c[0], c[1] - 70 * d);
    }
    if (st.cal) { g.font = mono(13); g.textAlign = 'center'; g.fillStyle = '#f2f2ef'; const W0 = g.canvas.width; g.fillText(`Kezek laposan az asztalon… ${Math.max(0, (st.cal.until - t) / 1000).toFixed(1)} s`, W0 / 2, 60 * d); }
  });

  // ---- the panel
  function renderStatic() {
    $('camList').innerHTML = PRESETS.map((p) => `<div class="strip${p.id === cfg().cam ? ' on' : ''}" data-cam="${p.id}"><i class="lamp${p.id === cfg().cam ? ' hot' : ''}"></i>
      <span><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></span><span class="val"><small>${p.id === cfg().cam ? 'kiválasztva' : ''}</small></span></div>`).join('');
    $('camHow').textContent = preset().how;
    const c = cfg().desk.cal;
    $('deskCal').textContent = c ? `kalibrálva ${c.at.slice(0, 16).replace('T', ' ')} · nyugalmi szögek ${c.base.map((v) => Math.round(v) + '°').join(' / ')}` : 'még nincs kalibrálva (addig a nyugalmi szög menet közben áll be)';
    $('deskBox').style.opacity = cfg().cam === 'front' ? 0.45 : 1;
  }
  function renderLive() {
    $('deskLive').innerHTML = FN.map((n, i) => {
      const rel = st.lift[i] - st.base[i], k = clamp(rel / T.v('desk.up'), 0, 1);
      return `<div class="strip" style="cursor:default"><i class="lamp${performance.now() - st.tapAt[i] < 400 ? ' hot' : st.up[i] ? ' held' : ''}"></i>
        <span><b>${n}</b><small>${i === 0 ? 'koppintás = bal kattintás' : i === 1 ? 'koppintás = jobb kattintás' : 'koppintás (szabadon kiosztható)'}</small></span>
        <span class="val"><big>${st.taps[i]}</big><small>${rel >= 0 ? '+' : ''}${rel.toFixed(0)}° · ${'▮'.repeat(Math.round(k * 6)).padEnd(6, '·')}</small></span></div>`;
    }).join('');
    $('deskState').textContent = !onDesk() ? (cfg().cam === 'front' ? 'szemből: az asztal-érintőpad nem fut' : 'az Asztal-érintőpad modul ki van kapcsolva') : st.lifted ? 'kéz felemelve (kuplung)' : st.scrollOn ? `görgetés (${st.scroll})` : 'pihen / csúszik';
    $('deskLast').textContent = st.last; $('deskLift').textContent = String(st.liftN); $('deskScroll').textContent = String(st.scroll);
  }
  document.addEventListener('click', (e) => { const r = e.target.closest('[data-cam]'); if (r) applyPreset(r.dataset.cam); });
  $('bDeskCal').addEventListener('click', () => { st.cal = { until: performance.now() + 2000, n: 0, sum: [0, 0, 0, 0], s: 0 }; });
  $('bDeskRst').addEventListener('click', () => { cfg().desk.cal = null; st.base = [0, 0, 0, 0]; st.baseSet = false; st.scale0 = null; A.save(); renderStatic(); });
  setInterval(() => { if ($('p-cam').classList.contains('on')) renderLive(); }, 150);
  renderStatic(); renderLive();

  // ---- the tab's demo, from above: rest, index tap, middle tap, a slide, the hand lifted and moved, two fingers scrolling
  const { P } = A, ss = (k) => k * k * (3 - 2 * k), REST = [18, 18, 20, 22];
  // seen from above the hand is near the lens: push it back and up so it fits the stage
  const top = (o) => { const r = Object.assign({ curl: REST.slice(), thumb: 'out', pitch: 52 }, o), p = r.pos || P(0, 0).pos; r.pos = [p[0], p[1] - 0.06, p[2] + 0.12]; return r; };
  const cv = (i, v) => { const c = REST.slice(); c[i] = v; return c; };
  const lift1 = (i) => (k) => top({ curl: cv(i, REST[i] - 40 * Math.sin(k * Math.PI)) });
  A.DEMOS.desk = [
    [900, 'open', () => top({})],
    [260, 'open', lift1(0)], [500, 'open', () => top({})], [260, 'open', lift1(0)], [600, 'open', () => top({})],
    [260, 'open', lift1(1)], [700, 'open', () => top({})],
    [1200, 'open', (k) => top(P(0.06 * Math.sin(k * Math.PI), -0.03 * Math.sin(k * Math.PI * 2)))],
    [300, 'open', (k) => top(P(0, 0, -0.07 * ss(k)))], [800, 'open', (k) => top(P(0.05 * ss(k), 0, -0.07))], [300, 'open', (k) => top(P(0.05, 0, -0.07 + 0.07 * ss(k)))], [400, 'open', () => top(P(0.05, 0))],
    [400, 'two', () => top({ curl: [8, 8, 85, 85], thumb: 'tucked' })], [1400, 'two', (k) => top(Object.assign(P(0, 0.07 * Math.sin(k * Math.PI)), { curl: [8, 8, 85, 85], thumb: 'tucked' }))],
    [600, 'open', () => top({})],
  ];
  const prevPick = A.HOOKS.demoPick;
  A.HOOKS.demoPick = () => (prevPick && prevPick()) || ($('p-cam').classList.contains('on') && cfg().cam !== 'front' ? 'desk' : null);
  A.setup = { PRESETS, st, lifts, applyPreset };
}
