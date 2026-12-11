// lib.js - the generic VRG driver: a spec file ({ format: 'vrg-driver', version: 1 }) says what runs, in which worktree,
// with which prompts and guard rails; run-driver.ps1 does the running (processes, watchdog, retries, deadline, keep-awake).
// Everything that is text or data lives here so that the PowerShell side stays thin and the tests test the real thing.
//   const D = require('./lib.js')
//   D.loadSpec(file)                  -> spec (throws on an unknown format / version, or when validate() finds errors)
//   D.validate(spec, specFile)        -> [error strings]
//   D.roleContext(spec, role, o)      -> { role, worktree, branch, tokens, placeholders, parts, total, queue:[item] }
//   D.buildPrompt(spec, role, itemId, attempt, o) -> the finished prompt text (o: { only, smoke })
//   D.settings(spec, role)            -> the --settings object (deny rules + the fence hook)
//   D.plan(spec, role, o)             -> everything run-driver.ps1 needs, as one JSON-able object
// Paths in a spec use {tokens}: {repo} {driver} {specDir} {templates} {role} {worktree} {branch}, the spec's own `vars`
// and its `placeholders`. Prompt templates use {{PLACEHOLDERS}}: the built-ins below plus the spec's `placeholders`.
'use strict';
const fs = require('fs');
const path = require('path');

const FORMAT = 'vrg-driver';
const VERSION = 1;
const DRIVER_DIR = __dirname;
const REPO = path.resolve(DRIVER_DIR, '..', '..');
const PART_FORMATS = ['vrg-driver-parts', 'vrg-night-parts'];
const BUILTINS = ['TASK', 'WORKTREE', 'ROLE', 'PART_ID', 'NN', 'TOTAL', 'ATTEMPT', 'PART_TITLE', 'PATHS', 'TEST', 'SENTINEL'];
const DEFAULTS = {
  sentinel: 'NIGHT-DONE',
  smokePrompt: 'Smoke test of the driver. Run git branch --show-current, reply with that branch name on one line, and end with the line {{SENTINEL}} {{PART_ID}}',
  deadline: { until: '07:00' },
  retry: { maxFailures: 3, failWaitMin: 3, limitWaitMin: 20, finalGraceMin: 90,
    limitPattern: '(?i)usage limit|rate.?limit|limit reached|hit your [^.]*limit|\\b429\\b|overloaded|resets|quota' },
  claude: { permissionMode: 'auto', model: 'opus', effort: 'high', fallbackModel: 'sonnet', partTimeoutMin: 110,
    sessionName: '{name}-{role}-{id}', extraArgs: [] },
  guard: { shells: ['Bash', 'PowerShell'], denyCommands: [], denyEditPaths: [], fence: true },
  parts: { testDefault: '(none known: look for one)' },
};

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const readText = f => fs.readFileSync(f, 'utf8').replace(/^﻿/, '');
const readJson = f => JSON.parse(readText(f));

// ------------------------------------------------------------------ spec loading
function loadSpec(file) {
  const abs = path.resolve(file);
  let spec;
  try { spec = readJson(abs); } catch (e) { throw new Error('spec ' + abs + ': not readable JSON (' + e.message + ')'); }
  if (!spec || spec.format !== FORMAT) throw new Error('spec ' + abs + ": unknown format '" + (spec && spec.format) + "' (expected " + FORMAT + ')');
  if (spec.version !== VERSION) throw new Error('spec ' + abs + ': unknown ' + FORMAT + ' version ' + spec.version + ' (this driver reads ' + VERSION + ')');
  Object.defineProperty(spec, '__file', { value: abs, enumerable: false });
  const errs = validate(spec, abs);
  if (errs.length) throw new Error('spec ' + abs + ':\n  - ' + errs.join('\n  - '));
  return spec;
}

const specDir = spec => path.dirname(spec.__file || path.join(DRIVER_DIR, 'specs', 'x.json'));
const templatesDir = spec => path.resolve(specDir(spec), spec.templates || '.');
const merged = (spec, key) => Object.assign({}, DEFAULTS[key], isObj(spec[key]) ? spec[key] : {});

// {token} substitution, repeated until nothing changes (a token may name another one)
function expand(str, tokens) {
  let s = String(str);
  for (let i = 0; i < 10; i++) {
    const next = s.replace(/\{([A-Za-z_][\w]*)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(tokens, k) ? String(tokens[k]) : m));
    if (next === s) break;
    s = next;
  }
  return s;
}

