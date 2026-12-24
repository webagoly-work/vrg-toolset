// format.js — reads and validates the two files the checker works on: `vrg-netlist` (a board as wired)
// and `vrg-part` (one part's pins and limits, each number with its source). Unknown stays null.
'use strict';
const fs = require('fs'), path = require('path');

const PARTS_DIR = path.join(__dirname, '..', 'parts');
const BOARDS_DIR = path.join(__dirname, '..', 'boards');
const ROLES = ['power-in', 'ground', 'in', 'out', 'io', 'od', 'passive', 'reserved', 'nc'];
const MODES = ['in', 'out', 'od', 'analog', 'off'];
const MODELS = ['source', 'regulator', 'power-path', 'resistor', 'capacitor', 'diode', 'switch', 'button', 'nmos'];
const ID = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// "4.7k" "4k7" "100" "0R1" "10M" "100n" "2u2" → a number in ohms or farads
function parseValue(s) {
  if (typeof s === 'number') return Number.isFinite(s) && s >= 0 ? s : null;
  const m = /^\s*(\d*\.?\d+|\d+\.)\s*([pnuµmRkKM]?)(\d*)\s*(?:F|Ω|ohm)?\s*$/.exec(String(s == null ? '' : s));
  if (!m) return null;
  if (m[3] && (!m[2] || m[1].includes('.'))) return null;
  const mul = { '': 1, R: 1, p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6 }[m[2]];
  return Number(m[3] ? m[1] + '.' + m[3] : m[1]) * mul;
}

function head(o, format) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('not a JSON object');
  if (o.format !== format) throw new Error(`format is "${o.format}", expected "${format}"`);
  if (o.version !== 1) throw new Error(`${format} version ${o.version} is not known (this reader knows 1)`);
}

function checkPart(p) {
  head(p, 'vrg-part');
  const errs = [];
  if (!/^[a-z0-9][a-z0-9.-]*$/.test(p.id || '')) errs.push('id: lower-case letters, digits, dot and dash only');
  if (!p.pins || typeof p.pins !== 'object') throw new Error(`part ${p.id}: no pins`);
  for (const [n, d] of Object.entries(p.pins)) {
    if (!ROLES.includes(d.role)) errs.push(`pin ${n}: unknown role "${d.role}"`);
    if (d.vdd && !own(p.pins, d.vdd)) errs.push(`pin ${n}: vdd names no pin (${d.vdd})`);
    if (d.pull && !own(p.pins, d.pull.to)) errs.push(`pin ${n}: pull names no pin (${d.pull.to})`);
  }
  if (p.model) {
    if (!MODELS.includes(p.model.type)) errs.push(`model: unknown type "${p.model.type}"`);
    for (const k of ['a', 'b', 'pos', 'neg', 'in', 'out', 'bat', 'en', 'g', 'd', 's']) if (p.model[k] && !own(p.pins, p.model[k])) errs.push(`model.${k}: no pin ${p.model[k]}`);
  }
  if (errs.length) throw new Error(`part ${p.id}: ${errs.join('; ')}`);
  return p;
}

function loadPart(id, dir = PARTS_DIR) {
  if (!/^[a-z0-9][a-z0-9.-]*$/.test(String(id)) || String(id).includes('..')) throw new Error(`bad part id "${id}"`);
  const f = path.join(dir, id + '.json');
  if (!fs.existsSync(f)) throw new Error(`no part file for "${id}"`);
  const p = checkPart(JSON.parse(fs.readFileSync(f, 'utf8')));
  if (p.id !== id) throw new Error(`parts/${id}.json carries the id "${p.id}"`);
  return p;
}
const listParts = (dir = PARTS_DIR) => fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();

