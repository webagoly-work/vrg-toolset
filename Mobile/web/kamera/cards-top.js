// VRG Kamera teszter · cards: the Onyx top 10 (purpose capture, shot list, DSO pack, type plate OCR, privacy, time and
// place, before / after, walls before closing, report, markup) and the helpers other cards reuse: purposes, shot lists,
// the photo editor (marks over the untouched original, pixel blur), the EXIF reader, stamped copies and the report.
(function () {
  'use strict';
  const { esc, h, btn, kv } = KC;
  const PURPOSES = ['Mérőhely', 'Elosztó nyitva', 'Elosztó zárva', 'Típustábla', 'Hiba', 'Nyomvonal', 'Szerelvény', 'Helyiség', 'Mérés', 'Egyéb'];
  KC.PURPOSES = PURPOSES;
  /** Chips: items [label] or [[value, label]]; cur = the selected value; onPick(value). */
  KC.chips = (el, items, cur, onPick, cls) => {
    el.className = 'chips';
    el.innerHTML = items.map((x) => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<button data-v="${esc(v)}" class="${v === cur ? 'on' : ''} ${cls ? cls(v) : ''}">${esc(l)}</button>`; }).join('');
    el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => onPick(b.dataset.v)));
  };
  KC.copy = async (text) => { try { await navigator.clipboard.writeText(text); KC.toast('Kimásolva', text.slice(0, 40)); } catch (e) { KC.toast('A vágólap nem érhető el'); } };

  // ---------------- EXIF (read only: what a JPEG would tell about where and when) ----------------
  /** { exif: bool, gps: bool, tags: { make, model, date, orientation, lat, lon } } of a JPEG blob. */
  KC.exif = async (blob) => {
    const b = new DataView(await blob.slice(0, Math.min(blob.size, 262144)).arrayBuffer());
    const out = { exif: false, gps: false, tags: {} };
    if (b.byteLength < 4 || b.getUint16(0) !== 0xFFD8) return Object.assign(out, { jpeg: false });
    let p = 2;
    while (p + 4 < b.byteLength) {
      const m = b.getUint16(p), len = b.getUint16(p + 2);
      if (m === 0xFFE1 && b.getUint32(p + 4) === 0x45786966) {                      // "Exif"
        out.exif = true;
        const t = p + 10, le = b.getUint16(t) === 0x4949, u16 = (o) => b.getUint16(t + o, le), u32 = (o) => b.getUint32(t + o, le);
        const str = (o, n) => { let s = ''; for (let i = 0; i < n - 1 && t + o + i < b.byteLength; i++) { const c = b.getUint8(t + o + i); if (!c) break; s += String.fromCharCode(c); } return s; };
        const ifd = (o, f) => { const n = u16(o); for (let i = 0; i < n; i++) { const e = o + 2 + i * 12; f(u16(e), u16(e + 2), u32(e + 4), e + 8); } };
        const rat = (o) => u32(o) / (u32(o + 4) || 1);
        let exifP = 0, gpsP = 0;
        ifd(u32(4), (tag, type, n, vo) => {
          const at = n > 4 ? u32(vo) : vo;
          if (tag === 0x010F) out.tags.make = str(at, n); else if (tag === 0x0110) out.tags.model = str(at, n);
          else if (tag === 0x0112) out.tags.orientation = u16(vo); else if (tag === 0x8769) exifP = u32(vo); else if (tag === 0x8825) gpsP = u32(vo);
        });
        if (exifP) ifd(exifP, (tag, type, n, vo) => { if (tag === 0x9003) out.tags.date = str(u32(vo), n); });
        if (gpsP) {
          out.gps = true; const g = {};
          ifd(gpsP, (tag, type, n, vo) => { if (tag === 1 || tag === 3) g[tag] = String.fromCharCode(b.getUint8(t + vo)); if (tag === 2 || tag === 4) { const o = u32(vo); g[tag] = rat(o) + rat(o + 8) / 60 + rat(o + 16) / 3600; } });
          if (g[2] != null) out.tags.lat = (g[1] === 'S' ? -1 : 1) * g[2];
          if (g[4] != null) out.tags.lon = (g[3] === 'W' ? -1 : 1) * g[4];
        }
        break;
      }
      if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
      p += 2 + len;
    }
    return out;
  };

  // ---------------- marks over a photo: render (blur first, then the drawn marks) ----------------
  const COLORS = [['#e39d93', 'piros'], ['#d6c28f', 'sárga'], ['#f2f2ef', 'fehér'], ['#a9bad3', 'kék'], ['#111111', 'fekete']];
  function pixelate(g, img, W, H, x, y, w, hh) {
    if (w < 2 || hh < 2) return;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = iw / W;
    const tw = Math.max(2, Math.round(w / 14)), th = Math.max(2, Math.round(hh / 14));
    const t = document.createElement('canvas'); t.width = tw; t.height = th;
    t.getContext('2d').drawImage(img, x * k, y * (ih / H), w * k, hh * (ih / H), 0, 0, tw, th);
    const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, tw, th, x, y, w, hh); g.imageSmoothingEnabled = s;
  }
  KC.renderMarks = (g, W, H, img, marks) => {
    g.drawImage(img, 0, 0, W, H);
    for (const m of marks) {
      if (m.tool === 'blur') { const x = Math.min(m.a[0], m.b[0]) * W, y = Math.min(m.a[1], m.b[1]) * H; pixelate(g, img, W, H, x, y, Math.abs(m.b[0] - m.a[0]) * W, Math.abs(m.b[1] - m.a[1]) * H); }
      if (m.tool === 'brush' && m.pts.length) {
        const r = (m.r || 0.04) * W; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        g.save(); g.beginPath();
        for (const [u, v] of m.pts) { const x = u * W, y = v * H; g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.283); x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); }
        g.clip(); pixelate(g, img, W, H, Math.max(0, x0), Math.max(0, y0), Math.min(W, x1) - Math.max(0, x0), Math.min(H, y1) - Math.max(0, y0)); g.restore();
      }
    }
    const lw = Math.max(2, W / 260);
    for (const m of marks) {
      if (m.tool === 'blur' || m.tool === 'brush') continue;
      g.strokeStyle = g.fillStyle = m.color || '#e39d93'; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
      const A = [m.a[0] * W, m.a[1] * H], B = m.b ? [m.b[0] * W, m.b[1] * H] : A;
      if (m.tool === 'arrow') {
        const ang = Math.atan2(B[1] - A[1], B[0] - A[0]), hd = lw * 6;
        g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke();
        g.beginPath(); g.moveTo(B[0], B[1]); g.lineTo(B[0] - hd * Math.cos(ang - 0.45), B[1] - hd * Math.sin(ang - 0.45)); g.lineTo(B[0] - hd * Math.cos(ang + 0.45), B[1] - hd * Math.sin(ang + 0.45)); g.closePath(); g.fill();
      } else if (m.tool === 'circle') { g.beginPath(); g.ellipse((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, Math.abs(B[0] - A[0]) / 2 + 1, Math.abs(B[1] - A[1]) / 2 + 1, 0, 0, 6.283); g.stroke(); }
      else if (m.tool === 'rect') g.strokeRect(Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.abs(B[0] - A[0]), Math.abs(B[1] - A[1]));
      else if (m.tool === 'pen') { g.beginPath(); m.pts.forEach(([u, v], i) => (i ? g.lineTo(u * W, v * H) : g.moveTo(u * W, v * H))); g.stroke(); }
      else if (m.tool === 'text' || m.tool === 'num') {
        const fs = lw * 9, s = m.tool === 'num' ? String(m.n) : m.text || '';
        g.font = `600 ${fs}px system-ui, sans-serif`;
        if (m.tool === 'num') { g.beginPath(); g.arc(B[0], B[1], fs * 0.8, 0, 6.283); g.fill(); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, B[0], B[1] + 1); g.textAlign = 'start'; g.textBaseline = 'alphabetic'; }
        else { const w = g.measureText(s).width; g.fillStyle = 'rgba(15,15,15,.75)'; g.fillRect(B[0] - 4, B[1] - fs, w + 8, fs * 1.3); g.fillStyle = m.color; g.fillText(s, B[0], B[1]); }
      }
    }
  };
  /** The photo editor: marks over the untouched original; burn() makes the marked copy (a new photo). */
  KC.editor = (host, rec, onSaved) => {
    host.innerHTML = '';
    const st = { tool: 'arrow', color: COLORS[0][0], marks: (rec.marks || []).slice(), cur: null, n: 1, text: 'itt' };
    const tools = h('div'), bar = h('div', { className: 'ctl' }), view = h('div', { className: 'view' }), c = h('canvas');
    view.appendChild(c); host.append(tools, bar, view);
    const TOOLS = [['arrow', '➚ nyíl'], ['circle', '◯ kör'], ['rect', '▭ keret'], ['pen', '✎ toll'], ['text', 'T szöveg'], ['num', '① szám'], ['blur', '▦ elmosás'], ['brush', '▒ ecset']];
    const drawTools = () => KC.chips(tools, TOOLS, st.tool, (v) => { st.tool = v; drawTools(); });
    drawTools();
    const col = h('select', {}, COLORS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')); col.onchange = () => { st.color = col.value; };
    const tx = h('input', { type: 'text', value: st.text, placeholder: 'szöveg' }); tx.oninput = () => { st.text = tx.value; };
    bar.append(col, tx, btn('↶ vissza', () => { st.marks.pop(); draw(); }), btn('Mentés másolatként', () => api.burn().then(onSaved), 'btn sm'));
    let img = null;
    KC.imgOf(rec).then((i) => { img = i; draw(); });
    function draw() {
      if (!img) return;
      const d = Math.min(2, devicePixelRatio || 1), w = (view.clientWidth || 340) * d;
      c.width = Math.round(w); c.height = Math.round(w * rec.h / rec.w);
      KC.renderMarks(c.getContext('2d'), c.width, c.height, img, st.cur ? st.marks.concat([st.cur]) : st.marks);
    }
    const uv = (e) => { const r = c.getBoundingClientRect(); return [KC.clamp((e.clientX - r.left) / r.width, 0, 1), KC.clamp((e.clientY - r.top) / r.height, 0, 1)]; };
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); const p = uv(e); st.cur = { tool: st.tool, color: st.color, a: p, b: p, pts: [p], text: st.text, n: st.n, r: 0.04 }; draw(); e.preventDefault(); });
    c.addEventListener('pointermove', (e) => { if (!st.cur) return; const p = uv(e); st.cur.b = p; if (st.cur.tool === 'pen' || st.cur.tool === 'brush') st.cur.pts.push(p); draw(); });
    c.addEventListener('pointerup', () => { if (!st.cur) return; if (st.cur.tool === 'num') st.n++; st.marks.push(st.cur); st.cur = null; draw(); });
    const api = {
      marks: st.marks,
      add(m) { st.marks.push(Object.assign({ color: st.color, pts: [m.a], n: st.n }, m)); if (m.tool === 'num') st.n++; draw(); },
      async burn() {
        if (!img) img = await KC.imgOf(rec);
        const cv = document.createElement('canvas'); cv.width = rec.w; cv.height = rec.h;
        KC.renderMarks(cv.getContext('2d'), rec.w, rec.h, img, st.marks);
        const blob = await KC.toBlob(cv, 'image/jpeg', 0.9);
        const out = Object.assign({}, rec, { id: KC.uid(), t: Date.now(), blob, thumb: KC.thumb(cv, 240), of: rec.id, marks: st.marks.slice(), cap: 'jelölt' });
        await KC.db.put('photos', out);
        rec.marks = st.marks.slice(); await KC.db.put('photos', rec);       // the original keeps its marks as data, pixels untouched
        KC.toast('Jelölt másolat mentve', 'az eredeti érintetlen', true);
        return out;
      },
    };
    return api;
  };
  /** A copy with a burned-in stamp bar (time, place, purpose): only exported copies carry it. */
  KC.stamped = async (rec, extra) => {
    const img = await KC.imgOf(rec), cv = document.createElement('canvas'); cv.width = rec.w; cv.height = rec.h;
    const g = cv.getContext('2d'); g.drawImage(img, 0, 0, rec.w, rec.h);
    const lines = [KC.fmtT(rec.t), rec.gps ? `${rec.gps.lat.toFixed(5)}, ${rec.gps.lon.toFixed(5)} ±${Math.round(rec.gps.acc)} m` : 'hely nélkül', [rec.purpose, extra].filter(Boolean).join(' · ')].filter(Boolean);
    const fs = Math.max(14, Math.round(rec.w / 42));
    g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(0, rec.h - fs * 1.5 - 4, rec.w, fs * 1.5 + 4);
    g.fillStyle = '#fff'; g.font = `600 ${fs}px system-ui, sans-serif`; g.fillText(lines.join('   ·   '), fs * 0.6, rec.h - fs * 0.55);
    return cv;
  };
  /** The privacy copy: faces / marks blurred, no EXIF (a canvas re-encode carries none), optional stamp. */
  KC.exportCopy = async (rec, o) => {
    o = o || {};
    const img = await KC.imgOf(rec), cv = document.createElement('canvas'); cv.width = rec.w; cv.height = rec.h;
    const marks = (o.blur ? (rec.faces || []).map((f) => ({ tool: 'blur', a: [f[0], f[1]], b: [f[2], f[3]] })) : []).concat(o.marks ? rec.marks || [] : []);
    KC.renderMarks(cv.getContext('2d'), rec.w, rec.h, img, marks);
    if (o.stamp) { const s = await KC.stamped(Object.assign({}, rec, { blob: await KC.toBlob(cv) })); return KC.toBlob(s, 'image/jpeg', 0.9); }
    return KC.toBlob(cv, 'image/jpeg', 0.9);
  };

  // ---------------- 1 · Fotó céllal ----------------
  KC.card('cel', {
    title: 'Fotó céllal', idle: 'válassz célt, aztán ◉',
    what: 'Válassz célt (mérőhely, elosztó, típustábla, hiba, nyomvonal…), és egy koppintással fotózz. A fotó a céllal, az idővel (és ha engedted, iránnyal és hellyel) a telefonon marad. Alul a fotók cél szerint.',
    ui(ctl) {
      this.cur = KC.pref.purpose || PURPOSES[0];
      this.ch = h('div'); ctl.after(this.ch);
      this.gal = h('div'); this.out.after(this.gal);
      const pick = (v) => { this.cur = v; KC.pref.purpose = v; KC.savePref(); KC.chips(this.ch, PURPOSES, this.cur, pick); KC.status('cél: ' + v); };
      KC.chips(this.ch, PURPOSES, this.cur, pick);
      this.list();
    },
    start() { KC.status('cél: ' + this.cur); },
    async shoot() {
      const r = await KC.snap({ purpose: this.cur, cap: this.cur });
      KC.toast('Mentve', this.cur, true);
      this.out.innerHTML = kv([['cél', r.purpose], ['idő', KC.fmtT(r.t)], ['méret', `${r.w}×${r.h}`], ['irány', r.heading == null ? '' : r.heading + '°']]);
      this.list();
    },
    async list() {
      const ph = await KC.photos((p) => p.card === 'cel');
      this.gal.innerHTML = '';
      for (const pu of PURPOSES) {
        const rs = ph.filter((p) => p.purpose === pu); if (!rs.length) continue;
        this.gal.appendChild(h('p', { className: 'dim' }, `${esc(pu)} (${rs.length})`));
        const t = h('div'); this.gal.appendChild(t); KC.thumbs(t, rs.slice(-8));
      }
    },
  });

  // ---------------- 2 · Képlista, 3 · DSO csomag: one machine, two sets of templates ----------------
  function shotList(id, title, what, templates) {
    return KC.card(id, {
      title, what, idle: 'koppints egy tételre, aztán ◉',
      ui(ctl) {
        this.tpl = templates[0].id; this.job = 'teszt'; this.cur = null;
        const sel = h('select', {}, templates.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join(''));
        sel.onchange = () => { this.tpl = sel.value; this.cur = null; this.refresh(); };
        const job = h('input', { type: 'text', value: this.job, placeholder: 'munka neve' }); job.onchange = () => { this.job = job.value.trim() || 'teszt'; this.cur = null; this.refresh(); };
        ctl.append(sel, job, btn('Lista ürítése', async () => { for (const p of await this.mine()) await KC.db.del('photos', p.id); this.cur = null; this.refresh(); }));
        this.listEl = h('div'); ctl.after(this.listEl);
        this.refresh();
      },
      mine() { return KC.photos((p) => p.card === id && p.list === this.tpl && p.job === this.job); },
      tplNow() { return templates.find((x) => x.id === this.tpl); },
      async refresh() {
        const t = this.tplNow(), ph = await this.mine(), done = new Map();
        for (const p of ph) done.set(p.item, p);
        const rows = t.items.map((name, i) => ({ name, i, p: done.get(i) })).sort((a, b) => (!!a.p - !!b.p) || a.i - b.i);   // missing first
        if (this.cur == null || done.has(this.cur)) { const m = rows.find((x) => !x.p); this.cur = m ? m.i : null; }
        const full = done.size === t.items.length;
        this.listEl.innerHTML = `<p>${done.size} / ${t.items.length} kész ${full ? '<span class="ok">✓ a lista teljes: a munka fotói megvannak</span>' : ''}${t.note ? `<br><span class="dim">${esc(t.note)}</span>` : ''}</p>` +
          rows.map((r) => `<div class="srow ${r.i === this.cur ? 'cur' : ''}" data-i="${r.i}">${r.p ? `<img alt="" src="${r.p.thumb}">` : '<i>○</i>'}<span>${esc(r.name)}${r.p ? `<small>${esc(KC.fmtT(r.p.t))}${r.p.gps ? ' · hely' : ''}</small>` : ''}</span><b>${r.p ? '✓' : ''}</b></div>`).join('');
        this.listEl.querySelectorAll('.srow').forEach((el) => el.addEventListener('click', () => { this.cur = +el.dataset.i; this.refresh(); }));
        if (KC.active && KC.active.id === id) KC.status(this.cur != null ? 'most: ' + t.items[this.cur] : 'kész');
      },
      async shoot() {
        const t = this.tplNow();
        if (this.cur == null) { KC.toast('A lista kész'); return; }
        const name = t.items[this.cur];
        await KC.snap({ list: this.tpl, job: this.job, item: this.cur, purpose: name, cap: name });
        KC.toast('Mentve', name, true); this.cur = null; await this.refresh();
      },
      start() { this.refresh(); },
    });
  }
  shotList('lista', 'Képlista', 'Munkatípusonként a kötelező fotók listája. A hiányzók állnak elöl; a ◉ a kijelölt tételt fotózza, és a következő hiányzóra lép. A munka akkor kész, ha minden tételnek van fotója.', [
    { id: 'felmeres', name: 'Felmérés (ajánlat előtt)', items: ['Mérőhely kívülről', 'Mérőóra közelről (gyári szám, állás)', 'Főelosztó zárva', 'Főelosztó nyitva', 'Főelosztó feliratai', 'Csatlakozás, bekötés', 'Helyiségek (fotópontok)', 'Nagyfogyasztók (bojler, klíma, tűzhely)', 'Hibák, hiányosságok'] },
    { id: 'felulvizsgalat', name: 'Felülvizsgálat', items: ['Elosztó nyitva', 'Hiba közelről', 'Hiba környezete', 'Mérőműszer kijelzője', 'Javítás után'] },
    { id: 'atadas', name: 'Átadás', items: ['Elosztó kész, feliratozva', 'Mérőhely kész', 'Szerelvények (minta)', 'Kábelnyomvonal zárás előtt', 'Takarítás után'] },
  ]);
  shotList('dso', 'DSO / MEE képlisták', 'Az elosztói engedélyes (E.ON, MVM) és az MEE nyomtatványai szerinti fotók, mindegyik dátummal és (ha engedted) hellyel. A tételek vázlatok: a nyomtatványok pontos listája még ellenőrzésre vár.', [
    { id: 'plomba', name: 'Plombabontás (E.ON / MVM)', note: 'Dátumozott fotó a mérőhelyről bontás előtt és után.', items: ['Mérőhely előtte (zárva, a plomba látszik)', 'Plomba közelről (a szám olvasható)', 'Mérő gyári száma', 'Mérőállás bontás előtt', 'Mérőhely a munka után', 'Mérőállás a munka után'] },
    { id: 'csatlakozas', name: 'Új csatlakozás / teljesítménybővítés', items: ['Csatlakozási pont / oszlop', 'Mérőszekrény kívülről (felirattal)', 'Mérőszekrény belseje', 'Főbiztosító / kismegszakító névleges értéke', 'Mérő és gyári száma', 'Földelés, EPH csatlakozás', 'Típustábla (méretezési adatok)'] },
    { id: 'hmke', name: 'HMKE (napelem) mérőhely', items: ['Inverter típustábla', 'AC leválasztó', 'DC leválasztó, túlfeszültség-védelem', 'Kétirányú mérő', 'Figyelmeztető feliratok', 'A napelemmező áttekintő képe'] },
    { id: 'mee', name: 'MEE felülvizsgálati fotók', items: ['Elosztó általános képe', 'Védővezető-csatlakozások', 'Hibás pontok', 'Mérési eredmények (műszer)'] },
  ]);

  // ---------------- 4 · Típustábla OCR ----------------
  const FIELDS = [
    ['Feszültség', /\b(\d{2,3}(?:[\/-]\d{2,3})?)\s?V(?:AC|DC|~)?\b/i], ['Áram', /\b(\d{1,4}(?:[.,]\d+)?)\s?A\b/], ['Teljesítmény', /\b(\d+(?:[.,]\d+)?)\s?(kW|W|kVA|VA)\b/],
    ['Frekvencia', /\b(\d{2})\s?Hz\b/i], ['IP védettség', /(?:^|[^A-Z0-9])[I1l|]P\s?(\d{2})\b/i, (m) => 'IP' + m[1]],   // OCR reads I as 1, l or |
    ['Kioldási jelleg', /\b([BCDK])\s?(\d{1,3})\b/], ['Érzékenység', /\b(\d{2,3})\s?mA\b/],
    ['Gyári szám', /(?:S\s?\/\s?N|Ser(?:ial)?\.?\s?No\.?|Gy(?:ári)?\.?\s?sz(?:ám)?\.?)[\s:.#]*([A-Z0-9][A-Z0-9\-\/]{3,})/i, (m) => m[1]],
    ['Típus', /(?:T[iíy]pus|Type|Typ)[\s:.]*([A-Z0-9][\w\-\/.]{2,})/i, (m) => m[1]], ['Év', /\b(19[89]\d|20[0-4]\d)\b/],
  ];
  KC.fields = (text) => { const out = []; for (const [k, re, f] of FIELDS) { const m = re.exec(text); if (m) out.push([k, f ? f(m) : m[0].trim()]); } return out; };
  /** OCR on the picture (or the stage rectangle the user drew), with progress on the card. */
  KC.ocrFrame = async (card, o) => {
    o = o || {};
    if (KC.ocr.busy) return null;
    KC.ocr.busy = true;
    try {
      const r = card.rect, c = r ? KC.crop(r[0], r[1], r[2], r[3], 1400) : KC.grab(1600);
      card.out.innerHTML = '<span class="dim">olvasás…</span>';
      return await KC.ocr.read(c, Object.assign({ progress: (m) => { if (m.status && card.out) card.out.innerHTML = `<span class="dim">${esc(m.status)} ${m.progress ? Math.round(m.progress * 100) + '%' : ''}</span>`; } }, o));
    } finally { KC.ocr.busy = false; }
  };
  /** A drag on the stage draws the reading frame (u0, v0, u1, v1). */
  KC.rectPointer = (card) => function (type, u, v) {
    if (type === 'down') card.drag = [u, v, u, v];
    else if (type === 'move' && card.drag) { card.drag[2] = u; card.drag[3] = v; }
    else if (type === 'up' && card.drag) { const d = card.drag; card.drag = null; card.rect = Math.abs(d[2] - d[0]) > 0.03 && Math.abs(d[3] - d[1]) > 0.03 ? [Math.min(d[0], d[2]), Math.min(d[1], d[3]), Math.max(d[0], d[2]), Math.max(d[1], d[3])] : null; KC.status(card.rect ? 'keret kijelölve' : 'egész kép'); }
  };
  KC.drawRect = (card, g, ctx) => { const r = card.drag || card.rect; if (r) KC.boxUV(g, ctx, r[0], r[1], r[2], r[3], '#d6c28f', card.drag ? '' : 'olvasott terület'); };
  KC.card('tabla', {
    title: 'Típustábla OCR', idle: 'húzz keretet a táblára, vagy olvass mindent',
    what: 'A típustábla vagy címke szövege magyar + angol OCR-rel (Tesseract, a telefonon), a számok mezőkbe: feszültség, áram, teljesítmény, IP, kioldási jelleg, gyári szám, típus, év. Húzz keretet a képen a táblára (gyorsabb és pontosabb). „Magától”: 3 másodpercenként olvas.',
    ui(ctl) {
      ctl.append(btn('Olvasás most', () => this.read(), 'btn sm'));
      this.auto = h('label', {}, '<input type="checkbox"> magától 3 s-onként'); ctl.append(this.auto);
    },
    pointer(type, u, v) { KC.rectPointer(this)(type, u, v); },
    draw(g, ctx) { KC.drawRect(this, g, ctx); },
    frame(ctx) { if (this.auto.querySelector('input').checked && !KC.ocr.busy && ctx.t - (this.at || 0) > 3000) { this.at = ctx.t; this.read(); } },
    stop() { this.rect = null; },
    async read() {
      try {
        const r = await KC.ocrFrame(this);
        if (!r) return;
        const f = KC.fields(r.text);
        this.out.innerHTML = `<p>${f.length} mező · ${r.ms} ms · ${r.words.length} szó</p><div class="chips">${f.map(([k, v]) => `<button data-v="${esc(v)}"><b>${esc(k)}</b> ${esc(v)}</button>`).join('')}</div><pre>${esc(r.text || '(nincs szöveg)')}</pre>`;
        this.out.querySelectorAll('.chips button').forEach((b) => b.addEventListener('click', () => KC.copy(b.dataset.v)));
        this.last = f;
      } catch (e) { this.out.innerHTML = `<span class="bad">OCR: ${esc(e.message)}</span>`; }
    },
  });

  // ---------------- 5 · Adatvédelem: faces → blur, personal flag, no GPS out ----------------
  KC.card('adat', {
    title: 'Adatvédelem: arc elmosás, GPS nélkül ki', idle: 'arckeresés fut · ◉ személyes fotó',
    what: 'Arckereső fut a képen (MediaPipe BlazeFace, a telefonon). A ◉ személyesnek jelölt fotót vesz: az eredeti a telefonon marad, a kiadott másolaton az arcok elmosva és nincs benne EXIF / GPS (ezt az oldal visszaolvasva ellenőrzi).',
    async start() { this.det = await KC.mp.task('FaceDetector', 'fd', { runningMode: 'VIDEO', minDetectionConfidence: 0.5 }); this.faces = []; },
    frame(ctx) {
      if (!this.det || ctx.frozen || ctx.t - (this.at || 0) < 90) return;
      this.at = ctx.t;
      const v = KC.$('vid'); if (v.readyState < 2) return;
      const r = this.det.detectForVideo(v, Math.round(ctx.t));
      this.faces = (r.detections || []).map((d) => { const b = d.boundingBox; return [b.originX / ctx.vw, b.originY / ctx.vh, (b.originX + b.width) / ctx.vw, (b.originY + b.height) / ctx.vh, d.categories && d.categories[0] ? d.categories[0].score : 0]; });
      if (ctx.t - (this.uiAt || 0) > 400) { this.uiAt = ctx.t; KC.status(`${this.faces.length} arc`); }
    },
    draw(g, ctx) { for (const f of this.faces || []) KC.boxUV(g, ctx, f[0], f[1], f[2], f[3], '#e39d93', `arc ${Math.round(f[4] * 100)}%`); },
    async shoot() {
      const pad = (f) => [Math.max(0, f[0] - 0.02), Math.max(0, f[1] - 0.03), Math.min(1, f[2] + 0.02), Math.min(1, f[3] + 0.02)];
      const rec = await KC.snap({ personal: true, faces: (this.faces || []).map(pad), cap: 'személyes' });
      const copy = await KC.exportCopy(rec, { blur: true });
      const ex0 = await KC.exif(rec.blob), ex1 = await KC.exif(copy);
      const url = URL.createObjectURL(copy);
      this.out.innerHTML = kv([['arcok', rec.faces.length], ['személyes', 'igen'], ['kiadott: EXIF', ex1.exif ? 'VAN' : 'nincs'], ['kiadott: GPS', ex1.gps ? 'VAN' : 'nincs'], ['eredeti: EXIF', ex0.exif ? 'van' : 'nincs']]) +
        `<div class="thumbs"><figure><img alt="" src="${rec.thumb}"><figcaption>eredeti (marad)</figcaption></figure><figure><img alt="" src="${url}"><figcaption>kiadott másolat</figcaption></figure></div>` +
        `<p class="${ex1.gps || ex1.exif ? 'bad' : 'ok'}">${ex1.gps || ex1.exif ? 'A másolatban metaadat maradt!' : '✓ A kiadott másolat elmosott, metaadat nélküli.'}</p>`;
    },
  });

  // ---------------- 6 · Idő és hely: in the data; a stamp only on the exported copy ----------------
  KC.card('hely', {
    orient: true, title: 'Idő és hely, bélyeg csak a másolaton', idle: 'hely keresése…',
    what: 'Az idő és a GPS-hely a fotó adataiba kerül (nem a képbe). A ◉ után két kép: az eredeti tiszta marad, a kiadott másolat alján bélyeg (dátum, idő, koordináta ± pontosság, cél). A hely engedélyt kér.',
    async start() {
      this.pos = null; KC.orient.start().catch(() => {});
      try { this.pos = await KC.geo.get(); KC.status(`±${Math.round(this.pos.acc)} m`); } catch (e) { KC.status('hely nélkül'); this.out.innerHTML = `<span class="warn">${esc(e.message)}</span>`; }
      this.show();
    },
    frame(ctx) { if (ctx.t - (this.at || 0) > 1000) { this.at = ctx.t; this.show(); } },
    show() {
      const p = this.pos || KC.geo.last, o = KC.orient.angles();
      this.live = kv([['idő', KC.fmtT(Date.now())], ['szélesség', p ? p.lat.toFixed(5) : ''], ['hosszúság', p ? p.lon.toFixed(5) : ''], ['pontosság', p ? `±${Math.round(p.acc)} m` : ''], ['irány', o && o.heading != null ? Math.round(o.heading) + '°' : '']]);
      if (!this.shown) this.out.innerHTML = this.live;
    },
    async shoot() {
      const rec = await KC.snap({ cap: 'idő + hely', purpose: 'Helyszín' });
      const st = await KC.stamped(rec);
      const blob = await KC.toBlob(st);
      this.shown = true;
      this.out.innerHTML = this.live + `<div class="thumbs"><figure><img alt="" src="${rec.thumb}"><figcaption>eredeti, tiszta</figcaption></figure><figure><img alt="" src="${URL.createObjectURL(blob)}"><figcaption>kiadott, bélyeggel</figcaption></figure></div>` +
        `<pre>${esc(JSON.stringify({ t: new Date(rec.t).toISOString(), gps: rec.gps || null, heading: rec.heading == null ? null : rec.heading, pitch: rec.pitch == null ? null : rec.pitch }, null, 1))}</pre>`;
    },
  });

  // ---------------- 7 · Előtte / utána (ghost, slider, progress over days) ----------------
  KC.card('elotte', {
    title: 'Előtte / utána, szellemképpel', cam: 'environment', idle: 'Előtte ◉',
    what: 'Előbb az „előtte” fotó; utána a keresőn áttetszően látszik (szellemkép), így ugyanonnan, ugyanúgy fotózod az „utána” képet. A pár csúszkával vethető össze. Egy előtte-képhez több utána is jöhet (előrehaladás napokon át).',
    ui(ctl) {
      this.role = 'elotte';
      this.rb = btn('most: ELŐTTE', () => { this.role = this.role === 'elotte' ? 'utana' : 'elotte'; this.rb.textContent = 'most: ' + (this.role === 'elotte' ? 'ELŐTTE' : 'UTÁNA'); KC.status(this.role === 'elotte' ? 'Előtte ◉' : 'Utána ◉'); });
      const op = h('label', {}, 'szellemkép <input type="range" min="0" max="0.8" step="0.05" value="0.4">'); this.op = op.querySelector('input');
      ctl.append(this.rb, op, btn('Új pár', () => { this.pair = null; this.ghost = null; this.role = 'elotte'; this.rb.textContent = 'most: ELŐTTE'; this.show(); }));
      this.view = h('div'); this.out.after(this.view); this.show();
    },
    async shoot() {
      if (this.role === 'elotte') {
        const r = await KC.snap({ cap: 'előtte', pair: KC.uid(), role: 'elotte' });
        this.pair = r.pair; this.ghost = await KC.imgOf(r); this.role = 'utana'; this.rb.textContent = 'most: UTÁNA'; KC.status('Utána ◉ (a szellemkép a helyére igazít)');
      } else {
        if (!this.pair) { KC.toast('Előbb az előtte-kép'); return; }
        await KC.snap({ cap: 'utána', pair: this.pair, role: 'utana' });
        KC.toast('Pár kész', 'csúszkával összevethető', true);
      }
      this.show();
    },
    draw(g, ctx) {
      if (!this.ghost || this.role !== 'utana') return;
      const [x0, y0] = ctx.map(0, 0), [x1, y1] = ctx.map(1, 1);
      g.save(); g.globalAlpha = +this.op.value;
      if (x1 < x0) { g.translate(x0, 0); g.scale(-1, 1); g.drawImage(this.ghost, 0, y0, x0 - x1, y1 - y0); } else g.drawImage(this.ghost, x0, y0, x1 - x0, y1 - y0);
      g.restore();
    },
    async show() {
      const ph = await KC.photos((p) => p.card === 'elotte');
      const pairs = [...new Set(ph.map((p) => p.pair))].reverse().slice(0, 4);
      this.view.innerHTML = '';
      for (const id of pairs) {
        const b = ph.find((p) => p.pair === id && p.role === 'elotte'), a = ph.filter((p) => p.pair === id && p.role === 'utana');
        if (!b) continue;
        const box = h('div');
        box.innerHTML = `<p class="dim">Pár ${esc(KC.fmtT(b.t))} · ${a.length} utána-kép</p>`;
        if (a.length) {
          const last = a[a.length - 1];
          const cmp = h('div', { className: 'view' }, `<img alt="" src="${URL.createObjectURL(last.blob)}"><img class="top" alt="" src="${URL.createObjectURL(b.blob)}"><input type="range" min="0" max="100" value="50" style="position:absolute;left:4%;right:4%;bottom:6px;width:92%">`);
          const top = cmp.querySelector('.top'), r = cmp.querySelector('input');
          const clip = () => { top.style.clipPath = `inset(0 ${100 - r.value}% 0 0)`; };
          r.oninput = clip; clip(); box.appendChild(cmp);
          const tl = h('div'); box.appendChild(tl); KC.thumbs(tl, [b].concat(a).map((p) => Object.assign({}, p, { cap: (p.role === 'elotte' ? 'előtte ' : 'utána ') + KC.fmtT(p.t).slice(5, 12) })));
        }
        this.view.appendChild(box);
      }
    },
  });

  // ---------------- 8 · Falak zárás előtt; Fotópont (four directions from one point) ----------------
  KC.card('zaras', {
    orient: true, title: 'Falak zárás előtt · Fotópont', cam: 'environment', idle: '◉ a kijelölt falra',
    what: 'Helyiségenként minden fal és a mennyezet, vakolás / gipszkarton előtt: a dobozok és kábelek helye később is megtalálható. Minden fotóhoz irány és dőlés kerül; a következő falhoz az irányváltást mutatja. Fotópont módban egy pontból négy irány, 90°-onként.',
    ui(ctl) {
      this.mode = 'zaras'; this.room = 'Konyha'; this.cur = 0;
      const m = h('select', {}, '<option value="zaras">Falak zárás előtt</option><option value="pont">Fotópont (4 irány)</option>');
      m.onchange = () => { this.mode = m.value; this.cur = 0; this.refresh(); };
      const r = h('input', { type: 'text', value: this.room, placeholder: 'helyiség' }); r.onchange = () => { this.room = r.value.trim() || 'Helyiség'; this.cur = 0; this.refresh(); };
      ctl.append(m, r);
      this.listEl = h('div'); ctl.after(this.listEl); this.refresh();
    },
    items() { return this.mode === 'pont' ? ['1. irány', '2. irány (+90°)', '3. irány (+180°)', '4. irány (+270°)'] : ['1. fal (szemben a bejárattal)', '2. fal (jobbra)', '3. fal', '4. fal (a bejárat fala)', 'Mennyezet', 'Padló / aljzat']; },
    async start() { await KC.orient.start().catch((e) => { this.out.innerHTML = `<span class="warn">${esc(e.message)}</span>`; }); this.refresh(); },
    async refresh() {
      const its = this.items(), ph = await KC.photos((p) => p.card === 'zaras' && p.mode === this.mode && p.room === this.room), done = new Map();
      for (const p of ph) done.set(p.item, p);
      if (done.has(this.cur)) { const n = its.findIndex((x, i) => !done.has(i)); this.cur = n < 0 ? this.cur : n; }
      this.first = done.get(0) && done.get(0).heading;
      this.listEl.innerHTML = `<p>${esc(this.room)}: ${done.size} / ${its.length}</p>` + its.map((name, i) => { const p = done.get(i); return `<div class="srow ${i === this.cur ? 'cur' : ''}" data-i="${i}">${p ? `<img alt="" src="${p.thumb}">` : '<i>○</i>'}<span>${esc(name)}${p ? `<small>${p.heading == null ? 'irány nélkül' : p.heading + '°'} · dőlés ${p.pitch == null ? '?' : p.pitch + '°'}</small>` : ''}</span><b>${p ? '✓' : ''}</b></div>`; }).join('');
      this.listEl.querySelectorAll('.srow').forEach((el) => el.addEventListener('click', () => { this.cur = +el.dataset.i; this.refresh(); }));
    },
    target() {
      if (this.first == null || this.cur === 0) return null;
      if (this.mode === 'zaras' && this.cur >= 4) return null;
      return (this.first + 90 * this.cur) % 360;
    },
    frame(ctx) {
      if (ctx.t - (this.at || 0) < 250) return; this.at = ctx.t;
      const o = KC.orient.angles(), tg = this.target();
      let s = o ? `irány ${o.heading == null ? '—' : Math.round(o.heading) + '°'} · dőlés ${Math.round(o.pitch)}°` : 'nincs mozgásérzékelő';
      if (o && o.heading != null && tg != null) { const d = ((tg - o.heading + 540) % 360) - 180; s += Math.abs(d) < 12 ? ' · ✓ jó irány' : ` · fordulj ${d > 0 ? 'jobbra' : 'balra'} ${Math.round(Math.abs(d))}°`; }
      if (this.mode === 'zaras' && this.cur === 4 && o) s += o.pitch > 50 ? ' · ✓ fel' : ' · fordítsd felfelé';
      KC.status(s);
    },
    async shoot() {
      const its = this.items();
      await KC.snap({ mode: this.mode, room: this.room, item: this.cur, cap: `${this.room}: ${its[this.cur]}`, purpose: this.mode === 'pont' ? 'Fotópont' : 'Zárás előtt' });
      KC.toast('Mentve', its[this.cur], true);
      this.cur = Math.min(its.length - 1, this.cur + 1); this.refresh();
    },
  });

  // ---------------- 9 · Fotó-jegyzőkönyv; the walk page ----------------
  KC.report = async (o) => {
    o = o || {};
    const ph = (await KC.photos()).filter((p) => !p.of && (o.filter ? o.filter(p) : true));
    const sig = await KC.db.get('items', 'alairas').catch(() => null);
    const by = new Map(); for (const p of ph) { const k = p.purpose || p.cap || 'Egyéb'; if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
    const img = async (p) => { const c = KC.grab(900, await KC.imgOf(p)); return c.toDataURL('image/jpeg', 0.8); };
    let figs = '';
    const seq = o.walk ? ph : [...by.values()].flat();
    let i = 0;
    for (const p of seq) {
      i++;
      figs += `<figure><img src="${await img(p)}" alt=""><figcaption><b>${o.walk ? i + '. megálló · ' : ''}${esc(p.purpose || p.cap || '')}</b> · ${esc(KC.fmtT(p.t))}` +
        `${p.gps ? ` · ${p.gps.lat.toFixed(5)}, ${p.gps.lon.toFixed(5)}` : ''}${p.heading != null ? ` · ${p.heading}°` : ''}${p.note ? `<br>${esc(p.note)}` : ''}</figcaption></figure>`;
    }
    const sum = [...by.entries()].map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v.length}</td></tr>`).join('');
    return `<!DOCTYPE html><html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${o.walk ? 'Bejárás' : 'Fotó-jegyzőkönyv'}</title>` +
      '<style>body{font:14px/1.45 system-ui,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0 0 4px}table{border-collapse:collapse;margin:10px 0}td,th{border:1px solid #bbb;padding:4px 8px;text-align:left}' +
      'figure{margin:0 0 18px;break-inside:avoid}figure img{max-width:100%;max-height:70vh;display:block;border:1px solid #ccc}figcaption{font-size:12.5px;color:#333;margin-top:4px}.sig img{max-width:320px;border-bottom:1px solid #333}@media print{body{margin:10mm}}</style></head><body>' +
      `<h1>${o.walk ? 'Bejárás' : 'Fotó-jegyzőkönyv'}</h1><p>${esc(o.job || 'Munka')} · készült ${esc(KC.fmtT(Date.now()))} · ${ph.length} fotó · VRG Kamera teszter</p>` +
      (o.walk ? '' : `<table><tr><th>Cél</th><th>Fotó</th></tr>${sum}</table>`) + figs +
      (sig && sig.png ? `<div class="sig"><p>${esc(sig.text || '')}</p><img src="${sig.png}" alt="aláírás"><p>${esc(sig.name || '')} · ${esc(KC.fmtT(sig.t))}</p></div>` : '') + '</body></html>';
  };
  KC.card('jkv', {
    title: 'Fotó-jegyzőkönyv · bejárás', cam: false,
    what: 'A telefonon lévő fotókból nyomtatható jegyzőkönyv: összesítő cél szerint, minden fotó idővel, hellyel, iránnyal, megjegyzéssel, a végén az aláírás (ha van). A bejárás-oldal ugyanez időrendben, megállónként. Megnyitva a böngésző nyomtatásával PDF lesz belőle.',
    ui(ctl) {
      const job = h('input', { type: 'text', value: 'Teszt munka', placeholder: 'munka' });
      const go = (walk, dl) => async () => {
        this.out.innerHTML = '<span class="dim">készül…</span>';
        const html = await KC.report({ walk, job: job.value });
        this.html = html;
        const n = (html.match(/<figure>/g) || []).length;
        this.out.innerHTML = `<p class="ok">${walk ? 'Bejárás' : 'Jegyzőkönyv'}: ${n} fotó, ${(html.length / 1024).toFixed(0)} kB.</p>`;
        if (dl) KC.download(walk ? 'bejaras.html' : 'foto-jegyzokonyv.html', html, 'text/html');
        else { const w = window.open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), '_blank'); if (!w) this.out.innerHTML += '<p class="warn">A felugró ablakot a böngésző letiltotta: használd a letöltést.</p>'; }
      };
      ctl.append(job, btn('Jegyzőkönyv megnyitása', go(false, false), 'btn sm'), btn('Letöltés (.html)', go(false, true)), btn('Bejárás-oldal', go(true, false)));
    },
  });

  // ---------------- 10 · Jelölés (+ elmosás) ----------------
  KC.card('jelol', {
    title: 'Jelölés és elmosás', cam: false,
    what: 'Nyíl, kör, keret, toll, szöveg, számozott pont és elmosás (téglalap, ecset) egy fotóra. Az eredeti érintetlen marad: a jelölések adatként mellette, a „Mentés másolatként” új, jelölt képet ad. Válassz egy fotót a listából (előbb fotózz a Saját kereső vagy a Fotó céllal kártyán).',
    ui(ctl) {
      ctl.append(btn('Fotók frissítése', () => this.pick()));
      this.gal = h('div'); ctl.after(this.gal); this.ed = null; this.edBox = h('div'); this.out.after(this.edBox);
      this.pick();
    },
    async pick() {
      const ph = (await KC.photos((p) => !p.of)).slice(-12).reverse();
      if (!ph.length) { this.out.innerHTML = '<span class="dim">Még nincs fotó: fotózz egy másik kártyán.</span>'; return; }
      KC.thumbs(this.gal, ph, (r) => this.edit(r), this.sel);
      if (!this.ed) this.edit(ph[0]);
    },
    edit(rec) {
      this.sel = rec.id;
      this.ed = KC.editor(this.edBox, rec, (out) => { this.out.innerHTML = `<p class="ok">✓ Jelölt másolat mentve (${out.marks.length} jelölés); az eredeti érintetlen.</p>`; });
      this.gal.querySelectorAll('figure').forEach((f) => f.classList.toggle('sel', f.dataset.id === rec.id));
    },
  });
})();
