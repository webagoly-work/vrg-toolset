#!/usr/bin/env node
// vrg-open.js - the house's link opener (Dev Night 2026-12-12, devline Delta). One command for every "open this link":
//
//   node launcher/vrg-open.js <url | file.html>      (or launcher\vrg-open.cmd <...>)
//   node launcher/vrg-open.js --group devnight       the Asztal's Dev Night tab group (Munkavaszon + the chronicle / living console)
//   --json   print the result as one JSON line       --dry   say where it would open, open nothing
//   --no-asztal   skip the VRG Asztal                --only <asztal|opera|zen|default>   that target or nothing
//
// The order: 1. the running VRG Asztal - its link door (Dashboard/shell/lib/opendoor.js; port and token in
// <userDir>/open-door.json) opens the link as a new, focused tab of the Boengeszo pane (an HTML page as its catalog app);
// 2. Opera GX ({full}\programs\opera-gx, then %LOCALAPPDATA%\Programs\Opera GX); 3. Zen ({full}\programs\zen-browser);
// 4. the system default (rundll32 url.dll: no shell parses the link); 5. the URL printed, exit code 3.
// A link with a user name or password in it is refused everywhere (the rule of Dashboard/shell/lib/search.js decide()),
// exit code 2; so are schemes other than http / https and paths that are not files.
// No network: the door is 127.0.0.1 only. Console output ASCII only.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

const REPO = (() => {
  const r = path.resolve(__dirname, '..');
  const m = r.match(/^(.*?)[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/i);
  return m ? m[1] : r;
})();
const FULL = () => process.env.VRG_FULL || path.dirname(REPO);
// the Asztal's user folder, as Dashboard/shell/lib/paths.js finds it (read only: nothing is created here)
const deskUserDir = (env = process.env) => path.join(env.VRG_DESK_HOME || path.join(path.dirname(REPO), 'home', 'desktop'), 'founder');
const DOOR = require(path.join(__dirname, '..', 'Dashboard', 'shell', 'lib', 'opendoor.js'));

// ---------- what was asked ----------
// a string -> { kind: 'url'|'file'|'group', value } or { err, hu }
function classify(input, { exists = p => fs.existsSync(p) } = {}) {
  const s = String(input == null ? '' : input).trim();
  if (!s) return { err: 'empty', hu: 'Nincs mit megnyitni.' };
  if (/^https?:\/\//i.test(s)) {
    let u;
    try { u = new URL(s); } catch (e) { return { err: 'url', hu: 'Ervenytelen cim.' }; }
    if (u.username || u.password) return { err: 'credentials', hu: 'A cimben felhasznalonev vagy jelszo van (adathalasz trukk lehet); igy nem nyitom meg.' };
    if (s.length > 4096 || /\s/.test(s)) return { err: 'url', hu: 'Tul hosszu vagy szokozt tartalmazo cim.' };
    return { kind: 'url', value: u.href };
  }
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^(javascript|data|vbscript|file):/i.test(s)) return { err: 'scheme', hu: 'Csak http(s) cim vagy helyi fajl.' };
  const abs = path.resolve(s);
  if (exists(abs)) return { kind: 'file', value: abs };
  return { err: 'missing', hu: 'Nincs ilyen fajl: ' + abs };
}

// ---------- the outside browsers ----------
function candidates(env = process.env) {
  const full = env.VRG_FULL || FULL();
  const local = env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  return [
    { id: 'opera', name: 'Opera GX', exe: path.join(full, 'programs', 'opera-gx', 'opera.exe'), args: [] },
    { id: 'opera', name: 'Opera GX', exe: path.join(local, 'Programs', 'Opera GX', 'opera.exe'), args: [] },
    { id: 'zen', name: 'Zen', exe: path.join(full, 'programs', 'zen-browser', 'zen.exe'), args: ['-new-tab'] },
  ];
}
// the plan for one target after the Asztal: the browsers that exist, then the system default
function plan(target, { env = process.env, exists = p => fs.existsSync(p), only = '' } = {}) {
  const out = [];
  for (const c of candidates(env)) if ((!only || only === c.id) && exists(c.exe) && !out.some(o => o.id === c.id)) out.push({ id: c.id, name: c.name, exe: c.exe, args: [...c.args, target] });
  if ((!only || only === 'default') && process.platform === 'win32') out.push({ id: 'default', name: 'rendszer alapertelmezett', exe: 'rundll32.exe', args: ['url.dll,FileProtocolHandler', target] });
  return out;
}

