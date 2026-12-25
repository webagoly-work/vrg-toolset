// "What changed since": every change gets the next number. The caller keeps a position and later asks for what came after it.
// The numbers belong to one life of the index. An index that was built again has another life and says so (whole: true), because it
// cannot know what was removed before it began.
import { value } from '../../matter/core/index.mjs';
import { fail } from './error.mjs';

const FORMAT = 'hex-position';
export class Changes {
  constructor(life) { this.life = life; this.n = 0; this.last = new Map(); }               // last: id → { n: its newest change, turns: when it came, went, came … }; the oldest change first
  note(id, turned) {
    const e = this.last.get(id) || { n: 0, turns: [] };
    e.n = ++this.n; if (turned) e.turns.push(e.n);
    this.last.delete(id); this.last.set(id, e);
  }
  position() { return { format: FORMAT, version: 1, life: this.life, at: this.n }; }
  // → { whole, changes: [{ id, how: 'added' | 'changed' | 'removed' }], position }, one line for each item, in the order of the newest change.
  // whole: true means: forget what you had, this is everything.
  since(p) {
    if (p !== undefined && !(value.isMap(p) && p.format === FORMAT && p.version === 1 && typeof p.life === 'string' && Number.isSafeInteger(p.at) && p.at >= 0)) fail('position.form', 'not a position');
    const whole = !p || p.life !== this.life, from = whole ? 0 : p.at, changes = [];
    if (from > this.n) fail('position.ahead', `position ${from}, but there were only ${this.n} changes`);
    for (const [id, { n, turns }] of this.last) {
      if (n <= from) continue;
      const before = turns.filter(t => t <= from).length % 2 === 1, now = turns.length % 2 === 1;      // an odd number of turns: it is there
      if (before || now) changes.push({ id, how: !before ? 'added' : now ? 'changed' : 'removed' });
    }
    return { whole, changes, position: this.position() };
  }
}
