// Ötlettér · the registries every feature plugs into (docs/otlettar/HARNESS.md §1-§3).
//   OtletterApp.bodies     body forms and families      (draw)
//   OtletterApp.inputs     pointer, typed, camera, voice (start(ctx) → stop)
//   OtletterApp.engines    seeds, fusion, questions, …   (any of embody/seeds/fuse/questions/rank/revive/words)
//   OtletterApp.sync       where the store is kept       (load, save)
//   OtletterApp.providers  external providers, request-only (request)
//   OtletterApp.use(base, files)   load more classic scripts in order; OtletterApp.ready() waits for all of them
// A registry entry with planned: true is a stub a feature devline replaces; the shell does not start it.
'use strict';
(function (root) {
  const doc = root.document;
  const here = (doc && doc.currentScript && doc.currentScript.src) || (root.location && root.location.href) || '';
  const appRoot = here ? new URL('../', here).href : '';   // this file is app/js/registry.js

  function registry(name, required) {
    const items = new Map();
    return {
      name,
      register(id, impl) {
        if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id)) throw new Error(`${name}: bad id ${JSON.stringify(id)}`);
        if (!impl || typeof impl !== 'object') throw new Error(`${name}.${id}: needs an object`);
        for (const k of required) if (typeof impl[k] !== 'function') throw new Error(`${name}.${id}: needs ${k}()`);
        if (items.has(id) && !items.get(id).planned) throw new Error(`${name}: ${id} is registered twice`);
        const entry = Object.assign({ id, label: id, planned: false }, impl);
        items.set(id, entry);
        return entry;
      },
      get: id => items.get(id) || null,
      has: id => items.has(id),
      list: () => [...items.values()],
      active: () => [...items.values()].filter(x => !x.planned),
    };
  }

  // load classic scripts in order (async = false keeps the order); nested use() calls are waited for too
  const pending = [], failed = [];
  function use(base, files) {
    const list = files.map(f => new Promise(resolve => {
      const s = doc.createElement('script');
      s.src = new URL(base + f, appRoot).href;
      s.async = false;
      s.onload = () => resolve(true);
      s.onerror = () => { failed.push(base + f); resolve(false); };
      doc.head.appendChild(s);
    }));
    pending.push(...list);
    return Promise.all(list);
  }
  async function ready() {
    let seen = -1;
    while (seen !== pending.length) { seen = pending.length; await Promise.all(pending.slice()); }
    return { failed: failed.slice() };
  }

  // ids the prototype's capsule accepts (/^[a-z0-9]{4,24}$/i), so a capsule round trip keeps them
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // a tiny event bus: the shell emits, features listen ('commit', 'select', 'drop', …)
  const handlers = new Map();
  const events = {
    on(type, fn) { if (!handlers.has(type)) handlers.set(type, new Set()); handlers.get(type).add(fn); return () => handlers.get(type).delete(fn); },
    emit(type, data) { for (const fn of handlers.get(type) || []) { try { fn(data); } catch (e) { console.error('[otletter]', type, e); } } },
  };

  const engines = registry('engines', []);
  // call an engine method; a missing method falls back to the offline engine
  engines.call = async function (id, method, ...args) {
    const e = engines.get(id), base = engines.get('offline');
    const impl = e && !e.planned && typeof e[method] === 'function' ? e : base;
    if (!impl || typeof impl[method] !== 'function') return null;
    return impl[method](...args);
  };

  const bodies = registry('bodies', ['draw']);
  bodies.chooser = (idea, T) => (idea && idea.body && idea.body.form && bodies.has(idea.body.form) && idea.body.family && idea.body.family !== 'prototype') ? idea.body.form : T.forma;
  bodies.alphaOf = () => 1;     // F1's decay hooks in here (0..1)

  root.OtletterApp = {
    appRoot, use, ready, newId, events,
    // UI slots (HARNESS §2.8): the header's button row and the card's plug-in area (filled again on every 'card' event)
    get ui() { return doc ? { header: doc.getElementById('hgPlug'), card: doc.getElementById('lPlug') } : {}; },
    bodies, engines,
    inputs: registry('inputs', ['start']),
    sync: registry('sync', ['load', 'save']),
    providers: registry('providers', ['request']),
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