function baseTokens(spec) {
  const t = { repo: REPO, driver: DRIVER_DIR, specDir: specDir(spec), templates: templatesDir(spec), name: spec.name || 'driver' };
  for (const [k, v] of Object.entries(isObj(spec.vars) ? spec.vars : {})) t[k] = String(v);
  for (const [k, v] of Object.entries(isObj(spec.placeholders) ? spec.placeholders : {})) t[k] = String(v);
  return t;
}
function roleTokens(spec, roleName) {
  const r = spec.roles[roleName];
  const t = baseTokens(spec);
  t.role = roleName;
  t.branch = r.branch;
  t.worktree = expand(r.worktree, t);
  return t;
}

// ------------------------------------------------------------------ validation
function validate(spec, file) {
  const e = [];
  if (!isObj(spec)) return ['the spec is not an object'];
  if (spec.format !== FORMAT) e.push("unknown format '" + spec.format + "'");
  if (spec.version !== VERSION) e.push('unknown version ' + spec.version);
  if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(String(spec.name || ''))) e.push('name: lower-case letters, digits and dashes (got ' + JSON.stringify(spec.name) + ')');
  if (!fs.existsSync(templatesDir(spec))) e.push('templates folder missing: ' + templatesDir(spec));
  for (const k of ['vars', 'placeholders', 'deadline', 'retry', 'claude', 'guard', 'env', 'parts', 'economy'])
    if (spec[k] !== undefined && !isObj(spec[k])) e.push(k + ': must be an object');
  for (const k of Object.keys(isObj(spec.placeholders) ? spec.placeholders : {})) {
    if (!/^[A-Z][A-Z0-9_]*$/.test(k)) e.push('placeholder ' + k + ': UPPER_CASE names only');
    if (BUILTINS.includes(k)) e.push('placeholder ' + k + ': a built-in, cannot be redefined');
  }
  const until = merged(spec, 'deadline').until;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(until))) e.push('deadline.until: HH:mm (got ' + until + ')');
  const retry = merged(spec, 'retry');
  for (const k of ['maxFailures', 'failWaitMin', 'limitWaitMin', 'finalGraceMin'])
    if (!Number.isInteger(retry[k]) || retry[k] < (k === 'maxFailures' ? 1 : 0)) e.push('retry.' + k + ': a whole number' + (k === 'maxFailures' ? ' >= 1' : ' >= 0'));
  try { new RegExp(String(retry.limitPattern).replace(/^\(\?i\)/, ''), 'i'); } catch (x) { e.push('retry.limitPattern: not a regular expression'); }
  const cl = merged(spec, 'claude');
  if (!Number.isInteger(cl.partTimeoutMin) || cl.partTimeoutMin < 1) e.push('claude.partTimeoutMin: a whole number >= 1');
  if (!Array.isArray(cl.extraArgs)) e.push('claude.extraArgs: a list');
  const g = merged(spec, 'guard');
  for (const k of ['shells', 'denyCommands', 'denyEditPaths']) if (!Array.isArray(g[k])) e.push('guard.' + k + ': a list');
  if (!/\S/.test(String(spec.sentinel || DEFAULTS.sentinel)) || /\s/.test(String(spec.sentinel || DEFAULTS.sentinel))) e.push('sentinel: one word');

  if (!isObj(spec.roles) || !Object.keys(spec.roles).length) { e.push('roles: at least one role'); return e; }
  let usesParts = false;
  const partIds = new Set();
  if (spec.parts !== undefined) {
    const pf = partsFile(spec);
    if (!pf) e.push('parts.file: missing');
    else if (!fs.existsSync(pf)) e.push('parts file missing: ' + pf);
    else {
      try { for (const p of readParts(spec)) partIds.add(p.id); } catch (x) { e.push(x.message); }
    }
  }
  for (const [name, r] of Object.entries(spec.roles)) {
    const at = 'roles.' + name;
    if (!/^[a-z][a-z0-9-]{0,30}$/.test(name)) e.push(at + ': role names are lower-case words');
    if (!isObj(r)) { e.push(at + ': must be an object'); continue; }
    for (const k of ['worktree', 'branch', 'header']) if (typeof r[k] !== 'string' || !r[k].trim()) e.push(at + '.' + k + ': required');
    if (!Array.isArray(r.writable) || !r.writable.length) e.push(at + '.writable: a non-empty list (the fence lets the role write only there)');
    for (const k of ['addDirs', 'ensureDirs', 'denyCommands', 'denyEditPaths']) if (r[k] !== undefined && !Array.isArray(r[k])) e.push(at + '.' + k + ': a list');
    if (r.header && !fs.existsSync(path.join(templatesDir(spec), r.header))) e.push(at + '.header: file missing: ' + r.header);
    else if (r.header && !readText(path.join(templatesDir(spec), r.header)).includes('{{TASK}}')) e.push(at + '.header: has no {{TASK}} placeholder');
    if (r.waitFor !== undefined) {
      if (!spec.roles[r.waitFor] || r.waitFor === name) e.push(at + '.waitFor: names no other role (' + r.waitFor + ')');
      else if (!spec.roles[r.waitFor].signalsDone) e.push(at + '.waitFor: role ' + r.waitFor + ' never signals done (set its signalsDone)');
    }
    if (r.partsDeadlineOffsetMin !== undefined && !Number.isInteger(r.partsDeadlineOffsetMin)) e.push(at + '.partsDeadlineOffsetMin: a whole number of minutes');
    const q = r.queue;
    if (!isObj(q)) { e.push(at + '.queue: { open, parts, close }'); continue; }
    const seen = new Set();
    for (const sec of ['open', 'close']) {
      if (q[sec] === undefined) continue;
      if (!Array.isArray(q[sec])) { e.push(at + '.queue.' + sec + ': a list'); continue; }
      q[sec].forEach((it, i) => {
        const w = at + '.queue.' + sec + '[' + i + ']';
        if (!isObj(it)) return e.push(w + ': must be an object');
        if (!/^[\w.-]{1,40}$/.test(String(it.id || ''))) e.push(w + '.id: letters, digits, . _ -');
        else if (seen.has(it.id) || partIds.has(it.id)) e.push(w + '.id: ' + it.id + ' is used twice in this role');
        seen.add(it.id);
        if (typeof it.nn !== 'string' || !it.nn) e.push(w + '.nn: a short label, e.g. "00"');
        checkTask(spec, it, w, e);
        if (it.final && sec !== 'close') e.push(w + '.final: only closing runs can be final');
        if (it.timeoutMin !== undefined && (!Number.isInteger(it.timeoutMin) || it.timeoutMin < 1)) e.push(w + '.timeoutMin: a whole number >= 1');
      });
    }
    if (q.parts !== undefined) {
      usesParts = true;
      if (!isObj(q.parts)) e.push(at + '.queue.parts: { task }');
      else checkTask(spec, q.parts, at + '.queue.parts', e);
    }
  }
  if (usesParts && spec.parts === undefined) e.push('parts: a role queues parts but the spec names no parts file');
  if (isObj(spec.economy)) {
    if (spec.economy.baselineRoles !== undefined && !(Array.isArray(spec.economy.baselineRoles) && spec.economy.baselineRoles.every(r => spec.roles[r])))
      e.push('economy.baselineRoles: a list of this spec\'s roles');
    let ec = null;
    try { ec = economyRules(spec); } catch (x) { e.push('economy: ' + x.message); }
    if (ec) for (const role of Object.keys(spec.roles)) if (!ec.assign[economyRole(spec, role)]) e.push('economy: role ' + role + ' has no assignment (' + economyRole(spec, role) + ') in ' + spec.economy.file);
  }
  return e;
}
function checkTask(spec, it, w, e) {
  if (typeof it.task !== 'string' || !it.task) return e.push(w + '.task: the task template file');
  if (!fs.existsSync(path.join(templatesDir(spec), it.task))) e.push(w + '.task: file missing: ' + it.task);
  if (it.kokpit !== undefined) {
    try { kokpitPick(spec, it.kokpit); } catch (x) { e.push(w + '.kokpit: ' + x.message); }
  }
}

