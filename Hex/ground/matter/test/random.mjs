// Repeatable "random" values (mulberry32), and a program that runs the same in every engine and returns what it saw.
import * as M from '../core/index.mjs';

export function rng(seed) {
  let a = seed >>> 0;
  const next = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; };
  const below = n => next() % n;
  return { next, below, pick: list => list[below(list.length)], bytes: n => Uint8Array.from({ length: n }, () => below(256)), digits: n => Array.from({ length: n }, () => below(10)).join('') };
}
const CHARS = [...'aáeéioóöőuúüűszdgycnltAÁSZŐÜ019 -,."\\/$%', 'e\u0301', '\u0000', '\n', '\u007f', '\u00a0', '€', 'Ж', '水', '😀', '\ufeff', '\uffff'];
export const text = (r, max = 12) => Array.from({ length: r.below(max + 1) }, () => r.pick(CHARS)).join('');
export const number = (r, digits = 34, places = 40) => `${r.below(2) ? '-' : ''}${1 + r.below(9)}${r.digits(r.below(digits))}e${r.below(2 * places) - places}`;
const two = n => String(n).padStart(2, '0');
export const date = r => `${String(r.below(10000)).padStart(4, '0')}-${two(1 + r.below(12))}-${two(1 + r.below(28))}`;
export const instant = r => M.time.instant(`${String(1 + r.below(9998)).padStart(4, '0')}${date(r).slice(4)}T${two(r.below(24))}:${two(r.below(60))}:${two(r.below(60))}.${r.digits(1 + r.below(9))}Z`);
export function value(r, depth = 0) {
  switch (r.below(depth > 4 ? 11 : 13)) {
    case 0: return null;
    case 1: return r.below(2) === 1;
    case 2: return r.below(2000) - 1000;
    case 3: case 4: return M.number.of(number(r));
    case 5: case 6: return text(r);
    case 7: return r.bytes(r.below(40));
    case 8: return M.typed('date', date(r));
    case 9: return M.typed('instant', instant(r));
    case 10: return r.below(2) ? M.typed('quantity', `${M.number.write(number(r, 6, 6))} ${r.pick(['mm2', 'V.A', 'HUF', 'parsec', '%'])}`) : M.typed('id', M.id.make({ randomBytes: n => r.bytes(n) }));
    case 11: return Array.from({ length: r.below(6) }, () => value(r, depth + 1));
    default: { const m = {}; for (let i = r.below(6); i > 0; i--) m[text(r, 5)] = value(r, depth + 1); return m; }
  }
}
// Everything the seed leads to, squeezed into one fingerprint. Equal in two engines means equal answers all the way.
export function program(seed, rounds) {
  const r = rng(seed), seen = M.fingerprint.begin(), note = x => seen.add(M.text.encode(String(x) + '\n'));
  const attempt = f => { try { note(f()); } catch (e) { if (!(e instanceof M.MatterError)) throw e; note(e.code); } };
  for (let i = 0; i < rounds; i++) {
    const v = value(r), b = M.value.encode(v), x = number(r, 20, 20), y = number(r, 20, 20), step = `1e${r.below(30) - 15}`;
    seen.add(b); note(M.plain.write(v, { indent: r.below(4) }));
    for (const f of [M.number.add, M.number.subtract, M.number.multiply, M.number.divide]) attempt(() => f(x, y));
    attempt(() => M.number.divide(x, y, step, r.pick(M.number.MODES)));
    attempt(() => M.number.fromDouble(r.next() / (1 + r.next())));
    attempt(() => M.bytes.toHex(M.text.sortKey(text(r, 20))));
    attempt(() => M.text.decode(r.bytes(r.below(6))));
    attempt(() => M.time.addDays(date(r), r.below(100000) - 50000));
    attempt(() => M.time.secondsBetween(instant(r), instant(r)));
    attempt(() => M.unit.write(M.unit.convert(`${M.number.write(number(r, 8, 4))} ${r.pick(['m', 'min', 'Cel', 'kW.h'])}`, r.pick(['mm', '[in_i]', 'h', '[degF]', 'MJ']))));
    const cut = b.slice(); cut[r.below(cut.length)] ^= 1 << r.below(8); attempt(() => M.plain.write(M.value.decode(cut)));
  }
  return seen.end();
}
