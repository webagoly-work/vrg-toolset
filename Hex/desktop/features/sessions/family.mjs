// family.mjs: who belongs under whom, from one field, `parent`, on each session (the connector's links.mjs fills it). Pure.
// A parent that is not on the list, or that leads back to the session itself, counts as no parent: nothing is ever hidden by a bad link.
// Origin of that rule: buildGraph in SessionCanvas/board.js (dn/quartz), "no orphans, no loops".
const asks = s => s.state === 'waiting', runs = s => s.state === 'running';

// carry: an orchestrator whose own turn is over is shown as working while anything under it works. Off, each shows its own state.
export function family(list, { carry = false } = {}) {
  const by = new Map(list.map(s => [s.id, s])), up = new Map(), down = new Map();
  for (const s of list) {
    const seen = new Set();
    let p = by.get(s.parent);
    while (p && p !== s && !seen.has(p)) { seen.add(p); p = by.get(p.parent); }
    if (p === s || !by.has(s.parent)) continue;                      // in a loop, or its parent is not here: it stands on its own
    up.set(s.id, s.parent);
    if (!down.has(s.parent)) down.set(s.parent, []);
    down.get(s.parent).push(s.id);
  }
  const kids = id => (down.get(id) || []).map(k => by.get(k));
  const below = id => kids(id).flatMap(s => [s, ...below(s.id)]);
  if (carry) for (const s of list.filter(x => x.state === 'idle' && below(x.id).some(runs))) by.set(s.id, { ...s, state: 'running', why: 'under', sure: true, call: null });
  const all = [...by.values()];
  const path = id => { const out = []; for (let p = up.get(id); p; p = up.get(p)) out.unshift(by.get(p)); return out; };   // the top one first
  return {
    all, kids, path, below,
    get: id => by.get(id) || null,
    parent: id => by.get(up.get(id)) || null,
    // the left list: sessions that stand on their own, and whoever waits for the person, however deep it is
    listed: () => all.filter(s => !up.has(s.id) || asks(s)),
    // on an orchestrator's page: its own sub-sessions, and whoever waits for the person further down
    shown: id => [...kids(id), ...below(id).filter(s => up.get(s.id) !== id && asks(s))],
    counts: id => { const b = below(id); return { all: b.length, waiting: b.filter(s => asks(s) && s.sure).length, maybe: b.filter(s => asks(s) && !s.sure).length, running: b.filter(runs).length }; },
  };
}
