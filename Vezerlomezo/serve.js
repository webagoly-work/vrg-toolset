#!/usr/bin/env node
/* Vezérlőmező — the control field's server. This PC only (127.0.0.1); the Host header must be this port's; no CORS.
     node Vezerlomezo/serve.js [--port 8820] [--no-open] [--fixtures]          http://localhost:8820
   --fixtures (or VRG_MEZO_FIXTURES=1): situation, work lines, sessions and the night state come from Vezerlomezo/fixtures/
   (a demo of an H: day: the page can be checked anywhere). The Kokpit, the Előszűrő, Divergencia, the mods and the packs are live.

   GET  /                       the page            GET /model.js, /mezo.js, /mezo.css, the Kokpit's and FUI's files (whitelisted)
   GET  /api/situation          the Helyzet strip (alarms light the master caution)
   GET  /api/worklines          main checkout, worktrees, the free folder, the newest cloud branches
   GET  /api/sessions           SessionWatch's cards (read only)
   GET  /api/night              the night driver's parts and done marks
   GET  /api/signals            Divergencia: open signals
   GET  /api/mods               ModKit's mods
   GET  /api/env?account=A|B    the Path view's env (hook names, start modes)
   GET  /api/lists              the Kokpit's agents and skills (names)
   GET  /api/packs              the launch packs (control/launch, vrg-launch v1); refused files are listed by name
   GET  /api/config             the tokens the page resolves: accounts' folders, the repo (for --plugin-dir), fixtures flag
   POST /api/gate   { request, text, mode }   the Előszűrő's verdict on the request, the dressing of the assembled text
   POST /api/packs  { pack }                  save a pack (the old file goes to _previous/ first)
   POST /api/checks                           run tools/check-start.js and check-catalog.js (read-only checks), their tails
   P1: nothing here starts a Claude session. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { execFile } = require('child_process');
const W = require('./lib/worklines.js');
const { situation } = require('./lib/situation.js');
const packs = require('./lib/packs.js');
const { createSources } = require('./lib/sources.js');

const HERE = __dirname, REPO = path.resolve(HERE, '..'), FULL = path.dirname(REPO);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
function files(repo) {
  const here = p => path.join(repo, 'Vezerlomezo', p), ph = p => path.join(repo, 'PromptHarness', p), fui = p => path.join(repo, 'shared', 'fui', p);
  return {
    '/': here('index.html'), '/index.html': here('index.html'), '/mezo.js': here('mezo.js'), '/mezo.css': here('mezo.css'), '/model.js': here('model.js'),
    '/catalog.js': ph('catalog.js'), '/engine.js': ph('engine.js'), '/path.js': ph('path.js'), '/pathview.js': ph('pathview.js'),
    '/cockpit.js': ph('cockpit.js'), '/cockpit.css': ph('cockpit.css'), '/icons.js': path.join(repo, 'shared', 'fenyjel', 'icons.js'),
    '/fui/tokens.css': fui('tokens.css'), '/fui/fui.css': fui('fui.css'), '/fui/fui.js': fui('fui.js'),
    '/fui/xypad.css': fui('xypad/xypad.css'), '/fui/xypad.js': fui('xypad/xypad.js'), '/fui/hud.css': fui('hud/hud.css'), '/fui/hud.js': fui('hud/hud.js'),
    '/fui/iso.css': fui('iso/iso.css'), '/fui/iso.js': fui('iso/iso.js'), '/fui/mosaic.js': fui('mosaic/mosaic.js'),
  };
}

function defaults() {
  const winRoot = 'H:\\VRG\\Full\\Planner_VRG_U100';
  const workRoot = process.env.VRG_WORK_ROOT || (process.platform === 'win32' && fs.existsSync(winRoot) ? winRoot : REPO);
  return {
    repo: REPO, full: FULL, workRoot,
    backupRoot: process.env.VRG_BACKUP_ROOT || path.join(path.dirname(FULL), 'Backup', 'code'),
    accountsDir: { A: process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), B: path.join(FULL, 'home', 'claude-account-b') },
    packsDir: process.env.VRG_MEZO_PACKS || path.join(REPO, 'control', 'launch'),
    fixtures: process.env.VRG_MEZO_FIXTURES === '1' || process.argv.includes('--fixtures'),
  };
}

function createServer(opts = {}) {
  const o = { ...defaults(), ...opts };
  const FILES = files(o.repo);
  const src = createSources({ repo: o.repo, full: o.full, accountsDir: o.accountsDir });
  const fixture = name => JSON.parse(fs.readFileSync(path.join(o.repo, 'Vezerlomezo', 'fixtures', name + '.json'), 'utf8'));
  const run = o.run || W.gitRunner();
  let port = o.port || 8820;

  const worklines = () => (o.fixtures ? fixture('worklines') : W.collect({ workRoot: o.workRoot, backupRoot: o.backupRoot, full: o.full, run }));
  const api = {
    situation: () => {
      if (o.fixtures) return fixture('situation');
      return situation({ repo: o.repo, workRoot: o.workRoot, full: o.full, backupRoot: o.backupRoot, worklines: worklines(), accountsDir: o.accountsDir });
    },
    worklines: () => ({ worklines: worklines() }),
    sessions: () => (o.fixtures ? fixture('sessions') : src.sessions()),
    night: () => (o.fixtures ? fixture('night') : src.night()),
    signals: () => src.signals(),
    mods: () => ({ mods: src.mods() }),
    env: q => src.env(q.get('account') === 'B' ? 'B' : 'A'),
    lists: () => src.lists(),
    packs: () => packs.list(o.packsDir),
    config: () => ({ repo: o.fixtures ? 'H:\\VRG\\Full\\Planner_VRG_U100' : o.repo, accountsDir: o.fixtures ? { A: 'C:\\Users\\webag\\.claude', B: 'H:\\VRG\\Full\\home\\claude-account-b' } : o.accountsDir, fixtures: !!o.fixtures }),
  };

  const send = (res, code, body, type = 'application/json; charset=utf-8') => {
    res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
  const readBody = req => new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > 512 * 1024) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
  const node = () => { const p = path.join(path.dirname(o.repo), 'tools', 'node', 'node.exe'); return fs.existsSync(p) ? p : process.execPath; };
  const check = script => new Promise(resolve => execFile(node(), [path.join(o.repo, 'tools', script)], { cwd: o.repo, timeout: 60000, windowsHide: true, maxBuffer: 4 << 20 },
    (err, stdout, stderr) => resolve({ script, exit: err ? (typeof err.code === 'number' ? err.code : 1) : 0, tail: String(stdout + stderr).trim().split(/\r?\n/).slice(-12) })));

  const server = http.createServer(async (req, res) => {
    const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);
    if (!hosts.has(String(req.headers.host || ''))) return send(res, 403, { ok: false });
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    try {
      if (req.method === 'GET') {
        if (p.startsWith('/api/')) {
          const fn = api[p.slice(5)];
          return fn ? send(res, 200, fn(url.searchParams)) : send(res, 404, { ok: false });
        }
        const f = FILES[p];
        if (!f) return send(res, 404, 'nincs', 'text/plain; charset=utf-8');
        res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
        return fs.createReadStream(f).on('error', () => res.end()).pipe(res);
      }
      if (req.method === 'POST') {
        // a JSON body only: a cross-site form cannot send this type without a preflight, which no CORS header here allows
        if (!/^application\/json\b/.test(String(req.headers['content-type'] || ''))) return send(res, 415, { ok: false });
        const body = await readBody(req);
        if (p === '/api/gate') return send(res, 200, src.gate({ request: body.request, text: body.text, mode: body.mode }));
        if (p === '/api/packs') { const r = packs.save(o.packsDir, body.pack); return send(res, r.ok ? 200 : 400, r); }
        if (p === '/api/checks') return send(res, 200, { ok: true, checks: await Promise.all([check('check-start.js'), check('check-catalog.js')]) });
        return send(res, 404, { ok: false });
      }
      return send(res, 405, { ok: false });
    } catch (e) {
      return send(res, 500, { ok: false, hu: String(e && e.message || e).slice(0, 160) });
    }
  });
  server.setPort = n => { port = n; };
  return { server, options: o, api };
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--port');
  const port = Number(i >= 0 ? argv[i + 1] : process.env.VRG_MEZO_PORT || 8820);
  const { server, options } = createServer({ port });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}/`;
    console.log('Vezerlomezo: ' + url + (options.fixtures ? '  (fixtures)' : ''));
    if (!argv.includes('--no-open') && process.platform === 'win32') require('child_process').spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  });
}
module.exports = { createServer, defaults };
