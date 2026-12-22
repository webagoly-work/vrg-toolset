// logic.mjs: the rules of the session view without the page: order, groups, "since you last looked", ages.
export const GROUPS = ['waiting', 'maybe', 'running', 'idle', 'ended'];
export const groupOf = s => (s.state === 'waiting' && !s.sure ? 'maybe' : s.state);

// waiting ones first, the longest wait on top; in the other groups the latest on top
export function grouped(list) {
  const by = Object.fromEntries(GROUPS.map(g => [g, []]));
  for (const s of list) by[groupOf(s)].push(s);
  for (const g of GROUPS) by[g].sort(g === 'waiting' || g === 'maybe' ? (a, b) => a.askedAt - b.askedAt || b.lastAt - a.lastAt : (a, b) => b.lastAt - a.lastAt);
  return GROUPS.map(g => [g, by[g]]).filter(([, l]) => l.length);
}
export const order = list => grouped(list).flatMap(([, l]) => l);
export function nextWaiting(list, from) {
  const w = order(list).filter(s => s.state === 'waiting');
  return w.length ? w[(w.findIndex(s => s.id === from) + 1) % w.length].id : null;
}
export const counts = list => ({ waiting: list.filter(s => groupOf(s) === 'waiting').length, running: list.filter(s => s.state === 'running').length });

// the whole screen since the person's last look: what waits now, what has finished its turn, what is new
export const summary = (list, look) => ({
  waiting: list.filter(s => groupOf(s) === 'waiting').length,
  finished: look ? list.filter(s => s.state !== 'running' && s.state !== 'waiting' && s.doneAt > look).length : 0,
  started: look ? list.filter(s => s.startedAt > look).length : 0,
});
export const isNews = (s, seen, look) => (s.state === 'idle' || s.state === 'ended') && s.doneAt > (seen[s.id] ?? (look || Infinity));

// → [unit, number] for text.mjs
export function ago(at, now) {
  const m = Math.floor((now - at) / 60_000);
  return m < 1 ? ['now', 0] : m < 60 ? ['min', m] : m < 1440 ? ['hour', Math.floor(m / 60)] : ['day', Math.floor(m / 1440)];
}
export const folders = list => [...new Set([...list].sort((a, b) => b.lastAt - a.lastAt).map(s => s.cwd).filter(Boolean))].slice(0, 30);

// two copies of the page (desktop and phone view) keep one record: the later look counts, and a list that only grows is cut
export function mergeSeen(a, b) {
  const at = { ...a.at };
  for (const [k, v] of Object.entries(b.at)) at[k] = Math.max(at[k] || 0, v);
  return { look: Math.max(a.look, b.look), at: Object.fromEntries(Object.entries(at).sort((x, y) => y[1] - x[1]).slice(0, 500)) };
}
