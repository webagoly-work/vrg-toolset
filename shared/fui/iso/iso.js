/* FUI iso primitive (v0.1): boxes projected from a flat plan (t = 0, seen from above) to isometric (t = 1).
   Light top face, two hatched visible sides, optional dotted halo round the base, leader-line labels.

     FUI.iso.scene({
       t: 1,                                   // 0 = plan, 1 = isometric (the --fui-k-iso knob)
       unit: 1,                                // px per plan unit
       grid: { w: 8, d: 8, step: 1 },          // optional floor grid
       halo: { x: 4, y: 4, r: 5 },             // optional dotted halo, plan coordinates
       boxes: [ { x, y, w, d, h, z, state: 'active' | 'alert', label: 'DB//02', value: '24 kW', side: 'right' } ]
                                               // z = base height (default 0): boxes can stand on each other; id → data-id on the box's <g>
     })  -> SVG string
     FUI.iso.box({ w, d, h, ... })             // one box, same options

   Labels go to the left or right edge of the drawing (side), joined by a dot + elbow leader, and are spread
   vertically so they never overlap. */
(function () {
  'use strict';
  var FUI = window.FUI = window.FUI || {};
  if (FUI.iso) return;

  var uid = 0;
  function n(v) { return Math.round(v * 10) / 10; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function projector(t, u) {
    var a = (45 * t) * Math.PI / 180;                       // plan rotation
    var e = (90 - (90 - 35.264) * t) * Math.PI / 180;       // elevation: 90° = straight down, 35.264° = isometric
    var ca = Math.cos(a), sa = Math.sin(a), se = Math.sin(e), ce = Math.cos(e);
    return function (x, y, z) {
      return [(x * ca - y * sa) * u, ((x * sa + y * ca) * se - z * ce) * u];
    };
  }
  function poly(pts) { return pts.map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join(' '); }

  FUI.iso = {
    scene: function (o) {
      o = o || {};
      var t = Math.min(1, Math.max(0, o.t == null ? 1 : o.t)), u = o.unit || 20, P = projector(t, u);
      var id = 'fuiiso' + (++uid), boxes = (o.boxes || []).slice();
      var parts = { floor: '', halo: '', body: '' }, pts = [], anchors = [];

      if (o.grid) {
        var g = o.grid, st = g.step || 1;
        for (var gx = 0; gx <= g.w; gx += st) { var a1 = P(gx, 0, 0), b1 = P(gx, g.d, 0); pts.push(a1, b1); parts.floor += '<line class="grid" x1="' + n(a1[0]) + '" y1="' + n(a1[1]) + '" x2="' + n(b1[0]) + '" y2="' + n(b1[1]) + '"/>'; }
        for (var gy = 0; gy <= g.d; gy += st) { var a2 = P(0, gy, 0), b2 = P(g.w, gy, 0); pts.push(a2, b2); parts.floor += '<line class="grid" x1="' + n(a2[0]) + '" y1="' + n(a2[1]) + '" x2="' + n(b2[0]) + '" y2="' + n(b2[1]) + '"/>'; }
      }
      if (o.halo) {
        var h = o.halo, c = P(h.x, h.y, 0), se = Math.sin((90 - (90 - 35.264) * t) * Math.PI / 180);
        var rx = h.r * u, ry = h.r * u * se;
        pts.push([c[0] - rx, c[1] - ry], [c[0] + rx, c[1] + ry]);
        parts.halo = '<ellipse class="halo" cx="' + n(c[0]) + '" cy="' + n(c[1]) + '" rx="' + n(rx) + '" ry="' + n(ry) + '"/>' +
          '<ellipse class="halo2" cx="' + n(c[0]) + '" cy="' + n(c[1]) + '" rx="' + n(rx * 1.12) + '" ry="' + n(ry * 1.12) + '"/>';
      }

      // painter's order: far boxes first
      boxes.sort(function (p, q) { return ((p.z || 0) - (q.z || 0)) || ((p.x + p.w / 2 + p.y + p.d / 2) - (q.x + q.w / 2 + q.y + q.d / 2)); });
      boxes.forEach(function (b, i) {
        var x0 = b.x || 0, y0 = b.y || 0, x1 = x0 + b.w, y1 = y0 + b.d, zb = b.z || 0, z = zb + (b.h || 0);
        var front = [P(x0, y1, zb), P(x1, y1, zb), P(x1, y1, z), P(x0, y1, z)];
        var right = [P(x1, y0, zb), P(x1, y1, zb), P(x1, y1, z), P(x1, y0, z)];
        var top = [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)];
        var base = [P(x0, y0, zb), P(x1, y0, zb), P(x1, y1, zb), P(x0, y1, zb)];
        pts = pts.concat(front, right, top);
        var st = b.state ? ' data-state="' + esc(b.state) + '"' : '';
        if (b.id) st += ' data-id="' + esc(b.id) + '"';             // a handle for clicks (e.g. a layer of a stack)
        var g = '<g' + st + '>';
        if (t > 0.02 && z > zb) {
          g += '<polygon class="side-bg" points="' + poly(front) + '"/><polygon class="side" fill="url(#' + id + 'h1)" points="' + poly(front) + '"/>';
          g += '<polygon class="side-bg" points="' + poly(right) + '"/><polygon class="side" fill="url(#' + id + 'h2)" points="' + poly(right) + '"/>';
        } else {
          g += '<polygon class="base" points="' + poly(base) + '"/>';
        }
        g += '<polygon class="top" points="' + poly(top) + '"/></g>';
        parts.body += g;
        if (b.label) {
          var tc = P((x0 + x1) / 2, (y0 + y1) / 2, z);
          anchors.push({ at: tc, b: b });
        }
      });

      // bounds of the drawing
      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      pts.forEach(function (p) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
      if (!isFinite(minX)) { minX = minY = 0; maxX = maxY = 10; }

      // leader labels at the edges, spread so they never overlap
      var lab = '', gutter = o.gutter == null ? 120 : o.gutter, LH = 26;
      ['left', 'right'].forEach(function (side) {
        var list = anchors.filter(function (a) { return (a.b.side || (a.at[0] > (minX + maxX) / 2 ? 'right' : 'left')) === side; });
        list.sort(function (p, q) { return p.at[1] - q.at[1]; });
        var y = -Infinity;
        list.forEach(function (a) {
          var ly = Math.max(a.at[1], y + LH); y = ly;
          var ex = side === 'right' ? maxX + 24 : minX - 24, tx = side === 'right' ? ex + 6 : ex - 6;
          var anchor = side === 'right' ? 'start' : 'end', s = a.b.state === 'alert' ? ' data-state="alert"' : '';
          lab += '<path class="lead"' + s + ' d="M' + n(a.at[0]) + ' ' + n(a.at[1]) + 'L' + n((a.at[0] + ex) / 2) + ' ' + n(ly) + 'H' + n(ex) + '"/>' +
            '<circle class="lead-dot"' + s + ' cx="' + n(a.at[0]) + '" cy="' + n(a.at[1]) + '" r="2.2"/>' +
            '<text' + s + ' x="' + n(tx) + '" y="' + n(ly - 3) + '" text-anchor="' + anchor + '">' + esc(a.b.label) + '</text>' +
            (a.b.value ? '<text class="v" x="' + n(tx) + '" y="' + n(ly + 9) + '" text-anchor="' + anchor + '">' + esc(a.b.value) + '</text>' : '');
          maxY = Math.max(maxY, ly + 12);
        });
      });
      if (anchors.length) { minX -= gutter; maxX += gutter; }

      var pad = 10, vb = [minX - pad, minY - pad - 6, maxX - minX + pad * 2, maxY - minY + pad * 2 + 6].map(n);
      var defs = '<defs>' +
        '<pattern id="' + id + 'h1" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="hatch-line" x1="0" y1="0" x2="0" y2="5"/></pattern>' +
        '<pattern id="' + id + 'h2" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line class="hatch-line" x1="0" y1="0" x2="0" y2="3"/></pattern>' +
        '</defs>';
      return '<svg class="fui-iso" viewBox="' + vb.join(' ') + '" width="' + vb[2] + '" height="' + vb[3] + '"' +
        (o.label ? ' role="img" aria-label="' + esc(o.label) + '"' : ' aria-hidden="true"') + '>' +
        defs + '<g class="wipe">' + parts.floor + parts.halo + '</g>' + parts.body + lab + '</svg>';
    },
    box: function (o) {
      o = o || {};
      var b = { x: 0, y: 0, w: o.w || 3, d: o.d || 3, h: o.h == null ? 2 : o.h, state: o.state, label: o.label, value: o.value, side: o.side };
      return FUI.iso.scene({ t: o.t, unit: o.unit, boxes: [b], label: o.ariaLabel, gutter: o.gutter,
        halo: o.halo ? { x: b.w / 2, y: b.d / 2, r: Math.max(b.w, b.d) * .85 } : null });
    }
  };
})();
