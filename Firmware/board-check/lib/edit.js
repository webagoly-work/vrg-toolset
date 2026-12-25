// edit.js — changes to a netlist: applied to a copy, checked, and only then written.
'use strict';
const OPS = ['add_part', 'remove_part', 'connect', 'disconnect', 'set_pin'];
function apply(raw, ops) {
  const r = JSON.parse(JSON.stringify(raw)), log = []; r.parts ||= []; r.nets ||= []; r.pinSetup ||= {};
  const drop = pin => { for (const n of r.nets) { const i = n.pins.indexOf(pin); if (i >= 0) { n.pins.splice(i, 1); log.push(`- ${pin} off ${n.id}`); } } };
  for (const o of ops) {
    if (o.op === 'add_part') { const { op, ...p } = o; if (r.parts.some(x => x.id === p.id)) throw new Error(`part ${p.id} is already there`); r.parts.push(p); log.push(`+ part ${p.id} (${p.part})`); }
    else if (o.op === 'remove_part') { if (!r.parts.some(x => x.id === o.id)) throw new Error(`no part ${o.id}`); r.nets.flatMap(n => n.pins).filter(p => p.startsWith(o.id + '.')).forEach(drop); for (const k of Object.keys(r.pinSetup)) if (k.startsWith(o.id + '.')) delete r.pinSetup[k]; r.parts = r.parts.filter(x => x.id !== o.id); log.push(`- part ${o.id}`); }
    else if (o.op === 'connect') { if (!o.net || !o.pin) throw new Error('connect needs net and pin'); drop(o.pin); let n = r.nets.find(x => x.id === o.net); if (!n) { n = { id: o.net, kind: o.kind || 'signal', pins: [] }; r.nets.push(n); log.push(`+ net ${o.net}`); } n.pins.push(o.pin); log.push(`+ ${o.pin} on ${o.net}`); }
    else if (o.op === 'disconnect') { if (!r.nets.some(n => n.pins.includes(o.pin))) throw new Error(`${o.pin} is on no net`); drop(o.pin); }
    else if (o.op === 'set_pin') { if (!o.pin || !o.setup) throw new Error('set_pin needs pin and setup'); r.pinSetup[o.pin] = o.setup; log.push(`~ ${o.pin} ${JSON.stringify(o.setup)}`); }
    else throw new Error(`unknown op "${o.op}" (known: ${OPS.join(', ')})`);
  }
  r.nets = r.nets.filter(n => n.pins.length || (raw.nets || []).some(x => x.id === n.id && !x.pins.length));
  return { raw: r, log };
}
module.exports = { apply, OPS };
