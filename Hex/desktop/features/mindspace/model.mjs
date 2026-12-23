// model.mjs: the items and links as the view uses them: what state they are in, which way the work flows, and what lies near a focus.
// Pure: no DOM. The way of walking up and down a lineage comes from Otletter/mindspace/gizmos/sik.js (`lineage`), here for many layers.

// The words the outer layers use (Hex/stack/lib). What only describes a thing (a version, a licence, a number of files) is no state.
const OUTER = {
  F: { 'in use': 'done', built: 'done', 'in development': 'moving', planned: 'open' },
  N: { live: 'done', beta: 'moving', dev: 'moving', planned: 'open', retire: 'parked' },
  P: { pass: 'done', fail: 'trouble', stale: 'open', unrun: 'open', 'no runner': 'open', skipped: 'parked' },
  V: { current: 'done', drift: 'open', behind: 'open', missing: 'open' },
  G: { reviewed: 'done', unreviewed: 'open', candidate: 'open', confirmed: 'trouble', dismissed: 'done' },
  K: { reviewed: 'done', draft: 'moving', started: 'moving', planned: 'open' },
  O: { unknown: 'open' }, W: { vacant: 'open' }, D: { unknown: 'open' },
};
// The source's own words for a state → one of six. An unknown word is 'none', never a guess.
export const STATES = ['trouble', 'open', 'moving', 'parked', 'done', 'none'];
export function stateOf(n) {
  const l = n.id[0], s = n.state, k = n.kind;
  if (l === 'S') return s === 'committed' || s === 'landed' ? 'done' : s === 'open' ? 'open' : 'none';
  if (l === 'I') return k === 'built' ? 'done' : k === 'dormant' ? 'parked' : k === 'question' ? 'open' : 'none';
  if (l === 'T') return s === 'looks done' ? 'done' : 'open';
  if (l === 'Q') return s === 'answered' || s === 'default A' ? 'done' : s.startsWith('open') ? 'open' : 'none';
  if (l === 'L') return { active: 'moving', recurring: 'moving', waiting: 'open', parked: 'parked', ended: 'done', absorbed: 'done', overruled: 'done' }[s] || 'none';
  if (l === 'R') return 'done';
  if (l === 'J') return s === 'red' ? 'trouble' : s === 'amber' ? 'open' : 'none';
  const of = OUTER[l];                                              // the layers around the core
  return of && Object.hasOwn(of, s) ? of[s] : l === 'M' && /^(folyamatban|fut|running|aktív|aktiv)/i.test(s) ? 'moving' : l === 'M' && /^(befejez|kész|lezár)/i.test(s) ? 'done' : 'none';
}

// Links inside one layer that lead forward, from what came first to what came of it. Across layers the stage decides (tags.json).
const FORWARD = new Set(['dev', 'fork', 'merge', 'trig', 'feed', 'meth', 'look', 'next', 'feeds', 'absorbed-by', 'overruled-by', 'grows']);
const BACK = new Set(['built-from', 'flashed']);                    // written from the later thing to the earlier one
const HOLDS = { holds: 'a', contains: 'a', 'on-line': 'b', part: 'b', 'on-day': 'b', pillar: 'b', 'on-axis': 'b', gravitates: 'b' };   // which end is the container
// Neither end came of the other: the same thing seen twice, a door and what is behind it, a check and what runs it.
const LEVEL = new Set(['same', 'ran', 'runs', 'opens', 'launches', 'launch']);
// Layers that stand beside the work's path and are no step on it: agents' notes, documents, the handbook, what comes from outside, people,
// pillars, the look. A link to them says "connected"; only an ask that led to one says more.
const ASIDE = new Set('AGKOWEV');
const GIT = new Set(['parent', 'merged-in']);                       // the history of branches: 1260 links that say little about the work
export const plain = rel => rel.replace(/\?$/, '');

export function createModel(batch, layers) {
  const stage = new Map(layers.map(l => [l.code, l.stage])), items = batch.items.map((n, i) => ({
    i, id: n.id, layer: n.id[0], kind: n.kind, title: n.title, state: n.state, is: stateOf(n), day: n.day ? dayNo(n.day) : null, via: n.via, pillars: n.id[0] === 'E' && !n.pillars.length ? [n.id.slice(2)] : n.pillars, on: -1,
  }));
  const near = items.map(() => []), at = new Map(items.map(n => [n.id, n.i])), links = [];
  for (const [a, b, rel] of batch.links) {
    const r = plain(rel), A = items[a], B = items[b], warns = r === 'warns';
    if (warns) A.on = A.on < 0 ? b : A.on;                          // a signal sits on the first thing it warns about
    const d = warns || GIT.has(r) || r in HOLDS || LEVEL.has(r) ? 0 : A.layer === B.layer ? (FORWARD.has(r) ? 1 : BACK.has(r) ? -1 : 0)
      : ASIDE.has(A.layer) || ASIDE.has(B.layer) ? (r === 'led-to' ? 1 : 0) : Math.sign(stage.get(B.layer) - stage.get(A.layer));
    const l = { a, b, rel, dir: d, git: GIT.has(r), holds: HOLDS[r] || '', warns };
    links.push(l);
    near[a].push(l); near[b].push(l);
  }
  const core = coreOf(items);
  let range = null;                                                 // the days the picture is about: the first and the last that is not far off
  for (const n of items) {
    if (n.day === null) continue;
    n.far = n.day < core.from - core.room ? -1 : n.day > core.to + core.room ? 1 : 0;
    if (!n.far) range = range ? { from: Math.min(range.from, n.day), to: Math.max(range.to, n.day) } : { from: n.day, to: n.day };
  }
  const kept = new Map(Object.entries(batch.kept || {}).map(([l, k]) => [l, { day: dayNo(k.day), file: k.file }]));
  return { kept, range, items, links, flowing: links.filter(l => !l.git && !l.warns && !l.holds), near, at, builtAt: batch.builtAt, layerNames: batch.layers, pillarNames: batch.pillars };
}

