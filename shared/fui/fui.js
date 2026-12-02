/* FUI — runtime core (v0.1): theme objects and data-fui-* attributes onto --fui-* custom properties.
   Classic script or ES-module side-effect import; attaches window.FUI. No work at load time.

   Theme file format (repo rule: every file format opens with format + version):
     { "format": "fui-theme", "version": 1,
       "colors": { "alert": "#e8603c", "active": "#3fc1c9", "warn": "#e0a63a", "bg": "#0a0b0c", ... ,
                   "mosaic": ["#..", "#..", ...] },
       "knobs":  { "intensity": .75, "density": .45, "glow": .15, "iso": 0, "mono": 1 },
       "type": "mono" | "sans", "motion": "on" | "off", "mosaic": { "on": true, "amount": .5 } }
   A bare { alert: "#..", knobs: {...} } object (no format) is also taken, for quick calls from code. */
(function () {
  'use strict';
  var FUI = window.FUI = window.FUI || {};
  if (FUI.theme) return;
  FUI.version = '0.1.0';

  // colour keys -> token names
  var COLORS = {
    bg: 'bg', raised: 'raised', sunk: 'sunk', ink: 'ink', neutral: 'neutral',
    line: 'line', lineStrong: 'line-strong', lineFaint: 'line-faint',
    alert: 'alert', active: 'active', warn: 'warn'
  };
  var KNOBS = ['intensity', 'density', 'glow', 'iso', 'mono'];
  var HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

  function root(el) { return el || document.documentElement; }
  function clamp01(v) { v = +v; return isFinite(v) ? Math.min(1, Math.max(0, v)) : null; }

  /** Apply a theme object. Unknown keys are ignored, bad values refused with a console warning. */
  FUI.theme = function (t, el) {
    var r = root(el), s = r.style;
    if (!t || typeof t !== 'object') throw new Error('FUI.theme: object expected');
    if (t.format !== undefined && t.format !== 'fui-theme') throw new Error('FUI.theme: unknown format "' + t.format + '"');
    if (t.format && t.version > 1) throw new Error('FUI.theme: version ' + t.version + ' is newer than this reader (1)');
    var c = t.colors || t;
    Object.keys(COLORS).forEach(function (k) {
      if (c[k] == null) return;
      if (!HEX.test(c[k])) { console.warn('FUI.theme: ' + k + ' is not a #hex colour'); return; }
      s.setProperty('--fui-' + COLORS[k], c[k]);
    });
    if (Array.isArray(c.mosaic)) c.mosaic.slice(0, 5).forEach(function (v, i) {
      if (HEX.test(v)) s.setProperty('--fui-mosaic-' + (i + 1), v);
    });
    var k = t.knobs || {};
    KNOBS.forEach(function (n) { var v = clamp01(k[n]); if (k[n] != null && v != null) s.setProperty('--fui-k-' + n, v); });
    if (t.type === 'sans' || t.type === 'mono') r.setAttribute('data-fui-type', t.type);
    if (t.motion === 'off' || t.motion === 'on') r.setAttribute('data-fui-motion', t.motion);
    r.dispatchEvent(new CustomEvent('fui:theme', { bubbles: true, detail: t }));
    return FUI.readTheme(r);
  };

  /** The theme as it stands now (computed), as a fui-theme v1 object. */
  FUI.readTheme = function (el) {
    var r = root(el), cs = getComputedStyle(r), colors = {}, knobs = {};
    Object.keys(COLORS).forEach(function (k) { colors[k] = cs.getPropertyValue('--fui-' + COLORS[k]).trim(); });
    colors.mosaic = [1, 2, 3, 4, 5].map(function (i) { return cs.getPropertyValue('--fui-mosaic-' + i).trim(); });
    KNOBS.forEach(function (n) { knobs[n] = +(+cs.getPropertyValue('--fui-k-' + n)).toFixed(3); });
    return {
      format: 'fui-theme', version: 1, colors: colors, knobs: knobs,
      type: r.getAttribute('data-fui-type') === 'sans' ? 'sans' : 'mono',
      motion: r.getAttribute('data-fui-motion') === 'off' ? 'off' : 'on'
    };
  };

  /** Clear everything FUI.theme() set inline, back to the stylesheet (and preset) values. */
  FUI.resetTheme = function (el) {
    var r = root(el), s = r.style;
    for (var i = s.length - 1; i >= 0; i--) if (s[i].indexOf('--fui-') === 0) s.removeProperty(s[i]);
    r.removeAttribute('data-fui-type'); r.removeAttribute('data-fui-motion');
    r.dispatchEvent(new CustomEvent('fui:theme', { bubbles: true, detail: null }));
  };

  /** Read data-fui-<token>="value" attributes (e.g. data-fui-alert="#ff5a36", data-fui-k-density=".8")
      from el and its descendants and set them as --fui-<token> on that element. */
  FUI.fromData = function (scope) {
    var els = [root(scope)].concat([].slice.call(root(scope).querySelectorAll('*')));
    els.forEach(function (e) {
      [].slice.call(e.attributes).forEach(function (a) {
        var m = /^data-fui-(.+)$/.exec(a.name);
        if (!m || /^(type|motion|preset|hud|state)$/.test(m[1])) return;
        var v = a.value.trim();
        if (HEX.test(v) || /^-?\d*\.?\d+(px|em|%)?$/.test(v)) e.style.setProperty('--fui-' + m[1], v);
      });
    });
  };

  /** Re-run the scan-tick animation on an element (call it when its data changes). */
  FUI.tick = function (el) {
    if (!el) return;
    el.classList.remove('fui-tick'); void el.offsetWidth; el.classList.add('fui-tick');
  };

  /** True when motion should be skipped (user setting or data-fui-motion="off"). */
  FUI.reducedMotion = function () {
    return document.documentElement.getAttribute('data-fui-motion') === 'off' ||
      (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  };
})();
