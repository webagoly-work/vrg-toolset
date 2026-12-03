// agents.js — Vezérlőmező P6 (E1): the sessions Claude Code itself knows about on this machine, background ones included,
// read from `claude agents --json [--all]` (an array of { pid, cwd, kind, startedAt, sessionId, name, status }). Read only:
// the board lists them beside SessionWatch's cards and offers `claude attach <name>` / `claude logs <name>` to copy; it never
// runs those itself (attach takes over a terminal).
//   const G = createAgents({ fixtures, repo, exec? })   exec(args) → Promise<stdout>, for tests
//   await G.list() → { available, agents: [{ id, name, kind, status, where, startedAt, pid }], at } | { available:false, hu }
// Only the folder's last name leaves the server (as with SessionWatch's cards: no absolute path).
'use strict';
const fs = require('fs'), path = require('path');
const { execFile } = require('child_process');

const CACHE_MS = 15000, TIMEOUT_MS = 8000, MAX = 40;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAME = /^[\w.-]{1,80}$/;
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

function runClaude(args) {
  return new Promise((resolve, reject) => {
    const go = (exe, shell) => execFile(exe, args, { timeout: TIMEOUT_MS, windowsHide: true, shell, maxBuffer: 1 << 20 }, (err, out) => {
      if (err && process.platform === 'win32' && !shell && err.code === 'ENOENT') return go('claude', true);   // an npm install: claude.cmd
      if (err) return reject(err);
      resolve(out);
    });
    go('claude', false);
  });
}

function shape(a) {
  if (!a || !UUID.test(String(a.sessionId || ''))) return null;
  const cwd = str(a.cwd, 300);
  return {
    id: String(a.sessionId), name: NAME.test(String(a.name || '')) ? String(a.name) : '', kind: str(a.kind, 20) || 'ismeretlen', status: str(a.status, 20),
    where: cwd.split(/[\\/]/).filter(Boolean).pop() || '', startedAt: typeof a.startedAt === 'number' ? new Date(a.startedAt).toISOString() : '',
    pid: Number.isInteger(a.pid) ? a.pid : null,
  };
}

function createAgents({ fixtures = false, repo, exec = runClaude, now = () => Date.now() } = {}) {
  let cache = null;
  async function list() {
    if (cache && now() - cache.t < CACHE_MS) return cache.v;
    let v;
    try {
      const raw = fixtures ? fs.readFileSync(path.join(repo, 'Vezerlomezo', 'fixtures', 'agents.json'), 'utf8') : await exec(['agents', '--json', '--all']);
      const j = JSON.parse(String(raw).replace(/^\uFEFF/, ''));
      if (!Array.isArray(j)) throw new Error('nem lista');
      v = { available: true, agents: j.map(shape).filter(Boolean).slice(0, MAX), at: new Date(now()).toISOString() };
    } catch (e) {
      v = { available: false, agents: [], hu: 'A `claude agents` nem olvasható: ' + String(e && (e.code === 'ENOENT' ? 'nincs claude a PATH-on' : e.message) || e).slice(0, 100) };
    }
    cache = { t: now(), v };
    return v;
  }
  return { list };
}

module.exports = { createAgents, shape };
