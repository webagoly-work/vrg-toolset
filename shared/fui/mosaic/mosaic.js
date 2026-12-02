/* FUI corner mosaic (v0.1): a multicoloured pixel / ordered-dither field that fades in from the viewport corners.
   Drawn on one fixed <canvas>, never an image. Decoration only:
   - pointer-events: none, aria-hidden;
   - after every draw the rectangles of the content (opts.avoid, plus a margin) are cleared, so the mosaic is
     never behind content, even when the window is narrow;
   - colours come from --fui-mosaic-1..5, so it follows the theme.

     var m = FUI.mosaic.mount({ amount: .5, glow: .2, cell: 6, avoid: '.fui-panel, .fui-frame, [data-fui-avoid]' });
     m.set({ on: false }); m.set({ amount: .8, glow: 0 }); m.redraw(); m.destroy();
     m.coverage(rect) -> number of painted pixels inside a client rect (used by the tests). */
(function () {
  'use strict';
  var FUI = window.FUI = window.FUI || {};
  if (FUI.mosaic) return;

  // 8x8 Bayer matrix, values 0..63
  var BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  function hash(i, j) { var h = (i * 374761393 + j * 668265263) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  FUI.mosaic = {
    mount: function (o) {
      o = o || {};
      var st = {
        on: o.on !== false, amount: o.amount == null ? .5 : o.amount, glow: o.glow == null ? .2 : o.glow,
        cell: o.cell || 6, margin: o.margin == null ? 10 : o.margin,
        corners: o.corners || ['tl', 'tr', 'bl', 'br'],
        avoid: o.avoid || '.fui-panel, .fui-frame, .fui-avoid, [data-fui-avoid], header, main > *'
      };
      var cv = document.createElement('canvas');
      cv.className = 'fui-mosaic'; cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:0;';
      (o.parent || document.body).prepend(cv);
      var ctx = cv.getContext('2d'), buf = document.createElement('canvas'), bctx = buf.getContext('2d'), raf = 0, W = 0, H = 0, dpr = 1;

      function colors() {
        var cs = getComputedStyle(document.documentElement), out = [];
        for (var i = 1; i <= 5; i++) { var v = cs.getPropertyValue('--fui-mosaic-' + i).trim(); if (v) out.push(v); }
        return out.length ? out : ['gray'];
      }
      function avoidRects() {
        var m = st.margin, out = [];
        document.querySelectorAll(st.avoid).forEach(function (el) {
          if (el === cv) return;
          var r = el.getBoundingClientRect();
          if (r.width && r.height && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W)
            out.push([r.left - m, r.top - m, r.width + 2 * m, r.height + 2 * m]);
        });
        return out;
      }
      function draw() {
        raf = 0;
        dpr = Math.min(2, window.devicePixelRatio || 1);
        W = window.innerWidth; H = window.innerHeight;
        if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        cv.style.display = st.on && st.amount > 0 ? 'block' : 'none';
        if (!st.on || st.amount <= 0) return;
        var pal = colors(), c = st.cell, R = Math.max(40, st.amount * Math.min(W, H) * .75);
        var cols = Math.ceil(W / c), rows = Math.ceil(H / c);
        var origins = { tl: [0, 0], tr: [W, 0], bl: [0, H], br: [W, H] };
        var alpha = .28 + .5 * st.glow;
        // paint the pixels once into an offscreen buffer, then composite: one blurred copy for glow, one sharp
        if (buf.width !== cv.width || buf.height !== cv.height) { buf.width = cv.width; buf.height = cv.height; }
        bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        bctx.clearRect(0, 0, W, H);
        for (var k = 0; k < st.corners.length; k++) {
          var org = origins[st.corners[k]]; if (!org) continue;
          var i0 = org[0] ? Math.max(0, Math.floor((W - R) / c)) : 0, i1 = org[0] ? cols : Math.min(cols, Math.ceil(R / c));
          var j0 = org[1] ? Math.max(0, Math.floor((H - R) / c)) : 0, j1 = org[1] ? rows : Math.min(rows, Math.ceil(R / c));
          for (var i = i0; i < i1; i++) for (var j = j0; j < j1; j++) {
            var cx = i * c + c / 2, cy = j * c + c / 2;
            // squarish falloff with a little block noise so the edge reads as pixels, not a curve
            var dx = Math.abs(cx - org[0]) / R, dy = Math.abs(cy - org[1]) / R;
            var d = Math.pow(Math.pow(dx, 1.6) + Math.pow(dy, 1.6), 1 / 1.6);
            var f = 1 - d + (hash(i >> 2, j >> 2) - .5) * .35;
            if (f <= 0) continue;
            if (f * f * 64 <= BAYER[(j & 7) * 8 + (i & 7)]) continue;
            bctx.globalAlpha = alpha * Math.min(1, .35 + f);
            bctx.fillStyle = pal[Math.floor(hash(i >> 1, (j >> 1) + 97 * k) * pal.length)];
            bctx.fillRect(i * c, j * c, c - 1, c - 1);
          }
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (st.glow > .05 && 'filter' in ctx) {
          ctx.filter = 'blur(' + ((2 + st.glow * 6) * dpr).toFixed(1) + 'px)'; ctx.globalAlpha = Math.min(1, st.glow * 1.4);
          ctx.drawImage(buf, 0, 0); ctx.filter = 'none';
        }
        ctx.globalAlpha = 1; ctx.drawImage(buf, 0, 0);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1;
        avoidRects().forEach(function (r) { ctx.clearRect(r[0], r[1], r[2], r[3]); });
      }
      function schedule() { if (!raf) raf = requestAnimationFrame(draw); }
      window.addEventListener('resize', schedule);
      window.addEventListener('scroll', schedule, { passive: true, capture: true });
      document.addEventListener('fui:theme', schedule);
      var ro = window.ResizeObserver ? new ResizeObserver(schedule) : null;
      if (ro) ro.observe(document.body);
      draw();

      return {
        canvas: cv,
        set: function (p) { Object.keys(p || {}).forEach(function (k) { st[k] = p[k]; }); schedule(); },
        get: function () { return { on: st.on, amount: st.amount, glow: st.glow }; },
        redraw: draw,
        coverage: function (r) {
          if (!st.on) return 0;
          var x = Math.max(0, Math.floor(r.left * dpr)), y = Math.max(0, Math.floor(r.top * dpr));
          var w = Math.min(cv.width - x, Math.ceil(r.width * dpr)), h = Math.min(cv.height - y, Math.ceil(r.height * dpr));
          if (w <= 0 || h <= 0) return 0;
          var d = ctx.getImageData(x, y, w, h).data, k = 0;
          for (var i = 3; i < d.length; i += 4) if (d[i]) k++;
          return k;
        },
        destroy: function () {
          window.removeEventListener('resize', schedule); window.removeEventListener('scroll', schedule, { capture: true });
          document.removeEventListener('fui:theme', schedule); if (ro) ro.disconnect(); cv.remove();
        }
      };
    }
  };
})();
