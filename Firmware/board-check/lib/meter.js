// meter.js — what to touch with the multimeter before and after power, worked out from the netlist.
// The step between a correct drawing and a safe board.
'use strict';
const { solve } = require('./solve');
const { checkAll, states, fmt } = require('./rules');

function sheet(b) {
  const r = checkAll(b), nets = [...b.nets.values()].filter(n => n.pins.length > 1);
  const gnd = nets.find(n => n.pins.some(p => { const [a, c] = b.splitPin(p); return b.parts.get(a).def.pins[c].role === 'ground'; }));
  const supplies = nets.filter(n => n.kind === 'supply'), l = [`# Meter sheet: ${b.name}`, ''];
  if (r.verdict === 'stop') l.push('**The drawing itself has a STOP. Fix that first; this sheet is only for tracing the fault.**', '');
  l.push('Take the battery out and unplug USB. All switches off unless a step says otherwise.', '', '## A. No power: supplies against ground (ohms)', '',
    'A reading that stays near 0 Ω is a short: stop. The value may start low and climb while capacitors fill.', '', '| Net | Touch | Must not be | Read |', '|---|---|---|---|');
  const g = gnd ? gnd.pins[0] : '(no ground net)';
  for (const n of supplies) l.push(`| ${n.id} | ${n.pins[0]} and ${g} | near 0 Ω | |`);
  l.push('', '## B. No power: each wire is there (beep)', '', '| Net | From | To (each must beep) | Done |', '|---|---|---|---|');
  for (const n of nets) l.push(`| ${n.id} | ${n.pins[0]} | ${n.pins.slice(1).join(', ')} | |`);
  const mcu = [...b.parts.values()].find(p => p.def.kind === 'mcu');
  if (mcu) {
    const used = Object.keys(mcu.def.pins).filter(k => b.pinNet.has(`${mcu.id}.${k}`) && !['ground', 'power-in'].includes(mcu.def.pins[k].role));
    l.push('', '## C. No power: neighbours do not touch', '', `Between each pair of neighbouring wired pins of ${mcu.id} there must be **no** beep. Wired pins: ${used.join(', ')}.`);
  }
  l.push('', '## D. Power on, one supply at a time (volts against ground)', '');
  for (const s of states(b).list.filter(x => !x.button)) {
    const o = { sources: new Set(s.sources), closed: new Set(s.closed) }, lo = solve(b, { ...o, corner: 'min' }), hi = solve(b, { ...o, corner: 'max' });
    l.push(`**${s.id}**`, '', '| Net | Expect | Read |', '|---|---|---|');
    for (const n of supplies) {
      const p = n.pins[0], x = lo.v(p), y = hi.v(p);
      l.push(`| ${n.id} | ${y == null ? 'nothing defined (may drift)' : y < 0.05 ? '0 V' : Math.abs(y - x) < 0.02 ? fmt.V(y) : `${fmt.V(Math.min(x, y))} to ${fmt.V(y)}`} | |`);
    }
    l.push('');
  }
  l.push('Stop at the first reading that is off. The ranges come from draft part data and ignore the load.');
  return l.join('\n') + '\n';
}
module.exports = { sheet };
