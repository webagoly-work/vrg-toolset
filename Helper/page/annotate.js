// annotate.js — the Segéd's drawing overlay: a screenshot (or any image) with a pen, rings and arrows on it, attached to the
// prompt whole, or only the part inside the last ring ("circle to attach"). Shared by every host: each one only supplies
// the image (the Desktop's shell capture, the phone's own screen or the relay's /screen, the Technician Pack's capture,
// or here getDisplayMedia / a pasted picture). Pointer events, so mouse, pen and touch all draw.
//
//   VRGAnnotate.open(imageSrc, { tool: 'pen' | 'ring' | 'arrow', crop: bool }) → Promise<{ dataUrl, name, cropped } | null>
//   VRGAnnotate.render(img, marks, crop?) → canvas            (pure drawing, used by the tests through a fake canvas)
(function (root) {
  'use strict';
  const COLOR = '#e8a873', WIDTH = 0.004;    // warm = activity (M1); the line width follows the picture's size

  // marks: [{ tool, pts: [[x, y]…] }] in image pixels
  function draw(ctx, marks, scale) {
    ctx.save();
    ctx.strokeStyle = COLOR; ctx.fillStyle = COLOR; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, scale * WIDTH);
    for (const m of marks) {
      const p = m.pts; if (!p.length) continue;
      if (m.tool === 'pen') { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (const q of p.slice(1)) ctx.lineTo(q[0], q[1]); ctx.stroke(); }
      else if (m.tool === 'ring' && p.length > 1) {
        const b = box(m);
        ctx.beginPath(); ctx.ellipse((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, Math.max(1, (b.x1 - b.x0) / 2), Math.max(1, (b.y1 - b.y0) / 2), 0, 0, Math.PI * 2); ctx.stroke();
      } else if (m.tool === 'arrow' && p.length > 1) {
        const [a, b] = [p[0], p[p.length - 1]], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), h = ctx.lineWidth * 5;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - h * Math.cos(ang - 0.45), b[1] - h * Math.sin(ang - 0.45));
        ctx.lineTo(b[0] - h * Math.cos(ang + 0.45), b[1] - h * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
  function box(m) {
    const xs = m.pts.map(p => p[0]), ys = m.pts.map(p => p[1]);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }
  // the crop of the last ring, with a margin, clamped to the picture; null without a usable ring
  function cropBox(marks, w, h) {
    const ring = [...marks].reverse().find(m => m.tool === 'ring' && m.pts.length > 1);
    if (!ring) return null;
    const b = box(ring);
    if (b.x1 - b.x0 < 6 || b.y1 - b.y0 < 6) return null;   // a tap is no ring
    const pad = Math.round(Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.08) + 4;
    const x = Math.max(0, Math.floor(b.x0 - pad)), y = Math.max(0, Math.floor(b.y0 - pad));
    const cw = Math.min(w, Math.ceil(b.x1 + pad)) - x, ch = Math.min(h, Math.ceil(b.y1 + pad)) - y;
    return cw >= 8 && ch >= 8 ? { x, y, w: cw, h: ch } : null;
  }
  function render(img, marks, crop, doc) {
    const d = doc || document, w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const full = d.createElement('canvas'); full.width = w; full.height = h;
    const c = full.getContext('2d'); c.drawImage(img, 0, 0); draw(c, marks, Math.max(w, h));
    if (!crop) return full;
    const out = d.createElement('canvas'); out.width = crop.w; out.height = crop.h;
    out.getContext('2d').drawImage(full, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
    return out;
  }

  function open(src, { tool = 'pen', crop = false } = {}) {
    const ov = document.getElementById('an'), cv = document.getElementById('anCanvas');
    const btnCrop = document.getElementById('anCrop');
    return new Promise((resolve) => {
      const img = new Image();
      img.onerror = () => resolve(null);
      img.onload = () => {
        const W = img.naturalWidth, H = img.naturalHeight, marks = [];
        cv.width = W; cv.height = H;
        const ctx = cv.getContext('2d');
        let cur = tool, live = null;
        const paint = () => { ctx.clearRect(0, 0, W, H); ctx.drawImage(img, 0, 0); draw(ctx, live ? marks.concat([live]) : marks, Math.max(W, H)); btnCrop.disabled = !cropBox(marks, W, H); };
        const setTool = t => { cur = t; ov.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); };
        const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
        const down = e => { cv.setPointerCapture(e.pointerId); live = { tool: cur, pts: [at(e)] }; paint(); };
        const move = e => { if (!live) return; const p = at(e); if (live.tool === 'pen') live.pts.push(p); else live.pts[1] = p; paint(); };
        const up = () => { if (live && live.pts.length > 1) marks.push(live); live = null; paint(); };
        const finish = (whole) => {
          const box_ = whole ? null : cropBox(marks, W, H);
          const out = render(img, marks, box_);
          done({ dataUrl: out.toDataURL('image/png'), name: (box_ ? 'kivagas-' : 'kepernyo-') + stamp() + '.png', cropped: !!box_ });
        };
        const key = e => {
          if (e.key === 'Escape') { e.preventDefault(); done(null); }
          else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); marks.pop(); paint(); }
          else if (!e.ctrlKey && !e.metaKey && !e.altKey) { const t = { p: 'pen', o: 'ring', a: 'arrow' }[e.key.toLowerCase()]; if (t) setTool(t); }
        };
        const handlers = [
          [cv, 'pointerdown', down], [cv, 'pointermove', move], [cv, 'pointerup', up], [cv, 'pointercancel', up], [document, 'keydown', key],
          [document.getElementById('anUndo'), 'click', () => { marks.pop(); paint(); }],
          [document.getElementById('anAttach'), 'click', () => finish(true)],
          [btnCrop, 'click', () => finish(false)],
          [document.getElementById('anCancel'), 'click', () => done(null)],
          ...[...ov.querySelectorAll('[data-tool]')].map(b => [b, 'click', () => setTool(b.dataset.tool)]),
        ];
        function done(v) { handlers.forEach(([el, ev, fn]) => el.removeEventListener(ev, fn)); ov.hidden = true; resolve(v); }
        handlers.forEach(([el, ev, fn]) => el.addEventListener(ev, fn));
        setTool(tool); ov.hidden = false; paint();
        if (crop) btnCrop.focus(); else document.getElementById('anAttach').focus();
      };
      img.src = src;
    });
  }
  const stamp = () => new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');

  const api = { open, render, cropBox, draw };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.VRGAnnotate = api;
})(typeof self !== 'undefined' ? self : this);