// raw netlist → the working board: { raw, name, parts: Map, nets: Map, pinNet: Map, setup }
function build(raw, { getPart = loadPart } = {}) {
  head(raw, 'vrg-netlist');
  const errs = [], parts = new Map(), nets = new Map(), pinNet = new Map();
  for (const p of raw.parts || []) {
    if (!ID.test(p.id || '')) { errs.push(`part id "${p.id}" is not usable`); continue; }
    if (parts.has(p.id)) { errs.push(`part ${p.id} is listed twice`); continue; }
    let def; try { def = getPart(p.part); } catch (e) { errs.push(`${p.id}: ${e.message}`); continue; }
    const type = def.model && def.model.type;
    const value = type === 'resistor' || type === 'capacitor' ? parseValue(p.value) : null;
    if (type === 'resistor' && !(value > 0)) errs.push(`${p.id}: resistor value "${p.value}" cannot be read`);
    if (type === 'capacitor' && !(value > 0)) errs.push(`${p.id}: capacitor value "${p.value}" cannot be read`);
    for (const [k, a] of Object.entries(p.assume || {})) if (!a || !Number.isFinite(a.value) || !a.why) errs.push(`${p.id}: assume.${k} needs a value and a why`);
    parts.set(p.id, { ...p, def, type, value });
  }
  const splitPin = s => { const i = String(s).indexOf('.'); return [String(s).slice(0, i), String(s).slice(i + 1)]; };
  const known = s => { const [a, b] = splitPin(s); const p = parts.get(a); return !p ? `no part ${a}` : !own(p.def.pins, b) ? `${a} (${p.def.id}) has no pin ${b}` : null; };
  for (const n of raw.nets || []) {
    if (!n.id || typeof n.id !== 'string') { errs.push('a net has no id'); continue; }
    if (nets.has(n.id)) { errs.push(`net ${n.id} is listed twice`); continue; }
    nets.set(n.id, { ...n, pins: [...(n.pins || [])] });
    for (const pin of n.pins || []) {
      const bad = known(pin); if (bad) { errs.push(`net ${n.id}: ${bad}`); continue; }
      if (pinNet.has(pin)) { errs.push(`${pin} is on two nets: ${pinNet.get(pin)} and ${n.id}`); continue; }
      pinNet.set(pin, n.id);
    }
  }
  for (const [pin, s] of Object.entries(raw.pinSetup || {})) {
    const bad = known(pin); if (bad) errs.push(`pinSetup: ${bad}`);
    if (!s || !MODES.includes(s.mode)) errs.push(`pinSetup ${pin}: mode must be one of ${MODES.join(', ')}`);
    if (s && s.pull && !['up', 'down', 'none'].includes(s.pull)) errs.push(`pinSetup ${pin}: pull must be up, down or none`);
  }
  for (const s of raw.states || []) {
    for (const id of s.sources || []) if (!parts.has(id) || parts.get(id).type !== 'source') errs.push(`state ${s.id}: ${id} is not a source`);
    for (const id of s.closed || []) if (!parts.has(id) || !['switch', 'button'].includes(parts.get(id).type)) errs.push(`state ${s.id}: ${id} is not a switch or button`);
  }
  if (![...parts.values()].some(p => p.type === 'source')) errs.push('the board has no power source');
  if (errs.length) throw Object.assign(new Error(`netlist "${raw.name}": ${errs.join('; ')}`), { errors: errs });
  return { raw, name: raw.name, parts, nets, pinNet, setup: raw.pinSetup || {}, splitPin };
}

const boardFile = (name, dir = BOARDS_DIR) => {
  if (!ID.test(String(name))) throw new Error(`bad board name "${name}"`);
  return path.join(dir, name + '.netlist.json');
};
function readBoard(name, dir) {
  const f = boardFile(name, dir);
  if (!fs.existsSync(f)) throw new Error(`no board "${name}" (known: ${listBoards(dir).join(', ') || 'none'})`);
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}
const listBoards = (dir = BOARDS_DIR) => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.netlist.json')).map(f => f.slice(0, -13)).sort() : [];

module.exports = { build, checkPart, loadPart, listParts, readBoard, listBoards, boardFile, parseValue, PARTS_DIR, BOARDS_DIR };
