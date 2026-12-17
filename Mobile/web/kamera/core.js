// VRG Kamera teszter core (devline Prism, 2026-12-17): one stage (one camera, one overlay), the cards, the Founder's
// verdicts, the photo store and the engines the cards share. A card is one KC.card('<id>', {...}) in a cards-*.js file;
// features.js says which collected features it tests, and the hub draws the cards in that order.
//
// A card:  { title, what, cam (false = no camera; 'user' / 'environment' = that camera; else the current one),
//            ui(body)  once, when it is first opened: its controls (this.ctl) and result area (this.out) exist,
//            start(ctx) / stop() / frame(ctx) every frame / draw(g, ctx) the overlay / pointer(type, u, v, e) on the stage,
//            shoot(ctx) = the stage's ◉ button, orient: true = asks for the motion sensors in the starting tap,
//            camOpts() = extra camera wishes (audio, size) }
// ctx:     { t, src (video or frozen frame), vw, vh, W, H (canvas px), d (device px per CSS px), g, map(u, v) → [x, y] in
//            canvas px, len(n) CSS px → canvas px, mirror }.  u, v are 0…1 of the camera picture, as the sensor sees it.
// Nothing here sends a picture anywhere: photos live in this phone's IndexedDB ('vrg-kamera') until the user exports them.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const KC = window.KC = { $, esc, clamp, uid, defs: new Map(), active: null, frozen: false, grid: false };
  const PREF = 'vrg.kamera.pref.v1', VERD = 'vrg.kamera.verdicts.v1';
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: fine */ } };
  KC.pref = load(PREF, { facing: 'environment' });
  KC.savePref = () => store(PREF, KC.pref);

  // ---------------- helpers for cards ----------------
  KC.h = (tag, attrs, html) => { const e = document.createElement(tag); for (const k in attrs || {}) { if (k === 'on') for (const ev in attrs.on) e.addEventListener(ev, attrs.on[ev]); else if (k in e && k !== 'list') e[k] = attrs[k]; else e.setAttribute(k, attrs[k]); } if (html != null) e.innerHTML = html; return e; };
  KC.btn = (label, onclick, cls) => KC.h('button', { className: 'btn ' + (cls || 'ghost sm'), on: { click: onclick } }, label);
  KC.kv = (pairs) => '<div class="kv">' + pairs.map(([k, v]) => `<div><small>${esc(k)}</small><b>${v == null || v === '' ? '—' : esc(v)}</b></div>`).join('') + '</div>';
  KC.fmtT = (t) => { const d = new Date(t); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}. ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
  KC.download = (name, blobOrText, type) => {
    const b = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type: type || 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const scripts = new Map();
  KC.loadScript = (src) => scripts.get(src) || scripts.set(src, new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = () => res(); s.onerror = () => { scripts.delete(src); rej(new Error('nem tölthető be: ' + src)); };
    document.head.appendChild(s);
  })).get(src);
  KC.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let toastT = 0;
  KC.toast = (text, sub, ok) => {
    const el = $('toast'); el.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : ''); el.hidden = false; el.className = ok ? 'ok' : '';
    clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2200);
  };
  KC.status = (sub) => { $('pillSub').textContent = sub || ''; };
  KC.flash = () => { const f = $('frame'); f.classList.add('flash'); setTimeout(() => f.classList.remove('flash'), 180); };

  // ---------------- the camera ----------------
  const cam = KC.cam = { stream: null, track: null, key: '', facing: KC.pref.facing, mirror: false, deviceId: null };
  const waitVideo = (v) => new Promise((res) => {
    if (v.videoWidth) return res();
    const done = () => { v.removeEventListener('loadedmetadata', done); res(); };
    v.addEventListener('loadedmetadata', done); setTimeout(done, 4000);
  });
  cam.start = async (o) => {
    o = o || {};
    const want = { facing: o.facing || cam.facing, deviceId: o.deviceId || null, audio: !!o.audio, w: o.width || 1280, h: o.height || 720 };
    const key = JSON.stringify(want);
    if (cam.stream && cam.key === key && cam.track && cam.track.readyState === 'live') return cam.stream;
    cam.stop();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Ezen az oldalon nincs kamera: https vagy localhost kell.');
    const video = { width: { ideal: want.w }, height: { ideal: want.h } };
    if (want.deviceId) video.deviceId = { exact: want.deviceId }; else video.facingMode = { ideal: want.facing };
    const s = await navigator.mediaDevices.getUserMedia({ video, audio: want.audio });
    cam.stream = s; cam.key = key; cam.track = s.getVideoTracks()[0];
    const st = cam.track.getSettings ? cam.track.getSettings() : {};
    cam.facing = st.facingMode || want.facing; cam.deviceId = st.deviceId || null;
    cam.mirror = cam.facing === 'user';
    const v = $('vid'); v.srcObject = s; v.muted = true;
    await v.play().catch(() => {});
    await waitVideo(v);
    KC.freeze(false);
    applyMirror(); barUi(); loopOn();
    return s;
  };
  cam.stop = () => {
    if (cam.stream) cam.stream.getTracks().forEach((t) => t.stop());
    cam.stream = null; cam.track = null; cam.key = '';
    const v = $('vid'); v.srcObject = null;
    barUi();
  };
  cam.caps = () => (cam.track && cam.track.getCapabilities ? cam.track.getCapabilities() : {});
  cam.settings = () => (cam.track && cam.track.getSettings ? cam.track.getSettings() : {});
  cam.apply = (c) => cam.track.applyConstraints({ advanced: [c] });
  function applyMirror() { const m = cam.mirror && !KC.noMirror; $('vid').classList.toggle('mirror', m); $('frz').classList.toggle('mirror', m); }
  KC.applyMirror = applyMirror;
  function barUi() {
    $('bFacing').textContent = cam.facing === 'user' ? 'elülső' : 'hátsó';
    $('bCamOff').classList.toggle('on', !!cam.stream);
  }

  // ---------------- the stage: geometry, overlay, freeze, grab ----------------
  function geom() {
    const st = $('stage'), W = st.clientWidth || 1, H = st.clientHeight || 1;
    const src = KC.frozen ? $('frz') : $('vid');
    const vw = (KC.frozen ? src.width : src.videoWidth) || 640, vh = (KC.frozen ? src.height : src.videoHeight) || 480;
    const s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s;
    return { W, H, vw, vh, s, ox: (W - dw) / 2, oy: (H - dh) / 2, dw, dh, src };
  }
  KC.geom = geom;
  function fit(c) {
    const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return d;
  }
  KC.ctx = (t) => {
    const G = geom(), c = $('ov'), d = fit(c), g = c.getContext('2d');
    const mir = cam.mirror && !KC.noMirror;
    return {
      t: t == null ? performance.now() : t, src: G.src, vw: G.vw, vh: G.vh, W: c.width, H: c.height, d, g, mirror: mir, frozen: KC.frozen,
      map: (u, v) => { let x = G.ox + u * G.dw; if (mir) x = G.W - x; return [x * d, (G.oy + v * G.dh) * d]; },
      len: (n) => n * d, scale: G.s * d,
    };
  };
  // a point on the stage (CSS px from its top-left) → u, v of the picture
  KC.unmap = (px, py) => { const G = geom(); const x = cam.mirror && !KC.noMirror ? G.W - px : px; return [(x - G.ox) / G.dw, (py - G.oy) / G.dh]; };
  KC.freeze = (on) => {
    const f = $('frz'), v = $('vid');
    if (on) {
      if (!v.videoWidth) return;
      f.width = v.videoWidth; f.height = v.videoHeight; f.getContext('2d').drawImage(v, 0, 0);
      KC.frozen = true; f.hidden = false;
    } else { KC.frozen = false; f.hidden = true; }
    $('sFreeze').textContent = KC.frozen ? '▶' : '❚❚';
  };
  /** The current picture (or the frozen one) as a canvas, at most max px on its long side; sensor orientation. */
  KC.grab = (max, src) => {
    src = src || (KC.frozen ? $('frz') : $('vid'));
    const w0 = src.videoWidth || src.naturalWidth || src.width, h0 = src.videoHeight || src.naturalHeight || src.height;
    const k = max ? Math.min(1, max / Math.max(w0, h0)) : 1;
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return c;
  };
  /** A region (u0, v0, u1, v1 of the picture) as a canvas, upscaled so its long side is at least min px. */
  KC.crop = (u0, v0, u1, v1, min, src) => {
    src = src || (KC.frozen ? $('frz') : $('vid'));
    const w0 = src.videoWidth || src.naturalWidth || src.width, h0 = src.videoHeight || src.naturalHeight || src.height;
    const x = clamp(Math.min(u0, u1), 0, 1) * w0, y = clamp(Math.min(v0, v1), 0, 1) * h0;
    const w = Math.max(2, clamp(Math.abs(u1 - u0), 0, 1) * w0), h = Math.max(2, clamp(Math.abs(v1 - v0), 0, 1) * h0);
    const k = min ? Math.max(1, min / Math.max(w, h)) : 1;
    const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
    return c;
  };
  KC.thumb = (canvas, max) => KC.grab(max || 240, canvas).toDataURL('image/jpeg', 0.75);
  KC.toBlob = (canvas, type, q) => new Promise((r) => canvas.toBlob(r, type || 'image/jpeg', q || 0.9));
  // overlay drawing helpers (canvas px)
  KC.label = (g, x, y, text, color, d) => {
    d = d || 1; g.font = `600 ${12 * d}px ${getComputedStyle(document.body).getPropertyValue('--mono') || 'monospace'}`;
    const w = g.measureText(text).width + 10 * d;
    g.fillStyle = 'rgba(15,15,15,.82)'; g.fillRect(x, y - 16 * d, w, 18 * d);
    g.fillStyle = color || '#f2f2ef'; g.fillText(text, x + 5 * d, y - 3 * d);
  };
  KC.boxUV = (g, ctx, u0, v0, u1, v1, color, text) => {
    const [x0, y0] = ctx.map(u0, v0), [x1, y1] = ctx.map(u1, v1);
    g.strokeStyle = color || '#f2f2ef'; g.lineWidth = 2 * ctx.d;
    const x = Math.min(x0, x1), y = Math.min(y0, y1);
    g.strokeRect(x, y, Math.abs(x1 - x0), Math.abs(y1 - y0));
    if (text) KC.label(g, x, y, text, color, ctx.d);
  };
  KC.polyUV = (g, ctx, pts, color, close) => {
    g.strokeStyle = color || '#f2f2ef'; g.lineWidth = 2 * ctx.d; g.beginPath();
    pts.forEach((p, i) => { const [x, y] = ctx.map(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (close) g.closePath(); g.stroke();
  };

  // ---------------- the frame loop ----------------
  let raf = 0, lastT = 0, fps = 0, fpsAt = 0;
  function loopOn() { if (!raf) raf = requestAnimationFrame(tick); }
  KC.loopOn = loopOn;
  function tick(now) {
    raf = 0;
    const a = KC.active;
    if (!cam.stream && !(a && a.def.loop)) { clearOv(); return; }
    if (lastT) fps += (1000 / Math.max(1, now - lastT) - fps) * 0.08;
    lastT = now;
    const ctx = KC.ctx(now);
    ctx.g.clearRect(0, 0, ctx.W, ctx.H);
    if (KC.grid) drawGrid(ctx);
    if (a && a.ready && !a.err) {
      try { if (a.def.frame) a.def.frame(ctx); if (a.def.draw) a.def.draw(ctx.g, ctx); } catch (e) { cardErr(a, e); }
    }
    if (now - fpsAt > 500) { fpsAt = now; $('fpsBox').textContent = cam.stream ? `${Math.round(fps)} fps · ${ctx.vw}×${ctx.vh}${KC.frozen ? ' · kimerevítve' : ''}` : ''; }
    raf = requestAnimationFrame(tick);
  }
  function clearOv() { const c = $('ov'); c.getContext('2d').clearRect(0, 0, c.width, c.height); $('fpsBox').textContent = ''; }
  function drawGrid(ctx) {
    const g = ctx.g; g.strokeStyle = 'rgba(242,242,239,.35)'; g.lineWidth = ctx.d;
    for (let i = 1; i < 3; i++) {
      const [x] = ctx.map(i / 3, 0), [, y] = ctx.map(0, i / 3);
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, ctx.H); g.stroke();
      g.beginPath(); g.moveTo(0, y); g.lineTo(ctx.W, y); g.stroke();
    }
    const [cx, cy] = ctx.map(0.5, 0.5);
    g.beginPath(); g.moveTo(cx - 10 * ctx.d, cy); g.lineTo(cx + 10 * ctx.d, cy); g.moveTo(cx, cy - 10 * ctx.d); g.lineTo(cx, cy + 10 * ctx.d); g.stroke();
  }

  // ---------------- sensors: orientation, location ----------------
  const orient = KC.orient = { on: false, last: null, err: null };
  // iOS Safari and new Chrome ask for the motion sensors (requestPermission), only inside a tap: KC.run calls this
  // first thing for cards with orient: true, before the camera prompt; one promise, so later calls wait for that one
  orient.start = () => orient.p || (orient.p = (async () => {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const p = await DeviceOrientationEvent.requestPermission();
      if (p !== 'granted') throw new Error('A mozgásérzékelő engedélye kell: a böngésző kérdezi (iPhone: Beállítások → Safari → Mozgás és tájolás).');
    }
    if (orient.on) return;
    orient.on = true;
    const abs = 'ondeviceorientationabsolute' in window;
    window.addEventListener(abs ? 'deviceorientationabsolute' : 'deviceorientation', (e) => {
      if (e.beta == null && e.alpha == null) return;
      orient.last = { alpha: e.alpha, beta: e.beta, gamma: e.gamma, absolute: abs || !!e.absolute, compass: e.webkitCompassHeading, t: performance.now() };
    });
  })().catch((e) => { orient.p = null; throw e; }));
  /** roll: the horizon's tilt on the screen (0 = level); pitch: the rear camera's elevation (0 = level, + up);
   *  heading: where the rear camera looks, degrees from north (null without a compass). W3C Z-X'-Y'' angles. */
  orient.angles = () => {
    const o = orient.last; if (!o || o.beta == null) return null;
    const r = Math.PI / 180, a = (o.alpha || 0) * r, b = o.beta * r, gm = (o.gamma || 0) * r;
    const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sg = Math.sin(gm), cg = Math.cos(gm);
    const scr = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    let roll = Math.atan2(-cb * sg, sb) / r - scr;
    roll = ((roll + 540) % 360) - 180;
    const vz = -cb * cg, pitch = Math.asin(clamp(vz, -1, 1)) / r;
    let heading = null;
    if (o.compass != null) heading = o.compass;
    else if (o.absolute && o.alpha != null) { const vx = -(ca * sg + sa * sb * cg), vy = -(sa * sg - ca * sb * cg); if (Math.hypot(vx, vy) > 0.2) heading = (Math.atan2(vx, vy) / r + 360) % 360; }
    return { roll, pitch, heading, raw: o };
  };
  const geo = KC.geo = { last: null };
  geo.get = (opts) => new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('Nincs helymeghatározás ezen az eszközön.'));
    navigator.geolocation.getCurrentPosition((p) => { geo.last = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, alt: p.coords.altitude, t: p.timestamp }; res(geo.last); },
      (e) => rej(new Error(e.code === 1 ? 'A hely engedélye kell.' : 'Nincs hely: ' + e.message)), Object.assign({ enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }, opts));
  });
  /** What the phone knew when a photo was taken: direction, tilt, place (when those are switched on). */
  KC.pose = () => {
    const o = orient.angles(), p = {};
    if (o) { p.heading = o.heading == null ? null : Math.round(o.heading); p.pitch = Math.round(o.pitch); p.roll = Math.round(o.roll); }
    if (geo.last) p.gps = geo.last;
    return p;
  };

  // ---------------- the photo store (IndexedDB, this phone only) ----------------
  let dbp = null;
  const db = KC.db = {
    open: () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open('vrg-kamera', 1);
      r.onupgradeneeded = () => { const d = r.result; for (const s of ['photos', 'scans', 'items']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result); r.onerror = () => { dbp = null; rej(r.error); };
    })),
    tx: async (store, mode, f) => {
      const d = await db.open();
      return new Promise((res, rej) => {
        const t = d.transaction(store, mode), q = f(t.objectStore(store));
        t.oncomplete = () => res(q ? q.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
      });
    },
    put: (s, o) => db.tx(s, 'readwrite', (st) => st.put(o)),
    get: (s, id) => db.tx(s, 'readonly', (st) => st.get(id)),
    all: (s) => db.tx(s, 'readonly', (st) => st.getAll()),
    del: (s, id) => db.tx(s, 'readwrite', (st) => st.delete(id)),
    clear: (s) => db.tx(s, 'readwrite', (st) => st.clear()),
  };
  /** Take a photo of the current picture and keep it with its metadata; returns the record. */
  KC.snap = async (meta) => {
    const c = KC.grab();
    const blob = await KC.toBlob(c, 'image/jpeg', 0.9);
    const rec = Object.assign({ id: uid(), t: Date.now(), w: c.width, h: c.height, blob, thumb: KC.thumb(c, 240), facing: cam.facing, card: KC.active && KC.active.id }, KC.pose(), meta || {});
    await db.put('photos', rec);
    KC.flash();
    return rec;
  };
  KC.photos = async (filter) => (await db.all('photos')).filter(filter || (() => true)).sort((a, b) => a.t - b.t);
  /** Thumbnails into el; onPick(rec) on a tap. */
  KC.thumbs = (el, recs, onPick, sel) => {
    el.className = 'thumbs';
    el.innerHTML = recs.map((r) => `<figure data-id="${esc(r.id)}" class="${sel === r.id ? 'sel' : ''}"><img alt="" src="${r.thumb}"><figcaption>${esc(r.cap || r.purpose || r.item || KC.fmtT(r.t).slice(12))}</figcaption></figure>`).join('');
    el.querySelectorAll('figure').forEach((f) => f.addEventListener('click', () => onPick && onPick(recs.find((r) => r.id === f.dataset.id))));
  };
  KC.imgOf = (rec) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(rec.blob); });

  // ---------------- the engines ----------------
  // MediaPipe: the Kézjel hand pipeline (../kezjel/hands.js) loads tasks-vision once from the Kézjel tester's pinned mp/;
  // the hub's own models come from vendor/ (Mobile/kamera/fetch-kamera.js), or straight from Google when vendor/ is
  // missing (a bare local server).
  const GCS = 'https://storage.googleapis.com/mediapipe-models/';
  const MODELS = {
    od: GCS + 'object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite',
    ic: GCS + 'image_classifier/efficientnet_lite0/int8/1/efficientnet_lite0.tflite',
    seg: GCS + 'image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite',
    iseg: GCS + 'interactive_segmenter/magic_touch/float32/1/magic_touch.tflite',
    fd: GCS + 'face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
    pose: GCS + 'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  };
  KC.vendor = (async () => {
    try {
      const r = await fetch('vendor/files.json', { cache: 'no-cache' });
      const doc = r.ok ? await r.json() : null;
      if (!doc || doc.format !== 'vrg-kamera-files' || doc.version !== 1) return false;
      for (const f of doc.files) if (f.id) MODELS[f.id] = new URL('vendor/' + f.path, location.href).href;
      return doc;
    } catch (e) { return false; }
  })();
  const tasks = new Map();
  // the int8 classifier fails at run time on the GPU path ("Unsupported input tensor type"), and the interactive
  // segmenter's mask is read on the CPU anyway: these two always run on the CPU
  const CPU_ONLY = new Set(['ic', 'iseg']);
  KC.mp = {
    MODELS,
    /** a tasks-vision task by class name and model id, made once per (class, model, mode); GPU, else the CPU */
    task: (cls, id, opts, delegate) => {
      delegate = delegate || (CPU_ONLY.has(id) ? 'CPU' : 'GPU');
      const key = cls + '|' + id + '|' + JSON.stringify(opts || {});
      if (!tasks.has(key)) tasks.set(key, (async () => {
        const H = window.KezjelHands; if (!H) throw new Error('A Kézjel kézkövető (../kezjel/hands.js) nem töltődött be.');
        await Promise.all([H.local, KC.vendor]);
        const url = H.MODEL[id] || MODELS[id];
        const made = await H.task(cls, Object.assign({ baseOptions: { modelAssetPath: url } }, opts || {}), delegate);
        return made.inst;
      })().catch((e) => { tasks.delete(key); throw e; }));
      return tasks.get(key);
    },
  };
  // OCR: tesseract.js from vendor/ (pinned), Hungarian + English, LSTM only; the worker caches the language data too.
  const ocr = KC.ocr = { w: null, langs: '', busy: false };
  ocr.worker = async (langs, onProgress) => {
    langs = langs || 'hun+eng';
    if (ocr.w && ocr.langs === langs) return ocr.w;
    await KC.loadScript('vendor/tesseract/tesseract.min.js');
    const abs = (p) => new URL(p, location.href).href;
    if (ocr.w) { try { await ocr.w.terminate(); } catch (e) { /* ignore */ } ocr.w = null; }
    ocr.w = await window.Tesseract.createWorker(langs.split('+'), 1, {
      workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract-core'), langPath: abs('vendor/tessdata'),
      gzip: true, workerBlobURL: false, logger: (m) => onProgress && onProgress(m),
    });
    ocr.langs = langs;
    return ocr.w;
  };
  /** Read the text of a canvas: { text, words: [{ text, conf, box: [x0, y0, x1, y1] }], ms } (box in canvas px). */
  ocr.read = async (canvas, o) => {
    o = o || {};
    const w = await ocr.worker(o.langs, o.progress);
    if (o.psm) await w.setParameters({ tessedit_pageseg_mode: String(o.psm) });
    if (o.chars) await w.setParameters({ tessedit_char_whitelist: o.chars }); else await w.setParameters({ tessedit_char_whitelist: '' });
    const t0 = performance.now();
    const r = await w.recognize(canvas, {}, { text: true, blocks: true });
    const words = [];
    for (const b of r.data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const x of l.words || []) {
      words.push({ text: x.text, conf: Math.round(x.confidence), box: [x.bbox.x0, x.bbox.y0, x.bbox.x1, x.bbox.y1] });
    }
    return { text: (r.data.text || '').trim(), words, ms: Math.round(performance.now() - t0) };
  };
  // Codes: the browser's own BarcodeDetector where it has one (Android Chrome), else ZXing from vendor/ (pinned).
  const codes = KC.codes = { native: undefined };
  codes.engine = async () => {
    if (codes.native === undefined) {
      codes.native = null;
      if ('BarcodeDetector' in window) {
        try { const f = await window.BarcodeDetector.getSupportedFormats(); if (f && f.length) codes.native = new window.BarcodeDetector({ formats: f }); } catch (e) { /* none */ }
      }
    }
    if (codes.native && !codes.forceZx) return 'native';
    if (!window.ZXing) await KC.loadScript('vendor/zxing/zxing.min.js');
    return 'zxing';
  };
  /** Codes in a canvas: [{ text, format, pts: [[x, y]…] in canvas px, engine }] */
  codes.detect = async (canvas) => {
    const eng = await codes.engine();
    if (eng === 'native') {
      const r = await codes.native.detect(canvas);
      return r.map((c) => ({ text: c.rawValue, format: c.format, pts: (c.cornerPoints || []).map((p) => [p.x, p.y]), engine: 'BarcodeDetector' }));
    }
    // ZXing gives one code per pass and tries the 1D formats first: a 2D pass and a 1D pass find a QR next to a bar code
    const Z = window.ZXing, F = Z.BarcodeFormat;
    if (!codes.zr) {
      const reader = (formats) => { const r = new Z.MultiFormatReader(), hints = new Map(); hints.set(Z.DecodeHintType.TRY_HARDER, true); hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, formats); r.setHints(hints); return r; };
      codes.zr = [reader([F.QR_CODE, F.DATA_MATRIX, F.AZTEC, F.PDF_417]), reader([F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.CODE_93, F.ITF, F.CODABAR])];
    }
    const out = [], bmp = new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)));
    for (const zr of codes.zr) {
      try {
        const r = zr.decodeWithState(bmp);   // decode() would drop the format hints (ZXing resets them)
        if (out.some((o) => o.text === r.getText())) continue;
        out.push({ text: r.getText(), format: String(F[r.getBarcodeFormat()] || r.getBarcodeFormat()).toLowerCase(), pts: (r.getResultPoints() || []).map((p) => [p.getX(), p.getY()]), engine: 'ZXing' });
      } catch (e) { /* none of this kind */ } finally { zr.reset(); }
    }
    return out;
  };
  /** EAN-13 / EAN-8 / UPC-A / GTIN-14 check digit. */
  KC.gtinOk = (s) => {
    if (!/^\d{8}$|^\d{12,14}$/.test(s)) return null;
    const d = s.split('').map(Number), check = d.pop();
    const sum = d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0);
    return (10 - (sum % 10)) % 10 === check;
  };
  // The Kézjel hand pipeline: one tracker for the hub (Hand Landmarker, the same pinned model as the Kézjel tester)
  const hands = KC.hands = { inst: null, kind: 'hl', loading: null, smooth: null };
  hands.load = (kind) => {
    kind = kind || 'hl';
    if (hands.inst && hands.kind === kind) return Promise.resolve(hands.inst);
    if (hands.loading && hands.kind === kind) return hands.loading;
    hands.kind = kind;
    hands.loading = window.KezjelHands.tracker(kind, { numHands: 1 }).then((m) => { hands.inst = m.inst; hands.fellBack = m.fellBack; return m.inst; })
      .finally(() => { hands.loading = null; });
    return hands.loading;
  };
  let lastHandT = 0;
  /** The hand in the current frame: { hand, f (Kezjel.measure), pose (Kezjel pose label) } or null. */
  hands.detect = (t) => {
    if (!hands.inst || KC.frozen) return null;
    const v = $('vid'); if (v.readyState < 2) return null;
    const ts = Math.max(Math.round(t), lastHandT + 1); lastHandT = ts;
    const [h] = window.KezjelHands.hands(window.KezjelHands.detect(hands.inst, hands.kind, v, ts));
    return h ? hands.read(h, ts) : hands.read(null, ts);
  };
  const pc = window.Kezjel ? new window.Kezjel.PoseClassifier() : null;
  const fx = window.Kezjel ? new window.Kezjel.OneEuro(1.5, 6) : null, fy = window.Kezjel ? new window.Kezjel.OneEuro(1.5, 6) : null;
  /** A hand (real or synthetic) through the Kézjel engine's measures and pose classifier, the index tip smoothed. */
  hands.read = (h, t) => {
    if (!h) { if (pc) pc.reset(); fx && fx.reset(); fy && fy.reset(); return null; }
    const f = window.Kezjel.measure(h), pose = pc.classify(f);
    const tip = h.image[8];
    return { hand: h, f, pose, tip: [fx.filter(tip[0], t), fy.filter(tip[1], t)], raw: tip };
  };
  /** A synthetic hand (synth.js) whose index tip is at u, v of the picture, pointing: the demo and the tests. */
  hands.synth = (u, v, pose) => {
    const S = window.KezjelSynth;
    const h = S.hand(Object.assign({ pitch: 30, pos: [0.03, 0, 0.3] }, S.POSES[pose || 'point']));
    const dx = u - h.image[8][0], dy = v - h.image[8][1];
    return { image: h.image.map((p) => [p[0] + dx, p[1] + dy, p[2]]), world: h.world, score: 0.95, handed: 'Right' };
  };
  /** Draw a hand's bones on the overlay. */
  hands.draw = (g, ctx, h, color) => {
    if (!h || !window.Kezjel) return;
    g.strokeStyle = color || 'rgba(242,242,239,.85)'; g.lineWidth = 2 * ctx.d;
    for (const [a, b] of window.Kezjel.L.BONES) { const [x0, y0] = ctx.map(h.image[a][0], h.image[a][1]), [x1, y1] = ctx.map(h.image[b][0], h.image[b][1]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  };

  // ---------------- cards ----------------
  KC.card = (id, def) => { def.id = id; KC.defs.set(id, def); return def; };
  const FEAT = (window.KameraFeatures && window.KameraFeatures.features) || [];
  const rowsOf = (id) => FEAT.filter((r) => r.card === id);
  function rankOf(id) {
    const rows = rowsOf(id);
    const top = Math.min(...rows.map((r) => r.top || 99)), fnd = rows.some((r) => r.fnd), pot = Math.max(0, ...rows.map((r) => r.pot || 0));
    return { top: top < 99 ? top : 0, fnd, pot, order: top < 99 ? top : fnd ? 20 : 100 - pot * 10, st: rows.some((r) => r.st === 't') ? 't' : 'p' };
  }
  KC.verdicts = load(VERD, {});
  const saveVerd = () => { store(VERD, KC.verdicts); resUi(); };
  function cardEl(id) { return document.querySelector(`.kc[data-card="${id}"]`); }
  function render() {
    const list = $('list');
    const ids = [...KC.defs.keys()].map((id, i) => [id, rankOf(id), i]).sort((a, b) => a[1].order - b[1].order || a[2] - b[2]);
    list.innerHTML = '';
    for (const [id, rk] of ids) {
      const def = KC.defs.get(id), rows = rowsOf(id);
      const el = KC.h('article', { className: 'kc' }); el.dataset.card = id;
      el.dataset.search = (def.title + ' ' + rows.map((r) => r.hu + ' ' + r.id + ' ' + r.src.join(' ')).join(' ')).toLowerCase();
      el.dataset.top = rk.top ? '1' : '';
      const rkTx = rk.top ? String(rk.top) : rk.fnd ? '★' : 'p' + rk.pot;
      el.innerHTML = `<header class="kh"><span class="rk ${rk.top ? 'top' : rk.fnd ? 'fnd' : ''}">${rkTx}</span>` +
        `<span><b>${esc(def.title)}</b><small>${esc(rows.map((r) => r.hu).join(' · '))}</small></span>` +
        `<span class="tag ${rk.st}">${rk.st === 't' ? 'böngészőben' : 'részben'}</span><i class="led vlamp"></i></header>` +
        `<div class="kb" hidden><p class="what">${esc(def.what || '')}</p>` +
        `<p class="covers">Ezt teszteli: ${rows.map((r) => `${esc(r.hu)}${r.st === 'p' ? ' <span class="tag p">részben</span>' : ''}`).join(' · ')}</p>` +
        `<div class="ctl"></div><div class="out"></div>` +
        rows.filter((r) => r.st === 'p' || r.why).map((r) => `<p class="nat">${esc(r.hu)}: ${esc(r.why || '')}${r.nat ? ' Natív app: ' + esc(r.nat) + '.' : ''}</p>`).join('') +
        `<div class="verdict"><button data-v="ok">✓ működik</button><button data-v="part">~ részben</button><button data-v="bad">✗ nem</button>` +
        `<input type="text" placeholder="megjegyzés (telefon, fény, mi ment)" maxlength="200"></div>` +
        `<p class="src">Forrás: ${esc([...new Set(rows.flatMap((r) => r.src))].join(', '))}</p></div>`;
      list.appendChild(el);
      def.el = el; def.ctl = el.querySelector('.ctl'); def.out = el.querySelector('.out');
      el.querySelector('.kh').addEventListener('click', () => toggleOpen(id));
      const vd = el.querySelector('.verdict');
      vd.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
        const cur = KC.verdicts[id] || {};
        KC.verdicts[id] = Object.assign(cur, { v: cur.v === b.dataset.v ? '' : b.dataset.v, t: Date.now() });
        saveVerd(); verdUi(id);
      }));
      const inp = vd.querySelector('input');
      inp.value = (KC.verdicts[id] && KC.verdicts[id].note) || '';
      inp.addEventListener('change', () => { KC.verdicts[id] = Object.assign(KC.verdicts[id] || {}, { note: inp.value.trim(), t: Date.now() }); saveVerd(); });
      verdUi(id);
    }
    renderNative();
    applyFilter();
  }
  function verdUi(id) {
    const el = cardEl(id), v = (KC.verdicts[id] || {}).v || '';
    el.querySelectorAll('.verdict button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
    el.querySelector('.vlamp').className = 'led vlamp ' + v;
    el.dataset.v = v;
  }
  function toggleOpen(id, force) {
    const def = KC.defs.get(id), body = def.el.querySelector('.kb');
    const open = force != null ? force : body.hidden;
    body.hidden = !open;
    if (open && !def.built) {
      def.built = true;
      if (def.cam !== false || def.start) {
        const go = KC.btn('Indítás', () => KC.run(id), 'btn go'); go.classList.add('go');
        def.ctl.appendChild(go);
      }
      try { if (def.ui) def.ui(def.ctl); } catch (e) { def.out.innerHTML = `<span class="bad">Hiba a kártyában: ${esc(e.message)}</span>`; console.error(e); }
    }
  }
  KC.open = toggleOpen;
  function runUi() {
    document.querySelectorAll('.kc').forEach((el) => {
      const on = KC.active && KC.active.id === el.dataset.card;
      el.classList.toggle('run', !!on);
      const go = el.querySelector('.ctl .go'); if (go) go.textContent = on ? 'Leállítás' : 'Indítás';
    });
    const a = KC.active;
    $('pillTx').textContent = a ? a.def.title : 'Válassz kártyát';
    $('sShot').hidden = !(a && a.def.shoot);
    $('sFreeze').hidden = !(a && cam.stream);
  }
  function cardErr(a, e) {
    a.err = e; console.error(e);
    KC.status('hiba');
    if (a.def.out) a.def.out.insertAdjacentHTML('afterbegin', `<p class="bad">Hiba: ${esc(e && e.message || e)}</p>`);
  }
  KC.run = async (id) => {
    const a0 = KC.active;
    if (a0 && a0.id === id) { KC.stopCard(); return; }
    if (a0) KC.stopCard();
    const def = KC.defs.get(id); toggleOpen(id, true);
    if (def.orient) KC.orient.start().catch(() => {});   // still inside the tap: the sensor prompt comes before the camera's
    const a = KC.active = { id, def, t0: performance.now(), err: null };
    runUi(); KC.status('indul…'); $('err').textContent = '';
    try {
      if (def.cam !== false) {
        const facing = def.cam === 'user' || def.cam === 'environment' ? def.cam : undefined;
        await cam.start(Object.assign({ facing }, def.camOpts ? def.camOpts() : {}));
        $('start').hidden = true;
      }
      if (KC.active !== a) return;
      if (def.start) await def.start(KC.ctx());
      if (KC.active !== a) return;
      a.ready = true;   // frame / draw run only from here: a card's start() may still be loading a model
      KC.status(def.idle || 'fut'); runUi(); loopOn();
    } catch (e) {
      if (KC.active === a) {
        const msg = e && e.name === 'NotAllowedError' ? 'A kamera (vagy más) engedélye kell: a címsorban engedélyezd.' : (e && e.message) || String(e);
        if (def.cam !== false && !cam.stream) { $('start').hidden = false; $('err').textContent = msg; }
        cardErr(a, new Error(msg));
      }
    }
  };
  KC.stopCard = () => {
    const a = KC.active; if (!a) return;
    KC.active = null;
    try { if (a.def.stop) a.def.stop(); } catch (e) { console.error(e); }
    KC.noMirror = false; applyMirror(); KC.grid = false; $('frame').className = '';
    if (KC.frozen) KC.freeze(false);
    KC.status(''); runUi(); clearOv();
  };
  // stage controls
  $('sFreeze').addEventListener('click', () => KC.freeze(!KC.frozen));
  $('sShot').addEventListener('click', async () => { const a = KC.active; if (a && a.def.shoot) { try { await a.def.shoot(KC.ctx()); } catch (e) { cardErr(a, e); } } });
  // pointers on the stage → the running card (u, v of the picture)
  const ov = $('ov');
  const ptr = (type) => (e) => {
    const a = KC.active; if (!a || !a.def.pointer) return;
    const r = ov.getBoundingClientRect(), [u, v] = KC.unmap(e.clientX - r.left, e.clientY - r.top);
    if (type === 'down') { try { ov.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } }
    try { a.def.pointer(type, u, v, e); } catch (x) { cardErr(a, x); }
    e.preventDefault();
  };
  ov.addEventListener('pointerdown', ptr('down')); ov.addEventListener('pointermove', ptr('move')); ov.addEventListener('pointerup', ptr('up'));
  // the bar
  $('bFacing').addEventListener('click', async () => {
    cam.facing = cam.facing === 'user' ? 'environment' : 'user'; KC.pref.facing = cam.facing; KC.savePref(); barUi();
    if (cam.stream) { const a = KC.active; try { await cam.start({ facing: cam.facing }); if (a && a.def.restart) a.def.restart(); } catch (e) { $('err').textContent = e.message; } }
  });
  $('bCamOff').addEventListener('click', () => { KC.stopCard(); cam.stop(); $('start').hidden = false; });
  const isFull = () => !!document.fullscreenElement || $('stage').classList.contains('max');
  $('bFull').addEventListener('click', async () => {
    const st = $('stage');
    if (isFull()) { st.classList.remove('max'); if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); return; }
    try { if (st.requestFullscreen) await st.requestFullscreen({ navigationUI: 'hide' }); else throw new Error(); } catch (e) { st.classList.add('max'); }
  });
  // filters
  let filt = 'all';
  function applyFilter() {
    const q = $('q').value.trim().toLowerCase();
    document.querySelectorAll('.kc').forEach((el) => {
      const v = el.dataset.v;
      const ok = (filt === 'all' || (filt === 'top' && el.dataset.top) || (filt === 'todo' && !v) || (filt === 'ok' && v === 'ok') || (filt === 'bad' && (v === 'bad' || v === 'part'))) &&
        (!q || el.dataset.search.includes(q));
      el.hidden = !ok;
    });
  }
  $('fSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.f === 'nat') { $('secPart').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }   // a jump, not a filter
    filt = b.dataset.f; $('fSeg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); applyFilter(); });
  $('q').addEventListener('input', applyFilter);
  // the verdicts: a small file the Founder can send back (format vrg-kamera-results v1)
  function resUi() {
    const n = Object.values(KC.verdicts).filter((x) => x.v).length;
    $('resTx').textContent = n ? `eredmények ${n}/${KC.defs.size}` : 'eredmények';
    $('resLed').className = 'led ' + (n ? 'ok' : '');
  }
  KC.results = () => ({
    format: 'vrg-kamera-results', version: 1, at: new Date().toISOString(), ua: navigator.userAgent,
    screen: `${screen.width}x${screen.height}@${window.devicePixelRatio || 1}`,
    cards: [...KC.defs.keys()].map((id) => Object.assign({ card: id, title: KC.defs.get(id).title, features: rowsOf(id).map((r) => r.id) }, KC.verdicts[id] || {})).filter((x) => x.v || x.note),
  });
  $('bRes').addEventListener('click', async () => {
    const doc = JSON.stringify(KC.results(), null, 1);
    try { await navigator.clipboard.writeText(doc); KC.toast('Kimásolva', 'és letöltve'); } catch (e) { KC.toast('Letöltve'); }
    KC.download('vrg-kamera-eredmenyek.json', doc);
  });
  // the partly / native list (C4): every row the browser cannot do in full, with its reason
  function renderNative() {
    const part = FEAT.filter((r) => r.st === 'p'), nat = FEAT.filter((r) => r.st === 'n');
    const row = (r) => `<tr><td>${esc(r.hu)}<small>${esc(r.src.join(', '))}</small></td><td>${esc(r.why || '')}${r.nat ? `<small>Natív app: ${esc(r.nat)}</small>` : ''}${r.card ? `<small>Kártya: ${esc((KC.defs.get(r.card) || {}).title || r.card)}</small>` : ''}</td></tr>`;
    $('nativeBox').innerHTML =
      `<h3 class="sec" id="secPart">Részben megy a böngészőben (${part.length})</h3><table class="nat"><thead><tr><th>Funkció</th><th>Miért csak részben</th></tr></thead><tbody>${part.map(row).join('')}</tbody></table>` +
      `<h3 class="sec" id="secNative">Csak natív app (${nat.length})</h3><table class="nat"><thead><tr><th>Funkció</th><th>Miért nem a böngészőben</th></tr></thead><tbody>${nat.map(row).join('')}</tbody></table>`;
  }
  window.addEventListener('DOMContentLoaded', () => {
    render(); resUi(); barUi();
    const v = FEAT.length, t = FEAT.filter((r) => r.st === 't').length;
    $('foot').innerHTML = `${v} gyűjtött funkció · ${t} böngészőben, ${FEAT.filter((r) => r.st === 'p').length} részben, ${FEAT.filter((r) => r.st === 'n').length} csak natív · ${KC.defs.size} kártya.<br>` +
      'Források: Kestrel (modulok), Onyx (ötletek, top 10), a vault cellái, a Sketcher, a Tükör (M78), a Kézjel (M76), az Alapító. A kép sehová nem megy: minden a telefonon fut.';
    const m = /[#&]card=([\w-]+)/.exec(location.hash);
    if (m && KC.defs.has(m[1])) { toggleOpen(m[1], true); KC.defs.get(m[1]).el.scrollIntoView({ block: 'start' }); }
  });
  window.addEventListener('pagehide', () => { KC.stopCard(); cam.stop(); });
})();
