// Every refusal in layer 1 is a MatterError with a code from this list. The code is part of the specification (the
// vectors compare it); the wording is not. `hint` says what to do about it.
export const CODES = {
  'argument': 'The function was given a kind of thing it does not take. This is a mistake in the calling program.',
  'bytes.hex': 'Hex text is pairs of the characters 0-9 and a-f, with nothing between them.',
  'text.utf8': 'These bytes are not UTF-8 text. The file may be in an older encoding (Windows-1250 is common for Hungarian) or be damaged.',
  'text.surrogate': 'The text holds half of a two-part character, so it cannot be written as UTF-8. It was probably cut in the middle.',
  'text.order': 'There is no sorting order with this name. text.orders lists them. Without a name it is hu-1.',
  'number.text': 'Write a number with digits, an optional minus and an optional decimal point: 1234.5. No spaces, no thousands separator, no decimal comma.',
  'number.float': 'A fraction arrived as a binary floating-point number, which cannot hold most decimals exactly. Pass it as text, or call fromDouble on purpose.',
  'number.too-long': 'The exact result needs more than 34 digits. Round one of the inputs, or round on purpose.',
  'number.range': 'The number is too large or too small (the limit is 400 places on either side of the point).',
  'number.zero-division': 'Dividing by zero has no answer.',
  'number.inexact': 'The result has no exact decimal form. Say what to round to (a step such as 0.01) and how (a mode).',
  'number.mode': 'The rounding mode is one of: half-away, half-even, down, up, floor, ceiling.',
  'number.step': 'The rounding step is a number above zero, such as 0.01 or 5.',
  'unit.text': 'Write a quantity as a number, a space and a unit: 2.5 mm2.',
  'unit.unknown': 'This unit is not in the table. Codes are case-sensitive: mW is a thousandth of a watt, MW a million watts.',
  'unit.kind': 'These units measure different things, so one cannot become the other. W, V.A and var are different on purpose.',
  'unit.offset': 'Temperatures on a scale with its own zero cannot be added or multiplied. Convert to K first.',
  'time.date': 'Write a date as year-month-day, 2026-12-22, and make sure the day exists. Years run from 0000 to 9999.',
  'time.instant': 'Write an instant as 2026-12-22T10:46:00Z, or with an offset: 2026-12-22T11:46:00+01:00.',
  'time.leap-second': 'Second 60 is a leap second. It has no place on this time scale; use second 59 or the next minute.',
  'time.local': 'Write a local time as 2026-12-22T10:46:00, without an offset.',
  'time.zoned': 'Write a time in a zone as 2026-12-22T10:46:00+01:00[Europe/Budapest].',
  'time.zone': 'This time zone name is not known here. Names look like Europe/Budapest and are case-sensitive.',
  'time.offset': 'This zone was not a whole number of minutes from UTC at that time (common before about 1900), which the text form cannot write.',
  'time.gap': 'This local time does not exist: the clocks were put forward over it. Choose "earlier" or "later".',
  'time.overlap': 'This local time happened twice: the clocks were put back. Choose "earlier" or "later".',
  'time.when': 'Write an uncertain date as 1978, 1978-05, 197X, 1978~ (about), 1978? (doubtful), 1978% (both) or 1978/1981; .. is an open end.',
  'time.range': 'The result falls outside the years 0000 to 9999.',
  'id.length': 'An ID has 20 characters, usually in five groups of four.',
  'id.character': 'An ID uses digits and capital letters without I, L, O and U.',
  'id.check': 'The check character does not fit: one character was mistyped or two were swapped.',
  'id.nil': 'An ID of only zeros is never given out. It usually means an empty or broken field.',
  'fingerprint.text': 'A fingerprint is a method, a colon and hex: sha-256:9f86d0…',
  'fingerprint.unknown-algorithm': 'This program does not know that fingerprint method, so it cannot say whether the content matches.',
  'value.kind': 'This cannot be part of a value. Allowed: null, true, false, numbers, text, bytes, lists, maps with text keys, and typed values.',
  'value.depth': 'Lists and maps may be nested at most 64 deep.',
  'value.cut-short': 'The bytes end in the middle of a value. The file is probably incomplete.',
  'value.trailing': 'There are bytes left after the value ended.',
  'value.not-canonical': 'The bytes say something readable, but not in the one permitted way, so their fingerprint would be wrong.',
  'value.unsupported': 'The bytes use a CBOR feature that layer 1 leaves out, such as floating point.',
  'typed.kind': 'A kind name is a small letter followed by small letters, digits or hyphens.',
  'plain.text': 'This is not valid JSON text.',
  'plain.duplicate': 'The same key occurs twice in one map, so one of the two values would be lost.',
  'plain.dollar': 'Keys that begin with $ mark typed values. For an ordinary key, write the $ twice.',
  'host.missing': 'The system underneath does not offer something layer 1 needs.',
  'host.random': 'The system gave no usable random bytes. IDs made now could clash, so none was made.',
  'host.clock': 'The system clock gave no usable time.',
};

export class MatterError extends Error {
  constructor(code, detail, at) {
    super(detail);
    this.name = 'MatterError'; this.code = code; this.hint = CODES[code] || '';
    if (at !== undefined) this.at = at;                                  // where in the input: a position from 0
  }
}
export const fail = (code, detail, at) => { throw new MatterError(code, detail, at); };
export const show = x => { const s = typeof x === 'string' ? JSON.stringify(x) : String(x); return s.length > 60 ? s.slice(0, 57) + '…' : s; };
