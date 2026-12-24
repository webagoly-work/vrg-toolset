// rules.js — what can be proven from the wiring before power is applied.
// Levels: stop (do not power it), warn (look at it), info. Whatever a rule could not judge goes to
// `unchecked`, never silently to "fine".
'use strict';
const { solve, near, val } = require('./solve');

const OUR_PIN_LIMIT_A = 0.020;   // our own working limit per GPIO; the S3 datasheet gives no absolute one
const BUS_FNS = new Set(['sda', 'scl', 'sck', 'mosi', 'miso', 'cs', 'dc', 'rst', 'bl', 'tx', 'rx']);
const RISE_NS = hz => hz <= 100e3 ? 1000 : hz <= 400e3 ? 300 : 120;   // UM10204 table 10
const RP_K = 0.8473;                                                  // UM10204 §7.1
const NEVER = [
  'Whether the soldered board matches this drawing (use the meter sheet).',
  'Inrush, ringing, noise and supply dips (only circuit_run looks at chosen sub-circuits).',
  'Radio, heat, timing and firmware behaviour.',
];
const V = x => x == null ? '?' : `${(Math.round(x * 100) / 100)} V`;
const mA = x => `${Math.round(x * 1e4) / 10} mA`;
const ohm = r => r >= 1e6 ? `${+(r / 1e6).toFixed(2)} MΩ` : r >= 1e3 ? `${+(r / 1e3).toFixed(2)} kΩ` : `${+r.toFixed(0)} Ω`;

