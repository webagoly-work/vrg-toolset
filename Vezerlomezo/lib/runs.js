// runs.js — Vezérlőmező P4 (E5): launch packs versioned and measured.
//   rev       a pack's revision = the first 12 hex of sha256 over what changes a run (workpoint, the switches of each prompt,
//             gate mode, session, mods, fence; not the id, title, note or the request text). At launch the pack is kept once as <runsDir>/packs/<id>@<rev>.json.
//   run       one record per launched session (a ticket), written from what vrg-link reports: turns, tool calls, refusals by
//             tool, andon stops, which flight rules fired, how the last turn ended, minutes, the cost SessionWatch saw, and the
//             Founder's verdict (tests pass / fail, rework yes / no, a note). { format: 'vrg-launch-run', version: 1, … }
//   summary   per pack, per rev: runs, verdicted runs, pass rate, rework rate, averages; newest rev first.
//   const U = require('./runs.js')
//   U.rev(pack) · U.snapshot(dir, pack, rev) · U.readSnapshot(dir, id, rev)
//   U.fromSession(view, { ticket, now, costHuf }) → record     U.upsert(dir, record) → bool (changed)
//   U.verdict(dir, id, { tests, rework, note }) · U.list(dir, { pack, limit }) · U.summary(records)
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const ID_RE = /^\d{8}-\d{6}-[a-z0-9]{4}$/;
const PACK_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const REV_RE = /^[0-9a-f]{12}$/;

const canon = v => (Array.isArray(v) ? '[' + v.map(canon).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v));
// the request text is the task, not the preset: two tasks on one preset share its rev
function rev(pack) {
  const { workpoint, prompt = {}, session, mods, fence } = pack || {};
  const ws = prompt.workspace && Array.isArray(prompt.workspace.prompts) ? prompt.workspace.prompts : [];
  const picks = ws.map(p => (p && p.pick) || null);
  return crypto.createHash('sha256').update(canon({ workpoint, session, mods, fence, gateMode: prompt.gateMode || 'auto', picks })).digest('hex').slice(0, 12);
}

function snapshot(dir, pack, r) {
  if (!PACK_RE.test(pack.id) || !REV_RE.test(r)) return false;
  const f = path.join(dir, 'packs', pack.id + '@' + r + '.json');
  if (fs.existsSync(f)) return false;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(pack, null, 2) + '\n');
  return true;
}
function readSnapshot(dir, id, r) {
  if (!PACK_RE.test(String(id)) || !REV_RE.test(String(r))) return null;
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'packs', id + '@' + r + '.json'), 'utf8')); } catch (e) { return null; }
}

const n = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
function fromSession(v, { ticket, now = Date.now(), costHuf = null, prev = null } = {}) {
  const t = ticket || {};
  return {
    format: 'vrg-launch-run', version: 1,
    id: t.id, pack: t.pack || '', rev: REV_RE.test(t.rev || '') ? t.rev : '', title: t.title || '', workline: t.workline || '', model: t.model || '',
    effort: t.effort || '', permissionMode: t.permissionMode || '',
    session: v.id, at: t.at || new Date(v.startedAt || now).toISOString(), lastAt: new Date(v.lastAt || now).toISOString(),
    minutes: Math.round(n((v.lastAt || now) - (v.startedAt || now)) / 600) / 100,
    turns: n(v.turns), tools: n(v.tools), refusals: n(v.refusals), refusalsByTool: Object.assign({}, v.refusalsByTool || {}),
    stops: n(v.stops), fired: Object.assign({}, v.firedCount || {}), lastEnd: v.lastEnd || '', ended: !v.live,
    costHuf: typeof costHuf === 'number' ? costHuf : prev && typeof prev.costHuf === 'number' ? prev.costHuf : null,
    verdict: prev && prev.verdict ? prev.verdict : { tests: null, rework: null, note: '' },
  };
}

function read(dir, id) {
  if (!ID_RE.test(String(id))) return null;
  try { const r = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8')); return r && r.format === 'vrg-launch-run' && r.version === 1 ? r : null; } catch (e) { return null; }
}
function write(dir, rec) {
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, rec.id + '.json');
  fs.writeFileSync(f + '.tmp', JSON.stringify(rec, null, 2) + '\n');
  fs.renameSync(f + '.tmp', f);
}
/** Writes the record when anything but the clock changed; true when it wrote. */
function upsert(dir, rec) {
  if (!rec || !ID_RE.test(String(rec.id))) return false;
  const prev = read(dir, rec.id);
  const strip = r => JSON.stringify(Object.assign({}, r, { lastAt: '', minutes: 0 }));
  if (prev && strip(prev) === strip(rec) && Math.abs(prev.minutes - rec.minutes) < 1) return false;
  write(dir, rec);
  return true;
}

function verdict(dir, id, v) {
  const rec = read(dir, id);
  if (!rec) return { ok: false, hu: 'Nincs ilyen futás.' };
  const b = x => (x === true || x === false ? x : null);
  rec.verdict = { tests: v.tests === 'pass' || v.tests === 'fail' ? v.tests : null, rework: b(v.rework), note: String(v.note || '').slice(0, 300) };
  write(dir, rec);
  return { ok: true, run: rec, hu: 'Értékelés mentve.' };
}

function list(dir, { pack, limit = 50 } = {}) {
  let names = [];
  try { names = fs.readdirSync(dir).filter(f => /^\d{8}-\d{6}-[a-z0-9]{4}\.json$/.test(f)).sort().reverse(); } catch (e) { return []; }
  const out = [];
  for (const f of names) {
    const r = read(dir, f.slice(0, -5));
    if (r && (!pack || r.pack === pack)) out.push(r);
    if (out.length >= limit) break;
  }
  return out;
}

const avg = (xs, f) => (xs.length ? Math.round(xs.reduce((s, x) => s + n(f(x)), 0) / xs.length * 10) / 10 : null);
function summary(records) {
  const byRev = new Map();
  for (const r of records) { const k = r.rev || '?'; if (!byRev.has(k)) byRev.set(k, []); byRev.get(k).push(r); }
  return [...byRev.entries()].map(([r, xs]) => {
    const judged = xs.filter(x => x.verdict && x.verdict.tests);
    const reworked = xs.filter(x => x.verdict && x.verdict.rework !== null);
    const costs = xs.filter(x => typeof x.costHuf === 'number');
    return {
      rev: r, runs: xs.length, first: xs.map(x => x.at).sort()[0], last: xs.map(x => x.at).sort().pop(),
      judged: judged.length, passRate: judged.length ? judged.filter(x => x.verdict.tests === 'pass').length / judged.length : null,
      reworkRate: reworked.length ? reworked.filter(x => x.verdict.rework).length / reworked.length : null,
      turns: avg(xs, x => x.turns), tools: avg(xs, x => x.tools), refusals: avg(xs, x => x.refusals), stops: avg(xs, x => x.stops),
      minutes: avg(xs, x => x.minutes), costHuf: costs.length ? Math.round(avg(costs, x => x.costHuf)) : null,
    };
  }).sort((a, b) => String(b.last).localeCompare(String(a.last)));
}

module.exports = { rev, snapshot, readSnapshot, fromSession, read, upsert, verdict, list, summary, ID_RE, REV_RE };
