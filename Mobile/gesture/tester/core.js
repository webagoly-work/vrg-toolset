// Kézjel teszter core (WP M76): the three things every module shares, loaded before tester.js.
//  T     the threshold registry: every number a detector decides with, with its range and default, so the
//        Beállítások tab can draw a slider for it, a pack can override it and analyze.js can sweep it.
//  mods  the module switches: a detector that is off costs nothing and fires nothing.
//  bus   one stream of recognised events ('pinch:pi', 'flick:W↑', 'shape:Kör', ...). The training packs score
//        against it, the recorder stores it, the bindings act on it.
// Overrides stack (push/pop): a pack applies its settings on top and restores yours when it ends.
(function (root) {
  'use strict';
  const KEY_T = 'vrg.kezjel.T.v1', KEY_M = 'vrg.kezjel.mods.v1';
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };

  // ---- thresholds
  const schema = {}, order = [];
  let user = load(KEY_T);
  const stack = [];
  const T = {
    def(key, o) { if (!schema[key]) order.push(key); schema[key] = Object.assign({ key, group: 'egyéb', unit: '' }, o); return T; },
    v(key) {
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].T && key in stack[i].T) return stack[i].T[key];
      if (key in user) return user[key];
      const s = schema[key]; if (!s) throw new Error('unknown threshold ' + key);
      return s.def;
    },
    set(key, val) { if (!schema[key]) return; user[key] = Number(val); store(KEY_T, user); },
    reset(key) { if (key) delete user[key]; else user = {}; store(KEY_T, user); },
    schema: () => order.map((k) => schema[k]),
    has: (k) => !!schema[k],
    user: () => Object.assign({}, user),
    // the effective values (for an export, a recording or a session)
    snapshot() { const o = {}; for (const k of order) o[k] = T.v(k); return o; },
    overridden: (k) => stack.some((s) => s.T && k in s.T),
    loadUser(o) { user = {}; for (const k in o || {}) if (schema[k]) user[k] = Number(o[k]); store(KEY_T, user); },
  };

  // ---- module switches
  const mschema = {}, morder = [];
  let muser = load(KEY_M);
  const mods = {
    def(id, o) { if (!mschema[id]) morder.push(id); mschema[id] = Object.assign({ id, on: true }, o); return mods; },
    on(id) {
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].mods && id in stack[i].mods) return !!stack[i].mods[id];
      if (id in muser) return !!muser[id];
      return mschema[id] ? !!mschema[id].on : true;
    },
    set(id, v) { muser[id] = !!v; store(KEY_M, muser); bus.emit('sys:mods', { id, on: !!v }); },
    schema: () => morder.map((k) => mschema[k]),
    snapshot() { const o = {}; for (const k of morder) o[k] = mods.on(k); return o; },
    loadUser(o) { muser = {}; for (const k in o || {}) if (mschema[k]) muser[k] = !!o[k]; store(KEY_M, muser); },
  };

  // ---- overrides (packs)
  const over = {
    push(o) { stack.push({ T: Object.assign({}, o && o.T), mods: Object.assign({}, o && o.mods), id: o && o.id }); },
    pop() { return stack.pop(); },
    depth: () => stack.length,
  };

  // ---- the event bus
  const subs = [], log = [];
  let now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const bus = {
    // key: 'family:name'; detail: free object. t is the frame time of the hand that caused it.
    emit(key, detail) {
      const e = { t: Math.round(now()), key, detail: detail || null };
      log.push(e); if (log.length > 600) log.splice(0, log.length - 600);
      for (const f of subs) { try { f(e); } catch (err) { /* a broken listener must not stop the frame */ } }
      return e;
    },
    on(f) { subs.push(f); return () => { const i = subs.indexOf(f); if (i >= 0) subs.splice(i, 1); }; },
    log: () => log,
    clock(f) { now = f; },                                   // the tester points this at the frame time
    family: (key) => String(key).split(':')[0],
  };
  // A key pattern: exact, 'family:*', or a list of them. Used by packs and bindings.
  function match(pat, key) {
    if (Array.isArray(pat)) return pat.some((p) => match(p, key));
    if (pat === '*') return !key.startsWith('sys:');
    if (pat.endsWith('*')) return key.startsWith(pat.slice(0, -1));
    return pat === key;
  }
  root.KezjelCore = { T, mods, over, bus, match };
})(typeof window !== 'undefined' ? window : globalThis);
