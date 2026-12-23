// The engine: keeps the records, picks what may start, runs it step by step, and saves before it goes on.
// It has no timer. The host calls wake() at the moment nextAt() names, and whenever its power or memory changed.
import { id as ids, plain, typed } from '../../matter/core/index.mjs';
import { DoingError, fail } from './error.mjs';
import { check } from './needs.mjs';
import * as T from './task.mjs';
import * as S from './schedule.mjs';
import { holds, limits, reading } from './limits.mjs';

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const byPlace = (a, b) => b.priority - a.priority || a.place - b.place;
const DAY = 86400;

// What a step threw, as text that can be saved: at most 500 characters, no half characters.
function errorOf(e) {
  let code = 'step.error', detail = 'unknown';
  try { if (e && typeof e.code === 'string') code = e.code; detail = String(e && e.message !== undefined ? e.message : e); } catch { /* keep the defaults */ }
  const clean = s => Array.from(s).slice(0, 500).map(c => (c.length === 1 && c >= '\ud800' && c <= '\udfff' ? '?' : c)).join('');
  return { code: clean(code), detail: clean(detail) };
}

function kindsOf(given) {
  const kinds = Object.create(null);
  for (const [name, k] of Object.entries(given || {})) {
    if (!k || typeof k.step !== 'function' || !['boolean', 'function'].includes(typeof k.repeatable)) fail('kind.declare', `the kind ${name}`);
    kinds[name] = k;
  }
  return kinds;
}

export async function open(host, kinds, own) {
  const engine = new Engine(check(host), kindsOf(kinds), limits(own));
  await engine.load();
  return engine;
}

class Engine {
  constructor(host, kinds, l) {
    this.host = host; this.kinds = kinds; this.limits = l;
    this.tasks = new Map(); this.schedules = new Map();                        // ID text → record, always exactly what is saved
    this.unread = [];                                                          // [{ key, code, detail }]: records this program cannot read; never written over
    this.jobs = new Set(); this.line = Promise.resolve(); this.place = 0; this.broken = null; this.closing = false;
  }

  // ---- saving
  // All changes go through one line, one after the other, so none is worked out from a record that is about to change.
  inLine(work) {
    const p = this.line.then(() => { if (this.broken) throw this.broken; return work(); });
    this.line = p.catch(() => {});
    return p;
  }
  async save(key, map, record) {
    const text = plain.write(record, { indent: 2 });
    try { await this.host.put(key, text); } catch (e) { this.broken = new DoingError('store.failed', `${key}: ${errorOf(e).detail}`); throw this.broken; }
    const saved = Object.freeze(plain.read(text));
    map.set(record.id.text, saved);
    return saved;
  }
  async change(id, edit) {                                                     // only inside the line
    const old = this.need(id), now = edit(old);
    if (now === old) return old;
    T.allow(old.state, now.state);
    return this.save(`task-${old.id.text}`, this.tasks, { ...now, changed: T.stamp(this.host) });
  }
  changeSchedule(s, edit) { return this.save(`schedule-${s.id.text}`, this.schedules, { ...s, ...edit }); }

  async load() {
    for (const [key, text] of await this.host.list()) {
      const [map, read] = key.startsWith('task-') ? [this.tasks, T.read] : key.startsWith('schedule-') ? [this.schedules, t => S.read(this.host, t)] : [];
      try {
        if (!map) fail('record.format', 'neither a task nor a schedule');
        const r = read(text);
        if (key.slice(key.indexOf('-') + 1) !== r.id.text) fail('record.broken', 'the ID is not the one it was saved under');
        map.set(r.id.text, Object.freeze(r));
        if (map === this.tasks) this.place = Math.max(this.place, r.place);
      } catch (e) { this.unread.push({ key, ...errorOf(e) }); }
    }
    // A task saved as running was cut off. With an open mark its last step may have run: that is for a person.
    for (const t of [...this.tasks.values()]) if (t.state === 'running') {
      await this.inLine(() => this.change(t.id, r => (r.wanted ? settle(r) : { ...r, state: r.unsure ? 'paused' : 'waiting' })));
    }
  }

