// Hex design · the specks: small particles that show what is alive on the page. No dependencies.
// Load after hex-mix.js. It listens to 'hx:mix' and does nothing until the motion scale asks for it:
//   work   .5  specks run along every .hx-flow            → something is running here
//   lock   .6  specks live on the outline of what is selected → this is what you hold
//   burst  .7  a short scatter from a control or a new toast  → that was received
//   swarm  .8  specks on the ground around every panel; from .9 they shy away from the pointer
// Each core flies its own share of the specks, by weight. How is the core's choice (speck, in its core.js), out of four ways:
//   mist   soft dots, drifting     orbit  dashes run the outline     step  from mark to mark     dart  a cross waits, then darts to a corner
// Nothing here knows a core by name, and nothing else knows how a speck moves: to try another idea, replace this file.
// The idea and the ways of moving come from the Raj (Otletter/mindspace/gizmos/raj.js: mist, orbit, field lines, flies);
// here they move along an outline instead of round a body, so they never cross a text.
//   HexSpecks.burst(element, 'pass')   a scatter of your own    HexSpecks.stats()   what is running now
//   HexSpecks.targets                  what they live on, as selectors; a page with other classes sets its own
// A part of the page that wears its own mix (HexMix.apply(record, element)) has its own specks, except the swarm.
// The loop runs only while there is something to draw. prefers-reduced-motion and forced colours turn it off entirely.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.HexSpecks = api; api.start(); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const TAU = Math.PI * 2, STATIONS = 16;

  // ---------------------------------------------------------------- the core: no page needed
  // Which core flies speck i of n: shares are met as closely as whole specks allow, at any count.
  function deal(n, share) {
    const all = Object.keys(share), out = [], got = Object.fromEntries(all.map(a => [a, 0]));
    for (let i = 1; i <= n; i++) { const a = all.reduce((p, q) => (share[q] * i - got[q] > share[p] * i - got[p] + 1e-9 ? q : p)); got[a]++; out.push(a); }
    return out;
  }
  // The outline of a box with its cuts [ax, ay, bx, by], as segments with their share of the whole length.
  function outline(x, y, w, h, cut) {
    const [ax, ay, bx, by] = cut || [0, 0, 0, 0], X = x + w, Y = y + h;
    const p = [[x + ax, y], [X - bx, y], [X, y + by], [X, Y - ay], [X - ax, Y], [x + bx, Y], [x, Y - by], [x, y + ay]], seg = [];
    let len = 0;
    p.forEach((a, i) => { const b = p[(i + 1) % 8], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > .01) { seg.push({ a, at: len, l, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l }); len += l; } });
    return { seg, len, corners: [0, 1, 2, 3].map(i => ([0, w, w + h, 2 * w + h][i] / (2 * (w + h) || 1))) };
  }
  // The point at u (0 to 1, clockwise), o px outside the line, with the direction of travel.
  function at(line, u, o) {
    const d = (u - Math.floor(u)) * line.len; let s = line.seg[0];
    for (const q of line.seg) if (q.at <= d) s = q;
    const k = d - s.at; return { x: s.a[0] + s.dx * k + s.dy * o, y: s.a[1] + s.dy * k - s.dx * o, dx: s.dx, dy: s.dy };
  }
  const make = (way, rnd, color) => ({ way, color, u: rnd(), o: 0, s: rnd(), dir: rnd() < .5 ? -1 : 1, wait: rnd(), to: null, a: 0 });
  // n specks out of the ones there are: the first ones stay as they fly, new ones join at the end (deal() gives the same start for any n).
  const fill = (list, n, s, rnd) => deal(n, s.share).map((a, i) => list[i] || make(s.fly[a].way, rnd, s.fly[a].color));
  // One step of one speck. band = how far from the line it may stray, pace = how brisk.
  function step(p, dt, t, line, band, pace, rnd) {
    const go = v => v * pace * dt / Math.max(1, line.len);
    if (p.way === 'mist') { p.u += p.dir * go(6 + 12 * p.s); p.o = band * (.5 + .45 * Math.sin(t * (.25 + .3 * p.s) + p.s * TAU)); p.a = .5 + .25 * Math.sin(t * (.6 + p.s) + p.s * 9); }
    else if (p.way === 'orbit') { p.u += p.dir * go(55 + 25 * p.s); p.o = band * (p.dir > 0 ? .15 : .35); p.a = .85; }
    else {
      const stepping = p.way === 'step';
      if (p.to == null) {
        p.a = stepping ? .7 : .55; p.wait -= dt * pace;
        if (p.wait <= 0) p.to = stepping ? (Math.round(p.u * STATIONS) + p.dir) / STATIONS : line.corners[Math.floor(rnd() * 4) % 4] + (rnd() - .5) * 24 / Math.max(24, line.len);
      } else {
        const gap = stepping ? p.to - p.u : ((p.to - p.u) % 1 + 1.5) % 1 - .5, d = go(stepping ? 150 : 620);
        p.a = 1;
        if (Math.abs(gap) <= d) { p.u = p.to; p.to = null; p.wait = stepping ? .3 + .9 * p.s : .4 + 1.8 * rnd(); } else p.u += Math.sign(gap) * d;
      }
      p.o = band * (stepping ? .15 : .2 * p.s);
    }
    if (p.to == null) p.u -= Math.floor(p.u);
  }
  // A scatter's direction: orbit keeps to six ways, step to four, mist goes anywhere, dart closes in instead.
  function aim(way, dx, dy) {
    const q = way === 'orbit' ? 6 : way === 'step' ? 4 : 0; if (!q) return way === 'dart' ? [-dx, -dy] : [dx, dy];
    const a = Math.round(Math.atan2(dy, dx) / (TAU / q)) * (TAU / q); return [Math.cos(a), Math.sin(a)];
  }

  // ---------------------------------------------------------------- the page
  const doc = root.document;
  const targets = { scrim: '.hx-scrim:not([hidden])', work: '.hx-flow', lock: '.is-locked, .hx-row[aria-selected="true"]', cut: '.hx-box', swarm: '.hx-panel:not(.hx-panel .hx-panel)', press: '.hx-btn, .hx-tab, .hx-row', note: '.hx-toast' };
  let S = null, top = null, under = null, raf = 0, last = 0, clock = 0, cost = 0, quality = 1, wired = false, queued = false;
  let T = { work: [], lock: [], swarm: [] }, sparks = [];
  const pools = new Map(), ptr = { x: -1e4, y: -1e4 };
  const media = q => (root.matchMedia ? root.matchMedia(q) : { matches: false, addEventListener() {} });
  const calm = media('(prefers-reduced-motion: reduce)'), forced = media('(forced-colors: active)');
  const quiet = () => !S || calm.matches || forced.matches;

  function sheet(z) {
    const c = doc.createElement('canvas'); c.setAttribute('aria-hidden', 'true');
    c.style.cssText = `position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:${z}`;
    doc.body.append(c); return { c, g: c.getContext('2d') };
  }
  function clear(q) {
    // the canvas' own size, not the window's: a scrollbar would squeeze the picture and push specks into the boxes
    const W = q.c.clientWidth, H = q.c.clientHeight, r = Math.min(2, root.devicePixelRatio || 1), w = Math.round(W * r), h = Math.round(H * r);
    if (q.c.width !== w || q.c.height !== h) { q.c.width = w; q.c.height = h; }
    q.g.setTransform(r, 0, 0, r, 0, 0); q.g.clearRect(0, 0, W, H);
  }
  // the specks an element's own mix asks for: the page's, unless a part of the page wears another
  const mine = el => { const r = root.HexMix && root.HexMix.wornBy(el); return r ? r.specks : S; };
  const holder = el => { for (let p = el.parentElement; p && p !== doc.body; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowY)) return p; return null; };
  function rectOf(x) {
    const r = x.el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > root.innerHeight) return null;
    if (x.box) { const b = x.box.getBoundingClientRect(); if (r.top < b.top - 1 || r.bottom > b.bottom + 1) return null; }   // scrolled out of its list
    return r;
  }
  // what there is to live on, looked up when the page or the mix changes, not on every frame
  function look() {
    queued = false;
    const none = { work: [], lock: [], swarm: [] };
    if (quiet()) T = none;
    else {
      const open = [...doc.querySelectorAll(targets.scrim)].pop(), from = open || doc;
      const list = (kind, max) => [...from.querySelectorAll(targets[kind])].map(el => ({ el, s: mine(el) })).filter(x => x.s[kind]).slice(0, max).map(x => ({ ...x, box: holder(x.el), cut: x.el.matches(targets.cut) ? x.s.cut : null }));
      T = { work: list('work', 8), lock: list('lock', 12), swarm: open ? [] : list('swarm', 12).filter(x => x.s === S) };      // a part with its own ground would hide a swarm
    }
    const keep = new Set([...T.work, ...T.lock, ...T.swarm].map(x => x.el));
    for (const el of pools.keys()) if (!keep.has(el)) pools.delete(el);
    wake();
  }
  const later = () => { if (!queued) { queued = true; root.setTimeout(look, 60); } };
  function pool({ el, s }, n) {
    let p = pools.get(el);
    if (!p || p.n !== n || p.s !== s) { p = { n, s, list: fill(p && p.s === s ? p.list : [], n, s, Math.random) }; pools.set(el, p); }
    return p.list;
  }
  function draw(g, p, x, y, dx, dy, a, color) {
    g.globalAlpha = Math.max(0, Math.min(1, a)); g.fillStyle = g.strokeStyle = color;
    if (p.way === 'orbit') { g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - dx * 3, y - dy * 3); g.lineTo(x + dx * 3, y + dy * 3); g.stroke(); }
    else if (p.way === 'mist') { g.beginPath(); g.arc(x, y, .8 + p.s * .7, 0, TAU); g.fill(); }
    else if (p.way === 'step') g.fillRect(x - 1, y - 1, 2, 2);
    else { g.fillRect(x - 2.5, y - .5, 5, 1); g.fillRect(x - .5, y - 2.5, 1, 5); }
  }
  const needed = () => !quiet() && (T.work.length || T.lock.length || T.swarm.length || sparks.length);
  function wake() {
    if (needed()) { if (!raf) { last = 0; raf = root.requestAnimationFrame(frame); } }
    else { if (raf) root.cancelAnimationFrame(raf); raf = 0; sparks = []; if (top) { clear(top); clear(under); } }
  }
  function frame(now) {
    raf = 0; if (!needed()) return wake();
    const t0 = root.performance.now(), dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now; clock += dt;
    if (!top) { under = sheet(-1); top = sheet(70); }
    clear(top); clear(under);
    let seen = sparks.length > 0;
    for (const x of T.work) {
      const r = rectOf(x); if (!r) continue; seen = true;
      for (const p of pool(x, Math.ceil(x.s.work * quality))) {
        p.u += (40 + 90 * p.s) * x.s.pace * dt / Math.max(60, r.width); p.u -= Math.floor(p.u);
        const lift = Math.sin(clock * (1 + p.s) + p.s * 20) * (p.way === 'mist' ? 4 : p.way === 'orbit' ? 2 : 0);
        draw(top.g, p, r.left + p.u * r.width, r.top + r.height / 2 + lift, 1, 0, Math.min(1, p.u * 8, (1 - p.u) * 8) * .9, x.s.states.run);
      }
    }
    for (const [q, list, kind, band, a] of [[top, T.lock, 'lock', 4, 1], [under, T.swarm, 'swarm', 20, .75]]) {
      for (const x of list) {
        const r = rectOf(x); if (!r) continue; seen = true;
        const line = outline(r.left, r.top, r.width, r.height, x.cut);
        for (const p of pool(x, Math.ceil(x.s[kind] / (kind === 'swarm' ? list.length : 1) * quality))) {
          step(p, dt, clock, line, band, x.s.pace, Math.random);
          const m = at(line, p.u, p.o);
          if (S.pointer && kind === 'swarm') { const ex = m.x - ptr.x, ey = m.y - ptr.y, e = Math.hypot(ex, ey); if (e < 90 && e > .1) { const k = (1 - e / 90) * 26 / e; m.x += ex * k; m.y += ey * k; } }
          draw(q.g, p, m.x, m.y, m.dx, m.dy, p.a * a, p.color);
        }
      }
    }
    sparks = sparks.filter(p => (p.life -= dt) > 0);
    for (const p of sparks) { const k = Math.exp(-3 * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= k; p.vy *= k; const v = Math.hypot(p.vx, p.vy) || 1; draw(top.g, p, p.x, p.y, p.vx / v, p.vy / v, p.life / .6, p.color); }
    top.g.globalAlpha = under.g.globalAlpha = 1;
    // its own cost, not the frame rate: on a slow machine there are fewer specks, never a slower page. When it has been cheap for a
    // while they come back, 5 % a second; between the two marks nothing changes, so it does not swing to and fro.
    cost += (root.performance.now() - t0 - cost) * .05;
    if (cost > 4 && quality > .25) { quality *= .8; cost = 2; } else if (cost < 1.5 && quality < 1) quality = Math.min(1, quality + .05 * dt);
    if (seen) raf = root.requestAnimationFrame(frame);     // all of it scrolled away: rest until the page moves
  }
  function burst(el, state) {
    if (quiet() || !el) return;
    const s = mine(el); if (!s.burst) return;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const line = outline(r.left, r.top, r.width, r.height), n = Math.ceil(s.burst * quality);
    deal(n, s.share).forEach((core, i) => {
      const { way, color } = s.fly[core], m = at(line, (i + Math.random() * .6) / n, 1), [dx, dy] = aim(way, m.dy, -m.dx), v = 60 + Math.random() * 90, back = way === 'dart' ? 16 : 0;
      sparks.push({ way, s: Math.random(), x: m.x - dx * back, y: m.y - dy * back, vx: dx * v * (back ? .45 : 1), vy: dy * v * (back ? .45 : 1), life: .35 + Math.random() * .25, color: s.states[state] || color });
    });
    if (sparks.length > 240) sparks.splice(0, sparks.length - 240);
    wake();
  }
  function take(r) {
    S = r.specks;
    if (doc.body) look(); else later();
  }
  function start() {
    if (wired || !doc) return; wired = true;
    doc.addEventListener('hx:mix', e => take(e.detail));
    [calm, forced].forEach(m => m.addEventListener('change', look));
    root.addEventListener('scroll', wake, { passive: true, capture: true }); root.addEventListener('resize', wake);
    doc.addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
    doc.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest(targets.press); if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
      burst(b, b.dataset.kind === 'stop' ? 'stop' : '');
    }, true);
    const watch = () => new root.MutationObserver(list => {
      for (const m of list) for (const n of m.addedNodes) if (n.matches && n.matches(targets.note) && n.closest('[role="status"], [role="alert"]')) burst(n, n.dataset.state);
      later();
    }).observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-selected', 'hidden'] });
    if (doc.body) watch(); else doc.addEventListener('DOMContentLoaded', watch);
  }
  const stats = () => ({ running: !!raf, quiet: quiet(), work: T.work.length, lock: T.lock.length, swarm: T.swarm.length, sparks: sparks.length, specks: [...pools.values()].reduce((n, p) => n + p.list.length, 0), cost: +cost.toFixed(2), quality: +quality.toFixed(2) });
  return { start, burst, stats, targets, core: { deal, outline, at, make, fill, step, aim } };
});
