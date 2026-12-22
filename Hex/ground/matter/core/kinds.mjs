// What layer 1 knows about each kind: how to read it leniently (what a person wrote → canonical text).
// A kind that is not here comes from a newer version: it is carried unchanged.
import { fail } from './error.mjs';
import { encode as utf8 } from './text.mjs';
import { Typed, checkKind } from './typed.mjs';
import * as time from './time.mjs';
import * as unit from './unit.mjs';
import * as id from './id.mjs';
import * as fingerprint from './fingerprint.mjs';

const READ = { date: time.date, instant: time.instant, local: time.local, zoned: time.zoned, when: time.when, quantity: unit.write, id: id.read, fingerprint: fingerprint.read };
export const names = () => Object.keys(READ);
const known = k => Object.prototype.hasOwnProperty.call(READ, k);

export function typed(kind, text) {
  checkKind(kind);
  if (kind === 'bytes') fail('typed.kind', 'bytes are a value of their own, not a typed text');
  if (typeof text !== 'string') fail('argument', 'expected the text of a typed value');
  utf8(text);
  if (!known(kind) || (kind === 'quantity' && unit.isCanonical(text))) return new Typed(kind, text);
  return new Typed(kind, READ[kind](text));
}
export const isCanonical = (kind, text) => typed(kind, text).text === text;
