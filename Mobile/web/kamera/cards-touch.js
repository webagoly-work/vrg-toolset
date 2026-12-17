// VRG Kamera teszter · cards: the Founder's two (2026-12-17). Touch-to-scan: the Kézjel hand pipeline (hands.js, the
// same tracker as the Kézjel tester) follows the index fingertip; holding it still on a thing (or pinching) finds the
// thing under it (interactive segmentation at the tip, else the object detector's box, else a region), crops it, labels
// it (code, text, class) and keeps it on this phone. Paper buttons: a VRG card or a QR code on paper is a button that
// fires when the fingertip touches it. A synthetic Kézjel hand (synth.js) stands in for a real one in demo mode and in
// the Playwright test; the object side always runs on the real camera picture.
(function () {
  'use strict';
  const { esc, h, btn, kv } = KC;
  const TAU = Math.PI * 2;

  // ---------------- a ZIP writer (stored, no compression): exports carry pictures as they are ----------------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  /** files: [{ name, data: Uint8Array | string | Blob }] → a .zip Blob */
  KC.zip = async (files) => {
    const enc = new TextEncoder(), parts = [], dir = [];
    let off = 0;
    const now = new Date(), dosT = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), dosD = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    for (const f of files) {
      const data = f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const name = enc.encode(f.name), crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dosT, true); lh.setUint16(12, dosD, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(lh.buffer, name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dosT, true); ch.setUint16(14, dosD, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      dir.push(ch.buffer, name);
      off += 30 + name.length + data.length;
    }
    const dirLen = dir.reduce((s, x) => s + x.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, dirLen, true); end.setUint32(16, off, true);
    return new Blob(parts.concat(dir, [end.buffer]), { type: 'application/zip' });
  };
  const dataUrlBytes = (u) => { const b = atob(u.split(',')[1]); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };

  // ---------------- what is under the fingertip ----------------
  /** The convex hull of the hand's points (u, v), grown by pad: the hand is not the object. */
  function handHull(hand, pad) {
    const P = hand.image.map((p) => [p[0], p[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of P.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    const H = lo.slice(0, -1).concat(up.slice(0, -1));
    const cx = H.reduce((s, p) => s + p[0], 0) / H.length, cy = H.reduce((s, p) => s + p[1], 0) / H.length;
    return H.map(([x, y]) => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return [x + dx / l * pad, y + dy / l * pad]; });
  }
  const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  /** The point just past the fingertip, along the finger: the thing touched, not the finger. */
  KC.touchPoint = (r, ahead) => {
    const im = r.hand.image, dx = im[8][0] - im[7][0], dy = im[8][1] - im[7][1], l = Math.hypot(dx, dy) || 1;
    return [KC.clamp(r.tip[0] + dx / l * (ahead || 0.03), 0, 1), KC.clamp(r.tip[1] + dy / l * (ahead || 0.03), 0, 1)];
  };
  /** Interactive segmentation (magic_touch) at p; the region holding p, the hand left out → box or null. */
  async function segBox(canvas, p, hull) {
    const seg = await KC.mp.task('InteractiveSegmenter', 'iseg', { outputCategoryMask: true, outputConfidenceMasks: false }, 'CPU');
    let box = null, frac = 0;
    seg.segment(canvas, { keypoint: { x: p[0], y: p[1] } }, (res) => {
      const m = res.categoryMask; if (!m) return;
      const W = m.width, H = m.height, a = m.getAsUint8Array(), px = KC.clamp(Math.round(p[0] * (W - 1)), 0, W - 1), py = KC.clamp(Math.round(p[1] * (H - 1)), 0, H - 1);
      const want = a[py * W + px], seen = new Uint8Array(W * H), st = [py * W + px];
      let x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0;
      seen[st[0]] = 1;
      while (st.length) {
        const i = st.pop(), x = i % W, y = (i / W) | 0;
        if (hull && inPoly(hull, x / W, y / H)) continue;
        n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const j of [i - 1, i + 1, i - W, i + W]) {
          if (j < 0 || j >= W * H || seen[j] || (j % W === 0 && i % W === W - 1) || (i % W === 0 && j % W === W - 1)) continue;
          seen[j] = 1; if (a[j] === want) st.push(j);
        }
      }
      frac = n / (W * H);
      if (n > 30) box = [x0 / W, y0 / H, (x1 + 1) / W, (y1 + 1) / H];
    });
    return box && frac > 0.002 && frac < 0.5 ? { box, frac } : null;
  }
  /** The object detector's smallest box that holds p (people left out: the hand is one). */
  async function detBox(canvas, p) {
    const det = await KC.mp.task('ObjectDetector', 'od', { runningMode: 'IMAGE', scoreThreshold: 0.3, maxResults: 10 });
    const r = det.detect(canvas), W = canvas.width, H = canvas.height;
    let best = null;
    for (const d of r.detections || []) {
      const b = d.boundingBox, c = d.categories[0] || {}, u0 = b.originX / W, v0 = b.originY / H, u1 = (b.originX + b.width) / W, v1 = (b.originY + b.height) / H;
      if (c.categoryName === 'person' || p[0] < u0 || p[0] > u1 || p[1] < v0 || p[1] > v1) continue;
      const area = (u1 - u0) * (v1 - v0);
      if (!best || area < best.area) best = { box: [u0, v0, u1, v1], area, label: c.categoryName, score: c.score };
    }
    return best;
  }
  const grow = (b, k) => { const w = b[2] - b[0], hh = b[3] - b[1]; return [KC.clamp(b[0] - w * k, 0, 1), KC.clamp(b[1] - hh * k, 0, 1), KC.clamp(b[2] + w * k, 0, 1), KC.clamp(b[3] + hh * k, 0, 1)]; };
  /** Find, crop and label the thing at p of the current picture: { box, how, crop, label, kind, code, text, det, cls }. */
  KC.scanAt = async (p, o) => {
    o = o || {};
    const full = KC.grab(960), hull = o.hand ? handHull(o.hand, 0.015) : null, out = { tip: p, tried: [] };
    const mode = o.mode || 'auto';
    if (mode === 'auto' || mode === 'seg') {
      try { const s = await segBox(full, p, hull); out.tried.push('szegmentálás' + (s ? '' : ' (nincs)')); if (s) { out.box = s.box; out.how = 'szegmentálás'; } } catch (e) { out.tried.push('szegmentálás: ' + e.message); }
    }
    if (!out.box && (mode === 'auto' || mode === 'det')) {
      try { const d = await detBox(full, p); out.tried.push('tárgyfelismerő' + (d ? '' : ' (nincs)')); if (d) { out.box = d.box; out.how = 'tárgyfelismerő'; out.det = { label: d.label, score: Math.round(d.score * 100) / 100 }; } } catch (e) { out.tried.push('tárgyfelismerő: ' + e.message); }
    }
    if (!out.box) { const r = o.region || 0.14; out.box = [KC.clamp(p[0] - r, 0, 1), KC.clamp(p[1] - r * 4 / 3, 0, 1), KC.clamp(p[0] + r, 0, 1), KC.clamp(p[1] + r * 4 / 3, 0, 1)]; out.how = 'terület'; }
    const b = grow(out.box, 0.06);
    out.crop = KC.crop(b[0], b[1], b[2], b[3], 360, full);
    // the label: a code beats text beats a class
    try { const c = await KC.codes.detect(out.crop); if (c.length) out.code = { text: c[0].text, format: c[0].format }; } catch (e) { /* no code engine */ }
    if (!out.code && o.ocr) { try { const t = await KC.ocr.read(out.crop, { psm: 6 }); const line = t.text.split('\n').map((s) => s.trim()).find((s) => s.length >= 3); if (line) out.text = line.slice(0, 60); } catch (e) { /* no OCR */ } }
    if (o.classify !== false) {
      try {
        const ic = await KC.mp.task('ImageClassifier', 'ic', { runningMode: 'IMAGE', maxResults: 3 });
        const r = ic.classify(out.crop), cats = (r.classifications && r.classifications[0] && r.classifications[0].categories) || [];
        out.cls = cats.map((c) => ({ label: c.categoryName, score: Math.round(c.score * 100) / 100 }));
      } catch (e) { /* no classifier */ }
    }
    out.label = out.code ? out.code.text : out.text ? out.text : out.det ? out.det.label : out.cls && out.cls[0] && out.cls[0].score >= 0.2 ? out.cls[0].label : 'ismeretlen tárgy';
    out.kind = out.code ? 'kód' : out.text ? 'szöveg' : out.det ? 'tárgy' : 'terület';
    return out;
  };

  // ---------------- dwell: the ring that fills under a still fingertip ----------------
  /** A dwell meter: feed it (point or null, t); it returns { p, progress, fire }. */
  KC.dweller = (o) => {
    o = Object.assign({ ms: 800, still: 0.03, rearm: 0.06 }, o || {});
    const st = { since: 0, at: null, cool: null };
    return {
      o,
      reset() { st.since = 0; st.at = null; },
      feed(p, t) {
        if (!p) { st.since = 0; st.at = null; st.cool = null; return { p: null, progress: 0, fire: false }; }
        if (st.cool) { if (Math.hypot(p[0] - st.cool[0], p[1] - st.cool[1]) > o.rearm) st.cool = null; else return { p, progress: 0, fire: false, cooling: true }; }
        if (!st.at || Math.hypot(p[0] - st.at[0], p[1] - st.at[1]) > o.still) { st.at = p.slice(); st.since = t; }
        const progress = Math.min(1, (t - st.since) / o.ms);
        if (progress >= 1) { st.cool = p.slice(); st.since = 0; st.at = null; return { p, progress: 1, fire: true }; }
        return { p, progress, fire: false };
      },
    };
  };
  KC.ring = (g, ctx, u, v, progress, color, cooling) => {
    const [x, y] = ctx.map(u, v), r = 22 * ctx.d;
    g.lineWidth = 3 * ctx.d; g.strokeStyle = 'rgba(15,15,15,.6)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    g.strokeStyle = cooling ? 'rgba(242,242,239,.35)' : color || '#a9bad3'; g.lineWidth = 4 * ctx.d;
    g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * (cooling ? 1 : progress)); g.stroke();
    g.fillStyle = '#f2f2ef'; g.beginPath(); g.arc(x, y, 3 * ctx.d, 0, TAU); g.fill();
  };

  // the hand of a touch card: the real one (Kézjel tracker) or the demo hand at the last pointer spot
  const handOf = (card, ctx) => {
    if (card.demo) return KC.hands.read(KC.hands.synth(card.demo[0], card.demo[1], card.demoPose || 'point'), ctx.t);
    return KC.hands.detect(ctx.t);
  };
  const demoUi = (card, ctl) => {
    const l = h('label', {}, '<input type="checkbox"> demó kéz (koppints a képre)');
    card.demoBox = l.querySelector('input');
    card.demoBox.onchange = () => {
      card.demo = card.demoBox.checked ? [0.5, 0.5] : null;
      if (!card.demo && KC.active && KC.active.def === card) KC.hands.load('hl').catch((e) => { card.out.innerHTML = `<p class="bad">${esc(e.message)}</p>`; });
    };
    ctl.append(l);
  };

  // ---------------- ★ Érintéses beolvasás ----------------
  KC.card('erint', {
    title: 'Érintéses beolvasás (ujjbeggyel)', idle: 'mutass rá egy tárgyra, és tartsd az ujjad',
    what: 'A Kézjel kézkövetője (ugyanaz, mint a Kézjel teszterben) követi a mutatóujjad hegyét. Tartsd az ujjad egy tárgyon kb. 0,8 másodpercig (kitelik a gyűrű), vagy csippents: a telefon megkeresi az ujj alatti tárgyat (szegmentálás az ujjbegynél, ha nincs: tárgyfelismerő doboza, ha az sincs: egy terület), kivágja, felcímkézi (kód, szöveg, tárgyosztály), és elmenti a telefonra. Semmi nem megy fel sehová; JSON vagy ZIP kiadható.',
    ui(ctl) {
      this.mode = 'auto'; this.trig = 'dwell';
      const m = h('select', {}, '<option value="auto">auto: szegmentálás → tárgy → terület</option><option value="seg">csak szegmentálás</option><option value="det">csak tárgyfelismerő</option><option value="area">csak terület</option>');
      m.onchange = () => { this.mode = m.value; };
      const tg = h('select', {}, '<option value="dwell">ráhelyezés (tartás)</option><option value="pinch">csippentés</option>');
      tg.onchange = () => { this.trig = tg.value; };
      const ms = h('label', {}, 'tartás <input type="range" min="500" max="1200" step="50" value="800"> <span>0,8 s</span>');
      this.ms = ms.querySelector('input'); this.ms.oninput = () => { ms.querySelector('span').textContent = (this.ms.value / 1000).toFixed(2).replace('.', ',') + ' s'; if (this.dw) this.dw.o.ms = +this.ms.value; };
      const oc = h('label', {}, '<input type="checkbox"> szöveg is (OCR, lassabb)'); this.ocrBox = oc.querySelector('input');
      ctl.append(m, tg, ms, oc); demoUi(this, ctl);
      const ex = h('div', { className: 'ctl' });
      ex.append(btn('JSON kiadás', () => this.export('json')), btn('ZIP kiadás (képekkel)', () => this.export('zip')), btn('Lista törlése', async () => { await KC.db.clear('scans'); this.list(); }));
      this.listEl = h('div'); this.out.after(ex, this.listEl);
      this.list();
    },
    async start() {
      this.dw = KC.dweller({ ms: +this.ms.value });
      this.busy = false; this.r = null; this.pinchWas = false; this.hist = [];
      if (!this.demo) { KC.status('kézkövető töltődik…'); await KC.hands.load('hl'); }
      // the scan engines warm up meanwhile, so the first touch is quick
      KC.mp.task('ObjectDetector', 'od', { runningMode: 'IMAGE', scoreThreshold: 0.3, maxResults: 10 }).catch(() => {});
      KC.mp.task('InteractiveSegmenter', 'iseg', { outputCategoryMask: true, outputConfidenceMasks: false }, 'CPU').catch(() => {});
    },
    stop() { this.r = null; },
    pointer(type, u, v) { if (this.demo && (type === 'down' || type === 'move')) this.demo = [u, v]; },
    frame(ctx) {
      if (this.busy || ctx.frozen) return;
      if (!this.demo && !KC.hands.inst) return;
      const r = this.r = handOf(this, ctx);
      const pointing = r && (r.pose === 'POINT' || (this.trig === 'pinch' && r.pose === 'PINCH'));
      // keep the last steady pointing spot: a pinch fires there, not where the pinch closes
      if (r && r.pose === 'POINT') { this.hist.push([ctx.t, KC.touchPoint(r)]); while (this.hist.length && ctx.t - this.hist[0][0] > 600) this.hist.shift(); }
      let fire = null;
      if (this.trig === 'dwell') {
        const s = this.st = this.dw.feed(r && r.pose === 'POINT' ? r.tip : null, ctx.t);
        if (s.fire) fire = KC.touchPoint(r);
      } else {
        const pin = !!(r && r.pose === 'PINCH');
        if (pin && !this.pinchWas && this.hist.length) fire = this.hist[0][1];
        this.pinchWas = pin; this.st = null;
      }
      if (ctx.t - (this.uiAt || 0) > 300) { this.uiAt = ctx.t; KC.status(r ? (window.Kezjel.POSE_HU[r.pose] || r.pose) + (pointing ? '' : ' · mutass a mutatóujjal') : 'nincs kéz a képen'); }
      if (fire) this.scan(fire, r && r.hand);
    },
    draw(g, ctx) {
      const r = this.r;
      if (r) KC.hands.draw(g, ctx, r.hand, this.demo ? 'rgba(214,194,143,.9)' : 'rgba(242,242,239,.8)');
      if (r && this.st && this.st.p) KC.ring(g, ctx, r.tip[0], r.tip[1], this.st.progress, '#a9bad3', this.st.cooling);
      if (this.last && ctx.t - this.lastAt < 1600) KC.boxUV(g, ctx, ...this.last.box, '#9fc8a6', this.last.label);
      if (this.busy) { const [x, y] = ctx.map(this.busy[0], this.busy[1]); g.strokeStyle = '#d6c28f'; g.lineWidth = 3 * ctx.d; g.beginPath(); g.arc(x, y, 26 * ctx.d, ctx.t / 150, ctx.t / 150 + 4); g.stroke(); }
    },
    async scan(p, hand) {
      this.busy = p; KC.status('keresem az ujj alatti tárgyat…');
      try {
        const s = await KC.scanAt(p, { mode: this.mode === 'area' ? 'none' : this.mode, hand, ocr: this.ocrBox.checked });
        const blob = await KC.toBlob(s.crop, 'image/jpeg', 0.85);
        const rec = { id: KC.uid(), t: Date.now(), label: s.label, kind: s.kind, how: s.how, box: s.box.map((x) => Math.round(x * 1000) / 1000), tip: p.map((x) => Math.round(x * 1000) / 1000),
          code: s.code || null, text: s.text || null, det: s.det || null, cls: s.cls || null, thumb: KC.thumb(s.crop, 200), blob, w: s.crop.width, h: s.crop.height, demo: !!this.demo, tried: s.tried };
        await KC.db.put('scans', rec);
        this.last = rec; this.lastAt = performance.now();
        KC.toast('Mentve', `${s.label} · ${s.how}`, true);
        this.out.innerHTML = kv([['címke', s.label], ['fajta', s.kind], ['hogyan', s.how], ['osztály', s.cls && s.cls[0] ? `${s.cls[0].label} ${Math.round(s.cls[0].score * 100)}%` : '']]) + `<p class="dim">${esc(s.tried.join(' · '))}</p>`;
        this.list();
      } catch (e) { this.out.innerHTML = `<p class="bad">Beolvasás: ${esc(e.message)}</p>`; } finally { this.busy = false; }
    },
    async list() {
      const all = (await KC.db.all('scans')).sort((a, b) => b.t - a.t);
      this.listEl.innerHTML = `<p class="dim">${all.length} mentett tárgy a telefonon</p>` + all.slice(0, 20).map((s) => `<div class="srow" data-id="${esc(s.id)}"><img alt="" src="${s.thumb}"><span>${esc(s.label)}<small>${esc(s.kind)} · ${esc(s.how)} · ${esc(KC.fmtT(s.t))}${s.demo ? ' · demó' : ''}</small></span><b data-del="1">✕</b></div>`).join('');
      this.listEl.querySelectorAll('[data-del]').forEach((x) => x.addEventListener('click', async (e) => { e.stopPropagation(); await KC.db.del('scans', x.closest('.srow').dataset.id); this.list(); }));
    },
    async export(kind) {
      const all = (await KC.db.all('scans')).sort((a, b) => a.t - b.t);
      const items = all.map((s) => ({ id: s.id, t: new Date(s.t).toISOString(), label: s.label, kind: s.kind, how: s.how, box: s.box, tip: s.tip, code: s.code, text: s.text, det: s.det, cls: s.cls, demo: s.demo, image: kind === 'zip' ? `kepek/${s.id}.jpg` : undefined, thumb: kind === 'json' ? s.thumb : undefined }));
      const doc = JSON.stringify({ format: 'vrg-kamera-scans', version: 1, at: new Date().toISOString(), items }, null, 1);
      if (kind === 'json') { KC.download('vrg-kamera-targyak.json', doc); return; }
      const files = [{ name: 'targyak.json', data: doc }];
      for (const s of all) files.push({ name: `kepek/${s.id}.jpg`, data: s.blob || dataUrlBytes(s.thumb) });
      const z = await KC.zip(files);
      KC.download('vrg-kamera-targyak.zip', z);
      this.out.innerHTML = `<p class="ok">ZIP: ${all.length} tárgy, ${(z.size / 1024).toFixed(0)} kB.</p>`;
    },
  });

  // ---------------- ★ Papírgomb ----------------
  const ACTIONS = [['foto', 'fotó'], ['jel', 'jelölés: itt'], ['hang', 'hangjelzés'], ['szamlalo', 'számláló +1']];
  KC.card('papirgomb', {
    title: 'Papírgomb (érintsd meg a papírt)', idle: 'tegyél a képbe egy VRG kártyát vagy QR-kódot',
    what: 'Egy papírlap gombként működik: a VRG mérőkártya (marker) vagy bármelyik QR-kód a papíron; ha a mutatóujjad hegye a lapon belülre ér és ott marad (0,5 s), a gomb „megnyomódik”, és lefut a hozzá rendelt művelet (fotó, jelölés, hang, számláló). A kártyát a Sketcher markerkeresője, a QR-t a kódolvasó találja meg.',
    ui(ctl) {
      this.map = Object.assign({ 'card:0': 'foto', 'card:1': 'jel', 'card:2': 'szamlalo', qr: 'hang' }, KC.pref.paper || {});
      this.cnt = 0;
      ctl.append(h('span', { className: 'dim' }, 'Gombok:'));
      const sel = (key, label) => {
        const s = h('select', {}, ACTIONS.map(([v, l]) => `<option value="${v}" ${this.map[key] === v ? 'selected' : ''}>${label}: ${l}</option>`).join(''));
        s.onchange = () => { this.map[key] = s.value; KC.pref.paper = this.map; KC.savePref(); };
        return s;
      };
      ctl.append(sel('card:0', '150 mm kártya'), sel('card:1', '100 mm kártya'), sel('card:2', '60 mm kártya'), sel('qr', 'QR-kód'));
      demoUi(this, ctl);
      ctl.append(btn('Kártyák nyomtatása', () => this.print()));
      this.log = h('div'); this.out.after(this.log);
    },
    async start() {
      this.btns = []; this.dw = KC.dweller({ ms: 500, still: 0.04, rearm: 0.08 }); this.fired = [];
      if (!this.demo) { KC.status('kézkövető töltődik…'); await KC.hands.load('hl'); }
    },
    stop() { this.btns = []; this.r = null; },
    pointer(type, u, v) { if (this.demo && (type === 'down' || type === 'move')) this.demo = [u, v]; },
    frame(ctx) {
      // the buttons on paper: looked for every 400 ms (codes and markers are slower than the hand)
      if (!this.finding && ctx.t - (this.findAt || 0) > 400) { this.findAt = ctx.t; this.find(); }
      if (!this.demo && !KC.hands.inst) return;
      const r = this.r = handOf(this, ctx);
      const tip = r && r.pose === 'POINT' ? r.tip : null;
      const on = tip && this.btns.find((b) => inPoly(b.pts, tip[0], tip[1]));
      this.st = this.dw.feed(on ? tip : null, ctx.t);
      this.on = on || null;
      if (this.st.fire && on) this.press(on);
    },
    async find() {
      this.finding = true;
      try {
        const c = KC.grab(800), found = [];
        const img = c.getContext('2d').getImageData(0, 0, c.width, c.height);
        for (const m of window.VRGMarker.detect(img, { max: 800 })) found.push({ key: 'card:' + m.id, name: `${m.mm} mm kártya`, pts: m.pts });
        try {
          for (const q of await KC.codes.detect(c)) {
            if (!q.pts || q.pts.length < 3) continue;
            let pts = q.pts.map(([x, y]) => [x / c.width, y / c.height]);
            if (pts.length === 3) { const [a, b, d] = pts; pts = [a, b, d, [a[0] + d[0] - b[0], a[1] + d[1] - b[1]]]; }   // ZXing: bottom-left, top-left, top-right finder centres
            found.push({ key: 'qr', name: 'QR: ' + q.text.slice(0, 24), pts: hullOf(pts, 0.25) });
          }
        } catch (e) { /* no code engine */ }
        this.btns = found;
      } finally { this.finding = false; }
    },
    draw(g, ctx) {
      for (const b of this.btns || []) { KC.polyUV(g, ctx, b.pts, this.on === b ? '#9fc8a6' : '#d6c28f', true); const [x, y] = ctx.map(b.pts[0][0], b.pts[0][1]); KC.label(g, x, y, `${b.name} → ${(ACTIONS.find((a) => a[0] === this.map[b.key]) || [])[1] || ''}`, '#d6c28f', ctx.d); }
      if (this.r) KC.hands.draw(g, ctx, this.r.hand, this.demo ? 'rgba(214,194,143,.9)' : 'rgba(242,242,239,.8)');
      if (this.r && this.on && this.st) KC.ring(g, ctx, this.r.tip[0], this.r.tip[1], this.st.progress, '#9fc8a6', this.st.cooling);
    },
    async press(b) {
      const act = this.map[b.key] || 'hang', name = (ACTIONS.find((a) => a[0] === act) || [])[1];
      if (act === 'foto') await KC.snap({ cap: 'papírgomb', purpose: 'Papírgomb' });
      if (act === 'szamlalo') this.cnt++;
      if (act === 'hang') beep();
      if (act === 'jel') await KC.db.put('items', { id: 'jel-' + KC.uid(), kind: 'papirgomb-jel', t: Date.now(), at: this.r && this.r.tip });
      if (navigator.vibrate) navigator.vibrate(40);
      this.fired.unshift(`${KC.fmtT(Date.now()).slice(12)} · ${b.name} → ${name}${act === 'szamlalo' ? ' = ' + this.cnt : ''}`);
      KC.toast('Megnyomva', `${b.name} → ${name}`, true);
      this.out.innerHTML = kv([['gomb', b.name], ['művelet', name], ['számláló', this.cnt], ['lenyomás', this.fired.length]]);
      this.log.innerHTML = `<pre>${esc(this.fired.slice(0, 12).join('\n'))}</pre>`;
    },
    print() {
      const M = window.VRGMarker, w = window.open('', '_blank');
      const html = `<!DOCTYPE html><meta charset="utf-8"><title>VRG papírgombok</title><style>body{font:14px system-ui;margin:12mm}div{display:inline-block;margin:6mm;text-align:center}svg{width:${60}mm;height:auto}</style>` +
        [0, 1, 2].map((id) => `<div>${M.svg(id)}<p>${M.card(id).mm} mm kártya → ${esc((ACTIONS.find((a) => a[0] === this.map['card:' + id]) || [])[1] || '')}</p></div>`).join('');
      if (w) { w.document.write(html); w.document.close(); } else KC.download('vrg-papirgombok.html', html, 'text/html');
    },
  });
  function hullOf(pts, grow) {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return pts.map(([x, y]) => [x + (x - cx) * grow, y + (y - cy) * grow]);
  }
  let actx = null;
  function beep() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; g.gain.value = 0.15;
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.12);
    } catch (e) { /* no audio */ }
  }
})();
