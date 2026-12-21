// MindSpace · Öltöny Hex in the space: our own theme as an animated layer over the source page.
// OFF until switched on by hand: H = on / off · Shift+H = next face (suit → graphite → crt) · ?hex or #hex = on.
// Kept in localStorage 'mindspace-hex' and 'mindspace-hex-face'. While off it draws nothing, loads nothing and the
// page is exactly the source page. While on:
//   behind the bodies  the suit wash, the hex field with its 8 s scan, the threads as hex-routed traces carrying data,
//                      a cell around every body (frame, sheen edge, ambient ring; scan arc on hover; lock + pulse on
//                      the selected one; draw-on and ripple at a birth; amber traces after a fusion)
//   the bodies         their own colours quietened toward the suit's ink (hook 'tint')
//   in front           the callout (two words) on the selected and the hovered body, CRT scanlines on the crt face
//   the chrome         themes/oltony-hex/theme.css + chrome.css (loaded the first time it is switched on)
//   the swarm          Raj, when it is on, wears the suit: ink, ivory, sheen, one live speck in four, as data dashes
// Needs gizmos/hooks.js (the bus) and themes/oltony-hex/hexkit.js. API: window.MindSpaceHex.
'use strict';
(function () {
  const K = window.MindSpaceHexKit; if (!K || !window.MindSpaceHooks) return;
  const FACES = ['suit', 'graphite', 'crt'];
  const NAMES = { suit: 'öltöny', graphite: 'grafit', crt: 'foszfor' };
  const BASE = (document.currentScript && document.currentScript.src) ? new URL('../themes/oltony-hex/', document.currentScript.src).href : 'themes/oltony-hex/';
  let on = false, face = 'suit', C = K.VARIANTS.suit, loaded = false;
  const seen = new Map();          // link key → first time drawn (for the draw-on)
  const last = new Map();          // node id → last screen position (for the delete collapse)
  const gone = [];                 // collapsing cells of deleted ideas
  const fusions = [];              // { a, b, child, t0 }
  let selAt = 0, selId = null, hovAt = 0, hovId = null;

  const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* no storage: this visit only */ } };
  const read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  function loadCss() {
    if (loaded || !document.head) return; loaded = true;
    for (const href of ['https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@300;400;500;600&family=Barlow:wght@200;300;400;500&family=JetBrains+Mono:wght@400;500&display=swap', BASE + 'theme.css', BASE + 'chrome.css']) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.dataset.msHex = '1'; document.head.appendChild(l);
    }
  }
  function apply() {
    const de = document.documentElement;
    if (on) { loadCss(); de.dataset.msTheme = 'oltony-hex'; de.dataset.msFace = face; }
    else { delete de.dataset.msTheme; delete de.dataset.msFace; }
    if (window.MindSpaceRaj && window.MindSpaceRaj.skin) window.MindSpaceRaj.skin(on ? K.rajSkin(C) : null);
  }
  let sayT;
  function say(s) { const el = document.getElementById('allapot'); if (!el) return; el.textContent = s; clearTimeout(sayT); sayT = setTimeout(() => { if (el.textContent === s) el.textContent = ''; }, 3500); }
  // the shared switch set (gizmos/hooks.js), when the page has one: the switchboard and H are then the same switch
  const SW = window.MindSpace && window.MindSpace.switches;
  function setOn(v, quiet, by) { on = !!v; store('mindspace-hex', on ? '1' : '0'); if (SW && by === 'person') SW.set('gizmo.hex', on, { by }); apply(); if (!quiet) say(on ? 'Öltöny Hex: be — H kikapcsolja, Shift+H arcot vált' : 'Öltöny Hex: ki'); }
  function setFace(f, quiet) {
    face = FACES.includes(f) ? f : 'suit'; C = K.VARIANTS[face]; store('mindspace-hex-face', face);
    if (on) apply(); if (!quiet) say('Öltöny Hex: ' + NAMES[face]);
  }

  const fadeOf = (v, ctx) => {
    const fog = 1 - .6 * Math.max(0, Math.min(1, (v.p.z - 900) / 1700)), near = Math.max(0, Math.min(1, (v.p.z - 80) / 260));
    const kiem = v.o === ctx.kijelolt || v.o === ctx.hover;
    return fog * near * (ctx.kijelolt && !kiem ? .45 : 1);
  };

  function back(ctx) {
    if (!on) return;
    const g = ctx.g, t = ctx.lassu ? 0 : ctx.t, now = ctx.now;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    // the suit: the nebula sinks under a near-black wash, the stars stay as pin lights
    g.fillStyle = K.rgba(C.bg, face === 'graphite' ? .9 : .8); g.fillRect(0, 0, ctx.W, ctx.H);
    const sel = ctx.kijelolt && ctx.nodes.find(v => v.o === ctx.kijelolt);
    K.field(g, ctx.W, ctx.H, t, C, { cx: sel ? sel.p.x : ctx.W / 2, cy: sel ? sel.p.y : ctx.H / 2, scan: !ctx.lassu, alpha: face === 'graphite' ? 1.3 : 1, dpr: ctx.DPR });
    // traces in place of the curved threads
    const pos = new Map(ctx.nodes.map(v => [v.o.id, v]));
    const fresh = fusions.filter(f => now - f.t0 < 2600);
    fusions.length = 0; fusions.push(...fresh);
    const asked = new Set(); for (const f of fresh) { asked.add(f.a + '|' + f.child); asked.add(f.b + '|' + f.child); asked.add(f.child + '|' + f.a); asked.add(f.child + '|' + f.b); asked.add(f.a + '|' + f.b); asked.add(f.b + '|' + f.a); }
    const keys = new Set();
    for (const l of ctx.links || []) {
      const A = pos.get(l.a.id), B = pos.get(l.b.id); if (!A || !B) continue;
      const key = l.a.id + '|' + l.b.id; keys.add(key); if (!seen.has(key)) seen.set(key, now);
      const al = Math.min(fadeOf(A, ctx), fadeOf(B, ctx)), on2 = ctx.kijelolt && (l.a === ctx.kijelolt || l.b === ctx.kijelolt);
      K.trace(g, [A.p.x, A.p.y], [B.p.x, B.p.y], t, C, {
        alpha: al * (ctx.kijelolt && !on2 ? .5 : 1), width: l.sz ? 1.6 : 1, drawOn: Math.min(1, (now - seen.get(key)) / (K.MOTION.drawOn * 2000)),
        state: asked.has(key) ? 'ask' : on2 ? 'live' : null, flow: !ctx.lassu, reverse: (l.seed || 0) > .5 });
    }
    for (const k of [...seen.keys()]) if (!keys.has(k)) seen.delete(k);
    // the cells, behind each body
    for (const v of ctx.nodes) {
      const al = fadeOf(v, ctx); if (al <= .02) continue;
      if (v.p.x < -v.r * 3 || v.p.x > ctx.W + v.r * 3 || v.p.y < -v.r * 3 || v.p.y > ctx.H + v.r * 3) continue;
      last.set(v.o.id, [v.p.x, v.p.y, v.r]);
      const live = v.o === ctx.kijelolt;
      K.cell(g, v.p.x, v.p.y, v.r, t, C, { live, hover: v.o === ctx.hover, born: v.sz, fade: al, seed: (v.o.id.length * 1.7) % 6.28,
        lock: live && selId === v.o.id ? Math.min(1, (now - selAt) / (K.MOTION.settle * 1000)) : 1,
        ask: fresh.some(f => f.a === v.o.id || f.b === v.o.id) });
    }
    // deleted ideas: their cell folds in and fades
    for (let i = gone.length - 1; i >= 0; i--) {
      const d = gone[i], k = (now - d.t0) / 600; if (k >= 1) { gone.splice(i, 1); continue; }
      g.save(); g.globalAlpha = 1 - k; g.strokeStyle = C.stop; g.lineWidth = 1; g.beginPath(); K.hexPath(g, d.x, d.y, d.r * 1.45 * (1 - K.ease(k) * .8)); g.stroke(); g.restore();
    }
  }

  function frame(ctx) {
    if (!on) return;
    const g = ctx.g, now = ctx.now;
    g.globalCompositeOperation = 'source-over';
    const hv = ctx.hover && ctx.hover !== ctx.kijelolt && ctx.nodes.find(v => v.o === ctx.hover);
    if (hv) { if (hovId !== hv.o.id) { hovId = hv.o.id; hovAt = now; } K.callout(g, hv.p.x, hv.p.y, hv.r, (hv.T && hv.T.nev) || hv.o.szoveg, C, Math.min(1, (now - hovAt) / (K.MOTION.drawOn * 1000)), { alpha: .85, side: hv.p.x > ctx.W * .5 ? -1 : 1 }); }
    else hovId = null;
    const sel = ctx.kijelolt && ctx.nodes.find(v => v.o === ctx.kijelolt);
    if (sel) {
      if (selId !== sel.o.id) { selId = sel.o.id; selAt = now; }
      const T = sel.T || {};
      K.callout(g, sel.p.x, sel.p.y, sel.r, T.nev || sel.o.szoveg, C, Math.min(1, (now - selAt) / (K.MOTION.drawOn * 1000)), { sub: [T.forma, T.mozgas].filter(Boolean).join(' · '), side: -1 });   // the card opens on the right
    } else selId = null;
    K.scanlines(g, ctx.W, ctx.H, C);
  }

  function event(name, d) {
    if (!on) return;
    const o = d && d.o;
    if (name === 'fuzio' && d.a && d.b && o) fusions.push({ a: d.a.id, b: d.b.id, child: o.id, t0: performance.now() });
    if (name === 'torol' && o && last.has(o.id)) { const [x, y, r] = last.get(o.id); gone.push({ x, y, r, t0: performance.now() }); }
  }
  const hides = what => on && (what === 'fonal' || what === 'kijeloles');
  const TINT = new Map();
  const tint = T => {
    if (!on || !T || !T.szin) return null;
    const key = face + T.szin + (T.szin2 || ''); let c = TINT.get(key);
    if (!c) { if (TINT.size > 400) TINT.clear(); c = K.mute([T.szin, T.szin2 || T.szin], C); TINT.set(key, c); }
    return c;
  };

  addEventListener('keydown', e => {
    const tg = e.target, typing = tg && (tg.tagName === 'TEXTAREA' || tg.tagName === 'INPUT' || tg.isContentEditable);
    if (typing || e.ctrlKey || e.altKey || e.metaKey || (e.key !== 'h' && e.key !== 'H')) return;
    if (e.shiftKey) { if (!on) setOn(true, true, 'person'); setFace(FACES[(FACES.indexOf(face) + 1) % FACES.length]); } else setOn(!on, false, 'person');
  });
  setFace(read('mindspace-hex-face') || 'suit', true);
  if (read('mindspace-hex') === '1' || (SW && SW.isOn('gizmo.hex')) || /[?&#]hex\b/.test(location.search + location.hash)) setOn(true, true);
  if (SW) SW.on(id => { if (id !== 'gizmo.hex' && id !== '*') return; const v = SW.isOn('gizmo.hex'); if (v !== on) setOn(v, false, 'sync'); });

  // files.hexNodes: while Öltöny Hex is on, a file idea (o.fajl, gizmos/fajlok.js) is drawn as its category's Hex body
  const HB = window.MindSpaceHexBodies, TYPES = window.MindSpaceFiletypes;
  const body = (o, T, r, t, g) => {
    if (!on || !HB || !o || !o.fajl || !(SW && SW.isOn('files.hexNodes'))) return false;
    const cat = o.fajl.kat || (TYPES ? TYPES.classify(o.fajl.nev || '').category : 'unknown');
    const pal = TYPES && TYPES.category(cat), tint = pal && pal.pal ? K.mute(pal.pal[0], C, .35)[0] : C.sheen;
    HB.draw(cat, g, r * .95, t, C, { tint, e: T && T.energia });
    return true;
  };

  window.MindSpaceHooks.add('hex', { back, frame, event, hides, tint, body, order: 0 });
  window.MindSpaceHex = {
    on: () => setOn(true), off: () => setOn(false), toggle: () => setOn(!on), face: f => (f ? setFace(f) : face),
    faces: FACES.slice(), isOn: () => on, colours: () => Object.assign({}, C),
  };
})();