function checkState(b, state) {
  const sources = new Set(state.sources || []), closed = new Set(state.closed || []);
  const findings = [], unchecked = new Map();
  const add = (level, rule, where, msg, src) => findings.push({ level, rule, where: [].concat(where), msg, ...(src ? { src } : {}) });
  const cannot = (rule, where, why) => unchecked.set(`${rule}|${where}`, { rule, where, why });
  const parts = [...b.parts.values()];
  const base = { sources, closed };
  const hi = solve(b, { ...base, corner: 'max' }), lo = solve(b, { ...base, corner: 'min' });
  if (!hi.settled || !lo.settled) cannot('all', state.id, 'the supply calculation did not settle; treat every result in this state as unknown');
  const { node } = hi;
  const name = n => { const l = [...b.nets.keys()].filter(id => node(b.nets.get(id).pins[0] || '') === n); return l.length ? l.join(' + ') : String(n).replace(/^~/, ''); };
  const pinsOf = p => Object.entries(p.def.pins).map(([k, d]) => ({ key: `${p.id}.${k}`, k, d, net: b.pinNet.get(`${p.id}.${k}`) }));
  const vddOf = (p, d, s) => d.vdd ? s.v(`${p.id}.${d.vdd}`) : null;

  // ---- supplies joined, supply on ground
  for (const c of [...hi.conflicts, ...lo.conflicts.filter(x => !hi.conflicts.some(y => y.node === x.node))]) {
    const g = [c.a, c.b].find(x => x.by === 'ground'), o = [c.a, c.b].find(x => x !== g);
    if (g) add('stop', 'short.ground', [c.a.pin, c.b.pin], `${o.pin} (${V(o.v)}) is connected straight to ground on net ${name(c.node)}.`);
    else add('stop', 'short.supply', [c.a.pin, c.b.pin], `Two supplies are joined on net ${name(c.node)}: ${c.a.pin} (${V(c.a.v)}) and ${c.b.pin} (${V(c.b.v)}).`);
  }
  for (const id of hi.islands) add('stop', 'ground.missing', id, `${id} has no common ground with the rest of the board.`);

  // ---- power and ground of each part
  const powered = new Map();
  for (const p of parts) {
    const pw = pinsOf(p).filter(x => x.d.role === 'power-in'), gn = pinsOf(p).filter(x => x.d.role === 'ground');
    for (const x of gn) {
      if (p.type === 'source' && !sources.has(p.id)) continue;
      if (!x.net) add('stop', 'ground.missing', x.key, `${x.key} is a ground pin with nothing on it.`);
      else if (node(x.key) !== hi.ref) add('stop', 'ground.missing', x.key, `${x.key} does not reach the ground of the supply.`);
    }
    let ok = pw.length > 0;
    for (const x of pw) {
      const vmax = hi.v(x.key), vmin = lo.v(x.key);
      if (!x.net) { ok = false; add('stop', 'power.missing', x.key, `${x.key} is a supply pin with nothing on it.`); continue; }
      if (vmax == null || vmax < 0.3) { ok = false; continue; }
      if (x.d.maxV == null) cannot('volt.over', x.key, 'the part file has no highest supply voltage');
      else if (vmax > x.d.maxV + 1e-6) add('stop', 'volt.over', x.key, `${x.key} gets up to ${V(vmax)}; its limit is ${V(x.d.maxV)}.`, x.d.src);
      if (x.d.minV == null) cannot('volt.under', x.key, 'the part file has no lowest supply voltage');
      else if (vmin < x.d.minV - 1e-6) add('stop', 'volt.under', x.key, `${x.key} can fall to ${V(vmin)}; it needs at least ${V(x.d.minV)}.`, x.d.src);
    }
    powered.set(p.id, ok);
  }

  // ---- who drives each net
  const pushpull = [], tri = [];
  for (const p of parts) for (const x of pinsOf(p)) {
    if (!x.net) continue;
    const s = b.setup[x.key];
    if (x.d.role === 'io' && !s) cannot('drive.clash', x.key, 'pinSetup does not say if this pin is an input or an output');
    const drives = x.d.role === 'out' || (x.d.role === 'io' && s && s.mode === 'out');
    if (!drives) continue;
    (x.d.tri ? tri : pushpull).push({ p, ...x, n: node(x.key), vHi: vddOf(p, x.d, hi) });
  }
  const live = pushpull.filter(d => powered.get(d.p.id));
  const byNode = l => l.reduce((m, d) => m.set(d.n, [...(m.get(d.n) || []), d]), new Map());
  const pp = byNode(pushpull), tr = byNode(tri);
  for (const [n, l] of pp) {
    const group = [...l, ...(tr.get(n) || [])];
    if (group.length > 1) add('stop', 'drive.clash', group.map(d => d.key), `${group.length} outputs drive net ${name(n)}: ${group.map(d => d.key).join(', ')}.`);
  }
  for (const [n, l] of tr) if (!pp.has(n) && l.length > 1) {
    const cs = l.map(d => { const c = pinsOf(d.p).find(x => x.d.fn === 'cs'); return c && c.net ? node(c.key) : null; });
    if (cs.includes(null) || new Set(cs).size < cs.length) add('stop', 'drive.clash', l.map(d => d.key), `${l.map(d => d.key).join(' and ')} share net ${name(n)} without separate chip-select wires.`);
  }
  for (const d of live) {
    const f = hi.fixed.get(d.n);
    if (f) add('stop', 'drive.short', [d.key, f.pin], `Output ${d.key} is connected straight to ${f.by === 'ground' ? 'ground' : `the ${V(f.v)} supply`} (net ${name(d.n)}).`);
  }

  // ---- outputs all high, then all low: highest voltages and pin currents
  const free = live.filter(d => !hi.fixed.has(d.n) && d.vHi != null);
  const high = solve(b, { ...base, corner: 'max', force: new Map(free.map(d => [d.key, d.vHi])) });
  const low = solve(b, { ...base, corner: 'max', force: new Map(free.map(d => [d.key, 0])) });
  for (const d of free) {
    const i = Math.max(Math.abs(high.out(d.n)), Math.abs(low.out(d.n)));
    const lim = d.d.maxA != null ? d.d.maxA : OUR_PIN_LIMIT_A;
    if (i > lim + 1e-9) add('stop', 'pin.current', d.key, `${d.key} would carry ${mA(i)}; the limit used is ${mA(lim)}${d.d.maxA == null ? ' (our own rule, the datasheet gives none)' : ''}.`);
  }
  for (const p of parts) for (const x of pinsOf(p)) {
    if (!x.net || ['power-in', 'ground', 'nc', 'passive'].includes(x.d.role) || p.type === 'source') continue;
    const seen = [hi.v(x.key), high.v(x.key)].filter(v => v != null); if (!seen.length) continue;
    const v = Math.max(...seen), vdd = vddOf(p, x.d, hi);
    if (x.d.absMaxV != null && v > x.d.absMaxV + 1e-6) add('stop', 'volt.over', x.key, `${x.key} can see ${V(v)}; its limit is ${V(x.d.absMaxV)}.`, x.d.src);
    else if (x.d.overVdd != null) {
      const lim = (vdd || 0) + x.d.overVdd;
      if (v > lim + 1e-6) {
        if (powered.get(p.id)) add('stop', 'volt.over', x.key, `${x.key} can see ${V(v)}; its limit is ${V(lim)} (its supply + ${x.d.overVdd} V).`, x.d.src);
        else add('warn', 'volt.backpower', x.key, `${x.key} sees ${V(v)} while ${p.id} has no power; current can creep in through the pin.`, x.d.src);
      }
    } else if (x.d.absMaxV == null && x.d.role !== 'reserved') cannot('volt.over', x.key, 'the part file has no voltage limit for this pin');
  }

  // ---- pins that must not be used, must be wired, or float
  for (const p of parts) for (const x of pinsOf(p)) {
    if (x.d.role === 'reserved' && x.net) add('stop', 'pin.reserved', x.key, `${x.key} is not free: ${x.d.why || 'reserved'}.`, x.d.src);
    if (x.d.caution && x.net && !(b.setup[x.key] || {}).ok) add('warn', 'pin.caution', x.key, `${x.key}: ${x.d.caution}.`, x.d.src);
    if (x.d.mustConnect && !x.net) add('stop', 'pin.unconnected', x.key, `${x.key} must not be left open${x.d.why ? `: ${x.d.why}` : ''}.`, x.d.src);
    if (!powered.get(p.id) || !x.net) continue;
    const s = b.setup[x.key] || {};
    const listens = x.d.role === 'in' || (x.d.role === 'io' && ['in', 'analog', 'od'].includes(s.mode)) || x.d.role === 'od';
    if (listens && high.v(x.key) == null && !(tr.get(node(x.key)) || []).length) {
      // open-drain bus lines get their own, clearer rule below
      if (!['sda', 'scl'].includes(x.d.fn || s.fn)) add('stop', 'input.floating', x.key, `${x.key} is an input with nothing holding it at a level (net ${name(node(x.key))}).`);
    }
    if (s.wake && !x.d.rtc) add('stop', 'wake.pin', x.key, `${x.key} cannot wake the chip from deep sleep; that needs an RTC pin.`, x.d.src);
  }

  for (const p of parts) if (p.type === 'nmos') {
    const g = `${p.id}.${p.def.model.g}`;
    if (b.pinNet.has(g) && hi.v(g) == null) add('warn', 'gate.reset', g, `Until the program runs nothing holds ${g} low, so ${p.id} may switch on by itself; add a resistor to ground.`);
  }

  // ---- wires that are not there
  for (const p of parts) for (const x of pinsOf(p)) {
    if (!x.net) {
      const isAddr = p.def.i2c && p.def.i2c.address && p.def.i2c.address.pin === x.k;
      if (x.d.mayOpen || x.d.mustConnect) continue;
      if (x.d.role === 'passive') add('warn', 'wire.missing', x.key, `${x.key} has nothing on it.`);
      else if ((x.d.role === 'in' || x.d.fn === 'sda') && !x.d.pull && !isAddr) add('warn', 'wire.missing', x.key, `${x.key} is an input with no wire.`);
    } else if (b.nets.get(x.net).pins.length === 1) add('warn', 'wire.missing', x.key, `Net ${x.net} has only ${x.key} on it; the other end is missing.`);
    if (x.d.needs != null && x.net && powered.get(p.id)) {
      const v = hi.v(x.key), vdd = vddOf(p, x.d, hi), level = v == null || vdd == null ? null : v >= 0.7 * vdd ? 1 : v <= 0.3 * vdd ? 0 : null;
      if (level === null) cannot('pin.level', x.key, 'the pin has no fixed level');
      else if (level !== x.d.needs) add('stop', 'pin.level', x.key, `${x.key} is ${level ? 'high' : 'low'}, it must be ${x.d.needs ? 'high' : 'low'}: ${x.d.why}.`, x.d.src);
    }
  }

  // ---- current through each diode or light, with the outputs all high or all low
  const lit = new Set();
  for (const e of hi.els) if (e.kind === 'd' && b.parts.has(e.id) && b.parts.get(e.id).type === 'diode') {
    const p = b.parts.get(e.id), find = s => { const y = s.els.find(q => q.kind === 'd' && q.id === e.id); return y ? s.currents.get(y) || 0 : 0; };
    const i = Math.max(find(hi), find(high), find(low)), max = val(p, 'maxA', p.def.model.maxA);
    if (i > 1e-5) lit.add(p.id);
    if (max == null) cannot('diode.current', p.id, 'the part file has no highest current');
    else if (i > max) add('stop', 'diode.current', p.id, `${p.id} would carry about ${mA(i)}; the limit used is ${mA(max)}. Is its resistor missing or too small?`, p.def.model.src);
  }

  // ---- a capacitor at every chip supply
  const capped = new Set();
  for (const p of parts) if (p.type === 'capacitor') { const [x, y] = [p.def.model.a, p.def.model.b].map(k => node(`${p.id}.${k}`)); if (x === hi.ref) capped.add(y); if (y === hi.ref) capped.add(x); }
  for (const p of parts) if (p.type !== 'source') {
    const m = p.def.model || {}, pins = pinsOf(p).filter(x => x.net && (x.d.role === 'power-in' || (['regulator', 'power-path'].includes(p.type) && (x.k === m.out || x.k === m.bat))));
    for (const x of pins) if (!capped.has(node(x.key)) && node(x.key) !== hi.ref) add('warn', 'power.capacitor', name(node(x.key)), `Supply net ${name(node(x.key))} has no capacitor to ground (${x.key} needs one close by).`);
  }

  // ---- signal names must match across a net
  for (const [id, n] of b.nets) {
    const f = n.pins.map(k => { const [a, c] = b.splitPin(k); return { k, fn: (b.setup[k] || {}).fn || b.parts.get(a).def.pins[c].fn }; }).filter(x => BUS_FNS.has(x.fn));
    const set = [...new Set(f.map(x => x.fn))].sort().join('+');
    if (set.includes('+') && set !== 'rx+tx') add('stop', 'bus.mixed', f.map(x => x.k), `Net ${id} mixes signals: ${f.map(x => `${x.k} is ${x.fn}`).join(', ')}.`);
    else if ((set === 'tx' || set === 'rx') && f.length > 1) add('stop', 'bus.mixed', f.map(x => x.k), `Net ${id} joins ${set} to ${set}; one side must be ${set === 'tx' ? 'rx' : 'tx'}.`);
  }

  // ---- I2C
  const buses = new Map();
  for (const p of parts) if (p.def.i2c && b.pinNet.has(`${p.id}.${p.def.i2c.sda}`) && powered.get(p.id)) {
    const n = node(`${p.id}.${p.def.i2c.sda}`); buses.set(n, [...(buses.get(n) || []), p]);
  }
  for (const [sda, l] of buses) {
    const addr = new Map();
    for (const p of l) {
      const a = p.def.i2c.address; let v = a.fixed;
      if (a.pin) {
        const pin = `${p.id}.${a.pin}`, x = hi.v(pin), vdd = vddOf(p, p.def.pins[a.pin], hi);
        v = !b.pinNet.has(pin) ? a.open : x == null || vdd == null ? null : x > 0.7 * vdd ? a.high : x < 0.3 * vdd ? a.low : null;
      }
      if (v == null) { cannot('i2c.address', p.id, 'the address pin has no clear level'); continue; }
      if (addr.has(v)) add('stop', 'i2c.address', [addr.get(v), p.id], `${addr.get(v)} and ${p.id} both answer at 0x${v.toString(16).toUpperCase()}.`, p.def.i2c.src);
      else addr.set(v, p.id);
    }
    const mcuNet = [...b.nets.values()].find(n => n.pins.length && node(n.pins[0]) === sda) || {};
    const cfg = (b.raw.i2c || {})[mcuNet.bus] || {}, hz = cfg.hz || 100e3, pF = cfg.pF || 100;
    if (!cfg.hz || !cfg.pF) cannot('i2c.pullup', name(sda), `the bus ${!cfg.hz ? 'speed' : 'capacitance'} is not given; ${hz / 1000} kHz and ${pF} pF assumed`);
    for (const n of new Set(l.flatMap(p => [node(`${p.id}.${p.def.i2c.sda}`), node(`${p.id}.${p.def.i2c.scl}`)]))) {
      const ups = hi.els.filter(e => e.kind === 'r' && (e.a === n || e.b === n)).map(e => ({ e, f: hi.fixed.get(e.a === n ? e.b : e.a) })).filter(x => x.f && x.f.v > 0.5);
      const ext = ups.filter(x => !x.e.internal);
      if (!ext.length) { add('stop', 'i2c.pullup', name(n), `I2C line ${name(n)} has no pull-up resistor${ups.length ? `; the chip's own (${ohm(ups[0].e.r)}) is too weak: about ${Math.round(RP_K * ups[0].e.r * pF * 1e-3)} ns to rise, ${RISE_NS(hz)} ns allowed` : ''}.`, 'UM10204 §7.1'); continue; }
      const r = 1 / ups.reduce((s, x) => s + 1 / x.e.r, 0), vdd = Math.max(...ext.map(x => x.f.v));
      const rise = RP_K * r * pF * 1e-3, rmin = (vdd - 0.4) / 0.003;
      if (rise > RISE_NS(hz)) add('warn', 'i2c.pullup', name(n), `Pull-up on ${name(n)} (${ohm(r)}) is weak for ${hz / 1000} kHz: about ${Math.round(rise)} ns to rise at ${pF} pF, ${RISE_NS(hz)} ns allowed.`, 'UM10204 table 10, §7.1');
      if (r < rmin) add('warn', 'i2c.pullup', name(n), `Pull-up on ${name(n)} (${ohm(r)}) is too strong: at least ${ohm(rmin)} needed.`, 'UM10204 §7.1');
    }
  }

  // ---- boot pins, seen at reset: the firmware's pin setup does not exist yet
  for (const p of parts) if (powered.get(p.id) && Object.values(p.def.pins).some(d => d.strap)) {
    const s = solve(b, { ...base, corner: 'max', reset: true });
    for (const x of pinsOf(p)) {
      const t = x.d.strap; if (!t || t.need == null || !x.net) continue;
      const v = s.v(x.key), vdd = vddOf(p, x.d, s), level = v == null ? null : v >= 0.75 * vdd ? 1 : v <= 0.25 * vdd ? 0 : null;
      if (level === t.need) {
        const other = [...pushpull, ...tri].find(d => d.n === node(x.key) && d.p !== p);
        if (other) add('warn', 'boot.strap', [x.key, other.key], `${other.key} may drive boot pin ${x.key} while the chip starts.`, x.d.src);
      } else add(t.level || 'stop', 'boot.strap', x.key, `Boot pin ${x.key} is ${level == null ? `at an unclear level (${V(v)})` : level ? 'high' : 'low'} at reset, it must be ${t.need ? 'high' : 'low'}: ${t.why}.`, x.d.src);
    }
  }

  // ---- supply currents, added up from the parts back to the source
  const loads = new Map(), bump = (id, a) => loads.set(id, (loads.get(id) || 0) + a), byId = b.parts;
  const feeder = (n, seen = new Set()) => {
    const f = hi.fixed.get(n); if (f) return byId.has(f.by) ? f.by : null;
    if (seen.has(n)) return null; seen.add(n);
    const e = hi.els.filter(x => x.kind === 'd' && x.b === n).sort((p, q) => (hi.volts.get(q.a) || 0) - (hi.volts.get(p.a) || 0))[0];
    return e ? feeder(e.a, seen) : null;
  };
  for (const p of parts) {
    if (!powered.get(p.id) || p.type === 'regulator' || p.type === 'power-path') continue;
    const a = val(p, 'loadA', p.def.loadA), pin = pinsOf(p).find(x => x.d.role === 'power-in' && x.net);
    if (a == null) { cannot('power.current', p.id, 'the part file has no supply current'); continue; }
    let id = feeder(node(pin.key)); const seen = new Set();
    while (id && !seen.has(id)) {
      seen.add(id); bump(id, a); const m = byId.get(id).def.model;
      if (m.type === 'regulator') id = feeder(node(`${id}.${m.in}`));
      else if (m.type === 'power-path') { const vin = hi.v(`${id}.${m.in}`); id = feeder(node(`${id}.${vin != null && vin >= m.inMinV ? m.in : m.bat}`)); }
      else id = null;
    }
  }
  for (const s of [...hi.fixed]) if (byId.has(s[1].by)) { const e = Math.max(0, hi.out(s[0]), high.out(s[0])); if (e) bump(s[1].by, e); }
  for (const [id, a] of loads) {
    const p = byId.get(id), max = val(p, 'maxA', p.def.model.maxA);
    if (max == null) { cannot('power.current', id, 'the part file has no highest output current'); continue; }
    if (a > max) add('stop', 'power.current', id, `${id} would have to supply ${mA(a)}; it can give ${mA(max)}.`, p.def.model.src);
    else if (a > 0.8 * max) add('warn', 'power.current', id, `${id} supplies ${mA(a)} at peak, over 80 % of its ${mA(max)}.`, p.def.model.src);
  }
  for (const p of parts) if (p.def.supplyCapableA && powered.get(p.id)) {
    const pin = pinsOf(p).find(x => x.d.role === 'power-in' && x.net), id = feeder(node(pin.key)), f = id && byId.get(id), max = f && val(f, 'maxA', f.def.model.maxA);
    if (max != null && max < p.def.supplyCapableA) add('warn', 'power.current', [id, p.id], `${p.id} asks for a supply that can give ${mA(p.def.supplyCapableA)}; ${id} gives ${mA(max)}.`, p.def.supplySrc);
  }
  for (const p of parts) if (p.type === 'regulator' && p.def.model.dropoutV == null) cannot('volt.under', p.id, 'the part file has no dropout voltage');

  return { id: state.id, sources: [...sources], closed: [...closed], findings, unchecked: [...unchecked.values()], powered: [...powered].filter(x => x[1]).map(x => x[0]), lit: [...lit], hi, lo };
}

// ---- every combination of supplies and switches, then each button held on its own
const MAX_TOGGLES = 12;
function states(b) {
  const parts = [...b.parts.values()], src = parts.filter(p => p.type === 'source').map(p => p.id), sw = parts.filter(p => p.type === 'switch').map(p => p.id), btn = parts.filter(p => p.type === 'button').map(p => p.id);
  const label = (s, c) => `${s.length ? s.join('+') : 'no supply'}${sw.length ? ` · ${c.filter(x => sw.includes(x)).map(x => x + ' on').join(', ') || 'switches off'}` : ''}`;
  let out = [], partial = false;
  if (b.raw.states && b.raw.states.length) out = b.raw.states.map(s => ({ id: s.id, sources: s.sources || [], closed: s.closed || [] }));
  else {
    const t = [...src, ...sw];
    const make = on => { const s = src.filter(x => on.has(x)), c = sw.filter(x => on.has(x)); return { id: label(s, c), sources: s, closed: c }; };
    if (t.length <= MAX_TOGGLES) for (let i = 1; i < 2 ** t.length; i++) { const on = new Set(t.filter((_, k) => i >> k & 1)); if (src.some(x => on.has(x))) out.push(make(on)); }
    else { partial = true; const all = new Set(t); out.push(make(all)); for (const x of t) { const on = new Set(all); on.delete(x); if (src.some(y => on.has(y))) out.push(make(on)); } for (const x of src) out.push(make(new Set([x]))); }
  }
  const held = out.flatMap(s => btn.filter(x => !s.closed.includes(x)).map(x => ({ id: `${s.id} · ${x} held`, sources: s.sources, closed: [...s.closed, x], button: x, parent: s.id })));
  return { list: [...out, ...held], partial };
}

const RANK = { stop: 2, warn: 1, info: 0 };
function checkAll(b) {
  const { list, partial } = states(b), rows = list.map(s => ({ ...checkState(b, s), button: s.button, parent: s.parent }));
  const key = f => `${f.level}|${f.rule}|${f.where.join(',')}`;
  const parentKeys = new Map(rows.map(r => [r.id, new Set(r.findings.map(key))]));
  const merged = new Map(), unchecked = new Map();
  for (const r of rows) {
    // a held button only reports what it adds
    if (r.button) r.findings = r.findings.filter(f => !parentKeys.get(r.parent).has(key(f)));
    for (const f of r.findings) { const k = key(f); if (!merged.has(k)) merged.set(k, { ...f, states: [] }); merged.get(k).states.push(r.id); }
    for (const u of r.unchecked) unchecked.set(`${u.rule}|${u.where}|${u.why}`, u);
  }
  for (const p of b.parts.values()) if (Object.values(p.def.pins).some(d => d.role === 'power-in') && !rows.some(r => r.powered.includes(p.id)) && ![...merged.values()].some(f => f.rule === 'power.missing' && f.where[0].startsWith(p.id + '.')))
    merged.set('never|' + p.id, { level: 'stop', rule: 'power.never', where: [p.id], msg: `${p.id} gets no power in any state.`, states: ['all'] });
  for (const p of b.parts.values()) if (p.def.light && !rows.some(r => r.lit.includes(p.id)))
    merged.set('dark|' + p.id, { level: 'warn', rule: 'light.dark', where: [p.id], msg: `${p.id} never lights in any state; it may be the wrong way round.`, states: ['all'] });
  const findings = [...merged.values()].sort((x, y) => RANK[y.level] - RANK[x.level] || x.rule.localeCompare(y.rule));
  const worst = l => l.reduce((m, f) => RANK[f.level] > RANK[m] ? f.level : m, 'info');
  const verdict = l => ({ stop: 'stop', warn: 'warn', info: 'pass' })[worst(l)];
  const drafts = [...new Set([...b.parts.values()].filter(p => p.def.status !== 'approved').map(p => p.def.id))].sort();
  const assumptions = [...b.parts.values()].flatMap(p => Object.entries(p.assume || {}).map(([k, a]) => ({ part: p.id, what: k, value: a.value, why: a.why })));
  return { board: b.name, verdict: verdict(findings), findings, states: rows.map(r => ({ id: r.id, verdict: verdict(r.findings), findings: r.findings.map(f => f.rule) })), partial, unchecked: [...unchecked.values()], assumptions, draftParts: drafts, never: NEVER };
}

// ---- where a net gets its voltage, back to the source, and the way home
function trace(b, netId, state) {
  if (!b.nets.has(netId)) throw new Error(`no net "${netId}" (known: ${[...b.nets.keys()].join(', ')})`);
  const s = solve(b, { sources: new Set(state.sources), closed: new Set(state.closed), corner: 'max' }), lines = [];
  const name = n => [...b.nets.keys()].filter(id => b.nets.get(id).pins.length && s.node(b.nets.get(id).pins[0]) === n).join(' + ') || String(n).replace(/^~/, '');
  let n = s.node(b.nets.get(netId).pins[0]); const seen = new Set();
  while (!seen.has(n)) {
    seen.add(n); const v = s.volts.get(n), f = s.fixed.get(n);
    lines.push(`net ${name(n)}: ${v == null ? 'no defined voltage' : V(v)}`);
    if (f) {
      if (f.by === 'ground') { lines.push('  this is ground'); break; }
      const p = b.parts.get(f.by), m = p.def.model; lines.push(`  from ${f.pin} (${p.def.name || p.def.id})`);
      if (m.type === 'source') { lines.push(`  return: ground net ${name(s.ref)} back to ${p.id}.${m.neg}`); break; }
      n = s.node(`${p.id}.${m.type === 'power-path' && !(s.v(`${p.id}.${m.in}`) >= m.inMinV) ? m.bat : m.in}`); continue;
    }
    const e = s.els.filter(x => x.a !== x.b && (x.a === n || x.b === n)).map(x => ({ x, o: x.a === n ? x.b : x.a, i: Math.abs(s.currents.get(x) || 0) })).filter(y => !seen.has(y.o) && s.volts.get(y.o) != null).sort((p, q) => s.volts.get(q.o) - s.volts.get(p.o))[0];
    if (!e || v == null) { lines.push('  nothing feeds it in this state'); break; }
    lines.push(`  through ${e.x.id}${e.x.kind === 'r' ? ` (${ohm(e.x.r)})` : ''}`); n = e.o;
  }
  return lines.join('\n');
}

module.exports = { checkState, checkAll, states, trace, near, NEVER, OUR_PIN_LIMIT_A, fmt: { V, mA, ohm } };
