#!/usr/bin/env node
// new-driver.js - "make your own driver": scaffolds a driver spec folder from a few answers or flags.
//   node tools/driver/new-driver.js                       asks (name, goal, roles, split, end time)
//   node tools/driver/new-driver.js --name docs-sweep --goal "Bring every README in line with its code" \
//        --roles builder,reviewer:ro --split folders:Planner/projects --until 06:30 [--kokpit p.review] [--out <dir>]
//        [--main <main checkout>] [--base main] [--force] [--yes]
// --roles    comma list; ':ro' marks a read-only role (it writes only its report folder, waits for the first writable
//            role, then writes the closing briefing). The first writable role signals done.
// --split    folders:<dir>   one part per sub-folder of <dir> (repo-relative)
//            list:<a,b,c>    one part per path
//            parts:<file>    an existing parts file (vrg-driver-parts / vrg-night-parts), copied in
//            none            no parts: the first writable role gets one opening run, "work"
// --kokpit   a Kokpit preset id or name (built-in, e.g. p.review, or one of yours with --kokpit-file) that dresses the
//            part task of every role
// Writes <out>/driver.json, prompt-<role>.md, task-<role>-part.md, task-<role>-close.md, [task-<role>-work.md],
// [parts.json] and start.cmd (CRLF), then validates the spec. Console output is ASCII.
'use strict';
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const D = require('./lib.js');

const DENY = ['git push*', 'git merge*', 'git rebase*', 'git checkout*', 'git switch*', 'git worktree*',
  'git reset*', 'git branch -d*', 'git branch -D*', 'git branch -m*', 'git tag*', 'git stash*',
  'git remote*', 'git config*', 'gh *', 'git -C * push*', 'git -C * commit*', 'git -C * merge*'];

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    if (['force', 'yes', 'help'].includes(k)) o[k] = true; else o[k] = argv[++i];
  }
  return o;
}
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const ascii = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7E]/g, '?');

// the main checkout: from a worktree (.claude\worktrees\x) go back to the checkout it belongs to
function mainCheckout(repo) {
  const m = /^(.*?)[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/.exec(repo);
  return m ? m[1] : repo;
}

function parseRoles(s) {
  const roles = String(s || 'builder').split(',').map(x => x.trim()).filter(Boolean).map(x => {
    const [n, flag] = x.split(':');
    return { name: slug(n), ro: flag === 'ro' };
  });
  if (!roles.length) throw new Error('no roles');
  if (!roles.some(r => !r.ro)) throw new Error('at least one role must be writable (no :ro)');
  const names = roles.map(r => r.name);
  if (new Set(names).size !== names.length) throw new Error('a role name is used twice');
  for (const r of roles) if (!/^[a-z][a-z0-9-]{0,30}$/.test(r.name)) throw new Error('bad role name ' + r.name);
  return roles;
}

function makeParts(split, repo) {
  const s = String(split || 'none');
  const i = s.indexOf(':');
  const kind = i < 0 ? s : s.slice(0, i), val = i < 0 ? '' : s.slice(i + 1);
  const uniq = list => { const seen = new Map(); return list.map(p => { let id = p.id || 'part', n = 1; while (seen.has(id)) id = p.id + '-' + (++n); seen.set(id, 1); return Object.assign({}, p, { id }); }); };
  if (kind === 'none') return null;
  if (kind === 'folders') {
    const dir = path.resolve(repo, val || '.');
    if (!fs.existsSync(dir)) throw new Error('folder missing: ' + dir);
    const subs = fs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory() && !/^(\.|node_modules$)/.test(d.name)).map(d => d.name).sort();
    if (!subs.length) throw new Error('no sub-folders in ' + dir);
    const rel = path.relative(repo, dir).replace(/\\/g, '/');
    return uniq(subs.map(n => ({ id: slug(n) || 'part', title: n, paths: [(rel ? rel + '/' : '') + n], test: '' })));
  }
  if (kind === 'list') {
    const items = val.split(',').map(x => x.trim()).filter(Boolean);
    if (!items.length) throw new Error('list: give at least one path');
    return uniq(items.map(p => ({ id: slug(path.basename(p)) || 'part', title: p, paths: [p.replace(/\\/g, '/')], test: '' })));
  }
  if (kind === 'parts') {
    const f = path.resolve(repo, val);
    const doc = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
    if (!doc || !D.PART_FORMATS.includes(doc.format) || doc.version !== 1 || !Array.isArray(doc.parts)) throw new Error('parts file ' + f + ': unknown format ' + (doc && doc.format));
    return doc.parts;
  }
  throw new Error('unknown split ' + kind + ' (folders:<dir> | list:<a,b> | parts:<file> | none)');
}

