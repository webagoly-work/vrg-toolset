// Kézjel teszter · offline: registers mobile/kezjel/sw-teszter.js, which caches this page and MediaPipe (mp/), and
// shows how far that got on the header's "offline" chip. Opened once online, the tester then runs on another phone
// with no network, camera tracking included. Opened from a file (mailed, file manager) there is no service worker
// and the chip stays hidden: MediaPipe then comes from the CDN, and the demo needs none.
{
  'use strict';
  const chip = document.getElementById('bOff'), led = document.getElementById('offLed'), tx = document.getElementById('offTx');
  const mb = (n) => (n / 1048576).toFixed(0) + ' MB';
  const show = (cls, text, title) => { chip.hidden = false; led.className = 'led ' + cls; tx.textContent = text; chip.title = title; chip.dataset.state = cls; };
  const on = (m) => {
    if (!m || m.kz !== 'offline') return;
    if (m.state === 'fill') show('run', `offline ${m.done}/${m.n}`, `Letöltés offline használatra: ${mb(m.bytes)} / ${mb(m.total)}`);
    else if (m.state === 'ready') {
      show('ok', 'offline kész', `A teszter és a MediaPipe (${mb(m.total)}) a telefonon van: internet nélkül is indul, kamerával is.`);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    } else if (m.state === 'error') show('held', 'offline: újra', `Nem jött le minden (${m.done}/${m.n}). Koppints az újrapróbáláshoz.`);
    else show('', 'offline: bemutató', 'Az oldal megvan offline, a MediaPipe nincs ezen a szerveren: internet nélkül csak a bemutató megy.');
  };
  if (/^https?:$/.test(location.protocol) && 'serviceWorker' in navigator && window.isSecureContext) {
    show('', 'offline…', 'Az offline másolat ellenőrzése');
    navigator.serviceWorker.addEventListener('message', (e) => on(e.data));
    navigator.serviceWorker.startMessages();
    // talk to this registration's worker (serviceWorker.ready could name the VRG Mobile app's wider one at /mobile/)
    let reg = null;
    const ask = () => {
      const w = reg && (reg.active || reg.waiting || reg.installing);
      if (!w) return;
      if (w.state === 'activated') w.postMessage('kz-fill');
      else w.addEventListener('statechange', function go() { if (w.state === 'activated') { w.removeEventListener('statechange', go); w.postMessage('kz-fill'); } });
    };
    chip.addEventListener('click', ask);
    navigator.serviceWorker.register('sw-teszter.js', { scope: './' })
      .then((r) => { reg = r; ask(); })
      .catch((e) => show('held', 'offline: nincs', 'A service worker nem indult: ' + (e && e.message || e)));
  }
}
