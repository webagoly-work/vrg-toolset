// Made-up items, the same ones every time for the same seed.
import { typed } from '../../matter/core/index.mjs';
import { rng } from '../../matter/test/random.mjs';
export { rng };

const STEMS = 'árvíz arviz tűz kör kor kör őr or rajz kábel kabel lámpa alma almás terv tervező house water flood light plan planning garden straße łódź űr ur csatorna csat sziget gyűrű'.split(' ');
const ENDS = ['', '', '', 'ben', 'ök', 'ot', 's', 'ing', '2', 'é'], TYPES = ['idea', 'ask', 'commit', 'file'], TAGS = ['core', 'made', 'háttér', 'Terv munka'], KINDS = ['link', 'part-of', 'caused'];
const two = n => String(n).padStart(2, '0');
export const word = (r, extra = 0) => {                                                    // extra: so many more invented words, for a large and varied text
  let w = extra && r.below(3) ? invented(r.below(extra)) : r.pick(STEMS) + r.pick(ENDS);
  if (!r.below(6)) w = w[0].toUpperCase() + w.slice(1);
  return r.below(12) ? w : w.normalize('NFD');
};
const invented = n => { let s = ''; for (let k = n + 40; k > 0; k = Math.floor(k / 60)) s += 'bcdfgklmnprst'[k % 12] + 'aáeéi'[k % 5]; return s; };
const text = (r, n, extra) => Array.from({ length: n }, () => word(r, extra)).join(r.pick([' ', ', ', '-', '\n']));
export const day = r => typed('date', `20${two(20 + r.below(7))}-${two(1 + r.below(12))}-${two(1 + r.below(28))}`);
export const idOf = n => 'made-up-' + n;
export function made(r, n, count, { long = 6, extra = 0 } = {}) {
  const fields = { title: text(r, 1 + r.below(4), extra) };
  if (r.below(4)) fields.price = r.below(5) ? r.below(100) : [r.below(100), r.below(100)];
  if (r.below(3)) fields.day = day(r);
  if (!r.below(3)) fields.place = text(r, 1 + r.below(2), extra);
  if (!r.below(9)) fields.price = 'nem tudni';
  if (!r.below(9)) fields.place = null;
  return {
    id: idOf(n), type: r.pick(TYPES), fields, text: text(r, r.below(2 * long), extra), tags: TAGS.filter(() => !r.below(3)),
    links: Array.from({ length: r.below(3) }, () => ({ to: idOf(r.below(count + 3)), kind: r.pick(KINDS) })),
  };
}
export function condition(r, count, depth = 0) {
  const some = f => (r.below(3) ? f() : [f(), f()]);
  switch (r.below(depth > 2 ? 9 : 14)) {
    case 0: case 1: case 2: { const w = word(r); return { words: r.below(2) ? w.slice(0, 1 + r.below(w.length)).normalize('NFC') : w + ' ' + word(r), ...(r.below(4) ? {} : { whole: true }) }; }
    case 3: return { field: 'price', from: r.below(60), [r.pick(['to', 'below'])]: 40 + r.below(60) };
    case 4: return { field: 'day', [r.pick(['from', 'to', 'above', 'below', 'is'])]: day(r) };
    case 5: return r.below(2) ? { field: r.pick(['price', 'day', 'place']), exists: r.below(2) === 1 } : { field: r.pick(['title', 'place']), [r.pick(['begins', 'contains'])]: word(r).slice(0, 3) };
    case 6: return r.below(2) ? { type: some(() => r.pick(TYPES)) } : { field: 'price', oneOf: [r.below(100), r.below(100), 'nem tudni'] };
    case 7: return { tag: some(() => r.pick(TAGS)) };
    case 8: return { near: some(() => idOf(r.below(count))), steps: r.below(4), along: r.pick(['both', 'in', 'out']), ...(r.below(2) ? {} : { kinds: some(() => r.pick(KINDS)) }) };
    case 9: case 10: return { and: [condition(r, count, depth + 1), condition(r, count, depth + 1)] };
    case 11: case 12: return { or: [condition(r, count, depth + 1), condition(r, count, depth + 1)] };
    default: return { not: condition(r, count, depth + 1) };
  }
}
