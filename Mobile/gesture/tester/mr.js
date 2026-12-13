// Kézjel teszter · Minority (WP M76): the film's gesture vocabulary, rebuilt as detectors one camera can measure
// without the gloves. The reasoning is in docs/mobile/WP/M76-minority-report.md. Each gesture is one entry in MR
// with the same shape as the other lists; all of them listen to the same hand and raise 'mr:*' events on the bus.
//   ring3   three outstretched fingertips round a ring = the dial (also offered as a grip on the Tekerő tab)
//   dial    the film's OUTER dial: thumb, index and middle outstretched and spread, ring and little curled; a ring
//           round the whole hand turns with the fingertips; it turns the same value as the Tekerő tab's knob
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
  td('mr.dial.out', 'Filmgyűrű: három ujj nyújtva', 0.8, 0.5, 0.97, 0.01);
  td('mr.dial.curl', 'Filmgyűrű: gyűrűs + kisujj behajlítva', 0.6, 0.3, 0.9, 0.01);
  td('mr.dial.thumb', 'Filmgyűrű: hüvelyk távol a mutatótól', 0.75, 0.4, 1.4, 0.01, '× tenyér');
  td('mr.dial.spread', 'Filmgyűrű: mutató–középső terpesz', 12, 4, 40, 1, '°');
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
  // the film's outer dial: the hand opens three fingers like a claw that fits round a big ring, and turns it
  const ang3 = (a, b) => Math.acos(clamp((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1), -1, 1)) * 180 / Math.PI;
  const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  function dial3(h, f) {
    const w = h.world;
    return f.straight[0] > T.v('mr.dial.out') && f.straight[1] > T.v('mr.dial.out') && f.thumbStraight > T.v('mr.dial.out') &&
      f.straight[2] < T.v('mr.dial.curl') && f.straight[3] < T.v('mr.dial.curl') &&
      d3(w[4], w[8]) / f.palmM > T.v('mr.dial.thumb') && ang3(vsub(w[8], w[5]), vsub(w[12], w[9])) > T.v('mr.dial.spread');
  }
  const palmC = (im) => { let x = 0, y = 0; for (const i of [0, 5, 9, 13, 17]) { x += im[i][0]; y += im[i][1]; } return [x / 5, y / 5]; };
  // the dial's measure: the image angle of the index + middle fingertips round the palm centre (the ring turns with them)
  const rtip = { id: 'rtip', name: 'Ujjhegyek a tenyér körül', desc: 'a mutató és a középső hegyének iránya a tenyérközépből, a képen; a filmgyűrű ezt követi (tenyér a kamera felé)',
    fn: (h) => { const im = h.image, c = palmC(im); return Math.atan2((im[8][1] + im[12][1]) / 2 - c[1], (im[8][0] + im[12][0]) / 2 - c[0]); }, prev: null, acc: 0, ref: null };
  A.ROLLS.push(rtip);
  const lshape = (h, f) => f.straight[0] > 0.8 && f.straight[1] < 0.6 && f.straight[2] < 0.6 && f.thumbStraight > 0.8 && d3(h.world[4], h.world[6]) / f.palmM > T.v('mr.pistol.up');

  const MR = [
    { id: 'ring3', name: 'Gyűrűfogás', how: 'három ujjhegy egy gyűrűn; csavarva tekerő', key: 'mr:ring3' },
    { id: 'dial', name: 'Filmgyűrű (külső)', how: 'három kinyújtott, szétnyitott ujj; a kéz köré fénygyűrű, a kéz fordítása tekeri', key: 'mr:dial' },
    { id: 'pistol', name: 'Pisztoly-kattintás', how: 'mutató kint, hüvelyk fent → a hüvelyk lecsap a mutatóra', key: 'mr:pistol' },
    { id: 'push', name: 'Tolás / húzás', how: 'nyitott tenyér a képernyő felé, előre = közelebb, vissza = távolabb', key: 'mr:push · mr:pull' },
    { id: 'halt', name: 'Állj', how: 'nyitott tenyér a képernyő felé, mozdulatlanul tartva', key: 'mr:halt' },
    { id: 'throw', name: 'Megfog és eldob', how: 'nyitott → ököl (megfog), lendület, kinyit a mozgásban', key: 'mr:throw→ …' },
    { id: 'scrub', name: 'Léptetés (idővonal)', how: 'a kéz éle a képernyő felé (tenyér oldalra), balra / jobbra húzva', key: 'mr:scrub+ · mr:scrub-' },
    { id: 'frame', name: 'Keret (két kéz)', how: 'két kéz L alakban (mutató + hüvelyk), átlósan szemben', key: 'mr:frame' },
    { id: 'zoom', name: 'Két kezes nagyítás', how: 'mindkét kéz csippent, széthúzva / összetolva', key: 'mr:zoom+ · mr:zoom-' },
  ];
  for (const m of MR) Object.assign(m, { n: 0, lit: 0, state: '' });
  const st = { dialSeen: false, dialSeenAt: 0, dialHeld: false, dialOn: 0, dialOff: -1e9, ring: false, pist: 0, pistUp: false, depth: [], pushAt: 0, haltAt: 0, haltOn: false, kc: [], grab: null, scrubRef: null, scrub: 0, scrubOn: false,
    frameOn: false, frameRect: null, zoomRef: null, zoom: 1, last: '—', fx: null, prevLabel: null };
  const byId = (id) => MR.find((x) => x.id === id);
  const hit = (id, key, detail, t) => { const m = MR.find((x) => x.id === id); m.n++; m.lit = t; st.last = key.replace('mr:', ''); st.fx = { key, t, detail }; bus.emit(key, detail); };
  const kcOf = (h) => { const im = h.image, x = (im[5][0] + im[9][0] + im[13][0] + im[17][0]) / 4, y = (im[5][1] + im[9][1] + im[13][1] + im[17][1]) / 4; return [(A.cfg().facing === 'user' ? 1 - x : x), y]; };

  // the film dial is a controller of its own: grab (the hand shape held for knob.grab ms), turn (the fingertip angle
  // round the palm, rtip), release (shape lost for knob.release ms). It turns the same value as the Tekerő tab's knob,
  // and while it holds, that knob stands aside so the two never turn the value twice.
  const dial = { held: false, cand: 0, lost: 0, last: null, vel: 0, ang: 0, shown: null, tickAt: 0, euro: new A.K.OneEuro(1.5, 0.02), turn: null };
  A.HOOKS.knobBlock = () => dial.held || (dial.cand > 0 && !A.knob.held);
  A.HOOKS.frame.push(({ hand, f, t, attOk }) => {
    const cfg = A.cfg(), on = mods.on('mr') && attOk && !!(hand && f) && !A.knob.held;
    const dg = on && dial3(hand, f);
    if (dg && !st.dialSeen) st.dialSeenAt = t;
    st.dialSeen = dg;
    if (dg) { dial.lost = 0; if (!dial.held) { if (!dial.cand) dial.cand = t; if (t - dial.cand > T.v('knob.grab')) {
      dial.held = true; dial.last = null; dial.turn = { t0: t, deg: 0, peak: 0 }; st.dialOn = t; hit('dial', 'mr:dial', { value: Math.round(cfg.knob.value) }, t); } } }
    else { dial.cand = 0; if (dial.held) { if (!dial.lost) dial.lost = t; if (!on || t - dial.lost > T.v('knob.release')) {
      dial.held = false; st.dialOff = t; const tr = dial.turn; dial.turn = null; A.save();
      if (tr && Math.abs(tr.deg) >= T.v('knob.min')) bus.emit(tr.deg > 0 ? 'mr:dial+' : 'mr:dial-', { deg: Math.round(tr.deg), peak: Math.round(tr.peak), dur: Math.round(t - tr.t0), value: dial.shown }); } } }
    const a = dial.euro.filter(rtip.acc, t);
    if (dial.held && dg) {
      if (dial.last) {                                     // last is kept through a flicker inside the release grace, so no turn is lost
        const dt = Math.max(1, t - dial.last.t) / 1000, dDeg = (a - dial.last.a) * 180 / Math.PI;
        dial.vel += (dDeg / dt - dial.vel) * 0.35;
        const jog = 1 + cfg.knob.acc * clamp((Math.abs(dial.vel) - 60) / 240, 0, 2);
        cfg.knob.value = clamp(cfg.knob.value + dDeg * cfg.knob.sens * jog / 2, 0, 100);
        dial.ang += dDeg; dial.turn.deg += dDeg; dial.turn.peak = Math.max(dial.turn.peak, Math.abs(dial.vel));
      }
      dial.last = { t, a };
    } else { if (!dial.held) dial.last = null; dial.vel *= 0.8; }
    const stp = cfg.knob.step | 0, sh = stp ? Math.round(cfg.knob.value / stp) * stp : Math.round(cfg.knob.value);
    if (dial.shown != null && sh !== dial.shown) dial.tickAt = t;
    dial.shown = sh; st.dialHeld = dial.held;
    byId('dial').state = dial.held ? `${sh} · ${dial.ang.toFixed(0)}°` : dg ? 'fog…' : '';
  });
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
    byId('frame').state = st.frameOn ? 'keret' : ''; byId('zoom').state = st.zoomRef ? `${st.zoom.toFixed(2)}×` : '';
  });
  // the film dial on the stage: a segmented band round the whole hand, centred on the palm, its radius reaching the
  // outstretched fingertips. The band turns with the hand (knob.ang), an inner hairline circle carries fixed ticks and
  // the value arc, and the three fingertips are lit where they "touch" the ring. Grows in on grab, fades on release,
  // and shows as a faint dashed outline while the grip is only seen.
  A.HOOKS.draw.push((g, px, d, t) => {
    const cfg = A.cfg(), h = A.lastHand(); if (!h || !mods.on('mr')) return;
    const fade = st.dialHeld ? 1 : clamp(1 - (t - st.dialOff) / 450, 0, 1);
    if (!st.dialHeld && !st.dialSeen && fade <= 0) return;
    const im = h.image, c = px(palmC(im)), tips = [4, 8, 12].map((i) => px(im[i]));
    const R = tips.reduce((m, q) => m + Math.hypot(q[0] - c[0], q[1] - c[1]), 0) / 3 * 1.08;   // the fingertips sit on the band
    const kn = dial, v = cfg.knob.value / 100, turn = kn.ang * Math.PI / 180;
    const glow = (col, b) => { g.shadowColor = col; g.shadowBlur = b * d; };
    g.save(); g.lineCap = 'butt';
    if (!st.dialHeld && fade <= 0) {                       // only seen: a quiet dashed outline, "you can grab this"
      const k = clamp((t - st.dialSeenAt) / 300, 0, 1);
      g.globalAlpha = 0.55 * k; g.strokeStyle = '#a9bad3'; g.lineWidth = 1 * d; g.setLineDash([2 * d, 5 * d]);
      g.beginPath(); g.arc(c[0], c[1], R, 0, 6.283); g.stroke(); g.setLineDash([]);
      for (const q of tips) { g.beginPath(); g.arc(q[0], q[1], 5 * d, 0, 6.283); g.stroke(); }
      g.restore(); return;
    }
    const grow = st.dialHeld ? clamp((t - st.dialOn) / 380, 0, 1) : 1, e = 1 - Math.pow(1 - grow, 3);
    const Rr = R * (0.82 + 0.18 * e);
    g.globalAlpha = fade * (0.35 + 0.65 * e);
    // 1. the outer band: four thick arcs with gaps, turning with the hand
    glow('rgba(169,186,211,.9)', 10);
    g.strokeStyle = 'rgba(214,226,242,.78)'; g.lineWidth = 7 * d;
    const segs = 4, gap = 0.22;
    for (let i = 0; i < segs; i++) {
      const a = turn + i * 6.283 / segs + gap / 2;
      g.beginPath(); g.arc(c[0], c[1], Rr, a, a + 6.283 / segs - gap); g.stroke();
    }
    // 2. a thin rim just outside the band, with short notches between the arcs
    g.shadowBlur = 0; g.strokeStyle = 'rgba(230,236,245,.55)'; g.lineWidth = 1 * d;
    g.beginPath(); g.arc(c[0], c[1], Rr + 7 * d, 0, 6.283); g.stroke();
    for (let i = 0; i < segs; i++) {
      const a = turn + i * 6.283 / segs;
      g.beginPath(); g.moveTo(c[0] + Math.cos(a) * (Rr - 6 * d), c[1] + Math.sin(a) * (Rr - 6 * d)); g.lineTo(c[0] + Math.cos(a) * (Rr + 11 * d), c[1] + Math.sin(a) * (Rr + 11 * d)); g.stroke();
    }
    // 3. the inner hairline circle with fixed ticks (the scale does not turn; the band does) and the value arc
    const Ri = Rr * 0.8, a0 = -Math.PI / 2;
    g.strokeStyle = 'rgba(230,230,227,.35)'; g.lineWidth = 0.8 * d;
    g.beginPath(); g.arc(c[0], c[1], Ri, 0, 6.283); g.stroke();
    for (let i = 0; i < 60; i++) {
      const a = a0 + i * 6.283 / 60, L = (i % 5 ? 3 : 7) * d;
      g.beginPath(); g.moveTo(c[0] + Math.cos(a) * Ri, c[1] + Math.sin(a) * Ri); g.lineTo(c[0] + Math.cos(a) * (Ri - L), c[1] + Math.sin(a) * (Ri - L)); g.stroke();
    }
    glow('rgba(212,180,143,.8)', 6); g.strokeStyle = '#d4b48f'; g.lineWidth = 2.4 * d;
    g.beginPath(); g.arc(c[0], c[1], Ri - 4 * d, a0, a0 + 6.283 * v * e); g.stroke();
    // a marker on the band that shows where the value sits
    const pa = a0 + 6.283 * v;
    g.fillStyle = '#f2f2ef'; g.beginPath(); g.arc(c[0] + Math.cos(pa) * (Ri - 4 * d), c[1] + Math.sin(pa) * (Ri - 4 * d), 2.6 * d, 0, 6.283); g.fill();
    // 4. the lit fingertips, with a short spoke out to the band
    for (const q of tips) {
      const ux = (q[0] - c[0]), uy = (q[1] - c[1]), L = Math.hypot(ux, uy) || 1;
      g.shadowBlur = 0; g.strokeStyle = 'rgba(214,226,242,.5)'; g.lineWidth = 0.8 * d;
      g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(c[0] + ux / L * (Rr - 4 * d), c[1] + uy / L * (Rr - 4 * d)); g.stroke();
      glow('rgba(225,235,250,1)', 12); g.fillStyle = 'rgba(240,245,252,.95)';
      g.beginPath(); g.arc(q[0], q[1], 3.4 * d, 0, 6.283); g.fill();
      g.shadowBlur = 0; g.strokeStyle = 'rgba(214,226,242,.75)'; g.lineWidth = 1 * d;
      g.beginPath(); g.arc(q[0], q[1], 8 * d * (0.6 + 0.4 * e), 0, 6.283); g.stroke();
    }
    // 5. the value, above the ring
    g.shadowBlur = 0; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = t - kn.tickAt < 120 ? '#ffffff' : '#d4b48f';
    g.font = `600 ${14 * d}px "Cascadia Mono",Consolas,ui-monospace,monospace`;
    g.fillText(String(kn.shown == null ? Math.round(cfg.knob.value) : kn.shown), c[0], c[1] - Rr - 22 * d);
    g.restore();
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
    ['◯', 'A külső gyűrű = a nagy tekerő', 'A film másik gyűrűje a kéz köré rajzolódik: a hüvelyk, a mutató és a középső kinyújtva, a mutató és a középső V-be nyitva, a gyűrűs és a kisujj behajlítva, a tenyér a képernyő felé. A gyűrű középpontja a tenyér, a sugara az ujjhegyekig ér, és a kéz fordításával (mint egy nagy kerék) együtt fordul. Mérés: a két ujjhegy iránya a tenyérközépből, a képen; így szemből is pontos, ahol a bütyökvonal már összeugrik.'],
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
  const dl = (tw) => Object.assign(P(0, 0.01, 0.2), { pitch: -80, twist: tw });   // palm to the screen, a little further back
  A.DEMOS.mr = [
    [800, 'open', null],
    [500, 'ring3', null], [1300, 'ring3', (k) => ({ roll: -60 * ss(k) })], [500, 'ring3', () => ({ roll: -60 })], [600, 'open', null],
    [700, 'dial3', () => dl(0)], [1600, 'dial3', (k) => dl(75 * ss(k))], [400, 'dial3', () => dl(75)],
    [1200, 'dial3', (k) => dl(75 - 110 * ss(k))], [500, 'dial3', () => dl(-35)], [700, 'open', null],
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
  A.mr = { MR, st, ring3, dial3, dial };
}
