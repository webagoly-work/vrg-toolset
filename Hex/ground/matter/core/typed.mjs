import { fail, show } from './error.mjs';

// A typed value is a kind name and its canonical text: a date, an ID, a quantity … It says what a text is.
export class Typed {
  constructor(kind, text) { this.kind = kind; this.text = text; Object.freeze(this); }
  toString() { return this.text; }
  toJSON() { return fail('argument', 'JSON.stringify would lose the kind; use plain.write'); }
}
export const KIND = /^[a-z][a-z0-9-]*$/;
export const checkKind = k => (typeof k === 'string' && KIND.test(k) ? k : fail('typed.kind', `not a kind name: ${show(k)}`));
