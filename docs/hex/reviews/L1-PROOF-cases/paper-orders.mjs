// paper-orders.mjs
// The sort keys of the six orders of Hex/ground/matter/SPEC.md, sections 3.3 and 3.4,
// written from the text of the spec alone (lines 1 to 176), without looking at any code or vector.
// Every place where the text did not decide is marked "GUESS n"; the notes file explains each.

export const ORDERS = ['hu-1', 'hu-akh-1', 'hu-windows-1', 'hu-macos-1', 'hu-linux-1', 'codepoint-1'];

// ---------------------------------------------------------------- tables

// 3.3: the letters, a = 40 ... zs = 64.
const LETTERS = ['a', 'b', 'c', 'cs', 'd', 'dz', 'dzs', 'e', 'f', 'g', 'gy', 'h', 'i', 'j', 'k', 'l', 'ly', 'm', 'n', 'ny',
  'o', '\u00f6', 'p', 'q', 'r', 's', 'sz', 't', 'ty', 'u', '\u00fc', 'v', 'w', 'x', 'y', 'z', 'zs'];
const PLACE = new Map(LETTERS.map((l, i) => [l, 0x40 + i]));

// Long letters and their doubled forms (ssz = sz sz, ddzs = dzs dzs), longest pattern first.
const PATTERNS = [];
for (const l of LETTERS) {
  if (l.length < 2) continue;
  PATTERNS.push({ pat: l, letter: l, doubled: false });
  PATTERNS.push({ pat: l[0] + l, letter: l, doubled: true });
}
PATTERNS.sort((a, b) => b.pat.length - a.pat.length);

// GUESS 3: the spec names the marks in words only; these are the code points I took for the words.
const M = {
  grave: 0x300, acute: 0x301, circumflex: 0x302, tilde: 0x303, macron: 0x304, breve: 0x306, dot: 0x307,
  diaeresis: 0x308, ring: 0x30a, doubleAcute: 0x30b, caron: 0x30c, cedilla: 0x327, ogonek: 0x328,
  stroke: 0x335, slash: 0x338,
};

// GUESS 21: in the tables "\|" is the Markdown escape of one "|", the single "\" is a real backslash,
// and the pictures U+2420 and U+237D stand for the space and the no-break space (they are not in the lists).
const SIGNS_HU1 = ' _-,;:!?.\'"()[]{}@*/\\&#%`^+<=>|~$'; // 02 ... 22
const SIGNS_WINDOWS =' \u00a0!"#$%&()*,./:;?@[\\]^_`{|}~\u2018\u2019\u201c\u201d\u201e\u00a3\u20ac+<=>\u00b1\u00ab\u00bb\u00d7\u00a7\u00b0\u2026';
const SIGNS_MACOS =' _-\u2013\u2014,;:!?.\'"\u00ab\u00bb()[]{}\u00a7@*/\\&#%`^\u00b0+\u00b1\u00d7<=>|~$\u00a3\u20ac';
const LATE_TAIL = ' !"#%&\'()*+,-./:;<=>?@[\\]^_`{|}~\u00a0\u00a7\u00ab\u00b0\u00b1\u00bb\u00d7\u2013\u2014\u2018\u2019\u201c\u201d\u201e\u2026';

function indexMap(codes) {
  const m = new Map();
  codes.forEach((c, i) => m.set(c, 2 + i));
  return m;
}
const codesOf = (s) => [...s].map((c) => c.codePointAt(0));
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

const HU1_SIGN = indexMap(codesOf(SIGNS_HU1));
const WIN_SIGN = indexMap(codesOf(SIGNS_WINDOWS));
const MAC_SIGN = indexMap(codesOf(SIGNS_MACOS));
const LATE_CODES =[...range(0x00, 0x08), ...range(0x0e, 0x1f), 0x7f, ...range(0x09, 0x0d), ...codesOf(LATE_TAIL)];
const LATE_SIGN = indexMap(LATE_CODES);

const WIN_LEVEL3 = new Map([[0x27, 0x02], [0x2d, 0x03], [0x2013, 0x04], [0x2014, 0x05]]);

