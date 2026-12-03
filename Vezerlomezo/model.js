// model.js — Vezérlőmező: the pure model, shared by the page and the server. No DOM, no I/O.
//   const M = require('./model.js')  |  window.VRGMezo
//   M.readPack(obj) / M.blankPack()            → a launch pack ({ format:'vrg-launch', version:1, … }) | null (other formats refused)
//   M.padToSession({x,y}) / M.sessionToPad(s)  → the Autonómia × Mélység pad: x = effort, y = permission mode
//   M.command(pack, ctx)                       → { text, lines, prompt, notes }: what to run / paste, nothing is started (P1)
//   M.modsStation(pack, mods, profiles?)       → the Útvonal's Modok station, in path.js's station shape
//   M.applyProfile(pack, prof) / M.profileOf(pack, profiles)  → VM-09: a ModKit profile sets mods.use + load; which one matches
//   M.preflight(st) / M.verdict(checks, acks)  → the Go/No-Go list and its verdict
//   M.workpointOf(pack, worklines)             → the work line a pack points at, or null
// A pack holds paths only as tokens ({repo}, a worktree's name, a folder relative to it); ctx resolves them on this PC.
(function (root) {
  'use strict';

  const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
  const PERM_MODES = ['plan', 'default', 'acceptEdits', 'auto'];          // the pad's y, bottom → top (bypass is never offered)
  const MODELS = ['haiku', 'sonnet', 'opus'];
  const ACCOUNTS = ['A', 'B'];
  const TARGETS = ['terminal', 'asztal', 'felho', 'ejszaka'];
  const MOD_LOADS = ['installed', 'plugin-dir'];
  const KNOWN_MODS = ['vrg-guard', 'vrg-band', 'vrg-link'];

  const HU = {
    effort: { low: 'alacsony', medium: 'közepes', high: 'magas', xhigh: 'nagyon magas', max: 'maximális' },
    mode: { plan: 'csak terv', default: 'mindenre kérdez', acceptEdits: 'szerkesztést elfogad', auto: 'automatikus' },
    target: { terminal: 'terminál', asztal: 'VRG Asztal', felho: 'felhő', ejszaka: 'éjszakai sor' },
  };

  const str = (v, n, d = '') => (typeof v === 'string' ? v.slice(0, n) : d);
  const pick = (v, list, d) => (list.includes(v) ? v : d);
  const ID_RE = /^[a-z0-9][a-z0-9-]{0,59}$/;
  const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'csomag';
  const relOk = p => typeof p === 'string' && p.length <= 200 && !/(^|[\\/])\.\.([\\/]|$)/.test(p) && !/^([a-zA-Z]:|[\\/])/.test(p);

  function blankPack() {
    return readPack({ format: 'vrg-launch', version: 1, id: 'uj', title: 'Új indítócsomag' });
  }

  // a stranger format, or a newer version, is refused (the repo's { format, version } rule)
  function readPack(obj) {
    if (!obj || typeof obj !== 'object' || obj.format !== 'vrg-launch' || obj.version !== 1) return null;
    const wp = obj.workpoint && typeof obj.workpoint === 'object' ? obj.workpoint : {};
    const pr = obj.prompt && typeof obj.prompt === 'object' ? obj.prompt : {};
    const se = obj.session && typeof obj.session === 'object' ? obj.session : {};
    const mo = obj.mods && typeof obj.mods === 'object' ? obj.mods : {};
    const fe = obj.fence && typeof obj.fence === 'object' ? obj.fence : {};
    const id = ID_RE.test(obj.id) ? obj.id : slug(obj.title);
    return {
      format: 'vrg-launch', version: 1, id,
      title: str(obj.title, 80, id),
      note: str(obj.note, 300),
      workpoint: {
        kind: wp.kind === 'free' ? 'free' : 'repo',
        worktree: typeof wp.worktree === 'string' && /^[\w.\/-]{1,120}$/.test(wp.worktree) ? wp.worktree : null,   // null = the main checkout
        cwd: relOk(wp.cwd) && wp.cwd ? wp.cwd.replace(/\\/g, '/') : '.',
      },
      prompt: {
        workspace: pr.workspace && typeof pr.workspace === 'object' && pr.workspace.format === 'vrg-harness-workspace' ? pr.workspace : null,
        gateMode: pick(pr.gateMode, ['auto', 'context', 'independent'], 'auto'),
      },
      session: {
        account: pick(se.account, ACCOUNTS, 'A'),
        model: pick(se.model, MODELS, 'opus'),
        effort: pick(se.effort, EFFORTS, 'high'),
        permissionMode: pick(se.permissionMode, PERM_MODES, 'default'),
        target: pick(se.target, TARGETS, 'terminal'),
      },
      mods: {
        use: (Array.isArray(mo.use) ? mo.use : KNOWN_MODS).filter(m => typeof m === 'string' && /^[a-z0-9-]{1,64}$/.test(m)).slice(0, 12),
        load: pick(mo.load, MOD_LOADS, 'installed'),
        profile: typeof mo.profile === 'string' && /^[a-z0-9-]{1,64}$/.test(mo.profile) ? mo.profile : '',   // '' = chosen by hand
      },
      fence: {
        writable: (Array.isArray(fe.writable) ? fe.writable : ['{workpoint}']).filter(s => typeof s === 'string').map(s => s.slice(0, 200)).slice(0, 12),
        deny: (Array.isArray(fe.deny) ? fe.deny : ['git push --force*', 'git reset --hard*']).filter(s => typeof s === 'string').map(s => s.slice(0, 120)).slice(0, 24),
      },
    };
  }

  // ---------------------------------------------------------------- the pad
  const band = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(Math.max(0, Math.min(1, v)) * n - 1e-9)));
  const mid = (i, n) => (i + 0.5) / n;
  function padToSession(v) {
    return { effort: EFFORTS[band(v.x, EFFORTS.length)], permissionMode: PERM_MODES[band(v.y, PERM_MODES.length)] };
  }
  function sessionToPad(s) {
    return { x: mid(Math.max(0, EFFORTS.indexOf(s.effort)), EFFORTS.length), y: mid(Math.max(0, PERM_MODES.indexOf(s.permissionMode)), PERM_MODES.length) };
  }

  // ---------------------------------------------------------------- the work point
  // worklines: the server's list, each { id, name, path, branch, isMain, alarm, dirty, ahead, kind:'local'|'free'|'cloud' }
  function workpointOf(pack, worklines) {
    const list = Array.isArray(worklines) ? worklines : [];
    if (pack.workpoint.kind === 'free') return list.find(w => w.kind === 'free') || null;
    if (!pack.workpoint.worktree) return list.find(w => w.kind === 'local' && w.isMain) || null;
    return list.find(w => w.kind === 'local' && w.name === pack.workpoint.worktree) || null;
  }

  const joinWin = (a, b) => (b && b !== '.' ? a.replace(/[\\/]+$/, '') + '\\' + b.replace(/\//g, '\\') : a);
  const psq = s => "'" + String(s).replace(/'/g, "''") + "'";

  // ---------------------------------------------------------------- the command (P1: shown and copied, never run)
  // ctx: { worklines, accountsDir:{ A, B }, repo, promptText, partPaths? }
  function command(pack, ctx = {}) {
    const wl = workpointOf(pack, ctx.worklines);
    const notes = [];
    const s = pack.session;
    const dir = wl ? joinWin(wl.path, pack.workpoint.kind === 'free' ? '.' : pack.workpoint.cwd) : null;
    // the effort goes in a settings file: Windows PowerShell 5.1 strips the double quotes of a JSON argument to a native program
    const settingsLine = '$vrgSettings = Join-Path $env:TEMP ' + psq('vrg-effort-' + s.effort + '.json') + '; Set-Content -LiteralPath $vrgSettings -Encoding ASCII -Value ' + psq(JSON.stringify({ effortLevel: s.effort }));
    const argv = ['claude', '--model', s.model, '--permission-mode', s.permissionMode, '--settings', '$vrgSettings'];
    if (pack.mods.load === 'plugin-dir' && ctx.repo) for (const m of pack.mods.use) argv.push('--plugin-dir', psq(joinWin(ctx.repo, 'ModKit/' + m)));
    const lines = [];
    if (s.target === 'terminal') {
      if (!dir) notes.push('A munkapont nem található ezen a gépen: előbb válassz egy létezőt.');
      if (s.account === 'B' && ctx.accountsDir && ctx.accountsDir.B) lines.push('$env:CLAUDE_CONFIG_DIR = ' + psq(ctx.accountsDir.B));
      if (dir) lines.push('Set-Location -LiteralPath ' + psq(dir));
      lines.push(settingsLine);
      lines.push(argv.join(' '));
      notes.push('A terminálban induló munkamenetbe a promptot a „⧉ Prompt” gombbal másold be.');
    } else if (s.target === 'asztal') {
      lines.push('VRG Asztal → Vezérlő → Kokpit: illeszd be a promptot (a Vezérlő küldéskor újra átengedi az Előszűrőn).');
      notes.push('Az Asztal a saját fiók- és mappaválasztását használja; a modell és a mód itt csak ajánlás.');
    } else if (s.target === 'felho') {
      lines.push('claude.ai/code → új munkamenet: webagoly-work/vrg-toolset, ág: ' + (wl ? wl.branch : 'main'));
      notes.push('A felhőben nincs H:, nincs Electron: a prompt ne hivatkozzon H:-ra; a munka a végén átadó prompttal jön vissza.');
    } else {
      const part = { id: pack.id, title: pack.title, paths: ctx.partPaths || (pack.workpoint.cwd !== '.' ? [pack.workpoint.cwd] : []), test: '' };
      lines.push(JSON.stringify(part));
      notes.push('Éjszakai sor: ezt a sort a tools/night/parts.json "parts" listájába kell tenni; a hajtómű a saját fejlécével futtatja.');
      if (s.permissionMode !== 'auto') notes.push('Felügyelet nélküli futáshoz automatikus mód kell; a hajtómű azzal indítja.');
    }
    return { text: lines.join('\n'), lines, prompt: String(ctx.promptText || ''), notes, dir };
  }

  // ---------------------------------------------------------------- the Modok station
  // mods: [{ name, version, description }] as the server lists ModKit
  // a ModKit profile (VM-09) sets the mods and how they load; a hand edit afterwards turns the pack's profile back to ''
  function applyProfile(pack, prof) {
    if (!prof) { pack.mods.profile = ''; return pack; }
    pack.mods.use = prof.use.slice(); pack.mods.load = prof.load === 'plugin-dir' ? 'plugin-dir' : 'installed'; pack.mods.profile = prof.id;
    return pack;
  }
  /** The profile the pack's mods match now (its own first), or null. */
  function profileOf(pack, profiles) {
    const same = p => p.load === pack.mods.load && p.use.length === pack.mods.use.length && p.use.every(m => pack.mods.use.includes(m));
    const list = Array.isArray(profiles) ? profiles : [];
    return list.find(p => p.id === pack.mods.profile && same(p)) || list.find(same) || null;
  }

  function modsStation(pack, mods, profiles) {
    const known = new Map((Array.isArray(mods) ? mods : []).map(m => [m.name, m]));
    const items = pack.mods.use.map(n => ({ label: n + (known.has(n) ? ' ' + known.get(n).version : ' (nincs a ModKitben)'), state: known.has(n) ? 'on' : 'warn' }));
    const guard = pack.mods.use.includes('vrg-guard');
    const state = !pack.mods.use.length ? 'off' : items.some(i => i.state === 'warn') || !guard ? 'warn' : 'on';
    const prof = profiles ? profileOf(pack, profiles) : null;
    const detail = (prof ? prof.title + ' · ' : '') + (!pack.mods.use.length ? 'nincs mod' : pack.mods.use.length + ' mod · ' + (pack.mods.load === 'plugin-dir' ? '--plugin-dir' : 'telepítve') + (guard ? '' : ' · őr nélkül'));
    return { id: 'mods', label: 'Modok', glyph: 'MD', family: 'harness', state, detail, items, from: [] };
  }

  // ---------------------------------------------------------------- preflight (Go / No-Go)
  // st: { pack, worklines, request, check: E.check(pick) | null, gate: { verdict, effective } | null, mods, accounts:{ A:bool, B:bool } }
  function preflight(st) {
    const out = [];
    const add = (id, state, hu) => out.push({ id, state, hu });
    const { pack } = st;
    const wl = workpointOf(pack, st.worklines);
    const s = pack.session;

    if (!String(st.request || '').trim()) add('request', 'nogo', 'Nincs kérés: írd be, mit kérsz.');
    else add('request', 'go', 'Van kérés.');

    if (!wl) add('workpoint', 'nogo', 'A munkapont nem létezik ezen a gépen.');
    else if (wl.alarm === 'backup') add('workpoint', 'nogo', 'A munkapont egy BACKUP repó: ott nem dolgozunk.');
    else if (wl.alarm === 'copy') add('workpoint', 'warn', 'A munkapont egy VRG-másolat, nem a munkapéldány.');
    else add('workpoint', 'go', 'Munkapont: ' + wl.name + ' · ' + (wl.branch || '—'));

    const warns = st.check && Array.isArray(st.check.warnings) ? st.check.warnings : [];
    if (warns.length) add('conflicts', 'warn', warns.length + ' ütköző kapcsoló-pár a Kokpitban (' + String(warns[0].why || '').slice(0, 80) + ').');
    else add('conflicts', 'go', 'Nincs ütközés a kapcsolók közt.');

    const g = st.gate;
    if (g && wl) {
      const eff = g.effective || g.verdict;
      if (eff === 'independent' && wl.kind !== 'free') add('gate', 'warn', 'Az Előszűrő szerint önálló kérés, de a repóban indul: betöltődik a CLAUDE.md.');
      else if (eff === 'context' && wl.kind === 'free') add('gate', 'warn', 'Az Előszűrő szerint VRG-kontextus kell, de szabad mappában indul.');
      else if (eff === 'unsure') add('gate', 'info', 'Az Előszűrő bizonytalan: a mappát te döntöd el.');
      else add('gate', 'go', 'Az Előszűrő és a munkapont egyezik.');
    }

    if (wl && wl.kind === 'local') {
      if (wl.dirty > 0) add('dirty', 'warn', wl.dirty + ' nem commitolt változás a munkaponton.');
      if (wl.ahead > 0) add('ahead', 'info', wl.ahead + ' nem pusholt commit.');
      if (s.permissionMode === 'auto' && wl.isMain && wl.branch === 'main' && s.target !== 'ejszaka') add('automain', 'warn', 'Automatikus mód közvetlenül a main-en: worktree javasolt.');
    }

    if (!pack.mods.use.includes('vrg-guard') && s.target !== 'felho') add('guard', 'warn', 'A vrg-guard nélkül indul: a CLAUDE.md szabályait semmi sem kényszeríti ki.');
    if (s.model === 'haiku' && (s.effort === 'xhigh' || s.effort === 'max')) add('effort', 'info', 'Haiku nagyon mély gondolkodással: ritkán éri meg.');
    if (st.accounts && st.accounts[s.account] === false) add('account', 'warn', 'A(z) ' + s.account + ' fiók mappája nincs meg ezen a gépen.');
    if (s.target === 'ejszaka' && s.permissionMode !== 'auto') add('night', 'warn', 'Éjszakai sorhoz automatikus mód kell.');
    if (s.target !== 'terminal') add('target', 'info', 'Cél: ' + HU.target[s.target] + ' — ebben a fázisban csak másolható szöveg készül.');
    return out;
  }

  // nogo: something must change; hold: warnings not yet acknowledged; go: everything green or acknowledged
  function verdict(checks, acks) {
    const a = acks instanceof Set ? acks : new Set(acks || []);
    if (checks.some(c => c.state === 'nogo')) return 'nogo';
    if (checks.some(c => c.state === 'warn' && !a.has(c.id))) return 'hold';
    return 'go';
  }

  const M = { psq, joinWin, EFFORTS, PERM_MODES, MODELS, ACCOUNTS, TARGETS, KNOWN_MODS, HU, readPack, blankPack, slug, padToSession, sessionToPad, workpointOf, command, applyProfile, profileOf, modsStation, preflight, verdict };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (root) root.VRGMezo = M;
})(typeof window !== 'undefined' ? window : null);
