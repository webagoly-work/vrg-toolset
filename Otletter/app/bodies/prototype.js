// Ötlettér · the 12 prototype bodies (family 'prototype'), ported verbatim from Otletter/legacy/otletter.html
// (GEO → geometry, RAJZ → draw). Only the wiring changed: g and A come from the draw kit (HARNESS.md §2.2).
'use strict';
(function (App) {
  const D = App.draw;
  const { korong, golyo, mix, R3, dot, nrm, cross, fib, LV, HV, SO, LI } = D;

  // ---------- geometry (the prototype's geo(); r is the seeded rnd for idea id + form)
  function geometry(r, T) {
    const G = {};
    if (T.forma === 'tuske') G.dirs = fib(64);
    if (T.forma === 'spiral') { const karok = 2 + (r() * 2 | 0); G.ay = r() * 6.283; G.pts = []; for (let i = 0; i < 900; i++) { const gs = () => (r() + r() + r() - 1.5), bulge = i < 160, rad = bulge ? Math.abs(gs()) * .22 + .02 : .08 + Math.pow(r(), .75) * .95, kar = i % karok; G.pts.push({ rad, a0: bulge ? r() * 6.283 : Math.log(rad + .05) * 2.2 + kar * 6.283 / karok + gs() * .55, h: gs() * (bulge ? .1 : .035), c: rad < .22 ? (r() < .5 ? '#fff1d0' : '#ffd9a0') : r() < .15 ? '#ffffff' : r() < .06 ? '#ff7ab6' : (kar % 2 ? T.szin : T.szin2), m: r() < .08 ? 2 : 1 }); } }
    if (T.forma === 'atom') { G.nuk = fib(12).map(p => p.map(v => v * .2 + (r() - .5) * .05)); G.orb = [0, 1, 2].map(i => [.4 + i * .9 + r() * .3, i * 2.094 + r() * .4, 1.4 + r() * 1.2]); }
    if (T.forma === 'lang') G.p = Array.from({ length: 70 }, () => ({ o: r(), x: r(), s: .7 + r() * .6, w: r() * 6.283 }));
    if (T.forma === 'felho') { G.puff = Array.from({ length: 34 }, () => { const a = r() * 6.283, q = Math.sqrt(r()); return [Math.cos(a) * q * 1.05, (r() - .5) * .55 - .05, Math.sin(a) * q * .6, .28 + r() * .3]; }); G.vill = r() * 7; }
    if (T.forma === 'fa') { const segs = [], tips = []; const rec = (p, d, len, dep) => { const e = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len]; segs.push([p, e, dep]); if (dep >= 5) { tips.push(e); return; } const n = dep < 2 ? 3 : 2, pr = nrm(cross(d, Math.abs(d[0]) < .9 ? [1, 0, 0] : [0, 0, 1])); for (let i = 0; i < n; i++) { const an = .42 + r() * .35, rot = i / n * 6.283 + r() * 1.2, k = nrm(d), q = [0, 1, 2].map(j => pr[j] * Math.cos(rot) + cross(k, pr)[j] * Math.sin(rot)), nd = nrm([0, 1, 2].map(j => d[j] * Math.cos(an) + q[j] * Math.sin(an))); rec(e, nd, len * (.7 + r() * .12), dep + 1); } }; rec([0, 1, 0], [0, -1, 0], .55, 0); G.segs = segs; G.tips = tips; }
    if (T.forma === 'gyuru') { G.sav = Array.from({ length: 26 }, () => r()); G.gyuru = Array.from({ length: 44 }, (_, i) => i > 14 && i < 18 ? 0 : .25 + r() * .6); }
    return G;
  }

  // ---------- the forms: lit, spatial bodies
  const RAJZ = {
    lang(r, a, b, t, e, G) { const g = D.g; korong(0, r * .55, r * 1.2, b, .45);
      for (const p of G.p) { const l = (t * (.55 + e * .5) * p.s + p.o) % 1, y = r * .6 - l * r * 2.1 * p.s, x = (p.x - .5) * r * .75 * (1 - l * .7) + Math.sin(t * 4 + p.w) * r * .14 * l, sz = r * (.5 * (1 - l) + .08);
        korong(x, y, sz, l < .12 ? '#fff6d8' : l < .3 ? '#ffd27a' : l < .6 ? a : b, Math.pow(1 - l, 1.3) * .85); }
      for (let i = 0; i < 10; i++) { const l = (t * .35 + i * .137) % 1; korong(Math.sin(i * 3.1 + t * 1.5) * r * .4 * l, r * .4 - l * r * 2.8, r * .06, '#ffe3a0', (1 - l) * .9); }
      korong(0, r * .45, r * .45, '#ffffff', .5); void g; },
    hullam(r, a, b, t, e) { const g = D.g, A = D.A, tilt = 1.12, sp = .6 + e;
      for (let k = 0; k < 16; k++) { const rr = (k + 1) / 16 * 1.35; g.strokeStyle = k % 2 ? a : b; g.lineWidth = Math.max(.6, r * .022); g.beginPath();
        for (let i = 0; i <= 56; i++) { const an = i / 56 * 6.283, hh = Math.sin(rr * 11 - t * 3 * sp) * .13 * Math.exp(-rr * 1.3), p = R3([Math.cos(an) * rr * r, -hh * r, Math.sin(an) * rr * r], tilt, t * .1); g.globalAlpha = A * (.25 + .6 * Math.exp(-rr)); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); }
      g.globalAlpha = 1; const ug = Math.abs(Math.sin(t * 1.6 * sp)), cs = R3([0, -ug * r * .7, 0], tilt, 0);
      korong(cs[0], cs[1] - r * .1, r * .16, '#ffffff', .95); korong(0, 0, r * .6, a, .35); },
    tuske(r, a, b, t, e, G) { const g = D.g, A = D.A, R = r * .48, ax = .35, ay = t * .25, hat = [], elol = []; korong(0, 0, r * 1.6, b, .3);
      for (const d0 of G.dirs) { const d = R3(d0, ax, ay), mag = Math.pow(.5 + .5 * Math.sin(t * 1.8 * (e + .5) + d0[0] * 4 + d0[1] * 3), 2), h = r * (.22 + .38 * e) * (.35 + .65 * mag), pp = nrm([-d[1], d[0], 0]);
        const s = { tip: [d[0] * (R + h), d[1] * (R + h)], b1: [d[0] * R * .93 + pp[0] * R * .17, d[1] * R * .93 + pp[1] * R * .17], b2: [d[0] * R * .93 - pp[0] * R * .17, d[1] * R * .93 - pp[1] * R * .17], z: d[2], l: Math.max(0, dot(d, LV)), sp: Math.pow(Math.max(0, dot(d, HV)), 24) }; (d[2] < 0 ? hat : elol).push(s); }
      const tusk = s => { const gr = g.createLinearGradient((s.b1[0] + s.b2[0]) / 2, (s.b1[1] + s.b2[1]) / 2, s.tip[0], s.tip[1]); gr.addColorStop(0, '#050409'); gr.addColorStop(.7, mix('#0a0912', a, .15 + s.l * .35)); gr.addColorStop(1, mix('#1a1828', '#ffffff', s.l * .8)); g.fillStyle = gr; g.beginPath(); g.moveTo(...s.b1); g.lineTo(...s.tip); g.lineTo(...s.b2); g.fill(); if (s.sp > .05) { g.strokeStyle = `rgba(255,255,255,${Math.min(.9, s.sp * 1.5)})`; g.lineWidth = 1; g.beginPath(); g.moveTo((s.b1[0] * 2 + s.tip[0]) / 3, (s.b1[1] * 2 + s.tip[1]) / 3); g.lineTo(s.tip[0], s.tip[1]); g.stroke(); } };
      SO(); g.globalAlpha = A; hat.sort((p, q) => p.z - q.z).forEach(tusk);
      const gr = g.createRadialGradient(-R * .38, -R * .42, 0, 0, 0, R); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.07, mix(a, '#ffffff', .3)); gr.addColorStop(.2, '#14121f'); gr.addColorStop(.85, '#050409'); gr.addColorStop(1, mix(b, '#000000', .4)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, 6.283); g.fill();
      elol.sort((p, q) => p.z - q.z).forEach(tusk); g.globalAlpha = 1; LI(); korong(-R * .38, -R * .42, R * .25, '#ffffff', .5); },
    fa(r, a, b, t, e, G) { const g = D.g, A = D.A, ay = t * .15, sw = Math.sin(t * 1.1) * .06 * (.5 + e), S = r * .78, P = p => { const k = Math.pow(Math.max(0, 1 - p[1]), 1.6) * .5; return R3([p[0] + sw * k, p[1] - .25, p[2] + Math.cos(t * .9) * .03 * k], .12, ay); };
      korong(0, -r * .3, r * 1.5, a, .12); SO(); g.lineCap = 'round';
      for (const [p, q, d] of G.segs) { const P1 = P(p), P2 = P(q); g.globalAlpha = A * (.55 + .45 * (P2[2] > 0 ? 1 : .7)); g.strokeStyle = mix('#2b2236', b, d / 6); g.lineWidth = Math.max(.6, (6 - d) * r * .028); g.beginPath(); g.moveTo(P1[0] * S, P1[1] * S); g.lineTo(P2[0] * S, P2[1] * S); g.stroke(); }
      g.globalAlpha = 1; LI(); G.tips.forEach((p, i) => { const q = P(p); korong(q[0] * S, q[1] * S, r * (.1 + .04 * Math.sin(t * 2 + i)), i % 3 ? a : '#ffffff', .55 + .3 * (q[2] > 0)); });
      for (let i = 0; i < 7; i++) { const an = t * .5 + i * .9; korong(Math.cos(an) * r * .9, -r * .4 + Math.sin(an * 1.7) * r * .5, r * .05, '#fff6b0', .5 + .5 * Math.sin(t * 5 + i)); } },
    kristaly(r, a, b, t, e) { const g = D.g, A = D.A, S = r * .62, ay = t * (.25 + .45 * e), ax = .35 + .15 * Math.sin(t * .4), V = [[0, -1.35, 0], [0, 1.35, 0]]; for (let i = 0; i < 6; i++) V.push([Math.cos(i * 1.047) * .72, 0, Math.sin(i * 1.047) * .72]);
      const P = V.map(v => R3(v, ax, ay)), F = []; for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; F.push([0, 2 + i, 2 + j], [1, 2 + j, 2 + i]); }
      korong(0, 0, r * 1.3, b, .3); korong(0, 0, r * .55, a, .7);
      const L = F.map(f => { const [p, q, s] = f.map(i => P[i]); let n = nrm(cross(q.map((v, k) => v - p[k]), s.map((v, k) => v - p[k]))); const c = [0, 1, 2].map(k => (p[k] + q[k] + s[k]) / 3); if (dot(n, c) < 0) n = n.map(v => -v); return { pts: [p, q, s], n, z: c[2] }; }).sort((p, q) => p.z - q.z);
      SO(); for (const f of L) { const l = .2 + .8 * Math.max(0, dot(f.n, LV)), sp = Math.pow(Math.max(0, dot(f.n, HV)), 18); g.globalAlpha = A * (f.n[2] < 0 ? .28 : .5); g.fillStyle = mix(mix(b, '#000000', .4), a, l); g.beginPath(); f.pts.forEach((p, i) => i ? g.lineTo(p[0] * S, p[1] * S) : g.moveTo(p[0] * S, p[1] * S)); g.closePath(); g.fill();
        if (sp > .02) { g.globalAlpha = A * Math.min(.85, sp); g.fillStyle = '#ffffff'; g.fill(); } g.globalAlpha = A * (f.n[2] < 0 ? .2 : .55); g.strokeStyle = '#ffffff'; g.lineWidth = .8; g.stroke(); }
      g.globalAlpha = 1; LI(); P.forEach((p, i) => p[2] > 0 && korong(p[0] * S, p[1] * S, r * .1 * (1 + Math.sin(t * 3 + i)), '#ffffff', .5)); },
    spiral(r, a, b, t, e, G) { const g = D.g, A = D.A, S = r * 1.25, sp = .18 + .3 * e; korong(0, 0, r * 1.4, b, .2);
      for (const p of G.pts) { const an = p.a0 + t * sp / (p.rad + .35), q = R3([Math.cos(an) * p.rad, p.h, Math.sin(an) * p.rad], .72, G.ay); const x = q[0] * S, y = q[1] * S;
        if (p.m > 1) korong(x, y, r * .05, p.c, .8); else { g.globalAlpha = A * (.45 + .4 * (1 - p.rad)); g.fillStyle = p.c; g.fillRect(x, y, 1.3, 1.3); } }
      g.globalAlpha = 1; korong(0, 0, r * .6, '#ffd9a0', .5); korong(0, 0, r * .22, '#ffffff', .9); },
    atom(r, a, b, t, e, G) { const g = D.g, A = D.A, gax = .3, gay = t * .2, ell = [];
      G.orb.forEach(([ax, ay, v]) => { const pts = []; for (let i = 0; i <= 48; i++) { const an = i / 48 * 6.283; pts.push(R3(R3([Math.cos(an), 0, Math.sin(an)], ax, ay), gax, gay)); }
        g.lineWidth = Math.max(.6, r * .018); for (let i = 0; i < 48; i++) { const p = pts[i], q = pts[i + 1]; g.globalAlpha = A * (.15 + .25 * (p[2] + 1)); g.strokeStyle = a; g.beginPath(); g.moveTo(p[0] * r, p[1] * r); g.lineTo(q[0] * r, q[1] * r); g.stroke(); }
        const an = t * v * (1 + e); for (let j = 0; j < 5; j++) { const q = R3(R3([Math.cos(an - j * .12), 0, Math.sin(an - j * .12)], ax, ay), gax, gay); ell.push({ q, j }); } });
      g.globalAlpha = 1; const el = s => korong(s.q[0] * r, s.q[1] * r, r * (s.j ? .12 - .02 * s.j : .2), s.j ? b : '#ffffff', s.j ? .5 - .08 * s.j : 1);
      ell.filter(s => s.q[2] < 0).forEach(el); korong(0, 0, r * .75, a, .35);
      SO(); g.globalAlpha = A; G.nuk.map((p, i) => ({ q: R3(p, t * .5, t * .7), i })).sort((p, q) => p.q[2] - q.q[2]).forEach(({ q, i }) => golyo(q[0] * r, q[1] * r, r * .13, i % 2 ? a : b)); g.globalAlpha = 1; LI();
      ell.filter(s => s.q[2] >= 0).forEach(el); },
    pulzus(r, a, b, t, e) { const g = D.g, A = D.A, ph = (t * (.7 + e * .6)) % 1, beat = 1 + .18 * Math.exp(-ph * 10) + .09 * Math.exp(-Math.abs(ph - .22) * 14), R = r * .58 * beat;
      for (let k = 0; k < 2; k++) { const p = (ph + k / 2) % 1; g.strokeStyle = b; g.lineWidth = 2; g.globalAlpha = A * (1 - p) * .5; g.beginPath(); g.arc(0, 0, R * (1 + p * 1.4), 0, 6.283); g.stroke(); } g.globalAlpha = 1;
      korong(0, 0, R * 2, b, .35); SO(); g.globalAlpha = A * .9; g.beginPath(); for (let i = 0; i <= 72; i++) { const an = i / 72 * 6.283, rr = R * (1 + .06 * Math.sin(an * 5 + t * 2) + .04 * Math.sin(an * 9 - t * 3)); g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } g.closePath();
      const gr = g.createRadialGradient(-R * .25, -R * .3, 0, 0, 0, R * 1.1); gr.addColorStop(0, mix(a, '#ffffff', .6)); gr.addColorStop(.45, a); gr.addColorStop(1, mix(b, '#000000', .5)); g.fillStyle = gr; g.fill(); g.strokeStyle = mix(a, '#ffffff', .5); g.lineWidth = 1.2; g.globalAlpha = A * .6; g.stroke(); g.globalAlpha = 1; LI();
      for (let i = 0; i < 9; i++) { const an = t * .4 + i * .7, d = R * (.35 + .3 * Math.sin(t * .7 + i * 1.3)); korong(Math.cos(an) * d, Math.sin(an * 1.2) * d, R * .12, i % 2 ? '#ffffff' : b, .35); }
      korong(R * .05, R * .05, R * .4 * beat, '#ffffff', .55); korong(-R * .35, -R * .4, R * .2, '#ffffff', .5); },
    felho(r, a, b, t, e, G) { const g = D.g, A = D.A, ay = t * .07 * (1 + e), top = mix('#ffffff', a, .45), bot = mix(b, '#000000', .2); korong(0, 0, r * 1.6, b, .18);
      const P = G.puff.map(p => ({ q: R3([p[0], p[1] + Math.sin(t * .5 + p[0] * 3) * .03, p[2]], .15, ay), s: p[3] })).sort((p, q) => p.q[2] - q.q[2]);
      for (const p of P) { const lit = Math.max(0, -p.q[1] * 1.5 + .4); korong(p.q[0] * r, p.q[1] * r, p.s * r * 1.25, lit > .45 ? top : bot, .18 + .1 * (p.q[2] + 1)); }
      const cyc = (t + G.vill) % 6.5; if (cyc < .22) { const f = Math.sin(cyc / .22 * Math.PI); korong(0, r * .05, r * 1.2, '#e8f0ff', .6 * f); g.strokeStyle = 'rgba(235,240,255,' + (.9 * f * A) + ')'; g.lineWidth = 1.4; g.beginPath(); let x = -r * .1, y = 0; g.moveTo(x, y); for (let i = 0; i < 6; i++) { x += Math.sin(i * 7.1 + G.vill) * r * .12; y += r * .12; g.lineTo(x, y); } g.stroke(); } },
    gyuru(r, a, b, t, e, G) { const g = D.g, A = D.A, R = r * .6, tilt = -.32 + Math.sin(t * .25) * .06, Ri = R * 1.3, Ro = R * 2.15; korong(0, 0, R * 1.9, b, .22);
      const gy = (s, v) => { SO(); g.save(); g.rotate(tilt); G.gyuru.forEach((al, k) => { if (!al) return; const rr = Ri + (Ro - Ri) * k / 44; g.strokeStyle = mix(a, '#e8e0d0', k / 44 * .6); g.globalAlpha = A * al * .55; g.lineWidth = (Ro - Ri) / 44 + .4; g.beginPath(); g.ellipse(0, 0, rr, rr * .27, 0, s, v); g.stroke(); }); g.restore(); g.globalAlpha = 1; };
      gy(Math.PI, 6.283); SO(); g.save(); g.beginPath(); g.arc(0, 0, R, 0, 6.283); g.clip(); g.globalAlpha = A; g.fillStyle = b; g.fillRect(-R, -R, R * 2, R * 2);
      G.sav.forEach((n, i) => { const y = -R + i * R * 2 / 26; g.fillStyle = mix(b, a, n * .9); g.fillRect(-R, y + Math.sin(t * .4 + i) * 1.2, R * 2, R * 2 / 26 + 1); });
      const vx = Math.cos(t * .3) * R * .4; g.fillStyle = mix(a, '#ffffff', .4); g.beginPath(); g.ellipse(vx, R * .25, R * .16, R * .07, 0, 0, 6.283); g.fill();
      const tg = g.createRadialGradient(-R * .4, -R * .4, 0, -R * .2, -R * .2, R * 1.6); tg.addColorStop(0, 'rgba(255,255,255,.28)'); tg.addColorStop(.35, 'rgba(0,0,0,0)'); tg.addColorStop(.72, 'rgba(0,0,0,.65)'); tg.addColorStop(1, 'rgba(0,0,0,.95)'); g.fillStyle = tg; g.fillRect(-R, -R, R * 2, R * 2); g.restore();
      g.globalAlpha = A * .5; g.strokeStyle = mix(a, '#ffffff', .5); g.lineWidth = R * .05; g.beginPath(); g.arc(0, 0, R, 3.4, 5.6); g.stroke(); g.globalAlpha = 1;
      gy(0, Math.PI); LI(); const an = t * (.5 + e * .6), hx = Math.cos(an) * Ro * 1.15, hy = Math.sin(an) * Ro * .32; if (Math.sin(an) > 0 || Math.hypot(hx, hy) > R) { SO(); g.globalAlpha = A; golyo(hx, hy, R * .13, '#cfc8d8'); g.globalAlpha = 1; LI(); } },
    fogaskerek(r, a, b, t, e) { const g = D.g, A = D.A, w = t * .5 * (.5 + e); korong(0, 0, r * 1.5, a, .2);
      const kerek = (x, y, R, n, an) => { g.save(); g.translate(x, y); g.rotate(an); g.beginPath(); for (let i = 0; i < n; i++) { const a0 = i / n * 6.283, s = 6.283 / n; [[a0, R], [a0 + s * .12, R * 1.2], [a0 + s * .42, R * 1.2], [a0 + s * .54, R], [a0 + s, R]].forEach(([q, rr]) => g.lineTo(Math.cos(q) * rr, Math.sin(q) * rr)); } g.closePath();
        for (let k = 0; k < 5; k++) { const q = k * 1.2566, cx = Math.cos(q) * R * .58, cy = Math.sin(q) * R * .58; g.moveTo(cx + R * .18, cy); g.arc(cx, cy, R * .18, 0, 6.283, true); } g.moveTo(R * .16, 0); g.arc(0, 0, R * .16, 0, 6.283, true);
        g.rotate(-an); const gr = g.createLinearGradient(-R, -R, R, R); gr.addColorStop(0, '#f4f1ff'); gr.addColorStop(.3, mix(a, '#9a96a8', .55)); gr.addColorStop(.55, '#2e2b3a'); gr.addColorStop(.8, mix(b, '#3a3748', .5)); gr.addColorStop(1, '#14121c'); g.fillStyle = gr; g.fill('evenodd'); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.stroke(); g.restore(); };
      SO(); g.globalAlpha = A; const R1 = r * .55, R2 = r * .33, R3_ = r * .24; kerek(-r * .32, r * .1, R1, 14, w); kerek(-r * .32 + (R1 + R2) * 1.1 * .766, r * .1 - (R1 + R2) * 1.1 * .643, R2, 8, -w * 14 / 8 + .2); kerek(-r * .32 + (R1 + R3_) * 1.1 * .5, r * .1 + (R1 + R3_) * 1.1 * .866, R3_, 6, -w * 14 / 6 + .5); g.globalAlpha = 1; LI(); },
    csillag(r, a, b, t) { const g = D.g, A = D.A, R = r * .4, fl = 1 + .04 * Math.sin(t * 7) + .03 * Math.sin(t * 11.3);
      korong(0, 0, r * 2.4, b, .3); korong(0, 0, r * 1.3, a, .55);
      g.save(); g.rotate(t * .05); for (let i = 0; i < 14; i++) { g.rotate(.4488); const l = R * (1.8 + .9 * Math.sin(t * 1.3 + i * 2.1)) * fl, gr = g.createLinearGradient(0, 0, l, 0); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = A * .5; g.fillStyle = gr; g.beginPath(); g.moveTo(R * .6, -R * .08); g.lineTo(l, 0); g.lineTo(R * .6, R * .08); g.fill(); } g.restore();
      SO(); g.globalAlpha = A; const gr = g.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, '#fffef5'); gr.addColorStop(.55, mix(a, '#ffffff', .55)); gr.addColorStop(.88, a); gr.addColorStop(1, b); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, 6.283); g.fill(); g.globalAlpha = 1; LI();
      for (let i = 0; i < 14; i++) { const an = i * 2.4 + t * .2, d = R * (.2 + .6 * ((i * .37) % 1)); korong(Math.cos(an) * d, Math.sin(an) * d, R * .22, '#ffffff', .12 + .08 * Math.sin(t * 3 + i)); }
      g.globalAlpha = A * .55; for (const [q, l] of [[0, 3.2], [1.5708, 3.2], [.785, 1.6], [2.356, 1.6]]) { const gr2 = g.createLinearGradient(-R * l * Math.cos(q), -R * l * Math.sin(q), R * l * Math.cos(q), R * l * Math.sin(q)); gr2.addColorStop(0, 'rgba(255,255,255,0)'); gr2.addColorStop(.5, 'rgba(255,255,255,.9)'); gr2.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = gr2; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-R * l * Math.cos(q), -R * l * Math.sin(q)); g.lineTo(R * l * Math.cos(q), R * l * Math.sin(q)); g.stroke(); } g.globalAlpha = 1; },
  };

  const LABEL = (globalThis.Otlettar && globalThis.Otlettar.FORMAK) || {};
  for (const key of Object.keys(RAJZ)) {
    App.bodies.register(key, {
      label: LABEL[key] || key, family: 'prototype', geometry,
      draw: (D_, r, a, b, t, e, G) => RAJZ[key](r, a, b, t, e, G),
    });
  }
})(globalThis.OtletterApp);
