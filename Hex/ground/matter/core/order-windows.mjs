// "hu-windows-1": the order of file names in Windows Explorer. SPEC §3.4.
import { capsOf } from './order-hu.mjs';
import { PLACE, count, isDigit, number, split } from './letters.mjs';

const SIGNS = ' \u00a0\t\n\v\f\r!"#$%&()*,./:;?@[\\]^_`{|}~‘’“”„£€+<=>±«»×§°…';                     // weights from 0x02
const controls = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCharCode(from + i)).join('');
const LAST = controls(0, 8) + controls(14, 31) + "\u007f'-–—";                            // looked at only when all else is equal; weights from 0x02
const MARKS = { 0x301: 0x0e, 0x300: 0x0f, 0x307: 0x10, 0x302: 0x12, 0x308: 0x13, 0x30c: 0x14, 0x306: 0x15, 0x304: 0x17, 0x303: 0x19, 0x30a: 0x1a, 0x328: 0x1b, 0x327: 0x1c, 0x338: 0x21 };
const markOf = (c, letter) => (c === 0x335 ? (letter === 'l' ? 0x1f : 0x1e) : MARKS[c] || 0x30 + (c - 0x300)) - 2;

export const windows = {
  name: 'hu-windows-1', like: 'Windows Explorer: numbers by value, capitals ignored, hyphens and apostrophes last',
  levels(text, utf8) {
    const units = split(text, { strokes: true, titled: true, umlaut: 'only' }), one = [], two = [], last = [], caps = [];
    let place = 0;                                                                         // a number takes two places
    for (let i = 0; i < units.length;) {
      const u = units[i];
      if (isDigit(u.c) && !u.marks.length) {
        const n = number(units, i);
        one.push(0x3e, ...count(n.digits.length + 1), ...n.digits, 255 - Math.min(n.zeros, 254));   // more zeros in front come first
        two.push(2, 2); caps.push(2); place += 2; i = n.next; continue;
      }
      i++;
      if (LAST.includes(u.ch)) { const p = Math.min(place, 60000); last.push(255 - Math.floor(p / 255), 255 - p % 255, 2 + LAST.indexOf(u.ch)); continue; }
      if (u.twin) { one.push(PLACE.get(u.letter)); two.push(2); caps.push(u.twin[0] ? 6 : 5); place++; }
      if (u.letter) one.push(PLACE.get(u.letter));
      else if (SIGNS.includes(u.ch)) one.push(2 + SIGNS.indexOf(u.ch));
      else one.push(...utf8(u.ch));
      two.push(Math.min(255, u.marks.reduce((w, c) => w + markOf(c, u.letter), u.long ? 0x1b : 2)));   // several marks add up
      caps.push(capsOf(u.caps));                                                           // Windows sees no difference; small first, as in hu-1
      place++;
    }
    return [one, two, last, caps];
  },
};
