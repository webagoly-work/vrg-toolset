// world.js: everything that is not a room: sky, ground, soil, the cut concrete, the service voids, shafts, and the service lines at rest.
//   VF.world.draw(g, P, layout, svc)            in world units, y down; the page keeps the picture and redraws it only when it zooms
//   VF.world.lines(g, P, layout, svc, { only, bright, taps })   the lines themselves, drawn by type (also used by the service view)
(function (root) {
  'use strict';
  const VF = root.VF = root.VF || {}, K = VF.kit;

  function draw(g, P, L, svc) {
    const W = L.world, sv = L.service, x0 = W.x - 400, x1 = W.x + W.w + 400, bottom = W.y + W.h + 200, R = K.rng(7), rnd = (a, b) => a + (b - a) * R();
    const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const stroke = (pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
    const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };

    // ---- sky and the town far away
    let q = g.createLinearGradient(0, W.y, 0, 0); q.addColorStop(0, P.sky0); q.addColorStop(1, P.sky1); rect(x0, W.y - 400, x1 - x0, -W.y + 400, q);
    if (P.night) for (let i = 0; i < 90; i++) { const s = rnd(.3, .9); rect(rnd(x0, x1), rnd(W.y - 40, -90), s, s, K.a(P.star, rnd(.15, .6))); }
    let px = x0; g.fillStyle = P.far; g.beginPath(); g.moveTo(x0, 0); for (; px < x1; px += 60) g.quadraticCurveTo(px + 30, -34 - 26 * Math.sin(px * .0031) - rnd(0, 10), px + 60, -30 - 22 * Math.sin((px + 60) * .0031)); g.lineTo(x1, 0); g.fill();
    for (px = x0; px < x1;) { const bw = rnd(16, 46), bh = rnd(12, 44); if (R() < .72) { rect(px, -bh, bw, bh, P.far2); if (R() < .4) poly([[px - 1, -bh], [px + bw / 2, -bh - rnd(5, 11)], [px + bw + 1, -bh]], P.far2); for (let i = 0; i < 5; i++) if (P.night && R() < .5) rect(px + rnd(3, bw - 4), -rnd(6, bh - 4), 1.4, 1.8, K.a(P.warm, .34)); } px += bw + rnd(0, 26); }

    // ---- soil
    q = g.createLinearGradient(0, 0, 0, bottom); q.addColorStop(0, P.soil0); q.addColorStop(1, P.soil1); rect(x0, 0, x1 - x0, bottom, q);
    for (let i = 0; i < 26; i++) { let y = 26 + i * i * 1.2 + i * 14; if (y > bottom) break; const pts = []; for (let x = x0; x <= x1; x += 40) { y += rnd(-3.4, 3.4); pts.push([x, y + 9 * Math.sin(x * .004 + i)]); } stroke(pts, K.a(P.strata, rnd(.4, 1)), rnd(.5, 2.4)); }
    for (let i = 0; i < 420; i++) { const x = rnd(x0, x1), y = 14 + (bottom - 14) * Math.pow(R(), .85), s = rnd(1, 4) + (R() < .12 ? rnd(4, 14) : 0), n = 6, an = rnd(0, 6), pts = []; for (let k = 0; k < n; k++) { const z = an + k * 6.283 / n, d = s * rnd(.65, 1.1); pts.push([x + Math.cos(z) * d * 1.4, y + Math.sin(z) * d]); } poly(pts, P.rock); if (s > 4) stroke([pts[3], pts[4], pts[5]], P.rockHi, .7); }

    // ---- ground level: grass, road, trees, lamps, the van
    rect(x0, 0, x1 - x0, 2.2, P.grass); rect(1286, 0, x1 - 1286, 3, P.road); rect(x0, 0, x1 - x0, .7, K.a(P.edge, .5));
    for (let x = x0; x < 460; x += rnd(2, 6)) stroke([[x, 0], [x + rnd(-1, 1), -rnd(1, 4)]], P.grass, .6);
    const tree = (x, s) => { rect(x - 1.2 * s, -20 * s, 2.4 * s, 20 * s, P.night ? '#12100e' : '#6d5a48'); for (let i = 0; i < 16; i++) { g.fillStyle = K.mix(P.grass, P.leaf, rnd(0, .5)); g.beginPath(); g.arc(x + rnd(-11, 11) * s, -rnd(20, 46) * s, rnd(5, 9) * s, 0, 7); g.fill(); } };
    [[-130, 1.2], [-66, .9], [30, 1.35], [98, 1], [214, 1.1], [286, 1.45], [352, .85], [418, 1.05], [2050, 1.15], [2118, .9], [2230, 1.4], [2330, 1.1]].forEach(t => tree(...t));
    for (const x of [1352, 1700, 1900]) { rect(x - .7, -58, 1.4, 58, P.iron); stroke([[x, -58], [x + 11, -60]], P.iron, 1.2); rect(x + 7, -60.4, 6, 1.4, P.night ? P.warm : P.white); if (P.night) { const c = g.createLinearGradient(0, -59, 0, 0); c.addColorStop(0, K.a(P.warm, .16)); c.addColorStop(1, K.a(P.warm, .01)); poly([[x + 8, -59], [x + 12, -59], [x + 34, 0], [x - 14, 0]], c); } }
    { const x = 1742, c = P.night ? '#6c7073' : '#f4f2ec'; g.fillStyle = K.a(P.shade, .4); g.beginPath(); g.ellipse(x + 38, 0, 44, 2, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(x, -5); g.lineTo(x, -38); g.quadraticCurveTo(x, -42, x + 4, -42); g.lineTo(x + 50, -42); g.quadraticCurveTo(x + 58, -41, x + 64, -24); g.lineTo(x + 75, -20); g.quadraticCurveTo(x + 78, -18, x + 78, -5); g.fill(); poly([[x + 46, -37], [x + 52, -37], [x + 60, -23], [x + 46, -23]], P.night ? '#1b242b' : '#8fa6b0'); stroke([[x + 42, -40], [x + 42, -5]], K.a(P.shade, .5), .6); stroke([[x + 6, -44], [x + 48, -44]], P.steel, 1.2); stroke([[x + 2, -46], [x + 60, -45.4]], P.oak, 1.4);
      g.fillStyle = P.night ? '#d9c9a0' : '#8a6a2c'; g.font = '600 8px "Barlow Condensed","Arial Narrow",sans-serif'; g.textAlign = 'left'; g.fillText('VARLER', x + 9, -22); for (const wx of [x + 15, x + 63]) { g.fillStyle = P.black; g.beginPath(); g.arc(wx, -5, 6, 0, 7); g.fill(); g.fillStyle = P.steel; g.beginPath(); g.arc(wx, -5, 2.6, 0, 7); g.fill(); } }
    for (let x = 1960; x < x1; x += 26) { rect(x, -19, 1.2, 19, P.iron); stroke([[x, -16], [x + 26, -16]], P.iron, .6); stroke([[x, -8], [x + 26, -8]], P.iron, .6); }

    // ---- the cut: every room's concrete together, one bright line round the whole
    const deep = sv.floor + sv.slab + sv.ceil, outer = 20, solid = L.rooms.filter(r => !r.inside), first = L.levels[0], last = L.levels[L.levels.length - 1];
    const ceilTop = r => { if (r.y <= first) return r.y - r.h - 8; let y = null; for (const v of L.levels) if (v + deep <= r.y - r.h + 2) y = v; return (y == null ? r.y - r.h - 30 : y + sv.floor + sv.slab) - 6; };
    const mass = solid.map(r => { const s = r.y <= first ? 7 : outer, t = ceilTop(r); return [r.x - s, t, r.w + 2 * s, r.y + sv.floor + sv.slab + (r.y === last ? 14 : 5) - t]; });
    for (const l of L.lifts) mass.push([l.x - 6, l.top - 10, l.w + 12, last + 50 - l.top]); for (const s of L.risers) mass.push([s.x - 6, s.top + 8, s.w + 12, last + 44 - s.top]);
    g.lineJoin = 'miter'; g.strokeStyle = K.a(P.shade, .5); g.lineWidth = 9; for (const m of mass) g.strokeRect(...m); g.strokeStyle = P.edge; g.lineWidth = 2.8; for (const m of mass) g.strokeRect(...m);
    q = g.createLinearGradient(0, -150, 0, last); q.addColorStop(0, P.cut); q.addColorStop(1, P.cutLo); g.fillStyle = q; for (const m of mass) g.fillRect(...m);
    g.save(); g.beginPath(); for (const m of mass) g.rect(...m); g.clip(); g.strokeStyle = K.a(P.cutHatch, .5); g.lineWidth = .5; g.beginPath(); for (let x = W.x - 1300; x < W.x + W.w + 100; x += 5) { g.moveTo(x, W.y + W.h); g.lineTo(x + W.h, W.y); } g.stroke(); g.restore();

    // ---- the service voids: under every raised floor, over every ceiling, between the walls
    const hole = (x, y, w, h) => { if (h < 2 || w < 2) return; const k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, P.void); k.addColorStop(.5, P.voidHi); k.addColorStop(1, P.void); rect(x, y, w, h, k); stroke([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], K.a(P.edge2, .7), .6); };
    for (const y of L.levels) {
      const spans = VF.path.merge(solid.filter(r => r.y === y).map(r => [r.x, r.x + r.w]).concat(L.risers.map(s => [s.x, s.x + s.w]), L.lifts.map(s => [s.x, s.x + s.w])));
      for (const s of spans) { hole(s.x0, y + 3, s.x1 - s.x0, sv.floor - 3); for (let x = s.x0 + 9; x < s.x1; x += 22) { rect(x - .5, y + 3, 1, sv.floor - 3, K.a(P.edge2, .45)); rect(x - 2, y + sv.floor - 1.2, 4, 1.2, K.a(P.edge2, .5)); } }
    }
    for (const r of solid) { if (r.y <= first) continue; const t = ceilTop(r) + 6; hole(r.x, t, r.w, r.y - r.h - 3 - t); for (let x = r.x + 14; x < r.x + r.w; x += 30) stroke([[x, t], [x, r.y - r.h - 3]], K.a(P.edge2, .4), .5); }
    // between two rooms of a floor: the cavity, and under it the doorway people walk through
    for (const r of solid) for (const n of solid) if (n !== r && n.y === r.y && n.x > r.x + r.w && n.x - r.x - r.w <= VF.path.JOIN) {
      const x = r.x + r.w, w = n.x - x, h = Math.min(r.h, n.h), dh = 47; hole(x + 2.4, r.y - h + 2, w - 4.8, h - dh - 5); for (let y = r.y - h + 9; y < r.y - dh - 6; y += 9) stroke([[x + 2.4, y], [x + w - 2.4, y]], K.a(P.edge2, .35), .4);
      rect(x, r.y - dh, w, dh, K.mix(P.cutLo, P.shade, .35)); rect(x, r.y - dh - 1.6, w, 1.6, P.edge2); rect(x, r.y - .4, w, 1, P.edge); stroke([[x + .3, r.y - dh], [x + .3, r.y]], P.edge2, .8); stroke([[x + w - .3, r.y - dh], [x + w - .3, r.y]], P.edge2, .8); rect(x + w / 2 - 2, r.y - dh + 1.5, 4, 1, P.night ? K.a(P.neutral, .8) : P.white);
    }

    // ---- shafts
    for (const s of L.risers) {
      const top = s.top + 12, k = g.createLinearGradient(s.x, 0, s.x + s.w, 0); k.addColorStop(0, P.shaft); k.addColorStop(.5, P.shaftHi); k.addColorStop(1, P.shaft); rect(s.x, top, s.w, last + sv.floor - top, k); stroke([[s.x, top], [s.x, last + sv.floor]], P.edge2, .8); stroke([[s.x + s.w, top], [s.x + s.w, last + sv.floor]], P.edge2, .8);
      for (let y = top + 10; y < last + 20; y += 20) stroke([[s.x, y], [s.x + s.w, y]], K.a(P.edge2, .35), .7);
      for (const y of L.levels) { rect(s.x, y, s.w, 2.2, P.steel); for (let x = s.x + 1.5; x < s.x + s.w; x += 3) rect(x, y + .5, 1, 1.2, P.black); }
    }
    for (const l of L.lifts) {
      const k = g.createLinearGradient(l.x, 0, l.x + l.w, 0); k.addColorStop(0, P.shaft); k.addColorStop(.5, P.shaftHi); k.addColorStop(1, P.shaft); rect(l.x, l.top, l.w, last + 32 - l.top, k);
      for (const x of [l.x + 3.4, l.x + l.w - 3.4]) stroke([[x, l.top], [x, last + 30]], P.edge2, 1.1); for (let y = l.top + 12; y < last; y += 24) { rect(l.x, y, 3.4, 1.4, P.edge2); rect(l.x + l.w - 3.4, y, 3.4, 1.4, P.edge2); }
      rect(l.x + 8, l.top + 3, l.w - 16, 8, P.iron); g.fillStyle = P.steel; g.beginPath(); g.arc(l.x + l.w / 2, l.top + 10, 5.4, 0, 7); g.fill(); stroke([[l.x, l.top], [l.x + l.w, l.top], [l.x + l.w, last + 32], [l.x, last + 32], [l.x, l.top]], P.edge2, .9);
      for (const y of l.stops) { rect(l.x - 1, y, l.w + 2, 2.4, P.steel); rect(l.x - 1, y - 50, l.w + 2, 1.6, P.edge2); }
      rect(l.x + 12, last + 22, 5, 8, P.iron); rect(l.x + l.w - 17, last + 22, 5, 8, P.iron);
    }

    // ---- on the roof: stacks, the mast, the plate with the name
    for (const s of L.risers) { const x = s.x + 1.6, w = 9.6; rect(x, s.top + 2, w, 14, P.steel); for (let i = 0; i < 4; i++) rect(x + 1, s.top + 4 + i * 2.6, w - 2, 1, P.black); poly([[x - 2.4, s.top + 2], [x + w + 2.4, s.top + 2], [x + w - 1, s.top - 3], [x + 1, s.top - 3]], P.iron); }
    const lob = L.rooms.find(r => r.kind === 'lobby');
    if (lob) { const rx = lob.x + lob.w * .72, ry = lob.y - lob.h - 8; for (let i = 0; i < 9; i++) { const a = 7 - i * .7, b = 7 - (i + 1) * .7, y = ry - i * 9; stroke([[rx - a, y], [rx + b, y - 9], [rx - b, y - 9], [rx + a, y]], P.steel, .7); stroke([[rx - a, y], [rx + a, y]], P.steel, .5); } stroke([[rx, ry - 81], [rx, ry - 100]], P.steel, 1); for (const [dy, r] of [[58, 7], [40, 5]]) { g.fillStyle = P.white; g.beginPath(); g.ellipse(rx + 6, ry - dy, 2.4, r, .3, 0, 7); g.fill(); stroke([[rx + 6, ry - dy], [rx + 12, ry - dy - 2]], P.steel, .7); }
      for (let i = 0; i < 4; i++) rect(lob.x + 22 + i * 30, ry - 5.4, 24, 5.4, P.iron); g.font = '600 11px "Barlow Condensed","Arial Narrow",sans-serif'; g.textAlign = 'left'; g.fillStyle = P.night ? K.a(P.neutral, .82) : P.ink; let sx = lob.x + 12; for (const c of 'VRG LÉTESÍTMÉNY') { g.fillText(c, sx, ry - 9.5); sx += g.measureText(c).width + 3.4; } }

    lines(g, P, L, svc, {});
    // the open truss under rooms that hang in the hall is drawn after the lines it carries
  }

  // ---------------------------------------------------------------- the lines at rest, each type its own form
  function lines(g, P, L, svc, { only = null, bright = false, taps = false } = {}) {
    const yes = t => !only || only.has(t), rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, T = VF.services.TYPE;
    const lift = c => (bright ? K.up(c, P.night ? .3 : .0) : P.night ? K.down(c, .18) : c);
    const C = { steel: lift(P.steel), iron: lift(P.iron), copper: lift(P.copper), brass: lift(P.brass), white: lift(P.night ? '#8f9291' : '#f4f2ec'), dark: P.night ? '#0a0b0d' : '#4e5459', oxide: lift(P.night ? '#5a3f38' : '#a9867b'), glass: P.night ? 'rgba(170,205,220,.20)' : 'rgba(120,165,185,.35)', strands: [P.cloth, P.teal, P.ochre, P.plum].map(lift) };
    // a straight piece, lying (v = false) or standing (v = true): u runs along it, d across it
    const piece = (id, x0, y0, x1, y1) => {
      const v = x0 === x1, n = v ? Math.abs(y1 - y0) : Math.abs(x1 - x0), ax = Math.min(x0, x1), ay = Math.min(y0, y1), r = T[id].r, B = (u, d, lu, ld, c) => (v ? rect(ax + d, ay + u, ld, lu, c) : rect(ax + u, ay + d, lu, ld, c));
      if (n < .5) return;
      if (id === 'comm') { C.strands.forEach((c, i) => B(0, -r + i * .8, n, .55, c)); for (let u = 9; u < n; u += 22) B(u, -r - .3, 1.2, 2 * r + .6, C.dark); }
      else if (id === 'power') { B(0, -r, n, .6, C.steel); B(0, r - .6, n, .6, C.steel); for (let u = 2; u < n; u += 5.5) B(u, -r, .7, 2 * r, C.steel); B(0, -1.1, n, .7, C.dark); B(0, .1, n, .9, C.dark); }
      else if (id === 'supply') { B(0, -r, n, 2 * r, C.white); B(0, r - .9, n, .9, K.a(P.shade, .35)); for (let u = 13; u < n; u += 26) B(u, -r - .35, 1.6, 2 * r + .7, C.steel); }
      else if (id === 'return') { B(0, -r, n, 2 * r, C.copper); B(0, r - .9, n, .9, K.a(P.shade, .35)); B(0, -r + .5, n, .5, K.a('#ffffff', .18)); for (let u = 6; u < n; u += 13) B(u, -r, .6, 2 * r, K.a(P.shade, .4)); }
      else if (id === 'drain') { B(0, -r, n, 2 * r, C.iron); B(0, -r + .6, n, .7, K.a('#ffffff', .10)); for (let u = 20; u < n; u += 44) B(u, -r - .7, 3.4, 2 * r + 1.4, C.iron); }
      else if (id === 'air') { B(0, -r, n, 2 * r, C.steel); B(0, r - 1.6, n, 1.6, K.a(P.shade, .28)); g.strokeStyle = K.a(P.shade, .32); g.lineWidth = .4; g.beginPath(); for (let u = 0; u < n; u += 17) { const e = Math.min(n, u + 17); if (v) { g.moveTo(ax - r, ay + u); g.lineTo(ax + r, ay + e); g.moveTo(ax + r, ay + u); g.lineTo(ax - r, ay + e); } else { g.moveTo(ax + u, ay - r); g.lineTo(ax + e, ay + r); g.moveTo(ax + u, ay + r); g.lineTo(ax + e, ay - r); } } g.stroke(); for (let u = 17; u < n; u += 17) B(u - .5, -r - .4, 1, 2 * r + .8, C.steel); }
      else if (id === 'tube') { B(0, -r, n, 2 * r, C.glass); B(0, -r, n, .4, C.brass); B(0, r - .4, n, .4, C.brass); for (let u = 16; u < n; u += 32) B(u, -r - .4, 1.4, 2 * r + .8, C.brass); }
      else { B(0, -r, n, 2 * r, C.oxide); if (!v) for (let u = 18; u < n; u += 46) { B(u, r, 1, 1.4, C.oxide); B(u - .8, r + 1.2, 2.6, .5, C.oxide); } }
    };
    const order = ['air', 'drain', 'tube', 'fire', 'return', 'supply', 'power', 'comm'];
    for (const id of order) if (yes(id)) {
      const t = T[id];
      for (const k of svc.risers) if (k.type === id) piece(id, k.x, k.y0, k.x, k.y1);
      for (const l of svc.lanes) if (l.type === id) piece(id, l.x0, l.y, l.x1, l.y);
      for (const p of svc.taps) if (p.type === id) {
        // a tap: a junction on the lane, and the drop; behind the wall it shows only in the service view
        const r = svc.rooms.get(p.room), hidden = t.lane !== 'ceil' || p.level === r.y, floor = r.y + 3;
        if (hidden) piece(id, p.x, p.y0, p.x, taps ? p.y1 : Math.min(p.y0, floor)); else piece(id, p.x, p.y0, p.x, p.y1 - 1);
        rect(p.x - t.r - .8, p.y0 - t.r - .8, 2 * t.r + 1.6, 2 * t.r + 1.6, C.iron); rect(p.x - .7, p.y0 - .7, 1.4, 1.4, C.brass);
        if (!hidden && id === 'air') { rect(p.x - 7, p.y1 - 3.4, 14, 3, C.steel); }
        if (taps && t.up) { rect(p.x - 2.6, p.y1 - 2.2, 5.2, 4.4, C.iron); rect(p.x - 1.4, p.y1 - 1.1, 2.8, 2.2, C.brass); }
      }
      for (const l of svc.lanes) if (l.type === id) for (const k of svc.risers) if (k.type === id && k.x >= l.x0 - 1 && k.x <= l.x1 + 1 && l.y >= Math.min(k.y0, k.y1) - 1 && l.y <= Math.max(k.y0, k.y1) + 1) { rect(k.x - t.r - .7, l.y - t.r - .7, 2 * t.r + 1.4, 2 * t.r + 1.4, C.iron); }
    }
  }

  // the deck and the glass room hang in the hall: a thin plate and an open steel truss, so their lines are seen in the air
  function hanging(g, P, L, r) {
    const d = L.service.floor + L.service.slab + L.service.ceil, y = r.y, x0 = r.x, x1 = r.x + r.w; g.fillStyle = K.a(P.void, P.night ? .72 : .5); g.fillRect(x0, y, r.w, d); g.fillStyle = P.cut; g.fillRect(x0, y, r.w, 3); g.fillStyle = P.edge; g.fillRect(x0, y - .4, r.w, .9);
    return () => { g.strokeStyle = P.steel; g.lineWidth = 1.3; g.beginPath(); const n = Math.max(2, Math.round(r.w / 46)), s = r.w / n; for (let i = 0; i < n; i++) { g.moveTo(x0 + i * s, y + 3); g.lineTo(x0 + (i + .5) * s, y + d - 2); g.lineTo(x0 + (i + 1) * s, y + 3); } g.stroke(); g.lineWidth = 2.2; g.beginPath(); g.moveTo(x0, y + d - 1); g.lineTo(x1, y + d - 1); g.stroke(); g.lineWidth = .8; g.strokeStyle = P.edge2; g.strokeRect(x0, y, r.w, d); };
  }
  VF.world = { draw, lines, hanging };
})(typeof self !== 'undefined' ? self : this);
