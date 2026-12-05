// contain.js — Vezérlőmező P7 (E9): a launch into the disposable VM. A pack with target "karanten" is staged for Windows
// Sandbox with the Containment kit's "agent" profile (Containment/profiles.json): network on (Claude needs its API), clipboard
// off, the work line's HEAD as a read-only `git archive` (tracked files only: nothing gitignored, no .credentials), Node and Git
// read-only from <full>\tools, and one writable outbox folder for this run. No credential crosses: the session logs in inside.
// The session's changes come back as a patch (contain/start.js makes it); the board lists it to review, never applies it.
//   const C = createContain({ repo, full, root?, git? })      root: the Containment kit (default <repo>\Containment)
//   C.stage({ ticket, prompt, settings, worktreePath }) → { ok, inbox, outbox, wsb, bytes } | { ok:false, hu }
//   C.spawnArgs(wsb) → [exe, args]            C.results() → [{ id, title, state, exit, files, insertions, deletions, patchBytes, patch, outbox }]
//   wsbXml(box, maps, logon, memMB)          the same fields contain-lib.ps1 New-WsbConfig writes, plus the extra maps
'use strict';
const nodeFs = require('fs'), path = require('path'), cp = require('child_process');

const ID = /^\d{8}-\d{6}-[a-z0-9]{4}$/;
const GUEST = { inbox: 'C:\\Containment\\inbox', outbox: 'C:\\Containment\\outbox', node: 'C:\\vrg\\node', git: 'C:\\vrg\\git' };
const MAX_TAR = 400 << 20;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ed = b => (b ? 'Enable' : 'Disable');

function wsbXml(box, maps, logon, memMB) {
  const clip = !!box.clipboard;
  const L = ['<Configuration>',
    '  <VGpu>' + ed(box.vgpu) + '</VGpu>', '  <Networking>' + ed(box.network) + '</Networking>',
    '  <ClipboardRedirection>' + ed(clip) + '</ClipboardRedirection>', '  <PrinterRedirection>' + ed(box.printer) + '</PrinterRedirection>',
    '  <AudioInput>' + ed(box.audioIn) + '</AudioInput>', '  <VideoInput>' + ed(box.videoIn) + '</VideoInput>',
    '  <ProtectedClient>' + ed(!clip) + '</ProtectedClient>'];
  if (memMB > 0) L.push('  <MemoryInMB>' + memMB + '</MemoryInMB>');
  if (maps.length) {
    L.push('  <MappedFolders>');
    for (const m of maps) L.push('    <MappedFolder><HostFolder>' + esc(m.host) + '</HostFolder><SandboxFolder>' + esc(m.guest) + '</SandboxFolder><ReadOnly>' + (m.readOnly ? 'true' : 'false') + '</ReadOnly></MappedFolder>');
    L.push('  </MappedFolders>');
  }
  L.push('  <LogonCommand><Command>' + esc(logon) + '</Command></LogonCommand>', '</Configuration>');
  return L.join('\r\n') + '\r\n';
}

function runCmd(ticket) {
  return ['@echo off', 'chcp 65001 >nul', 'title VRG karanten ' + ticket,
    'set "PATH=' + GUEST.node + ';' + GUEST.git + '\\cmd;%PATH%"', 'set "DISABLE_AUTOUPDATER=1"',
    '"' + GUEST.node + '\\node.exe" "' + GUEST.inbox + '\\start.js"', 'echo.',
    'echo Kesz. Az eredmeny a gazdagepen: Containment\\exchange\\outbox\\' + ticket,
    'echo Ha bezarod az ablakot, a Sandbox mindent eldob, ami benne tortent.', 'pause', ''].join('\r\n');   // CRLF: cmd.exe
}