const HU1_MARK = new Map([[M.acute, 0x10], [M.grave, 0x11], [M.breve, 0x12], [M.circumflex, 0x13], [M.caron, 0x14],
  [M.ring, 0x15], [M.diaeresis, 0x16], [M.doubleAcute, 0x17], [M.tilde, 0x18]]);
const MAC_MARK = new Map([...HU1_MARK, [M.dot, 0x19], [M.stroke, 0x1a], [M.slash, 0x1b], [M.cedilla, 0x1c],
  [M.ogonek, 0x1d], [M.macron, 0x1e]]);
const WIN_MARK = new Map([[M.acute, 0x0c], [M.grave, 0x0d], [M.dot, 0x0e], [M.circumflex, 0x10], [M.diaeresis, 0x11],
  [M.caron, 0x12], [M.breve, 0x13], [M.tilde, 0x17], [M.ring, 0x18], [M.ogonek, 0x19], [M.cedilla, 0x1a],
  [M.slash, 0x1f]]); // the stroke depends on the letter, see windowsMark()
const LINUX_MARK = new Map([[M.acute, 0x03], [M.diaeresis, 0x04], [M.doubleAcute, 0x05], [M.grave, 0x08],
  [M.breve, 0x09], [M.circumflex, 0x0a], [M.caron, 0x0b], [M.ring, 0x0c], [M.tilde, 0x0d], [M.dot, 0x0e],
  [M.slash, 0x0f], [M.cedilla, 0x10], [M.ogonek, 0x11], [M.macron, 0x12], [M.stroke, 0x13]]);

// Linux level 3: small and capital, written s and c.
const SC = new Map(['s', 'ss', 'sc', 'sss', 'ssc', 'scs', 'scc', 'c', 'cs', 'cc', 'css', 'csc', 'ccs', 'ccc']
  .map((p, i) => [p, 2 + i]));

// ---------------------------------------------------------------- small helpers

function refuse(code, message) {
  const e = new Error(code + ': ' + message);
  e.code = code;
  return e;
}

const encoder = new TextEncoder();
const utf8 = (cp) => [...encoder.encode(String.fromCodePoint(cp))];

// GUESS 2: "capital" and "ignoring case" mean the 26 ASCII letters A-Z only, "digit" means ASCII 0-9 only,
// in every order (3.3 says "a capital A-Z" once, for level 3 of hu-1).
const isCapital = (cp) => cp >= 0x41 && cp <= 0x5a;
const lower = (cp) => (isCapital(cp) ? cp + 0x20 : cp);
const isAsciiLetter = (cp) => { const l = lower(cp); return l >= 0x61 && l <= 0x7a; };
const isDigit = (cp) => cp >= 0x30 && cp <= 0x39;
const isMark = (cp) => cp >= 0x300 && cp <= 0x36f;

// 3.4 count(n): FF for as long as n is 255 or more, taking away 254 each time, then n.
function count(n) {
  const out = [];
  while (n >= 255) { out.push(0xff); n -= 254; }
  out.push(n);
  return out;
}

// 'small' (cs), 'title' (Cs), 'capital' (CS), or 'mixed' (cS, DZs ...). One sign is 'small' or 'capital'.
function shape(signs) {
  const caps = signs.map((s) => isCapital(s.base));
  if (caps.every((c) => !c)) return 'small';
  if (caps.every((c) => c)) return 'capital';
  if (caps[0] && caps.slice(1).every((c) => !c)) return 'title';
  return 'mixed';
}

// ---------------------------------------------------------------- signs

const STROKES = new Map([
  [0x142, [0x6c, M.stroke]], [0x141, [0x4c, M.stroke]], // l with stroke
  [0x111, [0x64, M.stroke]], [0x110, [0x44, M.stroke]], // d with stroke
  [0xf8, [0x6f, M.slash]], [0xd8, [0x4f, M.slash]], //     o with slash
]);

