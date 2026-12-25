// What layer 1 knows about each kind: how to read it leniently (what a person wrote → canonical text).
// READ is closed: version 1's kinds and no others. A kind that is not here is carried unchanged, for ever. A later version that learns a new
// kind puts its name in LATER and its functions in a module of their own; typed() still passes its texts as they are, right or wrong,
// because version 1 may have stored them. SPEC §7.1.
import { fail } from './error.mjs';
import { encode as utf8 } from './text.mjs';
import { Typed, checkKind } from './typed.mjs';
import * as time from './time.mjs';
import * as unit from './unit.mjs';
import * as id from './id.mjs';
import * as fingerprint from './fingerprint.mjs';

const READ = { date: time.date, instant: time.instant, local: time.local, zoned: time.zoned, when: time.when, quantity: unit.write, id: id.read, fingerprint: fingerprint.read };
const LATER = [];
export const names = () => [...Object.keys(READ), ...LATER];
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
