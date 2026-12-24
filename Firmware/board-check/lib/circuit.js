// circuit.js — chosen sub-circuits for ngspice (WASM, npm eecircuit-engine, pinned in package.json).
// The netlist text is always made; it only runs when the engine is installed (npm ci in this folder).
'use strict';
const { solve } = require('./solve');
const num = x => Number(x).toExponential(6);

// I2C rise: the real pull-up on a net of the board, released at 1 µs
function i2cRise(b, netId, pF) {
  const n = b.nets.get(netId); if (!n) throw new Error(`no net "${netId}"`);
  const cfg = (b.raw.i2c || {})[n.bus] || {}, C = pF || cfg.pF || 100, hz = cfg.hz || 100e3;
  const src = new Set([...b.parts.values()].filter(p => p.type === 'source').map(p => p.id)), sw = new Set([...b.parts.values()].filter(p => p.type === 'switch').map(p => p.id));
  const s = solve(b, { sources: src, closed: sw, corner: 'max' }), at = s.node(n.pins[0]);
  const ups = s.els.filter(e => e.kind === 'r' && (e.a === at || e.b === at)).map(e => ({ r: e.r, f: s.fixed.get(e.a === at ? e.b : e.a) })).filter(x => x.f && x.f.v > 0.5);
  if (!ups.length) throw new Error(`net ${netId} has no pull-up to a supply`);
  const r = 1 / ups.reduce((t, x) => t + 1 / x.r, 0), v = ups[0].f.v, stop = 1e-6 + 8 * r * C * 1e-12;
  return {
    title: `I2C rise on ${netId}`, given: { pullUpOhm: r, capacitancePF: C, supplyV: v, speedHz: hz },
    spice: `i2c rise ${netId.replace(/[^\w]/g, '_')}\nV1 vdd 0 ${num(v)}\nR1 vdd line ${num(r)}\nC1 line 0 ${num(C * 1e-12)}\nS1 line 0 ctl 0 pull\nVc ctl 0 PULSE(1 0 1u 1n 1n 1 2)\n.model pull SW(vt=0.5 ron=20 roff=1e9)\n.tran ${num(stop / 4000)} ${num(stop)}\n.end`,
    read: ({ t, v: vv }) => {
      const y = vv('line'), cross = k => { for (let i = 1; i < y.length; i++) if (t[i] > 1e-6 && y[i] >= k * v && y[i - 1] < k * v) return t[i - 1] + (t[i] - t[i - 1]) * (k * v - y[i - 1]) / (y[i] - y[i - 1]); return null; };
      const a = cross(0.3), z = cross(0.7), ns = a != null && z != null ? Math.round((z - a) * 1e9) : null, lim = hz <= 100e3 ? 1000 : hz <= 400e3 ? 300 : 120;
      return { riseNs: ns, allowedNs: lim, ok: ns == null ? null : ns <= lim };
    },
  };
}

// Supply dip: a load step on a rail that has only its capacitor and the wiring behind it
function supplyDip({ railV, sourceOhm, capF, esrOhm = 0.01, loadA, minV }) {
  for (const [k, x] of Object.entries({ railV, sourceOhm, capF, esrOhm, loadA, minV })) if (!(Number.isFinite(x) && x > 0)) throw new Error(`${k} must be a number above 0`);
  const tau = sourceOhm * capF, stop = Math.max(20e-6, 10 * tau);
  return {
    title: 'Supply dip on a load step', given: { railV, sourceOhm, capF, esrOhm, loadA, minV },
    note: 'The supply is a plain resistor here; a real regulator reacts in its own time, so this is only a first look.',
    spice: `supply dip\nV1 src 0 ${num(railV)}\nR1 src rail ${num(sourceOhm)}\nR2 rail cap ${num(esrOhm)}\nC1 cap 0 ${num(capF)}\nI1 rail 0 PULSE(0 ${num(loadA)} ${num(stop / 10)} 1u 1u 1 2)\n.tran ${num(stop / 4000)} ${num(stop)}\n.end`,
    read: ({ v: vv }) => { const low = Math.min(...vv('rail')); return { lowestV: Math.round(low * 1000) / 1000, minV, ok: low >= minV }; },
  };
}

let engine = null, busy = Promise.resolve();
async function load() {
  if (engine) return engine;
  let Simulation; try { ({ Simulation } = await import('eecircuit-engine')); } catch { return null; }
  const s = new Simulation(); await s.start(); return engine = s;
}
function run(c) {
  const job = busy.then(async () => {
    const base = { title: c.title, given: c.given, ...(c.note ? { note: c.note } : {}), spice: c.spice }, s = await load();
    if (!s) return { ...base, ran: false, why: 'ngspice is not installed here: run "npm ci --ignore-scripts" in Firmware/board-check' };
    s.setNetList(c.spice); const r = await s.runSim(), col = n => { const d = r.data.find(x => x.name === n); if (!d) throw new Error(`ngspice gave no ${n}`); return d.values; };
    return { ...base, ran: true, result: c.read({ t: col('time'), v: n => col(`v(${n})`) }) };
  });
  busy = job.catch(() => {}); return job;
}
module.exports = { i2cRise, supplyDip, run, load };