// 3.3: "Take the NFD form. A sign is a character with the combining marks (U+0300-U+036F) after it."
function toSigns(text, strokes) {
  const signs = [];
  for (const ch of text.normalize('NFD')) {
    const cp = ch.codePointAt(0);
    if (isMark(cp) && signs.length > 0) {
      signs[signs.length - 1].marks.push(cp);
      continue;
    }
    // GUESS 1: a combining mark with no character before it (at the very start of the text) is itself
    // the character of a sign, and the marks after it are that sign's marks.
    const sign = { base: cp, marks: [], l2: 0x02 };
    if (strokes && STROKES.has(cp)) {
      // GUESS 8: the stroke is put in as the first mark of the sign, before the marks NFD gave,
      // and it is done after NFD (so U+01FF is o, slash, acute).
      const [base, mark] = STROKES.get(cp);
      sign.base = base;
      sign.marks.push(mark);
    }
    signs.push(sign);
  }
  return signs;
}

// ---------------------------------------------------------------- letters

function matchLong(signs, i, opt) {
  for (const p of PATTERNS) {
    const n = p.pat.length;
    if (i + n > signs.length) continue;
    let ok = true;
    for (let k = 0; k < n && ok; k++) {
      const s = signs[i + k];
      if (lower(s.base) !== p.pat.charCodeAt(k)) ok = false;
      // "using only signs without marks for letters of more than one sign";
      // hu-macos-1: "the last sign may have marks, which count".
      else if (s.marks.length > 0 && !(opt.lastMarks && k === n - 1)) ok = false;
    }
    if (!ok) continue;
    // Titled (hu-windows-1, hu-macos-1): "one only as cs, Cs or CS".
    // GUESS 9: for a doubled letter in hu-windows-1 the same test is put on the whole run (ccs, Ccs, CCS),
    // as hu-macos-1 says for itself; and when a longer letter fails the test, the shorter ones are still
    // tried at the same place (DZs = dz + s, dZs = d + zs).
    if (opt.titled && shape(signs.slice(i, i + n)) === 'mixed') continue;
    return p;
  }
  return null;
}

// Turns the signs into elements:
//   { kind: 'letter', letter, place, signs, marks, hung, long, half, dbl, run }
//   { kind: 'number', zeros, digits }           (only when opt.numbers)
//   { kind: 'sign', base, marks, l2 }
// A doubled long letter gives two letters: the first has half = true and holds the first sign,
// the second has dbl = true and holds the other signs.
function parse(signs, opt) {
  const out = [];
  let i = 0;
  while (i < signs.length) {
    const s = signs[i];

    // 3.4 Number: "a run of digits without marks".
    if (opt.numbers && isDigit(s.base) && s.marks.length === 0) {
      let j = i;
      while (j < signs.length && isDigit(signs[j].base) && signs[j].marks.length === 0) j++;
      const all = signs.slice(i, j).map((d) => d.base);
      let zeros = 0;
      while (zeros < all.length && all[zeros] === 0x30) zeros++;
      out.push({ kind: 'number', zeros, digits: all.slice(zeros) });
      i = j;
      continue;
    }

    // GUESS 4: "longest first" is read as: go from left to right, and at each place take the longest
    // letter that fits there (a doubled long letter fits with its whole length, ssz = 3 signs).
    const p = matchLong(signs, i, opt);
    if (p) {
      const n = p.pat.length;
      const run = signs.slice(i, i + n);
      const place = PLACE.get(p.letter);
      const last = run[n - 1];
      if (p.doubled) {
        out.push({ kind: 'letter', letter: p.letter, place, signs: [run[0]], marks: [], hung: false, long: true, half: true, dbl: false, run });
        out.push({ kind: 'letter', letter: p.letter, place, signs: run.slice(1), marks: last.marks, hung: false, long: true, half: false, dbl: true, run });
      } else {
        out.push({ kind: 'letter', letter: p.letter, place, signs: run, marks: last.marks, hung: false, long: true, half: false, dbl: false, run });
      }
      i += n;
      continue;
    }

    if (isAsciiLetter(s.base)) {
      let letter = String.fromCodePoint(lower(s.base));
      let marks = s.marks;
      let hung = false;
      if (letter === 'o' || letter === 'u') {
        // "o or u with diaeresis or double acute is the letter o-umlaut or u-umlaut."
        // GUESS 5: the diaeresis or double acute may stand anywhere among the sign's marks; the first of
        // the two kinds found decides (double acute = the long one), it is used up, the rest "remain".
        const k = s.marks.findIndex((m) => m === M.diaeresis || m === M.doubleAcute);
        if (k >= 0) {
          hung = s.marks[k] === M.doubleAcute;
          letter = letter === 'o' ? '\u00f6' : '\u00fc';
          marks = s.marks.filter((_, x) => x !== k);
        }
      }
      out.push({ kind: 'letter', letter, place: PLACE.get(letter), signs: [s], marks, hung, long: false, half: false, dbl: false, run: [s] });
    } else {
      out.push({ kind: 'sign', base: s.base, marks: s.marks, l2: s.l2 });
    }
    i++;
  }
  return out;
}

