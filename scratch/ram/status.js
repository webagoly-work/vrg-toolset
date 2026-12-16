// status.js : one-screen status of the watchdog (read only)
const fs = require('fs');
const path = require('path');
const ram = 'C:\\Users\\webag\\.claude\\skills\\dev-night\\state\\2026-12-15\\Quill\\ram';
function rd(f) { f = path.join(ram, f); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []; }
const passes = rd('passes.jsonl'), actions = rd('actions.jsonl');
const pid = fs.existsSync(path.join(ram, 'watch.pid')) ? fs.readFileSync(path.join(ram, 'watch.pid'), 'utf8').trim() : '?';
let alive = 'unknown';
try { process.kill(Number(pid), 0); alive = 'alive'; } catch (e) { alive = 'NOT RUNNING'; }
console.log('watchdog pid', pid, alive, '| passes', passes.length, '| errors', passes.filter(p => p.error).length, '| stops', actions.length);
for (const p of passes.slice(-4)) console.log(' ', p.time, p.error ? ('ERROR ' + p.error) : (p.usedPct + '% avail ' + p.availMB + ' commit ' + p.commitUsedMB + ' acted ' + p.actions + ' cand ' + (p.candidates || []).map(c => c.id).join('/')));
for (const a of actions.slice(-5)) console.log('  STOP', a.time, a.item, a.stopped.length, 'procs', a.usedPctBefore + '->' + a.usedPctAfter, a.skipped.length ? ('skipped ' + a.skipped.join(';')) : '');
