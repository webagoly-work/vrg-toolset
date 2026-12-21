// MindSpace · file handles: the backend behind re-reading a file (DESIGN.md §17).
//   A file that came in through a picker or a drop that gives a FileSystemFileHandle (Chrome, Edge) keeps that handle
//   here, under its idea's id. Handles cannot go into localStorage or an export: they live in IndexedDB
//   (database 'mindspace-fajlok', store 'handles', records { v: 1, handle, nev, at }). Where the browser gives no
//   handle, nothing is kept and the file stays a reference (name, size, SHA-256), as before.
//   reread(handle, { ask }) checks read permission (asking only when ask is true: a person's click), then returns the
//   file as it is now.
// Browser: window.MindSpaceHandles. Node: require(); pass a kv ({ get, set, del, keys }) for tests.
'use strict';
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MindSpaceHandles = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DB = 'mindspace-fajlok', STORE = 'handles', V = 1;

  function supported(g = globalThis) {
    return {
      pick: typeof g.showOpenFilePicker === 'function',
      drop: typeof g.DataTransferItem === 'function' && typeof g.DataTransferItem.prototype.getAsFileSystemHandle === 'function',
      store: !!g.indexedDB,
    };
  }

  // the default kv: one IndexedDB object store; every call opens, works and closes (rare calls, no long-lived handle)
  function idbKV(idb = globalThis.indexedDB) {
    const open = () => new Promise((ok, no) => {
      const r = idb.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
    const run = (mode, fn) => open().then(db => new Promise((ok, no) => {
      const tx = db.transaction(STORE, mode), st = tx.objectStore(STORE), req = fn(st);
      tx.oncomplete = () => { db.close(); ok(req && req.result); }; tx.onerror = tx.onabort = () => { db.close(); no(tx.error); };
    }));
    return {
      get: k => run('readonly', st => st.get(k)),
      set: (k, v) => run('readwrite', st => st.put(v, k)),
      del: k => run('readwrite', st => st.delete(k)),
      keys: () => run('readonly', st => st.getAllKeys()),
    };
  }

  function createHandleStore(kv) {
    kv = kv || idbKV();
    return {
      async put(id, handle, nev) {
        if (!id || !handle || handle.kind !== 'file' || typeof handle.getFile !== 'function') return false;
        await kv.set(String(id), { v: V, handle, nev: String(nev || handle.name || ''), at: Date.now() });
        return true;
      },
      async get(id) { const r = await kv.get(String(id)); return r && r.v === V && r.handle ? r : null; },
      async has(id) { return !!(await this.get(id)); },
      del: id => kv.del(String(id)),
      ids: () => kv.keys(),
    };
  }

  // the file as it is now; ask = true only from a person's gesture (the browser shows its own permission prompt)
  async function reread(handle, { ask = false } = {}) {
    if (!handle || typeof handle.getFile !== 'function') throw new Error('Ehhez az ötlethez nincs fájlkapcsolat.');
    let p = typeof handle.queryPermission === 'function' ? await handle.queryPermission({ mode: 'read' }) : 'granted';
    if (p !== 'granted' && ask && typeof handle.requestPermission === 'function') p = await handle.requestPermission({ mode: 'read' });
    if (p !== 'granted') throw new Error('A böngésző nem engedte újraolvasni a fájlt.');
    try { return await handle.getFile(); } catch (e) { throw new Error('A fájl nem érhető el: áthelyezték, törölték vagy átnevezték.'); }
  }

  return { DB, STORE, V, supported, idbKV, createHandleStore, reread };
});