// ---------------------------------------------------------------- hu-1 and hu-akh-1

function hu1Mark(m) {
  return HU1_MARK.has(m) ? HU1_MARK.get(m) : 0x20 + (m - 0x300);
}

// GUESS 16: the signs hu-akh-1 leaves out are exactly U+0020, U+00A0, U+002D, U+2010, U+2011;
// one of them WITH a mark is treated as hu-1 treats it (marks included).
const AKH_NOTHING = new Set([0x20, 0xa0, 0x2d, 0x2010, 0x2011]);

function levelsHu(text, akh) {
  const els = parse(toSigns(text, akh), { titled: false, numbers: false, lastMarks: false });
  const L1 = [], L2 = [], L3 = [];
  for (const el of els) {
    if (el.kind === 'sign') {
      // hu-akh-1: gives nothing at any level; it stays in the row of signs, so the signs on its two
      // sides never join into a long letter.
      if (akh && AKH_NOTHING.has(el.base) && el.marks.length === 0) continue;
      if (isDigit(el.base)) L1.push(el.base);
      else if (HU1_SIGN.has(el.base)) L1.push(HU1_SIGN.get(el.base));
      else if (el.base < 0x80) L1.push(0x01);
      else L1.push(...utf8(el.base));
      L2.push(0x02, ...el.marks.map(hu1Mark));
      L3.push(0x02);
      continue;
    }
    L1.push(el.place);
    L2.push(el.hung ? 0x03 : 0x02, ...el.marks.map(hu1Mark));
    if (el.half) {
      // "In a doubled letter the first half gives 05, or 06 if the word's sign there is a capital."
      L3.push(isCapital(el.signs[0].base) ? 0x06 : 0x05);
    } else if (el.long) {
      // GUESS 6: the second half of a doubled letter is judged by its own signs only (the last two of
      // ssz, the last three of ddzs): all small 02, mixed 03, all capital 04.
      const sh = shape(el.signs);
      L3.push(sh === 'small' ? 0x02 : sh === 'capital' ? 0x04 : 0x03);
    } else {
      L3.push(isCapital(el.signs[0].base) ? 0x03 : 0x02);
    }
  }
  return [L1, L2, L3];
}

// ---------------------------------------------------------------- hu-windows-1

function windowsMark(m, base) {
  if (m === M.stroke) return lower(base) === 0x6c ? 0x1d : 0x1c; // "stroke 1D on l and 1C elsewhere"
  return WIN_MARK.has(m) ? WIN_MARK.get(m) : 0x2e + (m - 0x300);
}

