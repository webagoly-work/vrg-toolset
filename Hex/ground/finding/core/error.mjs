// Every refusal in layer 8 is a FindingError with a code from this list. `at` says where in the query or the item, `hint` what to do about it.
export const CODES = {
  'argument': 'The function was given a kind of thing it does not take. This is a mistake in the calling program.',
  'item.shape': 'An item is { id, type, fields, text, links, tags }; only id and type must be there. See core/item.mjs.',
  'item.value': 'A field holds a yes or no, a number, text, a typed value of layer 1, bytes, or a list of these. null means empty. Flatten a map before it gets here.',
  'item.text': 'The text holds half of a two-part character. It was probably cut in the middle.',
  'item.unknown': 'There is no item with this ID here. It may have been removed, or not added yet.',
  'query.format': 'A query opens with "format": "hex-query" and "version": 1. A newer version needs a newer program.',
  'query.unknown': 'The query has a part this version does not know. It is refused, because leaving it out would give a wrong answer.',
  'query.condition': 'A condition is one of: words, field, type, tag, id, near, and, or, not.',
  'query.value': 'The value does not fit the question. Dates and times are typed values: in JSON {"$date":"2026-12-23"}.',
  'query.words': 'Give at least one word with a letter or a digit in it. To find everything, leave the condition out.',
  'query.depth': 'Conditions may be nested at most 64 deep.',
  'position.form': 'A position is what since() or find() gave back, unchanged.',
  'position.ahead': 'This position is later than anything that happened here, so it does not belong to this index.',
};
export class FindingError extends Error {
  constructor(code, detail, at) {
    super(at ? `${at}: ${detail}` : detail);
    this.name = 'FindingError'; this.code = code; this.hint = CODES[code] || '';
    if (at) this.at = at;
  }
}
export const fail = (code, detail, at) => { throw new FindingError(code, detail, at); };
export const show = x => { const s = typeof x === 'string' ? JSON.stringify(x) : Array.isArray(x) ? 'a list' : String(x); return s.length > 60 ? s.slice(0, 57) + '…' : s; };
export const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
