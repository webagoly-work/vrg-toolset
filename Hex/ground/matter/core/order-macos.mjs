// "hu-macos-1": the order of file names in the Finder of macOS. SPEC §3.4.
import { PLACE, count, isDigit, number, split } from './letters.mjs';
import { markOf } from './order-hu.mjs';

const SIGNS = '\t\n\v\f\r _-–—,;:!?.\'"«»()[]{}§@*/\\&#%`^°+±×<=>|~$£€';                       // weights from 0x02
const QUOTES = { '‘': ["'", 4], '’': ["'", 5], '“': ['"', 4], '”': ['"', 5], '„': ['"', 6] };           // like the straight ones, unless nothing else differs
const MARKS = [0x301, 0x300, 0x306, 0x302, 0x30c, 0x30a, 0x308, 0x30b, 0x303, 0x307, 0x335, 0x338, 0x327, 0x328, 0x304];

export const macos = {
  name: 'hu-macos-1', like: 'the macOS Finder: numbers by value, every sign counts',
  levels(text, utf8) {
    const units = split(text.replace(/\u00a0/g, ' ').replace(/…/g, '...'), { strokes: true, icu: true, umlaut: 'free' }), one = [], two = [], three = [];
    for (let i = 0; i < units.length;) {
      const u = units[i], [sign, quote] = QUOTES[u.ch] || [u.ch, 2];
      if (isDigit(u.c) && !u.marks.length) {
        const n = number(units, i);
        one.push(0x3e, ...count(n.digits.length + 1), ...n.digits); two.push(2); three.push(...count(n.zeros + 1));   // 2 comes before 02
        i = n.next; continue;
      }
      i++;
      if (u.c < 32 && !SIGNS.includes(u.ch) || u.c === 127) continue;                       // control characters: only the text at the end of the key tells
      if (u.twin) { one.push(PLACE.get(u.letter)); two.push(2); three.push(!u.twin[0] ? 3 : u.caps[0] ? 7 : 5); }   // ccs, CCS, Ccs
      if (u.letter) one.push(PLACE.get(u.letter));
      else if (SIGNS.includes(sign)) one.push(2 + SIGNS.indexOf(sign));
      else one.push(...utf8(u.ch));
      two.push(u.long ? 3 : quote, ...u.marks.map(c => markOf(c, MARKS)));
      three.push(!u.caps[0] || u.twin ? 2 : u.caps.length > 1 && u.caps[1] ? 6 : 4);
    }
    return [one, two, three];
  },
};
