// Taking a text apart into words, and what a found word is worth.
// Two forms of every word: `exact`, small letters with the accents; `bare`, the same without them: Árvíz → árvíz, arviz.
import { nfc, nfd } from '../../matter/core/unicode.mjs';

const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu;                                          // letters and digits; everything else stands between words
const APART = { ł: 'l', đ: 'd', ø: 'o', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i', ð: 'd', þ: 'th', ς: 'σ' };       // no accent that could be taken off
const ODD = /[łđøßæœıðþς]/g;

export const exactWords = text => nfc(text.toLowerCase()).match(WORD) || [];
export const bare = exact => (/^[a-z0-9]*$/.test(exact) ? exact : nfd(exact).replace(/\p{Mn}/gu, '').replace(ODD, c => APART[c]));
export const bareText = text => bare(nfc(text.toLowerCase()));

// Where a word stands. One item can have it in several places; the best one counts.
export const TITLE = 1, TAG = 2, REST = 4;
export const PLACES = [[TITLE, 'title', 3], [TAG, 'tag', 2], [REST, 'text', 1]];
const worth = [0, 1, 2, 3, 4, 5, 6, 7].map(mask => (mask & TITLE ? 3 : mask & TAG ? 2 : mask & REST ? 1 : 0));
export const placeWorth = mask => worth[mask];

// How well a word of an item fits the word asked for: 0 is not at all. The points of a hit are this times the worth of the place.
//   8 the same word · 6 the same word with other accents · 4 it begins so · 3 it begins so with other accents
export function fit(asked, found, whole) {                                                 // both { exact, bare }
  if (found.bare === asked.bare) return found.exact === asked.exact ? 8 : 6;
  if (whole || !found.bare.startsWith(asked.bare)) return 0;
  return found.exact.startsWith(asked.exact) ? 4 : 3;
}
