// May this task start now? A limit only holds back tasks that have not started; it never interrupts one.
import { fail } from './error.mjs';

export const LIMITS = { atOnce: 2, battery: 20, memory: 200000000 };          // tasks; per cent; bytes always left free
export function limits(own = {}) {
  const l = { ...LIMITS, ...own }, ok = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;
  if (Object.keys(l).length !== 3 || !ok(l.atOnce, 1, 1000) || !ok(l.battery, 0, 100) || !ok(l.memory, 0, Number.MAX_SAFE_INTEGER)) fail('argument', 'limits are { atOnce, battery, memory }, whole numbers');
  return l;
}
export function reading(b) {                                                   // a reading that makes no sense counts as unknown
  const o = typeof b === 'object' && b !== null ? b : {}, num = (v, max) => (typeof v === 'number' && v >= 0 && v <= max ? v : null);
  return { power: o.power === 'mains' || o.power === 'battery' ? o.power : 'unknown', battery: num(o.battery, 100), memory: num(o.memory, Number.MAX_VALUE) };
}
// running: the tasks running now. What they said they need is taken off the free memory, because they may not have used it yet.
export function holds(task, b, l, running) {
  const out = [];
  if (running.length >= l.atOnce) out.push('limit.at-once');
  if (task.needs.power === 'mains' && b.power !== 'mains') out.push(b.power === 'unknown' ? 'power.unknown' : 'power.not-on-mains');
  if (task.needs.power === 'normal' && b.power !== 'mains' && b.battery !== null && b.battery < l.battery) out.push('power.battery-low');
  if (b.memory === null) { if (task.needs.memory > 0) out.push('memory.unknown'); }
  else if (b.memory - running.reduce((n, t) => n + t.needs.memory, 0) - task.needs.memory < l.memory) out.push('memory.low');
  return out;
}
