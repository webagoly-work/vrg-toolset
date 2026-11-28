// perm.js — Munkamenet-figyelő: find a Claude Code permission prompt on the end of a terminal's output (no I/O).
//   permPrompt(raw) → { question, options:[{ key:'1', text }] } | null
//   keyFor(prompt, key) → the bytes to write into the pty for that choice ('1'…'9', or ESC for 'esc'), or '' when the key is not offered
// The CLI draws the prompt as a question line followed by numbered choices ("1. Yes", "2. Yes, and don't ask again…", "3. No…"),
// the selected one marked with ❯. Only the last screen counts: the choices must be among the last lines, so an answered prompt that
// scrolled up is not shown again. The terminal's colour and cursor codes are stripped first.
'use strict';

const TAIL = 6000, TAIL_LINES = 24;
const ANSI = /\x1b\[[0-9;?]*[ -\/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][A-Za-z0-9]|\x1b[=>78]|[\x00-\x08\x0b\x0c\x0e-\x1f]/g;
const OPTION = /^[\s│|]*(?:[❯>›▸]\s*)?([1-9])[.)]\s+(.{1,100}?)[\s│|]*$/;
const QUESTION = /(do you want|would you like|allow|proceed|engedélyez|szeretnéd)[^\n]*\?/i;

function clean(raw) { return String(raw || '').slice(-TAIL).replace(/\r(?!\n)/g, '\n').replace(ANSI, ''); }

function permPrompt(raw) {
  const lines = clean(raw).split('\n').map(l => l.replace(/\s+$/, '')).filter(l => l.trim()).slice(-TAIL_LINES);
  let q = -1;
  for (let i = lines.length - 1; i >= 0; i--) if (QUESTION.test(lines[i])) { q = i; break; }
  if (q < 0) return null;
  const options = [];
  for (const l of lines.slice(q + 1)) {
    const m = OPTION.exec(l);
    if (m && !options.some(o => o.key === m[1])) options.push({ key: m[1], text: m[2].trim() });
  }
  if (options.length < 2 || options[0].key !== '1') return null;
  const question = lines[q].replace(/^[\s│|╭╰─]+|[\s│|]+$/g, '').slice(0, 160);
  return { question, options: options.slice(0, 9) };
}

function keyFor(prompt, key) {
  if (key === 'esc') return '\x1b';
  if (!prompt || !Array.isArray(prompt.options) || !prompt.options.some(o => o.key === key)) return '';
  return key;
}

module.exports = { permPrompt, keyFor, clean };
