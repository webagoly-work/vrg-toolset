// vrg-card v1: the letter card's format and its only validator. Plain JS, no dependencies; Node requires it, a page
// loads it as a script (window.VrgCardFormat). A card will later travel as a message payload, so it is data from
// someone else: unknown keys are refused, sizes are capped, control characters (terminal escapes) never pass.
//
//   { "format": "vrg-card", "version": 1, "id": "…", "from": "…", "to": "…", "date": "YYYY-MM-DD",
//     "accent": "#rrggbb", "style": "plain" | "crt",
//     "front": { "lines": ["…"], "links": [{ "text": "…", "url": "https://…" }] },
//     "back":  { same shape, optional } }
'use strict';
(function (root) {
  const FORMAT = 'vrg-card';
  const VERSION = 1;
  const LIMITS = { bytes: 32768, name: 80, lines: 40, line: 200, links: 8, linkText: 80, url: 2048 };
  const TOP = ['format', 'version', 'id', 'from', 'to', 'date', 'accent', 'style', 'front', 'back'];
  const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
  // C0, DEL, C1 and the bidi overrides (they can make a link's text read as something else)
  const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;
  const URL_OK = /^(https?:\/\/[^\s/?#@\\]+([/?#][^\s]*)?|mailto:[^\s?#]+@[^\s]+)$/i;

  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const isDate = s => {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(s + 'T00:00:00Z');
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  };

  function validate(card) {
    const errors = [];
    const bad = (at, what) => errors.push(at + ': ' + what);
    const text = (v, at, max, required) => {
      if (typeof v !== 'string') return bad(at, 'must be a string');
      if (required && !v.trim()) return bad(at, 'must not be empty');
      if (v.length > max) bad(at, 'longer than ' + max);
      if (CONTROL.test(v)) bad(at, 'has control characters');
    };
    const unknown = (o, allowed, at) => { for (const k of Object.keys(o)) if (!allowed.includes(k)) bad(at + k, 'unknown key'); };

    if (!isObj(card)) return { ok: false, errors: ['card: must be an object'] };
    if (card.format !== FORMAT) return { ok: false, errors: ['format: not a ' + FORMAT + ' file'] };
    if (card.version !== VERSION) return { ok: false, errors: ['version: only version ' + VERSION + ' is known'] };
    unknown(card, TOP, '');
    if (typeof card.id !== 'string' || !ID.test(card.id)) bad('id', 'letters, digits, . _ - (at most 64)');
    text(card.from, 'from', LIMITS.name, true);
    text(card.to, 'to', LIMITS.name, true);
    if (!isDate(card.date)) bad('date', 'must be a real YYYY-MM-DD date');
    if (typeof card.accent !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(card.accent)) bad('accent', 'must be #rrggbb');
    if (card.style !== 'plain' && card.style !== 'crt') bad('style', 'must be "plain" or "crt"');

    const side = (s, at) => {
      if (!isObj(s)) return bad(at, 'must be an object');
      unknown(s, ['lines', 'links'], at + '.');
      if (!Array.isArray(s.lines) || !s.lines.length) bad(at + '.lines', 'must be a non-empty array');
      else if (s.lines.length > LIMITS.lines) bad(at + '.lines', 'more than ' + LIMITS.lines);
      else s.lines.forEach((l, i) => text(l, at + '.lines[' + i + ']', LIMITS.line, false));
      if (s.links === undefined) return;
      if (!Array.isArray(s.links) || s.links.length > LIMITS.links) return bad(at + '.links', 'must be an array of at most ' + LIMITS.links);
      s.links.forEach((l, i) => {
        const w = at + '.links[' + i + ']';
        if (!isObj(l)) return bad(w, 'must be an object');
        unknown(l, ['text', 'url'], w + '.');
        text(l.text, w + '.text', LIMITS.linkText, true);
        text(l.url, w + '.url', LIMITS.url, true);
        if (typeof l.url === 'string' && !URL_OK.test(l.url)) bad(w + '.url', 'only http(s) without a user name, or mailto');
      });
    };
    side(card.front, 'front');
    if (card.back !== undefined) side(card.back, 'back');
    return { ok: !errors.length, errors };
  }

  function parse(json) {
    if (typeof json !== 'string') return { ok: false, errors: ['card: not text'] };
    if (json.length > LIMITS.bytes) return { ok: false, errors: ['card: larger than ' + LIMITS.bytes + ' characters'] };
    let card;
    try { card = JSON.parse(json.replace(/^\uFEFF/, '')); } catch (e) { return { ok: false, errors: ['card: not JSON'] }; }
    const v = validate(card);
    return v.ok ? { ok: true, card, errors: [] } : v;
  }

  const api = { FORMAT, VERSION, LIMITS, validate, parse };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.VrgCardFormat = api;
})(typeof window === 'object' ? window : this);
