// learn.js — Vezérlőmező P4 (E12): the self-improving loop. What the runs, the flight rules and Divergence show is turned into
// proposals; nothing changes until the Founder accepts one. Accepting a `rule` proposal changes control/flight-rules.json, a
// `switch` proposal turns a Kokpit switch on in a launch pack, a `revert` proposal puts back an earlier pack revision (packs.save
// keeps the replaced file in _previous/). A `note` proposal changes nothing here: it carries a Q-row draft for the decision log
// (Stack/DECISIONS.md is written only through the Stack's own gateway, after its diff is approved). Every proposal has a Q row.
//   const A = require('./learn.js')
//   A.propose({ runs, rules, signals, packs }) → [proposal]   proposal = { id, kind, title, why, apply, qrow }
//   A.readDecisions(file) / A.decide(file, id, decision)        { format: 'vrg-learn-decisions', version: 1, decided: { id: { status, at } } }
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const WINDOW = 20;           // the newest runs looked at
const pct = x => Math.round(x * 100) + '%';
const hid = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const qrow = (id, question, proposal) => '| VM-L' + id.slice(0, 4).toUpperCase() + ' | ' + question.replace(/\|/g, '/') + ' | — | ' + proposal.replace(/\|/g, '/') + ' |';

const firstPick = pack => {
  const ws = pack && pack.prompt && pack.prompt.workspace;
  const p = ws && Array.isArray(ws.prompts) ? ws.prompts[0] : null;
  return p && p.pick && Array.isArray(p.pick.on) ? p.pick.on : [];
};

