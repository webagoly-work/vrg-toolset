// NFD and NFC (UAX #15) by the tables of Unicode 17.0, whatever version the host carries. A character that Unicode 17.0 does not have is
// left as it is, and stays where it is. So the result for a text never changes. SPEC §3.2.
import { APART, MARKS } from './unicode-data.mjs';

const CLASS = new Map(), PARTS = new Map(), JOIN = new Map(), S = String.fromCodePoint;
MARKS.forEach((line, i) => line.split(' ').forEach(run => { const [c, n = '1'] = run.split('+'); for (let k = 0; k < parseInt(n, 36); k++) CLASS.set(parseInt(c, 36) + k, i + 1); }));
let at = 0; const whole = new Map(), rows = [];
for (const [, step, how, parts] of APART.matchAll(/([0-9a-z]*)([:!])([0-9a-z.]+)/g)) {
  at += step ? parseInt(step, 36) : 1; const list = parts.split('.').map(x => parseInt(x, 36)); PARTS.set(at, list);
  if (how === ':') { whole.set(list.join(), at); rows.push([at, list]); }
}
for (const [c, list] of rows) { const last = list[list.length - 1], first = list.length === 2 ? list[0] : whole.get(list.slice(0, -1).join()); JOIN.set(first * 0x200000 + last, c); }

export const classOf = c => CLASS.get(c) || 0;                                             // 0: not a mark. The number is the rank of the class, not its official number
const HANGUL = 0xac00, L = 0x1100, V = 0x1161, T = 0x11a7;                                 // Korean syllables: 19 × 21 × 28 of them

function apart(text) {
  const out = []; let from = 0, mixed = false;                                             // from: where the present row of marks begins
  const settle = () => { if (mixed) { const row = out.splice(from).sort((a, b) => classOf(a) - classOf(b)); for (const c of row) out.push(c); mixed = false; } };   // equal classes stay as they came
  const add = c => {
    const k = classOf(c);
    if (k) { if (out.length > from && classOf(out[out.length - 1]) > k) mixed = true; out.push(c); } else { settle(); out.push(c); from = out.length; }
  };
  for (const ch of text) {
    const c = ch.codePointAt(0), s = c - HANGUL;
    if (s >= 0 && s < 11172) { add(L + Math.floor(s / 588)); add(V + Math.floor(s % 588 / 28)); if (s % 28) add(T + s % 28); }
    else { const p = c < 0xc0 ? null : PARTS.get(c); if (p) p.forEach(add); else add(c); }
  }
  settle(); return out;
}
const write = list => { let s = ''; for (let i = 0; i < list.length; i += 4096) s += S.apply(null, list.length <= 4096 ? list : list.slice(i, i + 4096)); return s; };
export const nfd = text => (/^[\0-\u00bf]*$/.test(text) ? text : write(apart(text)));
export function nfc(text) {
  if (/^[\0-\u02ff]*$/.test(text)) return text;
  const out = []; let start = -1, last = 0;                                                // start: where the last non-mark is; last: the class of what came after it
  for (const c of apart(text)) {
    const k = classOf(c), a = out[start];
    if (start >= 0 && (last < k || (last === 0 && start === out.length - 1))) {
      const s = a - HANGUL;
      const j = a >= L && a < L + 19 && c >= V && c < V + 21 ? HANGUL + ((a - L) * 21 + c - V) * 28 : s >= 0 && s < 11172 && s % 28 === 0 && c > T && c < T + 28 ? a + c - T : JOIN.get(a * 0x200000 + c);
      if (j) { out[start] = j; continue; }
    }
    if (k === 0) { start = out.length; last = 0; } else last = k;
    out.push(c);
  }
  return write(out);
}
