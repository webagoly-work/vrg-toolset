// prompt.mjs: finds the question Claude Code is showing, on the lines of a terminal's screen. Pure.
//   → { text, whole, options: [{ key: '1', text }], many } or null      whole: false = the beginning of the question is not on the screen
// Matched to the layout of Claude Code 2.1 (a real question of 2.1.353 was looked at): a full line from the first column, the text with dashed
// lines around a command, then "1. …", "2. …" with ❯ on the chosen one, long choices wrapped, and no input line below.
// An unknown layout gives null: then the terminal itself is the only place to answer, and it always works.
// Origin: SessionWatch/perm.js, rewritten to read a real screen instead of the raw output.
import { createHash } from 'node:crypto';

const OPTION = /^[\s│|]*(❯|›|>)?\s*([1-9])\.\s+(\S.*?)[\s│|]*$/;
const TOP = /^[╭╮─━═▔▁]{8,}$/, DASHED = /^\s*[╌┄┈]+$/;                 // a line inside the command is indented, so it is not taken for the top
const bare = l => l.replace(/^[\s│|]+|[\s│|]+$/g, '');

export function readPrompt(lines) {
  const rows = lines.map(l => l.replace(/\s+$/, ''));
  let last = rows.length - 1, hit = null;
  // the lowest run "1. … n." on the screen; other lines may stand between two options (their descriptions)
  for (let i = last; i >= 0; i--) { const m = OPTION.exec(rows[i]); if (m && m[2] === '1') { hit = i; break; } }
  if (hit === null) return null;
  const options = [];
  let chosen = false, end = hit, open = false;
  for (let i = hit; i < rows.length; i++) {
    const m = OPTION.exec(rows[i]);
    if (m && Number(m[2]) === options.length + 1) { options.push({ key: m[2], text: m[3] }); chosen = chosen || !!m[1]; end = i; open = true; continue; }
    // the rest of a wrapped choice, or its description: the person must see all of what they agree to
    if (open && /^[\s│|]{4,}\S/.test(rows[i]) && bare(rows[i])) { options.at(-1).text += '\n' + bare(rows[i]); end = i; } else open = false;
  }
  if (options.length < 2 || !chosen) return null;
  // an input line below means that this is a list in the conversation, not a question
  if (rows.slice(end + 1).some(l => /^[\s│|]*[❯›>](\s|$)/.test(l)) || rows.slice(end + 1).filter(l => bare(l)).length > 8) return null;
  const text = [];
  let whole = false;
  for (let i = hit - 1; i >= 0; i--) { if (TOP.test(rows[i])) { whole = true; break; } text.unshift(DASHED.test(rows[i]) ? '' : bare(rows[i])); }
  while (text.length && !text[0]) text.shift();
  while (text.length && !text.at(-1)) text.pop();
  return { text: text.join('\n').replace(/\n{3,}/g, '\n\n'), whole, options,
    many: options.some(o => /^\[[ x✔✓]\]/i.test(o.text)) };
}
export const markOf = p => (p ? createHash('sha1').update(JSON.stringify([p.text, p.whole, p.options.map(o => o.text)])).digest('hex').slice(0, 12) : '');