function propose({ runs = [], rules = { rules: [] }, signals = null, packs = [] } = {}) {
  const out = [];
  const add = (key, kind, title, why, apply, question, proposal) => {
    const id = hid(key);
    out.push({ id, kind, title, why, apply: apply || null, qrow: qrow(id, question, proposal) });
  };
  const recent = runs.slice(0, WINDOW);
  const packOf = id => packs.find(p => p.id === id) || null;
  const switchFor = (packId, sw, why, key) => {
    const p = packOf(packId);
    if (!p || firstPick(p).includes(sw)) return;
    add(key + '|' + packId + '|' + sw, 'switch', '„' + (p.title || packId) + '”: kapcsold be: ' + sw, why, { pack: packId, switch: sw },
      'Bekapcsoljuk a(z) ' + sw + ' kapcsolót a(z) ' + packId + ' csomagban?', why + ' → ' + sw + ' be');
  };

  // H1 — a flight rule that fires in many runs says something about the packs (or about the rule)
  for (const r of rules.rules || []) {
    const hit = recent.filter(x => x.fired && x.fired[r.id] > 0);
    if (hit.length < 3 || hit.length / Math.max(1, recent.length) < 0.3) continue;
    const why = r.id + ' ' + hit.length + ' futásban szólt (az utolsó ' + recent.length + '-ből)';
    if (r.metric === 'idleMin' || r.metric === 'turnMin') {
      const value = Math.round(r.value * 1.5);
      add('rule|' + r.id + '|' + value, 'rule', 'Lazítsd: ' + r.id + ' ' + r.value + ' → ' + value, why + ': valószínűleg túl szigorú.',
        { rule: r.id, value }, 'Lazítsuk a(z) ' + r.id + ' szabályt?', why + ' → küszöb ' + r.value + ' → ' + value);
    }
    const packsHit = [...new Set(hit.map(x => x.pack).filter(Boolean))];
    for (const pk of packsHit) {
      if (r.metric === 'turnRefusals') switchFor(pk, 'rule.scope', why, 'h1');
      if (r.metric === 'turnTools' || r.metric === 'turnMin') switchFor(pk, 'meth.steps', why, 'h1');
    }
  }

  // H2 — refusals piling up on one tool: a fence or guard question, for the decision log
  const byTool = {};
  for (const x of recent) for (const [t, k] of Object.entries(x.refusalsByTool || {})) { byTool[t] = byTool[t] || { n: 0, runs: 0 }; byTool[t].n += k; byTool[t].runs++; }
  for (const [t, v] of Object.entries(byTool)) {
    if (v.n < 5 || v.runs < 3) continue;
    add('refusals|' + t, 'note', t + ': ' + v.n + ' tiltás ' + v.runs + ' futásban', 'A vrg-guard ' + v.n + '-szer tiltott ' + t + '-hívást ' + v.runs + ' futásban.', null,
      'Mi legyen a sok ' + t + '-tiltással?', 'A: a csomagok kerítésébe tiltás · B: új vrg-guard szabály a mintára · C: kapcsoló, ami előre szól');
  }

  // H3 — a pack revision that does worse than the one before it: put the earlier one back
  for (const pk of [...new Set(recent.map(x => x.pack).filter(Boolean))]) {
    const byRev = new Map();
    for (const x of runs.filter(y => y.pack === pk && y.rev)) { if (!byRev.has(x.rev)) byRev.set(x.rev, []); byRev.get(x.rev).push(x); }
    const revs = [...byRev.entries()].map(([rv, xs]) => ({ rev: rv, xs, last: xs.map(x => x.at).sort().pop(), judged: xs.filter(x => x.verdict && x.verdict.tests) }))
      .sort((a, b) => String(b.last).localeCompare(String(a.last)));
    if (revs.length < 2 || revs[0].judged.length < 2 || revs[1].judged.length < 2) continue;
    const rate = r => r.judged.filter(x => x.verdict.tests === 'pass').length / r.judged.length;
    const now = rate(revs[0]), before = rate(revs[1]);
    if (before - now < 0.25) continue;
    const why = pk + ': a mostani változat (' + revs[0].rev.slice(0, 6) + ') ' + pct(now) + ' zöld, az előző (' + revs[1].rev.slice(0, 6) + ') ' + pct(before);
    add('revert|' + pk + '|' + revs[0].rev + '|' + revs[1].rev, 'revert', '„' + ((packOf(pk) || {}).title || pk) + '”: vissza az előző változatra', why + '.', { pack: pk, rev: revs[1].rev },
      'Visszaálljon a(z) ' + pk + ' csomag az előző változatra?', why + ' → visszaállítás');
  }

  // H4 — runs that needed rework: the pack should test before it says done
  for (const pk of [...new Set(recent.map(x => x.pack).filter(Boolean))]) {
    const judged = recent.filter(x => x.pack === pk && x.verdict && x.verdict.rework !== null).slice(0, 5);
    const rw = judged.filter(x => x.verdict.rework).length;
    if (rw >= 2) switchFor(pk, 'check.tests', pk + ': az utolsó ' + judged.length + ' értékelt futásból ' + rw + ' újramunkát kért', 'h4');
  }

  // H5 — open Divergence signals of level 3 or more: a decision is owed
  for (const sg of (signals && signals.top ? signals.top : []).filter(x => (x.level || 0) >= 3 && x.status === 'open').slice(0, 3)) {
    add('div|' + sg.id, 'note', 'Divergencia: ' + sg.title, (sg.kind || 'jel') + ', szint ' + sg.level + ', nyitott.', null,
      'Kapcsoló vagy őrszabály legyen ebből: „' + sg.title + '”?', 'A: Kokpit-kapcsoló · B: vrg-guard szabály · C: csak tudomásul vesszük');
  }
  return out;
}

function readDecisions(file) {
  try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); if (d && d.format === 'vrg-learn-decisions' && d.version === 1 && d.decided) return d; } catch (e) { /* none yet */ }
  return { format: 'vrg-learn-decisions', version: 1, decided: {} };
}
function decide(file, id, status) {
  if (!/^[0-9a-f]{8}$/.test(String(id)) || !['accepted', 'rejected'].includes(status)) return false;
  const d = readDecisions(file);
  d.decided[id] = { status, at: new Date().toISOString() };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(d, null, 2) + '\n');
  fs.renameSync(file + '.tmp', file);
  return true;
}

module.exports = { propose, readDecisions, decide, firstPick, WINDOW };
