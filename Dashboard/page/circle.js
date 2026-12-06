// circle.js (page) — the Kör overlay's logic; circle.html is its markup. Talks only through window.circle (circle-preload.js).
(() => {
  'use strict';
  const K = window.circle, C = window.VrgCircle;
  const $ = id => document.getElementById(id);
  const bg = $('bg'), ink = $('ink'), card = $('card'), meta = $('meta'), txt = $('txt');
  const bgc = bg.getContext('2d'), inc = ink.getContext('2d');
  let img = null, shot = null, fit = { s: 1, ox: 0, oy: 0 }, stroke = [], drawing = false, sel = null, crop = '', saved = '', last = null;

  function size() {
    const dpr = window.devicePixelRatio || 1;
    for (const c of [bg, ink]) { c.width = Math.round(innerWidth * dpr); c.height = Math.round(innerHeight * dpr); }
    bgc.setTransform(dpr, 0, 0, dpr, 0, 0); inc.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (img) {
      const s = Math.min(innerWidth / img.naturalWidth, innerHeight / img.naturalHeight);
      fit = { s, ox: (innerWidth - img.naturalWidth * s) / 2, oy: (innerHeight - img.naturalHeight * s) / 2 };
    }
    paint();
  }
  // the picture, dimmed; the circled part (if any) at full brightness
  function paint() {
    bgc.fillStyle = '#000'; bgc.fillRect(0, 0, innerWidth, innerHeight);
    if (!img) return;
    const W = img.naturalWidth * fit.s, H = img.naturalHeight * fit.s;
    bgc.drawImage(img, fit.ox, fit.oy, W, H);
    bgc.fillStyle = 'rgba(0, 8, 14, .42)';
    bgc.beginPath(); bgc.rect(0, 0, innerWidth, innerHeight);
    if (sel) { const p = sel.poly.map(toView); bgc.moveTo(p[0].x, p[0].y); for (const q of p.slice(1)) bgc.lineTo(q.x, q.y); bgc.closePath(); }
    bgc.fill('evenodd');
    if (sel) {
      const p = sel.poly.map(toView);
      bgc.save(); bgc.strokeStyle = 'rgba(147, 211, 230, .95)'; bgc.lineWidth = 2; bgc.shadowColor = '#93d3e6'; bgc.shadowBlur = 14;
      bgc.beginPath(); bgc.moveTo(p[0].x, p[0].y); for (const q of p.slice(1)) bgc.lineTo(q.x, q.y); bgc.closePath(); bgc.stroke(); bgc.restore();
    }
  }
  const toImg = (x, y) => ({ x: (x - fit.ox) / fit.s, y: (y - fit.oy) / fit.s });
  const toView = p => ({ x: p.x * fit.s + fit.ox, y: p.y * fit.s + fit.oy });

  function drawStroke() {
    inc.clearRect(0, 0, innerWidth, innerHeight);
    if (stroke.length < 2) return;
    const g = inc.createLinearGradient(0, 0, innerWidth, innerHeight);
    g.addColorStop(0, '#93d3e6'); g.addColorStop(.5, '#b59cf0'); g.addColorStop(1, '#f0c36a');
    inc.save(); inc.lineCap = 'round'; inc.lineJoin = 'round'; inc.lineWidth = 5; inc.strokeStyle = g; inc.shadowColor = '#93d3e6'; inc.shadowBlur = 16;
    inc.beginPath(); inc.moveTo(stroke[0].x, stroke[0].y); for (const p of stroke.slice(1)) inc.lineTo(p.x, p.y); inc.stroke(); inc.restore();
  }

  // the circled part on white (outside the shape is blanked, so the OCR reads only what was circled), upscaled when small
  function cropPng(s) {
    const r = s.rect, up = r.h < 140 || r.w < 240 ? 2 : 1;
    const c = document.createElement('canvas'); c.width = Math.max(1, r.w * up); c.height = Math.max(1, r.h * up);
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.save(); x.scale(up, up); x.translate(-r.x, -r.y);
    x.beginPath(); x.moveTo(s.poly[0].x, s.poly[0].y); for (const q of s.poly.slice(1)) x.lineTo(q.x, q.y); x.closePath(); x.clip();
    x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0);
    x.restore();
    return c.toDataURL('image/png');
  }

  function place() {
    card.style.display = 'block';
    const r = sel ? { x: sel.rect.x * fit.s + fit.ox, y: sel.rect.y * fit.s + fit.oy, w: sel.rect.w * fit.s, h: sel.rect.h * fit.s } : { x: innerWidth / 2, y: innerHeight / 3, w: 0, h: 0 };
    const cw = card.offsetWidth, ch = card.offsetHeight;
    let top = r.y + r.h + 14; if (top + ch > innerHeight - 10) top = Math.max(10, r.y - ch - 14);
    const left = Math.min(Math.max(10, r.x + r.w / 2 - cw / 2), innerWidth - cw - 10);
    card.style.left = left + 'px'; card.style.top = top + 'px';
  }
  function say(t, cls) { meta.textContent = t; meta.className = 'meta' + (cls ? ' ' + cls : ''); }

  async function finish() {
    if (!img || stroke.length === 0) return;
    sel = C.selection(stroke.map(p => toImg(p.x, p.y)), { w: img.naturalWidth, h: img.naturalHeight, lineHeight: 28 / Math.max(.25, fit.s) });
    stroke = []; drawStroke(); paint();
    if (!sel.rect.w || !sel.rect.h) { sel = null; paint(); return; }
    crop = cropPng(sel); saved = ''; txt.value = ''; place();
    say('Olvasom…');
    const r = await K.ocr({ png: crop });
    if (!r || !r.ok) { say((r && r.hu) || 'Az OCR nem futott: írd be a szöveget, vagy keress képpel.', 'warn'); txt.focus(); return; }
    txt.value = r.text; last = r;
    if (!r.text) { say('Nem találtam szöveget a bekarikázott részen. Keress képpel, vagy írd be.', 'warn'); return; }
    await K.copy({ text: r.text });
    await save('text');
    const kind = C.kindOf(r.text);
    say('Vágólapra másolva · elmentve' + (r.conf ? ' · ' + r.conf + '%' : '') + (kind !== 'text' ? ' · ' + ({ url: 'link', email: 'e-mail', phone: 'telefonszám', number: 'szám' })[kind] : ''), 'ok');
    $('bCopy').focus();
  }
  async function save(mode) {
    const t = txt.value.trim();
    if (!t || t === saved) return;
    const r = await K.save({ text: t, conf: last && last.conf, engine: last && last.engine || 'kézi', source: shot && shot.source || 'screen', mode, w: sel && sel.rect.w, h: sel && sel.rect.h });
    if (r && r.ok) saved = t;
  }
  function reset() { sel = null; stroke = []; card.style.display = 'none'; drawStroke(); paint(); }

  ink.addEventListener('pointerdown', e => { if (e.button !== 0) return; reset(); drawing = true; ink.setPointerCapture(e.pointerId); stroke = [{ x: e.clientX, y: e.clientY }]; });
  ink.addEventListener('pointermove', e => { if (!drawing) return; stroke.push({ x: e.clientX, y: e.clientY }); drawStroke(); });
  ink.addEventListener('pointerup', () => { if (!drawing) return; drawing = false; finish(); });
  ink.addEventListener('pointercancel', () => { drawing = false; reset(); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (card.style.display === 'block' && document.activeElement === txt) { $('bCopy').focus(); return; } K.close(); }
  });
  addEventListener('resize', size);

  $('bCopy').onclick = async () => { const r = await K.copy({ text: txt.value }); say(r && r.ok ? 'Vágólapra másolva.' : 'A másolás nem sikerült.', r && r.ok ? 'ok' : 'warn'); };
  $('bSearch').onclick = async () => { await save('search'); const r = await K.search({ text: txt.value, engine: $('eng').value }); if (r && !r.ok) say(r.hu || 'Nincs mit keresni.', 'warn'); };
  $('bLens').onclick = async () => { if (crop) await K.lens({ png: crop }); };
  $('bSave').onclick = async () => { await save('text'); say(saved ? 'Elmentve a klipek közé.' : 'Üres szöveget nem mentek.', saved ? 'ok' : 'warn'); };
  $('bExport').onclick = async () => { const r = await K.exportAll(); if (r && r.ok) say('Exportálva: ' + r.count + ' klip. A Data Vault Kör bővítménye beolvassa.', 'ok'); };
  $('bAgain').onclick = reset;
  $('bClose').onclick = () => K.close();
  $('hintPhoto').onclick = () => K.photo();

  function load(s) {
    shot = s; reset();
    if (!s || !s.img) return;
    const im = new Image();
    im.onload = () => { img = im; size(); };
    im.src = s.img;
  }
  K.onShot(load);
  K.ready().then(r => {
    if (!r || !r.ok) return;
    const sel = $('eng');
    for (const e of r.engines) { const o = document.createElement('option'); o.value = e; o.textContent = ({ google: 'Google', bing: 'Bing', ddg: 'DuckDuckGo' })[e] || e; sel.appendChild(o); }
    sel.value = r.engine;
    if (r.ocr && !r.ocr.ok) $('hint').title = r.ocr.hu || '';
    load(r.shot);
  });
  size();
})();
