// MindSpace · themes on the page (DESIGN.md §18). Frontend: the 'theme' choice on the switchboard.
//   Original = the source page itself: nothing is loaded, nothing is set. Another theme, chosen by a person:
//   its theme.css is linked (scoped to html[data-ms-theme], so it restyles only once the attribute is set),
//   the canvas gets the theme's colour turn as a CSS filter, and its curtains drift above the space.
//   The page's own code is untouched; choosing Original again removes every trace.
// Shift+T: the next theme (Original → Aurora → Öltöny Hex → Original), a person's key like the Téma row.
// API: window.MindSpaceTemak = { current(), look(), apply(id), paint(ctx, W, H) }. look() and paint() let the
// pictures (PNG, SVG) carry the chosen theme as the eye sees it.
(function () {
  'use strict';
  const S = window.MindSpace && window.MindSpace.switches; if (!S) return;
  const BASE = (document.currentScript && document.currentScript.src) ? new URL('../themes/', document.currentScript.src).href : 'themes/';
  const html = document.documentElement, cache = new Map();
  let now = 'original', want = 'original', link = null, sky = null, theme = null;

  const load = id => cache.get(id) || cache.set(id, fetch(BASE + id + '/theme.json').then(r => {
    if (!r.ok) throw new Error(id + ': ' + r.status); return r.json();
  }).then(t => { if (t.format !== 'mindspace-theme' || t.version !== 1 || t.id !== id) throw new Error(id + ': not a mindspace-theme v1'); return t; })).get(id);

  // a theme drawn by its own add-on: the choice and that add-on's switch are one (H and the Téma row agree)
  const OWN = { 'oltony-hex': 'gizmo.hex' };

  function clear() {
    if (theme && html.dataset.msTheme === theme.id) delete html.dataset.msTheme;   // never another add-on's mark
    if (link) link.remove(); if (sky) sky.remove(); link = sky = theme = null; now = 'original';
  }

  function curtains(t) {
    const c = t.canvas || {}, list = c.curtains || []; if (!list.length) return null;
    const el = document.createElement('div'); el.id = 'msFeny'; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;mix-blend-mode:screen;overflow:hidden';
    list.forEach((k, i) => {
      const d = document.createElement('div'), w = Math.max(.05, +k.w || .25) * 100, x = (+k.x || .5) * 100;
      d.style.cssText = `position:absolute;left:${x - w / 2}%;width:${w}%;top:-12%;height:78%;opacity:${+k.a || .1};` +
        `background:linear-gradient(180deg,transparent 0%,${k.color} 38%,transparent 100%);filter:blur(42px);border-radius:50%;` +
        `transform-origin:50% 0;animation:msFenyLeng ${+k.period || 50}s ease-in-out ${-i * 7}s infinite alternate`;
      el.appendChild(d);
    });
    if (!document.getElementById('msFenyKf')) {
      const kf = document.createElement('style'); kf.id = 'msFenyKf';
      kf.textContent = '@keyframes msFenyLeng{0%{transform:translateX(-6%) skewX(-8deg) scaleY(.92)}50%{transform:translateX(3%) skewX(4deg) scaleY(1.05)}100%{transform:translateX(7%) skewX(9deg) scaleY(.96)}}';
      document.head.appendChild(kf);
    }
    return el;
  }

  async function apply(id) {
    want = id;
    if (id === 'original') { clear(); return; }
    if (OWN[id]) { clear(); now = id; return; }               // its add-on puts it on the page
    let t; try { t = await load(id); } catch (e) { console.warn('MindSpace theme', e.message); if (want === id) { clear(); } return; }
    if (want !== id) return;                                  // another choice came while this one loaded
    clear();
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = BASE + id + '/theme.css'; l.id = 'msTemaCss';
    await new Promise(ok => { l.onload = l.onerror = ok; document.head.appendChild(l); link = l; });
    if (want !== id) { l.remove(); return; }
    html.dataset.msTheme = id; theme = t; now = id;
    sky = curtains(t); const ter = document.getElementById('ter');
    if (sky && ter) ter.after(sky);
  }

  // the colour turn and curtains, for the pictures: null while the Original is on
  function look() { return theme && theme.canvas ? { id: theme.id, hue: +theme.canvas.hue || 0, saturate: theme.canvas.saturate == null ? 1 : +theme.canvas.saturate, curtains: theme.canvas.curtains || [] } : null; }

  // draw the theme onto a 2D context that already holds the space (for the PNG): the turn, then the curtains
  function paint(src, W, H) {
    const L = look(), out = document.createElement('canvas'); out.width = src.width; out.height = src.height;
    const g = out.getContext('2d');
    if (!L) { g.drawImage(src, 0, 0); return out; }
    g.filter = `hue-rotate(${L.hue}deg) saturate(${L.saturate})`; g.drawImage(src, 0, 0); g.filter = 'none';
    const sx = out.width / (W || out.width), sy = out.height / (H || out.height);
    g.globalCompositeOperation = 'screen';
    for (const k of L.curtains) {
      const w = Math.max(.05, +k.w || .25) * W, x = (+k.x || .5) * W, h = H * .78, top = -H * .12;
      g.save(); g.scale(sx, sy); g.filter = 'blur(42px)'; g.globalAlpha = +k.a || .1;
      const gr = g.createLinearGradient(0, top, 0, top + h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.38, k.color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, top + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    return out;
  }

  // Only a person changes a frontend switch, so when one of a pair changes, the other follows the same act.
  let mirroring = false;
  const mirror = (id, v) => { mirroring = true; try { S.set(id, v, { by: 'person' }); } finally { mirroring = false; } };
  S.on(id => {
    if (!mirroring && id === 'theme') { const v = S.value('theme'); for (const [th, sw] of Object.entries(OWN)) if ((v === th) !== S.isOn(sw)) mirror(sw, v === th); }
    if (!mirroring && Object.values(OWN).includes(id)) {
      const th = Object.keys(OWN).find(k => OWN[k] === id), v = S.value('theme');
      if (S.isOn(id) && v !== th) mirror('theme', th); else if (!S.isOn(id) && v === th) mirror('theme', 'original');
    }
    const v = S.value('theme'); if (v !== want) apply(v);                 // a choice, a reset, another tab
  });
  if (S.value('theme') !== 'original') apply(S.value('theme'));

  // ---- Shift+T: the next theme, the same act as a click on the Téma row
  const choice = () => S.list().find(f => f.id === 'theme') || { choices: ['original'], names: {} };
  let sayT = null;
  function say(s) { const el = document.getElementById('allapot'); if (!el) return; el.textContent = s; clearTimeout(sayT); sayT = setTimeout(() => { if (el.textContent === s) el.textContent = ''; }, 3500); }
  function next() {
    const f = choice(), v = S.value('theme'), to = f.choices[(f.choices.indexOf(v) + 1) % f.choices.length];
    const r = S.set('theme', to, { by: 'person' });
    if (r.ok) say('Téma: ' + ((f.names && f.names[to]) || to) + ' · Shift+T: a következő');
    return to;
  }
  addEventListener('keydown', e => {
    const tg = e.target, typing = tg && (tg.tagName === 'TEXTAREA' || tg.tagName === 'INPUT' || tg.isContentEditable);
    if (typing || e.repeat || !e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.code !== 'KeyT') return;
    e.preventDefault(); next();
  });

  window.MindSpaceTemak = { current: () => now, look, apply: id => S.set('theme', id, { by: 'person' }), paint };
})();
