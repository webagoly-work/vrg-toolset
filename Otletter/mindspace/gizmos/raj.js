// MindSpace · Raj (the swarm): silvery specks that live around the bodies and the threads.
// An add-on to mindspace.html through window.MindSpaceHook (frame + events). OFF until switched on by hand:
//   R = on / off · Shift+R = step through the behaviours (then back to free) · ?raj or #raj in the address = on.
// The choice is kept in localStorage 'mindspace-raj'. Nothing is drawn and nothing is computed while it is off.
// API for experiments: window.MindSpaceRaj = { on, off, toggle, lock(mode|null), rules, modes, stats }.
'use strict';
(function () {
  const TAU = Math.PI * 2;
  const MODES = ['kacsa', 'hal', 'meh', 'legy', 'magnes', 'kvantum', 'kering', 'kod'];
  const NAMES = { kacsa: 'kiskacsák', hal: 'halraj', meh: 'méhraj', legy: 'legyek', magnes: 'mágneses tér', kvantum: 'kvantumfelhő', kering: 'keringés', kod: 'ködfelhő' };

  // The rules: which behaviour may follow which (weights), how long one lasts (s), and how loose the whole thing is.
  // Change them live from the console (MindSpaceRaj.rules.hal.dur = [2, 4]) — that is what "rulable" means here.
  const RULES = {
    kacsa:   { next: { hal: 3, meh: 2, kod: 2, kering: 1, legy: 1 }, dur: [9, 18] },
    hal:     { next: { kacsa: 2, kering: 2, magnes: 2, kod: 1 }, dur: [10, 20] },
    meh:     { next: { legy: 3, kacsa: 2, kod: 1 }, dur: [7, 14] },
    legy:    { next: { meh: 2, hal: 2, kvantum: 2 }, dur: [5, 11] },
    magnes:  { next: { kering: 3, kvantum: 2, hal: 1 }, dur: [9, 16] },
    kvantum: { next: { kod: 3, magnes: 2, legy: 1 }, dur: [6, 12] },
    kering:  { next: { magnes: 2, kacsa: 2, hal: 2, kod: 1 }, dur: [10, 22] },
    kod:     { next: { kvantum: 2, kacsa: 2, hal: 2, meh: 1 }, dur: [8, 16] },
    blend: 2.2,       // seconds one behaviour takes to hand over to the next
    chaos: .12,       // chance a flock ignores the table and picks any behaviour
    contagion: .22,   // chance a flock copies a neighbour's behaviour instead (they "talk")
    perNode: [26, 50], perLink: 14, cap: 1500,
  };
  // how each behaviour moves: velocity damping (1/s), top speed (units/s), how visible
  const PHYS = {
    kacsa: { damp: 2.2, vmax: 3.2, a: 1 }, hal: { damp: .5, vmax: 2.6, a: 1 }, meh: { damp: 3, vmax: 5, a: 1 },
    legy: { damp: 4, vmax: 9, a: .9 }, magnes: { damp: 2, vmax: 3, a: 1 }, kvantum: { damp: 6, vmax: 9, a: .85 },
    kering: { damp: .05, vmax: 4.5, a: 1 }, kod: { damp: 2.5, vmax: 2.5, a: .9 },
  };
  const SILVER = ['#e8f0ff', '#cad7ff', '#f8f7ff', '#b9a8ff'];
  // a theme's look for the specks (MindSpaceRaj.skin): { cols: [4 colours], shape: 'dot' | 'dash', glow }; null = silver
  let SKIN = null;
  const HEXDIR = [0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)]);

  // ------------------------------------------------------------------ small tools
  const rnd = (a, b) => a + Math.random() * (b - a);
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.4;
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const SP = new Map();
  function sprite(c) {
    let s = SP.get(c); if (s) return s;
    s = document.createElement('canvas'); s.width = s.height = 32;
    const x = s.getContext('2d'), [r, g, b] = rgb(c), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    [[0, 1], [.2, .6], [.5, .15], [1, 0]].forEach(([p, a]) => gr.addColorStop(p, `rgba(${r},${g},${b},${a})`));
    x.fillStyle = gr; x.fillRect(0, 0, 32, 32); SP.set(c, s); return s;
  }
  function pickWeighted(table) {
    const e = Object.entries(table), sum = e.reduce((s, [, w]) => s + w, 0); let k = Math.random() * sum;
    for (const [m, w] of e) { if ((k -= w) <= 0) return m; } return e[0][0];
  }
  const bez = (p0, c, p1, u) => { const k = 1 - u; return [k * k * p0.x + 2 * k * u * c[0] + u * u * p1.x, k * k * p0.y + 2 * k * u * c[1] + u * u * p1.y]; };

  // ------------------------------------------------------------------ state
  let on = false, lock = null, last = 0, total = 0;
  const flocks = new Map(), strays = [];
  const ptr = { x: 0, y: 0, in: false, downX: 0, downY: 0, moved: 0 };
  const pending = { born: new Set(), fusion: [], ripple: new Set(), pinned: null };

  function mkP(i) {
    const a = Math.random() * TAU, d = .6 + Math.random() * 2.2;
    const u = 1 - 2 * Math.random(), q = Math.sqrt(1 - u * u), b = Math.random() * TAU;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, vx: 0, vy: 0, i, s: Math.random(), ph: Math.random() * TAU,
      q: Math.random() < .5 ? -1 : 1, tx: 0, ty: 0, wait: 0, R: 1.2 + Math.random() * 1.8,
      hx: Math.cos(b) * q, hy: u, hz: Math.sin(b) * q, ghost: Math.random() < .35, flash: 0, sz: .7 + Math.random() * 1.3, ci: i % 4 };
  }
  function mkFlock(key, kind, n, tint, seedMode) {
    const F = { key, kind, P: [], mode: null, prev: null, mix: 1, timer: 0, sx: null, sy: null, unit: 40, tint: tint || '#b9a8ff',
      L: { x: 0, y: 0, ph: Math.random() * TAU }, shape: Math.random() * 4 | 0, axis: Math.random() * TAU, orb: 's',
      seen: 0, fade: 0, dim: 1, fog: 1, chase: null, cols: null };
    F.cols = SILVER.map(c => mix(c, F.tint, .22));
    for (let i = 0; i < n; i++) F.P.push(mkP(i));
    setMode(F, seedMode || choose(F)); F.mix = 1;
    return F;
  }
  function setMode(F, m) {
    if (F.mode === m) return;
    F.prev = F.mode; F.mode = m; F.mix = F.prev ? 0 : 1;
    F.timer = rnd(...RULES[m].dur);
    if (m === 'kvantum') { F.orb = ['s', 'p', 'd'][Math.random() * 3 | 0]; F.P.forEach(p => sampleOrbital(F, p)); }
    if (m === 'legy') F.P.forEach(p => { p.wait = 0; newFlyTarget(p); });
    if (m === 'kod') F.shape = (F.shape + 1 + (Math.random() * 3 | 0)) % 4;
  }
  function choose(F) {
    if (lock) return lock;
    const cur = F.mode;
    if (!cur || Math.random() < RULES.chaos) { const o = MODES.filter(m => m !== cur); return o[Math.random() * o.length | 0]; }
    if (Math.random() < RULES.contagion) {
      const others = [...flocks.values()].filter(x => x !== F && x.mode !== cur);
      if (others.length) return others[Math.random() * others.length | 0].mode;
    }
    return pickWeighted(RULES[cur].next);
  }
  const weight = (F, m) => (F.mode === m ? F.mix : 0) + (F.prev === m ? 1 - F.mix : 0);

  function sampleOrbital(F, p) {
    const ax = F.axis;
    let x, y;
    if (F.orb === 's') { const r = .4 - Math.log(Math.random() + 1e-6) * .7, a = Math.random() * TAU; x = Math.cos(a) * r; y = Math.sin(a) * r; }
    else {
      const lobes = F.orb === 'p' ? 2 : 4, k = Math.random() * lobes | 0, dir = ax + k * TAU / lobes;
      const along = .6 - Math.log(Math.random() + 1e-6) * .55, perp = gauss() * .3;
      x = Math.cos(dir) * along - Math.sin(dir) * perp; y = Math.sin(dir) * along + Math.cos(dir) * perp;
    }
    const m = Math.min(1, 3.2 / (Math.hypot(x, y) || 1)); p.tx = x * m; p.ty = y * m;
  }
  function newFlyTarget(p) {
    const jump = Math.min(2.6, .25 / Math.pow(Math.random() + .02, .7)), a = Math.random() * TAU;
    let x = p.x + Math.cos(a) * jump, y = p.y + Math.sin(a) * jump; const d = Math.hypot(x, y);
    if (d > 3) { x *= 2.4 / d; y *= 2.4 / d; }
    p.tx = x; p.ty = y;
  }
  // the home of a speck in the self-reforming cloud (pontfelhő)
  function home(F, p, n, t, ctx) {
    if (F.kind === 'link' && F.curve) {
      const u = (p.s + t * .03 * (p.q)) % 1, uu = u < 0 ? u + 1 : u, c = F.curve, q = bez(c.p0, c.c, c.p1, uu);
      const w = Math.sin(uu * TAU * 2 + t + p.ph) * .35;
      return [(q[0] - F.sx) / F.unit + w * c.nx, (q[1] - F.sy) / F.unit + w * c.ny];
    }
    const i = p.i, th = i / n * TAU;
    switch (F.shape) {
      case 0: { const a = t * .2, x = p.hx * Math.cos(a) + p.hz * Math.sin(a); return [x * 1.7, p.hy * 1.7]; }          // a turning shell
      case 1: { const a = th + t * .15; return [Math.cos(a) * (2.1 + p.s * .3), Math.sin(a) * (2.1 + p.s * .3) * .38]; } // a ring
      case 2: { const a = p.s * TAU * 2 + t * .2, r = .5 + p.s * 2; return [Math.cos(a) * r, Math.sin(a) * r * .5]; }    // spiral arms
      default: { const a = th + t * .1; return [Math.sin(a) * 2.2, Math.sin(a) * Math.cos(a) * 1.5]; }                  // a figure eight
    }
  }

  // ------------------------------------------------------------------ one behaviour's push on one speck (units/s²)
  function accel(F, p, m, t, dt, ctx) {
    const n = F.P.length, L = F.L, d = Math.hypot(p.x, p.y) || 1e-3;
    const P = ctx.p;                                    // the pointer in this flock's units, or null
    let ax = 0, ay = 0, pd = 0, dx = 0, dy = 0;
    if (P) { dx = p.x - P.x; dy = p.y - P.y; pd = Math.hypot(dx, dy) || 1e-3; }
    const near = P && pd < 2.6;
    switch (m) {
      case 'kacsa': {                                   // ducklings: each follows the one in front, the first follows mother
        const lead = p.i === 0 ? L : F.P[p.i - 1], sp = Math.hypot(lead.vx || 0, lead.vy || 0) || 1;
        const gx = p.i === 0 ? L.x : lead.x - (lead.vx / sp) * .11, gy = p.i === 0 ? L.y : lead.y - (lead.vy / sp) * .11;
        ax = (gx - p.x) * 16 + ((lead.vx || 0) - p.vx) * 7; ay = (gy - p.y) * 16 + ((lead.vy || 0) - p.vy) * 7;
        ax += Math.sin(t * 3 + p.ph) * .3; ay += Math.cos(t * 2.6 + p.ph) * .3;
        if (near) { ax += dx / (pd * pd) * 1.2; ay += dy / (pd * pd) * 1.2; }
        break;
      }
      case 'hal': {                                     // a school of fish: apart, along, together, home; flee the hand
        const c = ctx.flock;
        ax = (c.cx - p.x) * .6 + (c.vx - p.vx) * 1.2 + (L.x - p.x) * .35;
        ay = (c.cy - p.y) * .6 + (c.vy - p.vy) * 1.2 + (L.y - p.y) * .35;
        for (const q of F.P) { if (q === p) continue; const ex = p.x - q.x, ey = p.y - q.y, e2 = ex * ex + ey * ey; if (e2 < .09 && e2 > 1e-6) { ax += ex / e2 * .06; ay += ey / e2 * .06; } }
        if (d > 3.2) { ax -= p.x / d * (d - 3.2) * 4; ay -= p.y / d * (d - 3.2) * 4; }
        if (near) { ax += dx / (pd * pd) * 3; ay += dy / (pd * pd) * 3; }
        ax += Math.sin(t * .7 + p.ph) * .4; ay += Math.cos(t * .9 + p.ph) * .4;
        break;
      }
      case 'meh': {                                     // bees: tight figure eights around a wandering flower, curious of the hand
        const tt = t * (3 + p.s * 2) + p.ph, k = .7 + p.s;
        let fx = L.x * .6, fy = L.y * .6;
        if (near) { fx = fx * .4 + P.x * .6; fy = fy * .4 + P.y * .6; }
        ax = (fx + Math.sin(tt) * .55 * k - p.x) * 22 + gauss() * 3;
        ay = (fy + Math.sin(2 * tt) * .28 * k - p.y) * 22 + gauss() * 3;
        break;
      }
      case 'legy': {                                    // flies: dart, stop, dart; heavy-tailed jumps; scatter from the hand
        if (p.wait > 0) { p.wait -= dt; ax = gauss() * 2; ay = gauss() * 2; }
        else {
          const ex = p.tx - p.x, ey = p.ty - p.y, e = Math.hypot(ex, ey) || 1e-3;
          const go = Math.min(1, e / .5); ax = ex / e * 40 * go - p.vx * (1 - go) * 12; ay = ey / e * 40 * go - p.vy * (1 - go) * 12;
          if (e < .22) { p.wait = rnd(.08, .9); newFlyTarget(p); }
          else if (Math.random() < dt * .6) newFlyTarget(p);
        }
        if (near) { ax += dx / (pd * pd) * 6; ay += dy / (pd * pd) * 6; if (pd < 1) p.wait = 0; }
        break;
      }
      case 'magnes': {                                  // a magnetic dipole: specks ride the field lines; the hand is a pole
        const a = F.axis + t * .1, mx = Math.cos(a), my = Math.sin(a), rx = p.x / d, ry = p.y / d, md = mx * rx + my * ry;
        let bx = 3 * md * rx - mx, by = 3 * md * ry - my; const b = Math.hypot(bx, by) || 1; bx /= b; by /= b;
        const v = 1.6 * (.6 + p.s) * p.q;
        ax = (bx * v - p.vx) * 4; ay = (by * v - p.vy) * 4;
        if (d < .45 || d > 3.3) { const s = Math.random() < .5 ? 1 : -1, j = gauss() * .25; p.x = (mx * s - my * j) * .7; p.y = (my * s + mx * j) * .7; p.vx = p.vy = 0; p.flash = .5; }
        if (near) { const f = -p.q * .9 / Math.max(.25, pd * pd * pd); ax += dx * f; ay += dy * f; }
        break;
      }
      case 'kvantum': {                                 // a quantum cloud: jitter in an orbital, tunnel now and then; looking calms it
        const calm = near ? Math.min(1, pd / 2.6) * .8 + .2 : 1;
        ax = (p.tx - p.x) * 30 + gauss() * 30 * calm; ay = (p.ty - p.y) * 30 + gauss() * 30 * calm;
        if (Math.random() < dt * .5 * calm) { sampleOrbital(F, p); p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; p.flash = 1; }
        if (Math.random() < dt * .05) F.orb = ['s', 'p', 'd'][Math.random() * 3 | 0];
        break;
      }
      case 'kering': {                                  // natural orbits: softened gravity plus a nudge toward a round path
        // softened (Plummer) gravity fades to nothing at the centre, so no speck is trapped there
        const G = 6, eps2 = .36, r = d, rx = p.x / r, ry = p.y / r, s3 = Math.pow(r * r + eps2, 1.5);
        ax = -G * p.x / s3; ay = -G * p.y / s3;
        const vc = Math.sqrt(G * r * r / s3) * p.q; ax += (-ry * vc - p.vx) * 2; ay += (rx * vc - p.vy) * 2;
        ax -= rx * (r - p.R) * 4; ay -= ry * (r - p.R) * 4;
        if (near) { const f = -.6 / Math.max(.2, pd * pd * pd); ax += dx * f; ay += dy * f; }
        break;
      }
      case 'kod': {                                     // a mist that keeps re-forming its shape; the hand stirs it
        const h = home(F, p, n, t, ctx);
        ax = (h[0] - p.x) * 6 + Math.sin(p.y * 1.7 + t * .9 + p.ph) * 1.2;
        ay = (h[1] - p.y) * 6 + Math.cos(p.x * 1.5 - t * .8 + p.ph) * 1.2;
        if (near) { ax += dx / (pd * pd) * 3.5; ay += dy / (pd * pd) * 3.5; }
        break;
      }
    }
    return [ax, ay];
  }

  // ------------------------------------------------------------------ the frame
  function sync(ctx, now) {
    const seen = new Set();
    for (const v of ctx.nodes) {
      const key = 'n:' + v.o.id; seen.add(key);
      let F = flocks.get(key);
      if (!F) {
        const n = Math.round(RULES.perNode[0] + (RULES.perNode[1] - RULES.perNode[0]) * (v.T.energia || .5));
        if (total + n > RULES.cap) continue;
        const born = pending.born.has(v.o.id);
        F = mkFlock(key, 'node', n, v.T.szin, born ? 'kod' : null);
        if (born) { F.P.forEach(p => { p.x *= .05; p.y *= .05; }); pending.born.delete(v.o.id); }
        flocks.set(key, F); total += n;
      }
      F.seen = now; F.v = v;
      F.ax = v.p.x; F.ay = v.p.y; F.unit = Math.max(6, v.r * .9); F.z = v.p.z;
    }
    const POS = new Map(ctx.nodes.map(v => [v.o.id, v]));
    let k = 0;
    for (const l of ctx.links || []) {
      if (k >= 30) break;
      const A = POS.get(l.a.id), B = POS.get(l.b.id); if (!A || !B) continue;
      const key = 'l:' + l.a.id + '|' + l.b.id; seen.add(key); k++;
      let F = flocks.get(key);
      if (!F) {
        const n = RULES.perLink + (l.sz ? 8 : 0); if (total + n > RULES.cap) continue;
        F = mkFlock(key, 'link', n, A.T.szin, null); flocks.set(key, F); total += n;
      }
      const p0 = A.p, p1 = B.p, dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.hypot(dx, dy) || 1;
      const hull = Math.sin(ctx.t * .6 + l.seed * TAU) * .12 + .08, c = [(p0.x + p1.x) / 2 - dy * hull, (p0.y + p1.y) / 2 + dx * hull];
      const u = .5 + .38 * Math.sin(ctx.t * .2 + F.axis), q = bez(p0, c, p1, u);
      F.curve = { p0, p1, c, nx: -dy / len, ny: dx / len };
      F.seen = now; F.ax = q[0]; F.ay = q[1]; F.unit = Math.max(5, (A.r + B.r) * .3); F.z = (p0.z + p1.z) / 2;
      F.ids = [l.a.id, l.b.id];
    }
    // flocks whose body is gone (deleted, or behind the eye for a while) fade and go
    for (const [key, F] of flocks) {
      if (seen.has(key)) { F.fade = Math.min(1, F.fade + .03); continue; }
      F.fade -= .02;
      if (F.fade <= 0 || now - F.seen > 6000) { flocks.delete(key); total -= F.P.length; }
    }
  }

  function step(F, t, dt, ctx) {
    if (F.sx == null) { F.sx = F.ax; F.sy = F.ay; }
    const k = Math.min(1, dt * 7); F.sx += (F.ax - F.sx) * k; F.sy += (F.ay - F.sy) * k;   // a little lag: they trail the body
    F.mix = Math.min(1, F.mix + dt / RULES.blend);
    F.timer -= dt;
    const pin = pending.pinned && F.kind === 'node' && F.key === 'n:' + pending.pinned;
    if (pin && F.mode !== 'kering') setMode(F, 'kering');
    else if (lock && F.mode !== lock) setMode(F, lock);
    else if (F.timer <= 0 && !pin) setMode(F, choose(F));

    // mother duck: wanders around the body, or marches to a child after a fusion
    const L = F.L;
    if (F.chase && ctx.now < F.chase.until) {
      const C = ctx.pos.get(F.chase.id);
      if (C) { L.x += ((C.p.x - F.sx) / F.unit - L.x) * Math.min(1, dt * 1.5); L.y += ((C.p.y - F.sy) / F.unit - L.y) * Math.min(1, dt * 1.5); }
    } else {
      F.chase = null;
      L.ph += dt * (.35 + .2 * Math.sin(t * .13 + F.axis));
      const R = F.kind === 'link' ? .6 : 2.1 + .5 * Math.sin(t * .21 + F.axis);
      const nx = Math.cos(L.ph) * R, ny = Math.sin(L.ph * 1.7) * R * .55;
      if (dt > 0) { L.vx = (nx - L.x) / dt; L.vy = (ny - L.y) / dt; } L.x = nx; L.y = ny;
    }
    if (ctx.p0 && ctx.pointerIn) {
      const px = (ctx.p0.x - F.sx) / F.unit, py = (ctx.p0.y - F.sy) / F.unit;
      ctx.p = Math.hypot(px, py) < 4 ? { x: px, y: py } : null;
      if (ctx.p && weight(F, 'kacsa') > .3) { L.x += (px - L.x) * .02; L.y += (py - L.y) * .02; }
    } else ctx.p = null;

    let cx = 0, cy = 0, vx = 0, vy = 0;
    for (const p of F.P) { cx += p.x; cy += p.y; vx += p.vx; vy += p.vy; }
    const n = F.P.length || 1; ctx.flock = { cx: cx / n, cy: cy / n, vx: vx / n, vy: vy / n };

    const wc = F.mix, wp = 1 - wc, A = PHYS[F.mode], B = F.prev ? PHYS[F.prev] : A;
    const damp = A.damp * wc + B.damp * wp, vmax = A.vmax * wc + B.vmax * wp;
    for (const p of F.P) {
      let [ax, ay] = accel(F, p, F.mode, t, dt, ctx);
      if (wp > .001 && F.prev) { const [bx, by] = accel(F, p, F.prev, t, dt, ctx); ax = ax * wc + bx * wp; ay = ay * wc + by * wp; }
      p.vx += ax * dt; p.vy += ay * dt;
      p.vx -= p.vx * Math.min(1, damp * dt); p.vy -= p.vy * Math.min(1, damp * dt);
      const sp = Math.hypot(p.vx, p.vy); if (sp > vmax) { p.vx *= vmax / sp; p.vy *= vmax / sp; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (!isFinite(p.x) || !isFinite(p.y) || Math.hypot(p.x, p.y) > 12) { const a = Math.random() * TAU; p.x = Math.cos(a); p.y = Math.sin(a); p.vx = p.vy = 0; }
      if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 3);
    }
  }

  function draw(F, g, t, ctx) {
    const u = F.unit, fog = Math.max(.25, 1 - .6 * Math.max(0, Math.min(1, (F.z - 900) / 1700)));
    const dim = ctx.kijelolt && F.kind === 'node' && F.key !== 'n:' + ctx.kijelolt.id ? .45 : 1;
    const al = fog * dim * F.fade * (PHYS[F.mode].a * F.mix + (F.prev ? PHYS[F.prev].a * (1 - F.mix) : 0));
    if (al <= .01) return;
    const wq = weight(F, 'kvantum'), wk = weight(F, 'kod'), fast = weight(F, 'legy') + weight(F, 'hal') * .6;
    const sz0 = Math.max(1, Math.min(2.2, u / 30));
    for (const p of F.P) {
      const X = F.sx + p.x * u, Y = F.sy + p.y * u;
      if (X < -20 || Y < -20 || X > ctx.W + 20 || Y > ctx.H + 20) continue;
      const tw = .55 + .45 * Math.sin(t * (1.5 + p.s * 2) + p.ph), a = (.38 + .42 * p.sz / 2) * tw * al, c = SKIN ? SKIN.cols[p.ci] : F.cols[p.ci], s = p.sz * sz0;
      g.globalAlpha = Math.min(1, a); g.fillStyle = c;
      if (SKIN && SKIN.shape === 'dash') {             // a data packet: a short stroke on the nearest hex direction
        const d = HEXDIR[((Math.round(Math.atan2(p.vy, p.vx) / (Math.PI / 3)) % 6) + 6) % 6], l = s * 2.2;
        g.strokeStyle = c; g.lineWidth = Math.max(1, s * .7); g.beginPath(); g.moveTo(X - d[0] * l, Y - d[1] * l); g.lineTo(X + d[0] * l, Y + d[1] * l); g.stroke();
      } else g.fillRect(X - s / 2, Y - s / 2, s, s);
      if (fast > .3) {
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 1.8) { g.globalAlpha = Math.min(1, a * .5 * fast); g.strokeStyle = c; g.lineWidth = s * .6; g.beginPath(); g.moveTo(X, Y); g.lineTo(X - p.vx * u * .025, Y - p.vy * u * .025); g.stroke(); }
      }
      if (p.i % 3 === 0 && (!SKIN || SKIN.glow)) { const r = s * 4.5; g.globalAlpha = Math.min(1, a * .5); g.drawImage(sprite(c), X - r, Y - r, r * 2, r * 2); }
      if (wk > .2 && p.i % 5 === 0) { const r = u * .45; g.globalAlpha = Math.min(1, .07 * wk * al); g.drawImage(sprite(F.cols[0]), X - r, Y - r, r * 2, r * 2); }
      if (wq > .25 && p.ghost) { g.globalAlpha = Math.min(1, a * .35 * wq); g.fillRect(F.sx - p.x * u - s / 2, F.sy - p.y * u - s / 2, s, s); }
      if (p.flash > 0) { const r = s * 6 * p.flash; g.globalAlpha = Math.min(1, p.flash * .6 * al); g.drawImage(sprite('#ffffff'), X - r, Y - r, r * 2, r * 2); }
    }
  }

  function frame(ctx) {
    if (!on) return;
    const now = ctx.now, dt = ctx.lassu ? 0 : Math.min(.05, Math.max(0, (now - (last || now)) / 1000)); last = now;
    const t = ctx.lassu ? 0 : now / 1000;
    for (const F of pending.fusion.splice(0)) {            // before sync, so the child is born as a forming cloud
      for (const id of [F.a, F.b]) { const fl = flocks.get('n:' + id); if (fl) { setMode(fl, 'kacsa'); fl.chase = { id: F.child, until: now + 4500 }; } }
      pending.born.add(F.child);
    }
    sync(ctx, now);
    ctx.pos = new Map(ctx.nodes.map(v => [v.o.id, v]));
    ctx.p0 = ptr; ctx.pointerIn = ptr.in;
    for (const id of pending.ripple) { const fl = flocks.get('n:' + id); if (fl) fl.P.forEach(p => { const d = Math.hypot(p.x, p.y) || 1; p.vx += p.x / d * 2.2; p.vy += p.y / d * 2.2; }); }
    pending.ripple.clear();

    const g = ctx.g; g.save(); g.globalCompositeOperation = 'lighter';
    for (const F of flocks.values()) { if (now - F.seen < 50) { step(F, t, dt, ctx); draw(F, g, t, ctx); } }
    // strays: specks thrown off by a deleted idea, or rising from the dock while someone types
    for (let i = strays.length - 1; i >= 0; i--) {
      const s = strays[i]; s.life -= dt;
      if (s.life <= 0) { strays.splice(i, 1); continue; }
      s.vx += Math.sin(s.y * .02 + t + s.ph) * 30 * dt; s.vy += (s.up ? -40 : 0) * dt; s.vx *= .985; s.vy *= .985;
      s.x += s.vx * dt; s.y += s.vy * dt;
      g.globalAlpha = Math.min(1, s.life / s.max) * .6; g.fillStyle = s.c; g.fillRect(s.x - s.sz / 2, s.y - s.sz / 2, s.sz, s.sz);
    }
    g.restore();
  }

  // ------------------------------------------------------------------ the page's events
  function event(name, d) {
    if (!on) return;
    const o = d && d.o;
    if (name === 'csendul' && o) { if (d.mod === 'szul' && !flocks.has('n:' + o.id)) pending.born.add(o.id); else pending.ripple.add(o.id); }
    if (name === 'valaszt' && o) pending.pinned = o.id;
    if (name === 'bezar') pending.pinned = null;
    if (name === 'fuzio' && d.a && d.b && o) pending.fusion.push({ a: d.a.id, b: d.b.id, child: o.id });
    if (name === 'torol' && o) {
      const F = flocks.get('n:' + o.id);
      if (F && F.sx != null) {
        for (const p of F.P) { const a = Math.atan2(p.y, p.x) + gauss() * .3, v = rnd(40, 160); strays.push({ x: F.sx + p.x * F.unit, y: F.sy + p.y * F.unit, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(1, 2.4), max: 2.4, sz: p.sz, c: F.cols[p.ci], ph: p.ph }); }
        flocks.delete(F.key); total -= F.P.length;
      }
    }
  }

  // ------------------------------------------------------------------ the hand: point, swat, type
  const cv = document.getElementById('ter');
  if (cv) {
    cv.addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.in = true; ptr.moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); }, { passive: true });
    cv.addEventListener('pointerleave', () => { ptr.in = false; }, { passive: true });
    cv.addEventListener('pointerdown', e => { ptr.downX = e.clientX; ptr.downY = e.clientY; ptr.moved = 0; ptr.in = true; }, { passive: true });
    cv.addEventListener('pointerup', e => {
      if (!on || Math.hypot(e.clientX - ptr.downX, e.clientY - ptr.downY) > 6) return;
      for (const F of flocks.values()) {                 // a swat: everything near the tap scatters
        if (F.sx == null) continue;
        for (const p of F.P) {
          const X = F.sx + p.x * F.unit, Y = F.sy + p.y * F.unit, dx = X - e.clientX, dy = Y - e.clientY, dd = Math.hypot(dx, dy);
          if (dd < 140) { const f = (1 - dd / 140) * 9 * (weight(F, 'legy') > .3 ? 1.8 : 1); p.vx += dx / (dd || 1) * f; p.vy += dy / (dd || 1) * f; p.wait = 0; }
        }
      }
    }, { passive: true });
  }
  const dock = document.getElementById('uj');
  if (dock) dock.addEventListener('input', () => {
    if (!on) return;
    const r = dock.getBoundingClientRect();
    for (let i = 0; i < 3; i++) strays.push({ x: rnd(r.left + 20, r.right - 20), y: r.top - 4, vx: rnd(-20, 20), vy: rnd(-60, -20), life: rnd(1.5, 3), max: 3, sz: rnd(.8, 1.8), c: SILVER[i % 4], ph: Math.random() * TAU, up: true });
  });

  // ------------------------------------------------------------------ switching it on, by hand only
  let sayT;
  function say(s) { const el = document.getElementById('allapot'); if (!el) return; el.textContent = s; clearTimeout(sayT); sayT = setTimeout(() => { if (el.textContent === s) el.textContent = ''; }, 3500); }
  // the shared switch set (gizmos/hooks.js), when the page has one: the switchboard and R are then the same switch
  const SW = window.MindSpace && window.MindSpace.switches;
  // by: 'person' (a key, the switchboard) is remembered; 'code' (the console API) lasts this visit; 'sync' follows the switchboard
  function store(by) {
    try { localStorage.setItem('mindspace-raj', on ? '1' : '0'); } catch (e) { /* no storage: the choice lasts this visit */ }
    if (SW && by === 'person') SW.set('gizmo.raj', on, { by });
  }
  function setOn(v, quiet, by) {
    on = !!v; last = 0;
    if (!on) { flocks.clear(); strays.length = 0; total = 0; }
    store(by || 'code'); if (!quiet) say(on ? 'Raj: be — R kikapcsolja, Shift+R viselkedést vált' : 'Raj: ki');
  }
  function cycle() {
    const i = lock ? MODES.indexOf(lock) : -1;
    lock = i + 1 < MODES.length ? MODES[i + 1] : null;
    if (!on) setOn(true, true, 'person');
    say(lock ? 'Raj: ' + NAMES[lock] + ' (rögzítve)' : 'Raj: szabad viselkedés');
  }
  addEventListener('keydown', e => {
    const tg = e.target, typing = tg && (tg.tagName === 'TEXTAREA' || tg.tagName === 'INPUT' || tg.isContentEditable);
    if (typing || e.ctrlKey || e.altKey || e.metaKey || (e.key !== 'r' && e.key !== 'R')) return;
    if (e.shiftKey) cycle(); else setOn(!on, false, 'person');
  });
  let want = false;
  try { want = localStorage.getItem('mindspace-raj') === '1'; } catch (e) { /* ignore */ }
  if (SW && SW.isOn('gizmo.raj')) want = true;
  if (/[?&#]raj\b/.test(location.search + location.hash)) want = true;   // typing the address is a person's act
  if (want) setOn(true, true);
  if (SW) SW.on(id => { if (id !== 'gizmo.raj' && id !== '*') return; const v = SW.isOn('gizmo.raj'); if (v !== on) setOn(v, false, 'sync'); });

  const H = window.MindSpaceHook;   // the bus (gizmos/hooks.js), when loaded
  if (window.MindSpaceHooks) window.MindSpaceHooks.add('raj', { frame, event, order: 10 });
  else if (H && H.add) { H.add('frame', frame); H.add('event', event); } else window.MindSpaceHook = { frame, event };
  window.MindSpaceRaj = {
    on: () => setOn(true), off: () => setOn(false), toggle: () => setOn(!on),
    lock(m) { lock = m && MODES.includes(m) ? m : null; return lock; },
    rules: RULES, phys: PHYS, modes: MODES.slice(), names: NAMES,
    // a copy of one flock (positions in its own units), for checks and experiments; never the live objects
    peek(key) { const F = key ? flocks.get(key) : flocks.values().next().value; return F ? { key: F.key, kind: F.kind, mode: F.mode, prev: F.prev, mix: F.mix, unit: F.unit, P: F.P.map(p => ({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, R: p.R })) } : null; },
    keys: () => [...flocks.keys()],
    skin(sk) { SKIN = sk && Array.isArray(sk.cols) && sk.cols.length >= 4 ? sk : null; return SKIN; },
    stats: () => ({ on, lock, flocks: flocks.size, specks: total, strays: strays.length,
      modes: [...flocks.values()].reduce((m, F) => (m[F.mode] = (m[F.mode] || 0) + 1, m), {}) }),
  };
})();
