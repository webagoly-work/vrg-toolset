// Taking a text apart into Hungarian letters, for the orders. SPEC §3.3.
import { classOf, nfd } from './unicode.mjs';

const LETTERS = 'a b c cs d dz dzs e f g gy h i j k l ly m n ny o ö p q r s sz t ty u ü v w x y z zs'.split(' ');
export const PLACE = new Map(LETTERS.map((l, i) => [l, 0x40 + i]));                        // 0x40 to 0x64
const DIAERESIS = 0x308, DOUBLE_ACUTE = 0x30b;
const STROKED = { ł: ['l', 0x335], Ł: ['L', 0x335], đ: ['d', 0x335], Đ: ['D', 0x335], ø: ['o', 0x338], Ø: ['O', 0x338] };
const isMark = c => c >= 0x300 && c <= 0x36f;
const sameClass = (a, b) => classOf(a) === classOf(b);
export const isDigit = c => c >= 48 && c <= 57;

// → a list of { letter, ch, c, marks, long, caps, twin }.
//   letter: 'cs', 'ö', 'a', or '' for a sign that is no letter; ch, c: the sign itself; marks: the marks that remain after ö and ü are
//   recognised; long: ő or ű; caps: is it a capital, for each sign of the letter; twin: in a doubled letter, [is the first half a capital].
// umlaut: when o or u with ¨ or ˝ is the letter ö or ü: 'any' the first of these two marks decides, 'only' it is the one mark,
// 'free' no mark of the same class stands before it (as ICU has it).
// strokes: ł, đ and ø are l, d and o with a mark. titled: a letter of several signs is one only as cs, Cs or CS, not as cS.
// icu: titled, a doubled one too (ccs, Ccs or CCS), and the last sign may have marks: dzš is dzs with a mark.
export function split(text, { strokes = false, titled = false, icu = false, umlaut = 'any' } = {}) {
  const signs = [], out = [];
  for (let ch of nfd(text)) {
    let c = ch.codePointAt(0); const marks = [];
    if (isMark(c) && signs.length) { signs[signs.length - 1].marks.push(c); continue; }
    if (strokes && STROKED[ch]) { marks.push(STROKED[ch][1]); ch = STROKED[ch][0]; c = ch.charCodeAt(0); }
    const low = c >= 65 && c <= 90 ? ch.toLowerCase() : ch;
    signs.push({ ch, c, low, upper: low !== ch, marks });
  }
  const bare = k => (k < signs.length && signs[k].marks.length === 0 ? signs[k].low : '');
  const end = k => (icu && k < signs.length ? signs[k].low : bare(k));
  const capsOf = (k, n) => signs.slice(k, k + n).map(s => s.upper);
  const fits = (k, n) => { if (!titled && !icu) return true; const u = capsOf(k, n); return u.slice(2).every(x => x === u[1]) && (u[0] || !u[1]); };
  const multi = k => {                                                                     // the letter of 2 or 3 signs that starts at k
    const a = bare(k), b = end(k + 1);
    if (!a || !b) return '';
    if (a + b === 'dz' && bare(k + 1) && end(k + 2) === 's' && fits(k, 3)) return 'dzs';
    return PLACE.has(a + b) && fits(k, 2) ? a + b : '';
  };
  const doubled = k => { const m = multi(k + 1); return m && (!icu || fits(k, m.length + 1)) ? m : ''; };
  for (let i = 0; i < signs.length;) {
    const s = signs[i], twin = bare(i) && bare(i) === bare(i + 1) ? doubled(i) : '', m = twin || multi(i);
    if (m) {
      const at = twin ? i + 1 : i;
      out.push({ letter: m, ch: s.ch, c: s.c, marks: signs[at + m.length - 1].marks, long: false, caps: capsOf(at, m.length), twin: twin ? [s.upper] : null });
      i = at + m.length; continue;
    }
    let letter = s.c < 128 && PLACE.has(s.low) ? s.low : '', marks = s.marks, long = false;
    if (letter === 'o' || letter === 'u') {
      const k = marks.findIndex(c => c === DIAERESIS || c === DOUBLE_ACUTE);
      if (k >= 0 && (umlaut === 'any' || (umlaut === 'only' ? marks.length === 1 : !marks.slice(0, k).some(c => sameClass(c, marks[k]))))) { letter = letter === 'o' ? 'ö' : 'ü'; long = marks[k] === DOUBLE_ACUTE; marks = marks.filter((_, j) => j !== k); }
    }
    out.push({ letter, ch: s.ch, c: s.c, marks, long, caps: [s.upper], twin: null });
    i++;
  }
  return out;
}
// The digits from list[i] on: how many zeros lead, and the digits after them.
export function number(list, i) {
  let zeros = 0, digits = [];
  for (; i < list.length && isDigit(list[i].c) && !list[i].marks.length; i++) if (digits.length || list[i].c !== 48) digits.push(list[i].c); else zeros++;
  return { zeros, digits, next: i };
}
// A count of 1 or more as bytes that are never 0 and sort like the count.
export function count(n) { const out = []; while (n >= 255) { out.push(255); n -= 254; } out.push(n); return out; }
