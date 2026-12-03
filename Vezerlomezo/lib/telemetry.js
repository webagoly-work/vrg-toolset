// telemetry.js — Vezérlőmező P6 (E13): what a long unattended run did over the night, as series to plot. Read only.
// Sources (all under <work root>\night, written by tools/night/run-night.ps1):
//   state\spend.tsv          one line per finished run: local time, role, item, USD (P5 VM-18; parsed by tools/night/economy.js)
//   logs\<role>\*.jsonl      each run's stream-json: assistant messages carry usage (context = input + cache read + cache
//                            write), the result line carries turns, cost, duration and how it ended
// A night is named by its morning: runs that start from 12:00 the day before up to 12:00 that day.
//   T.read({ nightRoot, repo, night? }) → { available, night, nights, from, to, windows, budget, roles, runs, spend, totals }
'use strict';
const fs = require('fs'), path = require('path');

const pad = n => String(n).padStart(2, '0');
const localIso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
const nightOf = d => { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate()); if (d.getHours() >= 12) m.setDate(m.getDate() + 1); return m.getFullYear() + pad(m.getMonth() + 1) + pad(m.getDate()); };
const NAME = /^(\w{2})-([a-z0-9-]+)-a(\d+)-(\d{2})(\d{2})-(\d{2})(\d{2})\.jsonl$/;
const SAMPLES = 40;

// one run's log → its numbers and its context curve (turn times spread evenly between start and end: the log has no clock)
function parseRun(text) {
  const seen = new Set(); const ctx = []; let out = 0; let result = null;
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line || line[0] !== '{') continue;
    if (/"type"\s*:\s*"result"/.test(line)) { try { result = JSON.parse(line); } catch (e) { /* a cut line */ } continue; }
    if (!/"type"\s*:\s*"assistant"/.test(line)) continue;
    let j; try { j = JSON.parse(line); } catch (e) { continue; }
    const m = j.message || {}; const u = m.usage; if (!u) continue;
    const key = m.id || line.length + ':' + ctx.length;
    if (seen.has(key)) continue;
    seen.add(key);
    ctx.push((u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0));
    out += u.output_tokens || 0;
  }
  return { ctx, out, result };
}

function thin(list, n) {
  if (list.length <= n) return list.map((v, i) => [i, v]);
  const step = (list.length - 1) / (n - 1);
  return Array.from({ length: n }, (_, k) => { const i = Math.round(k * step); return [i, list[i]]; });
}