// ------------------------------------------------------------------ parts
function partsFile(spec) { return spec.parts && spec.parts.file ? path.resolve(templatesDir(spec), spec.parts.file) : null; }
function readParts(spec) {
  const f = partsFile(spec);
  if (!f) return [];
  const doc = readJson(f);
  const ok = Array.isArray(spec.parts.formats) && spec.parts.formats.length ? spec.parts.formats : PART_FORMATS;
  if (!doc || !ok.includes(doc.format)) throw new Error('parts file ' + f + ": unknown format '" + (doc && doc.format) + "'");
  if (doc.version !== 1) throw new Error('parts file ' + f + ': unknown version ' + doc.version);
  if (!Array.isArray(doc.parts)) throw new Error('parts file ' + f + ': no parts list');
  const ids = new Set();
  for (const p of doc.parts) {
    if (!p || !/^[\w.-]{1,40}$/.test(String(p.id || ''))) throw new Error('parts file ' + f + ': a part without a valid id');
    if (ids.has(p.id)) throw new Error('parts file ' + f + ': part ' + p.id + ' twice');
    ids.add(p.id);
  }
  return doc.parts;
}

// ------------------------------------------------------------------ the night economy's model choice (VM-19)
// A spec may hand each run's model, effort and spending cap to the night economy's rules: "economy": { "file": the
// economy.json (vrg-night-economy v1, relative to the spec), "roles": { specRole: economyRole } when the names differ }.
// tools/night/economy.js decides (its profile(): a part's own profile, then the item's, then the part's, then the role's
// default), exactly as run-night.ps1 asks it. A model or effort written on the run or the part in the spec still wins.
function economyRules(spec) {
  if (!isObj(spec.economy) || typeof spec.economy.file !== 'string') throw new Error('economy.file: the economy.json to use');
  return require(path.join(REPO, 'tools', 'night', 'economy.js')).load(path.resolve(specDir(spec), spec.economy.file));
}
function economyRole(spec, role) { return (isObj(spec.economy.roles) && spec.economy.roles[role]) || role; }
// The rest of the economy (VM-18, VM-20) for run-driver.ps1: the rules file and role to ask economy.js's gate with, the spend
// ledger (the one run-night.ps1 writes, <Full>\night\state\spend.tsv, shared by every spec, as the usage window is the
// account's; economy.ledger names another, a test's --state keeps its own), the role's
// environment and PATH additions (only when the tool they point at is there), and the test baseline (for the roles in
// economy.baselineRoles, default all). The allow-list goes into the settings (settings()).
function economyPlan(spec, roleName, o, main) {
  if (!isObj(spec.economy)) return null;
  const E = require(path.join(REPO, 'tools', 'night', 'economy.js'));
  const ec = economyRules(spec), role = economyRole(spec, roleName);
  const c = E.config(ec, role, path.win32.dirname(main));
  const ledger = spec.economy.ledger ? path.resolve(specDir(spec), spec.economy.ledger)
    : o.state ? path.join(path.resolve(o.state), 'spend.tsv') : path.join(path.win32.dirname(main), 'night', 'state', 'spend.tsv');
  const roles = Array.isArray(spec.economy.baselineRoles) ? spec.economy.baselineRoles : Object.keys(spec.roles);
  return { file: path.resolve(specDir(spec), spec.economy.file), role, ledger, env: c.env, pathPrepend: c.pathPrepend, envSkipped: c.envSkipped || '',
    baseline: Object.assign({}, c.baseline, { enabled: !!c.baseline.enabled && roles.includes(roleName) }), budget: c.budget };
}
function economyOver(spec, ec, role, it, part) {
  const E = require(path.join(REPO, 'tools', 'night', 'economy.js'));
  const pr = E.profile(ec, economyRole(spec, role), it.id, { part: !!part, partProfile: part && part.profile });
  const o = { model: pr.model, effort: pr.effort, profile: pr.name };
  if (pr.maxBudgetUsd != null) o.maxBudgetUsd = pr.maxBudgetUsd;
  return o;
}

