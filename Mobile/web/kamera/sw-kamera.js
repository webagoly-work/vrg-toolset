// VRG Kamera teszter offline: the service worker of mobile/kamera/ (registered by teszter.html; a narrower scope than the
// VRG Mobile app's sw.js, so it takes this folder over). Opened once online, the hub then opens with no network, and every
// card whose engine was used once (or all of them, after the header's offline chip) works offline too.
//   pages and scripts (this folder, ../kezjel/{engine,synth,hands}.js, ../js/qr.js): the network first (a new deploy
//     arrives at the next online visit), the cached copy offline or after 3.5 s;
//   engines: vendor/ (Mobile/kamera/fetch-kamera.js) and ../kezjel/mp/ (the Kézjel tester's MediaPipe, the same pinned
//     files): cache first, from any of this site's caches (the Kézjel tester may already hold tasks-vision);
//   at install: the shell; at activation: tasks-vision, the hand model and the two small models ("pre");
//   on the chip's request: everything vendor/files.json and mp.json list ("all").
// Nothing is ever sent anywhere: this worker only answers GET requests from the cache or the site itself.
const SHELL = 'kamera-shell-1';
const LIBS = 'kamera-libs-1';
const PAGES = ['teszter.html', 'kamera.css', 'core.js', 'features.js', 'offline.js', 'teszter.webmanifest',
  'cards-top.js', 'cards-touch.js', 'cards-read.js', 'cards-measure.js', 'cards-view.js', 'cards-more.js',
  'lib/marker.js', 'lib/plane.js', '../kezjel/engine.js', '../kezjel/synth.js', '../kezjel/hands.js', '../js/qr.js', '../icons/touch-melyviz.png'];
const PRE_MP = new Set(['hl']);            // from the Kézjel mp.json, besides tasks-vision itself
const PRE_VENDOR = new Set(['fd', 'seg']);  // small models of vendor/files.json
const base = new URL('./', self.location).href;
const abs = (p) => new URL(p, base).href;

const tell = (msg) => self.clients.matchAll({ includeUncontrolled: true }).then((cs) => cs.forEach((c) => c.postMessage(Object.assign({ kc: 'offline' }, msg))));

async function lists() {
  const out = [];
  const get = async (u) => { try { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) { const c = await caches.open(LIBS); await c.put(u, r.clone()); return r.json(); } } catch (e) { /* offline */ } const hit = await caches.match(u); return hit ? hit.json() : null; };
  const mp = await get(abs('../kezjel/mp/mp.json'));
  if (mp && mp.format === 'vrg-kezjel-mp' && mp.version === 1) for (const f of mp.files) out.push({ url: abs('../kezjel/mp/' + f.path), bytes: f.bytes, pre: f.id ? PRE_MP.has(f.id) : !!f.pre });
  const vd = await get(abs('vendor/files.json'));
  if (vd && vd.format === 'vrg-kamera-files' && vd.version === 1) for (const f of vd.files) out.push({ url: abs('vendor/' + f.path), bytes: f.bytes, pre: PRE_VENDOR.has(f.id) });
  return out;
}
let filling = null;
function fill(all) {
  if (filling) return filling;
  filling = (async () => {
    const list = (await lists()).filter((f) => all || f.pre);
    if (!list.length) { await tell({ state: 'none' }); return; }
    const c = await caches.open(LIBS);
    const total = list.reduce((s, f) => s + f.bytes, 0);
    let done = 0, bytes = 0, failed = 0;
    for (const f of list) {
      if (await caches.match(f.url)) { done++; bytes += f.bytes; continue; }
      await tell({ state: 'fill', all, done, n: list.length, bytes, total });
      try { const r = await fetch(f.url, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); await c.put(f.url, r); done++; bytes += f.bytes; }
      catch (e) { failed++; }
    }
    await tell(failed ? { state: 'error', all, done, n: list.length, bytes, total } : { state: 'ready', all, n: list.length, total });
  })().finally(() => { filling = null; });
  return filling;
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => Promise.all(PAGES.map((p) => c.add(p).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('kamera-') && k !== SHELL && k !== LIBS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
  fill(false);
});
self.addEventListener('message', (e) => {
  if (e.data === 'kc-fill') e.waitUntil(fill(false));
  if (e.data === 'kc-fill-all') e.waitUntil(fill(true));
});

const ENGINE = [abs('vendor/'), abs('../kezjel/mp/')];
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = req.url.split('#')[0];
  if (!u.startsWith(self.location.origin)) return;
  if (ENGINE.some((p) => u.startsWith(p))) {
    if (/\/(mp|files)\.json$/.test(u)) {           // the lists: the network, the cached copy offline
      e.respondWith(fetch(req).then((r) => { if (r.ok) caches.open(LIBS).then((c) => c.put(u, r.clone())); return r; })
        .catch(() => caches.match(u).then((hit) => hit || Response.error())));
      return;
    }
    e.respondWith(caches.match(u).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok && r.status === 200) { const cl = r.clone(); caches.open(LIBS).then((c) => c.put(u, cl)); }
      return r;
    })));
    return;
  }
  const mine = u.startsWith(base) || PAGES.some((p) => u.split('?')[0] === abs(p));
  if (!mine) return;
  e.respondWith(caches.open(SHELL).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; });
    if (!hit) return net;
    const late = new Promise((res) => setTimeout(() => res(hit), 3500));
    return Promise.race([net.catch(() => hit), late]);
  }));
});