function read({ nightRoot, repo, night = '' }) {
  if (!nightRoot || !fs.existsSync(nightRoot)) return { available: false, hu: 'Nincs éjszakai napló ezen a gépen.' };
  const E = require(path.join(repo, 'tools', 'night', 'economy.js'));
  let eco = null; try { eco = E.load(); } catch (e) { eco = null; }

  // ---- the runs, from the logs
  const spendAll = (() => {
    const f = path.join(nightRoot, 'state', 'spend.tsv');
    try { return E.readLedger(fs.readFileSync(f, 'utf8')); } catch (e) { return []; }
  })();
  // a log's name has no year: the ledger line of the same run gives it (a copied or checked-out log has a new mtime), else the mtime
  const yearOf = (role, id, mon, day, fallback) => {
    const hit = spendAll.find(x => x.role === role && x.id === id && Math.abs(new Date(x.at.getFullYear(), mon, day) - x.at) < 2 * 86400e3);
    return hit ? hit.at.getFullYear() : fallback;
  };
  const runs = [];
  const logs = path.join(nightRoot, 'logs');
  const roles = fs.existsSync(logs) ? fs.readdirSync(logs, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort() : [];
  for (const role of roles) {
    for (const n of fs.readdirSync(path.join(logs, role))) {
      const m = NAME.exec(n); if (!m) continue;
      const f = path.join(logs, role, n);
      const st = fs.statSync(f);
      const end = new Date(st.mtimeMs);
      let start = new Date(end.getFullYear(), +m[4] - 1, +m[5], +m[6], +m[7]);
      if (start > end) start = new Date(start.getFullYear() - 1, start.getMonth(), start.getDate(), start.getHours(), start.getMinutes());
      const y = yearOf(role, m[2], +m[4] - 1, +m[5], start.getFullYear());
      if (y !== start.getFullYear()) start = new Date(y, start.getMonth(), start.getDate(), start.getHours(), start.getMinutes());
      runs.push({ role, file: f, nn: m[1], id: m[2], attempt: +m[3], start, end, size: st.size });
    }
  }
  const nights = [...new Set(runs.map(r => nightOf(r.start)).concat(spendAll.map(x => nightOf(x.at))))].sort();
  if (!nights.length) return { available: false, hu: 'Még nem futott éjszakai menet.', nights: [] };
  const pick = /^\d{8}$/.test(night) && nights.includes(night) ? night : nights[nights.length - 1];
  const to = new Date(+pick.slice(0, 4), +pick.slice(4, 6) - 1, +pick.slice(6, 8), 12, 0, 0);
  const from = new Date(to.getTime() - 24 * 3600e3);

  const mine = runs.filter(r => r.start >= from && r.start < to).sort((a, b) => a.start - b.start);
  const out = mine.map(r => {
    const p = parseRun(fs.readFileSync(r.file, 'utf8'));
    const res = p.result || {};
    // the result's duration is the run's own clock; without one, the file's last write
    const end = typeof res.duration_ms === 'number' && res.duration_ms > 0 ? new Date(r.start.getTime() + res.duration_ms) : r.end;
    const span = Math.max(1, end - r.start);
    const n = p.ctx.length;
    return {
      role: r.role, id: r.id, nn: r.nn, attempt: r.attempt, start: localIso(r.start), end: localIso(end),
      turns: typeof res.num_turns === 'number' ? res.num_turns : n, cost: typeof res.total_cost_usd === 'number' ? Math.round(res.total_cost_usd * 100) / 100 : null,
      ok: !!p.result && !res.is_error, ended: p.result ? String(res.subtype || (res.is_error ? 'error' : 'success')) : 'nincs eredmény',
      peak: n ? Math.max(...p.ctx) : 0, outTokens: p.out,
      ctx: thin(p.ctx, SAMPLES).map(([i, v]) => [localIso(new Date(r.start.getTime() + (n > 1 ? i / (n - 1) : 0) * span)), v]),
    };
  });
  const spend = spendAll.filter(x => x.at >= from && x.at < to).map(x => ({ at: localIso(x.at), role: x.role, id: x.id, cost: x.cost }));

  // the usage windows that touch the night, and what each one spent (both roles)
  const windows = [];
  if (eco) {
    const first = out.length ? new Date(Math.min(...out.map(r => Date.parse(r.start)))) : spend.length ? E.parseLocal(spend[0].at) : from;
    const last = out.length ? new Date(Math.max(...out.map(r => Date.parse(r.end)))) : spend.length ? E.parseLocal(spend[spend.length - 1].at) : to;
    let w = E.windowAt(eco, first);
    for (let i = 0; i < 8 && w.start <= last; i++) {
      const spent = spend.filter(x => { const t = E.parseLocal(x.at); return t >= w.start && t < w.end; }).reduce((s, x) => s + x.cost, 0);
      windows.push({ start: localIso(w.start), end: localIso(w.end), spent: Math.round(spent * 100) / 100 });
      w = E.windowAt(eco, new Date(w.end.getTime() + 1000));
    }
  }
  const sum = l => Math.round(l.reduce((s, x) => s + (x || 0), 0) * 100) / 100;
  const byRole = [...new Set(out.map(r => r.role).concat(spend.map(x => x.role)))].sort();
  return {
    available: true, night: pick, nights, from: localIso(from), to: localIso(to), windows,
    budget: eco ? { perWindowUsd: eco.budget.perWindowUsd, perHourUsd: eco.budget.perHourUsd } : null,
    roles: byRole, runs: out, spend,
    totals: { runs: out.length, ok: out.filter(r => r.ok).length, cost: spend.length ? sum(spend.map(x => x.cost)) : sum(out.map(r => r.cost)), turns: out.reduce((s, r) => s + (r.turns || 0), 0),
      peak: out.length ? Math.max(...out.map(r => r.peak)) : 0, fromLedger: spend.length > 0 },
  };
}

module.exports = { read, parseRun, nightOf };
