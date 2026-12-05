// launch.js — Vezérlőmező P2 (VM-07): a launch pack becomes a ticket, and the ticket opens a terminal tab running claude.
//   const L = require('./launch.js')
//   L.makeTicket({ pack, worklines, accountsDir, repo, mods: [{ name, dir, blocks? }], promptText, now, rand }) → { ok, ticket, settings, prompt, fence } | { ok:false, hu }
//     P8: the pack's fence → ticket.fence, <id>.fence.json (vrg-fence v1, for vrg-guard) and settings.permissions.deny (both shells)
//   L.write(dir, made, fs?) → { ticketPath, promptPath, settingsPath }
//   L.spawnArgs(repo, ticketPath) → [exe, args]  (powershell -File launcher\vrg-ticket.ps1 -Ticket <path>)
//
// The M11 rule: only shapes on an allow-list, never a free string. The page sends a pack; every path in the ticket comes from
// the server's own facts (the work line's folder, the account's folder, ModKit's folders), never from the page. The model,
// mode and effort are picked from fixed lists; bypassPermissions does not exist here. The prompt travels as a file beside the
// ticket, never on a command line. vrg-ticket.ps1 checks all of it again before it opens anything.
'use strict';
const nodeFs = require('fs'), path = require('path');
const M = require('../model.js');

const MAX_PROMPT = 24000;
const ID_RE = /^\d{8}-\d{6}-[a-z0-9]{4}$/;

function stamp(d) {
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}

// mods: [{ name, dir }] — the ModKit folders the server found (dir absolute)
function makeTicket({ pack, worklines, accountsDir = {}, repo, mods = [], promptText, now = () => new Date(), rand = () => Math.random() }) {
  const p = M.readPack(pack);
  if (!p) return { ok: false, hu: 'Ez nem indítócsomag.' };
  const boxed = p.session.target === 'karanten';   // P7 E9: the disposable VM (lib/contain.js stages it)
  if (p.session.target !== 'terminal' && !boxed) return { ok: false, hu: 'Csak a terminál és a karantén cél indít; a többi másolható szöveg.' };
  const wl = M.workpointOf(p, worklines);
  if (!wl) return { ok: false, hu: 'A munkapont nem létezik ezen a gépen.' };
  if (wl.alarm === 'backup') return { ok: false, hu: 'BACKUP repóban nem indítunk munkamenetet.' };
  if (wl.kind === 'cloud') return { ok: false, hu: 'Felhőág: előbb worktree kell.' };
  if (wl.exists === false || wl.prunable) return { ok: false, hu: 'A munkapont mappája hiányzik.' };
  if (boxed && wl.kind !== 'local') return { ok: false, hu: 'Karanténba csak helyi git munkavonal mehet.' };
  const text = String(promptText || '');
  if (!text.trim()) return { ok: false, hu: 'Üres a prompt.' };
  if (text.length > MAX_PROMPT) return { ok: false, hu: 'A prompt túl hosszú (' + text.length + ' > ' + MAX_PROMPT + ' karakter).' };

  const dir = wl.kind === 'free' ? wl.path : M.joinWin(wl.path, p.workpoint.cwd);
  const fz = M.fenceResolve(p, worklines);   // P8: the pack's fence on this work line
  if (fz.problems.length) return { ok: false, hu: 'Kerítés: ' + fz.problems.join('; ') + '.' };
  const known = new Map(mods.map(m => [m.name, m.dir]));
  const plugins = [];
  if (p.mods.load === 'plugin-dir' && !boxed) {   // no mod goes into the sandbox
    for (const n of p.mods.use) {
      if (!known.has(n)) return { ok: false, hu: 'Ismeretlen mod: ' + n + ' (nincs a ModKitben).' };
      plugins.push(known.get(n));
    }
  }
  let configDir = null;
  if (p.session.account === 'B' && !boxed) {   // the sandbox logs in inside: no account folder crosses
    if (!accountsDir.B) return { ok: false, hu: 'A B fiók mappája nincs beállítva.' };
    configDir = accountsDir.B;
  }
  const at = now();
  const id = stamp(at) + '-' + Math.floor(rand() * 36 ** 4).toString(36).padStart(4, '0');
  const ticket = {
    format: 'vrg-launch-ticket', version: 1, id, at: at.toISOString(),
    pack: p.id, title: p.title, workline: wl.id, dir, branch: wl.branch || '',
    account: p.session.account, configDir, model: p.session.model, effort: p.session.effort, permissionMode: p.session.permissionMode,
    target: p.session.target, worktreePath: wl.path, plugins, repo: repo || '', promptFile: id + '.prompt.md', settingsFile: id + '.settings.json', promptChars: text.length,
    // P8: in the Sandbox the VM is the fence (its paths are not the host's); only the denied commands go in, as settings
    fence: { writable: boxed ? [] : fz.writable, deny: fz.deny }, fenceFile: boxed ? null : id + '.fence.json',
  };
  const settings = { effortLevel: p.session.effort };
  if (fz.deny.length) settings.permissions = { deny: M.fenceDenyRules(fz.deny) };
  // P8: switched-off blocks reach the mod as its option `off`, under both names Claude Code keys it by (installed @vrg, --plugin-dir)
  const bo = boxed ? { off: {} } : M.blocksOff(p, mods);
  const offKeys = Object.keys(bo.off);
  if (offKeys.length) {
    settings.pluginConfigs = {};
    for (const m of offKeys) for (const k of [m, m + '@vrg']) settings.pluginConfigs[k] = { options: { off: bo.off[m].join(',') } };
  }
  ticket.blocksOff = bo.off;
  const fence = boxed ? null : { format: 'vrg-fence', version: 1, ticket: id, pack: p.id, writable: fz.writable, deny: fz.deny };
  return { ok: true, ticket, prompt: text, settings, fence };
}