// ---------- the Asztal's door ----------
// -> { ok: true, opened, ... } | { ok: false, err, hu, fallback: true|false }
// the door file of a running Asztal -> { port, token, pid } or null
function doorOf(env = process.env, readFile = f => fs.readFileSync(f, 'utf8')) {
  try { return DOOR.readDoor(readFile(path.join(deskUserDir(env), DOOR.DOOR_FILE))); } catch (e) { return null; }   // no file: not running
}
function knock(what, { env = process.env, http = require('http'), readFile, timeout = 2500 } = {}) {
  const door = doorOf(env, readFile);
  if (!door) return Promise.resolve({ ok: false, err: 'no-door', hu: 'A VRG Asztal nem fut.', fallback: true });
  const body = JSON.stringify({ [what.kind]: what.value });
  return new Promise(res => {
    const rq = http.request({ host: '127.0.0.1', port: door.port, path: '/open', method: 'POST', timeout,
      headers: { host: '127.0.0.1:' + door.port, 'content-type': 'application/json', 'x-vrg-token': door.token, 'content-length': Buffer.byteLength(body) } }, r => {
      let b = ''; r.setEncoding('utf8'); r.on('data', d => { b += d; });
      r.on('end', () => {
        let j = null; try { j = JSON.parse(b); } catch (e) {}
        if (r.statusCode === 200 && j && j.ok) return res(j);
        const err = (j && j.err) || 'http-' + r.statusCode;
        // a refused link stays refused; anything else (web.inner off, not an app, a stale door) falls back
        res({ ok: false, err, hu: (j && j.hu) || 'A VRG Asztal nem fogadta.', fallback: err !== 'credentials' && err !== 'url' });
      });
    });
    rq.on('timeout', () => rq.destroy(new Error('timeout')));
    rq.on('error', e => res({ ok: false, err: 'no-answer', hu: 'A VRG Asztal nem valaszol (' + e.code + ').', fallback: true }));
    rq.end(body);
  });
}

function launch(step, { spawn = require('child_process').spawn } = {}) {
  return new Promise(res => {
    let p;
    try { p = spawn(step.exe, step.args, { detached: true, stdio: 'ignore', windowsHide: false }); } catch (e) { return res(false); }
    let done = false;
    p.once('error', () => { if (!done) { done = true; res(false); } });
    p.once('spawn', () => { if (!done) { done = true; p.unref(); res(true); } });
  });
}

// the whole opener -> { ok, via, target, tried: [...], hu }
async function open(input, opts = {}) {
  const { group = '', noAsztal = false, only = '', dry = false, env = process.env, exists, knockFn = knock, launchFn = launch } = opts;
  const what = group ? (/^[a-z0-9_-]{1,40}$/i.test(group) ? { kind: 'group', value: group } : { err: 'group', hu: 'Rossz csoportnev.' }) : classify(input, exists ? { exists } : {});
  if (what.err) return { ok: false, err: what.err, hu: what.hu, code: what.err === 'credentials' ? 2 : 1 };
  const tried = [];
  if (!noAsztal && (!only || only === 'asztal')) {
    if (dry && doorOf(env)) return { ok: true, via: 'asztal', target: what.value, tried, dry: true };   // a door file: the Asztal ran last
    if (dry) tried.push({ via: 'asztal', ok: false, err: 'no-door' });
    else {
      const r = await knockFn(what, { env });
      tried.push({ via: 'asztal', ok: !!r.ok, err: r.err });
      if (r.ok) return { ok: true, via: 'asztal', target: r.url || what.value, opened: r.opened, tried };
      if (!r.fallback) return { ok: false, err: r.err, hu: r.hu, code: r.err === 'credentials' ? 2 : 1, tried };
    }
  }
  if (what.kind === 'group') return { ok: false, err: 'group-needs-asztal', hu: 'Lapcsoport csak a futo VRG Asztalban nyithato.', code: 3, tried };
  for (const step of plan(what.value, { env, exists, only })) {
    if (dry) return { ok: true, via: step.id, target: what.value, tried, dry: true };
    const ok = await launchFn(step);
    tried.push({ via: step.id, ok });
    if (ok) return { ok: true, via: step.id, target: what.value, tried };
  }
  return { ok: false, err: 'no-browser', hu: 'Nincs bongeszo; a cim:', target: what.value, code: 3, tried };
}

const ascii = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?');

function parseArgs(argv) {
  const o = { input: '', group: '', json: false, dry: false, noAsztal: false, only: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') o.json = true;
    else if (a === '--dry') o.dry = true;
    else if (a === '--no-asztal') o.noAsztal = true;
    else if (a === '--group') o.group = argv[++i] || '';
    else if (a === '--only') o.only = argv[++i] || '';
    else if (!o.input) o.input = a;
  }
  return o;
}

async function main(argv) {
  const o = parseArgs(argv);
  if (!o.input && !o.group) { console.error('usage: vrg-open <url | file.html> | --group <id>  [--json] [--dry] [--no-asztal] [--only asztal|opera|zen|default]'); return 1; }
  const r = await open(o.input, o);
  if (o.json) console.log(JSON.stringify(r));
  else if (r.ok) console.log('vrg-open: ' + (r.dry ? 'would open via ' : 'opened via ') + r.via + ': ' + r.target);
  else { console.error('vrg-open: ' + ascii(r.hu)); if (r.target) console.log(r.target); }
  return r.ok ? 0 : (r.code || 1);
}

module.exports = { doorOf, classify, candidates, plan, knock, launch, open, parseArgs, deskUserDir };
if (require.main === module) main(process.argv.slice(2)).then(c => { process.exitCode = c; });