// ------------------------------------------------------------------ the templates
function header(name, role, roles, title) {
  const others = roles.filter(r => r.name !== role.name);
  const dirKey = r => r.name.toUpperCase().replace(/-/g, '_') + '_DIR';
  const lines = [];
  lines.push('You are the ' + role.name.toUpperCase() + ' session of an unattended run of the "' + title + '" driver. Nobody will');
  lines.push('answer a question or a permission prompt: never ask, never wait. When something needs a human decision, write it');
  lines.push('under "Needs the Founder" in your report and carry on. If a tool call is denied, do not retry it.');
  lines.push('');
  lines.push('The goal of the whole run: {{GOAL}}');
  lines.push('');
  lines.push('## Where you are');
  lines.push('');
  lines.push('- Working copy: `{{WORKTREE}}` (a git worktree), branch `wt/' + name + '-' + role.name + '`. Stay on this branch.');
  lines.push('- Read `CLAUDE.md` at the worktree root first; its rules apply.');
  if (role.ro) lines.push('- You may only create or change files under `{{' + dirKey(role) + '}}`. Everything else is read-only.');
  else lines.push('- You may change files in your worktree. Your reports go to `{{' + dirKey(role) + '}}`.');
  lines.push('- Never: push, merge, rebase, switch branch, touch `main`, the main checkout or any other worktree. Never read secrets.');
  lines.push('- Do not start long-running servers or GUIs; headless tests and CLI checks only.');
  for (const o of others) lines.push('- The ' + o.name + ' session' + (o.ro ? ' (read-only)' : '') + ' writes its reports to `{{' + dirKey(o) + '}}`.');
  lines.push('');
  if (!role.ro) {
    lines.push('## Commit rules');
    lines.push('');
    lines.push('One logical change per commit: `git add <the files>` (never `-A`), then commit with the message');
    lines.push('`' + name + '({{PART_ID}}): <what and why, one line>`, a blank line, and the Co-Authored-By line. Run the relevant');
    lines.push('tests before changing anything and after each change; never leave them worse than before.');
    lines.push('');
  }
  lines.push('## This run');
  lines.push('');
  lines.push('{{TASK}}');
  lines.push('');
  lines.push('Finish your reply with the line `{{SENTINEL}} {{PART_ID}}` and nothing after it.');
  return lines.join('\n') + '\n';
}
function partTask(role) {
  const dir = '{{' + role.name.toUpperCase().replace(/-/g, '_') + '_DIR}}';
  return [
    'Part {{NN}}/{{TOTAL}}: **{{PART_ID}}** - {{PART_TITLE}} (attempt {{ATTEMPT}}; if not 1, continue the existing report)',
    'Paths: {{PATHS}}',
    'Test hint: `{{TEST}}`',
    '',
    role.ro
      ? 'Review this part against the goal. Write every finding that needs work as an action (priority, effort, where, problem, plan, done when).'
      : 'Work on this part towards the goal. Run the tests first (the baseline) and after each change; one commit per logical change.',
    '',
    'Write `' + dir + '\\{{NN}}-{{PART_ID}}.md` (summary, what was done or found, what is left, what needs a decision) and commit it.',
    '',
  ].join('\n');
}
function closeTask(role, roles) {
  const dir = '{{' + role.name.toUpperCase().replace(/-/g, '_') + '_DIR}}';
  const all = roles.map(r => '`{{' + r.name.toUpperCase().replace(/-/g, '_') + '_DIR}}`').join(', ');
  return [
    'Closing run (attempt {{ATTEMPT}}): ' + (role.ro ? 'the briefing.' : 'the summary. Do not change code in this run.'),
    '',
    'Read the reports in ' + all + ' and `git log --oneline main..HEAD`.',
    'Write `' + dir + '\\00-SUMMARY.md`: the run in five lines, what changed (with commits), what is left, the decisions',
    'only a human can make (each with options and a recommendation). Keep it skimmable. Commit it.',
    '',
  ].join('\n');
}
function workTask(role) {
  const dir = '{{' + role.name.toUpperCase().replace(/-/g, '_') + '_DIR}}';
  return [
    'The main run (attempt {{ATTEMPT}}; if not 1, continue where the last one stopped: check `git log` and your report).',
    '',
    'Work towards the goal. Run the tests first (the baseline) and after each change; one commit per logical change.',
    'Write `' + dir + '\\01-work.md` (what was done, what is left, what needs a decision) and commit it.',
    '',
  ].join('\n');
}
function startCmd(name, title, roles, until, main, base, outDir) {
  const rel = path.relative(outDir, D.DRIVER_DIR);
  const driverDir = path.isAbsolute(rel) ? D.DRIVER_DIR : '%HERE%' + rel;
  const git = path.join(path.dirname(main), 'tools', 'git', 'cmd', 'git.exe');
  const L = [];
  L.push('@echo off');
  L.push('rem ' + ascii(title) + ': opens one window per role, each running run-driver.ps1 with this folder\'s driver.json.');
  L.push('rem   start.cmd [HH:mm]     closing time, default ' + until);
  L.push('rem Stop gently: create tools\\driver\\state\\' + name + '\\STOP (the current run finishes, then the final runs).');
  L.push('rem Made by tools\\driver\\new-driver.js. Batch files stay CRLF.');
  L.push('setlocal');
  L.push('set "HERE=%~dp0"');
  L.push('set "UNTIL=%~1"');
  L.push('if "%UNTIL%"=="" set "UNTIL=' + until + '"');
  L.push('set "MAIN=' + main + '"');
  L.push('set "DDIR=' + driverDir + '"');
  L.push('set "DRIVER=%DDIR%\\run-driver.ps1"');
  L.push('set "GIT=' + git + '"');
  L.push('if not exist "%GIT%" set "GIT=git"');
  for (const r of roles) {
    const wt = name + '-' + r.name;
    L.push('if not exist "%MAIN%\\.claude\\worktrees\\' + wt + '\\.git" "%GIT%" -C "%MAIN%" worktree add -b wt/' + wt + ' .claude/worktrees/' + wt + ' ' + base);
  }
  L.push('if exist "%DDIR%\\state\\' + name + '\\STOP" del "%DDIR%\\state\\' + name + '\\STOP"');
  L.push('set "PS=powershell -NoProfile -ExecutionPolicy Bypass -NoExit -File"');
  L.push('set "WT=' + path.join(path.dirname(main), 'tools', 'terminal', 'wt.exe') + '"');
  L.push('if not exist "%WT%" goto :plain');
  const order = [...roles.filter(r => r.ro), ...roles.filter(r => !r.ro)];   // the waiting roles first, as the night does
  L.push('"%WT%" -w vrg-' + name + ' ' + order.map(r => 'new-tab --title "' + name.toUpperCase() + ' ' + r.name + '" -d "%HERE%." %PS% "%DRIVER%" -Spec "%HERE%driver.json" -Role ' + r.name + ' -Until %UNTIL%').join(' ; '));
  L.push('goto :done');
  L.push(':plain');
  for (const r of order) L.push('start "' + name.toUpperCase() + ' ' + r.name + '" /D "%HERE%." %PS% "%DRIVER%" -Spec "%HERE%driver.json" -Role ' + r.name + ' -Until %UNTIL%');
  L.push(':done');
  L.push('endlocal');
  return L.join('\r\n') + '\r\n';
}