// ------------------------------------------------------------------ the queue of one role
function roleContext(spec, roleName, o = {}) {
  const r = spec.roles[roleName];
  if (!r) throw new Error('unknown role ' + roleName + ' (the spec has: ' + Object.keys(spec.roles).join(', ') + ')');
  const tokens = roleTokens(spec, roleName);
  const placeholders = {};
  for (const k of Object.keys(isObj(spec.placeholders) ? spec.placeholders : {})) placeholders[k] = expand(spec.placeholders[k], tokens);
  const cl = Object.assign({}, merged(spec, 'claude'), pick(r, ['model', 'effort', 'fallbackModel', 'partTimeoutMin', 'permissionMode']));
  let parts = r.queue.parts ? readParts(spec) : [];
  const only = String(o.only || '').split(',').map(s => s.trim()).filter(Boolean);
  if (only.length) parts = parts.filter(p => only.includes(p.id));
  const queue = [];
  const ec = isObj(spec.economy) ? economyRules(spec) : null;
  const add = (it, extra) => queue.push(Object.assign({ id: it.id, nn: it.nn, task: it.task, final: !!it.final, persist: !!it.once,
    timeoutMin: it.timeoutMin || cl.partTimeoutMin, kokpit: it.kokpit, part: null,
    over: Object.assign(ec ? economyOver(spec, ec, roleName, it, extra && extra.part) : {}, runOver(it, roleName)) }, extra));
  for (const it of r.queue.open || []) if (!(only.length && it.skipWhenOnly)) add(it);
  parts.forEach((p, i) => add({ id: p.id, nn: String(i + 1).padStart(2, '0'), task: r.queue.parts.task, kokpit: r.queue.parts.kokpit,
    timeoutMin: p.timeoutMin || r.queue.parts.timeoutMin, effort: p.effort, model: p.model }, { persist: true, part: p }));
  for (const it of r.queue.close || []) if (!(only.length && it.skipWhenOnly)) add(it);
  return { role: roleName, r, worktree: tokens.worktree, branch: r.branch, tokens, placeholders, parts, total: parts.length, queue, claude: cl };
}
// a run or a part may lower (or raise) its own model and effort: { effort, model } on the run entry or the part
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
function runOver(it, where) {
  const o = pick(it, ['effort', 'model']);
  if (o.effort !== undefined && !EFFORTS.includes(o.effort)) throw new Error(where + ' / ' + it.id + ': effort must be one of ' + EFFORTS.join(', '));
  if (o.model !== undefined && (typeof o.model !== 'string' || !/^[\w.\[\]-]+$/.test(o.model))) throw new Error(where + ' / ' + it.id + ': model must be a model name');
  return o;
}
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));