function levelsWindows(text) {
  const els = parse(toSigns(text, true), { titled: true, numbers: true, lastMarks: false });
  const L1 = [], L2 = [], L3 = [];
  let places = 0;
  for (const el of els) {
    if (el.kind === 'number') {
      L1.push(0x3e, ...count(el.digits.length + 1), ...el.digits, Math.max(0x01, 0xff - el.zeros));
      L2.push(0x02, 0x02);
      places += 2;
      continue;
    }
    if (el.kind === 'sign') {
      if (WIN_LEVEL3.has(el.base)) {
        // GUESS 13: one of ' - (en dash) (em dash) carrying marks is still that sign, and its marks give
        // nothing. GUESS 14: it stays in the row of signs, so it does break a long letter and a number
        // (s-z is s, z; 1-2 is two numbers), although it gives nothing at levels 1 and 2.
        // GUESS 23: "at most 60,000" is a ceiling put on p (a larger count is taken as 60,000), not a refusal.
        const p = Math.min(places, 60000);
        L3.push(0xff - Math.floor(p / 255), 0xff - (p % 255), WIN_LEVEL3.get(el.base));
        continue;
      }
      // GUESS 10: a digit that carries a mark is not part of a number, and it is "named nowhere",
      // so it falls to the rule "01 if below U+0080".
      if (WIN_SIGN.has(el.base)) L1.push(WIN_SIGN.get(el.base));
      else if (el.base < 0x80) L1.push(0x01);
      else L1.push(...utf8(el.base));
      // GUESS 11: "each place of level 1" is every element of level 1, signs too; a sign whose level 1
      // is several UTF-8 bytes is one place and gives one byte here.
      let b = 0x02;
      for (const m of el.marks) b += windowsMark(m, el.base);
      L2.push(Math.min(0xff, b));
      places += 1;
      continue;
    }
    L1.push(el.place);
    // GUESS 12: the diaeresis or double acute that made the letter is not among "the marks" added here.
    let b = el.hung ? 0x1b : 0x02;
    for (const m of el.marks) b += windowsMark(m, el.signs[el.signs.length - 1].base);
    L2.push(Math.min(0xff, b));
    places += 1; // a doubled long letter is two letters, so two places
  }
  return [L1, L2, L3];
}

// ---------------------------------------------------------------- hu-macos-1

function macMark(m) {
  return MAC_MARK.has(m) ? MAC_MARK.get(m) : 0x20 + (m - 0x300);
}

function levelsMacos(text) {
  const signs = [];
  for (const s of toSigns(text, true)) {
    switch (s.base) {
      case 0x2018: signs.push({ base: 0x27, marks: s.marks, l2: 0x04 }); break;
      case 0x2019: signs.push({ base: 0x27, marks: s.marks, l2: 0x05 }); break;
      case 0x201c: signs.push({ base: 0x22, marks: s.marks, l2: 0x04 }); break;
      case 0x201d: signs.push({ base: 0x22, marks: s.marks, l2: 0x05 }); break;
      case 0x201e: signs.push({ base: 0x22, marks: s.marks, l2: 0x06 }); break;
      case 0xa0: signs.push({ base: 0x20, marks: s.marks, l2: 0x02 }); break;
      case 0x2026:
        // GUESS 15: marks on an ellipsis go to the last of its three full stops.
        signs.push({ base: 0x2e, marks: [], l2: 0x02 }, { base: 0x2e, marks: [], l2: 0x02 }, { base: 0x2e, marks: s.marks, l2: 0x02 });
        break;
      default: signs.push(s);
    }
  }
  const els = parse(signs, { titled: true, numbers: true, lastMarks: true });
  const L1 = [], L2 = [], L3 = [];
  for (const el of els) {
    if (el.kind === 'number') {
      // GUESS 18: "the digits" are their ASCII codes, as hu-windows-1 says in full.
      L1.push(0x3e, ...count(el.digits.length + 1), ...el.digits);
      // GUESS 17: the table gives no level 2 for a number; one 02 for the whole number.
      L2.push(0x02);
      L3.push(...count(el.zeros + 1));
      continue;
    }
    if (el.kind === 'sign') {
      // GUESS 10 again: a digit with a mark is "named nowhere", so 01.
      if (MAC_SIGN.has(el.base)) L1.push(MAC_SIGN.get(el.base));
      else if (el.base < 0x80) L1.push(0x01);
      else L1.push(...utf8(el.base));
      L2.push(el.l2, ...el.marks.map(macMark));
      L3.push(0x02);
      continue;
    }
    L1.push(el.place);
    L2.push(el.hung ? 0x03 : 0x02, ...el.marks.map(macMark));
    if (el.half) {
      const sh = shape(el.run); // ccs 03, Ccs 05, CCS 07 ...
      L3.push(sh === 'small' ? 0x03 : sh === 'title' ? 0x05 : 0x07);
    } else if (el.dbl) {
      L3.push(0x02); // "... then 02"
    } else if (el.long) {
      const sh = shape(el.signs);
      L3.push(sh === 'small' ? 0x02 : sh === 'title' ? 0x04 : 0x06);
    } else {
      L3.push(isCapital(el.signs[0].base) ? 0x04 : 0x02);
    }
  }
  return [L1, L2, L3];
}

