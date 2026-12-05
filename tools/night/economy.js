#!/usr/bin/env node
// economy.js - the night's spending rules (Vezerlomezo P5: VM-18 budget per usage window, VM-19 model / effort / cap
// per part, VM-20 allow-list, environment and test baselines). The rules are data in economy.json
// ({ format: 'vrg-night-economy', version: 1 }); the decisions are here so the tests test the real thing and
// run-night.ps1 stays thin (it asks this file and does what the JSON answer says).
//
//   node economy.js config  --role quality --full <work root>     -> { allow, env, pathPrepend, baseline, budget }
//   node economy.js profile --role quality --item planner-src [--part] [--part-profile name]
//                                                                  -> { name, model, effort, maxBudgetUsd }
//   node economy.js gate    --role quality --item planner-src --ledger <spend.tsv> [--final] [--now yyyy-MM-ddTHH:mm:ss]
//                                                                  -> { go, waitMin, reason, window, windowSpent, hourSpent }
//   node economy.js denied  <logs dir> [more dirs]                 -> the denied command shapes of a night, most first
//   --economy <file>  another rules file (tests)
//
// The spend ledger (<work root>\night\state\spend.tsv) is written by run-night.ps1, one line per finished run:
//   <local time yyyy-MM-ddTHH:mm:ss> TAB <role> TAB <item id> TAB <cost in USD>
// Lines starting with # are comments (the first one names the format: # vrg-night-spend v1).
'use strict';
const fs = require('fs');
const path = require('path');

const FORMAT = 'vrg-night-economy';
const VERSION = 1;
const DEFAULT_FILE = path.join(__dirname, 'economy.json');
const ROLES = ['quality', 'observer'];
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const num = v => typeof v === 'number' && isFinite(v);

// ------------------------------------------------------------------ the rules file
function validate(e) {
  const err = [];
  if (!isObj(e)) return ['not an object'];
  if (e.format !== FORMAT) return ["unknown format '" + e.format + "' (expected " + FORMAT + ')'];
  if (e.version !== VERSION) return ['unknown ' + FORMAT + ' version ' + e.version + ' (this reader knows ' + VERSION + ')'];
  const w = e.windows || {};
  if (!/^\d{1,2}:\d{2}$/.test(String(w.anchor || ''))) err.push('windows.anchor: HH:mm expected');
  if (!num(w.hours) || w.hours <= 0 || w.hours > 24) err.push('windows.hours: 1..24 expected');
  const b = e.budget || {};
  for (const k of ['perWindowUsd', 'perHourUsd', 'maxWaitMin']) if (!num(b[k]) || b[k] <= 0) err.push('budget.' + k + ': a positive number expected');
  const pr = e.profiles || {};
  if (!isObj(pr) || !Object.keys(pr).length) err.push('profiles: at least one expected');
  for (const [n, p] of Object.entries(isObj(pr) ? pr : {})) {
    if (!p || typeof p.model !== 'string' || !p.model) err.push('profiles.' + n + '.model: missing');
    if (p && !EFFORTS.includes(p.effort)) err.push('profiles.' + n + '.effort: one of ' + EFFORTS.join(' / '));
    if (p && p.maxBudgetUsd !== undefined && !(num(p.maxBudgetUsd) && p.maxBudgetUsd > 0)) err.push('profiles.' + n + '.maxBudgetUsd: a positive number');
  }
  for (const role of ROLES) {
    const a = (e.assign || {})[role];
    if (!isObj(a)) { err.push('assign.' + role + ': missing'); continue; }
    const names = [['default', a.default]].concat(
      Object.entries(a.items || {}).map(([k, v]) => ['items.' + k, v]),
      Object.entries(a.parts || {}).map(([k, v]) => ['parts.' + k, v]));
    for (const [where, n] of names) if (!pr[n]) err.push('assign.' + role + '.' + where + ": no profile '" + n + "'");
  }
  if (e.allow !== undefined && !(Array.isArray(e.allow) && e.allow.every(s => typeof s === 'string' && /^\w+\(.+\)$/.test(s)))) err.push('allow: a list of Tool(pattern) rules');
  return err;
}

