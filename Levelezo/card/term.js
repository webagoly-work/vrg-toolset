// The terminal renderer's pure part: a card → the lines of a rounded box. card.js is the CLI around it.
'use strict';

const PHOSPHOR = { amber: '#ffb000', green: '#33ff66' };
const FOOTER_FLIP = 'enter to turn back · esc to close';
const FOOTER_ONE = 'esc to close';
const MAX_BOX = 76;

// ---- display width --------------------------------------------------------------------------
const segmenter = new Intl.Segmenter();
const graphemes = s => Array.from(segmenter.segment(s), x => x.segment);
function graphemeWidth(g) {
  const c = g.codePointAt(0);
  if (/^[\p{Mark}\u200b-\u200f\ufeff]+$/u.test(g)) return 0;
  if (/\p{Emoji_Presentation}/u.test(g) || g.includes('\ufe0f')) return 2;
  if ((c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) ||
      (c >= 0xfe30 && c <= 0xfe4f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x20000 && c <= 0x3fffd)) return 2;
  return 1;
}
const width = s => graphemes(s).reduce((n, g) => n + graphemeWidth(g), 0);

// word wrap to [max] columns; a word longer than a row is cut; an empty line stays one empty row
function wrap(text, max) {
  const rows = [];
  let row = '';
  for (const word of text.split(/ +/).filter(Boolean)) {
    const next = row ? row + ' ' + word : word;
    if (width(next) <= max) { row = next; continue; }
    if (row) rows.push(row);
    row = '';
    for (const g of graphemes(word)) {
      if (width(row + g) > max) { rows.push(row); row = ''; }
      row += g;
    }
  }
  if (row || !rows.length) rows.push(row);
  return rows;
}

// ---- rendering ------------------------------------------------------------------------------
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const fg = hex => '\x1b[38;2;' + rgb(hex).join(';') + 'm';
const RESET = '\x1b[0m';

/**
 * render(card, { columns, side: 'front'|'back', color, links, crt, phosphor }) → string (ends with a newline)
 *   color  ANSI colours and underline      links  OSC 8 hyperlinks; false prints each address under its text
 */
function render(card, o = {}) {
  const columns = Math.max(20, o.columns | 0 || 80);
  const side = o.side === 'back' && card.back ? card.back : card.front;
  const color = !!o.color, osc = color && o.links !== false;
  const phosphor = PHOSPHOR[o.phosphor] || PHOSPHOR.amber;
  const accent = o.crt ? phosphor : card.accent;

  const box = Math.min(columns - (columns >= 44 ? 4 : 0), MAX_BOX);
  const pad = box >= 56 ? 6 : box >= 36 ? 3 : 1;
  const inner = box - 2 - pad * 2;
  const margin = ' '.repeat(Math.floor((columns - box) / 2));

  const paint = (hex, s) => color ? fg(hex) + s + RESET : s;
  const body = s => o.crt ? paint(phosphor, s) : s;

  const row = (content, w) => {
    const left = Math.floor((inner - w) / 2);
    return margin + paint(accent, '│') + ' '.repeat(pad + left) + content + ' '.repeat(inner - w - left + pad) + paint(accent, '│');
  };
  const blank = () => row('', 0);

  const out = [margin + paint(accent, '╭' + '─'.repeat(box - 2) + '╮'), blank()];
  for (const line of side.lines) for (const r of wrap(line, inner)) out.push(row(r ? body(r) : '', width(r)));
  const links = side.links || [];
  if (links.length) out.push(blank());
  for (const link of links) {
    for (const r of wrap(link.text, inner)) {
      let cell = r;
      if (color) cell = (o.crt ? fg(phosphor) : '') + '\x1b[4m' + r + '\x1b[24m' + (o.crt ? RESET : '');
      if (osc) cell = '\x1b]8;;' + link.url + '\x1b\\' + cell + '\x1b]8;;\x1b\\';
      out.push(row(cell, width(r)));
    }
    if (!osc) for (const r of wrap(link.url, inner)) out.push(row(body(r), width(r)));
  }
  out.push(blank(), margin + paint(accent, '╰' + '─'.repeat(box - 2) + '╯'));
  for (const r of wrap(card.back ? FOOTER_FLIP : FOOTER_ONE, columns)) {
    const lead = ' '.repeat(Math.max(0, Math.floor((columns - width(r)) / 2)));
    out.push(lead + (color ? '\x1b[2m' + (o.crt ? fg(phosphor) : '') + r + RESET : r));
  }
  return out.join('\n') + '\n';
}

// one chunk from a raw-mode stdin → 'flip' | 'close' | null. A lone Esc closes; arrow keys (Esc [ A) do nothing.
function keyAction(chunk) {
  const s = String(chunk);
  if (s === '\r' || s === '\n' || s === '\r\n' || s === '\x1bOM') return 'flip';
  if (s === '\x1b' || s === 'q' || s === 'Q' || s === '\x03') return 'close';
  return null;
}

module.exports = { render, wrap, width, keyAction, PHOSPHOR, FOOTER_FLIP, FOOTER_ONE, MAX_BOX };
