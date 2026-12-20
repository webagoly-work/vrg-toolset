// Ötlettér · the Tér (the shell): the prototype's space, camera, threads, card, star map, capsule and sound, now
// reading and writing the vrg-otlettar store (Otletter/core). Every change: core call → commit() → sync adapter.
// Features plug in through OtletterApp.{bodies, inputs, engines, sync, providers} (docs/otlettar/HARNESS.md).
'use strict';
(function (App) {
  const O = globalThis.Otlettar;
  const $ = i => document.getElementById(i);
  const cv = $('ter'), g = cv.getContext('2d'), D = App.draw;
  const { korong, mix, rnd, SO, LI } = D;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ------------------------------------------------------------------ state
  let store = O.newStore();
  let syncer = null, engineId = 'offline';
  let selected = null, selectedSeed = null, hover = null, hoverSeed = null, fuseFrom = null;
  const born = {}, fuseAnim = {};
  const kam = { yaw: .3, pitch: -.12, dist: 1250, cel: 1250, fy: .3, fp: -.12, cx: 0, cy: 0, cz: 0, tx: 0, ty: 0, tz: 0 };
  let W = 0, H = 0, DPR = 1, holding = false, vY = 0, vP = 0;
  const byId = id => store.ideas.find(i => i.id === id) || null;

  // ------------------------------------------------------------------ bodies of ideas (cached; derived from the text)
  const VEIL = { forma: 'csillag', szin: '#8d8aa8', szin2: '#3a3850', mozgas: 'lebeg', energia: .5, nev: 'Privát ötlet', megtestesules: 'A szövege PIN-nel zárva; csak a teste és a dátuma látszik.' };
  const tCache = new Map();
  function bodyT(i) {
    const c = tCache.get(i.id);
    if (c && c.priv === i.private && c.form === i.body.form && c.legacy === i.body.legacy && c.seed === i.body.seed && c.text === i.text) return c.T;
    const T = i.private ? Object.assign({}, VEIL, { forma: O.FORMAK[i.body.form] ? i.body.form : 'csillag' })
      : (i.body.legacy ? i.body.legacy : O.bodyOf(i.text, i.body.seed));
    tCache.set(i.id, { priv: i.private, form: i.body.form, legacy: i.body.legacy, seed: i.body.seed, text: i.text, T });
    return T;
  }
  const titleOf = i => i.private ? 'Privát ötlet' : (i.title || bodyT(i).nev || i.text.slice(0, 40));
  const helyCache = new Map();   // a position for ideas that have none in the store (imported ones); never saved
  const posOf = i => i.pos.space || helyCache.get(i.id) || (helyCache.set(i.id, O.hely(O.hash(i.id))), helyCache.get(i.id));
  const gCache = new Map();
  function geo(i, form) {
    const k = i.id + form; let G = gCache.get(k); if (G) return G;
    const b = App.bodies.get(form);
    G = b && b.geometry ? b.geometry(rnd(O.hash(k)), bodyT(i), i) : {};
    gCache.set(k, G); return G;
  }

  // ------------------------------------------------------------------ save
  let saveTimer = null, saveNote = '';
  function commit(now) {
    App.events.emit('commit', store);
    refreshCount();
    clearTimeout(saveTimer);
    const run = async () => {
      if (!syncer) return;
      try { await syncer.save(O.serialize(store)); saveNote = ''; }
      catch (e) { saveNote = 'nem ment'; say('A mentés nem ment át — próbáld újra.'); }
      showStore();
    };
    if (now) return run(); saveTimer = setTimeout(run, 150);
  }
  function showStore() { $('tar').textContent = syncer ? 'tár: ' + syncer.label + (saveNote ? ' · ' + saveNote : '') : 'tár: nincs (csak ez a lap)'; }

  // ------------------------------------------------------------------ canvas size, nebula, stars, dust, vignette
  function size() { DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0); D.g = g; }
  addEventListener('resize', size); size();
  let PANO = null;
  (function () {
    const PW = 768, PH = 384, c = document.createElement('canvas'); c.width = PW; c.height = PH; const x = c.getContext('2d'), im = x.createImageData(PW, PH), d = im.data;
    const r = rnd(99), P = new Uint8Array(512); for (let i = 0; i < 256; i++) P[i] = i; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [P[i], P[j]] = [P[j], P[i]]; } for (let i = 0; i < 256; i++) P[i + 256] = P[i];
    const h = (i, j) => P[(P[i & 255] + (j & 255)) & 511] / 255;
    const vn = (X, Y, per) => { const ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), x0 = ((ix % per) + per) % per, x1 = (x0 + 1) % per, a = h(x0, iy), b = h(x1, iy), c2 = h(x0, iy + 1), e = h(x1, iy + 1); return a + (b - a) * ux + (c2 - a) * uy + (a - b - c2 + e) * ux * uy; };
    const fbm = (X, Y, o, per) => { let s = 0, am = .5, f = 1; for (let k = 0; k < o; k++) { s += am * vn(X * f, Y * f, per * f); am *= .5; f *= 2; } return s; };
    const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    let j = 0;
    function rows() {
      const end = Math.min(PH, j + 24);
      for (; j < end; j++) { const v = j / PH; for (let i = 0; i < PW; i++) { const u = i / PW, X = u * 8, Y = v * 4;
        const n1 = fbm(X, Y, 5, 8), n2 = fbm(X + 17.3, Y + 9.1, 4, 8), du = fbm(X * 2 + 3.7, Y * 2 + 1.3, 4, 16);
        const band = Math.exp(-(((v - .5 - .09 * Math.sin(u * 6.283)) / .2) ** 2));
        let den = Math.pow(Math.max(0, n1 - .32), 1.5) * 2.6 * (.35 + band); den *= 1 - sm(.48, .68, du) * .85;
        const pol = Math.sin(v * Math.PI); den *= pol;
        const t2 = n2, m = Math.max(0, n2 - .58) * 2.4;
        const R = (90 + (30 - 90) * t2) * den + 230 * m * den + 6 + band * pol * 14, G = (40 + (160 - 40) * t2) * den + 60 * m * den + 5 + band * pol * 12, B = (200 + (190 - 200) * t2) * den + 160 * m * den + 13 + band * pol * 22;
        const k = (j * PW + i) * 4; d[k] = Math.min(255, R); d[k + 1] = Math.min(255, G); d[k + 2] = Math.min(255, B); d[k + 3] = 255; } }
      if (j < PH) setTimeout(rows, 0); else { x.putImageData(im, 0, 0); PANO = c; }
    }
    setTimeout(rows, 30);
  })();
  const HOM = ['#9bb0ff', '#aabfff', '#cad7ff', '#f8f7ff', '#fff4ea', '#ffe7c4', '#ffd2a1', '#ffb56c'];
  const stars = []; { const r = rnd(7); for (let i = 0; i < 900; i++) { const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u), d = 1900 + r() * 1400, fen = Math.pow(r(), 6); stars.push({ x: Math.cos(a) * q * d, y: u * d, z: Math.sin(a) * q * d, m: .5 + fen * 2.4, f: r() * 6, c: HOM[(r() * r() * HOM.length * 1.6 | 0) % HOM.length], fen }); } }
  const dust = []; { const r = rnd(11); for (let i = 0; i < 110; i++) dust.push({ x: (r() * 2 - 1) * 1100, y: (r() * 2 - 1) * 600, z: (r() * 2 - 1) * 1100, v: r() * 6.283, c: r() < .5 ? '#b9a8ff' : '#7cf5d4' }); }
  let VIG = null;
  function vignette() { VIG = document.createElement('canvas'); VIG.width = W; VIG.height = H; const x = VIG.getContext('2d'), gr = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .62); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.72)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); }
  addEventListener('resize', vignette); vignette();

  function project(x, y, z) {
    x -= kam.cx; y -= kam.cy; z -= kam.cz;
    const cy = Math.cos(kam.yaw), sy = Math.sin(kam.yaw), cp = Math.cos(kam.pitch), sp = Math.sin(kam.pitch);
    let X = x * cy - z * sy, Z = x * sy + z * cy; let Y = y * cp - Z * sp; Z = y * sp + Z * cp; Z += kam.dist;
    if (Z < 40) return null; const f = Math.min(W, H) * 1.1 / Z; return { x: W / 2 + X * f, y: H / 2 + Y * f, s: f, z: Z };
  }

  // ------------------------------------------------------------------ threads: stored links (strong) + text kinship (light)
  const STOP = new Set(['hogy', 'amely', 'vagy', 'csak', 'mint', 'lesz', 'nincs', 'minden', 'olyan', 'ennek', 'annak', 'ezzel', 'azzal', 'valami', 'kell', 'lehet', 'mert', 'amit', 'ahol', 'akkor', 'majd', 'nagyon', 'sokkal', 'alapjan', 'kozott', 'mellett', 'szerint', 'otlet', 'otletek', 'arra', 'erre', 'ebben', 'abban', 'neki', 'hozza', 'olyat', 'ilyen', 'legyen', 'lenne', 'tudja', 'tudna']);
  const tok = s => new Set(s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !STOP.has(w)).map(w => w.slice(0, 5)));
  let threads = [], threadSig = '';
  function computeThreads() {
    const sig = store.ideas.map(i => i.id + i.text.length).join('|') + '#' + store.links.length;
    if (sig === threadSig) return; threadSig = sig;
    const ideas = store.ideas, T = ideas.map(i => i.private ? new Set() : tok(i.text)), L = [], deg = new Map(), strong = new Set();
    for (const l of store.links) { if (l.kind === 'rel') continue; strong.add(l.from + '>' + l.to); strong.add(l.to + '>' + l.from); L.push({ a: l.from, b: l.to, n: 3, strong: true, kind: l.kind, seed: (O.hash(l.from + l.to) % 1000) / 1000 }); }
    for (let i = 0; i < ideas.length; i++) for (let j = i + 1; j < ideas.length; j++) {
      const a = ideas[i], b = ideas[j]; if (strong.has(a.id + '>' + b.id)) continue;
      let n = 0; for (const w of T[i]) if (T[j].has(w)) n++;
      if (n) L.push({ a: a.id, b: b.id, n, strong: false, seed: (O.hash(a.id + b.id) % 1000) / 1000 });
    }
    L.sort((p, q) => q.n - p.n);
    threads = L.filter(l => { if (l.strong) return true; const fa = deg.get(l.a) || 0, fb = deg.get(l.b) || 0; if (fa >= 4 || fb >= 4) return false; deg.set(l.a, fa + 1); deg.set(l.b, fb + 1); return true; });
  }
  const bez = (p0, c, p1, u) => { const k = 1 - u; return [k * k * p0.x + 2 * k * u * c[0] + u * u * p1.x, k * k * p0.y + 2 * k * u * c[1] + u * u * p1.y]; };
  function drawThreads(t, now, POS) {
    computeThreads(); LI();
    for (const l of threads) {
      const A1 = POS.get(l.a), B1 = POS.get(l.b); if (!A1 || !B1) continue;
      const p0 = A1.p, p1 = B1.p, dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.hypot(dx, dy); if (len < 4) continue;
      const bend = Math.sin(t * .6 + l.seed * 6.283) * .12 + .08, c = [(p0.x + p1.x) / 2 - dy * bend, (p0.y + p1.y) / 2 + dx * bend];
      const fog = Math.max(.25, 1 - Math.max(0, (Math.max(p0.z, p1.z) - 900) / 1700)), hi = selected && (selected === l.a || selected === l.b), quiet = selected && !hi ? .5 : 1;
      const Ta = A1.T, Tb = B1.T, gr = g.createLinearGradient(p0.x, p0.y, p1.x, p1.y); gr.addColorStop(0, Ta.szin); gr.addColorStop(1, Tb.szin);
      g.strokeStyle = gr; g.lineWidth = (l.strong ? 1.8 : .8 + Math.min(3, l.n) * .45) * (hi ? 1.6 : 1); g.globalAlpha = fog * quiet * (hi ? .75 : (l.strong ? .45 : .2 + .06 * Math.min(3, l.n)));
      g.beginPath(); g.moveTo(p0.x, p0.y); g.quadraticCurveTo(c[0], c[1], p1.x, p1.y); g.stroke(); g.globalAlpha = 1; D.A = fog * quiet;
      const n = l.strong ? 3 : 1 + Math.min(2, l.n - 1); for (let k = 0; k < n; k++) { const u = (t * (l.strong ? .35 : .18) * (300 / Math.max(150, len)) + l.seed + k / n) % 1, q = bez(p0, c, p1, l.strong || k % 2 === 0 ? u : 1 - u); korong(q[0], q[1], l.strong ? 6 : 4, k % 2 ? Tb.szin : Ta.szin, .9); korong(q[0], q[1], 1.6, '#ffffff', .9); }
      D.A = 1;
    }
    for (const id in fuseAnim) {
      const f = fuseAnim[id], k = (now - f.t0) / 900, C = POS.get(id); if (k > 1.2) { delete fuseAnim[id]; continue; } if (!C) continue;
      [f.a, f.b].map(x => x && POS.get(x)).forEach((v, i) => { if (!v || k > 1 || k < 0) return; const e = k * k * (3 - 2 * k); for (let j = 0; j < 6; j++) { const kk = Math.max(0, e - j * .035), x = v.p.x + (C.p.x - v.p.x) * kk, y = v.p.y + (C.p.y - v.p.y) * kk; korong(x, y, 12 - j * 1.6, i ? '#ffd27a' : '#7cf5d4', .9 - j * .13); } });
    }
  }

  // ------------------------------------------------------------------ seeds orbiting an idea
  let seedHits = [];
  function drawSeeds(i, p, r, T, t) {
    const M = i.seeds || [];
    M.forEach((m, k) => {
      const a = t * .3 + k * 6.283 / M.length + (O.hash(i.id) % 100) / 16, R = r * 1.95 + 14, x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R * .38 - r * .1, s = Math.max(6, r * .15), front = Math.sin(a) > 0;
      for (let j = 1; j < 6; j++) { const b = a - j * .06; korong(p.x + Math.cos(b) * R, p.y + Math.sin(b) * R * .38 - r * .1, s * (1 - j * .13), T.szin, .35 - j * .06); }
      korong(x, y, s * 2.4, T.szin, .55 * (front ? 1 : .6)); korong(x, y, s * .9, '#ffffff', front ? .95 : .6);
      if (selectedSeed === m.id) { SO(); g.strokeStyle = 'rgba(124,245,212,.8)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, s * 2.6, 0, 6.283); g.stroke(); LI(); }
      seedHits.push({ id: i.id, seedId: m.id, x, y, s });
    });
  }

  // ------------------------------------------------------------------ the frame
  const t0 = performance.now(); let shown = [];
  function frame(now) {
    const t = reduced ? 0 : (now - t0) / 1000;
    if (!holding) { kam.fy += vY; kam.fp = Math.max(-.9, Math.min(.9, kam.fp + vP)); vY *= .94; vP *= .9; if (!selected && !reduced) kam.fy += .0005; }
    kam.yaw += (kam.fy - kam.yaw) * .12; kam.pitch += (kam.fp - kam.pitch) * .12; kam.dist += (kam.cel - kam.dist) * .07;
    kam.cx += (kam.tx - kam.cx) * .05; kam.cy += (kam.ty - kam.cy) * .05; kam.cz += (kam.tz - kam.cz) * .05;
    g.setTransform(DPR, 0, 0, DPR, 0, 0); D.g = g; D.A = 1; SO(); g.fillStyle = '#06050d'; g.fillRect(0, 0, W, H);
    if (PANO) { const S = Math.min(W, H) * 1.1, Pw = 6.283 * S, Ph = 3.1416 * S, PW = PANO.width, PH = PANO.height, k = PW / Pw; let sx = ((kam.yaw / 6.283) * PW) % PW; if (sx < 0) sx += PW; const top = H / 2 - kam.pitch * S - Ph / 2; let sy = -top * k, sh = H * k, dy = 0, dh = H; if (sy < 0) { dy = -sy / k; sh += sy; sy = 0; dh = sh / k; } if (sy + sh > PH) { sh = PH - sy; dh = sh / k; } const sw = W * k; if (sh > 0) { if (sx + sw <= PW) g.drawImage(PANO, sx, sy, sw, sh, 0, dy, W, dh); else { const w1 = PW - sx; g.drawImage(PANO, sx, sy, w1, sh, 0, dy, w1 / k, dh); g.drawImage(PANO, 0, sy, sw - w1, sh, w1 / k, dy, W - w1 / k, dh); } } }
    LI();
    for (const c of stars) { const p = project(c.x + kam.cx * .8, c.y + kam.cy * .8, c.z + kam.cz * .8); if (!p || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) continue; const tw = .55 + .45 * Math.sin(t * (1.2 + c.f * .3) + c.f * 7);
      if (c.fen > .25) { korong(p.x, p.y, c.m * 4, c.c, .35 * tw); if (c.fen > .6) { g.globalAlpha = .35 * tw; g.fillStyle = c.c; g.fillRect(p.x - c.m * 5, p.y - .4, c.m * 10, .8); g.fillRect(p.x - .4, p.y - c.m * 5, .8, c.m * 10); g.globalAlpha = 1; } }
      g.globalAlpha = .5 + .5 * tw; g.fillStyle = c.c; g.fillRect(p.x - c.m / 2, p.y - c.m / 2, c.m, c.m); }
    g.globalAlpha = 1;
    const motes = dust.map(m => ({ m, p: project(m.x + Math.sin(t * .1 + m.v) * 30, m.y + Math.cos(t * .13 + m.v) * 20, m.z) })).filter(o => o.p);
    const moteDraw = o => { const near = Math.max(0, 1 - o.p.z / 1400); korong(o.p.x, o.p.y, Math.min(160, 2 + near * near * 26 * o.p.s), o.m.c, .05 + near * .1); };
    motes.filter(o => o.p.z > 1000).forEach(moteDraw);
    shown = []; seedHits = [];
    for (const i of store.ideas) {
      const T = bodyT(i), ph = (O.hash(i.id) % 1000) / 159, tt = t + ph;
      let { x, y, z } = posOf(i); const m = T.mozgas;
      if (m === 'kering') { x += Math.cos(tt * .4) * 40; z += Math.sin(tt * .4) * 40; } else if (m === 'lebeg') y += Math.sin(tt * .7) * 30;
      const p = project(x, y, z); if (!p) continue;
      let r = (58 + T.energia * 34) * p.s; if (m === 'pulzal') r *= 1 + .12 * Math.sin(tt * 2.4);
      if (i.stage === 'seed') r *= .8;
      const b0 = born[i.id]; let k = 1; if (b0 != null) { k = Math.max(0, Math.min(1, (now - b0) / 1600)); r *= 1 - Math.pow(1 - k, 3); if (k >= 1 && now > b0) delete born[i.id]; }
      shown.push({ i, p, r, T, k });
    }
    shown.sort((a, b) => b.p.z - a.p.z);
    const POS = new Map(shown.map(v => [v.i.id, v]));
    drawThreads(t, now, POS);
    for (const v of shown) {
      const { p, r, T, i } = v, tt = t * (T.mozgas === 'forog' ? 1.8 : 1) + (O.hash(i.id) % 1000) / 159;
      if (p.x < -r * 3 || p.x > W + r * 3 || p.y < -r * 3 || p.y > H + r * 3) continue;
      const hi = i.id === selected || i.id === hover;
      let A = (1 - .6 * Math.max(0, Math.min(1, (p.z - 900) / 1700))) * (selected && !hi ? .45 : 1) * Math.max(0, Math.min(1, (p.z - 80) / 260));
      if (i.stage === 'dormant' || i.private) A *= .45; if (i.stage === 'question') A *= .7 + .3 * Math.abs(Math.sin(tt * 3));
      A *= App.bodies.alphaOf(i);
      if (A <= .01 || r > Math.max(W, H)) continue;
      D.A = A;
      if (v.k < 1) korong(p.x, p.y, r * 5 * (1 - v.k) + 30, '#ffffff', (1 - v.k) * .7);
      korong(p.x, p.y, r * (hi ? 2.8 : 2.1), i.stage === 'dormant' ? '#55526a' : T.szin2, hi ? .4 : .2);
      g.setTransform(DPR, 0, 0, DPR, p.x * DPR, p.y * DPR); if (T.mozgas === 'forog') g.rotate(Math.sin(tt * .3) * .3);
      const form = App.bodies.chooser(i, T), body = App.bodies.get(form) && !App.bodies.get(form).planned ? App.bodies.get(form) : App.bodies.get('csillag');
      try { body.draw(D, r, T.szin, T.szin2, tt, T.energia, geo(i, body.id)); } catch (err) { /* a body never stops the frame */ }
      g.setTransform(DPR, 0, 0, DPR, 0, 0); SO(); LI(); g.globalAlpha = 1;
      if (i.seeds && i.seeds.length) drawSeeds(i, p, r, T, tt);
      if (i.id === fuseFrom) { SO(); g.strokeStyle = 'rgba(255,210,122,.85)'; g.lineWidth = 2; g.setLineDash([2, 5]); g.beginPath(); g.arc(p.x, p.y, r * 2, -t * 1.5, -t * 1.5 + 6.283); g.stroke(); g.setLineDash([]); LI(); }
      if (i.id === selected) { SO(); g.strokeStyle = 'rgba(124,245,212,.7)'; g.lineWidth = 1.5; g.setLineDash([4, 6]); g.beginPath(); g.arc(p.x, p.y, r * 1.8, t, t + 6.283); g.stroke(); g.setLineDash([]); LI(); }
    }
    D.A = 1; motes.filter(o => o.p.z <= 1000).forEach(moteDraw);
    SO(); if (VIG) g.drawImage(VIG, 0, 0, W, H);
    if (hover) { const v = POS.get(hover); if (v) { const c = $('cimke'); c.style.left = (v.p.x + v.r + 8) + 'px'; c.style.top = (v.p.y - 12) + 'px'; } }
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------ picking
  function pick(x, y) {
    if (!fuseFrom) for (const v of seedHits) if (Math.hypot(v.x - x, v.y - y) < Math.max(v.s * 2.6, 24)) return { kind: 'seed', id: v.id, seedId: v.seedId };
    for (let k = shown.length - 1; k >= 0; k--) { const v = shown[k]; if (Math.hypot(v.p.x - x, v.p.y - y) < Math.max(v.r * 1.3, 22)) return { kind: 'idea', id: v.i.id }; }
    return null;
  }

  // ------------------------------------------------------------------ the card
  function select(id) {
    const i = byId(id); if (!i) return;
    selected = id; selectedSeed = null; const P = posOf(i); kam.tx = P.x; kam.ty = P.y; kam.tz = P.z; kam.cel = Math.min(kam.cel, 700);
    fillCard(); drawList(); $('lap').classList.add('nyitva'); $('torol').classList.remove('biztos'); $('torol').textContent = 'Törlés';
    App.events.emit('select', id);
  }
  function close() { selected = null; selectedSeed = null; kam.tx = kam.ty = kam.tz = 0; kam.cel = Math.max(kam.cel, 1150); $('lap').classList.remove('nyitva'); }
  const STAGE_HU = { seed: 'mag', idea: 'ötlet', anchored: 'lehorgonyzott', built: 'megépült', dormant: 'szunnyadó', question: 'kérdés' };
  function fillCard() {
    const i = byId(selected); if (!i) { close(); return; }
    if (selectedSeed) { fillSeedCard(i); return; }
    $('gOtlet').hidden = false; $('gMag').hidden = true;
    const T = bodyT(i), b = App.bodies.get(App.bodies.chooser(i, T));
    $('lForma').textContent = (b ? b.label : T.forma) + ' · ' + T.mozgas + (i.body.legacy ? '' : ' · helyi test');
    $('lNev').textContent = titleOf(i);
    $('lSzoveg').textContent = i.private ? '(PIN-nel zárt szöveg)' : i.text;
    $('lTest').textContent = T.megtestesules || '';
    const par = $('lSzulo'); par.replaceChildren(); par.hidden = !(i.parents || []).length;
    if (!par.hidden) {
      par.append(i.parents.length > 1 ? 'Két ötlet fúziójából született:' : 'Ebből a magból kelt ki:');
      i.parents.forEach(pid => { const p = byId(pid), bt = document.createElement('button'); bt.textContent = p ? titleOf(p).slice(0, 30) : '(már nem lebeg itt)'; bt.disabled = !p; if (p) bt.onclick = () => { select(p.id); ring(p); }; par.append(bt); });
    }
    const sel = $('allasValaszt'); sel.replaceChildren();
    for (const st of [i.stage].concat(O.NEXT[i.stage] || [])) { const o = document.createElement('option'); o.value = st; o.textContent = STAGE_HU[st] || st; sel.append(o); }
    sel.value = i.stage; sel.disabled = i.private;
    $('lDatum').textContent = i.created ? 'Bedobva: ' + new Date(i.created).toLocaleString('hu-HU', { dateStyle: 'long', timeStyle: 'short' }) : (i.date ? 'Dátum: ' + i.date : '');
    for (const bid of ['masol', 'fuz', 'magok', 'ujra', 'kapsz1']) $(bid).disabled = i.private;
    $('lPlug').replaceChildren();
    App.events.emit('card', { idea: i, slot: $('lPlug') });   // features add their controls for this idea here
  }
  function fillSeedCard(i) {
    const m = (i.seeds || []).find(x => x.id === selectedSeed); if (!m) { selectedSeed = null; fillCard(); return; }
    $('lForma').textContent = 'ötletmag · ' + titleOf(i) + ' körül kering'; $('lNev').textContent = m.title; $('lSzoveg').textContent = m.text;
    $('lTest').textContent = 'Ez még csak mag. Ha kikelteted, saját testet kap, és önálló ötletként lebeg tovább, fonallal kötve a szülőjéhez.';
    $('lSzulo').hidden = true; $('lDatum').textContent = ''; $('gOtlet').hidden = true; $('gMag').hidden = false;
  }
  function selectSeed(id, seedId) { const i = byId(id); if (!i) return; selected = id; selectedSeed = seedId; const P = posOf(i); kam.tx = P.x; kam.ty = P.y; kam.tz = P.z; kam.cel = Math.min(kam.cel, 700); fillCard(); $('lap').classList.add('nyitva'); }
  $('zar').onclick = close;
  $('allasValaszt').onchange = e => {
    const i = byId(selected); if (!i) return;
    try { O.setStage(store, i.id, e.target.value); commit(); say('Új állapot: ' + (STAGE_HU[i.stage] || i.stage)); }
    catch (err) { say(/evidence/.test(err.message) ? 'Ehhez előbb bizonyíték kell (lehorgonyzott, megépült).' : 'Ez az állapotváltás nem megy.'); }
    fillCard();
  };

  // ------------------------------------------------------------------ actions (the only place that changes the store)
  const ring = (i, mode, k) => { if (i) App.sound.ring(i.id, bodyT(i).forma, mode, k); };
  const sameAsDerived = (T, text) => JSON.stringify(T) === JSON.stringify(O.bodyOf(text, null));
  async function drop(text, source) {
    text = String(text || '').trim().slice(0, 1200); if (!text) return null;
    $('dob').disabled = true; say('Testet formálok…');
    try {
      const id = App.newId(), T = await App.engines.call(engineId, 'embody', text, {});
      const i = O.addIdea(store, text, { id, title: T && T.nev });
      i.pos.space = O.hely(O.hash(id));
      if (source) i.tags = ['src:' + source];
      if (T && !sameAsDerived(T, text)) { i.body.legacy = O.tisztTest(T); i.body.form = i.body.legacy ? i.body.legacy.forma : i.body.form; }
      born[id] = performance.now(); commit(); ring(i, 'szul'); say('Megszületett: ' + titleOf(i));
      App.events.emit('drop', i);
      return i;
    } finally { $('dob').disabled = false; }
  }
  async function fuseIdeas(aId, bId) {
    fuseFrom = null; $('fuz').classList.remove('aktiv');
    const a = byId(aId), b = byId(bId); if (!a || !b || a === b) return null;
    if (a.private || b.private) { say('Privát ötlet nem olvasztható össze.'); return null; }
    say('A két ötlet összeolvad…'); ring(a); setTimeout(() => ring(b), 140);
    const out = await App.engines.call(engineId, 'fuse', a, b, store);
    const id = App.newId(), r = rnd(O.hash(id)), pa = posOf(a), pb = posOf(b);
    const c = O.fuse(store, a.id, b.id, { id, text: out.text });
    O.updateIdea(store, c.id, { title: out.title || titleOf(c), pos: { space: { x: (pa.x + pb.x) / 2 + (r() - .5) * 120, y: (pa.y + pb.y) / 2 - 110 - r() * 70, z: (pa.z + pb.z) / 2 + (r() - .5) * 120 }, canvas: null } });
    const now = performance.now(); fuseAnim[id] = { a: a.id, b: b.id, t0: now }; born[id] = now + 850; commit();
    setTimeout(() => ring(byId(id), 'fuzio'), 850); say('Megszületett a fúzióból: ' + titleOf(c)); setTimeout(() => select(id), 1900);
    return c;
  }
  async function growSeeds(id) {
    const i = byId(id); if (!i || i.private) return;
    const bt = $('magok'); bt.disabled = true; bt.textContent = 'Magok csíráznak…'; say('Magok csíráznak…');
    try {
      const M = (await App.engines.call(engineId, 'seeds', i, store) || []).filter(m => m && typeof m.text === 'string')
        .slice(0, 5).map(m => ({ id: App.newId().slice(-12), title: String(m.title || 'Ötletmag').slice(0, 60), text: m.text.slice(0, 600) }));
      O.updateIdea(store, id, { seeds: (i.seeds || []).concat(M).slice(-5) });
      M.forEach((m, k) => setTimeout(() => ring(i, 'mag', k), k * 160));
      commit(); say(M.length + ' ötletmag kering körülötte — koppints rájuk.'); fillCard();
    } finally { bt.disabled = false; bt.textContent = 'Továbbgondolás'; }
  }
  function releaseSeed(id, seedId) {
    const i = byId(id); if (!i) return;
    O.updateIdea(store, id, { seeds: (i.seeds || []).filter(m => m.id !== seedId) }); commit(); select(id); say('A mag elszállt.');
  }
  function hatch(id, seedId) {
    const o = byId(id); if (!o) return null; const m = (o.seeds || []).find(x => x.id === seedId); if (!m) return null;
    const cid = App.newId(), r = rnd(O.hash(cid)), P = posOf(o), d = Math.hypot(P.x, P.y, P.z) || 1;
    const u = O.addIdea(store, m.text, { id: cid, title: m.title });
    O.updateIdea(store, cid, { parents: [o.id], seedsOf: o.id, pos: { space: { x: P.x + P.x / d * 150 + (r() - .5) * 140, y: P.y - 40 - r() * 90, z: P.z + P.z / d * 150 + (r() - .5) * 140 }, canvas: null } });
    O.link(store, o.id, cid, 'fork', true);
    O.updateIdea(store, o.id, { seeds: o.seeds.filter(x => x.id !== seedId) });
    const now = performance.now(); fuseAnim[cid] = { a: o.id, b: null, t0: now }; born[cid] = now + 850; commit();
    setTimeout(() => ring(byId(cid), 'szul'), 850); say('Kikelt: ' + titleOf(u)); setTimeout(() => select(cid), 1700);
    return u;
  }
  function remove(id) { const i = byId(id); if (!i) return; close(); O.removeIdea(store, id); tCache.delete(id); commit(); }
  function moveBy(id, dx, dy) {   // screen pixels → world, along the camera's right and up
    const i = byId(id); if (!i) return; const P = Object.assign({}, posOf(i)), s = Math.min(W, H) * 1.1 / kam.dist;
    const cy = Math.cos(kam.yaw), sy = Math.sin(kam.yaw);
    P.x += dx / s * cy; P.z -= dx / s * sy; P.y += dy / s;
    O.updateIdea(store, id, { pos: { space: P, canvas: i.pos.canvas } }); commit();
  }

  function apply(a) {
    switch (a && a.type) {
      case 'hold': holding = !!a.on; if (holding) vY = vP = 0; break;
      case 'orbit': vY = a.dx * .005; vP = a.dy * .004; kam.fy += vY; kam.fp = Math.max(-.9, Math.min(.9, kam.fp + vP)); break;
      case 'zoom': kam.cel = Math.max(260, Math.min(2600, kam.cel * a.factor)); break;
      case 'pan': kam.tx += a.dx; kam.ty += a.dy; break;
      case 'hover': {
        const h = pick(a.x, a.y), c = $('cimke');
        if (h && h.kind === 'seed') { hoverSeed = h; const m = (byId(h.id).seeds || []).find(x => x.id === h.seedId); c.textContent = 'mag: ' + (m ? m.title : ''); c.style.left = (a.x + 14) + 'px'; c.style.top = (a.y - 10) + 'px'; c.style.opacity = 1; cv.classList.add('mutat'); hover = null; break; }
        if (hoverSeed) { hoverSeed = null; c.style.opacity = 0; cv.classList.remove('mutat'); }
        const id = h && h.kind === 'idea' ? h.id : null;
        if (id !== hover) { hover = id; if (id) { c.textContent = titleOf(byId(id)); c.style.opacity = 1; } else c.style.opacity = 0; cv.classList.toggle('mutat', !!id); }
        break;
      }
      case 'tap': {
        vY = vP = 0; const h = pick(a.x, a.y);
        if (h && h.kind === 'seed') { selectSeed(h.id, h.seedId); ring(byId(h.id), 'mag', 1); break; }
        if (fuseFrom) { if (h && h.id !== fuseFrom) fuseIdeas(fuseFrom, h.id); else if (!h) { fuseFrom = null; $('fuz').classList.remove('aktiv'); say('A fúzió elmaradt.'); } break; }
        if (h) { select(h.id); ring(byId(h.id)); } else close();
        break;
      }
      case 'select': select(a.id); break;
      case 'close': close(); break;
      case 'drop': return drop(a.text, a.source);
      case 'fuse': return fuseIdeas(a.a, a.b);
      case 'seed': return growSeeds(a.id);
      case 'hatch': return hatch(a.id, a.seedId);
      case 'release': return releaseSeed(a.id, a.seedId);
      case 'grab': select(a.id); break;
      case 'move': moveBy(a.id, a.dx, a.dy); break;
      case 'throw': moveBy(a.id, a.vx * 8, a.vy * 8); break;
      default: console.warn('[otletter] unknown action', a);
    }
    return null;
  }

  // ------------------------------------------------------------------ buttons
  $('masol').onclick = async () => { const i = byId(selected); try { await navigator.clipboard.writeText(i.text); say('Az ötlet szövege a vágólapon.'); } catch (e) { say('A másolás nem sikerült — jelöld ki a szöveget kézzel.'); } };
  $('torol').onclick = () => { const b = $('torol'); if (!b.classList.contains('biztos')) { b.classList.add('biztos'); b.textContent = 'Biztosan törlöd?'; return; } remove(selected); };
  $('ujra').onclick = () => {
    const i = byId(selected); if (!i || i.private) return;
    i.body.locked = false;                         // the prototype re-rolls any body, an imported one too
    O.rerollBody(store, i.id, Date.now()); born[i.id] = performance.now(); fillCard(); commit(); say('Új test formálódott.');
  };
  $('fuz').onclick = () => {
    if (!selected) return; if (store.ideas.filter(i => !i.private).length < 2) { say('Fúzióhoz legalább két ötlet kell a térben.'); return; }
    const id = selected; close(); fuseFrom = id; $('fuz').classList.add('aktiv'); ring(byId(id)); clearTimeout(sayTimer);
    $('allapot').textContent = 'Fúzió: koppints arra az ötletre, amivel összeolvadjon. Üres helyre koppintva mégse.';
  };
  $('magok').onclick = () => selected && growSeeds(selected);
  $('kikelt').onclick = () => { if (selected && selectedSeed) { $('kikelt').disabled = true; hatch(selected, selectedSeed); setTimeout(() => { $('kikelt').disabled = false; }, 400); } };
  $('elenged').onclick = () => selected && selectedSeed && releaseSeed(selected, selectedSeed);
  $('vissza').onclick = () => selected && select(selected);
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('kapsz').hidden) capsuleClose(); else if (fuseFrom) { fuseFrom = null; $('fuz').classList.remove('aktiv'); say('A fúzió elmaradt.'); } else if (selected) close(); else mapClose(); } });

  // ------------------------------------------------------------------ star map
  function drawList() {
    if (!$('terkep').classList.contains('nyitva')) return;
    const q = $('keres').value.trim().toLowerCase(), ul = $('lista'); ul.replaceChildren();
    const hay = i => i.private ? 'privát ötlet' : (i.text + ' ' + i.title + ' ' + (i.seeds || []).map(m => m.title + ' ' + m.text).join(' ')).toLowerCase();
    const L = store.ideas.filter(i => !q || hay(i).includes(q)).sort((a, b) => String(b.created || b.date || '').localeCompare(String(a.created || a.date || '')));
    $('talalat').textContent = q ? L.length + ' találat' : store.ideas.length + ' ötlet a térben';
    if (!L.length) { const li = document.createElement('li'); li.className = 'ures'; li.textContent = q ? 'Nincs ilyen ötlet a térben.' : 'Még nincs ötlet a térben.'; ul.append(li); return; }
    for (const i of L) {
      const T = bodyT(i), li = document.createElement('li'), b = document.createElement('button'), pt = document.createElement('span'), tx = document.createElement('span'), n = document.createElement('b'), s = document.createElement('small');
      pt.className = 'pont'; pt.style.background = T.szin; pt.style.boxShadow = '0 0 10px ' + T.szin; n.textContent = titleOf(i);
      s.textContent = (O.FORMAK[T.forma] || '') + ' · ' + (STAGE_HU[i.stage] || i.stage) + ((i.seeds || []).length ? ' · ' + i.seeds.length + ' mag' : '') + ((i.parents || []).length ? ' · utód' : '') + (i.private ? '' : ' — ' + i.text.replace(/\s+/g, ' ').slice(0, 70));
      tx.append(n, s); b.append(pt, tx); b.onclick = () => { select(i.id); ring(i); if (innerWidth < 760) mapClose(); }; if (i.id === selected) b.className = 'akt'; li.append(b); ul.append(li);
    }
  }
  function mapOpen() { $('terkep').classList.add('nyitva'); $('terkepGomb').setAttribute('aria-expanded', 'true'); drawList(); if (innerWidth >= 760) $('keres').focus(); }
  function mapClose() { $('terkep').classList.remove('nyitva'); $('terkepGomb').setAttribute('aria-expanded', 'false'); }
  $('terkepGomb').onclick = () => $('terkep').classList.contains('nyitva') ? mapClose() : mapOpen();
  $('terkepZar').onclick = mapClose; $('keres').addEventListener('input', drawList);

  // ------------------------------------------------------------------ time capsule (the prototype's format, via the core)
  function capsuleOpen() { $('kapsz').hidden = false; $('kInfo').textContent = ''; setTimeout(() => $('kBe').focus(), 50); }
  function capsuleClose() { $('kapsz').hidden = true; }
  $('kapszGomb').onclick = capsuleOpen; $('kZar').onclick = capsuleClose; $('kapsz').addEventListener('click', e => { if (e.target.id === 'kapsz') capsuleClose(); });
  async function copyOut(txt, note) { try { await navigator.clipboard.writeText(txt); say(note); } catch (e) { $('kKi').select(); say('Jelöld ki és másold a kapszulát kézzel.'); } }
  async function packAll() { return O.packCapsule(O.toCapsule(store)); }
  async function packOne(id) { const one = O.newStore(); const i = byId(id); if (i && !i.private) one.ideas.push(i); return O.packCapsule(O.toCapsule(one)); }
  async function unpack(text) {
    let obj; try { obj = await O.unpackCapsule(text); } catch (e) { return { error: 'Ez nem nyitható ki: nem base64url + zlib kapszula, vagy megsérült másolás közben.' }; }
    let other; try { other = O.importCapsule(obj); } catch (e) { return { error: 'A kapszula kinyílt, de nem Ötlettér-adat van benne.' }; }
    const added = O.mergeInto(store, other), skipped = other.ideas.length - added.length;
    added.forEach((id, k) => { born[id] = performance.now() + 900 + k * 380; });
    commit();
    return { added, skipped };
  }
  $('kCsomag').onclick = async () => { const pub = store.ideas.filter(i => !i.private); if (!pub.length) { $('kInfo').textContent = 'A tér üres — nincs mit becsomagolni.'; return; } const s = await packAll(); $('kKi').value = s; $('kInfo').textContent = pub.length + ' ötlet becsomagolva, ' + s.length + ' karakter.'; copyOut(s, 'A tér kapszulája a vágólapon.'); };
  $('kMasol').onclick = () => { if ($('kKi').value) copyOut($('kKi').value, 'A kapszula a vágólapon.'); };
  $('kapsz1').onclick = async () => { if (!selected) return; const s = await packOne(selected); $('kKi').value = s; copyOut(s, 'Az ötlet kapszulája a vágólapon.'); };
  $('kNyit').onclick = async () => {
    const s = $('kBe').value.trim(); if (!s) return;
    const r = await unpack(s); if (r.error) { $('kInfo').textContent = r.error; return; }
    $('kInfo').textContent = r.added.length ? r.added.length + ' ötlet kel ki a kapszulából' + (r.skipped ? ` (${r.skipped} már itt lebegett)` : '') + '.' : 'Minden ötlet már itt lebeg a térben.';
    if (r.added.length) { $('kBe').value = ''; setTimeout(capsuleClose, 900); r.added.forEach((id, k) => setTimeout(() => ring(byId(id), 'szul'), 900 + k * 380)); }
  };

  // ------------------------------------------------------------------ status line, sound button
  function refreshCount() { const n = store.ideas.length; $('szam').textContent = n ? n + ' ötlet lebeg a térben' : 'a tér még csendes'; $('ures').style.opacity = n ? 0 : 1; drawList(); if (selected) fillCard(); }
  let sayTimer; function say(s) { $('allapot').textContent = s; clearTimeout(sayTimer); if (s) sayTimer = setTimeout(() => { $('allapot').textContent = ''; }, 5000); }
  function soundSet(v) { const ok = App.sound.set(v); $('hang').setAttribute('aria-pressed', String(v && ok !== false)); $('hang').textContent = 'Hangtér: ' + (v && ok !== false ? 'be' : 'ki'); if (v && ok === false) say('Ez a böngésző nem enged hangot lejátszani.'); }
  $('hang').onclick = () => soundSet(!App.sound.isOn());
  if (App.sound.wanted()) { $('hang').textContent = 'Hangtér: koppints a térre'; addEventListener('pointerdown', function first(ev) { removeEventListener('pointerdown', first, true); if (ev.target.id !== 'hang') soundSet(true); }, true); }

  // ------------------------------------------------------------------ start: wait for every plugin, pick the store, start inputs
  async function start() {
    const { failed } = await App.ready();
    if (failed.length) console.warn('[otletter] not loaded:', failed);
    for (const id of ['served', 'local']) { const s = App.sync.get(id); if (s && !s.planned && await s.probe()) { syncer = s; break; } }
    if (syncer) {
      try { const text = await syncer.load(); if (text) store = O.readAny(text); }
      catch (e) { say('A tárolt tér nem olvasható; üres térrel indulok (a régi megmaradt).'); syncer = null; }
      const local = App.sync.get('local');
      if (syncer && !store.ideas.length && local && local.legacy) {
        try { const old = JSON.parse(local.legacy() || 'null'); if (Array.isArray(old) && old.length) { const n = O.mergeInto(store, O.importPrototype(old)).length; if (n) { say(n + ' ötlet átjött a régi Ötlettérből.'); commit(); } } } catch (e) { /* nothing to import */ }
      }
    }
    showStore(); refreshCount();
    const ctx = { canvas: cv, emit: a => apply(a), pick };
    for (const inp of App.inputs.active()) { try { inp.stop = inp.start(ctx); } catch (e) { console.error('[otletter] input', inp.id, e); } }
    requestAnimationFrame(frame);
    App.events.emit('ready', store);
  }

  // for features and the browser check: read-only access plus the action entry point
  App.ter = {
    get store() { return store; }, apply, pick, select, close, packAll, packOne, unpack, flush: () => commit(true),
    get selected() { return selected; }, get syncer() { return syncer && syncer.id; },
    // after a feature changed the store through a core call: save, redraw the lists and the card
    commit: () => { tCache.clear(); gCache.clear(); if (selected) fillCard(); return commit(); }, say,
    screenOf(id) { const v = shown.find(x => x.i.id === id); return v ? { x: v.p.x, y: v.p.y, r: v.r } : null; },
    get camera() { return { yaw: kam.yaw, pitch: kam.pitch, dist: kam.dist }; },
    setEngine(id) { if (App.engines.get(id)) engineId = id; return engineId; },
  };
  App.started = start();
})(globalThis.OtletterApp);
