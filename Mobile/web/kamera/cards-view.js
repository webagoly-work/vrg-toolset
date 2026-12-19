// VRG Kamera teszter · cards: the viewfinder and the camera itself (own viewfinder, capability probe, offline, inspection,
// mirror, touch lock, lenses, both cameras, histogram, sharpness, timer, the phone's camera app).
(function () {
  'use strict';
  const { esc, h, btn, kv } = KC;

  // ---- Saját kereső (own viewfinder): photo, grid, front / rear
  KC.card('foto', {
    title: 'Saját kereső', idle: 'koppints ◉',
    what: 'A VRG saját keresője: élő kép, rács, elülső / hátsó kamera, fotó a ◉ gombbal. A fotó a teljes kamerafelbontásban, a telefonon marad (IndexedDB). Ahol a böngésző tudja (Android Chrome), a teljes szenzorfelbontású fotó is kipróbálható.',
    ui(ctl) {
      this.gridCb = h('label', {}, '<input type="checkbox" checked> rács');
      ctl.append(this.gridCb, btn('Teljes felbontású fotó (ImageCapture)', () => this.full()), btn('Fotók törlése', async () => { for (const r of await KC.photos((p) => p.card === 'foto')) await KC.db.del('photos', r.id); this.list(); }));
      this.gal = h('div'); this.out.after(this.gal); this.list();
    },
    start() { KC.grid = this.gridCb.querySelector('input').checked; this.gridCb.querySelector('input').onchange = (e) => { KC.grid = e.target.checked; }; },
    async shoot() {
      const r = await KC.snap({ cap: 'kereső' });
      this.out.innerHTML = kv([['fotó', `${r.w}×${r.h}`], ['méret', (r.blob.size / 1024).toFixed(0) + ' kB'], ['kamera', r.facing === 'user' ? 'elülső' : 'hátsó'], ['idő', KC.fmtT(r.t).slice(12)]]);
      KC.toast('Fotó mentve', `${r.w}×${r.h}`, true); this.list();
    },
    async full() {
      if (!KC.cam.track) { KC.toast('Előbb indítsd a kártyát'); return; }
      if (!('ImageCapture' in window)) { this.out.innerHTML = '<span class="warn">Ez a böngésző nem ismeri az ImageCapture-t (iPhone, Firefox): a ◉ a videó képkockáját menti.</span>'; return; }
      try {
        const ic = new window.ImageCapture(KC.cam.track), caps = await ic.getPhotoCapabilities().catch(() => null);
        const blob = await ic.takePhoto();
        const img = await createImageBitmap(blob);
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
        const rec = { id: KC.uid(), t: Date.now(), w: img.width, h: img.height, blob, thumb: KC.thumb(c, 240), card: 'foto', cap: 'teljes', facing: KC.cam.facing };
        await KC.db.put('photos', rec);
        this.out.innerHTML = kv([['teljes fotó', `${img.width}×${img.height}`], ['méret', (blob.size / 1024).toFixed(0) + ' kB'],
          ['szenzor max', caps && caps.imageWidth ? `${caps.imageWidth.max}×${caps.imageHeight.max}` : '—'], ['vaku', caps && caps.fillLightMode ? caps.fillLightMode.join(', ') : '—']]);
        this.list();
      } catch (e) { this.out.innerHTML = `<span class="bad">ImageCapture: ${esc(e.message)}</span>`; }
    },
    shotsLabel: '◉',
    async list() { KC.thumbs(this.gal, (await KC.photos((p) => p.card === 'foto')).slice(-12)); },
  });

  // ---- Képesség-próba (capability probe): what the browser gets from this camera, with live controls for it
  const CAPS = [
    ['torch', 'lámpa', 'b'], ['zoom', 'nagyítás', 'r'], ['focusMode', 'fókusz mód', 'l'], ['focusDistance', 'fókusztáv', 'r'], ['exposureMode', 'expozíció mód', 'l'],
    ['exposureCompensation', 'expozíció-korrekció', 'r'], ['exposureTime', 'záridő', 'r'], ['iso', 'ISO', 'r'], ['whiteBalanceMode', 'fehéregyensúly mód', 'l'],
    ['colorTemperature', 'színhőmérséklet (K)', 'r'], ['brightness', 'fényerő', 'r'], ['contrast', 'kontraszt', 'r'], ['saturation', 'telítettség', 'r'], ['sharpness', 'élesség', 'r'],
    ['pointsOfInterest', 'fókuszpont', 'p'], ['frameRate', 'képkocka/s', 'i'], ['width', 'szélesség', 'i'], ['height', 'magasság', 'i'], ['facingMode', 'irány', 'i'], ['resizeMode', 'átméretezés', 'i'],
  ];
  KC.card('kepesseg', {
    title: 'Képesség-próba és kézi vezérlés',
    what: 'Kiírja, mit ad ki ez a telefon kamerája a böngészőnek (MediaStreamTrack.getCapabilities), és amit kiad, azt itt rögtön állíthatod: lámpa, nagyítás, fókusz, expozíció, ISO, fehéregyensúly. Koppintás a képre = fókuszpont, ha a telefon engedi. Az expozíciós sorozat 3 képet vesz -1 / 0 / +1 korrekcióval.',
    ui(ctl) { ctl.append(btn('Expozíciós sorozat (3 kép)', () => this.bracket())); this.box = h('div'); this.out.after(this.box); },
    start() { this.draw2(); },
    restart() { this.draw2(); },
    draw2() {
      const caps = KC.cam.caps(), set = KC.cam.settings();
      const known = CAPS.filter(([k]) => k in caps);
      this.out.innerHTML = `<p>${known.length} képesség a ${Object.keys(caps).length}-ből. ${'ImageCapture' in window ? 'ImageCapture: van.' : 'ImageCapture: nincs.'} ${'BarcodeDetector' in window ? 'BarcodeDetector: van.' : 'BarcodeDetector: nincs (ZXing pótolja).'}</p>` +
        kv(known.map(([k, label, t]) => {
          const c = caps[k];
          const v = t === 'r' || (t === 'i' && c && c.max != null) ? `${c.min}…${c.max}${c.step ? ' /' + +(+c.step).toFixed(3) : ''}` : Array.isArray(c) ? c.join(', ') : String(c);
          return [label, `${v}${set[k] != null ? ' → ' + (typeof set[k] === 'object' ? JSON.stringify(set[k]) : set[k]) : ''}`];
        }));
      this.box.innerHTML = '';
      for (const [k, label, t] of known) {
        const c = caps[k];
        if (t === 'b' && c === true || (t === 'b' && Array.isArray(c) && c.includes(true))) {
          const cb = h('label', {}, `<input type="checkbox" ${set[k] ? 'checked' : ''}> ${esc(label)}`);
          cb.querySelector('input').onchange = (e) => this.set({ [k]: e.target.checked });
          this.box.appendChild(h('div', { className: 'ctl' })).appendChild(cb);
        } else if (t === 'r' && c && c.max > c.min) {
          const row = h('div', { className: 'ctl' }, `<label>${esc(label)} <input type="range" min="${c.min}" max="${c.max}" step="${c.step || (c.max - c.min) / 100}" value="${set[k] != null ? set[k] : c.min}"></label><span class="dim"></span>`);
          const r = row.querySelector('input'), sp = row.querySelector('span');
          sp.textContent = r.value;
          r.oninput = () => { sp.textContent = (+r.value).toFixed(2); const need = { exposureTime: 'exposureMode', iso: 'exposureMode', focusDistance: 'focusMode', colorTemperature: 'whiteBalanceMode' }[k]; this.set(Object.assign(need && caps[need] && caps[need].includes('manual') ? { [need]: 'manual' } : {}, { [k]: +r.value })); };
          this.box.appendChild(row);
        } else if (t === 'l' && Array.isArray(c) && c.length > 1) {
          const row = h('div', { className: 'ctl' }, `<label>${esc(label)} <select>${c.map((x) => `<option ${set[k] === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`);
          row.querySelector('select').onchange = (e) => this.set({ [k]: e.target.value });
          this.box.appendChild(row);
        }
      }
      if (!known.length) this.box.innerHTML = '<p class="dim">Ez a böngésző a kamera képességeit nem adja ki (iPhone Safari): ezek a kártyák itt csak natívan mennek.</p>';
    },
    async set(c) {
      try { await KC.cam.apply(c); KC.toast('Beállítva', Object.keys(c).join(', ')); } catch (e) { KC.toast('Nem fogadta el', e.message); }
      setTimeout(() => this.draw2(), 300);
    },
    pointer(type, u, v) {
      if (type !== 'up') return;
      const caps = KC.cam.caps();
      if (!('pointsOfInterest' in caps) && !(caps.focusMode || []).includes('single-shot')) { KC.toast('Fókuszpont: ez a telefon nem adja ki'); return; }
      this.poi = [u, v, performance.now()];
      this.set(Object.assign({ pointsOfInterest: [{ x: u, y: v }] }, (caps.focusMode || []).includes('single-shot') ? { focusMode: 'single-shot' } : {}));
    },
    draw(g, ctx) {
      if (!this.poi || ctx.t - this.poi[2] > 1500) return;
      const [x, y] = ctx.map(this.poi[0], this.poi[1]); g.strokeStyle = '#d6c28f'; g.lineWidth = 2 * ctx.d; g.strokeRect(x - 24 * ctx.d, y - 24 * ctx.d, 48 * ctx.d, 48 * ctx.d);
    },
    async bracket() {
      const c = KC.cam.caps().exposureCompensation;
      if (!c || c.max <= c.min) { this.box.insertAdjacentHTML('afterbegin', '<p class="warn">Expozíció-korrekció nincs kiadva: sorozat nem lehet.</p>'); return; }
      const shots = [];
      for (const ev of [-1, 0, 1]) {
        const val = Math.max(c.min, Math.min(c.max, ev * Math.min(1, c.max)));
        await KC.cam.apply({ exposureMode: 'continuous', exposureCompensation: val }).catch(() => {});
        await KC.sleep(700);
        shots.push(await KC.snap({ cap: `EV ${val > 0 ? '+' : ''}${val}`, set: 'bracket' }));
      }
      await KC.cam.apply({ exposureCompensation: 0 }).catch(() => {});
      const g = h('div'); this.box.prepend(g); KC.thumbs(g, shots);
    },
  });

  // ---- Offline elsőbbség: what is on this phone, what survives no network
  KC.card('offline', {
    title: 'Offline elsőbbség', cam: false,
    what: 'Megmutatja, mi van a telefonon: a service worker állapota, a gyorsítótárak, a mentett fotók és beolvasások száma, a tárhely és hogy a böngésző véglegesnek ígérte-e (persist). Repülő üzemmódban nyisd meg újra az oldalt: ha minden kártya listája és a fotók megvannak, működik.',
    ui(ctl) { ctl.append(btn('Állapot frissítése', () => this.show()), btn('Tárhely véglegesítése (persist)', async () => { const ok = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; KC.toast(ok ? 'Végleges tárhely' : 'A böngésző nem ígérte meg'); this.show(); })); this.show(); },
    async show() {
      const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
      const per = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null;
      const keys = 'caches' in window ? await caches.keys() : [];
      let n = 0; for (const k of keys) n += (await (await caches.open(k)).keys()).length;
      const ph = await KC.db.all('photos').catch(() => []), sc = await KC.db.all('scans').catch(() => []);
      const sw = navigator.serviceWorker && navigator.serviceWorker.controller ? 'aktív (ez az oldal offline is nyílik)' : 'még nem vezérli az oldalt';
      this.out.innerHTML = kv([['hálózat', navigator.onLine ? 'online' : 'OFFLINE'], ['service worker', sw], ['gyorsítótárak', `${keys.length} (${n} fájl)`],
        ['fotók', ph.length], ['beolvasások', sc.length], ['tárhely', est ? `${(est.usage / 1048576).toFixed(1)} / ${(est.quota / 1048576).toFixed(0)} MB` : '—'], ['végleges', per == null ? '—' : per ? 'igen' : 'nem']]) +
        `<p class="dim">${esc(keys.join(', '))}</p>`;
    },
  });
})();
