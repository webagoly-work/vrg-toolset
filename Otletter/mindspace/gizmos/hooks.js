// MindSpace · the hook bus: lets several add-ons (gizmos) listen to the page at once. Load it before any gizmo.
// The page calls window.MindSpaceHook:
//   back(ctx)   after the sky, before the threads and the bodies (to draw behind them)
//   frame(ctx)  after the bodies, before the front motes
//   event(name, data)   csendul · valaszt · bezar · torol · fuzio
//   tint(T)     [bright, deep] to draw a body with instead of its own pair, or null (the first gizmo that answers)
//   hides(what) true when an add-on that is ON draws its own version of 'fonal' (threads) or 'kijeloles' (the ring)
//   place(o, p, view)  a screen point {x, y, s, z} for idea o instead of its 3D projection p (may be null), or null
//               to keep p (the first gizmo that answers). view = { W, H, now, ideas, links, kijelolt }
// A gizmo registers with MindSpaceHooks.add(name, { back, frame, event, hides, tint, order }); lower order runs first.
// A gizmo that throws is logged once and never stops the page or the other gizmos.
'use strict';
(function () {
  if (window.MindSpaceHooks) return;
  const list = [], warned = new Set();
  const run = (x, fn, args) => {
    const f = x.h[fn]; if (typeof f !== 'function') return undefined;
    try { return f.apply(x.h, args); } catch (e) { if (!warned.has(x.name + fn)) { warned.add(x.name + fn); console.error('[mindspace] ' + x.name + '.' + fn, e); } return undefined; }
  };
  window.MindSpaceHooks = {
    add(name, h) {
      const x = { name, h }; list.push(x); list.sort((a, b) => (a.h.order || 0) - (b.h.order || 0));
      return () => { const i = list.indexOf(x); if (i >= 0) list.splice(i, 1); };
    },
    names: () => list.map(x => x.name),
  };
  window.MindSpaceHook = {
    back(ctx) { for (const x of list) run(x, 'back', [ctx]); },
    frame(ctx) { for (const x of list) run(x, 'frame', [ctx]); },
    event(name, data) { for (const x of list) run(x, 'event', [name, data]); },
    tint(T) { for (const x of list) { const c = run(x, 'tint', [T]); if (c) return c; } return null; },
    place(o, p, view) { for (const x of list) { const q = run(x, 'place', [o, p, view]); if (q) return q; } return null; },
    hides(what) { return list.some(x => run(x, 'hides', [what]) === true); },
  };
})();