// Where the work really is in time. A wrong date in the source (a zero timestamp, a slip in the year) can lie decades away: a few dates at
// either end are left out when the empty stretch before them is longer than half a year and than all the rest together.
const FEW = .03, HALF_A_YEAR = 182;
function coreOf(items) {
  const dated = items.filter(n => n.day !== null), own = dated.filter(n => !n.via), days = (own.length ? own : dated).map(n => n.day).sort((p, q) => p - q), last = days.length - 1;
  const few = Math.max(Math.min(2, Math.max(0, last) >> 1), Math.floor(days.length * FEW));
  let a = few, b = last - few;
  const room = () => Math.max(HALF_A_YEAR, days[b] - days[a]);
  for (let more = true; more;) {
    more = false;
    if (a > 0 && days[a] - days[a - 1] <= room()) { a--; more = true; }
    if (b < last && days[b + 1] - days[b] <= room()) { b++; more = true; }
  }
  return { from: days[a], to: days[b], room: room() };
}
// a day chosen as the focus may lie this far outside the data
const MARGIN = 28;
export const limitsOf = range => ({ from: range.from - MARGIN, to: range.to + MARGIN });
const outside = (range, day) => { if (!range || day === null) return false; const l = limitsOf(range); return day < l.from || day > l.to; };

export const dayNo = s => Math.round(Date.parse(s + 'T00:00:00Z') / 86_400_000);
// the day on the wall clock of this PC at a moment in time; two of them are as many days apart as the calendar says
export const localDay = ms => { const d = new Date(ms); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000); };
export const dayText = n => new Date(n * 86_400_000).toISOString().slice(0, 10);

// Age is counted in grains: each full three days since a day adds one. The first grain is when data counts as old.
export const GRAIN = 3;
export const grainsIn = days => Math.max(0, Math.floor(days / GRAIN));

const REACH = 3;
const other = (l, i) => (l.a === i ? l.b : l.a);
const down = (l, i) => l.dir !== 0 && (l.a === i) === (l.dir > 0);   // does this link lead downstream from i?

// Everything near the seeds: item → signed steps. Below zero: where it came from; above: what came of it; zero: the focus and its context.
// Going up never turns down again, so two asks that led to the same busy session do not count as near each other.
export function nearTo(m, seeds) {
  const step = new Map(seeds.map(i => [i, 0]));
  const members = i => m.near[i].filter(l => l.holds && (l.holds === 'a' ? l.a : l.b) === i).map(l => other(l, i));
  const start = [...seeds];
  for (const i of seeds) for (const j of members(i)) if (!step.has(j)) { step.set(j, 0); start.push(j); }     // a line's sessions, a thread's asks
  for (const sign of [-1, 1]) {
    let front = start;
    for (let d = 1; d <= REACH && front.length; d++) {
      const next = [];
      for (const i of front) for (const l of m.near[i]) {
        const j = other(l, i);
        if (l.dir && !l.git && down(l, i) === (sign > 0) && !step.has(j)) { step.set(j, sign * d); next.push(j); }
      }
      front = next;
    }
  }
  for (const i of seeds) for (const l of m.near[i]) if (!l.git && !step.has(other(l, i))) step.set(other(l, i), 0);   // context
  for (const n of m.items) if (n.on >= 0 && step.has(n.on) && !step.has(n.i)) step.set(n.i, step.get(n.on));          // signals on any of these
  return step;
}

// focus: { kind: 'item' | 'line', id } | { kind: 'word', text } | { kind: 'day', day }. found: the ids that hold the word.
// → { seeds, step, day, far } (day: where the time axis has its middle; far: it is too far from the data for that) or null when nothing in this batch answers to it
export function focusOf(m, focus, found = []) {
  if (!focus) return null;
  let seeds, day = null;
  if (focus.kind === 'day') {
    day = dayNo(focus.day);
    seeds = m.items.filter(n => n.day === day && n.layer !== 'J').map(n => n.i);
  } else if (focus.kind === 'word') seeds = found.map(id => m.at.get(id)).filter(i => i !== undefined);
  else { const i = m.at.get(focus.id); seeds = i === undefined ? [] : [i]; }
  if (!seeds.length && focus.kind !== 'day') return null;
  const step = nearTo(m, seeds);
  if (day === null) {
    // the focus's own date; else the middle one among its real dates; else among the borrowed ones
    const days = f => (focus.kind === 'line' ? [...step].filter(([, s]) => s === 0).map(([i]) => m.items[i]) : seeds.map(i => m.items[i])).filter(n => n.day !== null && f(n)).map(n => n.day).sort((a, b) => a - b);
    const own = days(n => !n.via), all = own.length ? own : days(() => true);
    day = all.length ? all[all.length >> 1] : null;
  }
  return { seeds: new Set(seeds), step, day, far: outside(m.range, day) };
}

// one item's links, split for reading: where it came from, what came of it, and the rest
export function linksOf(m, i) {
  const out = { up: [], down: [], beside: [] };
  for (const l of m.near[i]) (l.dir ? (down(l, i) ? out.down : out.up) : out.beside).push({ item: other(l, i), rel: l.rel, out: l.a === i });
  return out;
}
