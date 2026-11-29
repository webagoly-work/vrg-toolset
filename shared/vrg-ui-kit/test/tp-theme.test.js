#!/usr/bin/env node
/* VRG UI Kit — test/tp-theme.test.js — the Technician theme engine, no dependencies.
   Loads tokens/tp-theme.js in a vm sandbox and sweeps the sliders: every preset × dark/light, plus a grid
   (h step 15, s ∈ {0,50,100}, l ∈ {0,25,50,75,100}, intensity ∈ {0,100,150}, both themes; base and secondary).
   Per computed theme: every guarded pair meets its minimum (re-measured here from the hex output, independently of
   the engine), every opaque role is #rrggbb, every alpha role is a valid rgba(); also the kit's own verify.js pairs.
   Then normalize clamps, parse refuses a wrong format and marks a newer version read-only, serialize round-trips,
   and tokens/theme-technician.css equals compute(defaults()) within 1 unit per channel.
     node shared/vrg-ui-kit/test/tp-theme.test.js     → prints a pass count; exit 1 on any failure */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const KIT = path.join(__dirname, '..');
const sb = { window: {} };
vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(KIT, 'tokens', 'tp-theme.js'), 'utf8'), sb, { filename: 'tp-theme.js' });
const TP = sb.window.VK.tpTheme;
// double include is harmless
vm.runInContext(fs.readFileSync(path.join(KIT, 'tokens', 'tp-theme.js'), 'utf8'), sb);

let pass = 0, fail = 0;
const failures = [];
function ok(cond, msg) { if (cond) pass++; else { fail++; if (failures.length < 40) failures.push(msg); } }
const J = (o) => JSON.parse(JSON.stringify(o));   // out of the sandbox realm

