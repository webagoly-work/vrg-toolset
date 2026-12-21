// MindSpace · the hook bus. mindspace.html calls three invisible hooks; this lets every add-on listen to them:
//   MindSpaceHook.frame(ctx)                 once a frame, after the bodies, in screen coordinates
//   MindSpaceHook.event(name, data)          csendul · valaszt · bezar · torol · fuzio
//   MindSpaceHook.body(o, T, r, t, g, A)     before a body is drawn, centred on it; a listener that returns true drew it
//                                            instead (the first one wins), else the source's own body is drawn
// MindSpaceHook.add('frame' | 'event' | 'body', fn) → a function that removes it. A listener that throws is skipped.
// It also makes the one switch set every add-on shares: window.MindSpace.switches (needs features/switches.js first).
'use strict';
(function (root) {
  const L = { frame: [], event: [], body: [] };
  const hook = {
    frame(ctx) { for (const fn of L.frame) try { fn(ctx); } catch (e) { /* an add-on never stops the page */ } },
    event(name, data) { for (const fn of L.event) try { fn(name, data); } catch (e) { /* ignore */ } },
    body(o, T, r, t, g, A) { for (const fn of L.body) { try { if (fn(o, T, r, t, g, A)) return true; } catch (e) { /* ignore */ } } return false; },
    add(kind, fn) { const a = L[kind]; if (!a) throw new Error('MindSpaceHook: no hook ' + kind); a.push(fn); return () => { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }; },
  };
  root.MindSpaceHook = hook;
  const MS = root.MindSpace = root.MindSpace || {};
  if (!MS.switches && root.MindSpaceSwitches) {
    let store = null; try { store = root.localStorage; } catch (e) { /* no storage: switches last this visit */ }
    MS.switches = root.MindSpaceSwitches.createSwitches(store);
  }
})(typeof window !== 'undefined' ? window : globalThis);
