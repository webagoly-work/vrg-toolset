#!/usr/bin/env node
// driver.js - the command line side of the generic driver (lib.js); run-driver.ps1 calls it, and so can you.
//   node tools/driver/driver.js validate --spec <file>
//   node tools/driver/driver.js plan     --spec <file> --role <name> [--only a,b] [--state <dir>] [--out <file>]
//        writes the role's settings file too (permissions.deny + the fence hook)
//   node tools/driver/driver.js prompt   --spec <file> --role <name> --item <id> [--attempt N] [--only a,b] [--smoke] [--out <file>]
//   node tools/driver/driver.js list     --spec <file> --role <name> [--only a,b]      the queue, one line per run
// Output files are UTF-8 without a BOM. Console output stays ASCII where it is ours.
'use strict';
const fs = require('fs');
const path = require('path');
const D = require('./lib.js');

function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      if (['smoke', 'help'].includes(k)) o[k] = true;
      else o[k] = argv[++i];
    } else o._.push(a);
  }
  return o;
}
function write(file, text) {
  if (!file) { process.stdout.write(text); return; }
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, text, 'utf8');
}
function need(o, k) { if (!o[k]) throw new Error('missing --' + k); return o[k]; }

function main(argv) {
  const o = args(argv);
  const cmd = o._[0];
  if (!cmd || o.help) {
    process.stdout.write('usage: driver.js validate|plan|prompt|list --spec <file> [--role <name>] [--item <id>] [--attempt N] [--only a,b] [--smoke] [--state <dir>] [--out <file>]\n');
    return cmd ? 0 : 1;
  }
  const spec = D.loadSpec(need(o, 'spec'));
  if (cmd === 'validate') {
    for (const role of Object.keys(spec.roles)) {
      const ctx = D.roleContext(spec, role);
      process.stdout.write('ok  ' + spec.name + ' / ' + role + ': ' + ctx.queue.length + ' runs (' + ctx.total + ' parts), worktree ' + ctx.worktree + '\n');
    }
    return 0;
  }
  const role = need(o, 'role');
  if (cmd === 'plan') {
    const p = D.plan(spec, role, { only: o.only, state: o.state });
    fs.mkdirSync(path.dirname(p.settingsFile), { recursive: true });
    fs.writeFileSync(p.settingsFile, JSON.stringify(p.settings, null, 2), 'utf8');
    write(o.out, JSON.stringify(p, null, 2) + '\n');
    return 0;
  }
  if (cmd === 'prompt') {
    write(o.out, D.buildPrompt(spec, role, need(o, 'item'), parseInt(o.attempt || '1', 10), { only: o.only, smoke: !!o.smoke }));
    return 0;
  }
  if (cmd === 'list') {
    const ctx = D.roleContext(spec, role, { only: o.only });
    for (const it of ctx.queue) process.stdout.write(it.nn.padEnd(4) + it.id.padEnd(24) + it.task + (it.final ? '  [final]' : '') + (it.persist ? '' : '  [per night]') + '\n');
    return 0;
  }
  throw new Error('unknown command ' + cmd);
}

if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (e) { process.stderr.write('driver: ' + e.message + '\n'); process.exitCode = 2; }
}
module.exports = { main };
