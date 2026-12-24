// view.js: the picture. Two canvases on top of each other: `base` keeps the building (drawn again only when the camera, a light or
// the theme changes), `fx` has what moves. Rooms are drawn once per zoom into bitmaps, one lit and one dim; a room's light fades between them.
//   const V = VF.view.create({ base, fx, S, layout, kinds, calm, names?, most? })   V.frame(ms) → how long the next frame may wait
// names(g, P, T): draws the names itself, in screen pixels, instead of the plates here (the phone); most: pixels the room pictures may hold
(function (root) {
  'use strict';
  const VF = root.VF = root.VF || {}, K = VF.kit;
  const FONT = '"Barlow Condensed","Bahnschrift","Arial Narrow",sans-serif', Z0 = .25, Z1 = 7;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const COLOR = { work: 'work', think: 'work', ask: 'ask', done: 'done', rest: 'rest', unknown: 'rest', fail: 'fail', stall: 'fail' };

  // the state marks: a shape of its own for each, so colour is never the only sign
  function mark(g, x, y, r, m, P, t) {
    const c = P[COLOR[m] || 'rest']; g.save(); g.translate(x, y); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = c; g.fillStyle = c; g.lineWidth = Math.max(1.2, r * .3);
    const L = (...p) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0] * r, q[1] * r) : g.moveTo(q[0] * r, q[1] * r))); };
    if (m === 'work') { g.beginPath(); g.arc(0, 0, r * .8, t * 3.2, t * 3.2 + 4.6); g.stroke(); }
    else if (m === 'think') { for (let i = 0; i < 3; i++) { g.globalAlpha = t ? .45 + .55 * Math.max(0, Math.sin(t * 3 - i * .9)) : 1; g.beginPath(); g.arc((i - 1) * r * .75, 0, r * .27, 0, 7); g.fill(); } }
    else if (m === 'ask') { L([0, -1], [1, .85], [-1, .85]); g.closePath(); g.fill(); g.strokeStyle = P.plate; g.lineWidth = Math.max(1, r * .26); L([0, -.3], [0, .2]); g.stroke(); g.fillStyle = P.plate; g.beginPath(); g.arc(0, r * .55, r * .14, 0, 7); g.fill(); }
    else if (m === 'done') { L([-.8, .05], [-.2, .65], [.85, -.6]); g.stroke(); }
    else if (m === 'rest') { g.lineWidth = Math.max(1, r * .2); g.strokeRect(-r * .75, -r * .35, r * 1.5, r); g.strokeRect(-r * .9, -r * .75, r * 1.8, r * .4); }
    else if (m === 'unknown') { g.lineWidth = Math.max(1, r * .26); g.beginPath(); g.arc(0, -r * .3, r * .5, -2.9, 1.1); g.lineTo(0, r * .45); g.stroke(); g.beginPath(); g.arc(0, r * .9, r * .16, 0, 7); g.fill(); }
    else if (m === 'fail') { L([-.65, -.65], [.65, .65]); g.stroke(); L([.65, -.65], [-.65, .65]); g.stroke(); }
    else if (m === 'stall') { g.lineWidth = Math.max(1, r * .22); L([-.65, -.85], [.65, -.85], [-.65, .85], [.65, .85]); g.closePath(); g.stroke(); }
    g.restore();
  }

  function create({ base, fx, S, kinds, calm = () => false, names = null, most = 46e6 }) {
    const B = base.getContext('2d', { alpha: false }), F = fx.getContext('2d');
    let P = K.NIGHT, W = 10, H = 10, dpr = 1, cam = { x: 1160, y: 405, z: .7 }, goal = null, t = 0, dirty = true, stamp = 0, moved = 0, L = S.layout, svc = null, low = null, hi = null, service = 0, serviceOn = false, only = null, step = 0;
    const maps = new Map(), widths = new Map(), hooks = { step: [], back: [], under: [], over: [], wait: [] }, sel = { room: '', sid: '', hover: '' };
    const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
    const deep = () => L.service.floor + L.service.slab + L.service.ceil;
    const X = x => (x - cam.x) * cam.z + W / 2, Y = y => (y - cam.y) * cam.z + H / 2;
    const toWorld = (px, py) => ({ x: (px - W / 2) / cam.z + cam.x, y: (py - H / 2) / cam.z + cam.y });
    const seen = (x, y, w, h) => X(x + w) > 0 && X(x) < W && Y(y + h) > 0 && Y(y) < H;
    const world = (g, k = dpr) => g.setTransform(cam.z * k, 0, 0, cam.z * k, (W / 2 - cam.x * cam.z) * k, (H / 2 - cam.y * cam.z) * k);
    const kindOf = r => kinds[r.kind] || kinds.plain;
    const touch = () => { dirty = true; };

    // ---------------------------------------------------------------- bitmaps
    function paintRoom(r, lit, z) {
      const c = sheet(r.w * z, r.h * z), g = c.getContext('2d'); g.setTransform(c.width / r.w, 0, 0, c.height / r.h, 0, c.height);
      const A = K.artist(g, P, { w: r.w, h: r.h, seed: r.seed, lit }); A.room = r; g.save();
      try { kindOf(r).art(A, r); } catch (e) { g.restore(); g.save(); console.error('room ' + r.id + ': ' + e.message); kinds.plain.art(A, r); }
      g.restore(); A.corners(); if (!lit) { g.fillStyle = P.dimWash; g.fillRect(0, -r.h, r.w, r.h); } return c;
    }
    function paintHang(r, z) { const d = deep(), c = sheet(r.w * z, d * z), g = c.getContext('2d'); g.setTransform(c.width / r.w, 0, 0, c.height / d, -r.x * c.width / r.w, -r.y * c.height / d); const end = VF.world.hanging(g, P, L, r); VF.world.lines(g, P, L, svc, {}); end(); return c; }
    // the bitmap to use now, and whether a sharper one is wanted
    function bitmap(key, paint, z, now, budget) {
      const m = maps.get(key); if (m) m.used = now;
      if (m && Math.abs(m.z / z - 1) < .02) return m.c;
      if (m && budget.left <= 0) { budget.more = true; return m.c; }
      const a = performance.now(), c = paint(z); budget.left -= performance.now() - a; maps.set(key, { c, z, used: now }); return c;
    }
    function trim(now) { let px = 0; const list = [...maps].sort((a, b) => b[1].used - a[1].used); for (const [k, m] of list) { px += m.c.width * m.c.height; if (px > most && now - m.used > 1500) maps.delete(k); } }
    function backdrop(now) {
      if (!low) { const w = L.world, z = 1.1; const c = sheet(w.w * z, w.h * z), g = c.getContext('2d'); g.setTransform(z, 0, 0, z, -w.x * z, -w.y * z); VF.world.draw(g, P, L, svc); low = c; }
      const same = hi && hi.x === cam.x && hi.y === cam.y && hi.z === cam.z && hi.w === W && hi.h === H;
      if (!same && !goal && now - moved > 110) { const c = hi && hi.c.width === base.width && hi.c.height === base.height ? hi.c : sheet(base.width, base.height), g = c.getContext('2d', { alpha: false }), y0 = clamp(Y(0) * dpr, 0, c.height); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = P.sky0; g.fillRect(0, 0, c.width, y0); g.fillStyle = P.soil1; g.fillRect(0, y0, c.width, c.height - y0); world(g); VF.world.draw(g, P, L, svc); g.setTransform(1, 0, 0, 1, 0, 0); hi = { c, x: cam.x, y: cam.y, z: cam.z, w: W, h: H }; return true; }
      return !!same;
    }

    // ---------------------------------------------------------------- the building
    function drawBase(now) {
      const budget = { left: goal || now - moved < 110 ? 0 : 14, more: false }, w = L.world; const sharp = backdrop(now);
      world(B); if (!sharp) { B.fillStyle = P.soil1; B.setTransform(1, 0, 0, 1, 0, 0); B.fillRect(0, 0, base.width, base.height); world(B); B.drawImage(low, w.x, w.y, w.w, w.h); }
      // a small or tall window sees past the drawn world: more sky above, more soil below
      const up = Y(w.y), down = Y(w.y + w.h); if (up > -1 || down < H + 1) { B.setTransform(dpr, 0, 0, dpr, 0, 0); if (up > -1) { B.fillStyle = P.sky0; B.fillRect(0, 0, W, up + 1); } if (down < H + 1) { B.fillStyle = P.soil1; B.fillRect(0, down - 1, W, H - down + 1); } world(B); }
      if (hi) { const k = 1 / hi.z; B.drawImage(hi.c, hi.x - hi.w * k / 2, hi.y - hi.h * k / 2, hi.w * k, hi.h * k); }
      titles();
      const z = cam.z * dpr, fade = service, order = L.rooms.slice().sort((a, b) => (a.inside ? 1 : 0) - (b.inside ? 1 : 0));
      for (const r of order) {
        if (!seen(r.x, r.y - r.h, r.w, r.h + (r.inside ? deep() : 0))) continue;
        const R = S.rooms.get(r.id), q = Math.min(z, 5200 / r.w); B.globalAlpha = 1 - .72 * fade;
        if (r.inside) B.drawImage(bitmap('hang:' + r.id, k => paintHang(r, k), q, now, budget), r.x, r.y, r.w, deep());
        const light = R ? R.light : 0;
        if (light < .996) B.drawImage(bitmap('dim:' + r.id, k => paintRoom(r, false, k), q, now, budget), r.x, r.y - r.h, r.w, r.h);
        if (light > .004) { B.globalAlpha = (1 - .72 * fade) * Math.min(1, light); B.drawImage(bitmap('lit:' + r.id, k => paintRoom(r, true, k), q, now, budget), r.x, r.y - r.h, r.w, r.h); }
        B.globalAlpha = 1; B.strokeStyle = P.edge; B.lineWidth = Math.max(.9, .8 / cam.z); B.strokeRect(r.x, r.y - r.h, r.w, r.h);
      }
      if (fade > .01) { B.globalAlpha = fade; VF.world.lines(B, P, L, svc, { only, bright: true, taps: true }); B.globalAlpha = 1; }
      trim(now); dirty = budget.more || !sharp;
    }
    // each floor's name, cut into the soil beside it
    function titles() {
      if (cam.z < .45) return;
      const put = (d, x, y, align) => { B.textAlign = align; B.textBaseline = 'alphabetic'; B.fillStyle = K.a(P.ink, P.night ? .5 : .62); B.font = '600 17px ' + FONT; B.fillText(d.hu.toUpperCase(), x, y - 22); B.fillStyle = K.a(P.ink, P.night ? .3 : .45); B.font = '500 11px ' + FONT; B.fillText(d.code + '  ·  ' + d.en, x, y - 8); };
      for (const d of L.divisions) { const list = L.rooms.filter(r => r.div === d.id); if (!list.length || d.id === 'surface') continue; const right = Math.min(...list.map(r => r.x)) > 1300; if (right) { const e = list.reduce((a, r) => (r.x + r.w > a.x + a.w ? r : a)); put(d, e.x + e.w + 34, e.y, 'left'); } else { const e = list.reduce((a, r) => (r.x < a.x ? r : a)); put(d, e.x - 34, e.y, 'right'); } }
    }

    // ---------------------------------------------------------------- what moves
    function drawFx() {
      F.setTransform(1, 0, 0, 1, 0, 0); F.clearRect(0, 0, fx.width, fx.height); world(F); const still = calm(), T = still ? 0 : t, veil = 1 - .6 * service;
      for (const h of hooks.back) h(F, P, T);
      F.globalAlpha = veil;
      for (const l of S.lifts.values()) if (seen(l.rec.x, l.y - 60, l.rec.w, 80)) cabin(l);
      for (const R of S.rooms.values()) { const r = R.rec; const k = kindOf(r); if (R.light < .05 && !k.always && !k.parts || !seen(r.x, r.y - r.h, r.w, r.h)) continue; const f = k.live, use = useOf(R); if (!f) continue; if (use.any || k.always || r.area === 'lounge') R.tick = (R.tick || r.seed) + step; const t1 = still ? r.seed : R.tick || r.seed, alpha = veil * (k.always ? 1 : Math.min(1, R.light + (k.parts ? .26 : .15)));
        const paint = g => { const A = K.artist(g, P, { w: r.w, h: r.h, seed: r.seed, lit: true }); A.room = r; try { if (R.light >= .05 || k.always) f(A, t1, use, r); if (k.parts) k.parts(A, t1, use, r); } catch (e) { if (!f.told) { f.told = 1; console.error('live ' + r.id + ': ' + e.message); } } };
        // from far away what moves in a room is painted ten times a second and shown as a picture in between; the generator always turns smoothly
        if (cam.z < 1.3 && !goal && r.kind !== 'plant') {
          const z = cam.z * dpr, m = R.pic || (R.pic = { c: null, at: -1e9 }); if (!m.c || m.z !== z || m.P !== P || stamp - m.at > 95 || stamp < m.at) { const w = Math.ceil(r.w * z), h = Math.ceil(r.h * z); if (!m.c || m.c.width !== w || m.c.height !== h) m.c = sheet(w, h); const g = m.c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(w / r.w, 0, 0, h / r.h, 0, h); g.save(); paint(g); g.restore(); Object.assign(m, { z, P, at: stamp + (r.seed % 5) * 9 }); }
          F.globalAlpha = alpha; F.drawImage(m.c, r.x, r.y - r.h, r.w, r.h); F.globalAlpha = veil; continue;
        }
        F.save(); F.beginPath(); F.rect(r.x, r.y - r.h, r.w, r.h); F.clip(); F.translate(r.x, r.y); F.globalAlpha = alpha; paint(F); F.restore(); }
      for (const h of hooks.under) h(F, P, T);
      F.globalAlpha = veil;
      for (const a of S.actors.values()) if (!a.riding && seen(a.x - 30, a.y - 60, 60, 70)) figure(a, T);
      F.globalAlpha = 1;
      for (const h of hooks.over) h(F, P, T);
      if (names) { screen(); names(F, P, T); world(F); } else marks(T); outline();
    }
    function useOf(R) {
      const u = { read: 0, desk: 0, run: 0, comm: 0, n: 0, any: 0, light: R.light, sessions: R.sids };
      for (const a of S.actors.values()) if (a.room === R.rec.id && !a.leaving) { u.n++; if (!a.legs.length && a.mark === 'work') { u[a.station]++; u.any++; } } return u;
    }
    function figure(a, T) {
      const legs = a.legs[0], pose = legs ? (legs.walk ? 'walk' : 'stand') : a.pose;
      // whoever walks past a closed cell goes behind it, along the corridor seen through its window
      if (legs && legs.walk) { const c = L.rooms.find(r => r.closed && r.y === a.y && a.x > r.x && a.x < r.x + r.w && r.id !== a.room); if (c) { F.save(); F.beginPath(); F.rect(c.x + 24, c.y - 60, c.w - 48, 26); F.clip(); F.globalAlpha *= .5; VF.people.draw(F, P, { x: a.x, y: a.y - 9, dir: a.dir, pose, ph: a.ph, look: a.look, s: .82, carry: a.carry }, T); F.restore(); return; } }
      VF.people.draw(F, P, { x: a.x, y: a.y, dir: a.dir, pose, ph: a.ph, look: a.look, s: a.s, carry: a.carry }, T);
    }
    function cabin(l) {
      const r = l.rec, w = r.w - 12, x = r.x + 6, y = l.y, h = 52, busy = l.riders.length || l.moved, open = clamp(l.open / .25, 0, 1);
      F.strokeStyle = P.steel; F.lineWidth = 1; F.beginPath(); F.moveTo(l.x - 3, r.top + 12); F.lineTo(l.x - 3, y - h); F.moveTo(l.x + 3, r.top + 12); F.lineTo(l.x + 3, y - h); F.stroke();
      F.fillStyle = K.mix(P.iron, P.neutral, busy ? .5 : .12); F.fillRect(x, y - h, w, h); F.fillStyle = K.a(P.shade, .3); F.fillRect(x, y - h, w, 3); F.fillRect(x, y - 15, w, .8); F.fillStyle = busy ? '#fff6e4' : P.dim; F.fillRect(x + 7, y - h + 1.4, w - 14, 1.2);
      for (const a of l.riders) VF.people.draw(F, P, { x: a.x, y: y - 1, dir: a.dir, pose: 'stand', ph: a.ph, look: a.look, s: .98, carry: a.carry }, calm() ? 0 : t);
      const d = (w / 2) * (1 - open * .86); F.fillStyle = K.a(P.steel, P.night ? .34 : .4); F.fillRect(x, y - h + 4, d, h - 5); F.fillRect(x + w - d, y - h + 4, d, h - 5); F.strokeStyle = P.edge2; F.lineWidth = .7; F.strokeRect(x, y - h + 4, d, h - 5); F.strokeRect(x + w - d, y - h + 4, d, h - 5); F.strokeStyle = P.edge; F.lineWidth = 1; F.strokeRect(x, y - h, w, h);
    }

    // ---------------------------------------------------------------- names and marks, always readable: drawn in screen pixels
    const screen = () => F.setTransform(dpr, 0, 0, dpr, 0, 0);
    function fit(s, max, font) { const key = font + max + s; let v = widths.get(key); if (!v) { F.font = font; let q = s; if (F.measureText(q).width > max) { let a = 0, b = q.length; while (a < b) { const m = (a + b + 1) >> 1; if (F.measureText(s.slice(0, m).trimEnd() + '…').width <= max) a = m; else b = m - 1; } q = a ? s.slice(0, a).trimEnd() + '…' : ''; } v = [q, q ? F.measureText(q).width : 0]; if (widths.size > 3000) widths.clear(); widths.set(key, v); } return v; }
    const byId = () => new Map(S.sessions.map(s => [s.id, s]));
    function marks(T) {
      screen(); const list = byId(), z = cam.z, big = clamp(10.5 + z * 1.6, 11, 14), f1 = '600 ' + big + 'px ' + FONT, f2 = '500 ' + (big - 1.5) + 'px ' + FONT, f3 = '500 ' + clamp(8.5 + z, 9, 11.5) + 'px ' + FONT;
      F.textBaseline = 'alphabetic'; F.textAlign = 'left'; const plates = [];
      for (const R of S.rooms.values()) {
        const r = R.rec, w = r.w * z, x = X(r.x), y = Y(r.y - r.h); if (w < 20 || !seen(r.x, r.y - r.h, r.w, r.h)) continue;
        let top = y + 4; const here = R.sids.map(id => list.get(id)).filter(Boolean), lounge = r.area === 'lounge';
        if (!here.length || lounge || w > 210 || sel.hover === r.id) { const [s, n] = fit(r.hu, w - 14, f3); if (s) { F.font = f3; F.fillStyle = K.a(P.plate, P.night ? .62 : .7); F.fillRect(x + 4, top, n + 8, 13); F.fillStyle = here.length ? P.ink : P.dim; F.fillText(s, x + 8, top + 10); if (here.length && !lounge) top += 15; } }
        if (lounge || !here.length) continue;
        const cols = here.length > 1 && w > 300 ? here.length : 1, cw = Math.min(cols > 1 ? (w - 8) / cols : w - 8, 300);
        // a narrow room (a cell from far away): the name goes under the mark, where the whole width is free
        const slim = w < 34 || w < 92 && r.h * z > 36 && here.length === 1 && fit(here[0].name, cw - 30, f1)[0] !== here[0].name;
        if (slim) { const s = here[0], f4 = '600 ' + (big - 1.5) + 'px ' + FONT, [a, an] = w < 34 ? ['', 0] : fit(s.name, cw - 5, f4), cx = w < 34 ? x + 1 : x + 4, bw = Math.max(Math.min(22, w - 2), an + 9), ch = a ? big * 2 + 6 : big + 7; plates.push([cx, top, bw, ch]); F.fillStyle = K.a(P.plate, .86); F.fillRect(cx, top, bw, ch); F.fillStyle = P[COLOR[s.mark]]; F.fillRect(cx, top, 2.5, ch); if (sel.sid === s.id) { F.strokeStyle = P.ink; F.lineWidth = 1; F.strokeRect(cx + .5, top + .5, bw - 1, ch - 1); } mark(F, cx + Math.min(12, bw / 2 + 1), top + big * .68 + 1.5, big * .37, s.mark, P, T); if (a) { F.font = f4; F.fillStyle = P.ink; F.fillText(a, cx + 6, top + big * 2 + 1.5); } continue; }
        here.slice(0, cols > 1 ? 4 : 3).forEach((s, i) => {
          const cx = x + 4 + (cols > 1 ? i * cw : 0), two = r.h * z > 74 && s.label, ch = two ? big * 2 + 9 : big + 7, cy = cols > 1 ? top : top + i * (ch + 2); const [a, an] = fit(s.name, cw - 30, f1), [b, bn] = two ? fit(s.label, cw - 14, f2) : ['', 0], bw = Math.min(cw - 2, Math.max(an + 27, bn + 13)); plates.push([cx, cy, bw, ch]);
          F.fillStyle = K.a(P.plate, .86); F.fillRect(cx, cy, bw, ch); F.fillStyle = P[COLOR[s.mark]]; F.fillRect(cx, cy, 2.5, ch); if (sel.sid === s.id) { F.strokeStyle = P.ink; F.lineWidth = 1; F.strokeRect(cx + .5, cy + .5, bw - 1, ch - 1); }
          mark(F, cx + 12, cy + big * .68 + 1.5, big * .37, s.mark, P, T); F.font = f1; F.fillStyle = P.ink; F.fillText(a, cx + 21, cy + big + 1); if (two) { F.font = f2; F.fillStyle = P.dim; F.fillText(b, cx + 8, cy + big * 2 + 3.5); }
        });
      }
      // over the heads: only what you should notice; at work the plate says it already
      for (const a of S.actors.values()) { if (a.leaving || a.riding || a.legs.length) continue; const sit = a.pose === 'sit' || a.pose === 'type' || a.pose === 'sitread' || a.pose === 'slump', m = a.mark; if (m === 'work' && z < 1.2 || m === 'rest' && z < .9 || a.helper && z < 1) continue; const px = X(a.x), py = Y(a.y - (a.pose === 'hail' ? 47 : sit ? 38 : 45) * (a.helper ? .93 : 1)); if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue; const q = clamp(4 + z * 1.7, 4.6, 8) * (a.helper ? .75 : 1); if (plates.some(p => px > p[0] - q && px < p[0] + p[2] + q && py > p[1] && py - q * 2.55 < p[1] + p[3])) continue; F.fillStyle = K.a(P.plate, .8); F.beginPath(); F.arc(px, py - q, q * 1.55, 0, 7); F.fill(); mark(F, px, py - q, q, m, P, T); }
      world(F);
    }
    function outline() { const one = (id, c, w) => { const r = id && L.rooms.find(q => q.id === id); if (!r) return; F.strokeStyle = c; F.lineWidth = w / cam.z; F.strokeRect(r.x - 1.5 / cam.z, r.y - r.h - 1.5 / cam.z, r.w + 3 / cam.z, r.h + 3 / cam.z); }; if (sel.hover !== sel.room) one(sel.hover, K.a(P.ink, .55), 1.2); one(sel.room, P.ink, 2); }

    // ---------------------------------------------------------------- camera
    // the whole building always fits, however small the window is
    const zMin = () => Math.min(Z0, whole().z);
    function bounds(c) { c.z = clamp(c.z, zMin(), Z1); const w = L.world, hw = W / 2 / c.z, hh = H / 2 / c.z; c.x = clamp(c.x, Math.min(w.x + hw * .5, w.x + w.w / 2) - inset.left / 2 / c.z, Math.max(w.x + w.w - hw * .5, w.x + w.w / 2)); c.y = clamp(c.y, Math.min(w.y + hh * .5, w.y + w.h / 2) - inset.top / 2 / c.z, Math.max(w.y + w.h - hh * .5, w.y + w.h / 2)); return c; }
    function set(c) { cam = bounds({ ...cam, ...c }); moved = stamp; dirty = true; }
    function fly(c, ms = 520) { const to = bounds({ ...cam, ...c }); if (calm() || !ms) { goal = null; set(to); moved = -1e9; return; } goal = { a: cam, b: to, at: stamp, ms }; }
    // `inset` = what a panel covers on the left or at the top; the picture is fitted beside it
    let inset = { left: 0, top: 0 };
    function box(x, y, w, h, pad = 24, most = 99) { const z = Math.min((W - inset.left - 2 * pad) / w, (H - inset.top - 2 * pad) / h, most); return { x: x + w / 2 - inset.left / 2 / z, y: y + h / 2 - inset.top / 2 / z, z }; }
    const whole = () => { const r = L.rooms, side = W > 900 ? 1 : .25, x0 = Math.min(...r.map(q => q.x)) - 150 * side, x1 = Math.max(...r.map(q => q.x + q.w)) + 130 * side, y0 = Math.min(...r.map(q => q.y - q.h), ...L.lifts.map(l => l.top)) - 30, y1 = Math.max(...r.map(q => q.y)) + 60; return box(x0, y0, x1 - x0, y1 - y0, 6); };
    const roomBox = id => { const r = L.rooms.find(q => q.id === id); return box(r.x - 24, r.y - r.h - 34, r.w + 48, r.h + 74, 20, 4.2); };
    function zoomAt(px, py, k) { goal = null; const p = toWorld(px, py), z = clamp(cam.z * k, zMin(), Z1); set({ z, x: p.x - (px - W / 2) / z, y: p.y - (py - H / 2) / z }); }
    function size() { const b = base.parentElement.getBoundingClientRect(); W = Math.max(50, b.width); H = Math.max(50, b.height); dpr = Math.min(2, root.devicePixelRatio || 1); for (const c of [base, fx]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px'; } hi = null; set({}); }

    // ---------------------------------------------------------------- one frame; returns the wait before the next one
    function frame(now, dt) {
      stamp = now; t += dt; step = dt; for (const h of hooks.step) h(dt);
      if (goal) { const k = clamp((now - goal.at) / goal.ms, 0, 1), e = ease(k), a = goal.a, b = goal.b, z = a.z * Math.pow(b.z / a.z, e), q = Math.abs(b.z / a.z - 1) < .01 ? e : (1 / a.z - 1 / z) / (1 / a.z - 1 / b.z); cam = { z, x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q }; moved = now; dirty = true; if (k >= 1) { cam = b; goal = null; } }
      const want = serviceOn ? 1 : 0; if (service !== want) { service = calm() ? want : clamp(service + Math.sign(want - service) * dt * 2.6, 0, 1); dirty = true; }
      let fading = false; for (const R of S.rooms.values()) if (R.fading) fading = true; if (fading) dirty = true;
      if (dirty) drawBase(now); drawFx();
      if (goal || service !== want || stamp - moved < 200) return 0;
      if (dirty || fading) return 26;
      if (calm()) return 1000;
      if (S.moving) return 26;                                               // thirty pictures a second are plenty for people who walk
      let wait = S.sessions.length ? 90 : 1000; for (const h of hooks.wait) { const w = h(); if (w != null) wait = Math.min(wait, w); } if (wait <= 45) return wait;
      for (const R of S.rooms.values()) if (R.light > .05 && R.rec.area !== 'lounge' && seen(R.rec.x, R.rec.y - R.rec.h, R.rec.w, R.rec.h) && useOf(R).any) return 45;
      return wait;
    }
    // time passes without a picture (pictures and tests only)
    function skip(dt) { t += dt; dirty = true; for (const h of hooks.step) h(dt); for (const R of S.rooms.values()) if (useOf(R).any || R.rec.area === 'lounge') R.tick = (R.tick || R.rec.seed) + dt; }
    function hitRoom(px, py) { const p = toWorld(px, py), list = L.rooms.filter(r => p.x >= r.x && p.x <= r.x + r.w && p.y <= r.y && p.y >= r.y - r.h); return (list.find(r => r.inside) || list[0] || {}).id || ''; }
    function setTheme(p) { P = p; maps.clear(); low = hi = null; touch(); }
    function setLayout(l) { L = l; svc = VF.services.createServices(L, r => { const k = kindOf(r); return k.spots && k.spots(r.w, r.h, r); }); maps.clear(); low = hi = null; touch(); }
    setLayout(L);
    return { frame, skip, size, set, fly, whole, roomBox, zoomAt, hitRoom, toWorld, setTheme, setLayout, touch, hooks, sel, X, Y, seen, get cam() { return cam; }, get P() { return P; }, get svc() { return svc; }, get W() { return W; }, get H() { return H; }, get t() { return t; },
      service(on, types, off) { serviceOn = !!on; only = types || null; this.linesOff = off || null; touch(); }, get inService() { return serviceOn; }, get inset() { return inset; }, set inset(v) { inset = { left: 0, top: 0, ...v }; }, drop(id) { for (const k of [...maps.keys()]) if (k.endsWith(':' + id)) maps.delete(k); touch(); } };
  }
  VF.view = { create, mark, COLOR, FONT };
})(typeof self !== 'undefined' ? self : this);