  // ---- looking
  need(id) { const key = T.idOf(id).text; return this.tasks.get(key) || fail('task.unknown', key); }
  task(id) { return this.need(id); }
  schedule(id) { const key = T.idOf(id).text; return this.schedules.get(key) || fail('schedule.unknown', key); }
  list(state) { return [...this.tasks.values()].filter(t => !state || t.state === state).sort(byPlace); }
  questions() { return this.list().filter(t => t.unsure && t.state !== 'running'); }
  running() { return this.list('running'); }

  // Why a waiting task has not started: a list of { code, id? }; empty when it can start.
  blocks(t) {
    const out = [];
    if (!this.kinds[t.kind]) out.push({ code: 'kind.unknown' });
    for (const a of t.after) {
      const d = this.tasks.get(a.text);
      if (!d) out.push({ code: 'after.missing', id: a.text });
      else if (d.state !== 'done') out.push({ code: T.OPEN.includes(d.state) ? 'after.open' : `after.${d.state}`, id: a.text });
    }
    return out;
  }
  async budget() { try { return reading(await this.host.budget()); } catch { return null; } }
  async why(id) {
    const b = await this.budget(), t = this.need(id);
    if (t.state !== 'waiting') return [];
    const circle = T.closesCircle(this.tasks, t.id.text, t.after) ? [{ code: 'task.cycle' }] : [];   // only from a damaged or foreign store
    return [...this.blocks(t), ...circle, ...(b ? holds(t, b, this.limits, this.running()) : ['budget.failed']).map(code => ({ code }))];
  }

  // ---- asking
  live() { if (this.closing) fail('closed', 'the engine was closed'); }
  // The caller may bring the ID, so that adding again after a crash cannot make a second task.
  async add(asked) {
    this.live();
    const w = T.wish(asked), input = T.copy(w.input), after = this.afters(asked.after || []);
    if (!this.kinds[w.kind]) fail('kind.unknown', w.kind);
    const id = asked.id === undefined ? typed('id', ids.make(this.host)) : T.idOf(asked.id);
    return this.inLine(() => {
      for (const a of after) this.need(a);
      return this.create({ ...w, input }, { id, after });
    });
  }
  afters(list) {
    if (!Array.isArray(list)) fail('argument', 'after is a list of IDs');
    return [...new Set(list.map(x => T.idOf(x).text))].map(T.idOf);
  }
  create(w, more) {
    const key = more.id.text;
    if (this.tasks.has(key) || this.unread.some(u => u.key === `task-${key}`)) fail('task.exists', key);
    return this.save(`task-${key}`, this.tasks, T.make(w, { ...more, place: ++this.place, at: T.stamp(this.host) }));
  }
  async waitFor(id, list) {                                                    // replaces what the task waits for
    this.live();
    const after = this.afters(list);
    return this.inLine(() => this.change(id, t => {
      if (t.state !== 'waiting' && t.state !== 'paused') fail('task.step', `a task that is ${t.state} no longer waits for others`);
      for (const a of after) this.need(a);
      if (T.closesCircle(this.tasks, t.id.text, after)) fail('task.cycle', t.id.text);
      return { ...t, after };
    }));
  }
  async rank(id, priority) {
    this.live();
    if (!Number.isSafeInteger(priority)) fail('argument', 'a priority is a whole number');
    return this.inLine(() => this.change(id, t => ({ ...t, priority })));
  }
  // A running task stops at the end of its step; the wish is saved at once, so a crash does not lose it.
  pause(id) { return this.ask(id, 'pause'); }
  stop(id) { return this.ask(id, 'stop'); }
  async ask(id, wanted) {
    this.live();
    return this.inLine(() => this.change(id, t => (t.state === 'running' ? { ...t, wanted } : settle({ ...t, wanted }))));
  }
  // Goes on from the last checkpoint: a task that was paused, stopped or failed.
  async resume(id) {
    this.live();
    return this.inLine(() => this.change(id, t => {
      if (t.state === 'running' && t.wanted) return { ...t, wanted: null };
      if (t.state === 'running' || t.state === 'waiting') return t;
      if (t.unsure) fail('task.question', `step ${t.unsure.step + 1} of ${t.id.text}`);
      return { ...t, state: 'waiting', error: null };
    }));
  }
  // The person looked: answer(id, 'again'), or answer(id, 'ran', { next: checkpoint }) or answer(id, 'ran', { done: result }).
  async answer(id, said, outcome) {
    this.live();
    const o = said === 'ran' ? outcomeOf(outcome) : said === 'again' && outcome === undefined ? null : fail('argument', 'answer "again", or "ran" with an outcome');
    return this.inLine(() => this.change(id, t => {
      if (!t.unsure || t.state === 'running') fail('task.no-question', t.id.text);
      return o ? advance(t, o, 'waiting') : { ...t, state: 'waiting', unsure: null, error: null };
    }));
  }

