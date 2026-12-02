/* FUI HUD parts (v0.1): original inline-SVG builders. Each returns an SVG markup string; FUI.hud.render(el, name, opts)
   puts one into an element. Drawn new for VRG: hairlines in currentColor, state through data-state / class "on".

   Parts: brackets, frame, connector, ruler, arc, reticle, halo.
   Motion is functional only: draw-on when the part first appears (class fui-draw, set by render unless
   opts.draw === false), a scan sweep on update (FUI.hud.scan(svg)), a pulse on alert (opts.alert). */
(function () {
  'use strict';
  var FUI = window.FUI = window.FUI || {};
  if (FUI.hud) return;

  function n(v) { return Math.round(v * 100) / 100; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function svg(w, h, body, cls, label) {
    return '<svg class="fui-hud' + (cls ? ' ' + cls : '') + '" viewBox="0 0 ' + n(w) + ' ' + n(h) + '" width="' + n(w) + '" height="' + n(h) + '"' +
      (label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"') + '>' + body + '</svg>';
  }
  function polar(cx, cy, r, deg) { var a = (deg - 90) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
  function arcPath(cx, cy, r, a0, a1) {
    var p0 = polar(cx, cy, r, a0), p1 = polar(cx, cy, r, a1), large = (a1 - a0) > 180 ? 1 : 0;
    return 'M' + n(p0[0]) + ' ' + n(p0[1]) + 'A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + n(p1[0]) + ' ' + n(p1[1]);
  }

  var P = {};

  /** Four L-shaped corner brackets around a w × h box. */
  P.brackets = function (o) {
    var w = o.w || 120, h = o.h || 80, L = o.len || 12, i = .5, d = '';
    d += 'M' + i + ' ' + L + 'V' + i + 'H' + L;
    d += 'M' + (w - L) + ' ' + i + 'H' + (w - i) + 'V' + L;
    d += 'M' + (w - i) + ' ' + (h - L) + 'V' + (h - i) + 'H' + (w - L);
    d += 'M' + L + ' ' + (h - i) + 'H' + i + 'V' + (h - L);
    return svg(w, h, '<path class="trace s2" pathLength="1" d="' + d + '"/>', o.cls, o.label);
  };

  /** Frame corners with a notch, a short tick run and an index code (e.g. "DB//02"). */
  P.frame = function (o) {
    var w = o.w || 220, h = o.h || 120, L = o.len || 18, c = 6, i = .5, code = o.code || '', d = '';
    d += 'M' + i + ' ' + (L + c) + 'V' + (c + i) + 'L' + (c + i) + ' ' + i + 'H' + (L + c);   // cut top-left
    d += 'M' + (w - L) + ' ' + i + 'H' + (w - i) + 'V' + L;
    d += 'M' + (w - i) + ' ' + (h - L - c) + 'V' + (h - c - i) + 'L' + (w - c - i) + ' ' + (h - i) + 'H' + (w - L - c); // cut bottom-right
    d += 'M' + L + ' ' + (h - i) + 'H' + i + 'V' + (h - L);
    var ticks = '';
    for (var k = 0; k < 6; k++) ticks += 'M' + (w - L - 10 - k * 4) + ' ' + (h - 3) + 'v-' + (k % 3 ? 2 : 4);
    var body = '<path class="trace s2" pathLength="1" d="' + d + '"/>' +
      '<path class="wipe s4" d="' + ticks + '"/>' +
      (code ? '<text x="' + (L + c + 6) + '" y="4" dominant-baseline="middle">' + esc(code) + '</text>' : '');
    return svg(w, h, body, o.cls, o.label);
  };

  /** Connector: line + dot + optional elbow (elbow: 'h' = across first, 'v' = down first). Dashed unless solid. */
  P.connector = function (o) {
    var x1 = o.x1 || 4, y1 = o.y1 || 4, x2 = o.x2 == null ? 140 : o.x2, y2 = o.y2 == null ? 60 : o.y2;
    var w = Math.max(x1, x2) + 6, h = Math.max(y1, y2) + 6, d = 'M' + x1 + ' ' + y1;
    if (o.elbow === 'v') d += 'V' + y2 + 'H' + x2;
    else if (o.elbow === 'h') d += 'H' + x2 + 'V' + y2;
    else if (o.elbow === 'mid') { var mx = (x1 + x2) / 2; d += 'H' + mx + 'V' + y2 + 'H' + x2; }
    else d += 'L' + x2 + ' ' + y2;
    var st = o.state ? ' data-state="' + esc(o.state) + '"' : '';
    var body = '<g' + st + '><path class="wipe' + (o.solid ? '' : ' dash') + '" d="' + d + '"/>' +
      '<circle class="dot" cx="' + x1 + '" cy="' + y1 + '" r="2.2"/>' +
      '<circle cx="' + x2 + '" cy="' + y2 + '" r="3"/></g>';
    return svg(o.w || w, o.h || h, body, o.cls, o.label);
  };

  /** Tick ruler: minor every `minor`, major every `major` with a numeric label. */
  P.ruler = function (o) {
    var len = o.len || 240, minor = o.minor || 5, major = o.major || 25, from = o.from || 0, unit = o.unit || '';
    var scale = o.scale || 1, d = 'M0 .5H' + len, txt = '';
    for (var x = 0; x <= len + .01; x += minor) {
      var big = Math.abs((x / major) - Math.round(x / major)) < 1e-6;
      d += 'M' + n(x + .5) + ' 0v' + (big ? 8 : 4);
      if (big) txt += '<text x="' + n(x) + '" y="18" text-anchor="' + (x === 0 ? 'start' : x >= len ? 'end' : 'middle') + '">' +
        n(from + x * scale) + (x >= len ? unit : '') + '</text>';
    }
    var body = '<path class="trace s2" pathLength="1" d="' + d + '"/>' + txt +
      '<line class="scan" x1="0" y1="-2" x2="0" y2="10" style="--sweep:' + len + 'px"/>';
    return svg(len + 1, 22, body, o.cls, o.label);
  };

  /** Segmented arc gauge: `segments` pieces from a0 to a1 degrees; value 0..1 lights the first ones. */
  P.arc = function (o) {
    var r = o.r || 46, sw = o.width || 6, a0 = o.from == null ? -120 : o.from, a1 = o.to == null ? 120 : o.to;
    var seg = o.segments || 18, gap = o.gap == null ? 2.2 : o.gap, v = o.value == null ? .6 : o.value;
    var size = (r + sw + 14) * 2, c = size / 2, step = (a1 - a0) / seg, body = '', lit = Math.round(v * seg);
    var on = o.state === 'alert' ? ' alert-on' : ' on';
    for (var k = 0; k < seg; k++) {
      body += '<path class="seg' + (k < lit ? on : ' s4') + '" style="stroke-width:' + sw + '" d="' +
        arcPath(c, c, r, a0 + k * step + gap / 2, a0 + (k + 1) * step - gap / 2) + '"/>';
    }
    body = body.replace(/alert-on/g, '" data-state="alert');
    body += '<path class="trace s4" pathLength="1" d="' + arcPath(c, c, r + sw / 2 + 5, a0, a1) + '"/>';
    for (var t = 0; t <= 4; t++) {
      var a = a0 + (a1 - a0) * t / 4, p = polar(c, c, r + sw / 2 + 5, a), q = polar(c, c, r + sw / 2 + 9, a);
      body += '<path class="s2" d="M' + n(p[0]) + ' ' + n(p[1]) + 'L' + n(q[0]) + ' ' + n(q[1]) + '"/>';
    }
    if (o.text != null) body += '<text class="big" x="' + c + '" y="' + (c + 2) + '" text-anchor="middle" dominant-baseline="middle" style="font-size:15px;letter-spacing:.04em;fill:var(--fui-text-1)">' + esc(o.text) + '</text>';
    if (o.caption) body += '<text x="' + c + '" y="' + (c + 18) + '" text-anchor="middle">' + esc(o.caption) + '</text>';
    return svg(size, size, body, o.cls, o.label);
  };

  /** Reticle: broken ring, inner cross with a gap, four outer ticks, centre dot. */
  P.reticle = function (o) {
    var r = o.r || 34, s = (r + 12) * 2, c = s / 2, g = r * .35, body = '';
    body += '<path class="trace s2" pathLength="1" d="' + arcPath(c, c, r, 10, 80) + arcPath(c, c, r, 100, 170) +
      arcPath(c, c, r, 190, 260) + arcPath(c, c, r, 280, 350) + '"/>';
    body += '<path class="wipe" d="M' + (c - r + 6) + ' ' + c + 'H' + (c - g) + 'M' + (c + g) + ' ' + c + 'H' + (c + r - 6) +
      'M' + c + ' ' + (c - r + 6) + 'V' + (c - g) + 'M' + c + ' ' + (c + g) + 'V' + (c + r - 6) + '"/>';
    body += '<path class="s4" d="M' + c + ' 1v6M' + c + ' ' + (s - 1) + 'v-6M1 ' + c + 'h6M' + (s - 1) + ' ' + c + 'h-6"/>';
    body += '<circle class="dot' + (o.alert ? ' pulse' : '') + '"' + (o.alert ? ' data-state="alert"' : '') + ' cx="' + c + '" cy="' + c + '" r="2"/>';
    return svg(s, s, body, o.cls, o.label);
  };

  /** Dotted halo: one or two dotted rings (round caps on a 0-length dash = dots). */
  P.halo = function (o) {
    var r = o.r || 60, s = (r + 8) * 2, c = s / 2;
    var body = '<circle class="halo s2" cx="' + c + '" cy="' + c + '" r="' + r + '"/>' +
      (o.inner !== false ? '<circle class="halo s4" cx="' + c + '" cy="' + c + '" r="' + (r - 9) + '" style="stroke-dasharray:0 9"/>' : '');
    return svg(s, s, '<g class="wipe">' + body + '</g>', o.cls, o.label);
  };

  FUI.hud = {
    parts: P,
    /** Render part `name` into el. opts.draw === false skips the draw-on. Returns the <svg>. */
    render: function (el, name, opts) {
      if (!P[name]) throw new Error('FUI.hud: unknown part ' + name);
      el.innerHTML = P[name](opts || {});
      var s = el.firstElementChild;
      if (!opts || opts.draw !== false) s.classList.add('fui-draw');
      return s;
    },
    /** One scan sweep (parts that carry a .scan line, e.g. ruler) and a tick flash on the host. */
    scan: function (svgEl) {
      if (!svgEl) return;
      svgEl.classList.remove('fui-scan'); void svgEl.getBoundingClientRect(); svgEl.classList.add('fui-scan');
    },
    /** Render every [data-fui-hud="part"] under root; options from data-* (numbers parsed). */
    mountAll: function (root) {
      [].forEach.call((root || document).querySelectorAll('[data-fui-hud]'), function (el) {
        var o = {};
        Object.keys(el.dataset).forEach(function (k) {
          if (k === 'fuiHud') return; var v = el.dataset[k]; o[k] = isFinite(+v) && v !== '' ? +v : v;
        });
        FUI.hud.render(el, el.getAttribute('data-fui-hud'), o);
      });
    }
  };
})();
