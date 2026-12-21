// MindSpace · the hook bus: lets several add-ons (gizmos) listen to the page at once. Load it after
// features/switches.js and before any gizmo. The page calls window.MindSpaceHook:
//   back(ctx)   after the sky, before the threads and the bodies (to draw behind them)
//   frame(ctx)  after the bodies, before the front motes
//   event(name, data)   csendul · valaszt · bezar · torol · fuzio
//   body(o, T, r, t, g, A)  before a body is drawn, centred on it; a listener that returns true drew it instead
//               (the first one wins), else the source's own body is drawn
//   tint(T)     [bright, deep] to draw a body with instead of its own pair, or null (the first gizmo that answers)
//   hides(what) true when an add-on that is ON draws its own version of 'fonal' (threads) or 'kijeloles' (the ring)
//   place(o, p, view)  a screen point {x, y, s, z} for idea o instead of its 3D projection p (may be null), or null
//               to keep p (the first gizmo that answers). view = { W, H, now, ideas, links, kijelolt }
// Two ways to register, both removable by the function they return:
//   MindSpaceHooks.add(name, { back, frame, event, body, hides, tint, place, order })   lower order runs first
//   MindSpaceHook.add(kind, fn)    one listener for one hook (order 50)
// A listener that throws is logged once and never stops the page or the other gizmos.
// It also makes the one switch set every add-on shares: window.MindSpace.switches (needs features/switches.js first).
'use strict';
(function (root) {
  if (root.MindSpaceHooks) return;
  const list = [], warned = new Set(), KINDS = ['back', 'frame', 'event', 'body', 'tint', 'hides', 'place'];
  const run = (x, fn, args) => {
    const f = x.h[fn]; if (typeof f !== 'function') return undefined;
    try { return f.apply(x.h, args); } catch (e) { if (!warned.has(x.name + fn)) { warned.add(x.name + fn); console.error('[mindspace] ' + x.name + '.' + fn, e); } return undefined; }
  };
  const add = (name, h) => {
    const x = { name, h }; list.push(x); list.sort((a, b) => (a.h.order || 0) - (b.h.order || 0));
    return () => { const i = list.indexOf(x); if (i >= 0) list.splice(i, 1); };
  };
  let anon = 0;
  root.MindSpaceHooks = { add, names: () => list.map(x => x.name) };
  root.MindSpaceHook = {
    back(ctx) { for (const x of list) run(x, 'back', [ctx]); },
    frame(ctx) { for (const x of list) run(x, 'frame', [ctx]); },
    event(name, data) { for (const x of list) run(x, 'event', [name, data]); },
    body(o, T, r, t, g, A) { for (const x of list) if (run(x, 'body', [o, T, r, t, g, A]) === true) return true; return false; },
    tint(T) { for (const x of list) { const c = run(x, 'tint', [T]); if (c) return c; } return null; },
    hides(what) { return list.some(x => run(x, 'hides', [what]) === true); },
    place(o, p, view) { for (const x of list) { const q = run(x, 'place', [o, p, view]); if (q) return q; } return null; },
    add(kind, fn) {
      if (!KINDS.includes(kind)) throw new Error('MindSpaceHook: no hook ' + kind);
      if (typeof fn !== 'function') throw new Error('MindSpaceHook.add: ' + kind + ' needs a function');
      return add('listener' + (++anon) + ':' + kind, { [kind]: fn, order: 50 });
    },
  };
  const MS = root.MindSpace = root.MindSpace || {};
  if (!MS.switches && root.MindSpaceSwitches) {
    let store = null; try { store = root.localStorage; } catch (e) { /* no storage: switches last this visit */ }
    MS.switches = root.MindSpaceSwitches.createSwitches(store);
  }
})(typeof window !== 'undefined' ? window : globalThis);