function createContain({ repo, full, root, git = (cwd, args) => cp.execFileSync('git', args, { cwd, maxBuffer: 1 << 20 }).toString('utf8'), fs = nodeFs } = {}) {
  const kit = root || path.join(repo, 'Containment');
  const inboxRoot = path.join(kit, 'exchange', 'inbox'), outboxRoot = path.join(kit, 'exchange', 'outbox'), sessions = path.join(kit, 'runtime', 'sessions');

  function box() {
    const j = JSON.parse(fs.readFileSync(path.join(kit, 'profiles.json'), 'utf8'));
    if (j.format !== 'vrg-containment-profiles' || j.version !== 1) throw new Error('profiles.json: ismeretlen formátum');
    const b = (j.profiles || []).find(p => p.id === 'agent');
    if (!b) throw new Error('nincs "agent" profil a Containment profiles.json-ban');
    return b;
  }

  function stage({ ticket, prompt, settings, worktreePath }) {
    if (!ticket || !ID.test(ticket.id)) return { ok: false, hu: 'Rossz jegy.' };
    let b; try { b = box(); } catch (e) { return { ok: false, hu: 'Karantén: ' + e.message }; }
    const tools = path.join(full || path.dirname(repo), 'tools');
    const nodeDir = path.join(tools, 'node'), gitDir = path.join(tools, 'git');
    if (!fs.existsSync(path.join(nodeDir, 'node.exe')) && !fs.existsSync(path.join(nodeDir, 'node'))) return { ok: false, hu: 'Karantén: nincs Node a ' + nodeDir + ' mappában (a Sandbox onnan kapja, csak olvashatóan).' };
    if (!fs.existsSync(gitDir)) return { ok: false, hu: 'Karantén: nincs Git a ' + gitDir + ' mappában.' };
    let head = '';
    try { head = git(worktreePath, ['rev-parse', 'HEAD']).trim(); } catch (e) { return { ok: false, hu: 'Karantén: a munkavonal nem git munkapéldány.' }; }
    const inbox = path.join(inboxRoot, ticket.id + '-agent'), outbox = path.join(outboxRoot, ticket.id);
    fs.mkdirSync(inbox, { recursive: true }); fs.mkdirSync(outbox, { recursive: true }); fs.mkdirSync(sessions, { recursive: true });
    const tar = path.join(inbox, 'work.tar');
    try { git(worktreePath, ['archive', '--format=tar', '-o', tar, 'HEAD']); } catch (e) { return { ok: false, hu: 'Karantén: a git archive nem sikerült: ' + String(e.message).slice(0, 100) }; }
    const bytes = fs.statSync(tar).size;
    if (bytes > MAX_TAR) { fs.rmSync(inbox, { recursive: true, force: true }); return { ok: false, hu: 'Karantén: a munkamásolat túl nagy (' + Math.round(bytes / 1048576) + ' MB > ' + (MAX_TAR >> 20) + ' MB).' }; }
    fs.writeFileSync(path.join(inbox, 'prompt.md'), String(prompt), 'utf8');
    fs.writeFileSync(path.join(inbox, 'settings.json'), JSON.stringify(settings || {}) + '\n', 'utf8');
    fs.writeFileSync(path.join(inbox, 'job.json'), JSON.stringify({ format: 'vrg-contain-job', version: 1, ticket: ticket.id, title: ticket.title, model: ticket.model,
      effort: ticket.effort, permissionMode: ticket.permissionMode, repoName: path.basename(String(ticket.repo || worktreePath)) || 'work', branch: ticket.branch || '', head }, null, 2) + '\n', 'utf8');
    fs.copyFileSync(path.join(__dirname, '..', 'contain', 'start.js'), path.join(inbox, 'start.js'));
    fs.writeFileSync(path.join(inbox, 'run.cmd'), runCmd(ticket.id), 'utf8');
    const maps = [
      { host: inbox, guest: GUEST.inbox, readOnly: true },
      { host: outbox, guest: GUEST.outbox, readOnly: false },
      { host: nodeDir, guest: GUEST.node, readOnly: true },
      { host: gitDir, guest: GUEST.git, readOnly: true },
    ];
    const wsb = path.join(sessions, 'agent-' + ticket.id + '.wsb');
    fs.writeFileSync(wsb, wsbXml(b, maps, 'cmd.exe /c start "VRG karanten" cmd.exe /k ' + GUEST.inbox + '\\run.cmd', b.memoryMB || 8192), 'utf8');
    return { ok: true, inbox, outbox, wsb, bytes, head };
  }

  function spawnArgs(wsb) { return [path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsSandbox.exe'), [wsb]]; }

  // what came out; everything in an outbox was written by the untrusted machine: read as data, clipped, never run
  function results() {
    let ids = [];
    try { ids = fs.readdirSync(outboxRoot).filter(n => ID.test(n)).sort().reverse().slice(0, 12); } catch (e) { return []; }
    const rd = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
    const num = v => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
    return ids.map(id => {
      const dir = path.join(outboxRoot, id);
      const st = rd(path.join(dir, 'started.json')), r = rd(path.join(dir, 'result.json'));
      const done = !!(r && r.format === 'vrg-contain-result');
      const patch = path.join(dir, 'work.patch');
      return {
        id, title: st && typeof st.title === 'string' ? st.title.slice(0, 120) : '', state: done ? (r.exit === 0 ? 'kesz' : 'hiba') : st ? 'fut' : 'var',
        exit: done ? (typeof r.exit === 'number' ? r.exit : String(r.exit).slice(0, 120)) : null,
        files: done ? num(r.files) : 0, insertions: done ? num(r.insertions) : 0, deletions: done ? num(r.deletions) : 0,
        patchBytes: fs.existsSync(patch) ? fs.statSync(patch).size : 0, patch, outbox: dir,
      };
    });
  }

  return { stage, spawnArgs, results, box, roots: { inboxRoot, outboxRoot, sessions } };
}

module.exports = { createContain, wsbXml, runCmd, GUEST };