function load(file) {
  const f = file || DEFAULT_FILE;
  let e;
  try { e = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch (x) { throw new Error(f + ': not readable JSON (' + x.message + ')'); }
  const err = validate(e);
  if (err.length) throw new Error(f + ':\n  - ' + err.join('\n  - '));
  return e;
}

// ------------------------------------------------------------------ VM-19: which model, effort and cap
function profile(e, role, itemId, o = {}) {
  const a = e.assign[role];
  if (!a) throw new Error('unknown role ' + role);
  const name = (o.partProfile && e.profiles[o.partProfile] && o.partProfile)
    || (a.items || {})[itemId]
    || (o.part ? (a.parts || {})[itemId] : null)
    || a.default;
  const p = e.profiles[name];
  return { name, model: p.model, effort: p.effort, maxBudgetUsd: p.maxBudgetUsd === undefined ? null : p.maxBudgetUsd };
}

// ------------------------------------------------------------------ time (local, as the PC's clock shows it)
const pad = n => String(n).padStart(2, '0');
const fmt = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
function parseLocal(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(s || ''));
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
}

// The usage window that holds `now`: windows of `hours` counted from the most recent anchor (21:00 -> 21-02, 02-07, 07-12).
function windowAt(e, now) {
  const [h, m] = e.windows.anchor.split(':').map(Number);
  let a = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
  if (a > now) a = new Date(a.getFullYear(), a.getMonth(), a.getDate() - 1, h, m, 0);
  const len = e.windows.hours * 3600e3;
  const k = Math.floor((now - a) / len);
  const start = new Date(a.getTime() + k * len);
  return { start, end: new Date(start.getTime() + len) };
}

// ------------------------------------------------------------------ the ledger
function readLedger(text) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [at, role, id, cost] = line.split('\t');
    const d = parseLocal(at); const c = Number(cost);
    if (d && isFinite(c)) out.push({ at: d, role, id, cost: c });
  }
  return out.sort((x, y) => x.at - y.at);
}

// ------------------------------------------------------------------ VM-18: may the next run start now?
function gate(e, entries, now, o = {}) {
  const w = windowAt(e, now);
  const inWin = entries.filter(x => x.at >= w.start && x.at <= now);
  const hourAgo = new Date(now.getTime() - 3600e3);
  const inHour = entries.filter(x => x.at > hourAgo && x.at <= now);
  const sum = l => Math.round(l.reduce((s, x) => s + x.cost, 0) * 100) / 100;
  const res = { go: true, waitMin: 0, reason: '', window: { start: fmt(w.start), end: fmt(w.end) }, windowSpent: sum(inWin), hourSpent: sum(inHour) };
  if (o.final) { res.reason = 'closing run: never held back'; return res; }
  const B = e.budget;
  const cap = m => Math.max(1, Math.min(B.maxWaitMin, Math.ceil(m)));
  if (res.windowSpent >= B.perWindowUsd) {
    return Object.assign(res, { go: false, waitMin: cap((w.end - now) / 60e3 + 1), reason: 'window budget $' + B.perWindowUsd + ' spent ($' + res.windowSpent + ' since ' + fmt(w.start).slice(11, 16) + ')' });
  }
  if (res.hourSpent >= B.perHourUsd) {
    // wait until enough of the last hour's runs have dropped out of it
    let s = res.hourSpent; let free = now;
    for (const x of inHour) { s -= x.cost; free = new Date(x.at.getTime() + 3600e3); if (s < B.perHourUsd) break; }
    return Object.assign(res, { go: false, waitMin: cap((free - now) / 60e3 + 1), reason: 'hourly pace $' + B.perHourUsd + ' reached ($' + res.hourSpent + ' in the last hour)' });
  }
  return res;
}

// ------------------------------------------------------------------ VM-20: allow-list, environment, baseline
function config(e, role, full) {
  const exp = s => String(s).split('{full}').join(full || '');
  const env = {}; const pre = [];
  const envRole = (e.env || {})[role] || {};
  const prepend = (((e.env || {}).pathPrepend) || {})[role] || [];
  // the environment only applies when the tool it points at is there (JAVA_HOME -> the JDK folder)
  const present = p => { try { return fs.existsSync(process.platform === 'win32' ? p : p.replace(/\\/g, '/')); } catch (x) { return false; } };
  const home = envRole.JAVA_HOME ? exp(envRole.JAVA_HOME) : null;
  const applies = !home || present(home);
  if (applies) {
    for (const [k, v] of Object.entries(envRole)) env[k] = exp(v);
    for (const p of prepend) pre.push(exp(p));
  }
  return {
    format: 'vrg-night-economy-config', version: 1, role,
    allow: (e.allow || []).slice(),
    env, pathPrepend: pre, envSkipped: applies ? null : 'missing: ' + home,
    baseline: Object.assign({ enabled: false, timeoutMin: 10, tailLines: 40 }, e.baseline || {}),
    budget: e.budget, windows: e.windows,
  };
}

