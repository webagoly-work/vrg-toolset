// connectors.mjs: the registry of links to outside systems. A connector is off until it is switched on in the settings, and a feature
// reaches it only when its manifest names it. They are listed in ../connectors/index.mjs.
//   { id, name, about, actions: { read: { check: (args) => boolean, run: async (args) => plain JSON } }, start?(host), stop?, holds?() }
// host is what the main process hands to a connector that starts: { home, emit(data), … } (main/main.mjs). emit sends news to the
// features that name the connector. holds() answers what turning it off or closing HEX would cut off, as one sentence, or ''.
import { is, isPlain, has } from './check.mjs';

const MAX = 5_000_000;
export class ConnectorError extends Error { constructor(code) { super(code); this.code = code; } }

export function createConnectors({ list, isOn, setOn, host = () => ({}) }) {
  const all = new Map();
  for (const c of list) {
    const ok = isPlain(c) && is.id(c.id) && is.label(40)(c.name) && is.label(300)(c.about) && isPlain(c.actions)
      && Object.keys(c.actions).every(a => is.id(a) && typeof c.actions[a].check === 'function' && typeof c.actions[a].run === 'function');
    if (!ok) throw new Error('connector "' + (c && c.id) + '" is not valid');
    if (all.has(c.id)) throw new Error('connector "' + c.id + '" is listed twice');
    all.set(c.id, c);
  }
  const running = new Set();
  let queue = Promise.resolve();                                    // switches run one after the other
  const inTurn = f => { const p = queue.then(f); queue = p.catch(() => {}); return p; };
  const find = id => { const c = all.get(id); if (!c) throw new ConnectorError('no-connector'); return c; };
  const up = async c => { if (!running.has(c.id)) { if (c.start) await c.start(host(c.id)); running.add(c.id); } };
  const down = async c => { if (running.delete(c.id) && c.stop) await c.stop(); };

  const held = c => (running.has(c.id) && c.holds ? String(c.holds() || '') : '');

  return {
    holding: () => [...all.values()].map(c => ({ id: c.id, text: held(c) })).filter(h => h.text),
    list: () => [...all.values()].map(c => ({ id: c.id, name: c.name, about: c.about, on: running.has(c.id) })),
    // at program start: only those the settings say are on; one that fails stays off for this run
    startAll: onFail => inTurn(async () => { for (const c of all.values()) if (isOn(c.id) === true) { try { await up(c); } catch (e) { onFail(c.id, e); } } }),
    stopAll: () => inTurn(async () => { for (const c of all.values()) { try { await down(c); } catch { /* the program is closing */ } } }),
    // the choice is saved only after a start worked; when saving fails the connector is stopped again
    turn: (id, on) => inTurn(async () => {
      const c = find(id);
      if (!on && held(c)) throw new ConnectorError('connector-busy');
      if (!on) { setOn(id, false); await down(c); return; }
      await up(c);
      try { setOn(id, true); } catch (e) { await down(c); throw e; }
    }),
    async call(feature, id, action, args) {
      const c = find(id);
      if (!feature.connectors.includes(id)) throw new ConnectorError('not-in-manifest');
      if (!running.has(id)) throw new ConnectorError('connector-off');
      const a = has(c.actions, action) ? c.actions[action] : null;
      if (!a || a.check(args) !== true) throw new ConnectorError('bad-request');
      const r = await a.run(args);
      if (r !== undefined && !is.json(MAX)(r)) throw new ConnectorError('bad-answer');
      return r === undefined ? null : r;
    },
  };
}
