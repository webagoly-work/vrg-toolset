// watch.js — Munkamenet-figyelő: the running Claude Code sessions as cards (reads transcripts; never writes them).
//   const w = createWatch({ roots: [{ account, dir }] | () => [...], terms?: () => [{ term, account, session }], screen?: term → text,
//                           write?: (term, bytes) → bool, prices?, fs?, now?, activeMs?, max? });
//   w.cards()                         → { ok, cards: [card], rate, at }
//   w.answer({ account, session, key }) → { ok } | { ok:false, err, hu }      key = '1'…'9' | 'esc'
// A card = stats.js's snapshot + { id, account, session, project, worktree, live, term, perm, canAnswer }. It carries no absolute path:
// the folder is its last name, a worktree its name (the VRG Asztal's page rule, CONTRACT: the page names ids, main holds paths).
// Which sessions: every transcript written in the last activeMs (default 15 min), plus every session a terminal of the host is
// running (`terms`), newest first, at most `max`. A transcript is read once and then only its appended bytes.
// Permission prompts live in the terminal, not in the transcript: only a host that runs the session in its own pty (the VRG Asztal)
// passes `screen` and `write`, so only there the card's buttons answer. Standalone, the card says what the session waits for.
'use strict';
const nodeFs = require('fs'), path = require('path');
const { createTracker } = require('./stats.js');
const { permPrompt, keyFor } = require('./perm.js');

const SESSION_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ACCOUNTS = ['A', 'B'];
const ACTIVE_MS = 15 * 60 * 1000, LIVE_MS = 2 * 60 * 1000, MAX = 8, FIRST_READ = 32 * 1024 * 1024, SETTINGS_MS = 60 * 1000;
const PRICES = path.join(__dirname, 'prices.json');

const folderName = p => String(p || '').split(/[\\/]/).filter(Boolean).slice(-1)[0] || '';
// "…\<repo>\.claude\worktrees\<name>" → { project: <repo>, worktree: <name> }
function place(cwd) {
  const parts = String(cwd || '').split(/[\\/]/).filter(Boolean);
  const i = parts.lastIndexOf('worktrees');
  if (i >= 2 && parts[i - 1] === '.claude' && parts[i + 1]) return { project: parts[i - 2], worktree: parts[i + 1] };
  return { project: parts.slice(-1)[0] || '', worktree: '' };
}

function loadPrices(fs, file) {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (j && j.format === 'vrg-session-prices' && j.version === 1 && Array.isArray(j.models)) return j;
  } catch (e) {}
  return { format: 'vrg-session-prices', version: 1, usdHuf: 0, models: [] };
}

