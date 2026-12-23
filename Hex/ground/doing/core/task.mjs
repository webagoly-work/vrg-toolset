// The task record, its states, and the steps allowed between them. Records are never changed in place: each change makes a new one.
import { plain, time, typed, Typed } from '../../matter/core/index.mjs';
import { fail } from './error.mjs';

export const FORMAT = 'hex-task', VERSION = 1;
export const STEPS = {
  waiting: ['running', 'paused', 'stopped'],
  running: ['waiting', 'paused', 'done', 'failed', 'stopped'],
  paused: ['waiting', 'done', 'stopped'],                                      // to done: a person says the last step had run
  failed: ['waiting', 'done', 'stopped'],
  stopped: ['waiting', 'done'],                                                // given up, but its checkpoint is kept
  done: [],
};
export const OPEN = ['waiting', 'running', 'paused'];
export function allow(from, to) { if (from !== to && !STEPS[from].includes(to)) fail('task.step', `${from} → ${to} is not allowed`); }

export const copy = v => plain.read(plain.write(v));                           // also refuses what is not a value
export const isMap = v => typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Typed) && !(v instanceof Uint8Array);
const whole = (v, min) => Number.isSafeInteger(v) && v >= min;
const is = (v, kind) => v instanceof Typed && v.kind === kind;
const orNull = (v, f) => v === null || f(v);
const POWER = ['any', 'normal', 'mains'];
export const idOf = v => typed('id', v instanceof Typed ? v.text : v);

// What a caller may ask for; the same for a task and for a schedule.
export function wish({ kind, input = null, priority = 0, needs = {} }) {
  if (typeof kind !== 'string' || !kind) fail('argument', 'a task needs the name of its kind');
  if (!Number.isSafeInteger(priority)) fail('argument', 'a priority is a whole number; higher goes first');
  if (!isMap(needs)) fail('argument', 'needs is { power, memory }');
  const { power = 'normal', memory = 0, ...other } = needs;
  if (!POWER.includes(power) || !whole(memory, 0) || Object.keys(other).length) fail('argument', 'needs is { power: any, normal or mains; memory: bytes }');
  return { kind, input, priority, needs: { power, memory } };
}
export const make = (wished, { id, after, place, at, schedule = null, due = null, covers = null }) => ({
  format: FORMAT, version: VERSION, id, ...wished, after, place, state: 'waiting', wanted: null,
  step: 0, checkpoint: null, unsure: null, result: null, error: null, schedule, due, covers, made: at, changed: at,
});

const FIELDS = {
  id: v => is(v, 'id'), kind: v => typeof v === 'string' && v !== '', input: v => v !== undefined, priority: Number.isSafeInteger,
  needs: v => isMap(v) && POWER.includes(v.power) && whole(v.memory, 0), after: v => Array.isArray(v) && v.every(x => is(x, 'id')), place: v => whole(v, 1),
  state: v => typeof v === 'string' && Object.keys(STEPS).includes(v), wanted: v => v === null || v === 'pause' || v === 'stop',
  step: v => whole(v, 0), checkpoint: v => v !== undefined, unsure: v => orNull(v, x => isMap(x) && whole(x.step, 0) && is(x.since, 'instant')), result: v => v !== undefined,
  error: v => orNull(v, x => isMap(x) && typeof x.code === 'string' && typeof x.detail === 'string'),
  schedule: v => orNull(v, x => is(x, 'id')), due: v => orNull(v, x => is(x, 'instant')), covers: v => orNull(v, x => whole(x, 1)),
  made: v => is(v, 'instant'), changed: v => is(v, 'instant'),
};
// Reads a saved record. Fields it does not know are kept, so they are written back unchanged.
export function readRecord(text, format, version, fields) {
  const r = plain.read(text);
  if (!isMap(r) || r.format !== format || r.version !== version) fail('record.format', `expected ${format} version ${version}`);
  for (const [k, ok] of Object.entries(fields)) if (!ok(r[k])) fail('record.broken', `the field ${k}`);
  return r;
}
export function read(text) {
  const r = readRecord(text, FORMAT, VERSION, FIELDS);
  if (r.unsure && r.state === 'waiting') fail('record.broken', 'a waiting task cannot have an open question');
  return r;
}

// Would `id` waiting for `after` close a circle? tasks: Map from ID text to record.
export function closesCircle(tasks, id, after) {
  const seen = new Set(), look = after.map(x => x.text);
  while (look.length) {
    const x = look.pop();
    if (x === id) return true;
    if (seen.has(x)) continue;
    seen.add(x); const t = tasks.get(x); if (t) for (const y of t.after) look.push(y.text);
  }
  return false;
}
export const stamp = host => typed('instant', time.now(host));