// The shape a denied call is counted under: the tool, and for a shell the command's first word or two
// (git status, node tools/x.js, npm run) - the level an allow rule is written at.
function shapeOf(tool, input) {
  const t = String(tool || '?');
  if (!/^(Bash|PowerShell)$/.test(t)) return t;
  let c = String((input && input.command) || '').trim().replace(/^(cd\s+\S+\s*(&&|;)\s*)+/, '');
  const w = c.split(/\s+/).filter(Boolean);
  if (!w.length) return t + '()';
  let s = w[0];
  if (/^(git|npm|npx|gh|dotnet|gradle|gradlew|\.\/gradlew|cargo|pip|python|py)$/.test(w[0]) && w[1]) {
    s = w[0] + ' ' + (w[1] === '-C' && w[3] ? '-C * ' + w[3] : w[1]);
  } else if (w[0] === 'node' && w[1]) {
    s = 'node ' + (w[1].startsWith('-') ? w[1] : w[1].replace(/\\/g, '/'));
  }
  return t + '(' + s + ')';
}

function denied(dirs) {
  const counts = new Map(); let runs = 0, total = 0;
  const files = [];
  const walk = d => { for (const n of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, n.name); if (n.isDirectory()) walk(p); else if (n.name.endsWith('.jsonl')) files.push(p); } };
  for (const d of dirs) walk(d);
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(l => l.includes('"type":"result"'));
    if (!lines.length) continue;
    let r; try { r = JSON.parse(lines[lines.length - 1]); } catch (x) { continue; }
    runs++;
    for (const d of r.permission_denials || []) {
      total++;
      const k = shapeOf(d.tool_name, d.tool_input);
      counts.set(k, (counts.get(k) || 0) + 1);
    }
  }
  const shapes = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([shape, n]) => ({ shape, n, rule: shape.endsWith(')') ? shape.replace(/\)$/, '*)') : shape }));
  return { runs, total, shapes };
}

// ------------------------------------------------------------------ the command line
function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) o[k] = true; else { o[k] = v; i++; } }
    else o._.push(a);
  }
  return o;
}

function main(argv) {
  const o = args(argv);
  const cmd = o._[0];
  const out = v => process.stdout.write(JSON.stringify(v, null, 1) + '\n');
  if (cmd === 'denied') {
    const r = denied(o._.slice(1));
    if (o.json) return out(r);
    console.log(r.total + ' denied calls in ' + r.runs + ' runs');
    for (const s of r.shapes) console.log(String(s.n).padStart(5) + '  ' + s.rule);
    return;
  }
  const e = load(o.economy);
  const role = o.role;
  if (!ROLES.includes(role)) throw new Error('--role quality|observer');
  if (cmd === 'config') return out(config(e, role, o.full));
  if (cmd === 'profile') return out(profile(e, role, o.item, { part: !!o.part, partProfile: o['part-profile'] }));
  if (cmd === 'gate') {
    const now = o.now ? parseLocal(o.now) : new Date();
    if (!now) throw new Error('--now: yyyy-MM-ddTHH:mm[:ss]');
    let text = '';
    if (o.ledger && fs.existsSync(o.ledger)) text = fs.readFileSync(o.ledger, 'utf8');
    return out(gate(e, readLedger(text), now, { final: !!o.final }));
  }
  throw new Error('usage: economy.js config|profile|gate|denied (see the head of this file)');
}

if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (x) { process.stderr.write('economy.js: ' + x.message + '\n'); process.exit(1); }
}

module.exports = { FORMAT, VERSION, validate, load, profile, windowAt, readLedger, gate, config, shapeOf, denied, parseLocal, fmt };