// ------------------------------------------------------------------ prompts
function replaceAll(text, map) {
  let s = text;
  for (const [k, v] of Object.entries(map)) s = s.split(k).join(String(v));
  return s;
}
function placeholderMap(spec, ctx, item, attempt) {
  const p = item.part;
  const test = p && p.test ? p.test : merged(spec, 'parts').testDefault;
  const map = {
    '{{WORKTREE}}': ctx.worktree, '{{ROLE}}': ctx.role, '{{SENTINEL}}': spec.sentinel || DEFAULTS.sentinel,
    '{{PART_ID}}': item.id, '{{NN}}': item.nn, '{{TOTAL}}': String(ctx.total), '{{ATTEMPT}}': String(attempt),
    '{{PART_TITLE}}': p ? (p.title || '') : '',
    '{{PATHS}}': p ? (Array.isArray(p.paths) ? p.paths : []).map(x => '`' + x + '`').join(', ') : '',
    '{{TEST}}': test,
  };
  // the work-root built-ins run-night.ps1 fills (its Build-Prompt): the main checkout (the spec's `main` var, else this
  // checkout), Full and VRG above it, and the co-author line's model name for the model this run uses (CoAuthor-Of)
  const main = (ctx.tokens && ctx.tokens.main) || REPO;
  const model = String((item.over && item.over.model) || item.model || (ctx.claude && ctx.claude.model) || 'opus');
  map['{{MAIN}}'] = main;
  map['{{FULL}}'] = path.win32.dirname(main);
  map['{{VRG}}'] = path.win32.dirname(path.win32.dirname(main));
  map['{{COAUTHOR}}'] = /sonnet/i.test(model) ? 'Claude Sonnet 5.5' : /haiku/i.test(model) ? 'Claude Haiku 5.5' : 'Claude Opus 5.5';
  for (const [k, v] of Object.entries(ctx.placeholders)) map['{{' + k + '}}'] = v;
  // a part's other string fields: {{PART_<FIELD>}} (e.g. a "focus" field becomes {{PART_FOCUS}})
  if (p) for (const [k, v] of Object.entries(p)) {
    const key = '{{PART_' + k.replace(/[^A-Za-z0-9]/g, '_').toUpperCase() + '}}';
    if (typeof v === 'string' && !(key in map)) map[key] = v;
  }
  return map;
}
function taskText(spec, item) {
  const raw = readText(path.join(templatesDir(spec), item.task));
  if (!item.kokpit) return raw;
  return dressWithKokpit(spec, raw, item.kokpit);
}
function buildPrompt(spec, roleName, itemId, attempt = 1, o = {}) {
  const ctx = roleContext(spec, roleName, o);
  const item = ctx.queue.find(x => x.id === itemId);
  if (!item) throw new Error('role ' + roleName + ' has no run ' + itemId + (o.only ? ' (with --only ' + o.only + ')' : ''));
  const map = placeholderMap(spec, ctx, item, attempt);
  if (o.smoke) return replaceAll(spec.smokePrompt || DEFAULTS.smokePrompt, map);
  const head = readText(path.join(templatesDir(spec), ctx.r.header));
  return replaceAll(head.split('{{TASK}}').join(taskText(spec, item)), map);
}

