/* VRG UI Kit — tokens/tp-theme.js — the Technician theme engine (docs/technician-pack/UI-BRIEF.md §3).
   Two slider colours (base = the instrument and you, the kit's accent; secondary = the system working, the kit's
   activity) + a master intensity become every --vk-* colour role as ready sRGB hex (no CSS oklch(), no relative
   colour syntax: older Edge / WebView must render it). A WCAG contrast guard moves only the lightness of a role
   until it reaches its minimum on its real backgrounds; hue and chroma stay.

     var t = VK.tpTheme.defaults();                     // first-run default = preset "szurke" (UI-Q3 B)
     var r = VK.tpTheme.compute(t);                     // pure: {vars, contrast, warnings, adjusted, mode}
     VK.tpTheme.apply(t, document.documentElement);     // writes the vars, sets data-vk-theme="technician" …
     var p = VK.tpTheme.parse(text);                    // vrg-tp-theme v1 file: {ok, theme, readOnly, error}
     var s = VK.tpTheme.serialize(t);                   // the file text

   Storage is the caller's business: the file state/tp-theme.json is the truth (UI-BRIEF §3.5). This engine never
   touches localStorage. Classic script and ES-module side-effect import alike; a double include is harmless;
   nothing runs at load except defining functions. tokens/theme-technician.css is generated from compute(defaults())
   by tokens/tp-theme-css.js. */
