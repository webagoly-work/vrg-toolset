#!/usr/bin/env node
// Ötlettér · the move rehearsal (HARNESS §9): copy what moves to tech-service (Otletter/ without timeline/, and
// docs/otlettar/*.md → Otletter/docs/) into a temporary folder, run both test suites there, and remove the folder.
//   node Otletter/app/tools/rehearse-move.js [--keep]
// Exit 0 = the moved folder stands on its own: its tests pass with nothing from the Planner repo around it.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');

const OTL = path.join(__dirname, '..', '..');               // Otletter/
const DOCS = path.join(OTL, '..', 'docs', 'otlettar');      // docs/otlettar/ (Planner layout)
const MOVES = ['core', 'app', 'legacy', 'README.md', '.gitignore'];
const keep = process.argv.includes('--keep');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'otletter-move-'));
const dest = path.join(tmp, 'Otletter');
let code = 1;
try {
  fs.mkdirSync(dest);
  for (const m of MOVES) {
    const from = path.join(OTL, m);
    if (!fs.existsSync(from)) { console.error('missing: Otletter/' + m); process.exit(1); }
    fs.cpSync(from, path.join(dest, m), { recursive: true, filter: src => !/[\\/]node_modules([\\/]|$)/.test(src) && !/\.store\.json(\.tmp)?$/.test(src) });
  }
  if (fs.existsSync(DOCS)) {
    fs.mkdirSync(path.join(dest, 'docs'));
    for (const f of fs.readdirSync(DOCS).filter(f => f.endsWith('.md'))) fs.copyFileSync(path.join(DOCS, f), path.join(dest, 'docs', f));
  }
  console.log('copied to ' + dest + ' (without timeline/)');
  const run = glob => {
    const r = spawnSync(process.execPath, ['--test', glob], { cwd: tmp, encoding: 'utf8' });
    const out = (r.stdout || '') + (r.stderr || '');
    const pick = k => { const m = out.match(new RegExp('ℹ ' + k + ' (\\d+)')); return m ? +m[1] : NaN; };
    const sum = { tests: pick('tests'), pass: pick('pass'), fail: pick('fail'), skipped: pick('skipped') };
    console.log(glob.padEnd(34) + JSON.stringify(sum));
    if (r.status !== 0) console.log(out.split('\n').filter(l => /✖|Error|not ok/.test(l)).slice(0, 20).join('\n'));
    return r.status === 0 && sum.fail === 0;
  };
  const ok = run('Otletter/core/test/*.test.js') & run('Otletter/app/test/*.test.js');
  // nothing in the moved folder may point back into the Planner repo
  const back = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(js|html|css|json)$/.test(e.name)) { const t = fs.readFileSync(p, 'utf8'); if (/(\.\.\/){2,}(shared|Mobile|MindMap|Stack|launcher|notes)\//.test(t)) back.push(path.relative(dest, p)); } } };
  walk(dest);
  if (back.length) console.log('points back into the Planner repo: ' + back.join(', '));
  code = ok && !back.length ? 0 : 1;
  console.log(code === 0 ? 'the moved folder stands on its own' : 'the move would break something (see above)');
} finally {
  if (keep) console.log('kept: ' + tmp); else fs.rmSync(tmp, { recursive: true, force: true });
}
process.exit(code);