function write(dir, made, fs = nodeFs) {
  const t = made.ticket;
  if (!ID_RE.test(t.id)) throw new Error('bad ticket id');
  fs.mkdirSync(dir, { recursive: true });
  const promptPath = path.join(dir, t.promptFile), settingsPath = path.join(dir, t.settingsFile), ticketPath = path.join(dir, t.id + '.json');
  fs.writeFileSync(promptPath, made.prompt, 'utf8');
  fs.writeFileSync(settingsPath, JSON.stringify(made.settings) + '\n', 'utf8');
  const fencePath = t.fenceFile && made.fence ? path.join(dir, t.fenceFile) : null;   // P8: vrg-guard reads it (VRG_FENCE)
  if (fencePath) fs.writeFileSync(fencePath, JSON.stringify(made.fence, null, 2) + '\n', 'utf8');
  fs.writeFileSync(ticketPath, JSON.stringify(t, null, 2) + '\n', 'utf8');   // the ticket last: the script reads it as "ready"
  return { ticketPath, promptPath, settingsPath, fencePath };
}

function spawnArgs(repo, ticketPath) {
  return ['powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(repo, 'launcher', 'vrg-ticket.ps1'), '-Ticket', ticketPath]];
}

// the newest tickets, for the board's launch log
function recent(dir, n = 8, fs = nodeFs) {
  try {
    return fs.readdirSync(dir).filter(f => /^\d{8}-\d{6}-[a-z0-9]{4}\.json$/.test(f)).sort().reverse().slice(0, n).map(f => {
      try {
        const t = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (t.format !== 'vrg-launch-ticket' || t.version !== 1) return null;
        return { id: t.id, started: fs.existsSync(path.join(dir, t.id + '.started')), claimed: fs.existsSync(path.join(dir, t.id + '.claimed')), at: t.at, pack: t.pack, title: t.title, workline: t.workline, branch: t.branch, account: t.account, model: t.model, effort: t.effort, permissionMode: t.permissionMode };
      } catch (e) { return null; }
    }).filter(Boolean);
  } catch (e) { return []; }
}

// vrg-link at the new session's start: the ticket's prompt, once. Refused when unknown, already claimed or older than maxAgeMs.
function claim(dir, id, { fs = nodeFs, now = () => Date.now(), maxAgeMs = 15 * 60 * 1000 } = {}) {
  if (!ID_RE.test(String(id || ''))) return { ok: false, hu: 'Ismeretlen jegy.' };
  let t;
  try { t = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8')); } catch (e) { return { ok: false, hu: 'Ismeretlen jegy.' }; }
  if (t.format !== 'vrg-launch-ticket' || t.version !== 1 || t.id !== id) return { ok: false, hu: 'Ismeretlen jegy.' };
  const marker = path.join(dir, id + '.claimed');
  if (fs.existsSync(marker)) return { ok: false, hu: 'Ezt a promptot már átvették.' };
  if (now() - Date.parse(t.at) > maxAgeMs) return { ok: false, hu: 'A jegy lejárt.' };
  let text;
  try { text = fs.readFileSync(path.join(dir, t.promptFile), 'utf8'); } catch (e) { return { ok: false, hu: 'A prompt fájlja hiányzik.' }; }
  fs.writeFileSync(marker, new Date(now()).toISOString());
  // P6 E14: the Stack anchors the board chose, as the text vrg-link adds to the system prompt (prompt.compose)
  const stack = t.stack && typeof t.stack.text === 'string' ? t.stack.text.slice(0, 6000) : '';
  return { ok: true, id, pack: t.pack, title: t.title, text, stack };
}

module.exports = { makeTicket, write, spawnArgs, recent, claim, MAX_PROMPT };
