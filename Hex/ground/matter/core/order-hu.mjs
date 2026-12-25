// "hu-1": the Hungarian order of HEX, and "hu-akh-1": the same by the letter of the spelling rules (AkH 12, 14 and 15). SPEC §3.3 and §3.4.
import { PLACE, isDigit, split } from './letters.mjs';

const SIGNS = ' _-,;:!?.\'"()[]{}@*/\\&#%`^+<=>|~$';                                       // weights 0x02 to 0x22
const MARKS = [0x301, 0x300, 0x306, 0x302, 0x30c, 0x30a, 0x308, 0x30b, 0x303];            // weights 0x10 to 0x18
export const markOf = (c, list = MARKS) => (list.includes(c) ? 0x10 + list.indexOf(c) : 0x20 + (c - 0x300));
export const capsOf = caps => { const n = caps.filter(Boolean).length; return n === 0 ? 2 : caps.length === 1 ? 3 : n === caps.length ? 4 : 3; };

function levels(units, utf8) {
  const one = [], two = [], three = [];
  for (const u of units) {
    if (u.twin) { one.push(PLACE.get(u.letter)); two.push(2); three.push(u.twin[0] ? 6 : 5); }   // ssz is sz + sz
    if (u.letter) one.push(PLACE.get(u.letter));
    else if (isDigit(u.c)) one.push(u.c);
    else if (SIGNS.includes(u.ch)) one.push(2 + SIGNS.indexOf(u.ch));
    else if (u.c < 0x80) one.push(1);                                                      // control characters
    else one.push(...utf8(u.ch));                                                          // everything else, by code point
    two.push(u.long ? 3 : 2, ...u.marks.map(c => markOf(c)));
    three.push(capsOf(u.caps));
  }
  return [one, two, three];
}
export const hu = { name: 'hu-1', like: 'Hungarian, for lists: spaces and hyphens count', levels: (text, utf8) => levels(split(text), utf8) };

const JOINS = ' \u00a0-\u2010\u2011';                                                      // spaces and hyphens: word boundaries do not count
export const akh = {
  name: 'hu-akh-1', like: 'the Hungarian spelling rules, AkH 12: as if spaces and hyphens were not there',
  levels: (text, utf8) => levels(split(text, { strokes: true }).filter(u => u.marks.length || !JOINS.includes(u.ch)), utf8),
};
