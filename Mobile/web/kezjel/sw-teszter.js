// Kézjel tester offline: the service worker of mobile/kezjel/ (registered by teszter.html; a narrower scope than the
// VRG Mobile app's sw.js, so it takes these pages over). Opened once online, the tester then works with no network,
// camera tracking included: MediaPipe and its models come from mp/ (put there by Mobile/gesture/fetch-mp.js at deploy).
//   pages and scripts: network first (a new deploy arrives at the next online visit), the cached copy offline;
//   mp/ files: cache first (their paths carry the pinned version; mp.json lists them, "pre" ones cached at install);
//   Google Fonts: cached on first use.
const SHELL = 'kezjel-shell-1';
const MP = 'kezjel-mp-1';
const PAGES = ['teszter.html'];
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

const tell = (msg) => self.clients.matchAll({ includeUncontrolled: true }).then((cs) => cs.forEach((c) => c.postMessage(Object.assign({ kz: 'offline' }, msg))));

// cache every "pre" file of mp.json that is not cached yet, telling the pages how far it got
let filling = null;
function fill() {
  if (filling) return filling;
  filling = (async () => {
    let list;
    try {
      // the worker's own fetch skips its cache: offline, the list cached last time stands
      const r = await fetch('mp/mp.json', { cache: 'no-cache' }).catch(() => caches.open(MP).then((c) => c.match('mp/mp.json')));
      if (!r || !r.ok) throw new Error('nincs mp.json');
      const doc = await r.json();
      if (doc.format !== 'vrg-kezjel-mp' || doc.version !== 1) throw new Error('ismeretlen mp.json');
      list = doc.files.filter((f) => f.pre);
      const c = await caches.open(MP);
      await c.put('mp/mp.json', new Response(JSON.stringify(doc), { headers: { 'Content-Type': 'application/json' } }));
    } catch (e) { await tell({ state: 'none', why: String(e && e.message || e) }); return; }
    const c = await caches.open(MP);
    const total = list.reduce((s, f) => s + f.bytes, 0);
    let done = 0, bytes = 0, failed = 0;
    for (const f of list) {
      if (await c.match('mp/' + f.path)) { done++; bytes += f.bytes; continue; }
      await tell({ state: 'fill', done, n: list.length, bytes, total });
      try {
        const r = await fetch('mp/' + f.path, { cache: 'no-cache' });
        if (!r.ok) throw new Error(r.status);
        await c.put('mp/' + f.path, r);
        done++; bytes += f.bytes;
      } catch (e) { failed++; }
    }
    await tell(failed ? { state: 'error', done, n: list.length, bytes, total } : { state: 'ready', n: list.length, total });
  })().finally(() => { filling = null; });
  return filling;
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PAGES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('kezjel-') && k !== SHELL && k !== MP).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
  fill();
});
self.addEventListener('message', (e) => { if (e.data === 'kz-fill') e.waitUntil(fill()); });

const scopePath = new URL(self.registration.scope).pathname;
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (FONTS.test(req.url)) {                                     // fonts: cache first, opaque responses are fine
    e.respondWith(caches.open(SHELL).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => { c.put(req, r.clone()); return r; }))));
    return;
  }
  if (u.origin !== location.origin || !u.pathname.startsWith(scopePath)) return;
  if (u.pathname.startsWith(scopePath + 'mp/')) {                // MediaPipe: cache first, cached on first use too
    const key = u.pathname.slice(scopePath.length);
    if (key === 'mp/mp.json') {                                   // the list itself: the network, the cached copy offline
      e.respondWith(caches.open(MP).then((c) => fetch(req).then((r) => { if (r.ok) c.put(key, r.clone()); return r; })
        .catch(() => c.match(key).then((hit) => hit || Response.error()))));
      return;
    }
    e.respondWith(caches.open(MP).then((c) => c.match(key).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok) c.put(key, r.clone());
      return r;
    }))));
    return;
  }
  // pages and scripts: the network (3.5 s at most when a copy is cached), else the cache
  e.respondWith(caches.open(SHELL).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; });
    if (!hit) return net;
    const late = new Promise((res) => setTimeout(() => res(hit), 3500));
    return Promise.race([net.catch(() => hit), late]);
  }));
});
