#!/usr/bin/env node
// afk-settings.js - the two guard changes the Founder approved for the laptop on 2026-12-24 (docs/tower/LAPTOP-AFK.md):
//   line   a devline's permission request waits 9 minutes for an answer instead of 5, then it is denied as before
//   tower  Laptop-Tower may merge finished lines into the collecting branch laptop/<date>; pushing main stays denied
//
//   node afk-settings.js line  <settings.json> --out <new file>
//   node afk-settings.js tower <settings.json> --out <new file>
//
// It writes a new file and never the input, removes no rule, and runs only on the computer named in laptop.json.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const RELAY = /(perm-relay\.js"?\s+[A-Za-z0-9_-]+)\s+\d+/;
const MAIN_PUSH = ['Bash(git push origin main*)', 'Bash(git push origin master*)', 'Bash(git push *:main*)', 'Bash(git push *:master*)', 'Bash(git push --force*)', 'Bash(git push * --force*)'];
const TOWER_ALLOW = 'Laptop-Tower: merging finished dn/* branches into the laptop/<date> collecting branch in its own worktree, and pushing that branch to origin without force (approved by the Founder, 2026-12-24). Merging into or pushing main or master is not covered';

function line(input, seconds) {
  const s = JSON.parse(JSON.stringify(input));
  let n = 0;
  for (const g of (s.hooks && s.hooks.PermissionRequest) || []) for (const h of g.hooks || []) {
    if (!RELAY.test(String(h.command))) continue;
    if (/--on-timeout\s+(?!deny)/.test(h.command)) throw new Error('this relay does not deny on timeout: not a Dev Night devline guard');
    h.command = h.command.replace(RELAY, `$1 ${seconds}`);
    h.timeout = seconds + 30;                         // the hook must outlive the relay's own wait
    n++;
  }
  if (n !== 1) throw new Error(`expected one permission relay, found ${n}`);
  return s;
}

function tower(input) {
  const s = JSON.parse(JSON.stringify(input));
  s.permissions = s.permissions || {};
  s.permissions.deny = [...new Set([...(s.permissions.deny || []), ...MAIN_PUSH])];
  s.autoMode = s.autoMode || {};
  s.autoMode.allow = [...new Set([...(s.autoMode.allow || ['$defaults']), TOWER_ALLOW])];   // "$defaults" keeps the built-in rules
  return s;
}

module.exports = { line, tower, MAIN_PUSH, TOWER_ALLOW };

if (require.main === module) {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'laptop.json'), 'utf8'));
    if (cfg.format !== 'vrg-laptop-afk' || cfg.version !== 1) throw new Error('laptop.json: unknown format');
    if (os.hostname().toLowerCase() !== cfg.computer.toLowerCase()) throw new Error(`REFUSED: this is ${os.hostname()}, not ${cfg.computer}`);
    const [role, file, flag, out] = process.argv.slice(2);
    if (!['line', 'tower'].includes(role) || !file || flag !== '--out' || !out) throw new Error('usage: line|tower <settings.json> --out <new file>');
    if (path.resolve(file) === path.resolve(out)) throw new Error('--out must be a new file');
    const input = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));   // PowerShell 5.1 writes a BOM
    const seconds = cfg.permissionWindowSeconds;
    fs.writeFileSync(out, JSON.stringify(role === 'line' ? line(input, seconds) : tower(input), null, 2) + '\n', { flag: 'wx' });
    console.log(role === 'line' ? `${out}: a request waits ${seconds} s, then it is denied` : `${out}: may merge into laptop/<date>, main stays denied`);
  } catch (e) { console.error(e.message); process.exitCode = 2; }
}
