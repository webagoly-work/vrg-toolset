// eval.js — measure Körülírás T1 on a Taboo set (Prefilter/eval/taboo*.jsonl, format pb-taboo-set v1).
//   node Prefilter/indirect/eval.js                  the dev set (taboo.jsonl)
//   node Prefilter/indirect/eval.js --set holdout    taboo-holdout.jsonl (written after the scorer was frozen)
//   node Prefilter/indirect/eval.js --misses --json
//   node Prefilter/indirect/eval.js --no-aka         profiles without indirect/aka.json (the hand-written descriptions)
// Reports, for positives: top-1 (best-ranked entity is right), top-3, anchored-right (an anchor was emitted and it is right),
// anchored-wrong; for negatives: false anchors. Also checks the Taboo rule itself: a positive must not contain a word of its
// entity's own title (that would test the name matcher, not this layer) — such lines are listed as rule breaks and skipped.
'use strict';
const fs = require('fs'), path = require('path');
const ind = require('./indirect.js');
const pf = require('../prefilter.js');

function loadSet(name) {
  const f = path.join(__dirname, '..', 'eval', name === 'dev' ? 'taboo.jsonl' : 'taboo-' + name + '.jsonl');
  const lines = fs.readFileSync(f, 'utf8').trim().split(/\r?\n/).map(l => JSON.parse(l));
  const head = lines.shift();
  if (head.format !== 'pb-taboo-set') throw new Error(f + ': unknown format ' + head.format);
  return lines;
}
const labels = x => Array.isArray(x.label) ? x.label : [x.label];

// a positive breaks the Taboo rule when it contains (by stem likeness ≥ 0.8) a ≥ 4-letter word of its entity's catalog/pillar title
function ruleBreak(x, profiles) {
  const words = new Set();
  for (const id of labels(x)) { const i = profiles.byId.get(id); if (i == null) continue;
    for (const t of pf.tokenize(profiles.list[i].title)) if (t.norm.length >= 4 && t.norm !== 'vrg') words.add(t.stem); }
  return pf.tokenize(x.text).map(t => t.stem).filter(s => [...words].some(w => ind.likeness(s, w) >= 0.8));
}

function run(setName = 'dev', { profiles, rules } = {}) {
  profiles = profiles || ind.buildProfiles({});
  const set = loadSet(setName);
  const r = { set: setName, n: set.length, pos: 0, neg: 0, top1: 0, top3: 0, anchoredRight: 0, anchoredWrong: 0, falseAnchors: 0,
              unknownLabels: [], ruleBreaks: [], misses: [], ms: [] };
  for (const x of set) {
    const L = labels(x);
    const isNeg = L[0] === 'none';
    if (!isNeg) {
      const unknown = L.filter(id => !profiles.byId.has(id));
      if (unknown.length === L.length) { r.unknownLabels.push(x.id + ': ' + L.join('|')); continue; }
      const br = ruleBreak(x, profiles);
      if (br.length) { r.ruleBreaks.push(x.id + ': ' + br.join(',')); continue; }
    }
    const out = ind.resolve(x.text, { profiles, prior: x.prior || [], rules });
    r.ms.push(out.ms);
    const ids = out.ranked.map(e => e.id);
    if (isNeg) {
      r.neg++;
      if (out.anchor) { r.falseAnchors++; r.misses.push({ id: x.id, kind: 'neg', want: 'none', got: out.anchor.id, anchor: out.anchor.id, spans: out.spans.map(s => s.text), text: x.text, why: out.anchor.why }); }
      continue;
    }
    r.pos++;
    const ok1 = L.includes(ids[0]), ok3 = ids.slice(0, 3).some(i => L.includes(i));
    if (ok1) r.top1++; if (ok3) r.top3++;
    if (out.anchor) { if (L.includes(out.anchor.id)) r.anchoredRight++; else r.anchoredWrong++; }
    if (!ok1 || !out.anchor) r.misses.push({ id: x.id, kind: x.kind, want: L.join('|'), got: ids.slice(0, 3).join(' > ') || '-',
      anchor: out.anchor ? out.anchor.id : null, spans: out.spans.map(s => s.text), text: x.text });
  }
  const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : 0;
  r.rates = { top1: pct(r.top1, r.pos), top3: pct(r.top3, r.pos), anchoredRight: pct(r.anchoredRight, r.pos),
              anchoredWrong: pct(r.anchoredWrong, r.pos), falseAnchors: pct(r.falseAnchors, r.neg) };
  const ms = r.ms.sort((a, b) => a - b);
  r.latency = { median: ms.length ? +ms[Math.floor(ms.length / 2)].toFixed(1) : 0, max: ms.length ? +ms[ms.length - 1].toFixed(1) : 0 };
  delete r.ms;
  return r;
}

// the learning loop, simulated: go through a set in order as if the Founder typed it; whenever the layer does not anchor the right
// entity, the Founder corrects it („nem ez, hanem …”) and the description's spans become an alias of the right entity.
function learnFrom(setName, profiles) {
  let learned = 0;
  for (const x of loadSet(setName)) {
    const L = labels(x); if (L[0] === 'none' || !profiles.byId.has(L[0])) continue;
    const out = ind.resolve(x.text, { profiles, prior: x.prior || [] });
    if (out.anchor && L.includes(out.anchor.id)) continue;
    const text = out.spans.map(s => s.text).join(' ') || x.text;
    profiles = ind.addAlias(profiles, L.find(id => profiles.byId.has(id)), text); learned++;
  }
  return { profiles, learned };
}

module.exports = { run, loadSet, ruleBreak, learnFrom };

if (require.main === module) {
  const a = process.argv.slice(2);
  const setName = a.includes('--set') ? a[a.indexOf('--set') + 1] : 'dev';
  let profiles = ind.buildProfiles(a.includes('--no-aka') ? { aka: 'none' } : {}), learnNote = a.includes('--no-aka') ? ' (no aka.json)' : '';
  if (a.includes('--learn-from')) {
    const l = learnFrom(a[a.indexOf('--learn-from') + 1], profiles);
    profiles = l.profiles; learnNote += ` (after learning ${l.learned} corrections from '${a[a.indexOf('--learn-from') + 1]}')`;
  }
  const r = run(setName, { profiles });
  r.learned = learnNote;
  if (a.includes('--json')) { console.log(JSON.stringify(r, null, 1)); process.exit(0); }
  console.log(`Taboo set '${r.set}'${learnNote}: ${r.pos} positives, ${r.neg} negatives` +
    (r.ruleBreaks.length ? `, ${r.ruleBreaks.length} skipped (rule breaks)` : '') + (r.unknownLabels.length ? `, ${r.unknownLabels.length} unknown labels` : ''));
  console.log(`  top-1 ${r.rates.top1} %   top-3 ${r.rates.top3} %   anchored right ${r.rates.anchoredRight} %   anchored wrong ${r.rates.anchoredWrong} %`);
  console.log(`  negatives: false anchors ${r.falseAnchors}/${r.neg} (${r.rates.falseAnchors} %)   latency median ${r.latency.median} ms, max ${r.latency.max} ms`);
  for (const b of r.ruleBreaks) console.log('  rule break  ' + b);
  for (const u of r.unknownLabels) console.log('  unknown     ' + u);
  if (a.includes('--misses')) for (const m of r.misses) console.log(`  miss ${m.id} ${m.kind || ''} want ${m.want} got ${m.got || m.got} anchor ${m.anchor} spans ${JSON.stringify(m.spans || [])}`);
}
