// prints a dry-run / pass file readably: node show-dry.js <file.jsonl>
const fs = require('fs');
const lines = fs.readFileSync(process.argv[2], 'utf8').replace(/^﻿/, '').split('\n').filter(Boolean);
for (const l of lines) {
  const o = JSON.parse(l);
  if (o.format === 'dn-ram-pass') {
    console.log('PASS', o.time, 'used', o.usedPct + '% (free-based ' + o.usedPctFree + '%)', 'avail', o.availMB, 'MB', 'commit', o.commitUsedMB + '/' + o.commitLimitMB, 'triggered', o.triggered, 'simulated', o.simulatedUsedPct);
    console.log(' top groups:', o.topGroups.map(g => g.name + ' x' + g.count + ' ' + g.wsMB + 'MB').join(', '));
    console.log(' claude sessions:');
    for (const s of o.claudeSessions) console.log('   ', s.pid, s.kind, s.code, s.treeMB + 'MB', 'idle', s.idleMin, '|', s.decision);
    console.log(' candidates:', JSON.stringify(o.candidates));
  } else {
    console.log('WOULD STOP', o.wouldStop, 'class', o.class, 'pids', o.pids.join(','), 'names', o.names.join(','), o.mbFreed + 'MB', 'idle', o.idleMin, 'left', JSON.stringify(o.leftAlone), '| back:', o.back);
  }
}
