// solve.js — the DC picture of a board in one state: which nets are joined by closed switches, which
// carry a supply, and what voltage every other net settles at through resistors and diodes.
// Loads draw nothing here (their currents are summed in rules.js), so this is the unloaded picture.
'use strict';

const RD = 1;                 // slope resistance of a conducting diode, ohms
const near = (a, b) => Math.abs(a - b) < 0.05;

// opts: { sources:Set, closed:Set, corner:'min'|'max', force:Map(pin→volts), reset:bool }
// reset: the MCU's own pin setup does not exist yet; its strapping pulls do.
function solve(b, opts) {
  const { sources, closed, corner = 'max', force = new Map(), reset = false } = opts;
  const pick = (m, k) => { const v = m[k + (corner === 'max' ? 'MaxV' : 'MinV')]; return v == null ? null : v; };

  // joined nets
  const up = new Map(), find = x => { while (up.has(x)) x = up.get(x); return x; };
  const node = pin => find(b.pinNet.get(pin) || '~' + pin);
  const join = (x, y) => { x = find(x); y = find(y); if (x !== y) up.set(y, x); };
  for (const p of b.parts.values()) if ((p.type === 'switch' || p.type === 'button') && closed.has(p.id)) join(node(`${p.id}.${p.def.model.a}`), node(`${p.id}.${p.def.model.b}`));

  const all = [...b.parts.values()], src = all.filter(p => p.type === 'source');
  const refSrc = src.find(p => sources.has(p.id)) || src[0];
  const ref = node(`${refSrc.id}.${refSrc.def.model.neg}`);

  // two-terminal parts
  const els = [];
  const setupPull = (p, pin) => {
    const d = p.def.pins[pin];
    if (reset && p.def.kind === 'mcu') return d.strap ? d.strap.pull : 'none';
    return (b.setup[`${p.id}.${pin}`] || {}).pull || 'none';
  };
  for (const p of all) {
    const m = p.def.model;
    if (p.type === 'resistor') els.push({ kind: 'r', id: p.id, a: node(`${p.id}.${m.a}`), b: node(`${p.id}.${m.b}`), r: p.value });
    if (p.type === 'diode') els.push({ kind: 'd', id: p.id, a: node(`${p.id}.${m.a}`), b: node(`${p.id}.${m.b}`), vf: corner === 'max' ? m.vfMin : m.vfMax });
    for (const [pin, d] of Object.entries(p.def.pins)) {
      if (d.pull) els.push({ kind: 'r', internal: true, id: `${p.id}.${pin} built-in`, a: node(`${p.id}.${pin}`), b: node(`${p.id}.${d.pull.to}`), r: d.pull.ohm });
      const s = setupPull(p, pin);
      if (s !== 'none' && p.def.pullOhm) els.push({ kind: 'r', internal: true, id: `${p.id}.${pin} chip pull-${s}`, a: node(`${p.id}.${pin}`), b: node(`${p.id}.${s === 'up' ? d.vdd : p.def.gnd}`), r: p.def.pullOhm });
    }
  }

  // a transistor used as a low-side switch conducts once its gate is seen high (from the round before)
  const gates = all.filter(p => p.type === 'nmos').map(p => { const m = p.def.model; return { g: node(`${p.id}.${m.g}`), s: node(`${p.id}.${m.s}`), on: m.onV, el: { kind: 'r', id: p.id, a: node(`${p.id}.${m.d}`), b: node(`${p.id}.${m.s}`), r: m.onOhm } }; });

  // Supplies depend on voltages (a regulator needs its input), so go round until nothing changes.
  let volts = new Map(), fixed = new Map(), last = '', conflicts = [], cur = new Map(), islands = [], settled = false, live = els;
  for (let round = 0; round < 12; round++) {
    fixed = new Map([[ref, { v: 0, by: 'ground', pin: `${refSrc.id}.${refSrc.def.model.neg}` }]]); conflicts = []; islands = [];
    const fix = (n, v, by, pin) => {
      const had = fixed.get(n);
      if (!had) fixed.set(n, { v, by, pin });
      else conflicts.push({ node: n, a: had, b: { v, by, pin } });
    };
    for (const p of src) if (sources.has(p.id)) {
      const m = p.def.model;
      if (node(`${p.id}.${m.neg}`) !== ref) { islands.push(p.id); continue; }
      fix(node(`${p.id}.${m.pos}`), corner === 'max' ? val(p, 'maxV', m.maxV) : val(p, 'minV', m.minV), p.id, `${p.id}.${m.pos}`);
    }
    const V = pin => { const v = volts.get(node(pin)); return v == null ? null : v; };
    for (const p of all) {
      const m = p.def.model;
      if (p.type === 'regulator') {
        const vin = V(`${p.id}.${m.in}`), en = m.en ? V(`${p.id}.${m.en}`) : Infinity;
        if (vin == null || vin < 0.5 || en == null || en < m.enMinV) continue;
        const target = pick(m, 'out'), drop = corner === 'max' ? 0 : m.dropoutV;
        fix(node(`${p.id}.${m.out}`), Math.max(0, Math.min(target, vin - (drop || 0))), p.id, `${p.id}.${m.out}`);
      }
      if (p.type === 'power-path') {
        const vin = V(`${p.id}.${m.in}`), vbat = V(`${p.id}.${m.bat}`);
        if (vin != null && vin >= m.inMinV) fix(node(`${p.id}.${m.out}`), pick(m, 'out'), p.id, `${p.id}.${m.out}`);
        else if (vbat != null && vbat > 1) fix(node(`${p.id}.${m.out}`), vbat - (corner === 'max' ? 0 : m.batDropV), p.id, `${p.id}.${m.out}`);
      }
    }
    for (const [pin, v] of force) if (!fixed.has(node(pin))) fixed.set(node(pin), { v, by: pin, pin, forced: true });
    const act = els.concat(gates.filter(t => (volts.get(t.g) ?? 0) - (volts.get(t.s) ?? 0) >= t.on).map(t => t.el));
    ({ volts, cur } = linear(act, fixed)); live = act;
    const sig = JSON.stringify([...volts].map(([k, v]) => [k, Math.round(v * 1e4)]).sort());
    if (sig === last) { settled = true; break; }
    last = sig;
  }
  const seen = new Set();
  conflicts = conflicts.filter(c => { const k = [c.node, c.a.pin, c.b.pin].join('|'); if (seen.has(k)) return false; seen.add(k); return true; });
  return {
    node, ref, els: live, fixed, conflicts, islands, settled, volts, currents: cur,
    v: pin => { const x = volts.get(node(pin)); return x == null ? null : x; },
    // current the elements take out of a node (positive = the node supplies it)
    out: n => { let s = 0; for (const e of live) { const i = cur.get(e) || 0; if (e.a === n) s += i; if (e.b === n) s -= i; } return s; },
  };
}
const val = (p, k, d) => p.assume && p.assume[k] ? p.assume[k].value : d;