// ---------- independent colour parsing / contrast ----------
const HEX = /^#[0-9a-f]{6}$/;
const RGBA = /^rgba\((\d{1,3}), (\d{1,3}), (\d{1,3}), (0|1|0?\.\d+)\)$/;
function parse(v) {
  if (HEX.test(v)) return [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)).concat([1]);
  const m = v.match(RGBA); if (m) return [+m[1], +m[2], +m[3], +m[4]];
  return null;
}
function lum(c) { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
function cr(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
function over(a, b) { return [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat([1]); }

/* the pairs test/verify.js checks in a browser for every kit theme (spec 'x@y' = x composited over y) */
function verifyPairs() {
  const P = [];
  ['text', 'text-muted'].forEach(t => ['bg', 'surface-1', 'surface-2', 'surface-3'].forEach(s => P.push([t, s, 4.5])));
  const ST = ['accent', 'activity', 'ok', 'warn', 'crit', 'info', 'idea'];
  ST.forEach(t => ['bg', 'surface-1', 'surface-2'].forEach(s => P.push([t, s, 4.5])));
  ST.forEach(t => P.push(['text-on-solid', t, 4.5]));
  P.push(['text-on-accent', 'accent', 4.5], ['text-on-accent', 'accent-hover', 4.5]);
  ['bg', 'surface-1', 'surface-2', 'surface-3'].forEach(s => { P.push(['border-control', s, 3]); P.push(['focus', s, 3]); });
  for (let i = 1; i <= 8; i++) { P.push(['layer-' + i, 'bg', 3]); P.push(['layer-' + i, 'surface-1', 3]); }
  P.push(['heat-4', 'heat-0', 3], ['term-text', 'term-bg', 4.5]);
  ['term-ok', 'term-warn', 'term-crit', 'term-info', 'term-muted'].forEach(t => P.push([t, 'term-bg', 4.5]));
  P.push(['text', 'select-bg@surface-1', 4.5], ['accent', 'accent-soft@surface-1', 4.5], ['text', 'overlay@bg', 4.5]);
  return P;
}
const VP = verifyPairs();
function resolve(vars, spec) {
  const [tok, under] = spec.split('@');
  let c = parse(vars['--vk-' + tok]); if (!c) return null;
  if (c[3] < 1) c = over(c, under ? resolve(vars, under) : parse(vars['--vk-bg']));
  return c;
}

function checkTheme(theme, label) {
  const r = J(TP.compute(theme));
  const v = r.vars;
  TP.ROLES.solid.forEach(k => ok(HEX.test(v[k] || ''), label + ': ' + k + ' = ' + v[k] + ' is not #rrggbb'));
  TP.ROLES.alpha.forEach(k => { const m = (v[k] || '').match(RGBA); ok(!!m && [1, 2, 3].every(i => +m[i] <= 255) && +m[4] >= 0 && +m[4] <= 1, label + ': ' + k + ' = ' + v[k] + ' is not a valid rgba()'); });
  TP.ROLES.effect.forEach(k => ok(typeof v[k] === 'string' && v[k].length > 0, label + ': ' + k + ' missing'));
  ok(r.contrast.length > 50, label + ': only ' + r.contrast.length + ' guarded pairs');
  r.contrast.forEach(c => ok(c.ratio >= c.min, label + ': ' + c.pair + ' = ' + c.ratio.toFixed(2) + ' < ' + c.min));
  VP.forEach(([fg, bg, min]) => {
    const b = resolve(v, bg), f = resolve(v, fg.includes('@') ? fg : fg + '@' + bg);
    ok(!!b && !!f && cr(f, b) >= min, label + ': verify pair --vk-' + fg + ' on --vk-' + bg + ' = ' + (b && f ? cr(f, b).toFixed(2) : 'unresolved') + ' < ' + min);
  });
  // the guards the brief names, re-measured from the output
  const g = (k) => parse(v['--vk-' + k]);
  ['bg', 'bg-sunken', 'surface-1', 'surface-2', 'surface-3'].forEach(s => {
    ok(cr(g('text'), g(s)) >= 7, label + ': text on ' + s + ' < 7');
    ok(cr(g('text-muted'), g(s)) >= 4.5, label + ': muted on ' + s + ' < 4.5');
    ok(cr(g('border-control'), g(s)) >= 3, label + ': control border on ' + s + ' < 3');
  });
  ok(r.mode === (theme.theme === 'light' ? 'light' : 'dark'), label + ': mode ' + r.mode);
  return r;
}

// ---------- 1. presets × modes ----------
TP.PRESET_ORDER.forEach(id => ['dark', 'light'].forEach(mode => {
  const t = TP.withPreset(TP.defaults(), id); t.theme = mode;
  const r = checkTheme(t, 'preset ' + id + '/' + mode);
  if (id === 'voros') ok(r.warnings.some(w => w.code === 'hue-near' && w.status === 'crit'), 'voros/' + mode + ': no hue-near warning for crit');
  if (id === 'szurke') ok(r.warnings.length === 0, 'szurke/' + mode + ': unexpected warnings');
}));
ok(Object.keys(TP.PRESETS).join() === 'szurke,kek,borostyan,voros,zold,melyviz', 'preset ids');

// ---------- 2. slider grid ----------
let grid = 0;
const S = [0, 50, 100], L = [0, 25, 50, 75, 100], I = [0, 100, 150];
['dark', 'light'].forEach(mode => {
  for (let h = 0; h <= 360; h += 15) S.forEach(s => L.forEach(l => I.forEach(intensity => {
    const t = TP.defaults(); t.theme = mode; t.intensity = intensity; t.preset = 'sajat';
    t.base = { h, s, l }; t.secondary = { h: (h + 165) % 360, s: 100 - s, l: 100 - l };
    checkTheme(t, 'grid ' + mode + ' h' + h + ' s' + s + ' l' + l + ' i' + intensity); grid++;
  })));
});

// ---------- 3. hue proximity: one step more chroma + a warning ----------
{
  const t = TP.defaults(); t.base = { h: 30, s: 60, l: 70 }; t.preset = 'sajat';
  const r = J(TP.compute(t)); ok(r.warnings.some(w => w.role === 'base' && w.status === 'crit'), 'red base: no crit warning');
  const far = TP.defaults(); far.base = { h: 210, s: 60, l: 70 };
  ok(!J(TP.compute(far)).warnings.some(w => w.status === 'crit'), 'blue base: spurious crit warning');
  const grey = TP.defaults(); grey.base = { h: 27, s: 0, l: 70 };
  ok(J(TP.compute(grey)).warnings.length === 0, 'grey base at crit hue: greyscale should not warn');
}

// ---------- 4. normalize ----------
{
  const n = J(TP.normalize({ base: { h: 999, s: -5, l: 'x' }, secondary: { h: -1, s: 500, l: 101 }, intensity: 900, line: { opacity: 1 }, glow: 99,
    motion: 'wild', density: 'huge', theme: 'neon', preset: 'nope', custom: 'no', extra: { keep: 1 }, format: 'other', version: 9 }));
  ok(n.base.h === 360 && n.base.s === 0 && n.base.l === 92, 'normalize base clamp ' + JSON.stringify(n.base));
  ok(n.secondary.h === 0 && n.secondary.s === 100 && n.secondary.l === 100, 'normalize secondary clamp ' + JSON.stringify(n.secondary));
  ok(n.intensity === 150 && n.line.opacity === 6 && n.glow === 8, 'normalize general clamp');
  ok(n.motion === 'full' && n.density === 'compact' && n.theme === 'dark' && n.preset === 'szurke', 'normalize enums');
  ok(Array.isArray(n.custom) && n.custom.length === 0, 'normalize custom');
  ok(n.extra && n.extra.keep === 1, 'normalize keeps unknown fields');
  ok(n.format === 'vrg-tp-theme' && n.version === 1, 'normalize stamps format/version');
  const d = J(TP.defaults());
  ok(d.preset === 'szurke' && d.base.h === 0 && d.base.s === 0 && d.base.l === 92 && d.secondary.l === 70 && d.intensity === 100, 'defaults = szurke');
  ok(d.theme === 'dark' && d.line.opacity === 24 && d.glow === 3 && d.motion === 'full' && d.density === 'compact', 'defaults: dark, line 24, glow 3, full, compact');
  const e = J(TP.normalize({}));
  ok(JSON.stringify(e) === JSON.stringify(d), 'normalize({}) = defaults()');
  const nested = J(TP.normalize({ base: { h: 10, s: 10, l: 10, note: 'x' } }));
  ok(nested.base.note === 'x', 'normalize keeps unknown nested fields');
}

// ---------- 5. parse / serialize ----------
{
  const good = TP.serialize(TP.defaults());
  ok(good.indexOf('{\n  "format": "vrg-tp-theme",\n  "version": 1') === 0, 'serialize opens with format + version');
  const p = J(TP.parse(good)); ok(p.ok && !p.readOnly && p.theme.preset === 'szurke', 'parse round-trip');
  const wrong = J(TP.parse('{"format":"vrg-theme","version":1}')); ok(!wrong.ok && !wrong.readOnly, 'parse refuses a wrong format');
  const none = J(TP.parse('{"version":1}')); ok(!none.ok, 'parse refuses a missing format');
  const newer = J(TP.parse('{"format":"vrg-tp-theme","version":2,"base":{"h":5}}'));
  ok(!newer.ok && newer.readOnly === true && newer.version === 2 && !newer.theme, 'parse marks a newer version read-only, no half-read theme');
  ok(!J(TP.parse('not json')).ok, 'parse refuses non-JSON');
  ok(!J(TP.parse('{"format":"vrg-tp-theme","version":0}')).ok, 'parse refuses version 0');
  ok(!J(TP.parse('[1,2]')).ok, 'parse refuses an array');
  const kept = J(TP.parse('{"format":"vrg-tp-theme","version":1,"future":{"a":1},"intensity":400}'));
  ok(kept.ok && kept.theme.future.a === 1 && kept.theme.intensity === 150, 'parse keeps unknown fields and clamps');
  const brief = { format: 'vrg-tp-theme', version: 1, preset: 'kek', name: null, theme: 'dark', base: { h: 220, s: 45, l: 85 }, secondary: { h: 40, s: 55, l: 72 },
    intensity: 100, line: { opacity: 24 }, glow: 3, motion: 'full', density: 'compact', custom: [] };
  ok(JSON.stringify(J(TP.parse(JSON.stringify(brief)).theme)) === JSON.stringify(brief), 'the UI-BRIEF §3.5 example reads back unchanged');
}

// ---------- 6. static theme-technician.css = compute(defaults()) ----------
{
  const css = fs.readFileSync(path.join(KIT, 'tokens', 'theme-technician.css'), 'utf8');
  const read = (src) => { const o = {}; src.replace(/(--vk-[\w-]+)\s*:\s*([^;]+);/g, (m, k, v) => { o[k] = v.trim(); return m; }); return o; };
  const rules = []; css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]+)\{([^}]*)\}/g, (m, sel, body) => { rules.push({ sel: sel.trim(), body }); return m; });
  const darkR = rules.find(r => r.sel.indexOf('[data-vk-theme="technician"]') >= 0 && r.sel.indexOf('data-tp-mode') < 0);
  const lightR = rules.find(r => r.sel.indexOf('[data-vk-theme="technician"][data-tp-mode="light"]') >= 0);
  ok(!!darkR && !!lightR, 'theme-technician.css has a dark and a light rule');
  const dark = read(darkR ? darkR.body : ''), light = read(lightR ? lightR.body : '');
  [['dark', dark], ['light', light]].forEach(([mode, have]) => {
    const t = TP.defaults(); t.theme = mode; const want = J(TP.compute(t)).vars;
    TP.ROLES.solid.concat(TP.ROLES.alpha).forEach(k => {
      const a = parse(have[k] || ''), b = parse(want[k]);
      ok(!!a && !!b && [0, 1, 2].every(i => Math.abs(a[i] - b[i]) <= 1) && Math.abs(a[3] - b[3]) < 0.002,
        'theme-technician.css [' + mode + '] ' + k + ' = ' + have[k] + ', compute gives ' + want[k]);
    });
  });
  // every role the other themes define is in the technician theme too
  const roles = (f) => Object.keys(read(fs.readFileSync(path.join(KIT, 'tokens', f), 'utf8')));
  const tech = new Set(Object.keys(dark));
  roles('theme-dark.css').concat(roles('theme-grafit.css').filter(k => !/^--vk-(font|tracking|frame|dot-pitch|dot-r|radius|blur)/.test(k)))
    .forEach(k => ok(tech.has(k), 'theme-technician.css lacks ' + k));
  const lightRoles = new Set(Object.keys(light));
  roles('theme-light.css').forEach(k => ok(lightRoles.has(k), 'theme-technician.css light block lacks ' + k));
}