// ------------------------------------------------------------------ the Kokpit link: a preset dresses a task template
// kokpit: "p.review" | { preset: "p.review" | "u.xyz" | "<name>", file?: "kokpit-sablonok.json", target?: "desktop" }
function kokpit() {
  const dir = path.join(REPO, 'PromptHarness');
  const C = require(path.join(dir, 'catalog.js'));
  return { C, E: require(path.join(dir, 'engine.js'))(C) };
}
function kokpitPick(spec, ref) {
  const k = typeof ref === 'string' ? { preset: ref } : ref;
  if (!isObj(k) || typeof k.preset !== 'string' || !k.preset) throw new Error('needs a preset id or name');
  const { C, E } = kokpit();
  let list = C.PRESETS;
  if (k.file) {
    const f = path.resolve(templatesDir(spec), k.file);
    if (!fs.existsSync(f)) throw new Error('Kokpit file missing: ' + f);
    const j = readJson(f);
    if (j && j.format === 'vrg-harness-presets' && j.version === 1) list = (j.presets || []).map(E.readPreset).filter(Boolean);
    else if (E.readPreset(j)) list = [E.readPreset(j)];
    else if (E.readWorkspace(j)) list = E.readWorkspace(j).presets;
    else throw new Error('Kokpit file ' + f + ': unknown format ' + (j && j.format));
  }
  const p = list.find(x => x.id === k.preset) || list.find(x => x.hu === k.preset);
  if (!p) throw new Error('no Kokpit preset ' + k.preset + (k.file ? ' in ' + k.file : ' among the built-in ones'));
  return { pick: E.clean(p.pick), target: ['desktop', 'remote', 'web'].includes(k.target) ? k.target : 'desktop' };
}
function dressWithKokpit(spec, text, ref) {
  const { pick: pk, target } = kokpitPick(spec, ref);
  const { E } = kokpit();
  return E.assemble({ text, pick: pk }, { target }).text + '\n';
}

// ------------------------------------------------------------------ guard rails: deny rules + the write fence
const toRule = p => '//' + p.substring(0, 1).toLowerCase() + p.substring(2).replace(/\\/g, '/');
function allowList(spec, roleName) {
  const r = spec.roles[roleName], t = roleTokens(spec, roleName);
  return r.writable.map(w => expand(w, t));
}
function settings(spec, roleName) {
  const r = spec.roles[roleName], t = roleTokens(spec, roleName), g = merged(spec, 'guard');
  const deny = [];
  const cmds = [...g.denyCommands, ...(r.denyCommands || [])];
  for (const sh of g.shells) for (const c of cmds) deny.push(sh + '(' + c + ')');
  for (const p of [...g.denyEditPaths, ...(r.denyEditPaths || [])]) deny.push('Edit(' + toRule(expand(p, t)) + '/**)');
  const out = { permissions: { deny } };
  if (isObj(spec.economy)) out.permissions.allow = (economyRules(spec).allow || []).slice();   // VM-20: run without asking
  if (g.fence !== false) out.hooks = { PreToolUse: [{ matcher: 'Edit|Write|MultiEdit|NotebookEdit', hooks: [{ type: 'command', command: 'node "' + path.join(DRIVER_DIR, 'fence.js') + '"' }] }] };
  return out;
}