function linear(els, fixed) {
  let on = new Set(els.filter(e => e.kind === 'd')), volts, cur;
  for (let pass = 0; pass < 40; pass++) {
    const live = els.filter(e => e.a !== e.b && (e.kind === 'r' || on.has(e)));
    // only nets with a path to a known voltage have one themselves; the rest float
    const reach = new Set(fixed.keys());
    for (let grew = true; grew;) { grew = false; for (const e of live) if (reach.has(e.a) !== reach.has(e.b)) { reach.add(e.a); reach.add(e.b); grew = true; } }
    const unk = [...reach].filter(n => !fixed.has(n)), ix = new Map(unk.map((n, i) => [n, i])), N = unk.length;
    const M = Array.from({ length: N }, () => new Float64Array(N + 1));
    for (const e of live) {
      if (!reach.has(e.a)) continue;
      const g = 1 / (e.kind === 'r' ? e.r : RD), off = e.kind === 'd' ? e.vf : 0;   // i(a→b) = g (Va − Vb − off)
      for (const [n, o, s] of [[e.a, e.b, 1], [e.b, e.a, -1]]) {
        if (!ix.has(n)) continue;
        const row = M[ix.get(n)];
        row[ix.get(n)] += g; row[N] += s * g * off;
        if (ix.has(o)) row[ix.get(o)] -= g; else row[N] += g * fixed.get(o).v;
      }
    }
    for (let c = 0; c < N; c++) {
      let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < N; r++) if (r !== c && M[r][c]) { const f = M[r][c] / M[c][c]; for (let k = c; k <= N; k++) M[r][k] -= f * M[c][k]; }
    }
    volts = new Map([...fixed].map(([n, f]) => [n, f.v]));
    unk.forEach((n, i) => volts.set(n, M[i][N] / M[i][i]));
    cur = new Map(); let flip = false;
    for (const e of els) {
      const va = volts.get(e.a), vb = volts.get(e.b), known = va != null && vb != null && e.a !== e.b;
      if (e.kind === 'r') { cur.set(e, known ? (va - vb) / e.r : 0); continue; }
      const i = known && on.has(e) ? (va - vb - e.vf) / RD : 0;
      if (on.has(e) && i < -1e-12) { on.delete(e); flip = true; }
      else if (!on.has(e) && known && va - vb > e.vf + 1e-9) { on.add(e); flip = true; }
      cur.set(e, Math.max(0, i));
    }
    if (!flip) break;
  }
  return { volts, cur };
}

module.exports = { solve, near, val };
