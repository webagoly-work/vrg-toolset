// seed.js - code as the seed (LIVING-CODE, Devline 1 batch 1). The hot file's real characters are the starting state of a
// small automaton in the outline panel (the idea from cellular-automaton.nvim, "the text itself is the initial state",
// written as our own code). An edit dissolves the edited function's text into dust, the text regrows from the edited line
// outwards, and settles back into readable text.
//
// A cell is one character of the file in a window around the edit. Its phases:
//   0 settled   shows the file's character
//   1 waiting   still shows the old character; dissolves after a delay that grows with the distance from the edited line
//   2 dust      a dust glyph that thins out ( * : . )
//   3 bare      empty, waiting to regrow: the edited line regrows by itself, every other cell only next to a regrown one
//   4 growing   flickers a few frames, then settles on its character
// Three renderings of the same cells: text (the characters, coloured by phase), half-block (1 x 2 characters a glyph, a
// minimap) and braille (2 x 4 characters a glyph, a finer minimap). Local only: no file text ever goes to the phone.
// Our own code; ASCII source.
'use strict';

const DUST = ' .:*';
const FLICKER = '#%&$*+=?@~';
const SETTLED = 0, WAITING = 1, DUSTY = 2, BARE = 3, GROWING = 4;
const MAX_STEPS = 400;                       // a dissolve always ends: whatever is left settles at once

function createSeed(rnd) {
  rnd = rnd || Math.random;
  const s = { w: 0, h: 0, top: 0, left: 0, line: 0, seq: null, text: null, steps: 0 };
  let tgt = new Uint16Array(0), cur = new Uint16Array(0), ph = new Uint8Array(0), life = new Uint8Array(0), reg = new Uint8Array(0);
  let glow = new Float32Array(0), bare = new Uint16Array(0);
  let lines = [], editRow = -1;

  // the window: sh lines around the edited line, from the common indent of the lines it shows
  function view(text, line, sw, sh) {
    lines = String(text).split(/\r?\n/).map((l) => l.replace(/\t/g, '  '));
    const n = lines.length;
    s.top = Math.max(0, Math.min(Math.max(0, n - sh), (line || 1) - 1 - (sh >> 1)));
    let ind = Infinity;
    for (let y = 0; y < sh && s.top + y < n; y++) { const l = lines[s.top + y]; if (l.trim()) ind = Math.min(ind, l.match(/^ */)[0].length); }
    s.left = ind === Infinity ? 0 : ind;
    s.w = sw; s.h = sh; s.line = line || 0;
    const N = sw * sh;
    if (tgt.length !== N) {
      tgt = new Uint16Array(N); cur = new Uint16Array(N); ph = new Uint8Array(N); life = new Uint8Array(N);
      reg = new Uint8Array(N); glow = new Float32Array(N); bare = new Uint16Array(N);
    }
    for (let y = 0; y < sh; y++) {
      const l = lines[s.top + y] || '';
      for (let x = 0; x < sw; x++) { const c = l.charCodeAt(s.left + x); tgt[y * sw + x] = c >= 32 ? c : 32; }
    }
  }

  // show a text: a new edit (seq changed) dissolves the rows [span[0], span[1]] (file lines) of the window, a new size or a
  // newer text without an edit only redraws it settled
  s.set = function (o, sw, sh) {
    if (!o || !o.text || sw < 1 || sh < 1) return;
    const old = s.w === sw && s.h === sh ? cur.slice() : null, oldTop = s.top, oldLeft = s.left;
    const isEdit = o.seq != null && o.seq !== s.seq;
    if (!isEdit && o.text === s.text && sw === s.w && sh === s.h) return;
    s.seq = o.seq; s.text = o.text;
    view(o.text, o.line, sw, sh);
    const N = sw * sh;
    if (!isEdit) { for (let i = 0; i < N; i++) { cur[i] = tgt[i]; ph[i] = SETTLED; reg[i] = 0; glow[i] = 0; } editRow = -1; return; }
    const span = o.span && o.span[1] >= o.span[0] ? o.span : [(o.line || 1) - 3, (o.line || 1) + 3];
    const r0 = Math.max(0, span[0] - 1 - s.top), r1 = Math.min(sh - 1, span[1] - 1 - s.top);
    editRow = Math.max(r0, Math.min(r1, (o.line || span[0]) - 1 - s.top));
    s.steps = 0;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const i = y * sw + x;
      // the old text, where the window has not moved; else the new one dissolves
      const was = old && oldTop === s.top && oldLeft === s.left ? old[i] : tgt[i];
      if (y >= r0 && y <= r1) {
        reg[i] = 1; ph[i] = WAITING; cur[i] = was; glow[i] = 0;
        life[i] = Math.min(250, Math.abs(y - editRow) * 2 + ((rnd() * 3) | 0));     // closer to the edit: dissolves first
      } else { reg[i] = 0; ph[i] = SETTLED; cur[i] = tgt[i]; }
    }
  };

  // a dissolved cell that has grown back (every cell of the region starts waiting, so settled there means regrown)
  const regrown = (k) => reg[k] && (ph[k] === GROWING || ph[k] === SETTLED);
  s.step = function () {
    if (!s.busy()) { for (let i = 0; i < glow.length; i++) if (glow[i] > 0.01) glow[i] *= 0.93; else glow[i] = 0; return; }
    const W = s.w, H = s.h, N = W * H, before = ph.slice();
    const force = ++s.steps > MAX_STEPS;
    for (let i = 0; i < N; i++) {
      if (glow[i] > 0.01) glow[i] *= 0.93; else glow[i] = 0;
      switch (before[i]) {
        case WAITING:
          if (life[i] > 0) life[i]--; else { ph[i] = DUSTY; life[i] = 3 + ((rnd() * 3) | 0); }
          break;
        case DUSTY: {
          if (life[i] > 0) { life[i]--; cur[i] = tgt[i] === 32 && cur[i] === 32 ? 32 : DUST.charCodeAt(Math.min(3, life[i])); }
          else { ph[i] = BARE; cur[i] = 32; bare[i] = 0; }
          break;
        }
        case BARE: {
          const y = (i / W) | 0, x = i % W;
          let near = (y === editRow);
          // the regrowth spreads from the edited line through its 4 neighbours (as they were at the start of this step)
          if (!near) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
            const k = yy * W + xx; if (reg[k] && (before[k] === GROWING || before[k] === SETTLED)) { near = true; break; }
          }
          if ((near && rnd() < (y === editRow ? 0.5 : 0.4)) || ++bare[i] > 120) { ph[i] = GROWING; life[i] = 2 + ((rnd() * 3) | 0); }
          break;
        }
        case GROWING:
          if (life[i] > 0) { life[i]--; cur[i] = tgt[i] === 32 ? 32 : FLICKER.charCodeAt((rnd() * FLICKER.length) | 0); }
          else { ph[i] = SETTLED; cur[i] = tgt[i]; glow[i] = 1; }
          break;
      }
      if (force && ph[i] !== SETTLED) { ph[i] = SETTLED; cur[i] = tgt[i]; glow[i] = 1; }
    }
  };
  s.busy = function () { for (let i = 0; i < ph.length; i++) if (ph[i] !== SETTLED) return true; return false; };
  // the cells: char codes shown, phases, targets, glows (0..1 just after settling), the edited row in the window
  s.cells = () => ({ w: s.w, h: s.h, cur, ph, tgt, glow, reg, editRow });
  s.textAt = (y) => { let t = ''; for (let x = 0; x < s.w; x++) t += String.fromCharCode(cur[y * s.w + x]); return t; };
  s.regrown = regrown;
  return s;
}