function createWatch({ roots = [], terms = () => [], screen = null, write = null, prices = null, fs = nodeFs, now = () => Date.now(),
  activeMs = ACTIVE_MS, max = MAX } = {}) {
  const rootsNow = () => (typeof roots === 'function' ? roots() : roots).filter(r => r && ACCOUNTS.includes(r.account) && typeof r.dir === 'string' && path.isAbsolute(r.dir));
  const priceTable = () => prices || loadPrices(fs, PRICES);
  const tracked = new Map();                                  // file → { offset, tracker, size }
  const effortCache = new Map();                              // account → { at, effort }

  function effortOf(r) {
    const c = effortCache.get(r.account);
    if (c && now() - c.at < SETTINGS_MS) return c.effort;
    let effort = '';
    try { const j = JSON.parse(fs.readFileSync(path.join(r.dir, 'settings.json'), 'utf8')); if (j && typeof j.effortLevel === 'string') effort = j.effortLevel.slice(0, 20); } catch (e) {}
    effortCache.set(r.account, { at: now(), effort });
    return effort;
  }

  function scan(wanted) {
    const out = [];
    for (const r of rootsNow()) {
      const proj = path.join(r.dir, 'projects');
      let dirs = [];
      try { dirs = fs.readdirSync(proj, { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('.')); } catch (e) { continue; }
      for (const d of dirs) {
        let files = [];
        try { files = fs.readdirSync(path.join(proj, d.name)); } catch (e) { continue; }
        for (const f of files) {
          const id = f.replace(/\.jsonl$/, '');
          if (id === f || !SESSION_RE.test(id)) continue;
          const file = path.join(proj, d.name, f);
          let st; try { st = fs.statSync(file); } catch (e) { continue; }
          if (!st.isFile() || !st.size) continue;
          if (now() - st.mtimeMs > activeMs && !wanted.has(r.account + ':' + id)) continue;
          out.push({ root: r, account: r.account, session: id, file, mtime: st.mtimeMs, size: st.size });
        }
      }
    }
    return out.sort((a, b) => b.mtime - a.mtime);
  }

  // read what was appended since last time (the whole file the first time, its last FIRST_READ bytes when it is huge)
  function track(s) {
    let t = tracked.get(s.file);
    if (!t || s.size < t.offset) { t = { offset: Math.max(0, s.size - FIRST_READ), tracker: createTracker(), partial: s.size > FIRST_READ }; tracked.set(s.file, t); }
    if (s.size > t.offset) {
      try {
        const fd = fs.openSync(s.file, 'r');
        try {
          const len = s.size - t.offset, buf = Buffer.alloc(len);
          const n = fs.readSync(fd, buf, 0, len, t.offset);
          t.offset += n;
          let text = buf.toString('utf8', 0, n);
          if (t.partial && !t.cut) { text = text.slice(text.indexOf('\n') + 1); t.cut = true; }   // the first line was cut in half
          t.tracker.feed(text);
        } finally { fs.closeSync(fd); }
      } catch (e) {}
    }
    return t;
  }

  function linked() {
    const m = new Map();
    let list = []; try { list = terms() || []; } catch (e) {}
    for (const t of list) if (t && t.term && ACCOUNTS.includes(t.account) && SESSION_RE.test(t.session || '')) m.set(t.account + ':' + t.session, t.term);
    return m;
  }
  const screenOf = term => { if (!screen) return ''; try { return String(screen(term) || ''); } catch (e) { return ''; } };

  function cards() {
    const links = linked();
    const p = priceTable();
    const found = scan(new Set(links.keys())).slice(0, max);
    const live = new Set(found.map(s => s.file));
    for (const f of [...tracked.keys()]) if (!live.has(f)) tracked.delete(f);
    const list = found.map(s => {
      const t = track(s);
      const snap = t.tracker.snapshot(p, { effort: effortOf(s.root) });
      const key = s.account + ':' + s.session;
      const term = links.get(key) || '';
      const perm = term ? permPrompt(screenOf(term)) : null;
      const where = place(snap.cwd);
      delete snap.cwd;
      return { id: key, account: s.account, session: s.session, ...snap, project: where.project, worktree: where.worktree,
        live: now() - s.mtime < LIVE_MS, mtime: s.mtime, term, perm, canAnswer: !!(perm && write), partial: !!t.partial };
    });
    return { ok: true, cards: list, rate: Number(p.usdHuf) || 0, at: now() };
  }

  function answer({ account, session, key } = {}) {
    if (!ACCOUNTS.includes(account) || !SESSION_RE.test(String(session || '')) || !/^([1-9]|esc)$/.test(String(key || ''))) return { ok: false, err: 'bad-request', hu: 'Érvénytelen válasz.' };
    if (!write) return { ok: false, err: 'unavailable', hu: 'Innen nem lehet válaszolni: nyisd meg a munkamenetet.' };
    const term = linked().get(account + ':' + session);
    if (!term) return { ok: false, err: 'not-found', hu: 'Ez a munkamenet nem ebben az ablakban fut.' };
    const perm = permPrompt(screenOf(term));
    const bytes = keyFor(perm, key);
    if (!perm || !bytes) return { ok: false, err: 'stale', hu: 'A kérdés már nincs a képernyőn.' };
    return write(term, bytes) ? { ok: true } : { ok: false, err: 'error', hu: 'Nem sikerült elküldeni.' };
  }

  return { cards, answer };
}

module.exports = { createWatch, place, folderName, loadPrices, SESSION_RE, ACTIVE_MS, LIVE_MS };