// ------------------------------------------------------------------ the spec
function build(a) {
  const name = slug(a.name || '');
  if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(name)) throw new Error('--name: a short name, letters and digits (got ' + JSON.stringify(a.name) + ')');
  const until = String(a.until || '07:00');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(until)) throw new Error('--until: HH:mm (got ' + until + ')');
  const roles = parseRoles(a.roles);
  const repo = D.REPO;
  const main = a.main || mainCheckout(repo);
  const out = path.resolve(a.out || path.join(D.DRIVER_DIR, 'specs', name));
  const parts = makeParts(a.split, repo);
  const goal = String(a.goal || 'Improve the code in the parts below, safely and verifiably.').replace(/\s+/g, ' ').trim();
  const title = String(a.title || name);
  const writer = roles.find(r => !r.ro);
  const dirKey = r => r.name.toUpperCase().replace(/-/g, '_') + '_DIR';

  const placeholders = { GOAL: goal };
  for (const r of roles) placeholders[dirKey(r)] = '{wtRoot}\\' + name + '-' + r.name + '\\docs\\' + name + '\\' + r.name;
  const kok = a.kokpit ? (a['kokpit-file'] ? { preset: a.kokpit, file: a['kokpit-file'] } : a.kokpit) : undefined;

  const spec = {
    format: D.FORMAT, version: D.VERSION, name, title,
    about: 'Made by tools/driver/new-driver.js on ' + new Date().toISOString().slice(0, 10) + '. Goal: ' + goal,
    templates: '.',
    vars: { main, wtRoot: '{main}\\.claude\\worktrees' },
    placeholders,
  };
  if (parts) spec.parts = { file: 'parts.json' };
  Object.assign(spec, {
    sentinel: 'RUN-DONE',
    deadline: { until },
    retry: Object.assign({}, D.DEFAULTS.retry),
    claude: Object.assign({}, D.DEFAULTS.claude, { sessionName: name + '-{role}-{id}' }),
    guard: { shells: ['Bash', 'PowerShell'], denyCommands: DENY, denyEditPaths: ['{worktree}\\.claude'], fence: true },
    env: { VRG_DRIVER_ROLE: '{role}', VRG_DRIVER_NAME: name },
    roles: {},
  });
  const files = {};
  for (const r of roles) {
    const others = roles.filter(x => x !== r).map(x => '{' + dirKey(x) + '}');
    const q = {};
    if (parts) q.parts = Object.assign({ task: 'task-' + r.name + '-part.md' }, kok ? { kokpit: kok } : {});
    else if (r === writer) q.open = [{ id: 'work', nn: '01', task: 'task-' + r.name + '-work.md' }];
    q.close = [{ id: r.ro ? 'briefing' : 'summary', nn: r.ro ? '99' : '00', task: 'task-' + r.name + '-close.md', final: true }];
    spec.roles[r.name] = Object.assign({
      worktree: '{wtRoot}\\' + name + '-' + r.name,
      branch: 'wt/' + name + '-' + r.name,
      header: 'prompt-' + r.name + '.md',
      writable: [r.ro ? '{' + dirKey(r) + '}' : '{worktree}'],
      addDirs: others,
      ensureDirs: ['{' + dirKey(r) + '}'],
    }, r === writer ? { signalsDone: true } : {}, r.ro ? { waitFor: writer.name, partsDeadlineOffsetMin: -25 } : {}, { queue: q });
    files['prompt-' + r.name + '.md'] = header(name, r, roles, title);
    if (parts) files['task-' + r.name + '-part.md'] = partTask(r);
    else if (r === writer) files['task-' + r.name + '-work.md'] = workTask(r);
    files['task-' + r.name + '-close.md'] = closeTask(r, roles);
  }
  if (parts) files['parts.json'] = JSON.stringify({ format: 'vrg-driver-parts', version: 1, note: 'One fresh headless Claude run per part, in this order. paths are repo-relative; test is a hint.', parts }, null, 2) + '\n';
  files['driver.json'] = JSON.stringify(spec, null, 2) + '\n';
  files['start.cmd'] = startCmd(name, title, roles, until, main, a.base || 'main', out);
  return { name, out, files, spec };
}

