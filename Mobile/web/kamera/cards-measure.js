// VRG Kamera teszter · cards that measure: the level, the VRG card, measuring on a plane, height by the camera-height
// method, direction for every photo, straightening, the panorama guide, the sun's path, the overlap guide, photos on a
// plan, colour samples, the histogram and sharpness.
(function () {
  'use strict';
  const { esc, h, btn, kv } = KC;
  const R = Math.PI / 180;
  const f1 = (x) => (x == null || !isFinite(x) ? '—' : (Math.round(x * 10) / 10).toFixed(1).replace('.', ','));
  const needOrient = async (card) => { try { await KC.orient.start(); } catch (e) { card.out.innerHTML = `<p class="warn">${esc(e.message)}</p>`; } };
  const noSensor = '<p class="warn">Nincs adat a mozgásérzékelőtől (asztali gépen nincs; telefonon: engedély / https).</p>';

  // ---------------- Vízszintező és dőlésmérő ----------------
  KC.card('vizszint', {
    orient: true, title: 'Vízszintező és dőlésmérő', cam: 'environment', idle: 'tartsd a telefont, nézd a vonalat',
    what: 'A mozgásérzékelőből: a horizont dőlése a képen (vízszintező, a vonal zöld, ha 0,5°-on belül vízszintes) és a hátsó kamera dőlésszöge (dőlésmérő). Asztalra fektetve buborék. A „Nullázás” egy biztosan vízszintes felületen kalibrál.',
    ui(ctl) {
      this.off = KC.pref.levelOff || { roll: 0, pitch: 0 };
      ctl.append(btn('Nullázás', () => { const o = KC.orient.angles(); if (o) { this.off = { roll: o.roll, pitch: o.pitch }; KC.pref.levelOff = this.off; KC.savePref(); KC.toast('Nullázva'); } }), btn('Nullázás törlése', () => { this.off = { roll: 0, pitch: 0 }; KC.pref.levelOff = this.off; KC.savePref(); }));
    },
    start() { return needOrient(this); },
    frame(ctx) {
      const o = KC.orient.angles();
      this.o = o && { roll: o.roll - this.off.roll, pitch: o.pitch - this.off.pitch, flat: Math.abs(o.raw.beta) < 30 && Math.abs(o.raw.gamma) < 30, beta: o.raw.beta, gamma: o.raw.gamma };
      if (ctx.t - (this.uiAt || 0) < 200) return; this.uiAt = ctx.t;
      if (!o) { this.out.innerHTML = noSensor; return; }
      const lv = Math.abs(this.o.roll) < 0.5;
      this.out.innerHTML = kv([['dőlés (vízszintező)', f1(this.o.roll) + '°'], ['kamera dőlése', f1(this.o.pitch) + '°'], ['β / γ', `${f1(o.raw.beta)}° / ${f1(o.raw.gamma)}°`]]) + `<p class="${lv ? 'ok' : 'dim'}">${lv ? '✓ vízszintes' : 'nem vízszintes'}</p>`;
      KC.status(`${f1(this.o.roll)}° · ${lv ? 'vízszintes' : ''}`);
    },
    draw(g, ctx) {
      const o = this.o; if (!o) return;
      const cx = ctx.W / 2, cy = ctx.H / 2, L = Math.hypot(ctx.W, ctx.H), lv = Math.abs(o.roll) < 0.5;
      if (o.flat) {   // a bubble: the phone lies on its back
        const r = Math.min(ctx.W, ctx.H) * 0.3, bx = cx + KC.clamp(o.gamma / 20, -1, 1) * r, by = cy + KC.clamp(o.beta / 20, -1, 1) * r;
        g.strokeStyle = 'rgba(242,242,239,.6)'; g.lineWidth = 2 * ctx.d; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, 14 * ctx.d, 0, 7); g.stroke();
        g.fillStyle = Math.hypot(o.beta, o.gamma) < 0.7 ? '#9fc8a6' : '#d6c28f'; g.beginPath(); g.arc(bx, by, 12 * ctx.d, 0, 7); g.fill();
        return;
      }
      g.save(); g.translate(cx, cy); g.rotate(o.roll * R);
      g.strokeStyle = lv ? '#9fc8a6' : '#d6c28f'; g.lineWidth = 3 * ctx.d; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke();
      g.restore();
      g.strokeStyle = 'rgba(242,242,239,.35)'; g.lineWidth = ctx.d; g.beginPath(); g.moveTo(cx - 60 * ctx.d, cy); g.lineTo(cx + 60 * ctx.d, cy); g.stroke();
      KC.label(g, cx + 8 * ctx.d, cy - 10 * ctx.d, `${f1(o.roll)}°`, lv ? '#9fc8a6' : '#d6c28f', ctx.d);
    },
  });

  // ---------------- Irány és dőlés minden fotóhoz ----------------
  KC.card('irany', {
    orient: true, title: 'Irány és dőlés minden fotóhoz (iránytű)', idle: 'iránytű…',
    what: 'Iránytű-szalag a kép tetején és a kamera dőlése; a ◉ fotó adataiba az irány (északtól, fokban), a dőlés és az elfordulás kerül. Abszolút irányt csak iránytűs telefon ad (Android Chrome: deviceorientationabsolute, iPhone: webkitCompassHeading); a mágneses zavar (vas, kábel) torzít.',
    start() { return needOrient(this); },
    frame(ctx) {
      this.o = KC.orient.angles();
      if (ctx.t - (this.uiAt || 0) < 250) return; this.uiAt = ctx.t;
      const o = this.o; if (!o) { this.out.innerHTML = noSensor; return; }
      this.out.innerHTML = kv([['irány', o.heading == null ? 'nincs iránytű' : Math.round(o.heading) + '°'], ['dőlés', f1(o.pitch) + '°'], ['elfordulás', f1(o.roll) + '°'], ['forrás', o.raw.compass != null ? 'iOS iránytű' : o.raw.absolute ? 'abszolút' : 'relatív']]);
      if (this.list) this.list();
    },
    draw(g, ctx) {
      const o = this.o; if (!o || o.heading == null) return;
      const w = ctx.W, y = 26 * ctx.d, pxDeg = w / 90;
      g.fillStyle = 'rgba(15,15,15,.6)'; g.fillRect(0, 0, w, 40 * ctx.d);
      g.strokeStyle = '#f2f2ef'; g.fillStyle = '#f2f2ef'; g.lineWidth = ctx.d; g.font = `600 ${11 * ctx.d}px monospace`; g.textAlign = 'center';
      for (let a = Math.floor(o.heading - 50); a <= o.heading + 50; a++) {
        if (a % 5) continue; const x = w / 2 + (a - o.heading) * pxDeg, n = ((a % 360) + 360) % 360;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + (n % 45 ? 5 : 10) * ctx.d); g.stroke();
        if (n % 45 === 0) g.fillText({ 0: 'É', 45: 'ÉK', 90: 'K', 135: 'DK', 180: 'D', 225: 'DNy', 270: 'Ny', 315: 'ÉNy' }[n], x, y - 6 * ctx.d);
      }
      g.textAlign = 'start'; g.fillStyle = '#d6c28f'; g.beginPath(); g.moveTo(w / 2, 40 * ctx.d); g.lineTo(w / 2 - 6 * ctx.d, 48 * ctx.d); g.lineTo(w / 2 + 6 * ctx.d, 48 * ctx.d); g.fill();
    },
    async shoot() {
      const r = await KC.snap({ cap: 'irány ' + (KC.pose().heading == null ? '?' : KC.pose().heading + '°') });
      KC.toast('Mentve', `irány ${r.heading == null ? 'nincs' : r.heading + '°'} · dőlés ${r.pitch == null ? '?' : r.pitch + '°'}`, true);
    },
  });

  // ---------------- VRG mérőkártya élőben ----------------
  KC.card('kartya', {
    title: 'VRG mérőkártya élőben', idle: 'tartsd a képbe a VRG kártyát',
    what: 'A Sketcher markerkeresője (lib/marker.js, ugyanaz a kód) élőben keresi a VRG mérőkártyát (150 / 100 / 60 mm): kijelöli a fekete négyzetét, kiírja az azonosítóját, a méretarányt (px / mm) és a ferdeséget. Nyomtatható kártya is van.',
    ui(ctl) { ctl.append(btn('Kártya nyomtatása (60 mm)', () => this.print(2)), btn('150 mm (A4)', () => this.print(0))); },
    print(id) { const html = window.VRGMarker.page(id), w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); } else KC.download('vrg-merokartya.html', html, 'text/html'); },
    frame(ctx) {
      if (this.busy || ctx.t - (this.at || 0) < 250) return; this.at = ctx.t; this.busy = true;
      try {
        const c = KC.grab(960), img = c.getContext('2d').getImageData(0, 0, c.width, c.height);
        this.found = window.VRGMarker.detect(img, { max: 960 });
        const m = this.found[0];
        if (m) {
          const P = m.pts.map(([u, v]) => [u * ctx.vw, v * ctx.vh]), s = [0, 1, 2, 3].map((i) => Math.hypot(P[(i + 1) % 4][0] - P[i][0], P[(i + 1) % 4][1] - P[i][1]));
          const side = s.reduce((a, b) => a + b, 0) / 4, skew = Math.min(s[0], s[2]) / Math.max(s[0], s[2]) * Math.min(s[1], s[3]) / Math.max(s[1], s[3]);
          this.out.innerHTML = kv([['kártya', `${m.mm} mm (#${m.id})`], ['méretarány', `${(side / m.mm).toFixed(2).replace('.', ',')} px/mm`], ['ferdeség', skew > 0.95 ? 'szemből' : `${Math.round((1 - skew) * 100)}% ferde`], ['kártyák', this.found.length]]);
          KC.status(`${m.mm} mm kártya`);
        } else if (ctx.t - (this.lostAt || 0) > 1500) { this.lostAt = ctx.t; KC.status('nincs kártya a képen'); }
      } finally { this.busy = false; }
    },
    draw(g, ctx) { for (const m of this.found || []) { KC.polyUV(g, ctx, m.pts, '#9fc8a6', true); const [x, y] = ctx.map(m.pts[0][0], m.pts[0][1]); KC.label(g, x, y, `VRG ${m.mm} mm`, '#9fc8a6', ctx.d); } },
    stop() { this.found = null; },
  });

  // ---------------- Mérés síkon ismert téglalapból ----------------
  KC.card('sik', {
    title: 'Mérés síkon ismert téglalapból', idle: 'koppints a 4 sarokra, vagy legyen a képen a VRG kártya',
    what: 'A Sketcher síkmérése (lib/plane.js): egy ismert méretű téglalap (VRG kártya: magától megtalálja; A4 lap, kapcsolókeret, ajtó: a négy sarkára koppintasz) a falon kijelöli a síkot, utána bármely két pont távolsága, több pont területe mm-ben. A jóság a referenciától mért távolság szerint.',
    ui(ctl) {
      const P = window.VRGPlane;
      this.refSel = h('select', {}, '<option value="auto">VRG kártya (magától)</option>' + P.REFS.filter((r) => r.id !== 'kartya' && r.id !== 'egyeni').map((r) => `<option value="${r.id}">${esc(r.label)} ${r.w}×${r.h}</option>`).join(''));
      this.refSel.onchange = () => { this.ref = null; this.corners = []; this.pts = []; };
      this.mode = h('select', {}, '<option value="len">hossz (2 pont)</option><option value="area">terület (sokszög)</option>');
      ctl.append(this.refSel, this.mode, btn('Pontok törlése', () => { this.pts = []; this.show(); }), btn('Sarkok újra', () => { this.ref = null; this.corners = []; }));
      this.corners = []; this.pts = [];
    },
    stop() { this.pts = []; },
    pointer(type, u, v) {
      if (type !== 'down') return;
      if (this.refSel.value !== 'auto' && !this.ref) {
        this.corners.push([u, v]);
        if (this.corners.length === 4) { const r = window.VRGPlane.ref(this.refSel.value); this.ref = { pts: this.corners.slice(), w: r.w, h: r.h }; }
        return;
      }
      if (this.mode.value === 'len' && this.pts.length >= 2) this.pts = [];
      this.pts.push([u, v]); this.show();
    },
    frame(ctx) {
      this.aspect = ctx.vw / ctx.vh;
      if (this.refSel.value === 'auto' && !this.busy && ctx.t - (this.at || 0) > 400) {
        this.at = ctx.t; this.busy = true;
        try { const c = KC.grab(960), m = window.VRGMarker.detect(c.getContext('2d').getImageData(0, 0, c.width, c.height), { max: 960 })[0]; if (m) { this.ref = { pts: m.pts, w: m.mm, h: m.mm }; this.show(); } } finally { this.busy = false; }
      }
    },
    plane() { return this.ref ? window.VRGPlane.frame({ ref: this.ref, aspect: this.aspect || 4 / 3 }) : null; },
    /** distance in mm between two picture points on the plane (or null) */
    dist(a, b) { return window.VRGPlane.distance(this.plane(), a, b); },
    show() {
      const f = this.plane(), P = window.VRGPlane;
      if (!f) { this.out.innerHTML = '<p class="dim">Nincs referencia: VRG kártya a képen, vagy 4 sarok.</p>'; return; }
      const q = P.quality(f, this.pts), rows = [['referencia', `${f.w}×${f.h} mm`], ['jóság', P.GRADES[q.grade] || q.grade]];
      if (this.mode.value === 'len' && this.pts.length === 2) rows.unshift(['távolság', P.fmt(this.dist(this.pts[0], this.pts[1]) || 0)]);
      if (this.mode.value === 'area' && this.pts.length >= 3) {
        const Q = this.pts.map((p) => P.toPlane(f, p)); let a = 0; for (let i = 0; i < Q.length; i++) { const j = (i + 1) % Q.length; a += Q[i][0] * Q[j][1] - Q[j][0] * Q[i][1]; }
        rows.unshift(['terület', (Math.abs(a) / 2 / 1e6).toFixed(3).replace('.', ',') + ' m²']);
      }
      this.out.innerHTML = kv(rows);
    },
    draw(g, ctx) {
      const r = this.ref ? this.ref.pts : this.corners;
      if (r && r.length) KC.polyUV(g, ctx, r, '#9fc8a6', r.length === 4);
      for (const p of this.pts) { const [x, y] = ctx.map(p[0], p[1]); g.fillStyle = '#d6c28f'; g.beginPath(); g.arc(x, y, 5 * ctx.d, 0, 7); g.fill(); }
      if (this.pts.length >= 2) {
        KC.polyUV(g, ctx, this.pts, '#d6c28f', this.mode.value === 'area');
        if (this.mode.value === 'len') { const d = this.dist(this.pts[0], this.pts[1]), [x, y] = ctx.map((this.pts[0][0] + this.pts[1][0]) / 2, (this.pts[0][1] + this.pts[1][1]) / 2); if (d) KC.label(g, x, y, window.VRGPlane.fmt(d), '#d6c28f', ctx.d); }
      }
    },
  });

  // ---------------- Magasság a kamera-magasság módszerrel ----------------
  KC.card('magassag', {
    orient: true, title: 'Magasság a kamera-magasság módszerrel', cam: 'environment', idle: 'célozz a talppontra',
    what: 'Ismert kamera-magasságból (pl. 1,50 m, a telefont szemmagasságban tartva) két célzással: 1) a tárgy talppontja a padlón (innen a távolság), 2) a teteje (innen a magasság). A pontosság a kamera-magasságon és a dőlésmérőn múlik (néhány %).',
    ui(ctl) {
      this.hc = h('input', { type: 'number', value: '1.50', step: '0.05', min: '0.3', max: '3' });
      ctl.append(h('span', { className: 'dim' }, 'kamera-magasság (m)'), this.hc, btn('1) Talppont', () => this.base(), 'btn sm'), btn('2) Csúcs', () => this.top(), 'btn sm'));
    },
    start() { this.d = null; return needOrient(this); },
    frame(ctx) { if (ctx.t - (this.uiAt || 0) > 250) { this.uiAt = ctx.t; const o = KC.orient.angles(); KC.status(o ? `dőlés ${f1(o.pitch)}°` + (this.d ? ` · távolság ${f1(this.d)} m` : '') : 'nincs dőlésmérő'); } },
    draw(g, ctx) { const cx = ctx.W / 2, cy = ctx.H / 2; g.strokeStyle = '#d6c28f'; g.lineWidth = 2 * ctx.d; g.beginPath(); g.moveTo(cx - 20 * ctx.d, cy); g.lineTo(cx + 20 * ctx.d, cy); g.moveTo(cx, cy - 20 * ctx.d); g.lineTo(cx, cy + 20 * ctx.d); g.stroke(); },
    base() {
      const o = KC.orient.angles(), hc = parseFloat(this.hc.value);
      if (!o) { this.out.innerHTML = noSensor; return null; }
      if (o.pitch > -2) { this.out.innerHTML = '<p class="warn">A talpponthoz lefelé kell célozni.</p>'; return null; }
      this.d = hc / Math.tan(-o.pitch * R); this.h = null;
      this.out.innerHTML = kv([['távolság', f1(this.d) + ' m'], ['talppont dőlés', f1(o.pitch) + '°']]);
      return this.d;
    },
    top() {
      const o = KC.orient.angles(), hc = parseFloat(this.hc.value);
      if (!o || !this.d) { this.out.innerHTML = '<p class="warn">Előbb a talppont.</p>'; return null; }
      this.h = hc + this.d * Math.tan(o.pitch * R);
      this.out.innerHTML = `<p class="big">${f1(this.h)} m</p>` + kv([['távolság', f1(this.d) + ' m'], ['csúcs dőlés', f1(o.pitch) + '°'], ['kamera-magasság', f1(hc) + ' m']]);
      return this.h;
    },
  });

  // ---------------- Vágás és egyenesítés a dőlésből ----------------
  /** Rotate a picture by deg and crop the largest same-shaped rectangle inside. */
  KC.straighten = (img, deg) => {
    const w = img.naturalWidth || img.width, hh = img.naturalHeight || img.height, t = Math.abs(deg) * R, c = Math.cos(t), s = Math.sin(t);
    const k = Math.min(w / (w * c + hh * s), hh / (w * s + hh * c)), W = Math.round(w * k), H = Math.round(hh * k);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.translate(W / 2, H / 2); g.rotate(-deg * R); g.drawImage(img, -w / 2, -hh / 2, w, hh);
    return cv;
  };
  KC.card('egyenes', {
    title: 'Vágás és egyenesítés a dőlésből', cam: false,
    what: 'A fotó a készítéskor mért dőlés (elfordulás) szerint kiegyenesítve, a ferde szélek levágva; a szög csúszkával finomítható. Az eredmény új fotó, az eredeti marad.',
    ui(ctl) {
      const s = h('label', {}, 'szög <input type="range" min="-15" max="15" step="0.5" value="0"> <span>0°</span>'); this.ang = s.querySelector('input');
      this.ang.oninput = () => { s.querySelector('span').textContent = this.ang.value + '°'; this.preview(); };
      ctl.append(s, btn('Mentés másolatként', () => this.save(), 'btn sm'), btn('Fotók', () => this.pick()));
      this.gal = h('div'); this.view = h('div', { className: 'view' }); ctl.after(this.gal); this.out.after(this.view); this.pick();
    },
    async pick() {
      const ph = (await KC.photos((p) => !p.of)).slice(-8).reverse();
      if (!ph.length) { this.out.innerHTML = '<p class="dim">Még nincs fotó.</p>'; return; }
      KC.thumbs(this.gal, ph, (r) => this.use(r)); if (!this.rec) this.use(ph[0]);
    },
    async use(r) { this.rec = r; this.img = await KC.imgOf(r); this.ang.value = r.roll ? String(KC.clamp(Math.round(-r.roll * 2) / 2, -15, 15)) : '0'; this.ang.oninput(); },
    preview() { if (!this.img) return; const c = KC.straighten(this.img, +this.ang.value); this.view.innerHTML = ''; this.view.appendChild(c); c.style.width = '100%'; this.cv = c; },
    async save() {
      if (!this.cv) return null;
      const blob = await KC.toBlob(this.cv, 'image/jpeg', 0.9);
      const out = Object.assign({}, this.rec, { id: KC.uid(), t: Date.now(), w: this.cv.width, h: this.cv.height, blob, thumb: KC.thumb(this.cv, 240), of: this.rec.id, straighten: +this.ang.value, cap: 'egyenesítve' });
      await KC.db.put('photos', out);
      this.out.innerHTML = `<p class="ok">✓ Mentve: ${out.w}×${out.h}, ${this.ang.value}°</p>`;
      return out;
    },
  });

  // ---------------- Körkép-vezető 8 × 45° ----------------
  KC.card('korkep', {
    orient: true, title: 'Körkép-vezető 8 × 45°', cam: 'environment', idle: 'az első kép bármerre',
    what: 'Egy pontból körbe 8 fotó, 45°-onként: az iránytű mutatja, merre fordulj, és mikor jó (±5°); „magától” módban a jó iránynál maga exponál. A 8 kép sorban, irányokkal együtt ZIP-ben kiadható; az összefűzés (panoráma) a PC-n.',
    ui(ctl) { const a = h('label', {}, '<input type="checkbox"> magától'); this.auto = a.querySelector('input'); ctl.append(a, btn('Új körkép', () => { this.sid = null; this.show(); }), btn('ZIP kiadás', () => this.zip())); this.ring = h('div'); this.out.after(this.ring); },
    start() { return needOrient(this); },
    async shots() { return this.sid ? KC.photos((p) => p.pano === this.sid) : []; },
    target(n) { return this.base == null ? null : (this.base + 45 * n) % 360; },
    frame(ctx) {
      if (ctx.t - (this.at || 0) < 150) return; this.at = ctx.t;
      const o = KC.orient.angles(), n = this.n || 0, tg = this.target(n);
      if (!o || o.heading == null) { KC.status('nincs iránytű: kézzel 45°-onként'); return; }
      if (tg == null || n >= 8) { KC.status(n >= 8 ? 'kész: 8 kép' : 'az első kép bármerre'); return; }
      const dd = ((tg - o.heading + 540) % 360) - 180; this.dd = dd;
      KC.status(Math.abs(dd) <= 5 ? `✓ ${n + 1}. kép: exponálj` : `fordulj ${dd > 0 ? 'jobbra' : 'balra'} ${Math.round(Math.abs(dd))}°`);
      if (this.auto.checked && Math.abs(dd) <= 3 && !this.busy && ctx.t - (this.shotAt || 0) > 1500) { this.shotAt = ctx.t; this.shoot(); }
    },
    async shoot() {
      if (this.busy) return; this.busy = true;
      try {
        if (!this.sid) { this.sid = KC.uid(); this.n = 0; this.base = null; }
        if (this.n >= 8) { KC.toast('A körkép kész'); return; }
        const o = KC.orient.angles(); if (this.base == null) this.base = o && o.heading != null ? o.heading : 0;
        await KC.snap({ pano: this.sid, k: this.n, target: this.target(this.n), cap: `körkép ${this.n + 1}/8`, purpose: 'Körkép' });
        this.n++; this.show();
      } finally { this.busy = false; }
    },
    async show() {
      const s = await this.shots();
      this.ring.innerHTML = `<p class="dim">${s.length} / 8</p>`; const t = h('div'); this.ring.appendChild(t);
      KC.thumbs(t, s.map((p) => Object.assign({}, p, { cap: `${p.k + 1}. ${p.heading == null ? '' : p.heading + '°'}` })));
    },
    async zip() {
      const s = await this.shots(); if (!s.length) return;
      const files = s.map((p) => ({ name: `korkep_${p.k + 1}.jpg`, data: p.blob }));
      files.push({ name: 'korkep.json', data: JSON.stringify({ format: 'vrg-kamera-pano', version: 1, at: new Date().toISOString(), shots: s.map((p) => ({ k: p.k, file: `korkep_${p.k + 1}.jpg`, heading: p.heading, target: p.target, pitch: p.pitch, gps: p.gps || null })) }, null, 1) });
      KC.download('korkep.zip', await KC.zip(files));
    },
  });

  // ---------------- Árnyékolás: a nap útja a kamera képén ----------------
  /** The sun's azimuth (from north, clockwise) and elevation (deg) at time t (ms) and place lat / lon. */
  KC.sun = (t, lat, lon) => {
    const d = t / 86400000 + 2440587.5 - 2451545.0;
    const g = (357.529 + 0.98560028 * d) * R, q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * R, e = (23.439 - 0.00000036 * d) * R;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24, ha = (gmst * 15 + lon) * R - ra, la = lat * R;
    const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
    const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha));
    return { az: ((az / R) + 360) % 360, el: el / R };
  };
  KC.sunDay = (day, lat, lon) => {
    const t0 = new Date(day); t0.setHours(0, 0, 0, 0); const pts = [];
    for (let m = 0; m <= 1440; m += 10) { const t = t0.getTime() + m * 60000, s = KC.sun(t, lat, lon); pts.push(Object.assign({ t }, s)); }
    // rise and set where the sun's upper rim meets the horizon (-0.833°: refraction + the half disc), between grid points
    const H0 = -0.833, noon = pts.reduce((a, b) => (b.el > a.el ? b : a), pts[0]);
    let rise = null, set = null;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (rise == null && a.el < H0 && b.el >= H0) rise = a.t + (H0 - a.el) / (b.el - a.el) * (b.t - a.t);
      if (a.el >= H0 && b.el < H0) set = a.t + (a.el - H0) / (a.el - b.el) * (b.t - a.t);
    }
    return { pts, rise, set, noon };
  };
  KC.card('nap', {
    orient: true, title: 'Árnyékolás: a nap útja a kamera képén', cam: 'environment', idle: 'hely és iránytű…',
    what: 'A mai nap (és a téli / nyári napforduló) napútja a hely (GPS) és a kamera iránya, dőlése szerint a képre rajzolva, órajelekkel: látszik, mi árnyékol egy tetőt, ablakot. Az iránytű pontossága szabja meg (néhány fok); a látószög csúszkával igazítható.',
    ui(ctl) { const s = h('label', {}, 'látószög <input type="range" min="40" max="100" step="1" value="62"> <span>62°</span>'); this.fov = s.querySelector('input'); this.fov.oninput = () => { s.querySelector('span').textContent = this.fov.value + '°'; }; ctl.append(s); },
    async start() {
      await needOrient(this);
      try { this.pos = await KC.geo.get(); } catch (e) { this.pos = null; this.out.innerHTML = `<p class="warn">${esc(e.message)}: Budapest koordinátáival számol.</p>`; }
      const p = this.pos || { lat: 47.4979, lon: 19.0402 }, now = Date.now(), y = new Date(now).getFullYear();
      this.days = [['ma', KC.sunDay(now, p.lat, p.lon), '#d6c28f'], ['jún. 21.', KC.sunDay(new Date(y, 5, 21).getTime(), p.lat, p.lon), 'rgba(227,157,147,.8)'], ['dec. 21.', KC.sunDay(new Date(y, 11, 21).getTime(), p.lat, p.lon), 'rgba(169,186,211,.8)']];
      const d = this.days[0][1], hm = (t) => (t ? new Date(t).toTimeString().slice(0, 5) : '—');
      this.noonEl = d.noon.el;
      this.out.innerHTML = (this.out.innerHTML.includes('warn') ? this.out.innerHTML : '') + kv([['napkelte', hm(d.rise)], ['dél (legmagasabb)', `${hm(d.noon.t)} · ${f1(d.noon.el)}°`], ['napnyugta', hm(d.set)], ['most', `${f1(KC.sun(now, p.lat, p.lon).az)}° / ${f1(KC.sun(now, p.lat, p.lon).el)}°`]]);
    },
    draw(g, ctx) {
      const o = KC.orient.angles(); if (!o || o.heading == null || !this.days) return;
      const tx = Math.tan(+this.fov.value / 2 * R), ty = tx * ctx.vh / ctx.vw;
      const proj = (p) => { const da = ((p.az - o.heading + 540) % 360) - 180; if (Math.abs(da) > 80) return null; const u = 0.5 + Math.tan(da * R) / (2 * tx), v = 0.5 - Math.tan((p.el - o.pitch) * R) / (2 * ty); return u > -0.5 && u < 1.5 && v > -0.5 && v < 1.5 ? [u, v] : null; };
      for (const [name, day, col] of this.days) {
        let seg = [];
        const flush = () => { if (seg.length > 1) KC.polyUV(g, ctx, seg, col); seg = []; };
        for (const p of day.pts) { const q = p.el > -1 ? proj(p) : null; if (q) seg.push(q); else flush(); }
        flush();
        for (const p of day.pts) if (p.el > 0 && new Date(p.t).getMinutes() === 0) { const q = proj(p); if (q) { const [x, y] = ctx.map(q[0], q[1]); g.fillStyle = col; g.beginPath(); g.arc(x, y, 3 * ctx.d, 0, 7); g.fill(); if (name === 'ma') KC.label(g, x + 4 * ctx.d, y - 4 * ctx.d, String(new Date(p.t).getHours()), col, ctx.d); } }
      }
    },
  });

  // ---------------- Átfedés-vezető 3D sorozathoz ----------------
  const tiny = (src) => { const c = KC.grab(0, src), t = document.createElement('canvas'); t.width = 48; t.height = 36; const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, 48, 36); const d = g.getImageData(0, 0, 48, 36).data, L = new Float32Array(48 * 36); for (let i = 0; i < L.length; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; return L; };
  /** How much of picture b still shows what a showed: the best shift and the shared share (0…1). */
  KC.overlap = (a, b) => {
    let best = { e: Infinity, dx: 0, dy: 0 };
    for (let dy = -18; dy <= 18; dy++) for (let dx = -24; dx <= 24; dx++) {
      const w = 48 - Math.abs(dx), hh = 36 - Math.abs(dy); if (w * hh < 48 * 36 * 0.25) continue;
      let e = 0;
      for (let y = Math.max(0, dy); y < Math.min(36, 36 + dy); y += 2) for (let x = Math.max(0, dx); x < Math.min(48, 48 + dx); x += 2) e += Math.abs(a[y * 48 + x] - b[(y - dy) * 48 + (x - dx)]);
      e /= (w * hh) / 4; if (e < best.e) best = { e, dx, dy };
    }
    return Object.assign(best, { share: (1 - Math.abs(best.dx) / 48) * (1 - Math.abs(best.dy) / 36) });
  };
  KC.card('atfedes', {
    title: 'Átfedés-vezető 3D sorozathoz', cam: 'environment', idle: '◉ az első kép',
    what: 'Fotósorozat 3D modellhez (fotogrammetria): a képek kb. 60–80%-ban fedjék egymást. Az utolsó kép óta látható közös rész becslése élőben; 70% alatt szól, hogy exponálj („magától” módban maga exponál). A 3D modell a PC-n készül (COLMAP / GLOMAP).',
    ui(ctl) { const a = h('label', {}, '<input type="checkbox"> magától 70%-nál'); this.auto = a.querySelector('input'); ctl.append(a, btn('Új sorozat', () => { this.sid = null; this.ref = null; this.n = 0; })); },
    frame(ctx) {
      if (!this.ref || ctx.t - (this.at || 0) < 300) return; this.at = ctx.t;
      const o = this.ov = KC.overlap(this.ref, tiny());
      const pc = Math.round(o.share * 100);
      KC.status(`átfedés ${pc}% · ${this.n || 0} kép` + (pc < 70 ? ' · EXPONÁLJ' : ''));
      $frame(pc < 70);
      if (this.auto.checked && pc < 70 && !this.busy) this.shoot();
    },
    stop() { $frame(false); },
    async shoot() {
      if (this.busy) return; this.busy = true;
      try {
        if (!this.sid) { this.sid = KC.uid(); this.n = 0; }
        await KC.snap({ series3d: this.sid, k: this.n, overlap: this.ov ? Math.round(this.ov.share * 100) : null, cap: `3D ${this.n + 1}` });
        this.ref = tiny(); this.n++;
        this.out.innerHTML = kv([['képek', this.n], ['utolsó átfedés', this.ov ? Math.round(this.ov.share * 100) + '%' : '—']]);
      } finally { this.busy = false; }
    },
  });
  function $frame(on) { KC.$('frame').classList.toggle('flash', !!on); }

  // ---------------- Fotó a terven, a kamera irányával ----------------
  function demoPlan() {
    const c = document.createElement('canvas'); c.width = 800; c.height = 560; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 560); g.strokeStyle = '#222'; g.lineWidth = 6; g.strokeRect(20, 20, 760, 520);
    g.beginPath(); g.moveTo(420, 20); g.lineTo(420, 300); g.moveTo(420, 380); g.lineTo(420, 540); g.moveTo(20, 300); g.lineTo(300, 300); g.stroke();
    g.font = '22px sans-serif'; g.fillStyle = '#333'; g.fillText('Nappali', 120, 160); g.fillText('Konyha', 560, 160); g.fillText('Fürdő', 120, 440); g.fillText('Előtér', 560, 440); g.fillText('É ↑', 730, 60);
    return c;
  }
  KC.card('terv', {
    title: 'Fotó a terven, a kamera irányával', cam: false,
    what: 'Egy betöltött tervrajzra (kép) tűzöd a fotót: koppints a terven a helyre, és a legutóbbi (vagy kiválasztott) fotó odakerül, a készítéskori irányból rajzolt látókúppal. A terv „észak” iránya állítható. A tűzések JSON-ban kiadhatók. A Planner-szimbólumhoz kötés natív.',
    ui(ctl) {
      const f = h('input', { type: 'file', accept: 'image/*' }); f.onchange = () => { if (f.files[0]) this.load(f.files[0]); };
      const n = h('label', {}, 'a terv észak iránya <input type="range" min="0" max="359" value="0"> <span>0°</span>'); this.north = n.querySelector('input'); this.north.oninput = () => { n.querySelector('span').textContent = this.north.value + '°'; this.draw2(); };
      ctl.append(f, btn('Minta alaprajz', () => this.load(null)), n, btn('JSON kiadás', () => this.json()));
      this.gal = h('div'); this.view = h('div', { className: 'view' }); this.cv = h('canvas'); this.view.appendChild(this.cv); ctl.after(this.gal); this.out.after(this.view);
      this.cv.addEventListener('click', (e) => { const r = this.cv.getBoundingClientRect(); this.pin((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });
      this.pick(); this.load(null);
    },
    async pick() { const ph = (await KC.photos((p) => !p.of)).slice(-8).reverse(); KC.thumbs(this.gal, ph, (r) => { this.sel = r; this.gal.querySelectorAll('figure').forEach((x) => x.classList.toggle('sel', x.dataset.id === r.id)); }); },
    async load(file) {
      if (file) { this.plan = await KC.imgOf({ blob: file }); this.planId = 'terv-' + file.name; } else { this.plan = demoPlan(); this.planId = 'terv-minta'; }
      this.draw2();
    },
    async pins() { return (await KC.db.all('items')).filter((x) => x.kind === 'pin' && x.plan === this.planId); },
    async pin(x, y) {
      const ph = await KC.photos((p) => !p.of), rec = this.sel || ph[ph.length - 1];
      if (!rec) { KC.toast('Nincs fotó'); return null; }
      const it = { id: 'pin-' + KC.uid(), kind: 'pin', plan: this.planId, photo: rec.id, x, y, heading: rec.heading == null ? null : rec.heading, t: Date.now() };
      await KC.db.put('items', it); await this.draw2(); return it;
    },
    async draw2() {
      if (!this.plan) return;
      const p = this.plan, w = p.naturalWidth || p.width, hh = p.naturalHeight || p.height, c = this.cv; c.width = w; c.height = hh;
      const g = c.getContext('2d'); g.drawImage(p, 0, 0);
      const pins = await this.pins(), ph = await KC.photos();
      for (const it of pins) {
        const X = it.x * w, Y = it.y * hh, r = Math.min(w, hh) * 0.12;
        if (it.heading != null) { const a = (it.heading - +this.north.value - 90) * R; g.fillStyle = 'rgba(214,194,143,.35)'; g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, r, a - 0.5, a + 0.5); g.closePath(); g.fill(); }
        g.fillStyle = '#c0392b'; g.beginPath(); g.arc(X, Y, 8, 0, 7); g.fill();
        const rec = ph.find((q) => q.id === it.photo); if (rec) { g.fillStyle = '#222'; g.font = '14px sans-serif'; g.fillText(rec.cap || rec.purpose || '', X + 10, Y - 8); }
      }
      this.out.innerHTML = `<p class="dim">${pins.length} fotó a terven · koppints a tervre a tűzéshez</p>`;
    },
    async json() { const pins = await this.pins(); KC.download('terv-fotok.json', JSON.stringify({ format: 'vrg-kamera-pins', version: 1, plan: this.planId, north: +this.north.value, pins }, null, 1)); },
  });

  // ---------------- Színminta ----------------
  const hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let hh = 0; if (d) hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [((hh * 60) + 360) % 360, mx ? d / mx : 0, mx]; };
  /** The wire colour a sample looks like (Hungarian names, MSZ HD 308: barna, fekete, szürke, kék, zöld-sárga). */
  KC.wire = (r, g, b) => {
    const [hh, s, v] = hsv(r, g, b);
    if (v < 0.2) return 'fekete';
    if (s < 0.18) return v > 0.8 ? 'fehér' : 'szürke';
    if (hh < 12 || hh >= 340) return 'piros';
    if (hh < 45) return v < 0.65 ? 'barna' : 'narancs';
    if (hh < 70) return 'sárga';
    if (hh < 170) return 'zöld';
    if (hh < 260) return 'kék';
    return 'lila';
  };
  KC.card('szin', {
    title: 'Színminta: érszín, hex, fehéregyensúly', idle: 'koppints a képen a színre',
    what: 'Koppints a képen: a pont környékének átlagszíne (hex, RGB, HSV) és az érszín, amire hasonlít (barna, fekete, szürke, kék, zöld-sárga). A fehéregyensúly egy szürke / fehér lapról állítható (koppints rá „Fehéregyensúly” módban). RAL-táblázat még nincs (a pontos RAL-értékek forrása kell).',
    ui(ctl) { this.wbMode = false; this.gain = [1, 1, 1]; ctl.append(btn('Fehéregyensúly: koppints a szürke lapra', () => { this.wbMode = true; KC.status('koppints a szürke / fehér lapra'); }), btn('Fehéregyensúly törlése', () => { this.gain = [1, 1, 1]; })); this.listEl = h('div'); this.out.after(this.listEl); this.samples = []; },
    pointer(type, u, v) { if (type === 'down') this.sample(u, v); },
    /** the mean colour around u, v (a 24 × 24 px patch); zöld-sárga when both hues are there */
    sample(u, v) {
      const c = KC.crop(u - 0.012, v - 0.016, u + 0.012, v + 0.016, 0), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let r = 0, g = 0, b = 0, n = 0, gr = 0, ye = 0;
      for (let i = 0; i < d.length; i += 4) { const R2 = d[i] * this.gain[0], G2 = d[i + 1] * this.gain[1], B2 = d[i + 2] * this.gain[2]; r += R2; g += G2; b += B2; n++; const w = KC.wire(R2, G2, B2); if (w === 'zöld') gr++; if (w === 'sárga') ye++; }
      r /= n; g /= n; b /= n;
      if (this.wbMode) { const m = (r + g + b) / 3; this.gain = [m / r * this.gain[0], m / g * this.gain[1], m / b * this.gain[2]].map((x) => KC.clamp(x, 0.5, 2)); this.wbMode = false; KC.toast('Fehéregyensúly beállítva'); return null; }
      const R3 = Math.min(255, Math.round(r)), G3 = Math.min(255, Math.round(g)), B3 = Math.min(255, Math.round(b));
      const hex = '#' + [R3, G3, B3].map((x) => x.toString(16).padStart(2, '0')).join(''), [hh, s, vv] = hsv(R3, G3, B3);
      const wire = gr > n * 0.2 && ye > n * 0.2 ? 'zöld-sárga' : KC.wire(R3, G3, B3);
      const smp = { u, v, hex, rgb: [R3, G3, B3], wire, t: Date.now() }; this.samples.unshift(smp); this.mark = [u, v];
      this.out.innerHTML = `<p class="big"><span class="sw" style="background:${hex}"></span>${esc(wire)}</p>` + kv([['hex', hex], ['RGB', `${R3}, ${G3}, ${B3}`], ['HSV', `${Math.round(hh)}°, ${Math.round(s * 100)}%, ${Math.round(vv * 100)}%`], ['fehéregyensúly', this.gain.some((x) => Math.abs(x - 1) > 0.01) ? 'beállítva' : 'nincs']]);
      this.listEl.innerHTML = this.samples.slice(0, 8).map((x) => `<div class="srow" data-hex="${x.hex}"><i style="background:${x.hex}"></i><span>${esc(x.wire)}<small>${x.hex} · ${x.rgb.join(', ')}</small></span><b>⧉</b></div>`).join('');
      this.listEl.querySelectorAll('.srow').forEach((el) => el.addEventListener('click', () => KC.copy(el.dataset.hex)));
      return smp;
    },
    draw(g, ctx) { if (this.mark) { const [x, y] = ctx.map(this.mark[0], this.mark[1]); g.strokeStyle = '#f2f2ef'; g.lineWidth = 2 * ctx.d; g.strokeRect(x - 12 * ctx.d, y - 12 * ctx.d, 24 * ctx.d, 24 * ctx.d); } },
  });

  // ---------------- Hisztogram és beégés-figyelő ----------------
  KC.card('hiszto', {
    title: 'Hisztogram és beégés-figyelő', idle: 'fényesség-eloszlás',
    what: 'A kép fényességének eloszlása (hisztogram) élőben, és figyelmeztetés, ha sok a beégett (tiszta fehér) vagy bebukott (tiszta fekete) rész. Zebra módban a beégett részek a képen jelölve. Ellenfényes elosztó, csillogó burkolat fotózásához.',
    ui(ctl) { const z = h('label', {}, '<input type="checkbox"> zebra'); this.zebra = z.querySelector('input'); ctl.append(z); },
    frame(ctx) {
      if (ctx.t - (this.at || 0) < 250) return; this.at = ctx.t;
      const c = KC.grab(200), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, hist = new Uint32Array(64), clip = [];
      let hi = 0, lo = 0, sum = 0; const n = d.length / 4;
      for (let i = 0, j = 0; i < d.length; i += 4, j++) { const y = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; hist[y >> 2]++; sum += y; if (y >= 250) { hi++; if (clip.length < 3000) clip.push([(j % c.width + 0.5) / c.width, ((j / c.width | 0) + 0.5) / c.height]); } if (y <= 5) lo++; }
      this.hist = hist; this.clip = clip; this.stats = { hi: hi / n, lo: lo / n, mean: sum / n };
      if (ctx.t - (this.uiAt || 0) > 500) { this.uiAt = ctx.t; const s = this.stats; this.out.innerHTML = kv([['beégett', (s.hi * 100).toFixed(1) + '%'], ['bebukott', (s.lo * 100).toFixed(1) + '%'], ['átlag', Math.round(s.mean)]]) + (s.hi > 0.02 ? '<p class="warn">Sok a beégett rész: kevesebb fény / expozíció-korrekció.</p>' : s.lo > 0.1 ? '<p class="warn">Sok a bebukott rész.</p>' : '<p class="ok">Az expozíció rendben.</p>'); }
    },
    draw(g, ctx) {
      const hs = this.hist; if (!hs) return;
      const W = 180 * ctx.d, H = 60 * ctx.d, x0 = 10 * ctx.d, y0 = ctx.H - H - 50 * ctx.d, mx = Math.max(...hs);
      g.fillStyle = 'rgba(15,15,15,.7)'; g.fillRect(x0, y0, W, H); g.fillStyle = '#f2f2ef';
      for (let i = 0; i < 64; i++) { const bh = hs[i] / mx * (H - 4 * ctx.d); g.fillRect(x0 + i * W / 64, y0 + H - bh, W / 64 - ctx.d * 0.5, bh); }
      if (this.zebra.checked) { g.fillStyle = 'rgba(227,157,147,.85)'; for (const [u, v] of this.clip) { const [x, y] = ctx.map(u, v); g.fillRect(x - ctx.d, y - ctx.d, 2 * ctx.d, 2 * ctx.d); } }
    },
  });

  // ---------------- Élesség: fókuszkiemelés és bemozdulás-figyelő ----------------
  /** Sharpness of a canvas: the variance of the Laplacian of its grey (higher = sharper). */
  KC.sharpness = (c) => {
    const W = c.width, H = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, L = new Float32Array(W * H);
    for (let i = 0; i < L.length; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    let s = 0, s2 = 0, n = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, v = 4 * L[i] - L[i - 1] - L[i + 1] - L[i - W] - L[i + W]; s += v; s2 += v * v; n++; }
    return { score: n ? s2 / n - (s / n) * (s / n) : 0, L, W, H };
  };
  KC.card('elesseg', {
    title: 'Élesség: fókuszkiemelés és bemozdulás', idle: 'élesség mérése',
    what: 'Az élesség száma (a Laplace-szűrő szórása) élőben, grafikonnal; fókuszkiemelés (a legélesebb élek pirossal a képen); bemozdulás-figyelő (két kép különbsége, és ha van, a gyorsulásmérő). A ◉ csak elég éles képet ment (vagy figyelmeztet).',
    ui(ctl) { const p = h('label', {}, '<input type="checkbox" checked> fókuszkiemelés'); this.peak = p.querySelector('input'); ctl.append(p); this.hist = []; window.addEventListener('devicemotion', (e) => { const a = e.acceleration; if (a && a.x != null) this.acc = Math.hypot(a.x, a.y, a.z); }); },
    frame(ctx) {
      if (ctx.t - (this.at || 0) < 200) return; this.at = ctx.t;
      const c = KC.grab(320), s = KC.sharpness(c);
      let motion = 0; if (this.prev && this.prev.length === s.L.length) { for (let i = 0; i < s.L.length; i += 3) motion += Math.abs(s.L[i] - this.prev[i]); motion /= s.L.length / 3; }
      this.prev = s.L; this.s = s; this.motion = motion;
      this.hist.push(s.score); if (this.hist.length > 60) this.hist.shift();
      if (this.peak.checked) { const pts = []; const thr = Math.max(40, Math.sqrt(s.score) * 3); for (let y = 1; y < s.H - 1; y += 2) for (let x = 1; x < s.W - 1; x += 2) { const i = y * s.W + x, gx = s.L[i + 1] - s.L[i - 1], gy = s.L[i + s.W] - s.L[i - s.W]; if (Math.hypot(gx, gy) > thr) pts.push([(x + 0.5) / s.W, (y + 0.5) / s.H]); } this.pts = pts.slice(0, 4000); } else this.pts = null;
      if (ctx.t - (this.uiAt || 0) > 400) { this.uiAt = ctx.t; const mv = motion > 6 || (this.acc || 0) > 1.2; this.out.innerHTML = kv([['élesség', Math.round(s.score)], ['legjobb (3 s)', Math.round(Math.max(...this.hist.slice(-15)))], ['mozgás', motion.toFixed(1) + (this.acc != null ? ` · ${this.acc.toFixed(1)} m/s²` : '')]]) + `<p class="${mv ? 'warn' : 'ok'}">${mv ? 'Bemozdul: tartsd stabilan' : 'Stabil'}</p>`; }
    },
    draw(g, ctx) {
      if (this.pts) { g.fillStyle = 'rgba(227,80,70,.9)'; for (const [u, v] of this.pts) { const [x, y] = ctx.map(u, v); g.fillRect(x - ctx.d, y - ctx.d, 2 * ctx.d, 2 * ctx.d); } }
      const hs = this.hist; if (hs.length < 2) return;
      const W = 160 * ctx.d, H = 40 * ctx.d, x0 = ctx.W - W - 10 * ctx.d, y0 = ctx.H - H - 50 * ctx.d, mx = Math.max(...hs) || 1;
      g.fillStyle = 'rgba(15,15,15,.7)'; g.fillRect(x0, y0, W, H); g.strokeStyle = '#9fc8a6'; g.lineWidth = 1.5 * ctx.d; g.beginPath();
      hs.forEach((v, i) => { const x = x0 + i / 59 * W, y = y0 + H - v / mx * (H - 4 * ctx.d); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
    },
    async shoot() {
      const best = Math.max(...this.hist.slice(-15)), cur = this.s ? this.s.score : 0;
      const r = await KC.snap({ sharp: Math.round(cur), cap: 'élesség ' + Math.round(cur) });
      KC.toast(cur >= best * 0.7 ? 'Éles kép mentve' : 'Mentve, de életlenebb a legjobbnál', `élesség ${r.sharp}`, cur >= best * 0.7);
    },
  });
})();
