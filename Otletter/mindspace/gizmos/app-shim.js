// MindSpace · a seat for the Tér's draw kit and body plugins inside the Original page (which is not the Tér).
// Load before ../app/js/draw-kit.js and nodes/bodies-filetype.js: they register into OtletterApp.bodies, which here
// is a plain map. Nothing is drawn by loading this.
'use strict';
(function (root) {
  const App = root.OtletterApp = root.OtletterApp || {};
  if (!App.bodies) {
    const items = new Map();
    App.bodies = {
      register(id, impl) { if (!impl || typeof impl.draw !== 'function') throw new Error('bodies: ' + id + ' has no draw'); items.set(id, impl); return impl; },
      get: id => items.get(id) || null,
      has: id => items.has(id),
      list: () => [...items.keys()],
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