(function (root) {
  'use strict';
  var VK = root.VK = root.VK || {};
  if (VK.tpTheme) return;

  var FORMAT = 'vrg-tp-theme', VERSION = 1;

  var PRESETS = {
    szurke:    { name: 'Szürkeárnyalat', base: { h: 0, s: 0, l: 92 },    secondary: { h: 0, s: 0, l: 70 } },
    kek:       { name: 'Kék',            base: { h: 220, s: 45, l: 85 }, secondary: { h: 40, s: 55, l: 72 } },
    borostyan: { name: 'Borostyán',      base: { h: 75, s: 70, l: 78 },  secondary: { h: 200, s: 40, l: 78 } },
    voros:     { name: 'Vörös riasztás', base: { h: 25, s: 60, l: 70 },  secondary: { h: 0, s: 0, l: 85 } },
    zold:      { name: 'Zöld fázis',     base: { h: 145, s: 45, l: 80 }, secondary: { h: 75, s: 55, l: 75 } },
    melyviz:   { name: 'Mélyvíz',        base: { h: 205, s: 50, l: 82 }, secondary: { h: 50, s: 60, l: 74 } }
  };
  var PRESET_ORDER = ['szurke', 'kek', 'borostyan', 'voros', 'zold', 'melyviz'];
  var DEFAULT_PRESET = 'szurke';
  var CUSTOM = 'sajat';

  /* fixed status hues (OKLCH degrees): they never follow the sliders, only their lightness is guarded */
  var STATUS = { ok: 150, warn: 85, crit: 27, info: 258, idea: 298 };
  var STATUS_HU = { ok: 'rendben', warn: 'figyelmeztetés', crit: 'hiba', info: 'infó', idea: 'ötlet' };
  var NEAR_DEG = 25, NEAR_STEP = 0.035;
  /* categorical layers (wires): power, lighting, data, control, earth, bus, signal, other */
  var LAYERS = [[40, 0.13], [95, 0.12], [255, 0.12], [298, 0.12], [150, 0.12], [185, 0.10], [350, 0.12], [240, 0.015]];

  /* which roles are opaque hex and which carry alpha (tests and tools read these lists) */
  var SOLID = ['--vk-bg', '--vk-bg-sunken', '--vk-surface-1', '--vk-surface-2', '--vk-surface-3', '--vk-border-control',
    '--vk-text', '--vk-text-muted', '--vk-text-faint', '--vk-text-on-accent', '--vk-text-on-solid',
    '--vk-accent', '--vk-accent-hover', '--vk-activity', '--vk-focus', '--vk-select-line',
    '--vk-ok', '--vk-warn', '--vk-crit', '--vk-info', '--vk-idea',
    '--vk-layer-1', '--vk-layer-2', '--vk-layer-3', '--vk-layer-4', '--vk-layer-5', '--vk-layer-6', '--vk-layer-7', '--vk-layer-8',
    '--vk-heat-0', '--vk-heat-1', '--vk-heat-2', '--vk-heat-3', '--vk-heat-4',
    '--vk-term-bg', '--vk-term-text', '--vk-term-ok', '--vk-term-warn', '--vk-term-crit', '--vk-term-info', '--vk-term-muted',
    '--vk-dot-lit'];
  var ALPHA = ['--vk-overlay', '--vk-scrim', '--vk-line', '--vk-line-strong',
    '--vk-accent-soft', '--vk-accent-line', '--vk-activity-soft', '--vk-ok-soft', '--vk-warn-soft', '--vk-crit-soft',
    '--vk-info-soft', '--vk-idea-soft', '--vk-hover-bg', '--vk-press-bg', '--vk-select-bg', '--vk-dot'];
  var EFFECT = ['--vk-shadow-1', '--vk-shadow-overlay', '--vk-glow', '--vk-tp-glow-filter'];

  // ---------- small helpers ----------
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function num(v, lo, hi, dflt) { v = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; if (typeof v !== 'number' || !isFinite(v)) return dflt; return clamp(v, lo, hi); }
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function copy(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // ---------- colour maths: OKLCH → sRGB with gamut clipping, WCAG contrast ----------
  function lin2srgb(x) { return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; }
  function srgb2lin(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function oklchLin(L, C, h) {
    var r = h * Math.PI / 180, a = C * Math.cos(r), b = C * Math.sin(r);
    var l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    var l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  }
  function inGamut(v) { return v[0] >= -1e-4 && v[0] <= 1.0001 && v[1] >= -1e-4 && v[1] <= 1.0001 && v[2] >= -1e-4 && v[2] <= 1.0001; }
  /** largest chroma ≤ C that is inside sRGB at this L and hue (hue and L kept) */
  function clipC(L, C, h) {
    if (inGamut(oklchLin(L, C, h))) return C;
    var lo = 0, hi = C;
    for (var i = 0; i < 20; i++) { var mid = (lo + hi) / 2; if (inGamut(oklchLin(L, mid, h))) lo = mid; else hi = mid; }
    return lo;
  }
  /** a colour: {L, C, h, rgb:[0…255 ×3]}; luminance is computed from the rounded rgb, so the guard measures the hex it writes */
  function col(L, C, h) {
    L = clamp(L, 0, 1); C = Math.max(0, C || 0); h = ((h % 360) + 360) % 360;
    var c = clipC(L, C, h), v = oklchLin(L, c, h);
    var rgb = v.map(function (x) { return Math.round(clamp(lin2srgb(clamp(x, 0, 1)), 0, 1) * 255); });
    return { L: L, C: c, h: h, rgb: rgb };
  }
  function fromRgb(rgb) { return { L: null, C: 0, h: 0, rgb: rgb.map(function (x) { return clamp(x, 0, 255); }) }; }   // composites keep fractions
  function lum(c) { return 0.2126 * srgb2lin(c.rgb[0]) + 0.7152 * srgb2lin(c.rgb[1]) + 0.0722 * srgb2lin(c.rgb[2]); }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function hex(c) { return '#' + c.rgb.map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function rgba(c, a) { return 'rgba(' + c.rgb.join(', ') + ', ' + (+(+a).toFixed(3)) + ')'; }
  /** fg with alpha a composited over an opaque bg (what the browser shows for rgba() / color-mix(… transparent)) */
  function over(fg, a, bg) { return fromRgb([0, 1, 2].map(function (i) { return fg.rgb[i] * a + bg.rgb[i] * (1 - a); })); }
  function hueDist(a, b) { return Math.abs((((a - b) % 360) + 540) % 360 - 180); }

  /** contrast guard: move only L (up on dark, down on light) until c reaches min on every background.
   *  bgs: colours, or functions(candidate) → colour for backgrounds that contain the colour itself (soft tints). */
  function guard(c, bgs, min, dark) {
    function bgList(t) { return bgs.map(function (b) { return typeof b === 'function' ? b(t) : b; }); }
    function okAt(L) { var t = col(L, c.C, c.h), list = bgList(t); for (var i = 0; i < list.length; i++) if (ratio(t, list[i]) < min) return false; return true; }
    if (okAt(c.L)) return { c: c, adjusted: false };
    var lo = c.L, hi = dark ? 1 : 0;
    if (!okAt(hi)) return { c: col(hi, c.C, c.h), adjusted: true };
    for (var i = 0; i < 24; i++) { var mid = (lo + hi) / 2; if (okAt(mid)) hi = mid; else lo = mid; }
    return { c: col(hi, c.C, c.h), adjusted: true };
  }

  // ---------- the theme object ----------
  function presetColours(id) { var p = PRESETS[id] || PRESETS[DEFAULT_PRESET]; return { base: copy(p.base), secondary: copy(p.secondary) }; }
  function defaults() {
    var p = presetColours(DEFAULT_PRESET);
    return { format: FORMAT, version: VERSION, preset: DEFAULT_PRESET, name: null, theme: 'dark',
      base: p.base, secondary: p.secondary, intensity: 100, line: { opacity: 24 }, glow: 3,
      motion: 'full', density: 'compact', custom: [] };
  }
  function hsl(o, d) {
    var out = isObj(o) ? copy(o) : {};
    out.h = num(out.h, 0, 360, d.h); out.s = num(out.s, 0, 100, d.s); out.l = num(out.l, 0, 100, d.l);
    return out;
  }
  /** clamp every known field into range, fill missing ones from defaults(), keep unknown fields as they are */
  function normalize(obj) {
    var d = defaults(), src = isObj(obj) ? obj : {}, o = { format: FORMAT, version: VERSION };
    o.preset = (typeof src.preset === 'string' && (has(PRESETS, src.preset) || src.preset === CUSTOM)) ? src.preset : d.preset;
    o.name = typeof src.name === 'string' && src.name.trim() ? src.name.trim().slice(0, 60) : null;
    o.theme = src.theme === 'light' || src.theme === 'dark' || src.theme === 'auto' ? src.theme : d.theme;
    o.base = hsl(src.base, d.base);
    o.secondary = hsl(src.secondary, d.secondary);
    o.intensity = num(src.intensity, 0, 150, d.intensity);
    o.line = isObj(src.line) ? copy(src.line) : {}; o.line.opacity = num(o.line.opacity, 6, 50, d.line.opacity);
    o.glow = num(src.glow, 0, 8, d.glow);
    o.motion = src.motion === 'reduced' || src.motion === 'full' ? src.motion : d.motion;
    o.density = src.density === 'comfortable' || src.density === 'compact' ? src.density : d.density;
    o.custom = Array.isArray(src.custom) ? src.custom.filter(isObj).map(function (c) {
      var n = normalize(c.theme || c); var e = copy(c); e.name = typeof c.name === 'string' ? c.name.slice(0, 60) : 'Saját';
      e.base = n.base; e.secondary = n.secondary; e.intensity = n.intensity; return e;
    }) : [];
    Object.keys(src).forEach(function (k) { if (!has(o, k)) o[k] = copy(src[k]); });   // unknown fields survive
    return o;
  }
  /** a copy of theme with a preset's colours (and intensity 100); theme mode, motion, density, glow, custom are kept */
  function withPreset(theme, id) {
    if (!has(PRESETS, id)) throw new Error('ismeretlen előbeállítás: ' + id);
    var t = normalize(theme), p = presetColours(id);
    t.preset = id; t.name = null; t.base = p.base; t.secondary = p.secondary; t.intensity = 100;
    return t;
  }

  // ---------- compute ----------
  /** theme → {mode, vars:{'--vk-…': '#rrggbb' | 'rgba(…)' | shadow}, contrast:[{pair, ratio, min, adjusted}], warnings:[…],
   *  adjusted:{base, secondary}}. opts.mode 'dark'|'light' resolves theme 'auto' (default dark). Pure: no DOM. */
  function compute(theme, opts) {
    var t = normalize(theme);
    var mode = t.theme === 'auto' ? ((opts && opts.mode) === 'light' ? 'light' : 'dark') : t.theme;
    var dark = mode === 'dark', I = t.intensity / 100;
    var bh = t.base.h, bC = t.base.s / 100 * 0.20 * I, sC = t.secondary.s / 100 * 0.20 * I;
    var tint = Math.min(0.02, 0.02 * t.base.s / 100 * I);
    var contrast = [], warnings = [];
    function note(name, c, bgs, names, min, adjusted) {
      var list = bgs.map(function (b) { return typeof b === 'function' ? b(c) : b; });
      list.forEach(function (b, i) { contrast.push({ pair: name + ' / ' + names[i], ratio: ratio(c, b), min: min, adjusted: !!adjusted }); });
    }
    function guarded(name, c, bgs, names, min) { var g = guard(c, bgs, min, dark); note(name, g.c, bgs, names, min, g.adjusted); return g; }

    // surfaces, tinted towards the base hue, chroma ≤ 0.02
    var SL = dark ? { bg: 0.155, sunken: 0.125, s1: 0.185, s2: 0.215, s3: 0.25 } : { bg: 0.972, sunken: 0.935, s1: 0.993, s2: 0.962, s3: 0.925 };
    var T = {}; Object.keys(SL).forEach(function (k) { T[k] = col(SL[k], tint, bh); });
    var ALL = [T.bg, T.sunken, T.s1, T.s2, T.s3], ALLN = ['bg', 'bg-sunken', 'surface-1', 'surface-2', 'surface-3'];
    var overlay = over(T.s1, 0.94, T.bg);

    // the two temperatures first (select-bg under text depends on the accent)
    function role(x, C) { var l = x.l / 100; return col(dark ? 0.5 + 0.47 * l : 0.98 - 0.62 * l, C, x.h); }
    var soft = function (a) { return function (c) { return over(c, a, T.s1); }; };
    /* the two temperatures: 4.5 on the grounds, then 4.5 (+ a rounding margin) on their own soft tint over surface-1 */
    function temp(name, c) {
      var g1 = guard(c, [T.bg, T.s1, T.s2, T.s3], 4.5, dark), g2 = guard(g1.c, [soft(0.15)], 4.55, dark);
      note(name, g2.c, [T.bg, T.s1, T.s2, T.s3, soft(0.15)], ['bg', 'surface-1', 'surface-2', 'surface-3', name + '-soft@surface-1'], 4.5, g1.adjusted || g2.adjusted);
      return { c: g2.c, adjusted: g1.adjusted || g2.adjusted };
    }
    var ga = temp('accent', role(t.base, bC));
    var gs = temp('activity', role(t.secondary, sC));
    var acc = ga.c, act = gs.c, accH = col(acc.L + (dark ? 0.06 : -0.06), acc.C, acc.h);
    var selectBg = over(acc, 0.16, T.s1);

    var text = guarded('text', col(dark ? 0.955 : 0.24, Math.min(0.012, tint), bh), ALL.concat([overlay, selectBg]), ALLN.concat(['overlay@bg', 'select-bg@surface-1']), 7).c;
    var muted = guarded('text-muted', col(dark ? 0.76 : 0.47, Math.min(0.02, tint * 1.2), bh), ALL, ALLN, 4.5).c;
    var faint = col(dark ? 0.6 : 0.62, tint, bh);
    var ctl = guarded('border-control', col(dark ? 0.55 : 0.62, Math.min(0.03, tint * 1.5), bh), ALL, ALLN, 3).c;

    // status colours: fixed hues; one step more chroma when a slider hue is within 25°
    var st = {};
    Object.keys(STATUS).forEach(function (n) {
      var h = STATUS[n], C = dark ? 0.12 : 0.14;
      [['base', t.base], ['secondary', t.secondary]].forEach(function (x) {
        if (x[1].s > 15 && hueDist(x[1].h, h) < NEAR_DEG) {
          C += NEAR_STEP;
          warnings.push({ code: 'hue-near', role: x[0], status: n, deg: Math.round(hueDist(x[1].h, h)),
            text: 'Az ' + (x[0] === 'base' ? 'alapszín' : 'másodlagos szín') + ' árnyalata 25°-nál közelebb van a(z) „' + STATUS_HU[n] +
              '” állapotszínhez: a jelentést az alak és a felirat viszi, az állapotszín egy fokkal telítettebb.' });
        }
      });
      st[n] = guarded(n, col(dark ? 0.8 : 0.5, C, h), [T.bg, T.sunken, T.s1, T.s2, T.s3], ['bg', 'bg-sunken', 'surface-1', 'surface-2', 'surface-3'], 4.5).c;
    });

    // text on filled colours: the best of a dark and a light ink, measured
    function ink(fills, names, label) {
      var cands = dark ? [T.sunken, T.bg, col(1, 0, 0)] : [col(1, 0, 0), T.s1, col(0.18, 0, 0)];
      var best = cands[0], bestMin = -1;
      cands.forEach(function (c) { var m = Math.min.apply(null, fills.map(function (f) { return ratio(c, f); })); if (m > bestMin) { bestMin = m; best = c; } });
      note(label, best, fills, names, 4.5, false);
      return best;
    }
    var onAccent = ink([acc, accH], ['accent', 'accent-hover'], 'text-on-accent');
    var onSolid = ink([acc, act, st.ok, st.warn, st.crit, st.info, st.idea], ['accent', 'activity', 'ok', 'warn', 'crit', 'info', 'idea'], 'text-on-solid');

    // layers (wires, series): fixed hues, 3:1 on the grounds
    var layers = LAYERS.map(function (x, i) {
      return guarded('layer-' + (i + 1), col(dark ? 0.78 : 0.52, x[1], x[0]), [T.bg, T.s1, T.s2, T.s3], ['bg', 'surface-1', 'surface-2', 'surface-3'], 3).c;
    });
    // heat: surface-2 → activity
    var heat = [0, 1, 2, 3, 4].map(function (k) {
      if (k === 0) return T.s2; if (k === 4) return act;
      var f = k / 4; return col(T.s2.L + (act.L - T.s2.L) * f, tint + (act.C - tint) * f, act.C > 0.001 ? act.h : bh);
    });
    note('heat-4', heat[4], [heat[0]], ['heat-0'], 3, false);

    var lo = t.line.opacity / 100, g = t.glow;
    var V = {
      '--vk-bg': hex(T.bg), '--vk-bg-sunken': hex(T.sunken), '--vk-surface-1': hex(T.s1), '--vk-surface-2': hex(T.s2), '--vk-surface-3': hex(T.s3),
      '--vk-overlay': rgba(T.s1, 0.94), '--vk-scrim': dark ? rgba(col(0.08, 0, 0), 0.62) : rgba(text, 0.32),
      '--vk-line': rgba(text, lo * 0.45), '--vk-line-strong': rgba(text, lo), '--vk-border-control': hex(ctl),
      '--vk-text': hex(text), '--vk-text-muted': hex(muted), '--vk-text-faint': hex(faint),
      '--vk-text-on-accent': hex(onAccent), '--vk-text-on-solid': hex(onSolid),
      '--vk-accent': hex(acc), '--vk-accent-hover': hex(accH), '--vk-activity': hex(act), '--vk-focus': hex(acc)
    };
    Object.keys(st).forEach(function (n) { V['--vk-' + n] = hex(st[n]); });
    layers.forEach(function (c, i) { V['--vk-layer-' + (i + 1)] = hex(c); });
    heat.forEach(function (c, i) { V['--vk-heat-' + i] = hex(c); });
    V['--vk-term-bg'] = hex(T.sunken); V['--vk-term-text'] = hex(text);
    ['ok', 'warn', 'crit', 'info'].forEach(function (n) { V['--vk-term-' + n] = hex(st[n]); });
    V['--vk-term-muted'] = hex(muted);
    V['--vk-shadow-1'] = 'none'; V['--vk-shadow-overlay'] = 'none';          // Mélyvíz M5: no drop shadows
    V['--vk-glow'] = g > 0 ? '0 0 ' + g + 'px ' + rgba(acc, 0.45) : 'none';
    V['--vk-tp-glow-filter'] = g > 0 ? 'drop-shadow(0 0 ' + (+(g * 0.6).toFixed(1)) + 'px ' + rgba(acc, 0.5) + ')' : 'none';
    V['--vk-accent-soft'] = rgba(acc, 0.15); V['--vk-accent-line'] = rgba(acc, 0.55); V['--vk-activity-soft'] = rgba(act, 0.15);
    Object.keys(st).forEach(function (n) { V['--vk-' + n + '-soft'] = rgba(st[n], 0.15); });
    V['--vk-hover-bg'] = rgba(text, 0.06); V['--vk-press-bg'] = rgba(text, 0.10);
    V['--vk-select-bg'] = rgba(acc, 0.16); V['--vk-select-line'] = hex(acc);
    V['--vk-dot'] = rgba(text, 0.30); V['--vk-dot-lit'] = hex(acc);

    return { mode: mode, vars: V, contrast: contrast, warnings: warnings, adjusted: { base: ga.adjusted, secondary: gs.adjusted } };
  }

  // ---------- apply to the DOM ----------
  var APPLIED = '__vkTpVars';
  function prefersLight() { try { return !!(root.matchMedia && root.matchMedia('(prefers-color-scheme: light)').matches); } catch (e) { return false; } }
  function fire(name, detail) {
    if (typeof document === 'undefined') return;
    var ev;
    try { ev = new CustomEvent(name, { detail: detail }); } catch (e) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent(name, false, false, detail); }
    document.dispatchEvent(ev);
  }
  /** write the computed roles into el.style (default <html>) and set data-vk-theme / data-tp-mode / data-vk-density /
   *  data-tp-motion, --vk-tp-glow and --vk-tp-line-opacity; fires 'vk:theme' on document. Returns compute()'s result. */
  function apply(theme, el) {
    el = el || document.documentElement;
    var t = normalize(theme);
    var r = compute(t, { mode: t.theme === 'auto' ? (prefersLight() ? 'light' : 'dark') : t.theme });
    var keys = Object.keys(r.vars);
    keys.forEach(function (k) { el.style.setProperty(k, r.vars[k]); });
    el.style.setProperty('--vk-tp-glow', t.glow + 'px');
    el.style.setProperty('--vk-tp-line-opacity', String(t.line.opacity / 100));
    el.style.colorScheme = r.mode;
    el.setAttribute('data-vk-theme', 'technician');
    el.setAttribute('data-tp-mode', r.mode);
    el.setAttribute('data-vk-density', t.density);
    el.setAttribute('data-tp-motion', t.motion);
    el[APPLIED] = keys.concat(['--vk-tp-glow', '--vk-tp-line-opacity']);
    fire('vk:theme', { theme: 'technician', mode: r.mode, tp: t, result: r, target: el });
    return r;
  }
  /** undo apply(): remove the written properties and the tp attributes (data-vk-theme only when it is "technician") */
  function clear(el) {
    el = el || document.documentElement;
    (el[APPLIED] || SOLID.concat(ALPHA, EFFECT, ['--vk-tp-glow', '--vk-tp-line-opacity'])).forEach(function (k) { el.style.removeProperty(k); });
    el.style.colorScheme = '';
    ['data-tp-mode', 'data-tp-motion'].forEach(function (a) { el.removeAttribute(a); });
    if (el.getAttribute('data-vk-theme') === 'technician') el.removeAttribute('data-vk-theme');
    el[APPLIED] = null;
  }

  // ---------- the vrg-tp-theme file ----------
  /** text (or an already parsed object) → {ok:true, theme, readOnly:false} | {ok:false, readOnly:true, version, error} for a
   *  newer version (kept as it is, never half-read) | {ok:false, readOnly:false, error} for anything else */
  function parse(text) {
    var j;
    if (isObj(text)) j = text;
    else { try { j = JSON.parse(String(text)); } catch (e) { return { ok: false, readOnly: false, error: 'nem JSON: ' + e.message }; } }
    if (!isObj(j)) return { ok: false, readOnly: false, error: 'nem objektum' };
    if (j.format !== FORMAT) return { ok: false, readOnly: false, error: 'ismeretlen formátum: ' + JSON.stringify(j.format) };
    if (typeof j.version !== 'number' || !isFinite(j.version) || Math.floor(j.version) !== j.version || j.version < 1)
      return { ok: false, readOnly: false, error: 'hibás verzió: ' + JSON.stringify(j.version) };
    if (j.version > VERSION) return { ok: false, readOnly: true, version: j.version, error: 'újabb verzió (' + j.version + '), csak olvasható' };
    return { ok: true, readOnly: false, theme: normalize(j) };
  }
  function serialize(theme) { return JSON.stringify(normalize(theme), null, 2) + '\n'; }

  VK.tpTheme = {
    FORMAT: FORMAT, VERSION: VERSION, PRESETS: PRESETS, PRESET_ORDER: PRESET_ORDER, DEFAULT_PRESET: DEFAULT_PRESET, CUSTOM: CUSTOM,
    STATUS_HUES: STATUS, ROLES: { solid: SOLID, alpha: ALPHA, effect: EFFECT },
    presets: PRESETS,
    defaults: defaults, normalize: normalize, withPreset: withPreset, compute: compute, apply: apply, clear: clear,
    parse: parse, serialize: serialize,
    color: { oklch: col, hex: hex, rgba: rgba, ratio: ratio, guard: guard }
  };
})(typeof window !== 'undefined' ? window : this);