// ---- renderings ----
const BG = [16, 16, 22];
const MODES = ['text', 'half', 'braille'];
const SCALE = { text: [1, 1], half: [1, 2], braille: [2, 4] };     // file characters per panel glyph, across and down
function mix(a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; }
// the colour of one cell: a character by its class, dust warm grey, a growing one in the session's colour, a fresh one
// glowing towards it; a space is the panel's background
function cellRgb(c, i, rgb) {
  const ch = c.cur[i], p = c.ph[i];
  if (p === DUSTY) return ch === 32 ? BG : [120, 100, 80];
  if (p === GROWING) return ch === 32 ? BG : rgb;
  if (ch === 32 || p === BARE) return BG;
  const k = String.fromCharCode(ch);
  let base = /[A-Za-z_$]/.test(k) ? [150, 160, 178] : /[0-9]/.test(k) ? [170, 150, 110] : /["'`]/.test(k) ? [130, 165, 120] : [100, 100, 118];
  if (c.glow[i] > 0) base = mix(base, rgb, c.glow[i] * 0.8);
  return base;
}
// panel glyphs, rows x cols, each [char, fg, bg]; ascii: only ASCII characters (a non-ASCII file character is '.')
function render(seed, mode, cols, rows, rgb, ascii) {
  const c = seed.cells(), out = [];
  rgb = rgb || [230, 200, 120];
  if (ascii) mode = 'text';
  const [sx, sy] = SCALE[mode] || SCALE.text;
  const px = (x, y) => (x < c.w && y < c.h) ? cellRgb(c, y * c.w + x, rgb) : BG;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (mode === 'half') { out.push(['▀', px(x, 2 * y), px(x, 2 * y + 1)]); continue; }
    if (mode === 'braille') {
      const cells = []; for (let k = 0; k < 8; k++) cells.push(px(2 * x + (k & 1), 4 * y + (k >> 1)));
      const [ch, fg, bg] = brailleCell(cells);
      out.push([ch, fg, bg]); continue;
    }
    const i = y * c.w + x;
    let ch = x < c.w && y < c.h ? String.fromCharCode(c.cur[i]) : ' ';
    if (ascii && ch.charCodeAt(0) > 126) ch = '.';
    out.push([ch, x < c.w && y < c.h ? (c.cur[i] === 32 ? BG : cellRgb(c, i, rgb)) : BG, BG]);
  }
  return out;
}
let brailleCell = null;
try { brailleCell = require('./core.js').brailleCell; } catch (e) { /* only when core.js is missing */ }

module.exports = { createSeed, render, MODES, SCALE, DUST, FLICKER, PHASE: { SETTLED, WAITING, DUSTY, BARE, GROWING }, MAX_STEPS };
