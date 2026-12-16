// morning.js <stateDir> : builds <stateDir>/ram/morning.md from passes.jsonl + actions.jsonl
const fs = require('fs');
const path = require('path');
const state = process.argv[2] || 'C:\\Users\\webag\\.claude\\skills\\dev-night\\state\\2026-12-15\\Quill';
const ram = path.join(state, 'ram');
function readJsonl(f) {
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
}
const passes = readJsonl(path.join(ram, 'passes.jsonl'));
const actions = readJsonl(path.join(ram, 'actions.jsonl'));
const ok = passes.filter(p => typeof p.usedPct === 'number');
const errs = passes.filter(p => p.error);
const out = [];
out.push('# RAM overnight control - morning report (Quill)');
out.push('');
out.push('Built ' + new Date().toISOString() + ' from ram/passes.jsonl (' + passes.length + ' lines, ' + errs.length + ' errors) and ram/actions.jsonl (' + actions.length + ' stops).');
out.push('');
if (ok.length) {
  const used = ok.map(p => p.usedPct);
  const min = Math.min(...used), max = Math.max(...used), avg = used.reduce((a, b) => a + b, 0) / used.length;
  const peak = ok.find(p => p.usedPct === max);
  const lowc = ok.map(p => p.availMB);
  out.push('## RAM over the night');
  out.push('- first pass ' + ok[0].time + ': ' + ok[0].usedPct + ' % used, last pass ' + ok[ok.length - 1].time + ': ' + ok[ok.length - 1].usedPct + ' %');
  out.push('- min ' + min.toFixed(1) + ' %, avg ' + avg.toFixed(1) + ' %, peak ' + max.toFixed(1) + ' % at ' + peak.time + ' (available ' + Math.min(...lowc) + ' MB at the tightest pass)');
  out.push('- commit charge: last ' + ok[ok.length - 1].commitUsedMB + ' of ' + ok[ok.length - 1].commitLimitMB + ' MB; peak ' + Math.max(...ok.map(p => p.commitUsedMB)) + ' MB');
  out.push('- passes above 90 %: ' + ok.filter(p => p.usedPct > 90).length + ' of ' + ok.length);
  out.push('');
  out.push('| time | used % | avail MB | commit MB | claude procs MB | acted |');
  out.push('|---|---|---|---|---|---|');
  for (const p of ok) {
    const cl = (p.topGroups || []).find(g => g.name === 'claude');
    out.push('| ' + p.time.replace('T', ' ') + ' | ' + p.usedPct + ' | ' + p.availMB + ' | ' + p.commitUsedMB + ' | ' + (cl ? cl.wsMB : '') + ' | ' + (p.actions || 0) + ' |');
  }
  out.push('');
}
out.push('## Every stop');
if (!actions.length) out.push('Nothing was stopped: RAM never went above the 90 % trigger.');
for (const a of actions) {
  out.push('- ' + a.time + ' **' + a.item + '** (class ' + a.class + '): ' + (a.stopped || []).length + ' processes, about ' + a.mbFreed + ' MB working set; used ' + a.usedPctBefore + ' % -> ' + a.usedPctAfter + ' %; forced ' + a.forced + '. Reopen: ' + a.back);
}
out.push('');
out.push('## What to reopen');
const back = [...new Set(actions.map(a => a.back))];
if (!back.length) out.push('Nothing.'); else for (const b of back) out.push('- ' + b);
out.push('');
if (errs.length) {
  out.push('## Errors');
  for (const e of errs) out.push('- ' + e.time + ' pass ' + e.pass + ': ' + e.error + ' (script line ' + e.line + ')');
  out.push('');
}
out.push('## Advice');
out.push('- 16 GB carries about 5-6 live Claude sessions (each 0.6-0.9 GB working set, more commit charge with its own MCP servers). Archive (clean exit) devlines when they finish.');
out.push('- Register heavy MCP servers (desktop-commander, repomix, context7) per project, not per user, so a devline starts fewer of them.');
out.push('- Trim startup apps: NVIDIA overlay, Copilot, Spotify, Steam, Discord. Browsers (Opera ~2.4-3.9 GB) are the single biggest item and are never touched by the watchdog.');
fs.writeFileSync(path.join(ram, 'morning.md'), out.join('\n') + '\n');
console.log('wrote ' + path.join(ram, 'morning.md'));
