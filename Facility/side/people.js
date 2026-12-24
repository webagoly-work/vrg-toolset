// people.js: the figures. 40 units tall, jointed, drawn from the side; those who look at you are drawn from the front.
//   VF.people.look(id, role) → what somebody wears (always the same for the same id)
//   VF.people.draw(g, P, { x, y, dir, pose, ph, look, s, carry }, t)
// Poses: walk · stand · type · write · read · sitread · operate · talk · think · sit · hail (faces you, hand up) · proud (faces you, at ease)
//        slump (stalled) · ride. `ph` is the walking phase, moved on by the distance covered, so feet do not slide.
(function (root) {
  'use strict';
  const VF = root.VF = root.VF || {}, K = VF.kit;
  const COATS = ['#5b6168', '#6b5a4a', '#4d5a52', '#6a4f57', '#7a6a4c', '#4f5866', '#5d5367', '#77706a'], OVERALL = ['#6d7a72', '#7c6f5e', '#5f6f7a', '#74685f'];
  const HAIR = ['#1f1a17', '#3a2a1e', '#5a3f28', '#8a6a42', '#2b2b2e', '#8d8a86', '#6b3a24'], TROUSER = ['#2b2e33', '#3a3630', '#31383c', '#403a3e'];
  function look(id, role) {
    const R = K.rng(K.hash(String(id)) % 99991), pick = l => l[Math.floor(R() * l.length)];
    return { role, coat: role === 'tower' ? '#d9d3c4' : role === 'helper' ? pick(OVERALL) : pick(COATS), shirt: pick(['#d9d6cf', '#c8cdd0', '#cdbfa8', '#b9c2bb']), trouser: pick(TROUSER), hair: pick(HAIR), skin: Math.floor(R() * 5),
      style: pick(['short', 'short', 'bun', 'long', 'crop', 'bald', 'curly']), long: role === 'tower' || (role === 'lead' && R() < .55), glasses: R() < .3, bag: R() < .25, beard: R() < .22, cap: role === 'helper' && R() < .5, w: .94 + R() * .14 };
  }
  // a two-part limb: from a to b with parts of length m and n; bend says which way the joint goes
  function joint(ax, ay, bx, by, m, n, bend) { const dx = bx - ax, dy = by - ay, d = Math.min(m + n - .01, Math.max(.01, Math.hypot(dx, dy))), c = (m * m + d * d - n * n) / (2 * m * d), an = Math.atan2(dy, dx) + bend * Math.acos(Math.max(-1, Math.min(1, c))); return [ax + Math.cos(an) * m, ay + Math.sin(an) * m]; }

  function draw(g, P, o, t) {
    const L = o.look, skin = P.skin[L.skin], day = !P.night, coat = day ? K.up(L.coat, .18) : L.coat, back = K.down(coat, .28), tr = day ? K.up(L.trouser, .18) : L.trouser, trB = K.down(tr, .3), shoe = day ? '#2a2c2f' : '#121315';
    const limb = (pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], -p[1]) : g.moveTo(p[0], -p[1]))); g.stroke(); };
    const fill = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], -p[1]) : g.moveTo(p[0], -p[1]))); g.closePath(); g.fill(); };
    const s = (o.s || 1) * (L.role === 'helper' ? .93 : 1);
    g.save(); g.translate(o.x, o.y); g.lineCap = 'round'; g.lineJoin = 'round';
    g.fillStyle = K.a(P.shade, day ? .18 : .45); g.beginPath(); g.ellipse(0, -.4, 6.4 * s, 1.5, 0, 0, 7); g.fill();
    g.scale(s * (o.dir || 1), s);
    const hand = (x, y) => { g.fillStyle = skin; g.beginPath(); g.arc(x, -y, 1.15, 0, 7); g.fill(); };
    const foot = (x, y, lift = 0) => { g.save(); g.translate(x, -y); g.rotate(-lift); g.fillStyle = shoe; g.beginPath(); g.roundRect(-1.6, -1.1, 5.2, 2.1, .9); g.fill(); g.restore(); };
    if (o.pose === 'hail' || o.pose === 'proud') front(); else side();
    g.restore();

    function head(x, y, tilt = 0) {
      g.save(); g.translate(x, -y); g.rotate(tilt);
      g.fillStyle = K.down(skin, .12); g.fillRect(-1.3, 1.6, 2.7, 3);
      if (L.style === 'long' && !L.cap) { g.fillStyle = L.hair; g.beginPath(); g.roundRect(-3.7, -3.2, 4.6, 8.4, 2); g.fill(); }
      g.fillStyle = skin; g.beginPath(); g.ellipse(.2, 0, 2.9, 3.35, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(2.8, -.5); g.lineTo(3.7, .7); g.lineTo(2.7, 1); g.fill();
      if (L.beard) { g.fillStyle = L.hair; g.beginPath(); g.arc(.5, .9, 2.6, .1, 2.2); g.fill(); }
      g.fillStyle = L.hair; if (L.cap) { g.fillStyle = back; g.beginPath(); g.arc(0, -.7, 3.3, Math.PI, 0); g.fill(); g.fillRect(1.5, -1.3, 3.6, .9); } else if (L.style !== 'bald') { g.beginPath(); g.arc(-.2, -.5, 3.4, Math.PI * .92, -.35); g.lineTo(-.6, -.8); g.lineTo(-2.2, 1.6); g.fill(); if (L.style === 'bun') { g.beginPath(); g.arc(-3.5, -2, 1.6, 0, 7); g.fill(); } if (L.style === 'curly') for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-3 + i * 1.35, -2.4 - (i % 2) * .9, 1.35, 0, 7); g.fill(); } }
      if (L.glasses) { g.strokeStyle = P.black; g.lineWidth = .4; g.strokeRect(1.1, -.9, 1.7, 1.4); g.beginPath(); g.moveTo(1.1, -.4); g.lineTo(-1.6, -.5); g.stroke(); }
      if (o.pose === 'talk') { g.strokeStyle = P.black; g.lineWidth = .7; g.beginPath(); g.arc(-.1, -.4, 3.5, Math.PI * 1.05, -.5); g.stroke(); g.fillStyle = P.black; g.fillRect(-1.1, -.7, 1.7, 2.2); g.lineWidth = .4; g.beginPath(); g.moveTo(-.2, 1.4); g.quadraticCurveTo(1.6, 3, 3.3, 2.1); g.stroke(); }
      g.restore();
    }

    function side() {
      const pose = o.pose, sit = pose === 'type' || pose === 'sit' || pose === 'sitread' || pose === 'slump', br = Math.sin(t * 1.5 + (o.ph || 0)) * .22;
      let hip, sh, hd, tilt = 0, legs, arms;
      if (pose === 'walk') {
        const f = o.ph || 0, leg = p => { const th = Math.sin(p) * .47, kf = .1 + .82 * Math.max(0, Math.cos(p)) * (Math.sin(p) < .7 ? 1 : .6); const kx = Math.sin(th) * 9.8, ky = -Math.cos(th) * 9.8, sa = th - kf; return [kx, ky, kx + Math.sin(sa) * 9.6, ky - Math.cos(sa) * 9.6, sa]; };
        const p = leg(f), q = leg(f + Math.PI), low = Math.min(p[3], q[3]), hy = 1.1 - low;
        hip = [0, hy]; sh = [1.3, hy + 11.6]; hd = [2, hy + 16.4];
        legs = [p, q].map(l => [[l[0], hy + l[1]], [l[2], hy + l[3]], l[4]]);
        const arm = (p2, len = 6) => { const u = -Math.sin(p2) * .5, e = [sh[0] + Math.sin(u) * len, sh[1] - Math.cos(u) * len], v = u + .45; return [e, [e[0] + Math.sin(v) * len, e[1] - Math.cos(v) * len]]; };
        arms = o.carry ? [[[4, sh[1] - 6], [8.4, sh[1] - 5.4]], [[4.4, sh[1] - 6], [8.8, sh[1] - 5]]] : [arm(f), arm(f + Math.PI)];
      } else if (sit) {
        const lean = pose === 'slump' ? 2.6 : pose === 'type' ? 1.8 : pose === 'sit' ? -1.6 : -.4;
        hip = [0, 15.4]; sh = [lean, 26.8 + br - (pose === 'slump' ? 1.6 : 0)]; hd = [lean + (pose === 'slump' ? 3 : pose === 'sit' ? .3 : 1.5), sh[1] + (pose === 'slump' ? 2.9 : 4.7)]; tilt = pose === 'slump' ? .7 : pose === 'type' ? .16 : pose === 'sitread' ? .32 : 0;
        legs = [[[8.8, 14.6], [8.2, 1.4], 0], [[8.2, 14.2], [6.4, 1.4], 0]];
        const k = pose === 'type' ? [Math.sin(t * 13 + o.ph) * .7, Math.sin(t * 11 + 2 + o.ph) * .7] : [0, 0];
        const h1 = pose === 'type' ? [11.4, 19.2 + k[0]] : pose === 'sitread' ? [8, 20.6] : pose === 'slump' ? [hd[0] + 1, hd[1] - 2] : [6.4, 16.6], h2 = pose === 'type' ? [10.2, 19 + k[1]] : pose === 'sitread' ? [7.4, 20] : pose === 'slump' ? [hd[0] - .4, hd[1] - 2.2] : [7.4, 16.4];
        arms = [h1, h2].map(h => [joint(sh[0], sh[1] - .6, h[0], h[1], 6.3, 6.3, -1), h]);
      } else {
        hip = [0, 20.2]; sh = [.6, 31.8 + br]; hd = [1.2, 36.5 + br]; legs = [[[1.2, 10.8], [2, 1.2], 0], [[-.6, 10.6], [-2, 1.2], 0]];
        const w = Math.sin(t * 2.2 + (o.ph || 0)), q = Math.sin(t * 5.1 + (o.ph || 0));
        let h1 = [2.4, 20.4], h2 = [-1.4, 20.2];
        if (pose === 'operate') { h1 = [10.4, 28 + w * 2.6]; h2 = [9, 23 + q * .8]; } else if (pose === 'write') { h1 = [10.6 + w * 1.2, 26.4 + q * 1.1]; h2 = [7, 22]; hd[0] += .8; tilt = .12; } else if (pose === 'read') { h1 = [8, 26.4]; h2 = [7.4, 25.6]; tilt = .28; } else if (pose === 'talk') { h1 = [7.4 + w * 1.4, 25.4 + q * 1.3]; h2 = [1.2, 21.4]; } else if (pose === 'think') { h1 = [3.4, 32.6 + br]; h2 = [4.6, 25.8]; tilt = .1 + w * .03; } else if (o.carry) { h1 = [8, 25]; h2 = [7.4, 24.6]; }
        arms = [h1, h2].map((h, i) => [joint(sh[0], sh[1] - .6, h[0], h[1], 6.3, 6.3, pose === 'think' && !i ? -1 : -1), h]);
      }
      // far arm and leg first
      limb([[sh[0], sh[1] - 1], arms[1][0], arms[1][1]], 2.7, back); hand(...arms[1][1]);
      limb([hip, legs[1][0], legs[1][1]], 3.5, trB); foot(legs[1][1][0], legs[1][1][1], Math.max(0, -legs[1][2]) * .5);
      limb([hip, legs[0][0], legs[0][1]], 3.7, tr); foot(legs[0][1][0], legs[0][1][1], Math.max(0, -legs[0][2]) * .5);
      // body
      const W = 3.5 * L.w; fill([[sh[0] - W, sh[1] - .6], [sh[0] - W * .5, sh[1] + 1.2], [sh[0] + W * .6, sh[1] + 1.1], [sh[0] + W * .95, sh[1] - 1.4], [hip[0] + W * .82, hip[1] - 1.2], [hip[0] - W * .9, hip[1] - 1.2]], coat);
      if (L.long && !sit) { const sw = o.pose === 'walk' ? Math.sin((o.ph || 0) * 2) * .8 : 0; fill([[hip[0] - W * .95, hip[1] + 2], [hip[0] + W * .9, hip[1] + 2], [Math.max(legs[0][0][0], legs[1][0][0]) + 2, 9.2], [Math.min(legs[0][0][0], legs[1][0][0]) - 2.4 - sw, 9.4]], coat); }
      if (L.role === 'helper') { fill([[hip[0] - W * .9, hip[1] + 1.4], [hip[0] + W * .85, hip[1] + 1.4], [hip[0] + W * .82, hip[1]], [hip[0] - W * .9, hip[1]]], back); g.fillStyle = K.a(P.white, .75); g.fillRect(sh[0] - W * .5, -sh[1] + 4.4, W * 1.2, .8); }
      else fill([[sh[0] + W * .35, sh[1] + .9], [sh[0] + W * .95, sh[1] - 1.4], [sh[0] + W * .75, sh[1] - 5]], L.shirt);
      if (L.bag && pose === 'walk') { limb([[sh[0] + 1, sh[1]], [hip[0] - 3.6, hip[1] + 2]], .6, back); g.fillStyle = K.down(coat, .4); g.beginPath(); g.roundRect(hip[0] - 6.4, -hip[1] - 2, 5, 5.4, 1); g.fill(); }
      head(hd[0], hd[1], tilt);
      limb([[sh[0], sh[1] - 1], arms[0][0], arms[0][1]], 2.9, K.up(coat, .06)); hand(...arms[0][1]);
      const hx = arms[0][1][0], hy = arms[0][1][1];
      if (pose === 'read' || pose === 'sitread') { fill([[hx - 1.6, hy - 1.4], [hx + 3.6, hy + 1.4], [hx + 2, hy + 6.4], [hx - 3.2, hy + 3.4]], P.paper); }
      else if (pose === 'write') limb([[hx, hy], [hx + 1.8, hy + 1.4]], .6, P.ochre);
      else if (o.carry === 'paper') { g.fillStyle = P.paper; g.save(); g.translate(hx, -hy); g.rotate(-.12); g.fillRect(-1, -5.6, 5, 6.6); g.fillStyle = K.a(P.black, .35); for (let i = 0; i < 4; i++) g.fillRect(-.2, -4.6 + i * 1.3, 3.4, .4); g.restore(); }
      else if (o.carry === 'box') { g.fillStyle = P.cork; g.fillRect(hx - 2, -hy - 5, 8, 6.4); g.fillStyle = K.a(P.paper, .4); g.fillRect(hx + 1.4, -hy - 5, 1.1, 6.4); }
    }
    function front() {
      const br = Math.sin(t * 1.5 + (o.ph || 0)) * .22, W = 4.9 * L.w, wave = o.pose === 'hail' ? Math.sin(t * 3.1 + (o.ph || 0)) : 0;
      limb([[-1.8, 20], [-2.3, 10.6], [-2.6, 1.4]], 3.7, trB); limb([[1.8, 20], [2.3, 10.6], [2.6, 1.4]], 3.7, tr); g.fillStyle = shoe; g.beginPath(); g.ellipse(-3, -.9, 2.1, 1.2, 0, 0, 7); g.ellipse(3, -.9, 2.1, 1.2, 0, 0, 7); g.fill();
      const l = o.pose === 'proud' ? [[-7.4, 25.4], [-3.4, 21.4]] : [[-6.2, 26], [-6, 20.4]], r = o.pose === 'proud' ? [[7.4, 25.4], [3.4, 21.4]] : [[8, 34], [7.4 + wave * 1.7, 41.4]];
      limb([[-W + 1, 31 + br], ...l], 2.8, back); hand(...l[1]);
      fill([[-W, 31.4 + br], [-W * .5, 33 + br], [W * .5, 33 + br], [W, 31.4 + br], [W * .78, 18.8], [-W * .78, 18.8]], coat); if (L.long) fill([[-W * .8, 20], [W * .8, 20], [W * .95, 9.6], [-W * .95, 9.6]], coat);
      if (L.role === 'helper') { g.fillStyle = K.a(P.white, .75); g.fillRect(-W * .7, -26.6, W * 1.4, .8); } else { fill([[-1.7, 33 + br], [1.7, 33 + br], [0, 25.5]], L.shirt); limb([[0, 25.5], [0, L.long ? 10 : 19]], .4, back); }
      g.fillStyle = K.down(skin, .12); g.fillRect(-1.3, -35 - br, 2.6, 2.6);
      const y = -37 - br; if (L.style === 'long') { g.fillStyle = L.hair; g.beginPath(); g.roundRect(-3.7, y - 3, 7.4, 8, 2.4); g.fill(); }
      g.fillStyle = skin; g.beginPath(); g.ellipse(0, y, 2.95, 3.4, 0, 0, 7); g.fill(); g.fillStyle = P.black; g.fillRect(-1.5, y - .4, .7, .8); g.fillRect(.8, y - .4, .7, .8);
      if (L.beard) { g.fillStyle = L.hair; g.beginPath(); g.arc(0, y + .9, 2.6, .25, Math.PI - .25); g.fill(); }
      if (L.cap) { g.fillStyle = back; g.beginPath(); g.arc(0, y - .8, 3.3, Math.PI, 0); g.fill(); g.fillRect(-3.4, y - 1.3, 6.8, .8); } else if (L.style !== 'bald') { g.fillStyle = L.hair; g.beginPath(); g.arc(0, y - .7, 3.4, Math.PI, 0); g.quadraticCurveTo(0, y - 2.4, -3.4, y - .7); g.fill(); if (L.style === 'bun') { g.beginPath(); g.arc(0, y - 4.4, 1.6, 0, 7); g.fill(); } }
      if (L.glasses) { g.strokeStyle = P.black; g.lineWidth = .4; g.strokeRect(-2, y - .8, 1.6, 1.4); g.strokeRect(.4, y - .8, 1.6, 1.4); }
      limb([[W - 1, 31 + br], ...r], 2.9, K.up(coat, .06)); hand(...r[1]);
    }
  }
  VF.people = { look, draw };
})(typeof self !== 'undefined' ? self : this);
