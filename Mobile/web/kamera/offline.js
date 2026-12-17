// VRG Kamera teszter · offline: registers sw-kamera.js and shows on the header's chip how far the offline copy got.
// A tap on the chip downloads every engine (OCR, codes, all models: about 80 MB), so every card works with no network.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const chip = $('bOff'), led = $('offLed'), tx = $('offTx');
  const mb = (n) => (n / 1048576).toFixed(0) + ' MB';
  const show = (cls, text, title) => { chip.hidden = false; led.className = 'led ' + cls; tx.textContent = text; chip.title = title; chip.dataset.state = cls; };
  let all = false;
  const on = (m) => {
    if (!m || m.kc !== 'offline') return;
    if (m.state === 'fill') show('run', `offline ${m.done}/${m.n}`, `Letöltés offline használatra: ${mb(m.bytes)} / ${mb(m.total)}`);
    else if (m.state === 'ready') {
      all = all || m.all;
      show('ok', m.all ? 'offline: minden' : 'offline: alap', m.all ? `Minden motor a telefonon (${mb(m.total)}): internet nélkül is minden kártya megy.`
        : `Az oldal, a MediaPipe és a kézmodell a telefonon (${mb(m.total)}). Koppints, és jön minden más is (OCR, kódok, modellek, ~80 MB).`);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    } else if (m.state === 'error') show('held', 'offline: újra', `Nem jött le minden (${m.done}/${m.n}). Koppints az újrapróbáláshoz.`);
    else show('', 'offline: csak oldal', 'Az oldal megvan offline; a motorok nincsenek ezen a szerveren.');
  };
  if (/^https?:$/.test(location.protocol) && 'serviceWorker' in navigator && window.isSecureContext) {
    show('', 'offline…', 'Az offline másolat ellenőrzése');
    navigator.serviceWorker.addEventListener('message', (e) => on(e.data));
    navigator.serviceWorker.startMessages();
    let reg = null;
    const ask = (what) => {
      const w = reg && (reg.active || reg.waiting || reg.installing);
      if (!w) return;
      if (w.state === 'activated') w.postMessage(what);
      else w.addEventListener('statechange', function go() { if (w.state === 'activated') { w.removeEventListener('statechange', go); w.postMessage(what); } });
    };
    chip.addEventListener('click', () => ask('kc-fill-all'));
    navigator.serviceWorker.register('sw-kamera.js', { scope: './' })
      .then((r) => { reg = r; ask('kc-fill'); })
      .catch((e) => show('held', 'offline: nincs', 'A service worker nem indult: ' + (e && e.message || e)));
  }
})();