// ------------------------------------------------------------------ the plan for run-driver.ps1
function stateRoot(spec, o = {}) {
  if (o.state) return path.resolve(o.state);
  if (spec.stateDir) return path.resolve(specDir(spec), expand(spec.stateDir, baseTokens(spec)));
  return path.join(DRIVER_DIR, 'state', spec.name);
}
function plan(spec, roleName, o = {}) {
  const ctx = roleContext(spec, roleName, o);
  const t = ctx.tokens, r = ctx.r, root = stateRoot(spec, o), cl = ctx.claude;
  const settingsFile = path.join(root, roleName + '-settings.json');
  const addDirs = (r.addDirs || []).map(d => expand(d, Object.assign({}, t, ctx.placeholders)));
  const q = s => '"' + s + '"';
  const argsFor = (over = {}) => {
    const c = Object.assign({}, cl, over);
    const args = ['-p', '--permission-mode', c.permissionMode];
    if (c.permissionMode === 'auto') args.push('--permission-prompts', 'none');
    args.push('--model', c.model, '--effort', c.effort);
    // a fallback must differ from the model itself: a run already on the fallback model gets none (run-night.ps1 does the same)
    if (c.fallbackModel && !String(c.model).toLowerCase().includes(String(c.fallbackModel).toLowerCase())) args.push('--fallback-model', c.fallbackModel);
    if (c.maxBudgetUsd != null) args.push('--max-budget-usd', String(c.maxBudgetUsd));   // the economy's cap a run
    args.push('--output-format', 'stream-json', '--verbose', '--settings', q(settingsFile));
    for (const d of addDirs) args.push('--add-dir', q(d));
    args.push(...c.extraArgs.map(String));
    return args.join(' ');
  };
  const args = argsFor();
  const eco = economyPlan(spec, roleName, o, (t && t.main) || REPO);
  const env = Object.assign({}, eco ? eco.env : {});            // the economy's first, the spec's own win
  for (const [k, v] of Object.entries(isObj(spec.env) ? spec.env : {})) env[k] = expand(v, t);
  const retry = merged(spec, 'retry');
  return {
    format: 'vrg-driver-plan', version: 1,
    name: spec.name, title: spec.title || spec.name, role: roleName, worktree: ctx.worktree, branch: ctx.branch,
    stateDir: path.join(root, roleName), logDir: path.join(root, 'logs', roleName), stopFile: path.join(root, 'STOP'),
    doneFile: r.signalsDone ? path.join(root, roleName + '.finished') : '',
    waitForFile: r.waitFor ? path.join(root, r.waitFor + '.finished') : '',
    until: merged(spec, 'deadline').until, partsDeadlineOffsetMin: r.partsDeadlineOffsetMin || 0,
    retry: { maxFailures: retry.maxFailures, failWaitMin: retry.failWaitMin, limitWaitMin: retry.limitWaitMin, finalGraceMin: retry.finalGraceMin,
      limitPattern: String(retry.limitPattern) },
    sentinel: spec.sentinel || DEFAULTS.sentinel,
    allow: allowList(spec, roleName).join(';'), settingsFile, settings: settings(spec, roleName),
    claudeArgs: args, env, pathPrepend: eco ? eco.pathPrepend : [],
    economy: eco ? { file: eco.file, role: eco.role, ledger: eco.ledger, envSkipped: eco.envSkipped, baseline: eco.baseline } : null,
    ensureDirs: (r.ensureDirs || []).map(d => expand(d, Object.assign({}, t, ctx.placeholders))),
    total: ctx.total,
    queue: ctx.queue.map(it => ({ id: it.id, nn: it.nn, final: it.final, persist: it.persist, timeoutMin: it.timeoutMin,
      ...(it.part && typeof it.part.test === 'string' && it.part.test ? { test: it.part.test } : {}),
      ...(Object.keys(it.over || {}).length ? { claudeArgs: argsFor(it.over), effort: it.over.effort || cl.effort, model: it.over.model || cl.model,
        ...(it.over.profile ? { profile: it.over.profile } : {}), ...(it.over.maxBudgetUsd != null ? { maxBudgetUsd: it.over.maxBudgetUsd } : {}) } : {}),
      sessionName: expand(cl.sessionName, Object.assign({}, t, { id: it.id })) })),
  };
}

module.exports = { FORMAT, VERSION, DRIVER_DIR, REPO, BUILTINS, DEFAULTS, PART_FORMATS, loadSpec, validate, expand, roleContext, buildPrompt,
  settings, allowList, plan, toRule, readParts, templatesDir, kokpitPick, dressWithKokpit };
