// Ötlettér · where the store is kept (HARNESS.md §2.5). Shell-owned; F5 designs rooms, a later devline builds them.
//   local   localStorage 'vrg.otlettar' (served pages; file:// may not keep it)
//   served  serve.js --store <file>: GET / PUT api/store (one file, this machine only)
//   room    STUB: shared rooms (vector 8) - only exportStore / publicFeed data may ever leave the machine
'use strict';
(function (App) {
  const KEY = 'vrg.otlettar';
  App.sync.register('local', {
    label: 'Ez a böngésző',
    probe() { try { localStorage.setItem(KEY + '.probe', '1'); localStorage.removeItem(KEY + '.probe'); return true; } catch (e) { return false; } },
    load() { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    save(text) { localStorage.setItem(KEY, text); },
    // the prototype's own list (same origin only), offered once as an import
    legacy() { try { return localStorage.getItem('otletter'); } catch (e) { return null; } },
  });
  App.sync.register('served', {
    label: 'Fájl ezen a gépen (serve.js --store)',
    async probe() {
      if (!/^https?:$/.test(location.protocol)) return false;
      try { const r = await fetch('api/info', { cache: 'no-store' }); if (!r.ok) return false; const j = await r.json(); return j.format === 'otletter-serve' && j.store === true; } catch (e) { return false; }
    },
    async load() { const r = await fetch('api/store', { cache: 'no-store' }); if (r.status === 204) return null; if (!r.ok) throw new Error('store: ' + r.status); return r.text(); },
    async save(text) { const r = await fetch('api/store', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: text }); if (!r.ok) throw new Error('store: ' + r.status); },
  });
  App.sync.register('room', {
    planned: true, owner: 'F5', label: 'Közös szoba (tervben)',
    load() { throw new Error('not built: shared rooms are F5\'s design'); },
    save() { throw new Error('not built: shared rooms are F5\'s design'); },
  });
})(globalThis.OtletterApp);