  async addSchedule(asked) {
    this.live();
    const w = T.wish(asked), input = T.copy(w.input), rule = S.rule(this.host, asked.rule), { missed = 'one', grace = S.GRACE } = asked;
    if (!this.kinds[w.kind]) fail('kind.unknown', w.kind);
    if (!S.MISSED.includes(missed) || !Number.isSafeInteger(grace) || grace < 0) fail('argument', 'missed is one or skip; grace is whole seconds');
    const now = T.stamp(this.host);
    if (!S.next(this.host, rule, now)) fail('schedule.past', rule.once.text);
    const id = typed('id', ids.make(this.host));
    return this.inLine(() => this.save(`schedule-${id.text}`, this.schedules, { format: S.FORMAT, version: S.VERSION, id, ...w, input, rule, missed, grace, on: true, passed: now, last: null, skipped: 0, made: now }));
  }
  // Switched off on purpose is not missed: when it is switched on again it counts from now.
  async switchSchedule(id, on) {
    this.live();
    if (typeof on !== 'boolean') fail('argument', 'on is true or false');
    return this.inLine(() => {
      const s = this.schedule(id), now = T.stamp(this.host);
      if (s.on === on) return s;
      if (on && !S.next(this.host, s.rule, now)) fail('schedule.past', s.id.text);
      return this.changeSchedule(s, on ? { on, passed: now } : { on });
    });
  }
  // A schedule waits while its last run is open, so runs of one schedule never overlap or pile up.
  isHeld(s) { const t = s.last && this.tasks.get(s.last.text); return !!t && T.OPEN.includes(t.state); }
  nextAt() {
    const all = [...this.schedules.values()].filter(s => s.on && !this.isHeld(s)).map(s => S.next(this.host, s.rule, s.passed)).filter(Boolean);
    return all.length ? all.reduce((a, b) => (S.before(b, a) ? b : a)) : null;
  }

  async runSchedules() {
    const now = T.stamp(this.host);
    for (let s of [...this.schedules.values()]) {
      if (!s.on) continue;
      // The clock once stood more than a day ahead and was put right: without this the schedule would be silent until then.
      if (S.before(S.later(now, DAY), s.passed)) s = await this.changeSchedule(s, { passed: now });
      while (s.on && !this.isHeld(s)) {
        const first = S.next(this.host, s.rule, s.passed);
        if (!first || S.before(now, first)) break;
        // The run's ID comes from its first due moment. Cut off between the two saves, the next try finds the task and only moves on.
        const id = typed('id', ids.derive('hex/doing/run', `${s.id.text} ${first.text}`)), there = this.tasks.get(id.text) || this.unread.find(u => u.key === `task-${id.text}`), off = s.rule.once ? { on: false } : {};
        if (there) { s = await this.changeSchedule(s, { passed: there.due && !S.before(now, there.due) ? there.due : first, last: id, ...off }); continue; }
        const { due, covers } = S.latest(this.host, s.rule, first, now), late = s.missed === 'skip' && S.before(S.later(due, s.grace), now);
        if (!late) await this.create({ kind: s.kind, input: s.input, priority: s.priority, needs: s.needs }, { id, after: [], schedule: s.id, due, covers: s.missed === 'one' ? covers : 1 });
        s = await this.changeSchedule(s, { passed: due, ...off, ...(late ? {} : { last: id }), skipped: s.skipped + (s.missed === 'one' ? 0 : late ? covers : covers - 1) });
      }
    }
  }

