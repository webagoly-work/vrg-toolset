// face.js — the 1×1 window face of the VRG Asztal's Lapok (WP-67): pure functions, shared by the frame page (window.VRGFaceLib) and
// node --test (CommonJS). A window shows its face instead of its page when it is a single cell and not full, or when its own switch
// says so (setting desk.face = { windowId: 'on' | 'off' }; absent = automatic). The face is the window's name, one sentence (the
// window's own note wins over what the pane reports, then the catalog's line, then the kind's), and what is moving: a working pulse,
// counters, a progress bar where a real percentage exists, and a small activity graph.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VRGFaceLib = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ID = /^[a-z0-9-]{1,40}$/;
  const MAX_SWITCHES = 200, SAMPLES = 40;

  // ---- when
  function validSwitches(v) {
    if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
    const k = Object.keys(v);
    return k.length <= MAX_SWITCHES && k.every(id => ID.test(id) && (v[id] === 'on' || v[id] === 'off'));
  }
  /** 'auto' | 'on' | 'off' for a window id */
  const mode = (switches, id) => (switches && (switches[id] === 'on' || switches[id] === 'off') ? switches[id] : 'auto');
  /** the face shows: never on a full window; 'on' always; 'off' never; automatic at one cell, except a widget (catalog type
   *  `widget`, e.g. the Rövidkódok box, WP-69): it is built for one cell, so its page is its face. item = the window's catalog item */
  function shows(win, switches, item) {
    if (!win || win.max) return false;
    const m = mode(switches, win.id);
    if (m !== 'auto') return m === 'on';
    return win.w === 1 && win.h === 1 && !(item && item.type === 'widget');
  }
  /** the next switches after choosing a mode for one window ('auto' removes the entry) */
  function setMode(switches, id, m) {
    const out = Object.assign({}, validSwitches(switches) ? switches : {});
    if (!ID.test(String(id))) return out;
    if (m === 'on' || m === 'off') out[id] = m; else delete out[id];
    return out;
  }

  // ---- the sentence
  const KIND_LINE = {
    home: 'A Kezdőlap: a napod, a munkák és a gyors indítók.',
    empty: 'Üres ablak: kattints, és válaszd ki, mi kerüljön ide.',
    files: 'Fájlkezelő: mappák, másolás, áthelyezés.',
    term: 'Parancssor; ha egy program címet ad (pl. Claude Code), az itt jelenik meg.',
    web: 'Böngésző; a megnyitott oldal címe itt jelenik meg.',
    mail: 'Posta: a beérkezett levelek.',
    stack: 'Folyamatok: a Rétegverem csomópontjai egy csomagban.',
    chat: 'Oldalchat Claude-dal.',
    note: 'Üres jegyzet: írd bele, mit ne felejts el, és itt látszik majd.',
    git: 'Git: a tároló állapota, változások, commitok.',
    feed: 'Hírek: a figyelt források friss tételei.',
    app: 'Beépített alkalmazás az Asztalon.',
    sessions: 'Munkamenetek: a helyi Claude Code munkamenetek.',
    controller: 'Vezérlő: kérések összeállítása és a futó munkamenetek.',
  };
  const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  /** note (the window's own, WP-51 deco) > what the pane says > the catalog's line > the kind's line */
  function sentence({ note, line, catalog, kind } = {}) {
    for (const s of [note, line, catalog]) if (typeof s === 'string' && s.trim()) return clip(s, 140);
    return KIND_LINE[kind] || '';
  }

  // ---- terminals: the title Claude Code sets, and percentages in the output
  // Claude Code animates a braille / star glyph at the start of the title while it works; a still ✳ means it waits.
  const SPIN = /^[⠀-⣿✢-✴✻✽✶✷·*]\s*/;
  function termTitle(title) {
    const t = String(title || '').trim();
    const m = SPIN.exec(t);
    const glyph = m ? m[0].trim() : '';
    const busy = !!glyph && glyph !== '✳' && glyph !== '*';      // ✳ = idle in Claude Code
    return { busy, line: clip(m ? t.slice(m[0].length) : t, 140) };
  }
  /** the last real percentage in a chunk of terminal output (git, npm, pip, curl …), 0…100, or null */
  function percentIn(text) {
    const plain = String(text || '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
    let last = null;
    for (const m of plain.matchAll(/(?:^|[^\d.])(\d{1,3}(?:\.\d+)?)\s?%/g)) { const v = +m[1]; if (v >= 0 && v <= 100) last = v; }
    return last;
  }

  /** a percentage is progress only while it climbs: the reading before it was lower and recent (a lone "0% loss" is not a bar) */
  const rising = (prev, prevAt, p, now, within) => prev !== null && prev !== undefined && p > prev && now - prevAt < within;

  // ---- the graph: a fixed ring of samples (one per tick), drawn as one SVG path
  function push(series, v) {
    const s = Array.isArray(series) ? series.slice(-(SAMPLES - 1)) : [];
    s.push(Number.isFinite(v) && v > 0 ? v : 0);
    return s;
  }
  const moving = series => Array.isArray(series) && series.some(v => v > 0);
  /** 'M x y L …' over w × h, the tallest sample at the top; '' when nothing moved */
  function spark(series, w, h) {
    if (!moving(series)) return '';
    const top = Math.max(...series), n = SAMPLES;
    const x = i => +(w * (i + (n - series.length)) / (n - 1)).toFixed(1);
    const y = v => +(h - 1 - (h - 2) * (v / top)).toFixed(1);
    return series.map((v, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(v)).join(' ');
  }

  // ---- the counters a pane reports: [{ n, hu }] kept to the ones above zero, at most three
  const counters = list => (Array.isArray(list) ? list : []).filter(c => c && Number.isInteger(c.n) && c.n > 0 && typeof c.hu === 'string').slice(0, 3);

  return { validSwitches, mode, shows, setMode, sentence, KIND_LINE, termTitle, percentIn, rising, push, moving, spark, counters, SAMPLES, clip };
});
