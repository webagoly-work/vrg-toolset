// Kézjel teszter · Minority (WP M76): the film's gesture vocabulary, rebuilt as detectors one camera can measure
// without the gloves. The reasoning is in docs/mobile/WP/M76-minority-report.md. Each gesture is one entry in MR
// with the same shape as the other lists; all of them listen to the same hand and raise 'mr:*' events on the bus.
//   ring3   three outstretched fingertips round a ring = the dial (also offered as a grip on the Tekerő tab)
//   pistol  index out, thumb up; the thumb drops onto the index = select ("the hammer")
//   push / pull   an open palm facing the screen moved towards / away from it = nearer / further (depth)
//   halt    an open palm facing the screen, held still = stop
//   throw   grab (open -> fist), move fast, open = throw the item aside, in that direction
//   scrub   the hand's edge to the screen (palm sideways), moved left / right = step along the timeline
//   frame   both hands in an L (index + thumb) = a framing rectangle between them   (two hands)
//   zoom    both hands pinched, pulled apart / together = zoom                    (two hands)
{
  'use strict';
  const A = window.__kezjelTester, { T, mods, bus } = A, $ = (id) => document.getElementById(id), esc = A.esc, clamp = A.clamp, d3 = A.d3;
  const td = (key, label, def, min, max, step, unit) => T.def(key, { group: 'Minority', label, def, min, max, step, unit: unit || '' });
  td('mr.ring.min', 'Gyűrű: hegyek legalább', 0.33, 0.15, 0.6, 0.01, '× tenyér');
  td('mr.ring.max', 'Gyűrű: hegyek legfeljebb', 1.0, 0.5, 1.6, 0.01, '× tenyér');
  td('mr.ring.eq', 'Gyűrű: egyenlő oldalak', 1.8, 1.2, 3, 0.05, '×');
  td('mr.ring.out', 'Gyűrű: mutató + középső nyújtva', 0.75, 0.5, 0.95, 0.01);
  td('mr.ring.curl', 'Gyűrű: gyűrűs + kisujj behajlítva', 0.65, 0.3, 0.9, 0.01);
  td('mr.pistol.up', 'Pisztoly: hüvelyk fent', 0.55, 0.3, 1.2, 0.01, '× tenyér');
  td('mr.pistol.down', 'Pisztoly: hüvelyk lecsap', 0.3, 0.1, 0.6, 0.01, '× tenyér');
  td('mr.push', 'Tolás / húzás: mélységváltozás', 0.12, 0.04, 0.4, 0.01, 'log');
  td('mr.push.win', 'Tolás: időablak', 300, 120, 800, 10, 'ms');
  td('mr.halt', 'Állj: tartás', 600, 250, 2000, 50, 'ms');
  td('mr.halt.still', 'Állj: nyugalom', 0.08, 0.02, 0.3, 0.01, 'képsz./s');
  td('mr.throw', 'Dobás: sebesség', 1.0, 0.3, 3, 0.05, 'képsz./s');
  td('mr.throw.win', 'Dobás: elengedés a lendületben', 350, 120, 900, 10, 'ms');
  td('mr.scrub.step', 'Léptetés: lépésköz', 0.04, 0.01, 0.15, 0.005, 'képsz.');
  td('mr.zoom', 'Nagyítás: lépés', 1.15, 1.03, 1.6, 0.01, '×');
  mods.def('mr', { label: 'Minority Report', desc: 'gyűrűfogás, pisztoly, tolás, állj, dobás, léptetés, keret, két kezes nagyítás', group: 'Felismerők' });

  // the ring grip, also offered to the knob
  function ring3(h, f) {
    const w = h.world, P = f.palmM, r = (a, b) => d3(w[a], w[b]) / P;
    const s = [r(4, 8), r(4, 12), r(8, 12)], mx = Math.max(...s), mn = Math.min(...s);
    return mn > T.v('mr.ring.min') && mx < T.v('mr.ring.max') && mx / Math.max(mn, 1e-3) < T.v('mr.ring.eq') &&
      f.straight[0] > T.v('mr.ring.out') && f.straight[1] > T.v('mr.ring.out') && f.straight[2] < T.v('mr.ring.curl') && f.straight[3] < T.v('mr.ring.curl');
  }
  A.GRIPS.push({ id: 'ring3', name: 'Gyűrűfogás (Minority Report)', desc: 'három kinyújtott ujj hegye egy képzeletbeli gyűrűn: hüvelyk, mutató, középső; a gyűrűs és a kisujj behajlítva', hand: ring3 });
  const lshape = (h, f) => f.straight[0] > 0.8 && f.straight[1] < 0.6 && f.straight[2] < 0.6 && f.thumbStraight > 0.8 && d3(h.world[4], h.world[6]) / f.palmM > T.v('mr.pistol.up');

  const MR = [
    { id: 'ring3', name: 'Gyűrűfogás', how: 'három ujjhegy egy gyűrűn; csavarva tekerő', key: 'mr:ring3' },
    { id: 'pistol', name: 'Pisztoly-kattintás', how: 'mutató kint, hüvelyk fent → a hüvelyk lecsap a mutatóra', key: 'mr:pistol' },
    { id: 'push', name: 'Tolás / húzás', how: 'nyitott tenyér a képernyő felé, előre = közelebb, vissza = távolabb', key: 'mr:push · mr:pull' },
    { id: 'halt', name: 'Állj', how: 'nyitott tenyér a képernyő felé, mozdulatlanul tartva', key: 'mr:halt' },
    { id: 'throw', name: 'Megfog és eldob', how: 'nyitott → ököl (megfog), lendület, kinyit a mozgásban', key: 'mr:throw→ …' },
    { id: 'scrub', name: 'Léptetés (idővonal)', how: 'a kéz éle a képernyő felé (tenyér oldalra), balra / jobbra húzva', key: 'mr:scrub+ · mr:scrub-' },
    { id: 'frame', name: 'Keret (két kéz)', how: 'két kéz L alakban (mutató + hüvelyk), átlósan szemben', key: 'mr:frame' },
    { id: 'zoom', name: 'Két kezes nagyítás', how: 'mindkét kéz csippent, széthúzva / összetolva', key: 'mr:zoom+ · mr:zoom-' },
  ];
  for (const m of MR) Object.assign(m, { n: 0, lit: 0, state: '' });
  const st = { ring: false, pist: 0, pistUp: false, depth: [], pushAt: 0, haltAt: 0, haltOn: false, kc: [], grab: null, scrubRef: null, scrub: 0, scrubOn: false,
    frameOn: false, frameRect: null, zoomRef: null, zoom: 1, last: '—', fx: null, prevLabel: null };
  const hit = (id, key, detail, t) => { const m = MR.find((x) => x.id === id); m.n++; m.lit = t; st.last = key.replace('mr:', ''); st.fx = { key, t, detail }; bus.emit(key, detail); };
  const kcOf = (h) => { const im = h.image, x = (im[5][0] + im[9][0] + im[13][0] + im[17][0]) / 4, y = (im[5][1] + im[9][1] + im[13][1] + im[17][1]) / 4; return [(A.cfg().facing === 'user' ? 1 - x : x), y]; };

  A.HOOKS.frame.push(({ hand, hand2, f, t, label, attOk }) => {
    if (!mods.on('mr')) return;
    if (!hand || !f || !attOk) { st.depth.length = 0; st.kc.length = 0; st.grab = null; st.scrubRef = null; st.pistUp = false; st.haltAt = 0; st.ring = false; st.prevLabel = null; return; }
    const ori = A.orientOf(hand), kc = kcOf(hand);
    // ring3: report the grip when it starts (the knob does the turning when its grip is ring3)
    const rg = ring3(hand, f); if (rg && !st.ring) hit('ring3', 'mr:ring3', null, t); st.ring = rg;
    MR[0].state = rg ? 'fogva' : '';
    // pistol: armed with the thumb up, fires when it drops
    const lt = d3(hand.world[4], hand.world[6]) / f.palmM, gun = f.straight[0] > 0.8 && f.straight[1] < 0.6 && f.straight[2] < 0.6;
    if (gun && lt > T.v('mr.pistol.up')) st.pistUp = true;
    else if (gun && st.pistUp && lt < T.v('mr.pistol.down')) { st.pistUp = false; hit('pistol', 'mr:pistol', null, t); }
    else if (!gun) st.pistUp = false;
    MR[1].state = st.pistUp ? 'felhúzva' : '';
    // push / pull and halt: an open palm facing the camera
    const palmCam = label === 'OPEN' && ori === 'cam';
    st.depth.push([t, f.logScale]); while (st.depth.length && t - st.depth[0][0] > T.v('mr.push.win')) st.depth.shift();
    st.kc.push([t, kc]); while (st.kc.length && t - st.kc[0][0] > 250) st.kc.shift();
    const k0 = st.kc[0], dtk = Math.max(0.05, (t - k0[0]) / 1000), vk = [(kc[0] - k0[1][0]) / dtk, (kc[1] - k0[1][1]) / dtk], sp = Math.hypot(...vk);
    if (palmCam && st.depth.length > 2 && t - st.pushAt > 600) {
      const dz = f.logScale - st.depth[0][1];
      if (dz > T.v('mr.push')) { st.pushAt = t; hit('push', 'mr:push', { dz: +dz.toFixed(3) }, t); st.depth.length = 0; }
      else if (dz < -T.v('mr.push')) { st.pushAt = t; hit('push', 'mr:pull', { dz: +dz.toFixed(3) }, t); st.depth.length = 0; }
    }
    if (palmCam && sp < T.v('mr.halt.still') && t - st.pushAt > 400) { if (!st.haltAt) st.haltAt = t; if (!st.haltOn && t - st.haltAt > T.v('mr.halt')) { st.haltOn = true; hit('halt', 'mr:halt', null, t); } }
    else { st.haltAt = 0; if (!palmCam) st.haltOn = false; }
    MR[3].state = st.haltAt && !st.haltOn ? `${Math.round(clamp((t - st.haltAt) / T.v('mr.halt'), 0, 1) * 100)}%` : st.haltOn ? 'áll' : '';
    // throw: open -> fist starts a grab; opening again while moving fast throws, slowly = put down
    if (label === 'FIST' && st.prevLabel && st.prevLabel !== 'FIST' && !st.grab) st.grab = { t0: t, fastAt: 0, v: [0, 0] };
    if (st.grab) {
      if (sp > T.v('mr.throw')) { st.grab.fastAt = t; st.grab.v = vk; }
      if (label === 'OPEN') {
        if (st.grab.fastAt && t - st.grab.fastAt < T.v('mr.throw.win')) {
          const v = st.grab.v, dir = Math.abs(v[0]) > Math.abs(v[1]) ? (v[0] > 0 ? '→' : '←') : (v[1] > 0 ? '↓' : '↑');
          hit('throw', 'mr:throw' + dir, { v: +Math.hypot(...v).toFixed(2) }, t);
        } else bus.emit('mr:place');
        st.grab = null;
      } else if (label !== 'FIST' && label !== 'OTHER') st.grab = null;
    }
    MR[4].state = st.grab ? 'fogva' : '';
    st.prevLabel = label;
    // scrub: the hand's edge to the screen
    if (ori === 'side' && label === 'OPEN') {
      if (!st.scrubRef) st.scrubRef = kc[0];
      const stp = T.v('mr.scrub.step'), dx = kc[0] - st.scrubRef;
      if (Math.abs(dx) >= stp) { const n = Math.trunc(dx / stp); st.scrub += n; st.scrubRef += n * stp; hit('scrub', n > 0 ? 'mr:scrub+' : 'mr:scrub-', { n, pos: st.scrub }, t); }
      st.scrubOn = true;
    } else { st.scrubRef = null; st.scrubOn = false; }
    MR[5].state = st.scrubOn ? `${st.scrub}` : '';
    // two hands
    if (hand2) {
      const f2 = A.K.measure(hand2);
      const L1 = lshape(hand, f), L2 = lshape(hand2, f2);
      if (L1 && L2) {
        const a = A.cfg().facing === 'user' ? 1 - hand.image[4][0] : hand.image[4][0], b = A.cfg().facing === 'user' ? 1 - hand2.image[4][0] : hand2.image[4][0];
        st.frameRect = [Math.min(hand.image[8][0], hand2.image[8][0]), Math.min(hand.image[8][1], hand2.image[8][1]), Math.max(hand.image[4][0], hand2.image[4][0], hand.image[8][0], hand2.image[8][0]), Math.max(hand.image[4][1], hand2.image[4][1], hand.image[8][1], hand2.image[8][1])];
        if (!st.frameOn) { st.frameOn = true; hit('frame', 'mr:frame', { w: +Math.abs(a - b).toFixed(3) }, t); }
      } else { st.frameOn = false; st.frameRect = null; }
      const pinched = f.pinchIndex < T.v('pinch.on') + 0.05 && f2.pinchIndex < T.v('pinch.on') + 0.05;
      if (pinched) {
        const dist = Math.hypot(hand.image[8][0] - hand2.image[8][0], hand.image[8][1] - hand2.image[8][1]);
        if (!st.zoomRef) st.zoomRef = dist;
        const r = dist / st.zoomRef, stp = T.v('mr.zoom');
        if (r > stp || r < 1 / stp) { st.zoom *= r; st.zoomRef = dist; hit('zoom', r > 1 ? 'mr:zoom+' : 'mr:zoom-', { zoom: +st.zoom.toFixed(2) }, t); }
      } else st.zoomRef = null;
    } else { st.frameOn = false; st.frameRect = null; st.zoomRef = null; }
    MR[6].state = st.frameOn ? 'keret' : ''; MR[7].state = st.zoomRef ? `${st.zoom.toFixed(2)}×` : '';
  });
  // the stage: a timeline with a playhead while scrubbing, the frame, the throw / push / halt flashes
  A.HOOKS.draw.push((g, px, d, t, Wc, Hc) => {
    if (!mods.on('mr')) return;
    const mono = (sz) => `600 ${sz * d}px "Cascadia Mono",Consolas,ui-monospace,monospace`;
    const onTab = $('p-mr').classList.contains('on');
    if (st.scrubOn || (onTab && st.scrub)) {
      const y = Hc - 60 * d, x0 = Wc * 0.12, x1 = Wc * 0.88;
      g.fillStyle = 'rgba(230,230,227,.28)'; for (let x = x0; x <= x1; x += 4 * d) { g.beginPath(); g.arc(x, y, 0.8 * d, 0, 6.283); g.fill(); }
      for (let i = 0; i <= 20; i++) { const x = x0 + (x1 - x0) * i / 20; g.fillStyle = '#7a7a77'; g.fillRect(x - 0.5 * d, y - 4 * d, 1 * d, 8 * d); }
      const ph = x0 + (x1 - x0) * (((st.scrub % 20) + 20) % 20) / 20;
      g.fillStyle = '#d4b48f'; g.fillRect(ph - 1 * d, y - 12 * d, 2 * d, 24 * d);
      g.font = mono(10); g.textAlign = 'center'; g.fillText(`${st.scrub}`, ph, y - 16 * d);
    }
    if (st.frameRect) {
      const a = px([st.frameRect[0], st.frameRect[1]]), b = px([st.frameRect[2], st.frameRect[3]]);
      g.strokeStyle = '#bdb4d8'; g.lineWidth = 1.2 * d; g.setLineDash([3 * d, 3 * d]); g.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); g.setLineDash([]);
    }
    const fx = st.fx;
    if (fx && t - fx.t < 700) {
      const k = (t - fx.t) / 700; g.globalAlpha = 1 - k; g.textAlign = 'center'; g.textBaseline = 'middle';
      const cx = Wc / 2, cy = Hc * 0.42;
      if (fx.key.startsWith('mr:throw')) {
        const dv = { '→': [1, 0], '←': [-1, 0], '↑': [0, -1], '↓': [0, 1] }[fx.key.slice(-1)] || [1, 0], L = (40 + 160 * k) * d;
        g.strokeStyle = '#e39d93'; g.lineWidth = 2 * d; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + dv[0] * L, cy + dv[1] * L); g.stroke();
        g.fillStyle = '#e39d93'; g.fillRect(cx + dv[0] * L - 9 * d, cy + dv[1] * L - 7 * d, 18 * d, 14 * d);
      } else if (fx.key === 'mr:push' || fx.key === 'mr:pull') {
        const r = (fx.key === 'mr:push' ? 30 + 70 * k : 100 - 70 * k) * d; g.strokeStyle = '#a9bad3'; g.lineWidth = 1.5 * d; g.strokeRect(cx - r * 1.4, cy - r, r * 2.8, r * 2);
      } else if (fx.key === 'mr:halt') { g.strokeStyle = '#f2f2ef'; g.lineWidth = 2 * d; g.beginPath(); g.arc(cx, cy, 34 * d, 0, 6.283); g.stroke(); g.fillStyle = '#f2f2ef'; g.fillRect(cx - 12 * d, cy - 12 * d, 24 * d, 24 * d); }
      g.fillStyle = '#e6e6e3'; g.font = mono(12); g.fillText(fx.key.replace('mr:', '').toUpperCase(), cx, cy + 58 * d);
      g.globalAlpha = 1;
    }
  });

  // the panel
  function renderLive() {
    $('mrLive').innerHTML = MR.map((m) => `<div class="strip" style="cursor:default"><i class="lamp${performance.now() - m.lit < 600 ? ' hot' : m.state ? ' held' : ''}"></i>
      <span><b>${esc(m.name)}</b><small>${esc(m.how)}</small></span><span class="val"><big>${m.n}</big><small>${esc(m.state || m.key)}</small></span></div>`).join('');
    $('mrFrame').textContent = st.frameOn ? 'van' : '—'; $('mrZoom').textContent = `${st.zoom.toFixed(2).replace('.', ',')}×`;
    $('mrScrub').textContent = String(st.scrub); $('mrLast').textContent = st.last;
  }
  // the reverse-engineered vocabulary, in short (the full reasoning is in the WP document)
  const VOCAB = [
    ['◎', 'Gyűrű = tekerő', 'A filmben három kinyújtott ujj fog egy fénygyűrűt. Kesztyű nélkül is jól mérhető: a három ujjhegy egyenlő oldalú háromszöget alkot, és ez nem téveszthető össze a csippentéssel (ott a hegyek összeérnek) vagy a karommal (ott négy ujj hajlik).'],
    ['☚', 'Mutatás = kijelölés, hüvelyk = gomb', 'A kijelölés a mutatóujj iránya; a „lövés” a hüvelyk lecsapása. A mutató közben nem mozdul, így a kurzor nem ugrik el kattintáskor (a csippentés legnagyobb hibája).'],
    ['✋', 'Nyitott tenyér a képernyőnek = a tér mozgatása', 'Előre tolva közelít, visszahúzva távolít, mozdulatlanul tartva megállít. A mélységet a kéz látszó mérete adja: a teljes nyitott kézen ez a legmegbízhatóbb mélységjel.'],
    ['✊', 'Megfog – visz – elenged', 'A tárgy az ököllel „kézben van”, nyitáskor elengedjük; ha a nyitás lendületben történik, eldobjuk (a filmben így kerül félre egy klip). Ugyanaz a mozdulat lassan = áthelyezés.'],
    ['▮', 'A kéz éle = idő', 'Oldalra fordított tenyérrel söpörve léptet az idővonalon. A tájolás választja el a söpréstől: ugyanaz a mozgás lapos kézzel lapozás, éllel léptetés.'],
    ['⌜⌟', 'Két kéz = méret és keret', 'Két L alakú kéz kijelöl egy téglalapot; két csippentett kéz széthúzva nagyít. Két kéz drágább (a követő lassabb), ezért csak bekapcsolva fut.'],
  ];
  $('mrVocab').innerHTML = VOCAB.map(([i, b, s]) => `<div class="mrow"><span style="font:600 16px/1 var(--mono);color:var(--warm)">${i}</span><span><b>${esc(b)}</b><small>${esc(s)}</small></span></div>`).join('');
  setInterval(() => { if ($('p-mr').classList.contains('on')) renderLive(); }, 150);
  renderLive();

  // the tab's demo: ring grip + twist, pistol, push and pull, halt, grab and throw, scrub, the two-hand frame and zoom
  const { P } = A, ss = (k) => k * k * (3 - 2 * k);
  A.DEMOS.mr = [
    [800, 'open', null],
    [500, 'ring3', null], [1300, 'ring3', (k) => ({ roll: -60 * ss(k) })], [500, 'ring3', () => ({ roll: -60 })], [600, 'open', null],
    [700, 'pistol', null], [150, 'pistol', (k) => ({ thumbSide: k })], [500, 'pistolDown', null], [300, 'pistol', null], [500, 'open', null],
    [700, 'open', () => ({ pitch: -90 })], [260, 'open', (k) => Object.assign(P(0, 0, -0.07 * ss(k)), { pitch: -90 })], [600, 'open', () => Object.assign(P(0, 0, -0.07), { pitch: -90 })],
    [600, 'open', (k) => Object.assign(P(0, 0, -0.07 + 0.07 * k), { pitch: -90 })], [300, 'open', () => ({ pitch: -90 })],
    [260, 'open', (k) => Object.assign(P(0, 0, 0.08 * ss(k)), { pitch: -90 })], [400, 'open', () => Object.assign(P(0, 0, 0.08), { pitch: -90 })], [500, 'open', (k) => Object.assign(P(0, 0, 0.08 - 0.08 * k), { pitch: -90 })],
    [1100, 'open', () => ({ pitch: -90 })], [400, 'open', null],
    [400, 'fist', null], [160, 'fist', (k) => P(0.08 * k, 0)], [100, 'open', (k) => P(0.08 + 0.02 * k, 0)], [600, 'open', () => P(0.1, 0)], [500, 'open', (k) => P(0.1 - 0.1 * k, 0)],
    [500, 'open', () => ({ roll: -90 })], [1400, 'open', (k) => Object.assign(P(-0.06 * Math.sin(k * Math.PI), 0), { roll: -90 })], [400, 'open', null],
    [900, 'pistol', () => P(0.03, 0.02, 0.12), null, () => ({ pose: 'pistol', pos: [0.09, 0.02, 0.42], pitch: 30 })],
    [500, 'pinch', () => P(0.02, 0, 0.12), null, () => ({ pose: 'pinch', pos: [0.08, 0, 0.42], pitch: 30 })],
    [1200, 'pinch', (k) => P(0.02 + 0.05 * ss(k), 0, 0.12), null, (k) => ({ pose: 'pinch', pos: [0.08 + 0.05 * ss(k), 0, 0.42], pitch: 30 })],
    [500, 'open', null], [700, null, null],
  ];
  const prevPick = A.HOOKS.demoPick;
  A.HOOKS.demoPick = () => (prevPick && prevPick()) || ($('p-mr').classList.contains('on') ? 'mr' : null);
  A.mr = { MR, st, ring3 };
}
