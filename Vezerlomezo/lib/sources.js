// sources.js — Vezérlőmező: what the other VRG tools already know, read through their own modules (nothing copied).
//   createSources({ repo, full, accountsDir, account? }) → { sessions(), night(), signals(), mods(), profiles(), env(), lists(), gate({ request, text, mode }) }
// Every reader returns plain data and never throws: a missing source answers { available:false } (or an empty list),
// so the page draws it as "nem ismert" instead of failing.
'use strict';
const nodeFs = require('fs'), path = require('path'), os = require('os');

const safe = (fn, fallback) => { try { return fn(); } catch (e) { return typeof fallback === 'function' ? fallback(e) : fallback; } };
const readJson = p => { try { return JSON.parse(nodeFs.readFileSync(p, 'utf8')); } catch (e) { return null; } };

function createSources({ repo, full, accountsDir = {} }) {
  // ---- running sessions: SessionWatch's cards (no absolute path in them)
  let watch = null;
  function sessions() {
    return safe(() => {
      if (!watch) {
        const { createWatch } = require(path.join(repo, 'SessionWatch', 'watch.js'));
        const roots = () => ['A', 'B'].filter(a => accountsDir[a]).map(a => ({ account: a, dir: accountsDir[a] }));
        watch = createWatch({ roots });
      }
      const r = watch.cards();
      const cards = (r.cards || []).map(c => ({
        id: c.id, account: c.account, project: c.project, worktree: c.worktree, branch: c.branch, title: c.title, model: c.model,
        effort: c.effort, permissionMode: c.permissionMode, live: !!c.live, updated: c.updated, started: c.started, turns: c.turns,
        cost: c.cost, context: c.context ? { pct: c.context.pct } : null, pending: c.pending || null, perm: c.perm ? { question: c.perm.question } : null,
        last: Array.isArray(c.last) ? c.last.slice(-2) : c.last,
      }));
      return { available: true, cards, rate: r.rate || null };
    }, e => ({ available: false, cards: [], hu: 'A Munkamenet-figyelő nem olvasható: ' + String(e && e.message || e).slice(0, 100) }));
  }

  // ---- the night driver: parts, done marks per role, the STOP flag (tools/night, state under <full>\night)
  function night() {
    return safe(() => {
      const parts = readJson(path.join(repo, 'tools', 'night', 'parts.json'));
      const total = parts && parts.format === 'vrg-night-parts' && Array.isArray(parts.parts) ? parts.parts.length : 0;
      const state = full ? path.join(full, 'night', 'state') : null;
      if (!state || !nodeFs.existsSync(state)) return { available: false, total, roles: [], hu: 'Nincs éjszakai állapot ezen a gépen.' };
      const roles = nodeFs.readdirSync(state, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => {
        const files = safe(() => nodeFs.readdirSync(path.join(state, d.name)).filter(n => n.endsWith('.done') && !n.startsWith('smoke-')), []);
        const latest = files.map(n => safe(() => nodeFs.statSync(path.join(state, d.name, n)).mtimeMs, 0)).reduce((a, b) => Math.max(a, b), 0);
        return { role: d.name, done: files.length, latest: latest ? new Date(latest).toISOString() : null };
      });
      return { available: true, total, roles, stop: nodeFs.existsSync(path.join(state, 'STOP')), finished: nodeFs.existsSync(path.join(state, 'quality.finished')) };
    }, { available: false, total: 0, roles: [] });
  }

  // ---- Divergencia: open signals (tools/divergence.js state())
  function signals() {
    return safe(() => {
      const d = require(path.join(repo, 'tools', 'divergence.js')).state();
      const open = d.signals.filter(s => s.status === 'open' || s.status === 'entered');
      open.sort((a, b) => (b.level || 0) - (a.level || 0));
      return { available: true, open: open.length, entered: open.filter(s => s.status === 'entered').length,
        top: open.slice(0, 6).map(s => ({ id: s.id, title: s.title, kind: s.kindLabel, level: s.level, status: s.status })) };
    }, { available: false, open: 0, top: [] });
  }

  // ---- ModKit: the mods in this repo
  function mods() {
    return safe(() => {
      const dir = path.join(repo, 'ModKit');
      return nodeFs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => readJson(path.join(dir, d.name, '.claude-plugin', 'plugin.json')))
        .filter(m => m && typeof m.name === 'string').map(m => ({ name: m.name, version: String(m.version || ''), description: String(m.description || '').slice(0, 240), blocks: blocksOf(dir, m.name) }));
    }, []);
  }

  // ---- P8: a mod's blocks (ModKit/<mod>/blocks.json, vrg-modkit-blocks v1): [{ id, hu, locked }]; none → []
  function blocksOf(dir, name) {
    const b = /^[a-z0-9-]{1,64}$/.test(name) ? readJson(path.join(dir, name, 'blocks.json')) : null;
    if (!b || b.format !== 'vrg-modkit-blocks' || b.version !== 1 || !Array.isArray(b.blocks)) return [];
    return b.blocks.filter(x => x && /^[a-z0-9-]{1,40}$/.test(x.id)).slice(0, 32).map(x => ({ id: x.id, hu: String(x.hu || x.id).slice(0, 160), locked: x.locked === true }));
  }

  // ---- ModKit profiles (VM-09): ModKit/profiles/*.json, { format: 'vrg-mod-profile', version: 1, id, title, note, use, load };
  //      a file in another format, or naming a mod in a bad shape, is left out
  function profiles() {
    return safe(() => {
      const dir = path.join(repo, 'ModKit', 'profiles');
      return nodeFs.readdirSync(dir).filter(n => n.endsWith('.json')).sort().map(n => readJson(path.join(dir, n)))
        .filter(p => p && p.format === 'vrg-mod-profile' && p.version === 1 && /^[a-z0-9-]{1,64}$/.test(p.id) && Array.isArray(p.use) && p.use.every(m => typeof m === 'string' && /^[a-z0-9-]{1,64}$/.test(m)))
        .map(p => ({ id: p.id, title: String(p.title || p.id).slice(0, 80), note: String(p.note || '').slice(0, 300), use: p.use.slice(0, 12), load: p.load === 'plugin-dir' ? 'plugin-dir' : 'installed',
          off: offMap(p.off) }));   // P8: the blocks this profile switches off, per mod
    }, []);
  }

  // P8: { mod: [block ids] } in a safe shape (the launch checks the ids against the mod's blocks.json)
  function offMap(v) {
    const out = {};
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
    for (const [k, ids] of Object.entries(v).slice(0, 12)) {
      if (!/^[a-z0-9-]{1,64}$/.test(k) || !Array.isArray(ids)) continue;
      const ok = ids.filter(x => typeof x === 'string' && /^[a-z0-9-]{1,40}$/.test(x)).slice(0, 16);
      if (ok.length) out[k] = ok;
    }
    return out;
  }

  // ---- the Path view's env: hook names and start modes from the settings files (names only, as the Vezérlő's kokpit.env)
  function env(account = 'A') {
    return safe(() => {
      const { readEnv } = require(path.join(repo, 'PromptHarness', 'env.js'));
      const acct = accountsDir[account] || accountsDir.A;
      return readEnv({
        user: acct ? [path.join(acct, 'settings.json')] : [],
        project: [path.join(repo, '.claude', 'settings.json'), path.join(repo, '.claude', 'settings.local.json')],
        accounts: ['A', 'B'].filter(a => accountsDir[a]).map(a => ({ id: a, dir: accountsDir[a] })), account,
      });
    }, () => require(path.join(repo, 'PromptHarness', 'env.js')).UNKNOWN);
  }

  // ---- the Kokpit's agent and skill names
  function lists() {
    return safe(() => {
      const L = require(path.join(repo, 'PromptHarness', 'lists.js'));
      return L.lists({ dirs: L.defaultDirs(repo, os.homedir()) });
    }, { agents: [], skills: [] });
  }

  // ---- the Előszűrő: the verdict on the user's own words, the dressing on the assembled prompt (the Vezérlő's gate, same shape)
  let pf = null, index = null;
  function gate({ request, text, mode = 'auto' }) {
    return safe(() => {
      if (!pf) { pf = require(path.join(repo, 'Prefilter', 'prefilter.js')); index = pf.loadIndex({ repo, full: full && nodeFs.existsSync(full) ? full : undefined }); }
      const words = String(request || '').slice(0, 20000);
      if (!words.trim()) return { ok: false, hu: 'Nincs kérés.' };
      const a = pf.analyze(words, { index });
      const effective = mode && mode !== 'auto' ? mode : a.verdict;
      const d = pf.dress(String(text || words).slice(0, 60000), a, { mode: mode || 'auto' });
      return {
        ok: true, verdict: a.verdict, effective, score: a.score, threshold: a.threshold, intent: a.intent, model: a.model,
        anchors: (a.anchors || []).slice(0, 8).map(x => ({ id: String(x.id || ''), title: String(x.title || ''), kind: String(x.kind || ''), source: String(x.source || '') })),
        signals: (a.signals || []).slice(0, 12).map(x => ({ kind: String(x.kind || ''), text: String(x.text || '').slice(0, 60), weight: Math.round((Number(x.weight) || 0) * 100) / 100 })),
        reasons: (a.reasons || []).slice(0, 6).map(String),
        dressed: { before: String(d.parts.before || ''), after: String(d.parts.after || ''), length: d.prompt.length },
        prompt: d.prompt, cwd: effective === 'independent' ? 'free' : 'repo', ms: a.ms,
      };
    }, e => ({ ok: false, hu: 'Az Előszűrő hibára futott: ' + String(e && e.message || e).slice(0, 120) }));
  }

  return { sessions, night, signals, mods, profiles, env, lists, gate };
}

module.exports = { createSources };
