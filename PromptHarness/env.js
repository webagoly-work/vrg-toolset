// env.js — Kokpit (PromptHarness, WP-68): what the Path view needs from the Claude Code settings files, as names only.
//   const { readEnv, hookName, UNKNOWN } = require('./env.js')
//   readEnv({ user:[file…], project:[file…], accounts:[{ id:'A'|'B', dir }], account?, fs? })
//     → { hooks:[{ event, name, scope:'user'|'project' }], mode:{ repo, free }, accounts:['A','B'], account }
// `user` = the account's own settings (~/.claude/settings.json): they apply in every folder. `project` = the repo's .claude/settings.json and
// settings.local.json: they apply only to a session started in the repo (an independent request starts in a folder without them).
// A hook's name is its script's folder and file name without the extension ("Prefilter/hook"), never the command or a path; a command with
// no script in it is named by its first word. The start mode is permissions.defaultMode (local beats project beats user).
// The Vezérlő gets this through IPC kokpit.env; the standalone page (serve.js /api/env) sends UNKNOWN: it does not read settings files.
'use strict';
const nodeFs = require('fs'), path = require('path');

const MODES = ['default', 'acceptEdits', 'plan', 'dontAsk', 'bypassPermissions', 'auto'];
const UNKNOWN = { hooks: null, mode: null, accounts: null, account: null };
const clip = s => String(s).replace(/[^\w.-]/g, '').slice(0, 40);

function hookName(command) {
  const c = String(command || '');
  const m = /([\w.-]+)[\\/]+([\w.-]+)\.(?:js|mjs|cjs|ps1|py|sh|cmd|bat)\b/i.exec(c) || /(?:^|[\s"'])([\w.-]+)\.(?:js|mjs|cjs|ps1|py|sh|cmd|bat)\b/i.exec(c);
  if (m && m[2]) return clip(m[1]) + '/' + clip(m[2]);
  if (m) return clip(m[1]);
  const first = c.trim().split(/\s+/)[0] || '';
  return clip(first.split(/[\\/]/).pop().replace(/\.exe$/i, '')) || 'hook';
}

function readJson(fs, f) { try { return JSON.parse(String(fs.readFileSync(f, 'utf8')).replace(/^﻿/, '')); } catch (e) { return null; } }

function hooksOf(json, scope) {
  const out = [];
  const h = json && json.hooks && typeof json.hooks === 'object' ? json.hooks : {};
  for (const [event, groups] of Object.entries(h)) {
    if (!/^[A-Za-z]{2,40}$/.test(event) || !Array.isArray(groups)) continue;
    for (const g of groups) for (const x of (g && Array.isArray(g.hooks) ? g.hooks : [])) {
      if (!x) continue;
      // a hook written as `command` + an `args` array (the settings on H: use this form) is read as one line
      const cmd = [x.command, ...(Array.isArray(x.args) ? x.args : [])].filter(a => typeof a === 'string').map(a => /\s/.test(a) ? '"' + a + '"' : a).join(' ');
      const name = x.type === 'command' || x.command ? hookName(cmd) : clip(x.type || 'hook');
      if (!out.some(o => o.event === event && o.name === name)) out.push({ event, name, scope });
    }
  }
  return out;
}

function readEnv({ user = [], project = [], accounts = [], account, fs = nodeFs } = {}) {
  const u = user.map(f => readJson(fs, f)).filter(Boolean), p = project.map(f => readJson(fs, f)).filter(Boolean);
  const hooks = [...u.flatMap(j => hooksOf(j, 'user')), ...p.flatMap(j => hooksOf(j, 'project'))].slice(0, 30);
  const modeOf = list => { for (const j of list.slice().reverse()) { const m = j && j.permissions && j.permissions.defaultMode; if (MODES.includes(m)) return m; } return 'default'; };
  return {
    hooks,
    mode: { repo: modeOf([...u, ...p]), free: modeOf(u) },
    accounts: accounts.filter(a => a && (a.id === 'A' || a.id === 'B') && (() => { try { return fs.statSync(a.dir).isDirectory(); } catch (e) { return false; } })()).map(a => a.id),
    account: account === 'B' ? 'B' : account === 'A' ? 'A' : null,
  };
}

module.exports = { readEnv, hookName, hooksOf, UNKNOWN, MODES };