  // ---- running
  // Makes the runs that are due and starts what may start. Returns the IDs it started; it does not wait for them.
  async wake() {
    this.live();
    return this.inLine(async () => {
      await this.runSchedules();
      const started = [], b = await this.budget();
      if (!b) return started;
      const running = this.running();
      for (const t of this.list('waiting')) {                                  // one that is held back does not hold back the ones behind it
        if (this.closing) break;
        if (this.blocks(t).length || holds(t, b, this.limits, running).length) continue;
        running.push(await this.change(t.id, r => ({ ...r, state: 'running' })));
        started.push(t.id.text); this.start(t.id);
      }
      return started;
    });
  }
  start(id) {
    const job = this.run(id).then(() => (this.closing ? null : this.wake())).catch(e => { if (!this.broken && !this.closing) this.broken = e; });
    this.jobs.add(job); job.then(() => this.jobs.delete(job));
  }
  async run(id) {
    let t = this.need(id);
    const kind = this.kinds[t.kind];
    while (t.state === 'running') {
      let outcome = null, error = null;
      try {
        const once = typeof kind.repeatable === 'function' ? kind.repeatable(this.view(t)) !== true : !kind.repeatable;
        if (once) {                                                            // the mark is saved before the step, and taken away with its result
          t = await this.inLine(() => this.change(id, r => (r.wanted ? settle(r) : { ...r, unsure: { step: r.step, since: T.stamp(this.host) } })));
          if (t.state !== 'running') return;
        }
        outcome = outcomeOf(await kind.step(this.view(t)));
      } catch (e) { if (this.broken) throw this.broken; error = errorOf(e); }
      t = await this.inLine(() => this.change(id, r => {
        if (error) return { ...r, state: 'failed', wanted: null, error };      // the mark stays: half of the step may have been done
        const n = advance(r, outcome, 'running');
        return n.state !== 'running' ? n : n.wanted ? settle(n) : this.closing ? { ...n, state: 'waiting' } : n;
      }));
    }
  }
  // What a step gets: copies, so that nothing it does to them reaches the record.
  view(t) {
    return Object.freeze({
      id: t.id.text, step: t.step, input: T.copy(t.input), checkpoint: T.copy(t.checkpoint), due: t.due && t.due.text, covers: t.covers,
      asked: () => this.closing || this.need(t.id).wanted !== null,            // a long step may look, and return early with a checkpoint
    });
  }
  // Waits until nothing runs and nothing more can start now.
  async idle() { while (this.jobs.size) await Promise.all([...this.jobs]); await this.line; if (this.broken) throw this.broken; }
  // Starts nothing more, lets the running steps end, and puts their tasks back in the queue.
  async close() { this.closing = true; await this.idle(); }
}

const settle = t => (t.wanted ? { ...t, state: t.wanted === 'pause' ? 'paused' : 'stopped', wanted: null } : t);
const advance = (t, o, state) => (has(o, 'done')
  ? { ...t, state: 'done', wanted: null, step: t.step + 1, unsure: null, error: null, result: o.done }
  : { ...t, state, step: t.step + 1, unsure: null, error: null, checkpoint: o.next });
function outcomeOf(o) {
  if (!T.isMap(o) || Object.keys(o).length !== 1 || !(has(o, 'next') || has(o, 'done'))) fail('step.result', 'expected { next } or { done }');
  try { return T.copy(o); } catch (e) { return fail('step.result', e.message); }
}