function write(res, force) {
  if (fs.existsSync(path.join(res.out, 'driver.json')) && !force) throw new Error(res.out + ' already has a driver.json (use --force to overwrite)');
  fs.mkdirSync(res.out, { recursive: true });
  for (const [f, text] of Object.entries(res.files)) fs.writeFileSync(path.join(res.out, f), text, 'utf8');
  return D.loadSpec(path.join(res.out, 'driver.json'));   // validates; throws when something is off
}

async function ask(a) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const q = (text, def) => new Promise(res => rl.question(text + (def ? ' [' + def + ']' : '') + ': ', v => res(v.trim() || def || '')));
  process.stdout.write('Make your own driver: a spec folder for an unattended, multi-run Claude job.\n\n');
  if (!a.name) a.name = await q('Name (short, e.g. docs-sweep)', '');
  if (!a.goal) a.goal = await q('Goal (one sentence)', '');
  if (!a.roles) a.roles = await q('Roles (comma list, :ro = read-only reviewer)', 'builder,reviewer:ro');
  if (!a.split) a.split = await q('Split (folders:<dir> | list:<a,b> | parts:<file> | none)', 'none');
  if (!a.until) a.until = await q('End time HH:mm', '07:00');
  if (a.kokpit === undefined) a.kokpit = (await q('Kokpit preset for the part task (empty = none, e.g. p.review)', '')) || undefined;
  rl.close();
  return a;
}

