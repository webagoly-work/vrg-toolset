// "hu-linux-1": the order of sort and ls on Linux (glibc 2.28 and later, hu_HU). SPEC §3.4.
import { PLACE, count, isDigit, split } from './letters.mjs';

const controls = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCharCode(from + i)).join('');
const LAST = controls(0, 8) + controls(14, 31) + '\u007f' + controls(9, 13) + ' !"#%&\'()*+,-./:;<=>?@[\\]^_`{|}~\u00a0§«°±»×–—‘’“”„…';   // looked at only when all else is equal
const SIGNS = '$£€';                                                                       // weights from 0x02
const PLAIN = 2, LONG = 5, DOUBLED = 6, COMPOUND = 7;
const MARKS = [0x301, 0x308, 0x30b, 0, 0, 0x300, 0x306, 0x302, 0x30c, 0x30a, 0x303, 0x307, 0x338, 0x327, 0x328, 0x304, 0x335];   // weights from 0x03
const markOf = c => (MARKS.includes(c) ? 3 + MARKS.indexOf(c) : 0x20 + (c - 0x300));
const CASES = ['s', 'ss', 'sc', 'sss', 'ssc', 'scs', 'scc', 'c', 'cs', 'cc', 'css', 'csc', 'ccs', 'ccc'];   // s small, c capital; weights from 0x02
const caseOf = caps => 2 + CASES.indexOf(caps.map(x => (x ? 'c' : 's')).join(''));

export const linux = {
  name: 'hu-linux-1', like: 'sort and ls on Linux: no sign counts until all letters and digits are equal',
  levels(text, utf8) {
    const one = [], two = [], three = [], four = [];
    let skipped = 1;
    for (const u of split(text, { strokes: true, umlaut: 'only' })) {
      if (!u.letter && LAST.includes(u.ch)) { four.push(...count(skipped), 2 + LAST.indexOf(u.ch)); skipped = 1; continue; }
      if (u.twin) { one.push(PLACE.get(u.letter)); two.push(DOUBLED); three.push(caseOf(u.twin)); }
      if (u.letter) one.push(PLACE.get(u.letter));
      else if (isDigit(u.c)) one.push(u.c);
      else if (SIGNS.includes(u.ch)) one.push(2 + SIGNS.indexOf(u.ch));
      else one.push(...utf8(u.ch));
      const own = u.letter.length > 1 || u.letter === 'ö' || u.letter === 'ü';
      two.push(u.letter.length > 1 ? COMPOUND : !own ? PLAIN : u.long ? LONG : 4, ...u.marks.map(markOf));
      three.push(caseOf(u.caps), ...u.marks.map(() => 2));
      if (own) skipped++; else { four.push(...count(skipped), 255); skipped = 1; }       // glibc's Hungarian table leaves these out of the last level
    }
    return [one, two, three, four];
  },
};
