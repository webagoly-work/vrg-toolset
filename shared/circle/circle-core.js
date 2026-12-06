// circle-core.js — Kör (Circle to Search / Circle to Text): the rules shared by the VRG Asztal (Desktop), the Data Vault
// plugin `circle-text` (a copy, kept in step by its test) and anything else in JS. The Kotlin twin is
// Mobile/android/kit-core/src/main/kotlin/hu/vrg/mobile/core/Circle.kt; both read and write the same clip bundle
// (format "vrg-circle-clips", version 1, docs/circle/CIRCLE.md) and both are tested against fixtures/clips-v1.json.
//
//   const C = require('shared/circle/circle-core.js')   (Node)   ·   window.VrgCircle   (a page, via <script>)
//   C.selection(points, { w, h })        a finger / mouse stroke → { kind: 'lasso'|'line'|'tap', poly, rect }
//   C.pointInPolygon(x, y, poly)         C.bounds(points)   C.area(points)   C.clampRect(rect, w, h)
//   C.wordsIn(words, poly)               OCR words (bbox x0,y0,x1,y1) whose centre lies inside the circled shape, as lines
//   C.cleanText(s)                       OCR text tidied: hyphenated line ends joined, spaces collapsed, empty runs cut
//   C.kindOf(text)                       'url' | 'email' | 'phone' | 'number' | 'text'  (what the result offers to do)
//   C.searchUrl(text, engine)            a web search for the circled text; C.ENGINES, C.LENS_URL (image search)
//   C.makeClip({...}) / C.checkClip(c)   one capture        C.bundle(platform, clips, at) / C.parse(text) / C.merge(a, b)
//   C.toMarkdown(clips)                  the clips as plain Markdown, for copying out
// No DOM, no Node API: pure functions only, so node --test, the overlay page and the vault plugin load the same rules.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VrgCircle = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FORMAT = 'vrg-circle-clips';
  const VERSION = 1;
  const LIMITS = { text: 20000, clips: 2000, note: 400, id: 40, label: 120 };
  const PLATFORMS = ['desktop', 'mobile', 'vault'];
  const SOURCES = ['screen', 'photo', 'shared', 'camera', 'paste'];
  const MODES = ['text', 'search'];
  const ID_RE = /^[A-Za-z0-9_-]{4,40}$/;
  // web search only goes where the user sends it, through one of these fixed prefixes; nothing is searched on its own
  const ENGINES = {
    google: 'https://www.google.com/search?q=',
    bing: 'https://www.bing.com/search?q=',
    ddg: 'https://duckduckgo.com/?q=',
  };
  const LENS_URL = 'https://lens.google.com/';      // image search: the circled image goes to the clipboard, the user pastes it there
  const QUERY_MAX = 300;

  const plain = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const str = (v, max) => typeof v === 'string' && v.length <= max;

  // ---- geometry ----------------------------------------------------------------------------------------------
  function pts(points) {
    const out = [];
    for (const p of Array.isArray(points) ? points : []) {
      const x = Array.isArray(p) ? p[0] : p && p.x, y = Array.isArray(p) ? p[1] : p && p.y;
      if (num(x) && num(y)) out.push({ x, y });
    }
    return out;
  }
  function bounds(points) {
    const P = pts(points);
    if (!P.length) return { x: 0, y: 0, w: 0, h: 0 };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of P) { if (p.x < x0) x0 = p.x; if (p.y < y0) y0 = p.y; if (p.x > x1) x1 = p.x; if (p.y > y1) y1 = p.y; }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  // the shoelace area of the stroke taken as a closed shape
  function area(points) {
    const P = pts(points);
    let s = 0;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a.x * b.y - b.x * a.y; }
    return Math.abs(s) / 2;
  }
  function length(points) {
    const P = pts(points);
    let s = 0;
    for (let i = 1; i < P.length; i++) s += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
    return s;
  }
  function pointInPolygon(x, y, poly) {
    const P = pts(poly);
    let inside = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const a = P[i], b = P[j];
      if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }
  function clampRect(r, w, h) {
    const x = Math.max(0, Math.floor(r.x)), y = Math.max(0, Math.floor(r.y));
    const x1 = Math.min(num(w) ? w : Infinity, Math.ceil(r.x + r.w)), y1 = Math.min(num(h) ? h : Infinity, Math.ceil(r.y + r.h));
    return { x, y, w: Math.max(0, x1 - x), h: Math.max(0, y1 - y) };
  }
  const rectPoly = r => [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }];
  // thin points closer than `min` px to the last kept one: a mouse sends hundreds of nearly equal points
  function thin(points, min) {
    const P = pts(points), out = [];
    for (const p of P) { const l = out[out.length - 1]; if (!l || Math.hypot(p.x - l.x, p.y - l.y) >= min) out.push(p); }
    return out;
  }

  // What the stroke selects, the way the phone's circle-to-search reads a gesture:
  //   lasso — the stroke encloses an area (a circle, a loop, a box): the shape itself, padded a little;
  //   line  — a stroke along a line of text (an underline, a highlight, a scribble): its band, a line height tall;
  //   tap   — almost no movement: a word-sized box around the point.
  // `w`/`h` are the image size (the result is kept inside it); `pad` is the margin added around a lasso.
  function selection(points, { w, h, pad = 6, lineHeight } = {}) {
    const P = thin(points, 2);
    const b = bounds(P);
    const span = Math.max(b.w, b.h), lh = num(lineHeight) ? lineHeight : Math.max(28, Math.round((num(h) ? h : 800) * 0.035));
    if (P.length < 2 || span < 12) {
      const c = P[0] || { x: 0, y: 0 };
      const rect = clampRect({ x: c.x - 90, y: c.y - lh / 2 - 4, w: 180, h: lh + 8 }, w, h);
      return { kind: 'tap', poly: rectPoly(rect), rect };
    }
    const a = area(P), boxArea = Math.max(1, b.w * b.h);
    const gap = Math.hypot(P[0].x - P[P.length - 1].x, P[0].y - P[P.length - 1].y);
    const closedEnough = gap <= Math.max(40, 0.45 * span);
    if (b.w >= 16 && b.h >= 16 && a >= 0.18 * boxArea && closedEnough) {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      // grow the shape outwards by `pad` px from its centre so a tight circle does not cut letters in half
      const poly = P.map(p => { const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1; return { x: p.x + dx / d * pad, y: p.y + dy / d * pad }; });
      const rect = clampRect(bounds(poly), w, h);
      return { kind: 'lasso', poly, rect };
    }
    const rect = clampRect({ x: b.x - pad, y: b.y - Math.max(lh / 2, pad), w: b.w + 2 * pad, h: b.h + Math.max(lh, 2 * pad) }, w, h);
    return { kind: 'line', poly: rectPoly(rect), rect };
  }

  // ---- text --------------------------------------------------------------------------------------------------
  function cleanText(s) {
    let t = String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f​﻿]/g, '');
    t = t.replace(/(\p{Ll})[-­]\n(\p{Ll})/gu, '$1$2');           // "villany-\nszerelés" → "villanyszerelés"
    t = t.split('\n').map(l => l.replace(/[ \t ]+/g, ' ').trim()).join('\n');
    return t.replace(/\n{3,}/g, '\n\n').trim();
  }
  // OCR words → the text of those whose centre is inside `poly`, one line per OCR line (words on about the same row)
  function wordsIn(words, poly) {
    const W = [];
    for (const w of Array.isArray(words) ? words : []) {
      const b = w && (w.bbox || w);
      if (!b || !num(b.x0) || !num(b.y0) || !num(b.x1) || !num(b.y1) || typeof w.text !== 'string' || !w.text.trim()) continue;
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
      if (!poly || pointInPolygon(cx, cy, poly)) W.push({ text: w.text.trim(), cx, cy, x0: b.x0, h: b.y1 - b.y0 });
    }
    W.sort((a, b) => a.cy - b.cy || a.x0 - b.x0);
    const lines = [];
    for (const w of W) {
      const l = lines[lines.length - 1];
      if (l && Math.abs(w.cy - l.cy) <= Math.max(4, Math.min(w.h, l.h) * 0.6)) { l.words.push(w); l.cy = (l.cy + w.cy) / 2; }
      else lines.push({ cy: w.cy, h: w.h, words: [w] });
    }
    return lines.map(l => l.words.sort((a, b) => a.x0 - b.x0).map(w => w.text).join(' ')).join('\n');
  }
  function kindOf(text) {
    const t = String(text || '').trim();
    if (!t) return 'text';
    if (/^(https?:\/\/|www\.)\S+$/i.test(t)) return 'url';
    if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(t)) return 'email';
    if (/^\+?[\d ()\/-]{7,20}$/.test(t) && (t.match(/\d/g) || []).length >= 7) return 'phone';
    if (/^[-+]?\d[\d .,]*(\s?[a-zA-Zµ°%Ω]{1,4})?$/.test(t)) return 'number';
    return 'text';
  }
  function searchUrl(text, engine) {
    const q = cleanText(text).replace(/\s+/g, ' ').slice(0, QUERY_MAX).trim();
    if (!q) return '';
    const base = ENGINES[engine] || ENGINES.google;
    return base + encodeURIComponent(q);
  }

  // ---- clips and the bundle ----------------------------------------------------------------------------------
  function newId(at) {
    const rnd = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
    return 'c' + Number(at || Date.now()).toString(36) + rnd;
  }
  function makeClip({ text, conf, engine, platform = 'desktop', source = 'screen', mode = 'text', at, id, w, h, label, note } = {}) {
    const t = typeof at === 'string' ? at : new Date(num(at) ? at : Date.now()).toISOString();
    const c = { id: id || newId(Date.parse(t)), at: t, platform, source, mode, text: cleanText(text).slice(0, LIMITS.text) };
    if (num(conf)) c.conf = Math.max(0, Math.min(100, Math.round(conf)));
    if (typeof engine === 'string' && engine) c.engine = engine.slice(0, 40);
    if (num(w) && num(h)) { c.w = Math.round(w); c.h = Math.round(h); }
    if (typeof label === 'string' && label.trim()) c.label = label.trim().slice(0, LIMITS.label);
    if (typeof note === 'string' && note.trim()) c.note = note.trim().slice(0, LIMITS.note);
    return c;
  }
  function checkClip(c) {
    if (!plain(c)) return { ok: false, err: 'clip: not an object' };
    if (!ID_RE.test(c.id || '')) return { ok: false, err: 'clip: bad id' };
    if (typeof c.at !== 'string' || !Number.isFinite(Date.parse(c.at))) return { ok: false, err: 'clip ' + c.id + ': bad at' };
    if (!PLATFORMS.includes(c.platform)) return { ok: false, err: 'clip ' + c.id + ': bad platform' };
    if (!SOURCES.includes(c.source)) return { ok: false, err: 'clip ' + c.id + ': bad source' };
    if (!MODES.includes(c.mode)) return { ok: false, err: 'clip ' + c.id + ': bad mode' };
    if (!str(c.text, LIMITS.text)) return { ok: false, err: 'clip ' + c.id + ': bad text' };
    if ('conf' in c && !(num(c.conf) && c.conf >= 0 && c.conf <= 100)) return { ok: false, err: 'clip ' + c.id + ': bad conf' };
    if ('label' in c && !str(c.label, LIMITS.label)) return { ok: false, err: 'clip ' + c.id + ': bad label' };
    if ('note' in c && !str(c.note, LIMITS.note)) return { ok: false, err: 'clip ' + c.id + ': bad note' };
    return { ok: true };
  }
  const byNewest = (a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? -1 : 1);
  function bundle(platform, clips, at) {
    return { format: FORMAT, version: VERSION, platform: PLATFORMS.includes(platform) ? platform : 'desktop',
      at: typeof at === 'string' ? at : new Date(num(at) ? at : Date.now()).toISOString(),
      clips: (Array.isArray(clips) ? clips : []).filter(c => checkClip(c).ok).sort(byNewest).slice(0, LIMITS.clips) };
  }
  // a bundle from a file or the clipboard: an unknown format or a newer version is refused, never guessed at
  function parse(text) {
    let b;
    try { b = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return { ok: false, err: 'not JSON' }; }
    if (!plain(b)) return { ok: false, err: 'not an object' };
    if (b.format !== FORMAT) return { ok: false, err: 'unknown format: ' + String(b.format).slice(0, 40) };
    if (b.version !== VERSION) return { ok: false, err: 'unsupported version: ' + String(b.version).slice(0, 10) };
    if (!Array.isArray(b.clips)) return { ok: false, err: 'no clips' };
    const clips = [], bad = [];
    for (const c of b.clips) { const r = checkClip(c); if (r.ok) clips.push(c); else bad.push(r.err); }
    return { ok: true, bundle: { format: FORMAT, version: VERSION, platform: b.platform, at: b.at, clips }, skipped: bad };
  }
  // union by id; a clip is never changed once made, so the copy already held is kept (nothing is lost, nothing duplicated)
  function merge(a, b) {
    const seen = new Map();
    for (const c of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) if (checkClip(c).ok && !seen.has(c.id)) seen.set(c.id, c);
    const all = [...seen.values()].sort(byNewest);
    return { clips: all.slice(0, LIMITS.clips), added: Math.max(0, Math.min(all.length, LIMITS.clips) - (Array.isArray(a) ? a.filter(c => checkClip(c).ok).length : 0)) };
  }
  function toMarkdown(clips) {
    return (Array.isArray(clips) ? clips : []).map(c => '### ' + (c.label || c.at.slice(0, 16).replace('T', ' ')) + ' · ' + c.platform + ' / ' + c.source + '\n\n' + c.text + (c.note ? '\n\n> ' + c.note : '')).join('\n\n---\n\n') + '\n';
  }

  return { FORMAT, VERSION, LIMITS, PLATFORMS, SOURCES, MODES, ENGINES, LENS_URL, QUERY_MAX,
    bounds, area, length, pointInPolygon, clampRect, thin, selection, cleanText, wordsIn, kindOf, searchUrl,
    newId, makeClip, checkClip, bundle, parse, merge, toMarkdown };
}));
