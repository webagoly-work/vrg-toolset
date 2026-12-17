// VRG Kamera teszter · cards that read: codes, text (OCR), circle-to-text, the meter, an instrument's display, own asset
// QR labels, a part from its label, text blur, a picture handed over as a QR sequence, objects, labels, documents.
(function () {
  'use strict';
  const { esc, h, btn, kv } = KC;

  // ---------------- shared: OCR on a region, word boxes back on the picture ----------------
  /** Grey, contrast-stretched copy for OCR; light text on a dark ground is turned over. */
  KC.prepOcr = (c) => {
    const g = c.getContext('2d', { willReadFrequently: true }), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    let sum = 0, lo = 255, hi = 0;
    const L = new Uint8ClampedArray(d.length / 4);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) { const y = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; L[j] = y; sum += y; if (y < lo) lo = y; if (y > hi) hi = y; }
    const inv = sum / L.length < 110, k = 255 / Math.max(24, hi - lo);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) { let y = (L[j] - lo) * k; if (inv) y = 255 - y; d[i] = d[i + 1] = d[i + 2] = y; }
    const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').putImageData(im, 0, 0);
    o.inverted = inv;
    return o;
  };
  /** OCR of a region (u0, v0, u1, v1) of the picture: { text, words (with uv boxes), ms, inverted }. */
  KC.readRegion = async (rect, o) => {
    o = o || {};
    const r = rect || [0, 0, 1, 1], c0 = KC.crop(r[0], r[1], r[2], r[3], o.min || 1400), c = KC.prepOcr(c0);
    const res = await KC.ocr.read(c, o);
    const sx = (r[2] - r[0]) / c.width, sy = (r[3] - r[1]) / c.height;
    res.words.forEach((w) => { w.uv = [r[0] + w.box[0] * sx, r[1] + w.box[1] * sy, r[0] + w.box[2] * sx, r[1] + w.box[3] * sy]; });
    res.inverted = c.inverted; res.rect = r;
    return res;
  };
  const drawWords = (g, ctx, words) => { for (const w of words || []) if (w.uv && w.text.trim()) KC.boxUV(g, ctx, w.uv[0], w.uv[1], w.uv[2], w.uv[3], w.conf >= 80 ? '#9fc8a6' : w.conf >= 50 ? '#d6c28f' : '#e39d93'); };
  const busyOcr = (card, fn) => async () => {
    if (KC.ocr.busy) return;
    KC.ocr.busy = true; card.out.innerHTML = '<span class="dim">olvasás… (első alkalommal a nyelvi adat is betöltődik)</span>';
    try { await fn(); } catch (e) { card.out.innerHTML = `<p class="bad">OCR: ${esc(e.message)}</p>`; } finally { KC.ocr.busy = false; }
  };
  /** A copy of a photo with marks burned in (blur boxes, arrows…): a new photo; the original stays. */
  KC.burnCopy = async (rec, marks, meta) => {
    const img = await KC.imgOf(rec), cv = document.createElement('canvas'); cv.width = rec.w; cv.height = rec.h;
    KC.renderMarks(cv.getContext('2d'), rec.w, rec.h, img, marks);
    const out = Object.assign({}, rec, { id: KC.uid(), t: Date.now(), blob: await KC.toBlob(cv, 'image/jpeg', 0.9), thumb: KC.thumb(cv, 240), of: rec.id, marks }, meta || {});
    await KC.db.put('photos', out);
    return out;
  };

  // ---------------- QR és vonalkód ----------------
  const TILES = [[0, 0, 1, 1], [0, 0, 0.6, 0.6], [0.4, 0, 1, 0.6], [0, 0.4, 0.6, 1], [0.4, 0.4, 1, 1]];
  KC.card('kod', {
    title: 'QR és vonalkód (EAN / GTIN)', idle: 'tartsd a kódot a képbe',
    what: 'QR-kód, EAN-13 / EAN-8 / UPC, Code 128 / 39, DataMatrix, PDF417. Androidon a böngésző saját olvasója (BarcodeDetector), máshol a beépített ZXing (a telefonon fut). A vonalkód ellenőrzőszámát is nézi. Több kód egyszerre is.',
    ui(ctl) {
      const zx = h('label', {}, '<input type="checkbox"> mindig ZXing'); zx.querySelector('input').onchange = (e) => { KC.codes.forceZx = e.target.checked; };
      ctl.append(zx, btn('Lista törlése', () => { this.seen.clear(); this.list(); }));
      this.seen = new Map(); this.listEl = h('div'); this.out.after(this.listEl);
    },
    async start() { this.eng = await KC.codes.engine(); this.tile = 0; KC.status(this.eng === 'native' ? 'BarcodeDetector' : 'ZXing'); },
    frame(ctx) { if (!this.busy && ctx.t - (this.at || 0) > 200) { this.at = ctx.t; this.scan(); } },
    async scan() {
      this.busy = true;
      try {
        const full = KC.grab(1280), eng = await KC.codes.engine();
        const tiles = eng === 'native' ? [TILES[0]] : [TILES[this.tile++ % TILES.length]];
        for (const [u0, v0, u1, v1] of tiles) {
          const c = u0 || v0 || u1 < 1 || v1 < 1 ? KC.crop(u0, v0, u1, v1, 0, full) : full;
          for (const x of await KC.codes.detect(c)) this.hit(x, x.pts.map(([px, py]) => [u0 + px / c.width * (u1 - u0), v0 + py / c.height * (v1 - v0)]));
        }
      } finally { this.busy = false; }
    },
    hit(x, pts) {
      const k = x.format + '|' + x.text, now = performance.now();
      const s = this.seen.get(k) || { text: x.text, format: x.format, engine: x.engine, n: 0, first: Date.now(), gtin: /ean|upc|itf/.test(x.format) ? KC.gtinOk(x.text) : null };
      s.n++; s.at = now; s.pts = pts; this.seen.set(k, s);
      if (s.n === 1) { KC.toast(x.format.replace('_', ' ').toUpperCase(), x.text.slice(0, 40), true); if (navigator.vibrate) navigator.vibrate(30); this.list(); }
    },
    draw(g, ctx) {
      const now = performance.now();
      for (const s of this.seen.values()) {
        if (now - s.at > 1500 || !s.pts.length) continue;
        if (s.pts.length >= 3) KC.polyUV(g, ctx, s.pts, '#9fc8a6', true);
        else { const [a, b] = [s.pts[0], s.pts[s.pts.length - 1]]; KC.polyUV(g, ctx, [a, b], '#9fc8a6'); }
        const [x, y] = ctx.map(s.pts[0][0], s.pts[0][1]); KC.label(g, x, y, s.text.slice(0, 28), '#9fc8a6', ctx.d);
      }
    },
    list() {
      const all = [...this.seen.values()].sort((a, b) => b.first - a.first);
      this.listEl.innerHTML = all.map((s) => `<div class="srow" data-t="${esc(s.text)}"><i>${s.format.startsWith('qr') ? '▦' : '║'}</i><span>${esc(s.text)}<small>${esc(s.format)} · ${esc(s.engine)}${s.gtin == null ? '' : s.gtin ? ' · ellenőrzőszám jó' : ' · ellenőrzőszám HIBÁS'}</small></span><b>${s.gtin === false ? '✗' : '⧉'}</b></div>`).join('');
      this.listEl.querySelectorAll('.srow').forEach((el) => el.addEventListener('click', () => KC.copy(el.dataset.t)));
      this.out.innerHTML = kv([['kódok', all.length], ['olvasó', this.eng === 'native' ? 'BarcodeDetector' : 'ZXing']]);
    },
  });

  // ---------------- Szöveg kiolvasása ----------------
  KC.card('ocr', {
    title: 'Szöveg kiolvasása (OCR)', idle: 'húzz keretet a szövegre',
    what: 'Magyar és angol szöveg a képről (Tesseract, a telefonon; a nyelvi adat egyszer töltődik le, utána hálózat nélkül is megy). Húzz keretet a szövegre (pontosabb, gyorsabb), vagy olvasd az egész képet. A szavak a képen, megbízhatóság szerint színezve.',
    ui(ctl) {
      this.lang = h('select', {}, '<option value="hun+eng">magyar + angol</option><option value="hun">magyar</option><option value="eng">angol</option>');
      this.psm = h('select', {}, '<option value="3">automatikus tördelés</option><option value="6">egy szövegtömb</option><option value="7">egy sor</option><option value="11">szórt szöveg</option>');
      ctl.append(this.lang, this.psm, btn('Olvasás', busyOcr(this, () => this.read()), 'btn sm'), btn('Másolás', () => this.res && KC.copy(this.res.text)));
    },
    pointer(type, u, v) { KC.rectPointer(this)(type, u, v); if (type === 'down') this.words = null; },
    draw(g, ctx) { KC.drawRect(this, g, ctx); drawWords(g, ctx, this.words); },
    stop() { this.words = null; this.rect = null; },
    async read() {
      const r = this.res = await KC.readRegion(this.rect, { langs: this.lang.value, psm: +this.psm.value });
      this.words = r.words;
      const conf = r.words.length ? Math.round(r.words.reduce((s, w) => s + w.conf, 0) / r.words.length) : 0;
      this.out.innerHTML = kv([['szavak', r.words.length], ['átlag biztosság', conf + '%'], ['idő', r.ms + ' ms'], ['fordítva', r.inverted ? 'igen (világos betű)' : 'nem']]) + `<pre>${esc(r.text || '(nincs szöveg)')}</pre>`;
    },
  });

  // ---------------- Bekarikázott szöveg ----------------
  KC.card('kor', {
    title: 'Bekarikázott szöveg', idle: 'karikázd körbe ujjal a szöveget',
    what: 'Karikázd körbe a szöveget a képen (ujjal, mint a „Circle to Search”): a karika dobozát olvassa ki (OCR), és csak a karikán belüli szavakat adja vissza. Kimerevített képen a legkényelmesebb (❚❚).',
    ui(ctl) { ctl.append(btn('Másolás', () => this.txt && KC.copy(this.txt))); },
    pointer(type, u, v) {
      if (type === 'down') { this.path = [[u, v]]; this.words = null; }
      else if (type === 'move' && this.path) this.path.push([u, v]);
      else if (type === 'up' && this.path) {
        const p = this.path; this.lasso = p; this.path = null;
        if (p.length < 6) return;
        const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
        const rect = [Math.max(0, Math.min(...xs)), Math.max(0, Math.min(...ys)), Math.min(1, Math.max(...xs)), Math.min(1, Math.max(...ys))];
        busyOcr(this, async () => {
          const r = await KC.readRegion(rect, { psm: 6 });
          const inside = (w) => { const cx = (w.uv[0] + w.uv[2]) / 2, cy = (w.uv[1] + w.uv[3]) / 2; let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { if ((p[i][1] > cy) !== (p[j][1] > cy) && cx < (p[j][0] - p[i][0]) * (cy - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; } return c; };
          this.words = r.words.filter((w) => w.text.trim() && inside(w));
          this.txt = this.words.map((w) => w.text).join(' ');
          this.out.innerHTML = `<p class="big">${esc(this.txt || '—')}</p><p class="dim">${this.words.length} szó a karikán belül · ${r.ms} ms</p>`;
        })();
      }
    },
    draw(g, ctx) { const p = this.path || this.lasso; if (p && p.length > 1) KC.polyUV(g, ctx, p, '#d6c28f', !this.path); drawWords(g, ctx, this.words); },
    stop() { this.path = this.lasso = this.words = null; },
  });

  // ---------------- Mérőóra állása ----------------
  const digits = (t) => (t.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').match(/\d[\d.,\s]*\d|\d/g) || []).map((s) => s.replace(/\s/g, '')).sort((a, b) => b.length - a.length)[0] || '';
  KC.card('mero', {
    title: 'Mérőóra állása kerettel', idle: 'a számlálót a keretbe, aztán Leolvasás',
    what: 'A számláló a keretbe (húzással áthelyezhető): csak számjegyeket olvas (OCR, számjegy-szűrővel; sötét kijelzőnél megfordítja a képet). A ◉ az állást a fotóval együtt menti; alul az eddigi leolvasások.',
    ui(ctl) {
      this.rect = [0.18, 0.42, 0.82, 0.58];
      ctl.append(btn('Leolvasás', busyOcr(this, () => this.read()), 'btn sm'));
      this.hist = h('div'); this.out.after(this.hist); this.list();
    },
    pointer(type, u, v) { KC.rectPointer(this)(type, u, v); if (type === 'up' && !this.rect) this.rect = [0.18, 0.42, 0.82, 0.58]; },
    draw(g, ctx) { KC.drawRect(this, g, ctx); },
    async read() {
      const r = await KC.readRegion(this.rect, { psm: 7, chars: '0123456789.,' });
      this.val = digits(r.text);
      this.out.innerHTML = `<p class="big">${esc(this.val || '—')}</p><p class="dim">nyers: ${esc(r.text)} · ${r.ms} ms${r.inverted ? ' · sötét kijelző' : ''}</p>`;
      return this.val;
    },
    async shoot() {
      if (!this.val) await busyOcr(this, () => this.read())();
      await KC.snap({ meter: this.val || '', purpose: 'Mérőhely', cap: 'mérő ' + (this.val || '?') });
      KC.toast('Mentve', 'állás: ' + (this.val || '?'), true); this.val = ''; this.list();
    },
    async list() {
      const ph = (await KC.photos((p) => p.meter != null)).reverse().slice(0, 10);
      this.hist.innerHTML = ph.map((p) => `<div class="srow"><img alt="" src="${p.thumb}"><span>${esc(p.meter || '?')}<small>${esc(KC.fmtT(p.t))}</small></span><b></b></div>`).join('');
    },
  });

  // ---------------- Műszer kijelzője a mérési naplóba ----------------
  const MEAS = [['zs', 'Hurokimpedancia Zs', 'Ω'], ['iso', 'Szigetelési ellenállás', 'MΩ'], ['rcdt', 'RCD kioldási idő', 'ms'], ['rcdi', 'RCD kioldóáram', 'mA'], ['u', 'Feszültség', 'V'], ['pe', 'Védővezető folytonosság', 'Ω']];
  KC.card('muszer', {
    title: 'Műszer kijelzője a mérési naplóba', idle: 'a kijelzőt a keretbe, válassz mérést',
    what: 'A szerelőműszer (Zs, szigetelés, RCD idő / áram, feszültség) kijelzőjét olvassa: a számot a választott méréshez, mértékegységgel, idővel a mérési naplóba teszi (a fotó is megmarad). A szám kézzel javítható. A napló CSV-ben kiadható.',
    ui(ctl) {
      this.rect = [0.18, 0.40, 0.82, 0.60]; this.kind = 'zs';
      const s = h('select', {}, MEAS.map(([v, l, u]) => `<option value="${v}">${l} (${u})</option>`).join('')); s.onchange = () => { this.kind = s.value; };
      this.val = h('input', { type: 'text', placeholder: 'érték', inputMode: 'decimal' }); this.val.style.width = '110px';
      this.place = h('input', { type: 'text', placeholder: 'hely (pl. konyha 2. aljzat)' });
      ctl.append(s, btn('Leolvasás', busyOcr(this, () => this.read()), 'btn sm'), this.val, this.place, btn('Naplóba', () => this.add(), 'btn sm'), btn('CSV', () => this.csv()));
      this.log = h('div'); this.out.after(this.log); this.list();
    },
    pointer(type, u, v) { KC.rectPointer(this)(type, u, v); if (type === 'up' && !this.rect) this.rect = [0.18, 0.40, 0.82, 0.60]; },
    draw(g, ctx) { KC.drawRect(this, g, ctx); },
    async read() {
      const r = await KC.readRegion(this.rect, { psm: 7, chars: '0123456789.,' });
      const v = digits(r.text).replace(',', '.');
      this.val.value = v ? String(Number(v)) : '';
      this.out.innerHTML = `<p class="big">${esc(this.val.value || '—')} ${esc(MEAS.find((m) => m[0] === this.kind)[2])}</p><p class="dim">nyers: ${esc(r.text)} · ${r.ms} ms</p>`;
    },
    async add() {
      const m = MEAS.find((x) => x[0] === this.kind), v = parseFloat(String(this.val.value).replace(',', '.'));
      if (!isFinite(v)) { KC.toast('Nincs érték'); return; }
      let photo = null; if (KC.cam.stream) photo = (await KC.snap({ purpose: 'Mérés', cap: `${m[1]} ${v} ${m[2]}` })).id;
      await KC.db.put('items', { id: 'meres-' + KC.uid(), kind: 'meres', type: m[0], name: m[1], value: v, unit: m[2], place: this.place.value.trim(), t: Date.now(), photo });
      KC.toast('Naplóban', `${m[1]}: ${v} ${m[2]}`, true); this.list();
    },
    async rows() { return (await KC.db.all('items')).filter((x) => x.kind === 'meres').sort((a, b) => a.t - b.t); },
    async list() { const r = await this.rows(); this.log.innerHTML = r.length ? `<table class="nat"><tr><th>idő</th><th>mérés</th><th>érték</th><th>hely</th></tr>${r.slice(-12).reverse().map((x) => `<tr><td>${esc(KC.fmtT(x.t).slice(12))}</td><td>${esc(x.name)}</td><td>${esc(x.value)} ${esc(x.unit)}</td><td>${esc(x.place)}</td></tr>`).join('')}</table>` : ''; },
    async csv() { const r = await this.rows(); KC.download('meresi-naplo.csv', '\ufeffidő;mérés;érték;egység;hely\n' + r.map((x) => [KC.fmtT(x.t), x.name, String(x.value).replace('.', ','), x.unit, x.place].join(';')).join('\n'), 'text/csv'); },
  });

  // ---------------- Saját QR címke → adatlap ----------------
  const ASSET = 'VRG:ESZKOZ:';
  KC.qr = () => import('../js/qr.js');
  KC.card('cimke', {
    title: 'Saját QR címke elosztóra, eszközre', idle: 'olvass be egy VRG címkét',
    what: 'QR címkét készít egy elosztóhoz vagy eszközhöz (név, hely), nyomtatható lapon. A címke beolvasásakor (a kamera fut) az eszköz adatlapja nyílik: adatai, a hozzá készült fotók, és egy gomb, amivel új fotót teszel hozzá. Minden a telefonon marad.',
    ui(ctl) {
      this.name = h('input', { type: 'text', placeholder: 'név (pl. Főelosztó)' }); this.place = h('input', { type: 'text', placeholder: 'hely (pl. pince)' });
      ctl.append(this.name, this.place, btn('Címke készítése', () => this.make(), 'btn sm'), btn('Címkék nyomtatása', () => this.print()));
      this.sheet = h('div'); this.listEl = h('div'); this.out.after(this.sheet, this.listEl); this.list();
    },
    async make() {
      const id = KC.uid().slice(-6).toUpperCase(), rec = { id: 'asset-' + id, kind: 'asset', code: id, name: this.name.value.trim() || 'Eszköz ' + id, place: this.place.value.trim(), t: Date.now() };
      await KC.db.put('items', rec); await this.list(); return rec;
    },
    async assets() { return (await KC.db.all('items')).filter((x) => x.kind === 'asset').sort((a, b) => b.t - a.t); },
    async svg(a) { const q = await KC.qr(); return q.qrSvg(ASSET + a.code, { ecc: 'M', border: 2 }); },
    async list() {
      const all = await this.assets(), parts = [];
      for (const a of all.slice(0, 8)) parts.push(`<div class="srow" data-code="${esc(a.code)}"><i style="background:#fff;padding:2px">${await this.svg(a)}</i><span>${esc(a.name)}<small>${esc(a.code)}${a.place ? ' · ' + esc(a.place) : ''}</small></span><b>›</b></div>`);
      this.listEl.innerHTML = parts.join('');
      this.listEl.querySelectorAll('.srow').forEach((el) => el.addEventListener('click', () => this.onCode(ASSET + el.dataset.code)));
    },
    async print() {
      const all = await this.assets(), cells = [];
      for (const a of all) cells.push(`<div>${await this.svg(a)}<p><b>${esc(a.name)}</b><br>${esc(a.code)}${a.place ? ' · ' + esc(a.place) : ''}</p></div>`);
      const html = `<!DOCTYPE html><meta charset="utf-8"><title>VRG címkék</title><style>body{font:12px system-ui;margin:10mm}div{display:inline-block;width:42mm;margin:3mm;text-align:center;vertical-align:top}svg{width:34mm;height:34mm}</style>${cells.join('')}`;
      const w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); } else KC.download('vrg-cimkek.html', html, 'text/html');
    },
    start() { this.cur = null; },
    frame(ctx) { if (!this.busy && ctx.t - (this.at || 0) > 350) { this.at = ctx.t; this.busy = true; KC.codes.detect(KC.grab(960)).then((r) => { const c = r.find((x) => x.text.startsWith(ASSET)); if (c) this.onCode(c.text); }).catch(() => {}).finally(() => { this.busy = false; }); } },
    async onCode(text) {
      const code = text.slice(ASSET.length), a = (await this.assets()).find((x) => x.code === code);
      if (this.cur && this.cur.code === code) return;
      this.cur = a || { code, name: '(nem ezen a telefonon készült)', place: '' };
      if (navigator.vibrate) navigator.vibrate(30);
      const ph = await KC.photos((p) => p.asset === code);
      this.sheet.innerHTML = `<h3 class="sec">Adatlap · ${esc(code)}</h3>` + kv([['név', this.cur.name], ['hely', this.cur.place], ['készült', a ? KC.fmtT(a.t) : ''], ['fotók', ph.length]]);
      const t = h('div'); this.sheet.appendChild(t); KC.thumbs(t, ph.slice(-8));
      this.sheet.appendChild(btn('Fotó ehhez az eszközhöz', async () => { if (!KC.cam.stream) { KC.toast('Előbb indítsd a kamerát'); return; } await KC.snap({ asset: code, purpose: 'Szerelvény', cap: this.cur.name }); this.cur = null; this.onCode(text); }, 'btn sm'));
    },
  });

  // ---------------- Alkatrész a feliratából ----------------
  /** Parts named on a label: miniature breakers, RCDs, fuses (what the codes say; the catalogue is the app's). */
  KC.parts = (text) => {
    const t = text.replace(/[Oo](?=\d)/g, '0'), out = [];
    for (const m of t.matchAll(/\b([BCDK])\s?(\d{1,3})\b/g)) if (+m[2] >= 1 && +m[2] <= 125) out.push({ kind: 'Kismegszakító', code: m[1] + m[2], note: `${m[1]} karakterisztika, ${m[2]} A` });
    for (const m of t.matchAll(/\b(10|30|100|300|500)\s?mA\b/g)) out.push({ kind: 'Áram-védőkapcsoló (FI)', code: m[1] + ' mA', note: `IΔn = ${m[1]} mA` });
    for (const m of t.matchAll(/\b(\d{1,2})\s?kA\b|\b(4500|6000|10000)\b/g)) out.push({ kind: 'Zárlati képesség', code: m[1] ? m[1] + ' kA' : m[2], note: 'megszakítóképesség' });
    for (const m of t.matchAll(/\b([1-4])\s?P(\+N)?\b/g)) out.push({ kind: 'Pólusszám', code: m[0].replace(/\s/g, ''), note: '' });
    for (const m of t.matchAll(/\b(gG|gL|aM)\b|\bNH\s?(00|0|1|2|3)\b|\bD0?(1|2|3)\b/g)) out.push({ kind: 'Olvadóbiztosító', code: m[0], note: '' });
    return out;
  };
  KC.card('alkatresz', {
    title: 'Alkatrész a feliratából', idle: 'húzz keretet a feliratra',
    what: 'Kismegszakító, FI-relé, biztosító felirata (OCR): a kódokból (C16, B10, 30 mA, 6 kA, 2P, gG) az alkatrész jellege és adatai. A katalógusban keresés és az elosztó teljes listája natív app + saját modell feladata.',
    ui(ctl) { ctl.append(btn('Olvasás', busyOcr(this, () => this.read()), 'btn sm')); },
    pointer(type, u, v) { KC.rectPointer(this)(type, u, v); },
    draw(g, ctx) { KC.drawRect(this, g, ctx); drawWords(g, ctx, this.words); },
    async read() {
      const r = await KC.readRegion(this.rect, { psm: 6 });
      this.words = r.words; const p = KC.parts(r.text);
      this.found = p;
      this.out.innerHTML = (p.length ? p.map((x) => `<div class="srow"><i>⚡</i><span>${esc(x.kind)} <b>${esc(x.code)}</b><small>${esc(x.note)}</small></span><b></b></div>`).join('') : '<p class="dim">Nincs felismert alkatrész-kód.</p>') + `<pre>${esc(r.text)}</pre>`;
    },
  });

  // ---------------- Talált szöveg elmosása ----------------
  KC.card('szovegmos', {
    title: 'Talált szöveg elmosása', idle: '◉ fotó, a szöveg elmosva',
    what: 'A ◉ fotót vesz, megkeresi rajta a szöveget (OCR), és a kiválasztott fajtát elmossa egy másolaton: számok (telefonszám, gyári szám, cím házszáma), nevek (nagybetűs szavak), vagy minden szó. Az eredeti a telefonon marad.',
    ui(ctl) { this.which = h('select', {}, '<option value="num">számok (3+ jegy)</option><option value="name">nevek (nagybetűs szavak)</option><option value="all">minden szó</option>'); ctl.append(this.which); },
    async shoot() {
      const rec = await KC.snap({ cap: 'szöveg (eredeti)' });
      await busyOcr(this, async () => {
        const r = await KC.readRegion([0, 0, 1, 1], { psm: 11, min: 1600 });
        const want = { num: (w) => /\d{3,}|\d[\d\-/ ]{4,}\d/.test(w.text), name: (w) => /^[A-ZÁÉÍÓÖŐÚÜŰ][a-záéíóöőúüű]{2,}/.test(w.text), all: (w) => w.text.trim().length > 1 }[this.which.value];
        const hit = r.words.filter((w) => w.conf > 30 && want(w));
        const marks = hit.map((w) => ({ tool: 'blur', a: [w.uv[0] - 0.004, w.uv[1] - 0.004], b: [w.uv[2] + 0.004, w.uv[3] + 0.004] }));
        const out = await KC.burnCopy(rec, marks, { cap: 'szöveg elmosva' });
        this.out.innerHTML = `<p class="ok">${hit.length} szó elmosva (${esc(hit.map((w) => w.text).join(', ').slice(0, 120))})</p><div class="thumbs"><figure><img alt="" src="${rec.thumb}"><figcaption>eredeti</figcaption></figure><figure><img alt="" src="${out.thumb}"><figcaption>elmosott másolat</figcaption></figure></div>`;
        this.lastN = hit.length;
      })();
    },
  });

  // ---------------- Kép átadása QR-sorozattal ----------------
  const QPFX = 'VRGQ1';
  KC.card('qrkuld', {
    title: 'Kép átadása QR-sorozattal (hálózat nélkül)', idle: 'a másik telefon QR-sorozatát nézd',
    what: 'Egy fotó kis méretben (kb. 20 kB), QR-kódok sorozatán: az egyik telefon vetíti (Küldés), a másik kamerával olvassa (Indítás = fogadás). Nincs hálózat, nincs felhő. A fogadó a hiányzó darabokat is mutatja; kész kép a fotók közé kerül.',
    ui(ctl) {
      ctl.append(btn('Küldés: a legutóbbi fotó', () => this.send(), 'btn sm'), btn('Küldés leállítása', () => this.halt()));
      this.view = h('div', { className: 'view' }); this.view.style.maxWidth = '320px'; this.out.after(this.view);
      this.got = new Map();
    },
    async frames(rec) {
      const img = await KC.imgOf(rec), c = KC.grab(360, img), blob = await KC.toBlob(c, 'image/jpeg', 0.5);
      const b = new Uint8Array(await blob.arrayBuffer());
      let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      const b64 = btoa(s), size = 500, n = Math.ceil(b64.length / size), sid = KC.uid().slice(-5);
      return Array.from({ length: n }, (_, i) => `${QPFX}|${sid}|${i}|${n}|${b64.slice(i * size, (i + 1) * size)}`);
    },
    async send() {
      const ph = await KC.photos((p) => !p.of); const rec = ph[ph.length - 1];
      if (!rec) { KC.toast('Nincs fotó'); return; }
      const q = await KC.qr(), fr = this.sending = await this.frames(rec);
      let i = 0; this.halt(true);
      const show = () => { const r = q.qrEncode(fr[i % fr.length], { ecc: 'L', border: 3 }); this.view.innerHTML = r.svg + `<p class="dim" style="text-align:center">${i % fr.length + 1} / ${fr.length}</p>`; i++; };
      show(); this.timer = setInterval(show, 330);
      this.out.innerHTML = kv([['darabok', fr.length], ['kép', `${rec.w}×${rec.h} → 360 px`]]);
    },
    halt(keep) { clearInterval(this.timer); this.timer = 0; if (!keep) this.view.innerHTML = ''; },
    start() { this.got = new Map(); },
    stop() { this.halt(); },
    frame(ctx) { if (!this.busy && ctx.t - (this.at || 0) > 120) { this.at = ctx.t; this.busy = true; KC.codes.detect(KC.grab(720)).then((r) => r.forEach((x) => this.feed(x.text))).catch(() => {}).finally(() => { this.busy = false; }); } },
    /** One received QR text; returns the photo record once the picture is whole. */
    async feed(text) {
      const m = /^VRGQ1\|(\w+)\|(\d+)\|(\d+)\|(.*)$/s.exec(text); if (!m) return null;
      const [, sid, i, n] = m;
      let s = this.got.get(sid); if (!s) { s = { n: +n, parts: new Map() }; this.got.set(sid, s); }
      if (s.done) return null;
      s.parts.set(+i, m[4]);
      const miss = []; for (let k = 0; k < s.n; k++) if (!s.parts.has(k)) miss.push(k + 1);
      this.out.innerHTML = kv([['megvan', `${s.parts.size} / ${s.n}`], ['hiányzik', miss.slice(0, 12).join(', ') + (miss.length > 12 ? '…' : '')]]);
      if (miss.length) return null;
      s.done = true;
      const bin = atob([...Array(s.n).keys()].map((k) => s.parts.get(k)).join('')), a = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
      const blob = new Blob([a], { type: 'image/jpeg' }), img = await KC.imgOf({ blob }), c = KC.grab(0, img);
      const rec = { id: KC.uid(), t: Date.now(), w: c.width, h: c.height, blob, thumb: KC.thumb(c, 240), card: 'qrkuld', cap: 'QR-ral kapott', received: true, bytes: a.length };
      await KC.db.put('photos', rec);
      KC.toast('Kép megérkezett', `${s.n} QR · ${(a.length / 1024).toFixed(1)} kB`, true);
      this.out.innerHTML += `<div class="thumbs"><figure><img alt="" src="${rec.thumb}"><figcaption>megérkezett</figcaption></figure></div>`;
      return rec;
    },
  });

  // ---------------- Tárgyfelismerés és darabszám ----------------
  KC.card('targy', {
    title: 'Tárgyfelismerés és darabszám', idle: 'tárgyfelismerő tölt…',
    what: 'Általános tárgyfelismerő (EfficientDet-Lite0, COCO: 80 hétköznapi osztály) élőben, dobozokkal és osztályonkénti darabszámmal; kimerevítve (❚❚) a darabszám megáll. Villanyszerelési eszközt (doboz, aljzat, kismegszakító) nem ismer: ahhoz saját modell kell.',
    ui(ctl) { const s = h('label', {}, 'küszöb <input type="range" min="0.2" max="0.8" step="0.05" value="0.4">'); this.th = s.querySelector('input'); ctl.append(s); },
    async start() { this.det = await KC.mp.task('ObjectDetector', 'od', { runningMode: 'VIDEO', scoreThreshold: 0.2, maxResults: 25 }); this.dets = []; this.ts = 0; },
    frame(ctx) {
      if (!this.det || ctx.t - (this.at || 0) < 120) return; this.at = ctx.t;
      const src = ctx.frozen ? KC.$('frz') : KC.$('vid'); if (!ctx.frozen && src.readyState < 2) return;
      if (ctx.frozen && this.frozenDone) return;
      this.ts = Math.max(this.ts + 1, Math.round(ctx.t));
      const r = this.det.detectForVideo(src, this.ts), th = +this.th.value;
      this.dets = (r.detections || []).filter((d) => d.categories[0].score >= th).map((d) => { const b = d.boundingBox; return { l: d.categories[0].categoryName, s: d.categories[0].score, b: [b.originX / ctx.vw, b.originY / ctx.vh, (b.originX + b.width) / ctx.vw, (b.originY + b.height) / ctx.vh] }; });
      this.frozenDone = ctx.frozen;
      const cnt = {}; for (const d of this.dets) cnt[d.l] = (cnt[d.l] || 0) + 1;
      if (ctx.t - (this.uiAt || 0) > 500) { this.uiAt = ctx.t; KC.status(`${this.dets.length} tárgy`); this.out.innerHTML = Object.keys(cnt).length ? `<div class="chips">${Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span>${esc(k)} × ${v}</span>`).join('')}</div>` : '<p class="dim">Nincs felismert tárgy a képen.</p>'; }
    },
    draw(g, ctx) { for (const d of this.dets || []) KC.boxUV(g, ctx, d.b[0], d.b[1], d.b[2], d.b[3], '#a9bad3', `${d.l} ${Math.round(d.s * 100)}%`); },
    stop() { this.dets = []; this.frozenDone = false; },
  });

  // ---------------- Címkejavaslat képosztályozással ----------------
  KC.card('osztaly', {
    title: 'Címkejavaslat képosztályozással', idle: '◉ osztályoz és címkét javasol',
    what: 'Képosztályozó (EfficientNet-Lite0, ImageNet 1000 osztály) javasol címkét a képhez: csak javaslat, a legutóbbi fotóhoz koppintással adható. A villanyszerelési tárgyakat általános néven ismeri (pl. „switch”, „power drill”).',
    async start() { this.ic = await KC.mp.task('ImageClassifier', 'ic', { runningMode: 'IMAGE', maxResults: 5 }); },
    frame(ctx) { if (this.ic && ctx.t - (this.at || 0) > 1200) { this.at = ctx.t; this.run(); } },
    run() {
      const r = this.ic.classify(KC.grab(480)), cats = (r.classifications[0] || {}).categories || [];
      this.cats = cats;
      this.out.innerHTML = '<div class="bars">' + cats.map((c) => `<span>${esc(c.categoryName)}</span><i style="width:${Math.round(c.score * 100)}%"></i><span>${Math.round(c.score * 100)}%</span>`).join('') + '</div>' +
        '<div class="chips">' + cats.slice(0, 3).map((c) => `<button data-v="${esc(c.categoryName)}">+ ${esc(c.categoryName)}</button>`).join('') + '</div>';
      this.out.querySelectorAll('.chips button').forEach((b) => b.addEventListener('click', async () => {
        const ph = await KC.photos(); const rec = ph[ph.length - 1]; if (!rec) return;
        rec.tags = [...new Set((rec.tags || []).concat(b.dataset.v))]; await KC.db.put('photos', rec); KC.toast('Címke a fotón', b.dataset.v, true);
      }));
      return cats;
    },
    async shoot() { const cats = this.run(); await KC.snap({ tags: cats.slice(0, 1).map((c) => c.categoryName), cap: cats[0] ? cats[0].categoryName : 'osztályozott' }); },
  });

  // ---------------- Dokumentum szkenner ----------------
  /** The paper in a picture: the bright region under p (or the largest), its four corners (u, v). */
  KC.findPaper = (c, p) => {
    const W = c.width, H = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, L = new Uint8Array(W * H), hist = new Uint32Array(256);
    for (let i = 0, j = 0; j < L.length; i += 4, j++) { L[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; hist[L[j]]++; }
    // Otsu
    let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sB = 0, wB = 0, best = 0, th = 128;
    for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = L.length - wB; if (!wF) break; sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; th = i; } }
    const lab = new Int32Array(W * H).fill(-1), comps = [];
    for (let s = 0; s < L.length; s++) {
      if (lab[s] >= 0 || L[s] <= th) continue;
      const id = comps.length, st = [s], c0 = { id, n: 0, pts: [] }; lab[s] = id;
      while (st.length) {
        const i = st.pop(), x = i % W, y = (i / W) | 0; c0.n++;
        let edge = false;
        for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < W - 1], [i - W, y > 0], [i + W, y < H - 1]]) {
          if (!ok) { edge = true; continue; }
          if (L[j] > th) { if (lab[j] < 0) { lab[j] = id; st.push(j); } } else edge = true;
        }
        if (edge) c0.pts.push([x, y]);
      }
      comps.push(c0);
    }
    let pick = null;
    if (p) { const i = Math.round(p[1] * (H - 1)) * W + Math.round(p[0] * (W - 1)); if (lab[i] >= 0) pick = comps[lab[i]]; }
    if (!pick) pick = comps.filter((x) => x.n < 0.9 * W * H).sort((a, b) => b.n - a.n)[0];
    if (!pick || pick.n < 0.02 * W * H) return null;
    const P = pick.pts, ext = (f) => P.reduce((m, q) => (f(q) > f(m) ? q : m), P[0]);
    const tl = ext((q) => -(q[0] + q[1])), br = ext((q) => q[0] + q[1]), tr = ext((q) => q[0] - q[1]), bl = ext((q) => q[1] - q[0]);
    return { quad: [tl, tr, br, bl].map(([x, y]) => [(x + 0.5) / W, (y + 0.5) / H]), frac: pick.n / (W * H) };
  };
  /** Straighten the quad (u, v) of src into a w × h canvas, shadows lifted. */
  KC.warpPaper = (src, quad, flat) => {
    const sw = src.width, sh = src.height, Q = quad.map(([u, v]) => [u * sw, v * sh]);
    const top = Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]), bot = Math.hypot(Q[2][0] - Q[3][0], Q[2][1] - Q[3][1]);
    const lef = Math.hypot(Q[3][0] - Q[0][0], Q[3][1] - Q[0][1]), rig = Math.hypot(Q[2][0] - Q[1][0], Q[2][1] - Q[1][1]);
    let w = (top + bot) / 2, hh = (lef + rig) / 2; const k = Math.min(1, 1400 / Math.max(w, hh)); w = Math.round(w * k); hh = Math.round(hh * k);
    const Hm = window.VRGPlane.homography([[0, 0], [w, 0], [w, hh], [0, hh]], Q);
    if (!Hm || w < 8 || hh < 8) return null;
    const sd = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, sw, sh).data;
    const out = document.createElement('canvas'); out.width = w; out.height = hh;
    const og = out.getContext('2d'), im = og.createImageData(w, hh), od = im.data;
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
      const z = Hm[6] * x + Hm[7] * y + Hm[8], X = Math.round((Hm[0] * x + Hm[1] * y + Hm[2]) / z), Y = Math.round((Hm[3] * x + Hm[4] * y + Hm[5]) / z);
      const o = (y * w + x) * 4; if (X < 0 || Y < 0 || X >= sw || Y >= sh) { od[o + 3] = 255; continue; }
      const s = (Y * sw + X) * 4; od[o] = sd[s]; od[o + 1] = sd[s + 1]; od[o + 2] = sd[s + 2]; od[o + 3] = 255;
    }
    og.putImageData(im, 0, 0);
    if (flat) {   // shadows: divide by a blurred copy (the paper's own light)
      const b = document.createElement('canvas'); b.width = Math.max(1, w >> 4); b.height = Math.max(1, hh >> 4);
      const bg = b.getContext('2d'); bg.imageSmoothingQuality = 'high'; bg.drawImage(out, 0, 0, b.width, b.height);
      const big = document.createElement('canvas'); big.width = w; big.height = hh; const gg = big.getContext('2d'); gg.imageSmoothingQuality = 'high'; gg.filter = 'blur(6px)'; gg.drawImage(b, 0, 0, w, hh);
      const bd = gg.getImageData(0, 0, w, hh).data, d2 = og.getImageData(0, 0, w, hh);
      for (let i = 0; i < bd.length; i += 4) for (let c = 0; c < 3; c++) d2.data[i + c] = Math.min(255, d2.data[i + c] / Math.max(30, bd[i + c]) * 240);
      og.putImageData(d2, 0, 0);
    }
    return out;
  };
  KC.card('dok', {
    title: 'Dokumentum szkenner', idle: 'a papír legyen a képen · koppints rá · ◉',
    what: 'A papírlapot megkeresi (a legnagyobb világos folt, vagy amire koppintasz), a négy sarkát kijelöli, a ◉ kiegyenesíti (homográfia), és az árnyékot kisimítja. Az eredmény fotóként a telefonon marad.',
    ui(ctl) { const f = h('label', {}, '<input type="checkbox" checked> árnyék kisimítása'); this.flat = f.querySelector('input'); ctl.append(f); this.view = h('div', { className: 'view' }); this.out.after(this.view); },
    pointer(type, u, v) { if (type === 'down') this.tap = [u, v]; },
    frame(ctx) { if (ctx.t - (this.at || 0) > 400) { this.at = ctx.t; this.found = KC.findPaper(KC.grab(320), this.tap); } },
    draw(g, ctx) { if (this.found) KC.polyUV(g, ctx, this.found.quad, '#9fc8a6', true); },
    stop() { this.found = null; this.tap = null; },
    async shoot() {
      const full = KC.grab(1600), f = KC.findPaper(KC.grab(320), this.tap);
      if (!f) { KC.toast('Nem találok papírt'); return; }
      const out = KC.warpPaper(full, f.quad, this.flat.checked);
      if (!out) { KC.toast('A sarkok nem adnak lapot'); return; }
      const blob = await KC.toBlob(out, 'image/jpeg', 0.9);
      const rec = { id: KC.uid(), t: Date.now(), w: out.width, h: out.height, blob, thumb: KC.thumb(out, 240), card: 'dok', purpose: 'Dokumentum', cap: 'dokumentum', doc: true, quad: f.quad };
      await KC.db.put('photos', rec); KC.flash();
      this.view.innerHTML = ''; const im = new Image(); im.src = URL.createObjectURL(blob); this.view.appendChild(im);
      this.out.innerHTML = kv([['méret', `${out.width}×${out.height}`], ['a kép hányada', Math.round(f.frac * 100) + '%']]);
      this.last = rec;
      return rec;
    },
  });
})();