async function main(argv) {
  let a = parseArgs(argv);
  if (a.help) { process.stdout.write(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 17).map(l => l.replace(/^\/\/ ?/, '')).join('\n') + '\n'); return 0; }
  if (!a.yes && process.stdin.isTTY && (!a.name || !a.goal || !a.roles || !a.split || !a.until)) a = await ask(a);
  const res = build(a);
  const spec = write(res, !!a.force);
  const rel = path.relative(D.REPO, res.out) || '.';
  process.stdout.write('Written: ' + ascii(rel) + '\\ (' + Object.keys(res.files).join(', ') + ')\n');
  for (const role of Object.keys(spec.roles)) {
    const ctx = D.roleContext(spec, role);
    process.stdout.write('  role ' + role + ': ' + ctx.queue.length + ' runs, worktree ' + ascii(ctx.worktree) + '\n');
  }
  process.stdout.write('\nNext:\n  1. read and adjust the prompt-*.md / task-*.md texts and driver.json\n' +
    '  2. node tools\\driver\\driver.js validate --spec ' + ascii(path.join(rel, 'driver.json')) + '\n' +
    '  3. powershell -File tools\\driver\\run-driver.ps1 -Spec ' + ascii(path.join(rel, 'driver.json')) + ' -Role ' + Object.keys(spec.roles)[0] + ' -DryRun\n' +
    '  4. the same with -Smoke, then start.cmd [HH:mm]\n');
  return 0;
}

if (require.main === module) {
  main(process.argv.slice(2)).then(c => { process.exitCode = c; }, e => { process.stderr.write('new-driver: ' + ascii(e.message) + '\n'); process.exitCode = 2; });
}
module.exports = { build, write, parseRoles, makeParts, mainCheckout, startCmd };