// ---------------------------------------------------------------- hu-linux-1

function linuxMark(m) {
  return LINUX_MARK.has(m) ? LINUX_MARK.get(m) : 0x20 + (m - 0x300);
}

function levelsLinux(text) {
  const els = parse(toSigns(text, true), { titled: false, numbers: false, lastMarks: false });
  const L1 = [], L2 = [], L3 = [], L4 = [];
  let skipped = 0;
  for (const el of els) {
    if (el.kind === 'sign') {
      if (LATE_SIGN.has(el.base)) {
        // GUESS 13 again: a late sign with marks is still a late sign; its marks give nothing.
        // GUESS 14 again: it stays in the row of signs, so it breaks a long letter.
        L4.push(...count(1 + skipped), LATE_SIGN.get(el.base));
        skipped = 0;
        continue;
      }
      if (isDigit(el.base)) L1.push(el.base);
      else if (el.base === 0x24) L1.push(0x02);
      else if (el.base === 0xa3) L1.push(0x03);
      else if (el.base === 0x20ac) L1.push(0x04);
      else if (el.base < 0x80) L1.push(0x01);
      else L1.push(...utf8(el.base));
      L2.push(0x02, ...el.marks.map(linuxMark));
      // GUESS 19: a sign that is not a letter counts as "small" at level 3: 02, then 02 per mark.
      L3.push(0x02, ...el.marks.map(() => 0x02));
      // GUESS 20: "count(...) and FF" is the same count(1 + skipped) as for a late sign, and it also
      // starts the counting again. A sign with its marks is one element.
      L4.push(...count(1 + skipped), 0xff);
      skipped = 0;
      continue;
    }
    L1.push(el.place);
    // Level 2: "02; o/u-umlaut 04; long o/u-umlaut 05; a long letter 07, a doubled one 06 07. Then a byte per mark."
    // GUESS 12 again: the mark that made the umlaut letter is used up and gives no byte of its own.
    let b = 0x02;
    if (el.half) b = 0x06;
    else if (el.long) b = 0x07;
    else if (el.letter === '\u00f6' || el.letter === '\u00fc') b = el.hung ? 0x05 : 0x04;
    L2.push(b, ...el.marks.map(linuxMark));
    // Level 3: by the letter's signs. GUESS 22: "the first half of a doubled letter gives its own byte
    // before" = the byte of that one sign (s 02, c 09), then the byte of the long letter's own signs.
    const sc = el.signs.map((s) => (isCapital(s.base) ? 'c' : 's')).join('');
    L3.push(SC.get(sc), ...el.marks.map(() => 0x02));
    // Level 4: "long letters, o/u-umlauts give nothing here and count as skipped".
    // GUESS 20: a doubled long letter is two letters, so two skipped.
    if (el.long || el.letter === '\u00f6' || el.letter === '\u00fc') {
      skipped += 1;
    } else {
      L4.push(...count(1 + skipped), 0xff);
      skipped = 0;
    }
  }
  return [L1, L2, L3, L4];
}

// ---------------------------------------------------------------- the two calls

function check(text, order) {
  if (typeof text !== 'string') throw refuse('argument', 'the text must be a text');
  if (typeof order !== 'string' || !ORDERS.includes(order)) throw refuse('text.order', 'unknown order ' + String(order));
  // GUESS 7: a text with half a surrogate pair has no UTF-8 form (3.1), so it has no key either.
  if (!text.isWellFormed()) throw refuse('text.surrogate', 'half of a surrogate pair');
}

export function levels(text, order = 'hu-1') {
  check(text, order);
  switch (order) {
    case 'hu-1': return levelsHu(text, false);
    case 'hu-akh-1': return levelsHu(text, true);
    case 'hu-windows-1': return levelsWindows(text);
    case 'hu-macos-1': return levelsMacos(text);
    case 'hu-linux-1': return levelsLinux(text);
    default: return []; // codepoint-1: no levels
  }
}

export function sortKey(text, order = 'hu-1') {
  const bytes = [];
  for (const level of levels(text, order)) bytes.push(...level, 0x00);
  bytes.push(...encoder.encode(text));
  return Uint8Array.from(bytes);
}

