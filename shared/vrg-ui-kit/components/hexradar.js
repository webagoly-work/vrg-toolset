/* VRG UI Kit — components/hexradar.js — the attribute matrix (a radar of values on spokes).
     var m = VK.hexradar.mount(el, { label, max: 20, axes: [{ id, label, value }], ref: [values] | null, flat })
       → { update(axes, ref), destroy() }
     VK.hexradar.points(n, r, flat) → [[x, y], …]   (pure: spoke ends, first spoke up, or right when flat)
   Six axes with flat (the default for six) give a flat-top hexagon that sits with hexnav. The SVG is role="img";
   its aria-label carries every value ("Kitartás 14/20, …"), so the shape is never the only carrier.
   Depends on: core.js (only for VK). Styles: components/hexradar.css. */
(function (root) {
  'use strict';
  var VK = root.VK = root.VK || {};
  if (VK.hexradar) return;
  var NS = 'http://www.w3.org/2000/svg', R = 100;

  function points(n, r, flat) {
    var out = [], start = flat ? 0 : -90;
    for (var i = 0; i < n; i++) { var a = (start + i * 360 / n) * Math.PI / 180; out.push([r * Math.cos(a), r * Math.sin(a)]); }
    return out;
  }
  function el(tag, cls, attrs) {
    var e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e;
  }
  function poly(pts) { return pts.map(function (p) { return p[0].toFixed(2) + ',' + p[1].toFixed(2); }).join(' '); }

  function mount(host, opts) {
    opts = opts || {};
    var max = opts.max > 0 ? opts.max : 20, label = opts.label || 'Attribútumok';
    host.classList.add('vk-hexradar');
    var svg = el('svg', 'vk-hexradar__svg', { viewBox: '-150 -128 300 256', role: 'img' });
    host.appendChild(svg);

    function draw(axes, ref) {
      axes = (axes || []).filter(function (a) { return a && a.label; });
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var n = axes.length; if (n < 3) { svg.setAttribute('aria-label', label + ': nincs elég adat'); return; }
      var flat = opts.flat !== undefined ? !!opts.flat : n === 6, ends = points(n, R, flat);
      for (var k = 1; k <= 4; k++) svg.appendChild(el('polygon', 'vk-hexradar__ring' + (k === 4 ? ' vk-hexradar__ring--outer' : ''), { points: poly(points(n, R * k / 4, flat)) }));
      ends.forEach(function (p) { svg.appendChild(el('line', 'vk-hexradar__spoke', { x1: 0, y1: 0, x2: p[0].toFixed(2), y2: p[1].toFixed(2) })); });
      var val = function (v, i) { var f = Math.max(0, Math.min(1, (+v || 0) / max)); return [ends[i][0] * f, ends[i][1] * f]; };
      if (ref && ref.length === n) svg.appendChild(el('polygon', 'vk-hexradar__ref', { points: poly(ref.map(val)) }));
      var vp = axes.map(function (a, i) { return val(a.value, i); });
      svg.appendChild(el('polygon', 'vk-hexradar__area', { points: poly(vp) }));
      vp.forEach(function (p) { svg.appendChild(el('circle', 'vk-hexradar__pt', { cx: p[0].toFixed(2), cy: p[1].toFixed(2), r: 2.4 })); });
      points(n, R + 12, flat).forEach(function (p, i) {
        var anchor = Math.abs(p[0]) < 8 ? 'middle' : p[0] > 0 ? 'start' : 'end';
        var dy = p[1] < -R ? -4 : p[1] > R ? 10 : 3;
        var t = el('text', 'vk-hexradar__label', { x: p[0].toFixed(1), y: (p[1] + dy).toFixed(1), 'text-anchor': anchor });
        t.textContent = axes[i].label + ' ';
        var v = el('tspan', 'vk-hexradar__val'); v.textContent = String(axes[i].value); t.appendChild(v);
        svg.appendChild(t);
      });
      fit();
      svg.setAttribute('aria-label', label + ': ' + axes.map(function (a) { return a.label + ' ' + a.value + '/' + max; }).join(', '));
    }
    /* fit the viewBox to what was drawn, labels included, so long labels never leave the box (getBBox needs layout;
       when the host is hidden the default box stays) */
    function fit() {
      var bb; try { bb = svg.getBBox(); } catch (e) { bb = null; }
      if (!bb || !bb.width) { svg.setAttribute('viewBox', '-150 -128 300 256'); return; }
      var pad = 6;
      svg.setAttribute('viewBox', [bb.x - pad, bb.y - pad, bb.width + 2 * pad, bb.height + 2 * pad].map(function (v) { return v.toFixed(1); }).join(' '));
    }
    draw(opts.axes, opts.ref);
    return { update: draw, destroy: function () { host.classList.remove('vk-hexradar'); if (svg.parentNode) svg.parentNode.removeChild(svg); } };
  }
  VK.hexradar = { mount: mount, points: points };
})(typeof window !== 'undefined' ? window : globalThis);
