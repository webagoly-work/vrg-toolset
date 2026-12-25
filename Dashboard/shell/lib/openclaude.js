// openclaude.js — `--open-claude <spec.json>`: the shell starts with a Claude Code session already running in the centre terminal of the
// Asztal 2.0 session view (Atelier, Dev Night 2026-12-16). Off unless the flag is given. The session is opened by claudeterm.open() (WP-16),
// exactly like every other embedded Claude terminal; this module only reads the spec and remembers the one terminal it started.
//
// The spec (format `vrg-open-claude` v1, CLAUDE.md format rule; another format or version is refused):
//   { "format": "vrg-open-claude", "version": 1,
//     "cwd": "<absolute folder>",                    the session's folder (must exist)
//     "account": "A" | "B",                          optional, default A (the profile claude-a / claude-b)
//     "resume": "<session uuid>"                     optional: --resume <id>  (continue that transcript)
//     "sessionId": "<session uuid>"                  optional: --session-id <id>  (a new session with that id); not both
//     "args": ["--settings", "<file>", ...],         optional: extra flags, only those in FLAGS, each with its value
//     "prompt": "<first prompt>",                    optional: one argv item, as claudeterm passes it
//     "view": "session-default",                     optional: the Lap preset to show it in (default session-default; "" = a plain pane)
//     "title": "Atelier" }                           optional: the Lap's name (≤ 40)
//
//   readSpec(text) → { ok:true, spec } | { ok:false, err }           pure
//   createLaunch({ claudeterm, readFile, isDir, log })
//     .load(file) → { ok, err? }    read + check the spec (main calls it once at start)
//     .take()     → the page asks (frame boot, or VRGFrame.launch()): the first call opens the session, later calls show the same terminal
//                   again (a reloaded page adopts it with its replay); never a second session
//     .state()    → { loaded, term, session, view }
'use strict';
const path = require('path');

const FORMAT = 'vrg-open-claude', VERSION = 1;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const VIEW = /^[a-z0-9-]{0,24}$/;
// the flags a spec may pass, and how many values each takes. --resume / --session-id come from their own fields only.
const FLAGS = { '--settings': 1, '--add-dir': 1, '--remote-control': 1, '-n': 1, '--name': 1, '--model': 1, '--effort': 1, '--permission-mode': 1 };
const MAX_ARGS = 40, MAX_VALUE = 1000, MAX_PROMPT = 4000, MAX_TITLE = 40;
const CTRL = /[\u0000-\u001f\u007f]/;
const KEYS = ['format', 'version', 'cwd', 'account', 'resume', 'sessionId', 'args', 'prompt', 'view', 'title'];

const plain = o => !!o && typeof o === 'object' && !Array.isArray(o);

function checkArgs(args) {
  if (!Array.isArray(args) || args.length > MAX_ARGS) return 'args';
  for (let i = 0; i < args.length;) {
    const f = args[i];
    if (typeof f !== 'string' || !Object.prototype.hasOwnProperty.call(FLAGS, f)) return 'flag:' + String(f).slice(0, 40);
    for (let k = 1; k <= FLAGS[f]; k++) {
      const v = args[i + k];
      if (typeof v !== 'string' || !v || v.length > MAX_VALUE || CTRL.test(v) || v.startsWith('-')) return 'value:' + f;
    }
    if (f === '--permission-mode' && /^bypassPermissions$/i.test(args[i + 1])) return 'value:' + f;   // never from a spec file
    i += 1 + FLAGS[f];
  }
  return '';
}