// ---------- 7. apply() on a tiny fake element ----------
{
  const props = {}, attrs = {}, events = [];
  const el = { style: { setProperty: (k, v) => { props[k] = v; }, removeProperty: (k) => { delete props[k]; } },
    setAttribute: (k, v) => { attrs[k] = String(v); }, getAttribute: (k) => attrs[k], removeAttribute: (k) => { delete attrs[k]; } };
  sb.document = { dispatchEvent: (e) => events.push(e), createEvent: () => ({ initCustomEvent: function (n, b, c, d) { this.type = n; this.detail = d; } }) };
  sb.CustomEvent = function (n, o) { this.type = n; this.detail = o && o.detail; };
  const t = TP.defaults(); t.theme = 'light'; t.motion = 'reduced'; t.density = 'comfortable';
  TP.apply(t, el);
  ok(attrs['data-vk-theme'] === 'technician' && attrs['data-tp-mode'] === 'light' && attrs['data-tp-motion'] === 'reduced' && attrs['data-vk-density'] === 'comfortable', 'apply sets the attributes ' + JSON.stringify(attrs));
  ok(HEX.test(props['--vk-accent'] || '') && props['--vk-tp-glow'] === '3px', 'apply writes the vars');
  ok(events.length === 1 && events[0].type === 'vk:theme' && events[0].detail.theme === 'technician', 'apply fires vk:theme');
  TP.clear(el);
  ok(!props['--vk-accent'] && !attrs['data-vk-theme'] && !attrs['data-tp-mode'], 'clear undoes apply');
}

// ---------- 8. no storage ----------
ok(!/localStorage|sessionStorage|indexedDB/.test(fs.readFileSync(path.join(KIT, 'tokens', 'tp-theme.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')), 'tp-theme.js touches no browser storage');

failures.forEach(f => console.log('✗ ' + f));
if (fail > failures.length) console.log('… and ' + (fail - failures.length) + ' more');
console.log((fail ? '✗ ' : '✓ ') + pass + ' passed, ' + fail + ' failed (' + (TP.PRESET_ORDER.length * 2) + ' preset themes, ' + grid + ' grid themes)');
process.exit(fail ? 1 : 0);
