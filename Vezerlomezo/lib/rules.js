// rules.js — Vezérlőmező P3 (E6): flight rules. Written-down conditions → actions for the sessions vrg-link reports, evaluated on
// the board at every report (a ping every 5 s, so time-based rules fire within 5 s) and delivered through the same answer the
// andon uses: `stop` aborts the running main-loop turn, `warn` shows the note as a toast in the session. A rule fires at most once
// per turn. The thresholds for the triage colours (E3) live in the same file.
//   const R = require('./rules.js')
//   R.read(obj) → { ok, rules, triage } | { ok:false, hu }        the file, checked ({ format: 'vrg-flight-rules', version: 1 })
//   R.metrics(session, now) → { turnMin, idleMin, turnTools, turnRefusals, turns }
//   R.fire(session, rules, now) → [rule]                           rules whose condition holds and that have not fired this turn
//   R.load(file) / R.save(file, obj)                                disk, never throws on read (a missing file = the defaults)
'use strict';
const fs = require('fs'), path = require('path');

const METRICS = {
  turnMin: 'a kör percei',
  idleMin: 'percek jelzés nélkül (dolgozik, de semmi nem történik)',
  turnTools: 'eszközhívás a körben',
  turnRefusals: 'tiltás a körben (vrg-guard)',
  turns: 'körök összesen',
};
const OPS = ['>=', '>'];
const ACTIONS = ['stop', 'warn'];
const TRIAGE = { stallMin: 10, contextPct: 80, budgetHuf: 3000, refusals: 3 };

const DEFAULTS = {
  format: 'vrg-flight-rules', version: 1,
  triage: TRIAGE,
  rules: [
    { id: 'tiltas-3', on: true, metric: 'turnRefusals', op: '>=', value: 3, action: 'stop', note: 'Három tiltás egy körben: állj meg, és kérdezd meg a Founder-t.' },
    { id: 'eszkoz-150', on: true, metric: 'turnTools', op: '>=', value: 150, action: 'stop', note: '150 eszközhívás egy körben: állj meg, foglald össze, hol tartasz.' },
    { id: 'kor-45', on: true, metric: 'turnMin', op: '>=', value: 45, action: 'warn', note: 'Ez a kör 45 perce fut: zárd le egy ellenőrizhető lépéssel.' },
    { id: 'csend-10', on: true, metric: 'idleMin', op: '>=', value: 10, action: 'warn', note: '10 perce nincs jel ebből a körből: elakadtál?' },
  ],
};

const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : d);

function read(obj) {
  if (!obj || typeof obj !== 'object' || obj.format !== 'vrg-flight-rules') return { ok: false, hu: 'Ismeretlen formátum (vrg-flight-rules kell).' };
  if (obj.version !== 1) return { ok: false, hu: 'Ismeretlen változat: ' + obj.version };
  const t = obj.triage && typeof obj.triage === 'object' ? obj.triage : {};
  const triage = {
    stallMin: num(t.stallMin, 1, 240, TRIAGE.stallMin), contextPct: num(t.contextPct, 10, 100, TRIAGE.contextPct),
    budgetHuf: num(t.budgetHuf, 0, 1e6, TRIAGE.budgetHuf), refusals: num(t.refusals, 1, 100, TRIAGE.refusals),
  };
  const seen = new Set(), rules = [];
  for (const r of Array.isArray(obj.rules) ? obj.rules.slice(0, 40) : []) {
    if (!r || typeof r !== 'object' || !/^[a-z0-9-]{1,40}$/.test(r.id) || seen.has(r.id)) continue;
    if (!METRICS[r.metric] || !OPS.includes(r.op) || !ACTIONS.includes(r.action)) continue;
    seen.add(r.id);
    rules.push({ id: r.id, on: r.on !== false, metric: r.metric, op: r.op, value: num(r.value, 0, 1e6, 0), action: r.action, note: String(r.note || '').slice(0, 200) });
  }
  return { ok: true, format: 'vrg-flight-rules', version: 1, triage, rules };
}

function metrics(s, now) {
  const working = !!s.turn;
  return {
    turnMin: working && typeof s.turnAt === 'number' ? (now - s.turnAt) / 60000 : 0,
    idleMin: working && typeof s.actAt === 'number' ? (now - s.actAt) / 60000 : 0,
    turnTools: s.turnTools || 0,
    turnRefusals: s.turnRefusals || 0,
    turns: s.turns || 0,
  };
}

function fire(s, rules, now) {
  if (!s.turn) return [];
  const m = metrics(s, now), done = s.firedTurn || [];
  return (rules || []).filter(r => r.on && !done.includes(r.id) && (r.op === '>' ? m[r.metric] > r.value : m[r.metric] >= r.value));
}

function load(file) {
  try { const r = read(JSON.parse(fs.readFileSync(file, 'utf8'))); return r.ok ? r : read(DEFAULTS); } catch (e) { return read(DEFAULTS); }
}
function save(file, obj) {
  const r = read(obj);
  if (!r.ok) return r;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const out = { format: r.format, version: r.version, triage: r.triage, rules: r.rules };
  fs.writeFileSync(file + '.tmp', JSON.stringify(out, null, 2) + '\n');
  fs.renameSync(file + '.tmp', file);
  return r;
}

module.exports = { read, metrics, fire, load, save, DEFAULTS, METRICS, OPS, ACTIONS, TRIAGE };
