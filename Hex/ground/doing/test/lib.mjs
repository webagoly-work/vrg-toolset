// A computer to test on: its disk outlives a crash, its clock moves only when told, and it can die at any chosen moment.
import today from '../../matter/host/today.mjs';
import { open } from '../core/index.mjs';

export const T0 = Date.parse('2026-12-23T09:00:00Z');
export class Computer {
  constructor() { this.disk = new Map(); this.ms = T0; this.reading = { power: 'mains', battery: null, memory: 8e9 }; this.life(); }
  // Dies at the n-th moment of this life. A moment is: before a save, after a save, before or after what a step does to the world.
  life(n = Infinity) { this.left = n; this.moments = 0; this.dead = new Promise(r => { this.die = r; }); this.isDead = false; }
  async moment() {
    this.moments++;
    if (this.isDead || --this.left <= 0) { this.isDead = true; this.die('dead'); await new Promise(() => {}); }
  }
  host() {
    return {
      randomBytes: today.randomBytes, zoneOffset: today.zoneOffset, now: () => this.ms,
      list: async () => [...this.disk],
      put: async (key, text) => { await this.moment(); this.disk.set(key, text); await this.moment(); },
      budget: () => this.reading,
    };
  }
  open(kinds, limits) { return open(this.host(), kinds, limits); }
  at(text) { this.ms = Date.parse(text); }
}
// Counts up to input.n, one step each; every step waits for the test when `gate` is given.
export const counter = (repeatable = true, seen = [], gate) => ({
  repeatable,
  async step({ input, checkpoint, step }) { seen.push(step); if (gate) await gate(); const n = (checkpoint || 0) + 1; return n >= input.n ? { done: n } : { next: n }; },
});
export function door() { let open; const p = new Promise(r => { open = r; }); return { p, open }; }
export const turnOver = () => new Promise(r => setImmediate(r));
export const code = c => e => e.code === c;