function readSpec(text) {
  let j;
  try { j = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch (e) { return { ok: false, err: 'json' }; }
  if (!plain(j)) return { ok: false, err: 'not-an-object' };
  if (j.format !== FORMAT) return { ok: false, err: 'format' };
  if (j.version !== VERSION) return { ok: false, err: 'version' };
  const extra = Object.keys(j).find(k => !KEYS.includes(k));
  if (extra) return { ok: false, err: 'key:' + extra.slice(0, 40) };
  if (typeof j.cwd !== 'string' || !path.isAbsolute(j.cwd) || CTRL.test(j.cwd)) return { ok: false, err: 'cwd' };
  if (j.account !== undefined && j.account !== 'A' && j.account !== 'B') return { ok: false, err: 'account' };
  if (j.resume !== undefined && (typeof j.resume !== 'string' || !UUID.test(j.resume))) return { ok: false, err: 'resume' };
  if (j.sessionId !== undefined && (typeof j.sessionId !== 'string' || !UUID.test(j.sessionId))) return { ok: false, err: 'sessionId' };
  if (j.resume !== undefined && j.sessionId !== undefined) return { ok: false, err: 'resume+sessionId' };
  const e = j.args === undefined ? '' : checkArgs(j.args);
  if (e) return { ok: false, err: e };
  if (j.prompt !== undefined && (typeof j.prompt !== 'string' || !j.prompt || j.prompt.length > MAX_PROMPT)) return { ok: false, err: 'prompt' };
  if (j.view !== undefined && (typeof j.view !== 'string' || !VIEW.test(j.view))) return { ok: false, err: 'view' };
  if (j.title !== undefined && (typeof j.title !== 'string' || !j.title.trim() || j.title.length > MAX_TITLE || CTRL.test(j.title))) return { ok: false, err: 'title' };
  const session = j.resume || j.sessionId || '';
  return { ok: true, spec: {
    cwd: path.resolve(j.cwd), account: j.account === 'B' ? 'B' : 'A', session,
    extraArgs: [...(j.resume ? ['--resume', j.resume] : j.sessionId ? ['--session-id', j.sessionId] : []), ...(j.args || [])],
    prompt: j.prompt, view: j.view === undefined ? 'session-default' : j.view, title: j.title ? j.title.trim() : '',
  } };
}

function createLaunch({ claudeterm, readFile, isDir, log = () => {} }) {
  let spec = null, opened = null;                                // opened = { term, prof } once the session runs

  function load(file) {
    if (typeof file !== 'string' || !file) return { ok: false, err: 'file' };
    let text;
    try { text = readFile(file); } catch (e) { log('open-claude', 'cannot read the spec'); return { ok: false, err: 'read' }; }
    const r = readSpec(text);
    if (!r.ok) { log('open-claude', 'spec refused: ' + r.err); return r; }
    if (!isDir(r.spec.cwd)) { log('open-claude', 'spec refused: cwd is not a folder'); return { ok: false, err: 'cwd' }; }
    spec = r.spec; opened = null;
    return { ok: true };
  }

  const msg = () => ({ view: spec.view, session: spec.session, title: spec.title });
  function take() {
    if (!spec) return { ok: false, err: 'none' };
    if (opened) {                                                // a reloaded page: the same terminal again, never a second session
      const r = claudeterm.show ? claudeterm.show(opened.term, msg()) : null;
      return r && r.term ? { ok: true, term: r.term, again: true } : { ok: false, err: 'gone', hu: 'A munkamenet már kilépett.' };
    }
    const r = claudeterm.open({ account: spec.account, cwd: spec.cwd, extraArgs: spec.extraArgs, firstPrompt: spec.prompt,
      session: spec.session || undefined, launch: msg() });
    if (!r || !r.term) { log('open-claude', 'the terminal did not start'); return r || { ok: false, err: 'error' }; }
    opened = { term: r.term, prof: r.prof };
    log('open-claude', 'started ' + r.term);
    return { ok: true, term: r.term };
  }

  return { load, take, state: () => ({ loaded: !!spec, term: opened ? opened.term : '', session: spec ? spec.session : '', view: spec ? spec.view : '' }) };
}

module.exports = { readSpec, createLaunch, FORMAT, VERSION, FLAGS };
