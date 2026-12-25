// Hex design · the mixing engine. One hex-mix record in, the full set of --hx-* values out. No dependencies.
//
//   const r = HexMix.mix({ format: 'hex-mix', version: 1, west: .25, hex: .4, tech: .2, machine: .15, detail: .5, motion: .5 });
//   r.vars['--hx-live'] … r.lead, r.cast, r.layers, r.voice, r.specks, r.contrast, r.adjusted, r.problems
//   HexMix.apply(record, element?)   writes the values on <html> (or on one element) and fires 'hx:mix' on document
//   HexMix.parse(text)               reads a file strictly: { ok, record } or { ok: false, error }
//   HexMix.shift(record, 'tech', .5) moves one weight; the others keep their proportions
//   HexMix.shift(record, 'detail', .8) moves one scale; nothing else changes
//   HexMix.take(record, 'icons', 'machine')   one part from one core, whatever the weights say; null gives it back to the mix
//
// The record, version 1: four weights beside format and version. Version 2 adds chosen parts and room for more cores:
//   { format: 'hex-mix', version: 2, weights: { west: .25, hex: .4, tech: .2, machine: .15 }, detail: .5, motion: .5, parts: { icons: 'machine' } }
// Both are read. What comes out is version 1 whenever that says it all.
//
// Two scales stand beside the weights and are not part of their sum: detail (how much text, outline and ornament is shown) and
// motion (how much moves). Each goes from 0 to 1; .5 is the look as the cores define it. Both may be missing in a record, which
// then gets the start value (cores/cores.json, the only place that says it). The two scales and their steps are HexSuit's.
//
// mix() never throws: a record it cannot use gives the default mix and says why in `problems`.
// The engine knows no core by name; everything about one is in cores/<id>/ (bundled in cores.js by tools/build.js).
// The rules (docs/hex/DESIGN.md §4): numbers and colours average; fonts are voted by weight; a part that cannot be averaged is
// cast to one core; details are layered above a threshold; a contrast guard moves lightness only. The colour maths and the
// guard are adapted from the VRG UI Kit's tokens/tp-theme.js (branch claude/themes-machine-mesa). Output is plain hex / rgba().
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./cores.js') : root.HexCores);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HexMix = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function build(bundle) {
  'use strict';
  const { ORDER, CORES } = bundle;
  const FORMAT = 'hex-mix', VERSION = 2, V1 = ['west', 'hex', 'tech', 'machine'];       // the four that version 1 of the record can name
  const TIE = [...ORDER].sort((a, b) => CORES[a].rank - CORES[b].rank);    // equal votes: the first of these wins
  const START = bundle.SCALES, SCALES = Object.keys(START), MID = .5;
  const LAYER_ON = .15, LAYER_FULL = .5;              // a core's own details appear at 15 % and are complete at 50 %

  // What can be taken from one core. 'blend' averages, 'cast' goes to one core, 'both' has values of either kind.
  const PARTS = { color: 'blend', type: 'blend', shape: 'blend', space: 'blend', motion: 'both', ground: 'cast', icons: 'cast', button: 'cast', field: 'cast',
    list: 'cast', tabs: 'cast', panel: 'cast', dialog: 'cast', status: 'cast', empty: 'cast', data: 'cast' };
  const PART_NAMES = Object.keys(PARTS);
  // Where each thing appears on its scale. A core says it for its own details (from, in core.js); here is what they share. What needs
  // the person (a question, an error, a field's label, a state, what is selected) is on neither scale.
  const DETAIL = { more: .2, ground: .3, reason: .3, stamp: .3, extra: .7, reasonAll: .75, ticks: .8, stampAll: .9 };
  ORDER.forEach(a => Object.entries(CORES[a].details).forEach(([k, one]) => { if (one.from) DETAIL[k] = one.from; }));
  const MOTION = { change: .1, work: .2, settle: .3, pulse: .4, workSpecks: .5, lockSpecks: .6, sweep: .65, burst: .7, swarm: .8, pointer: .9 };
  const MOVES = { enter: 'change', moving: 'work', 'lock-in': 'settle', pulse: 'pulse', sweep: 'sweep' };    // a core's movement → its step

  // ---------------------------------------------------------------- the record
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const isWeight = v => typeof v === 'number' && Number.isFinite(v);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // Four decimals that add up to exactly 1: the rounding error goes to the heaviest core.
  function scaled(w) {
    const sum = ORDER.reduce((n, a) => n + w[a], 0), t = {};
    ORDER.forEach(a => { t[a] = Math.round(w[a] / sum * 1e4); });
    const top = ORDER.reduce((a, b) => (t[b] > t[a] ? b : a));
    t[top] += 1e4 - ORDER.reduce((n, a) => n + t[a], 0);
    ORDER.forEach(a => { t[a] /= 1e4; });
    return t;
  }
  const scalesOf = s => Object.fromEntries(SCALES.map(k => [k, isWeight(s && s[k]) ? Math.round(Math.max(0, Math.min(1, s[k])) * 1e4) / 1e4 : START[k]]));
  function record(w, parts, scales) {
    const t = scaled(w), chosen = {}, s = scalesOf(scales);
    PART_NAMES.forEach(p => { if (parts && has(parts, p)) chosen[p] = parts[p]; });
    if (!Object.keys(chosen).length && V1.every(a => has(t, a)) && ORDER.every(a => V1.includes(a) || !t[a])) {
      const r = { format: FORMAT, version: 1 };
      V1.forEach(a => { r[a] = t[a]; });
      return { ...r, ...s };
    }
    return { format: FORMAT, version: 2, weights: t, ...s, parts: chosen };
  }
  const DEFAULT = Object.freeze(record({ ...Object.fromEntries(ORDER.map(a => [a, 0])), ...bundle.START }));

  // Lenient: whatever comes in, a valid record comes out, with the reasons for every repair.
  function normalize(input) {
    const problems = [], out = (w, parts, s) => ({ record: record(w, parts, s), weights: scaled(w), parts: parts || {}, scales: scalesOf(s), problems });
    const fallback = why => { problems.push(why + ': default mix used'); return out({ ...Object.fromEntries(ORDER.map(a => [a, 0])), ...bundle.START }); };
    if (!isObj(input)) return fallback('not a hex-mix record');
    if (input.format !== FORMAT) return fallback('unknown format ' + JSON.stringify(input.format));
    if (input.version !== 1 && input.version !== 2) return fallback('unknown version ' + JSON.stringify(input.version));
    const two = input.version === 2, from = two ? input.weights : input, w = {}, parts = {}, scales = {};
    if (!isObj(from)) return fallback('no weights');
    for (const a of ORDER) {
      const v = has(from, a) ? from[a] : undefined;
      if (v === undefined && (two || !V1.includes(a))) w[a] = 0;           // version 2 need not name a core it does not use
      else if (!isWeight(v)) { problems.push(a + ' is not a number, taken as 0'); w[a] = 0; }
      else if (v < 0 || v > 1) { problems.push(a + ' is outside 0 to 1, clamped'); w[a] = Math.max(0, Math.min(1, v)); }
      else w[a] = v;
    }
    for (const k of SCALES) {
      const v = has(input, k) ? input[k] : undefined;
      if (v === undefined) continue;
      if (!isWeight(v)) { problems.push(k + ' is not a number, taken as ' + START[k]); continue; }
      if (v < 0 || v > 1) problems.push(k + ' is outside 0 to 1, clamped');
      scales[k] = v;
    }
    if (two) {
      Object.keys(from).filter(a => !ORDER.includes(a)).forEach(a => problems.push('no core named ' + JSON.stringify(a) + ', left out'));
      if (input.parts !== undefined && !isObj(input.parts)) problems.push('parts is not a list of parts, left out');
      else Object.entries(input.parts || {}).forEach(([p, a]) => {
        if (!has(PARTS, p)) problems.push('no part named ' + JSON.stringify(p) + ', left out');
        else if (!ORDER.includes(a)) problems.push(`${p}: no core named ${JSON.stringify(a)}, left to the mix`);
        else parts[p] = a;
      });
    }
    const sum = ORDER.reduce((n, a) => n + w[a], 0);
    if (sum < 1e-3) return fallback('no weight at all');
    if (Math.abs(sum - 1) > 1e-3) problems.push('weights add up to ' + +sum.toFixed(4) + ', scaled to 1');
    return out(w, parts, scales);
  }
  // Strict: for files. An unknown format or a newer version is refused, never half read.
  function parse(text) {
    let j = text;
    if (typeof text === 'string') { try { j = JSON.parse(text); } catch (e) { return { ok: false, error: 'not JSON: ' + e.message }; } }
    const n = normalize(j);
    return n.problems.length ? { ok: false, error: n.problems.join('; ') } : { ok: true, record: n.record };
  }
  const serialize = r => JSON.stringify(normalize(r).record, null, 2) + '\n';
  function shift(input, core, value) {
    const { record: r, weights, parts, scales } = normalize(input);
    if (SCALES.includes(core) && isWeight(value)) return record(weights, parts, { ...scales, [core]: value });
    if (!ORDER.includes(core) || !isWeight(value)) return r;
    const v = Math.max(0, Math.min(1, value)), rest = 1 - weights[core], w = {};
    ORDER.forEach(a => { w[a] = a === core ? v : rest > 1e-6 ? weights[a] / rest * (1 - v) : (1 - v) / (ORDER.length - 1); });
    return record(w, parts, scales);
  }
  function take(input, part, core) {
    const { record: r, weights, parts, scales } = normalize(input);
    if (!has(PARTS, part) || !(core === null || ORDER.includes(core))) return r;
    const next = { ...parts };
    if (core === null) delete next[part]; else next[part] = core;
    return record(weights, next, scales);
  }

  // ---------------------------------------------------------------- colour: sRGB ⇄ OKLCH, WCAG contrast
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const toLin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const fromLin = x => (x <= .0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - .055);
  const rgbOf = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const hexOf = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const rgba = (h, a) => `rgba(${rgbOf(h).join(', ')}, ${+a.toFixed(3)})`;
  const over = (h, a, bg) => { const A = rgbOf(h), B = rgbOf(bg); return hexOf(A.map((v, i) => v * a + B[i] * (1 - a))); };
  function oklch(h) {
    const [r, g, b] = rgbOf(h).map(toLin);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b),
      s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s,
      B = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return { L, C: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
  }
  function linOf(L, C, h) {
    const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
      -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  }
  // hex of an OKLCH colour; too much chroma for sRGB is reduced, lightness and hue stay
  function hexLch(L, C, h) {
    L = clamp(L, 0, 1);
    const fits = c => linOf(L, c, h).every(v => v >= -1e-4 && v <= 1.0001);
    if (!fits(C)) { let lo = 0, hi = C; for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; } C = lo; }
    return hexOf(linOf(L, C, h).map(v => fromLin(clamp(v, 0, 1)) * 255));
  }
  const lum = h => { const [r, g, b] = rgbOf(h).map(toLin); return .2126 * r + .7152 * g + .0722 * b; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const hueGap = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);

  // The average of the cores' colours. Lightness and chroma are plain weighted means. Hue is a vote: weight squared, and
  // greys do not vote, so the leading colour keeps its name and a minor core only warms or cools it.
  function mixColor(w, get) {
    let L = 0, C = 0, x = 0, y = 0;
    for (const a of ORDER) {
      if (!w[a]) continue;
      const c = oklch(get(a)), v = w[a] * w[a] * clamp(c.C / .06, 0, 1) ** 2;
      L += w[a] * c.L; C += w[a] * c.C;
      x += v * Math.cos(c.h * Math.PI / 180); y += v * Math.sin(c.h * Math.PI / 180);
    }
    return { L, C, h: (Math.atan2(y, x) * 180 / Math.PI + 360) % 360 };
  }
  // Contrast guard: only lightness moves (up, the ground is dark) until c reaches min on every ground. A ground may be a
  // function of the candidate, for text on its own soft tint.
  function guard(c, grounds, min) {
    const at = L => hexLch(L, c.C, c.h);
    const ok = L => { const h = at(L); return grounds.every(g => ratio(h, typeof g === 'function' ? g(h) : g) >= min); };
    if (ok(c.L)) return { hex: at(c.L), moved: false };
    let lo = c.L, hi = 1;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
    return { hex: at(hi), moved: true };
  }

  // ---------------------------------------------------------------- the mix
  const px = n => +n.toFixed(2) + 'px';
  const val = (a, group, key) => CORES[a][group][key].v;
  const layerOf = w => (w < LAYER_ON - 1e-9 ? 0 : +(.4 + .6 * clamp((w - LAYER_ON) / (LAYER_FULL - LAYER_ON), 0, 1)).toFixed(3));
  const heaviest = w => TIE.reduce((a, b) => (w[b] > w[a] + 1e-9 ? b : a));
  // the value with the most weight behind it; cores that agree add up
  function vote(w, get) {
    const sums = new Map();
    TIE.forEach(a => { if (w[a]) sums.set(get(a), (sums.get(get(a)) || 0) + w[a]); });
    let best = null, top = -1;
    sums.forEach((n, v) => { if (n > top + 1e-9) { best = v; top = n; } });
    return best;
  }
  // Who gives a part that cannot be averaged: the most weight, and a core's weight counts more for what it is best at (claims).
  // Below the threshold a core is not asked, so a claim never lifts a core the person has nearly turned off.
  function castOf(part, w) {
    const score = a => (w[a] < LAYER_ON - 1e-9 ? 0 : w[a] * (CORES[a].claims[part] || 1));
    const best = TIE.reduce((a, b) => (score(b) > score(a) + 1e-9 ? b : a));
    return score(best) ? best : heaviest(w);
  }
  const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`).replace(/'/g, '%27')}")`;

  const only = Object.fromEntries(ORDER.map(a => [a, Object.fromEntries(ORDER.map(b => [b, b === a ? 1 : 0]))]));
  function mix(input) {
    const { record: rec, weights: w, parts, scales, problems } = normalize(input);
    // a chosen part is computed as if its core stood alone; every other part follows the weights
    const of = part => (has(parts, part) ? only[parts[part]] : w);
    const lead = heaviest(w), cast = {}, layers = {};
    PART_NAMES.forEach(p => { cast[p] = PARTS[p] === 'blend' ? heaviest(of(p)) : has(parts, p) ? parts[p] : castOf(p, w); });
    ORDER.forEach(a => { layers[a] = layerOf(w[a]); });
    const strength = (a, part) => layerOf(of(part)[a]);
    // --- the two scales. Ornament of the cores that are present grows to full strength above the middle of detail.
    const D = scales.detail, A = scales.motion, rich = at => D >= at - 1e-9, moves = k => A >= MOTION[k] - 1e-9;
    const up = clamp((D - MID) / (1 - MID), 0, 1), down = clamp(D / MID, 0, 1);
    const orn = (k, from) => (!from ? k : k && rich(from) ? +(k + (1 - k) * up).toFixed(3) : 0);     // without a step it is no ornament and stays
    const air = 1 + .3 * (MID - D);                                         // less on the page, more room round it
    const num = (part, k) => ORDER.reduce((n, a) => n + of(part)[a] * val(a, 'num', k), 0);
    const dur = moves('change') ? num('motion', 'dur') * (A < MID ? MID + A : 1 + (A - MID) * .5) : 0;
    const wc = of('color');
    const raw = k => mixColor(wc, a => val(a, 'color', k));
    const plain = k => { const c = raw(k); return hexLch(c.L, c.C, c.h); };
    const contrast = [], adjusted = [];

    // --- grounds and lines
    const G = {}; ['bg', 'sunk', 'panel', 'raised', 'hair', 'line', 'frame', 'button', 'buttonLine', 'sheen'].forEach(k => { G[k] = plain(k); });
    const GROUNDS = { bg: G.bg, sunk: G.sunk, panel: G.panel, raised: G.raised, button: G.button };

    // --- text and signals, each guarded on every ground it may stand on
    const T = {};
    function text(key, c, min, extra) {
      const grounds = { ...GROUNDS, ...extra }, g = guard(c, Object.values(grounds), min);
      T[key] = g.hex;
      if (g.moved) adjusted.push(key);
      Object.entries(grounds).forEach(([n, b]) => contrast.push({ pair: key + ' / ' + n, ratio: ratio(g.hex, typeof b === 'function' ? b(g.hex) : b), min }));
    }
    const PRESS = .1, SOFT = .15, SELECT = .14;
    const soft = { 'own tint on panel': h => over(h, SOFT, G.panel), 'own tint on raised': h => over(h, SOFT, G.raised) };
    // Live must not turn into "pass": where the mixed hue nears the green of pass, it loses colour and reads as white light.
    const live = raw('live'), pass = raw('pass'), k = clamp((hueGap(live.h, pass.h) - 18) / 34, 0, 1);
    live.C *= .15 + .85 * k * k * (3 - 2 * k);
    text('live', live, 4.5, soft);
    ['run', 'ask', 'stop'].forEach(r => text(r, raw(r), 4.5, soft));
    text('pass', pass, 4.5, soft);
    const inkRaw = raw('ink'), inkHex = hexLch(inkRaw.L, inkRaw.C, inkRaw.h);
    const pressed = { 'pressed raised': over(inkHex, PRESS, G.raised), 'selected raised': over(T.live, SELECT, G.raised) };
    text('ink', inkRaw, 7, pressed);
    text('dim', raw('dim'), 4.5, pressed);
    text('faint', raw('faint'), 4.5, {});
    text('edge', raw('edge'), 3, {});
    // Outlines follow detail: towards the panel below the middle, towards the control edge above it. Control edges never move, and
    // button lines and dividers keep a floor, so what can be used can still be seen.
    const outline = (k, floor, reach) => (D === MID ? G[k] : D < MID ? over(G[k], floor + (1 - floor) * down, G.panel) : over(T.edge, reach * up, G[k]));
    const L = { hair: outline('hair', .4, .35), line: outline('line', .4, .5), frame: outline('frame', .2, .7), buttonLine: outline('buttonLine', .6, .6) };
    // text on a filled signal: the axes' own near-black, checked on all five
    const onLive = plain('onLive');
    ['live', 'run', 'ask', 'stop', 'pass'].forEach(r => contrast.push({ pair: 'on-live / ' + r, ratio: ratio(onLive, T[r]), min: 4.5 }));

    // --- type: the family is voted; size and weight average only over the cores that voted for it (a size belongs to its face)
    const wt = of('type'), face = {};
    ['label', 'text', 'data'].forEach(f => { face[f] = vote(wt, a => val(a, 'type', f)); });
    const ofFace = (f, k) => {
      const voters = ORDER.filter(a => wt[a] && val(a, 'type', f) === face[f]), sum = voters.reduce((n, a) => n + wt[a], 0);
      return voters.reduce((n, a) => n + wt[a] * val(a, 'type', k), 0) / sum;
    };
    const size = (f, k) => px(Math.round(ofFace(f, k) * 2) / 2), weight = (f, k) => String(Math.round(ofFace(f, k) / 100) * 100);

    // --- shape: a cut is a detail, not a number to average: a third of a chamfer only looks like a rounded corner. So cuts
    // grow with the strength of the core's layer, and the largest wins. Among the cores that cut at all, a corner shrinks by the
    // share of those that leave it whole, so a two-corner core opens two corners of a four-corner one.
    const cutters = ORDER.filter(a => of('shape')[a] && (val(a, 'num', 'cutAx') || val(a, 'num', 'cutBx')));
    const cutOf = k => {
      const all = cutters.reduce((n, a) => n + of('shape')[a], 0), with_ = cutters.filter(a => val(a, 'num', k)).reduce((n, a) => n + of('shape')[a], 0);
      return all ? +(Math.max(...cutters.map(a => strength(a, 'shape') * val(a, 'num', k))) * with_ / all).toFixed(1) : 0;
    };
    const ax = cutOf('cutAx'), ay = cutOf('cutAy'), bx = cutOf('cutBx'), by = cutOf('cutBy'), cutAny = !!(ax || bx);
    const clip = `polygon(${px(ax)} 0, calc(100% - ${px(bx)}) 0, 100% ${px(by)}, 100% calc(100% - ${px(ay)}), calc(100% - ${px(ax)}) 100%, ${px(bx)} 100%, 0 calc(100% - ${px(by)}), 0 ${px(ay)})`;
    const buttonCut = Math.max(...ORDER.map(a => strength(a, 'shape') * val(a, 'num', 'buttonCut'))), radius = px(cutAny ? 0 : num('shape', 'radius'));

    // --- how "on" looks: as the core that gives the buttons does it, filled or a tint
    const fill = val(cast.button, 'form', 'on') === 'fill', tint = num('color', 'onTint'), glow = num('color', 'glow');
    const onLine = ORDER.reduce((n, a) => n + wc[a] * CORES[a].form.onLine, 0);

    const vars = {
      // base roles (the seam with the shell; never renamed)
      '--hx-bg': G.bg, '--hx-panel': G.panel, '--hx-line': L.line, '--hx-ink': T.ink, '--hx-dim': T.dim,
      '--hx-live': T.live, '--hx-ask': T.ask, '--hx-stop': T.stop, '--hx-pass': T.pass,
      '--hx-font-label': face.label, '--hx-font-data': face.data, '--hx-chamfer': px(ax),
      // more grounds, lines and text
      '--hx-sunk': G.sunk, '--hx-raised': G.raised, '--hx-hair': L.hair, '--hx-frame': L.frame, '--hx-edge': T.edge,
      '--hx-button': G.button, '--hx-button-line': L.buttonLine, '--hx-faint': T.faint, '--hx-run': T.run, '--hx-on-live': onLive,
      '--hx-hover': rgba(T.ink, .06), '--hx-press': rgba(T.ink, PRESS), '--hx-select': rgba(T.live, SELECT), '--hx-scrim': rgba(G.bg, .72),
      '--hx-live-soft': rgba(T.live, SOFT), '--hx-run-soft': rgba(T.run, SOFT), '--hx-ask-soft': rgba(T.ask, SOFT),
      '--hx-stop-soft': rgba(T.stop, SOFT), '--hx-pass-soft': rgba(T.pass, SOFT),
      '--hx-on-fill': fill ? T.live : rgba(T.live, tint), '--hx-on-ink': fill ? onLive : T.live,
      '--hx-on-line': fill ? T.live : hexOf(rgbOf(L.buttonLine).map((v, i) => v + (rgbOf(T.live)[i] - v) * onLine)),
      // type
      '--hx-font-text': face.text,
      '--hx-label-size': size('label', 'labelSize'), '--hx-label-weight': weight('label', 'labelWeight'), '--hx-label-track': +num('type', 'trackLabel').toFixed(3) + 'em',
      '--hx-head-size': size('label', 'headSize'), '--hx-head-weight': weight('label', 'headWeight'),
      '--hx-title-size': size('label', 'titleSize'), '--hx-title-weight': weight('label', 'titleWeight'), '--hx-title-track': +num('type', 'trackTitle').toFixed(3) + 'em',
      '--hx-text-size': size('text', 'textSize'), '--hx-data-size': size('data', 'dataSize'), '--hx-leading': String(+num('type', 'leading').toFixed(3)),
      // shape: the cut corners as a border-radius (with corner-shape), and as a ready polygon
      '--hx-radius': radius, '--hx-clip': clip, '--hx-button-cut': String(+buttonCut.toFixed(3)),
      '--hx-corners': cutAny ? `${px(ax)} ${px(bx)} ${px(ax)} ${px(bx)} / ${px(ay)} ${px(by)} ${px(ay)} ${px(by)}` : radius, '--hx-corner': cutAny ? 'bevel' : 'round',
      '--hx-focus-w': px(Math.round(num('shape', 'focus') * 2) / 2), '--hx-glow': glow < .5 ? 'none' : `0 0 ${px(glow)} ${rgba(T.live, .4)}`,
      // space
      '--hx-gap': px(Math.round(num('space', 'gap') * air)), '--hx-pad': px(Math.round(num('space', 'pad') * air)),
      '--hx-control': px(Math.round(num('space', 'control') / 2) * 2), '--hx-row': px(Math.round(num('space', 'row') / 2) * 2),
      // motion
      '--hx-dur': Math.round(dur) + 'ms', '--hx-ease': `cubic-bezier(${[0, 1, 2, 3].map(i => +num('motion', 'ease' + i).toFixed(3)).join(', ')})`, '--hx-flow': +num('motion', 'flow').toFixed(2) + 's', '--hx-glint': rgba(T.live, .07),
      // detail: the panel's outline, the ruling of its head, second and third level text
      '--hx-outline': px(D <= .6 ? 1 : D < .85 ? 1.5 : 2), '--hx-ticks': rich(DETAIL.ticks) ? T.edge : 'transparent',
      '--hx-more': rich(DETAIL.more) ? 'block' : 'none', '--hx-extra': rich(DETAIL.extra) ? 'inline' : 'none',
    };
    // --- details: each belongs to one core and shows as strongly as that core weighs and detail allows
    for (const a of ORDER) for (const [name, one] of Object.entries(CORES[a].details)) {
      const k = orn(strength(a, one.part), one.from);
      vars['--hx-' + name] = k ? one.on({ k, G, T, rgba, leads: heaviest(of(one.part)) === a, cut: cutAny }) : one.off;
    }
    vars['--hx-bracket-off'] = cutAny ? '-5px' : '-1px';                   // marks round a cut box stand a little further out
    // --- the ground: one pattern at a time
    const under = orn(layerOf(of('ground')[cast.ground]), DETAIL.ground);
    [vars['--hx-ground'], vars['--hx-ground-size']] = under ? CORES[cast.ground].ground({ k: under, G, T, rgba, svg }) : ['none', 'auto'];
    // --- what the components look like, and the drawings
    for (const part of PART_NAMES) for (const [k, v] of Object.entries(CORES[cast[part]].dress[part] || {})) vars['--hx-' + k] = v;
    for (const [k, step] of Object.entries(MOVES)) if (!moves(step)) vars['--hx-' + k] = 'none';
    for (const [k, v] of Object.entries(CORES[cast.icons].icons)) vars['--hx-icon-' + k] = v;
    for (const [k, v] of Object.entries(CORES[cast.status].marks)) if (k !== 'point') vars['--hx-mark-' + k] = v;
    vars['--hx-point'] = CORES[cast.data].marks.point;
    vars['--hx-empty'] = CORES[cast.empty].empty.empty;

    const words = CORES[cast.data].voice.words, wd = of('data');
    const brings = k => ORDER.some(a => CORES[a].voice[k] && layerOf(wd[a]));
    const voice = { words: Math.max(1, Math.round((has(parts, 'data') ? words : ORDER.reduce((n, a) => n + w[a] * CORES[a].voice.words, 0)) * (1 + .8 * (D - MID)))),
      reason: rich(DETAIL.reasonAll) || (brings('reason') && rich(DETAIL.reason)), stamp: rich(DETAIL.stampAll) || (brings('stamp') && rich(DETAIL.stamp)) };
    voice.reasonAsk = voice.reason || brings('reason');                    // what asks for something keeps its reason however low detail is
    vars['--hx-reason'] = voice.reason ? 'inline' : 'none'; vars['--hx-stamp'] = voice.stamp ? 'inline' : 'none';
    // --- what the particles need (hex-specks.js). Each core flies its own share, by weight and in its own way.
    const n = (k, lo, hi) => (moves(k) ? Math.round(lo + (hi - lo) * clamp((A - MOTION[k]) / (1 - MOTION[k]), 0, 1)) : 0), wm = of('motion');
    const specks = { work: n('workSpecks', 5, 18), lock: n('lockSpecks', 6, 26), burst: n('burst', 8, 22), swarm: n('swarm', 60, 220), pointer: moves('pointer'), pace: +(.7 + .6 * A).toFixed(3),
      cut: [ax, ay, bx, by], share: Object.fromEntries(ORDER.map(a => [a, wm[a]])), fly: Object.fromEntries(ORDER.map(a => [a, { way: CORES[a].speck.way, color: T[CORES[a].speck.color] }])),
      states: { live: T.live, run: T.run, ask: T.ask, stop: T.stop, pass: T.pass } };
    return { record: rec, weights: w, parts, scales, vars, lead, cast, layers, voice, specks, contrast, adjusted, problems };
  }

  // One message in the mix's voice: the short fact always; then the reason and the time in front, where a core brings them.
  // A message with state 'ask' or 'stop' needs the person, so low detail does not shorten it.
  const say = (msg, voice) => [voice.stamp && msg.time, msg.what, (msg.state === 'ask' || msg.state === 'stop' ? voice.reasonAsk : voice.reason) && msg.reason].filter(Boolean).join(' · ');

  // ---------------------------------------------------------------- the page
  const worn = new WeakMap();                       // element → the result it wears
  const wornBy = el => { for (let p = el; p; p = p.parentElement) if (worn.has(p)) return worn.get(p); return null; };
  function apply(input, el) {
    el = el || document.documentElement;
    const r = mix(input);
    Object.keys(r.vars).forEach(k => el.style.setProperty(k, r.vars[k]));
    worn.set(el, r); el.style.colorScheme = 'dark';
    el.setAttribute('data-hx-lead', r.lead);
    if (el === document.documentElement && typeof CustomEvent === 'function') document.dispatchEvent(new CustomEvent('hx:mix', { detail: r }));
    return r;
  }
  const pure = a => record(only[a]);

  return { FORMAT, VERSION, DEFAULT, ORDER, CORES, PARTS, SCALES, DETAIL, MOTION, mix, apply, wornBy, parse, serialize, normalize, shift, take, pure, say, build, color: { oklch, hexLch, ratio, over, hueGap } };
});
