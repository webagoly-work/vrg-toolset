// model.js — Vezérlőmező: the pure model, shared by the page and the server. No DOM, no I/O.
//   const M = require('./model.js')  |  window.VRGMezo
//   M.readPack(obj) / M.blankPack()            → a launch pack ({ format:'vrg-launch', version:1, … }) | null (other formats refused)
//   M.padToSession({x,y}) / M.sessionToPad(s)  → the Autonómia × Mélység pad: x = effort, y = permission mode
//   M.command(pack, ctx)                       → { text, lines, prompt, notes }: what to run / paste, nothing is started (P1)
//   M.modsStation(pack, mods, profiles?)       → the Útvonal's Modok station, in path.js's station shape
//   M.applyProfile(pack, prof) / M.profileOf(pack, profiles)  → VM-09: a ModKit profile sets mods.use + load; which one matches
//   M.preflight(st) / M.verdict(checks, acks)  → the Go/No-Go list and its verdict
//   M.workpointOf(pack, worklines)             → the work line a pack points at, or null
//   M.triageCard(card, t, now) / M.triageLink(session, t, now) → P3 E3: { state, ink, hu, why, rank }
//   M.laneName(text) / M.lanePlan(text, worklines) / M.mergeChecklist(line, worklines) → P3 E2: a new worktree lane, and its way back
// A pack holds paths only as tokens ({repo}, a worktree's name, a folder relative to it); ctx resolves them on this PC.
(function (root) {
  'use strict';

  const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
  const PERM_MODES = ['plan', 'default', 'acceptEdits', 'auto'];          // the pad's y, bottom → top (bypass is never offered)
  const MODELS = ['haiku', 'sonnet', 'opus'];
  const ACCOUNTS = ['A', 'B'];
  const TARGETS = ['terminal', 'asztal', 'felho', 'ejszaka', 'karanten'];   // karanten: P7 E9, Windows Sandbox
  const MOD_LOADS = ['installed', 'plugin-dir'];
  const KNOWN_MODS = ['vrg-guard', 'vrg-band', 'vrg-link'];

  const HU = {
    effort: { low: 'alacsony', medium: 'közepes', high: 'magas', xhigh: 'nagyon magas', max: 'maximális' },
    mode: { plan: 'csak terv', default: 'mindenre kérdez', acceptEdits: 'szerkesztést elfogad', auto: 'automatikus' },
    target: { terminal: 'terminál', asztal: 'VRG Asztal', felho: 'felhő', ejszaka: 'éjszakai sor', karanten: 'karantén VM' },
  };

  const str = (v, n, d = '') => (typeof v === 'string' ? v.slice(0, n) : d);
  const pick = (v, list, d) => (list.includes(v) ? v : d);
  const ID_RE = /^[a-z0-9][a-z0-9-]{0,59}$/;
  const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'csomag';
  const relOk = p => typeof p === 'string' && p.length <= 200 && !/(^|[\\/])\.\.([\\/]|$)/.test(p) && !/^([a-zA-Z]:|[\\/])/.test(p);

  function blankPack() {
    return readPack({ format: 'vrg-launch', version: 1, id: 'uj', title: 'Új indítócsomag' });
  }

  /** P8: { mod: [block ids] }, shapes only (sorted, so two equal choices compare equal). */
  function offOf(v) {
    const out = {};
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
    for (const k of Object.keys(v).sort().slice(0, 12)) {
      if (!/^[a-z0-9-]{1,64}$/.test(k) || !Array.isArray(v[k])) continue;
      const ids = [...new Set(v[k].filter(x => typeof x === 'string' && /^[a-z0-9-]{1,40}$/.test(x)))].sort().slice(0, 16);
      if (ids.length) out[k] = ids;
    }
    return out;
  }
  /** P8: the blocks really switched off: known to the mod's blocks.json, not locked, and the mod in use. mods = /api/mods. */
  function blocksOff(pack, mods) {
    const out = {}, bad = [];
    for (const [mod, ids] of Object.entries(pack.mods.off || {})) {
      if (!pack.mods.use.includes(mod)) continue;
      const m = (Array.isArray(mods) ? mods : []).find(x => x.name === mod);
      const known = new Map(((m && m.blocks) || []).map(b => [b.id, b]));
      const ok = ids.filter(id => known.has(id) && !known.get(id).locked);
      for (const id of ids) if (!ok.includes(id)) bad.push(mod + ':' + id + (known.has(id) ? ' (zárolt)' : ' (ismeretlen)'));
      if (ok.length) out[mod] = ok;
    }
    return { off: out, bad };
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
        // P6 E14: the request's Stack anchors go into the session's system prompt (through vrg-link); pick = the ids chosen
        stack: {
          inject: !!(pr.stack && pr.stack.inject === true),
          pick: (pr.stack && Array.isArray(pr.stack.pick) ? pr.stack.pick : []).filter(x => typeof x === 'string' && /^[A-Z]:[\w./:-]{1,120}$/.test(x)).slice(0, 6),
        },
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
        // P8: { mod: [block ids switched off] } (ModKit/<mod>/blocks.json); the launch drops locked or unknown ids. Only when not
        // empty, so the revision (lib/runs.js, a hash of mods) of every pack written before P8 stays the same
        ...(Object.keys(offOf(mo.off)).length ? { off: offOf(mo.off) } : {}),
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
    } else if (s.target === 'karanten') {
      lines.push('Karantén (Windows Sandbox, „agent” profil): a munkavonal HEAD-je (' + (wl ? wl.branch || wl.id : '?') + ') csak olvasható másolatként megy be,');
      lines.push('a munkamenet a Sandboxban fut: claude --model ' + s.model + ' --permission-mode ' + s.permissionMode + '  (bejelentkezés bent: /login)');
      lines.push('az eredmény: Containment\\exchange\\outbox\\<jegy>\\work.patch — átnézés után: git apply --3way');
      notes.push('A ▶ INDÍTÁS Windows-on megnyitja a Sandboxot; egyszerre csak egy futhat. Bezáráskor minden, ami bent történt, eltűnik, csak az outbox marad.');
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
    const off = offOf(prof.off);   // P8: the profile's switched-off blocks come with it
    if (Object.keys(off).length) pack.mods.off = off; else delete pack.mods.off;
    return pack;
  }
  /** The profile the pack's mods match now (its own first), or null. */
  function profileOf(pack, profiles) {
    const same = p => p.load === pack.mods.load && p.use.length === pack.mods.use.length && p.use.every(m => pack.mods.use.includes(m))
      && JSON.stringify(offOf(p.off)) === JSON.stringify(offOf(pack.mods.off));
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

  // ---------------------------------------------------------------- work lanes (P3, E2): one worktree per task
  // The repo's naming rule (tools/night/start-night.ps1, tools/driver/new-driver.js): <main>/.claude/worktrees/<name>, branch
  // wt/<name>, from main. The board makes it; merging back stays a person's step, shown as a checklist with the commands.
  const LANE_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;
  /** Free text → a lane name, or '' (accents dropped, anything else → '-'). */
  function laneName(text) {
    const n = String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
    return LANE_RE.test(n) ? n : '';
  }
  /** { ok, name, branch, rel, argv } or { ok:false, hu }; argv runs in the main checkout. */
  function lanePlan(text, worklines) {
    const name = laneName(text);
    if (!name) return { ok: false, hu: 'Adj nevet: 2–40 kisbetű, szám vagy kötőjel (pl. m70-terkep).' };
    const wl = Array.isArray(worklines) ? worklines : [];
    if (!wl.some(w => w.isMain)) return { ok: false, hu: 'Nincs fő munkapéldány: nincs hova worktree-t tenni.' };
    const branch = 'wt/' + name;
    if (wl.some(w => w.id === 'wt:' + name || w.branch === branch)) return { ok: false, hu: 'Már van ilyen munkavonal: ' + name + '.' };
    if (name === 'main') return { ok: false, hu: 'A „main” név foglalt.' };
    const rel = '.claude/worktrees/' + name;
    return { ok: true, name, branch, rel, argv: ['worktree', 'add', '-b', branch, rel, 'main'] };
  }
  /** A worktree line → { ready, items: [{ id, state, hu }], commands: [string] }; null for anything else. */
  function mergeChecklist(w, worklines) {
    if (!w || w.kind !== 'local' || w.isMain) return null;
    const main = (Array.isArray(worklines) ? worklines : []).find(x => x.isMain);
    if (!main) return null;
    const v = w.vsMain && typeof w.vsMain.ahead === 'number' ? w.vsMain : null;
    const items = [];
    items.push(w.dirty ? { id: 'clean', state: 'warn', hu: w.dirty + ' nem commitolt változás a worktree-ben: előbb commitold' } : { id: 'clean', state: 'ok', hu: 'a worktree tiszta' });
    if (!v) items.push({ id: 'ahead', state: 'warn', hu: 'nem ismert, hány commit tér el a maintől' });
    else items.push(v.ahead ? { id: 'ahead', state: 'ok', hu: v.ahead + ' commit vár összefésülésre' } : { id: 'ahead', state: 'idle', hu: 'nincs mit összefésülni (0 új commit)' });
    if (v && v.behind) items.push({ id: 'behind', state: 'warn', hu: 'a main ' + v.behind + ' committal előrébb: előbb hozd be a worktree-be (git merge main), ott futtasd a teszteket' });
    items.push(main.dirty ? { id: 'main', state: 'warn', hu: 'a fő munkapéldányban ' + main.dirty + ' nem commitolt változás' } : { id: 'main', state: 'ok', hu: 'a fő munkapéldány tiszta' });
    items.push({ id: 'tests', state: 'manual', hu: 'a tesztek lefutottak a worktree-ben (kézi pipa)' });
    const q = x => '"' + x + '"';
    const commands = [
      'git -C ' + q(main.path) + ' merge --no-ff ' + w.branch,
      'git -C ' + q(main.path) + ' worktree remove .claude/worktrees/' + w.name,
      'git -C ' + q(main.path) + ' branch -d ' + w.branch,
    ];
    return { ready: items.every(i => i.state === 'ok' || i.state === 'manual'), items, commands };
  }

  // ---------------------------------------------------------------- triage (P3, E3)
  // One colour per session, in the order a person should look: blocked (waiting on an approval, or the guard keeps refusing) →
  // burning (context or cost over the line) → stalled (working, but nothing happened for a while) → stopping → working → done → idle.
  // t = the thresholds from control/flight-rules.json ({ stallMin, contextPct, budgetHuf, refusals }); now in ms.
  const TRIAGE = { stallMin: 10, contextPct: 80, budgetHuf: 3000, refusals: 3 };
  const TRIAGE_ORDER = ['blocked', 'burning', 'stalled', 'stopping', 'working', 'done', 'idle'];
  const TRIAGE_INK = { blocked: 'alert', burning: 'alert', stalled: 'warn', stopping: 'warn', working: 'active', done: 'idle', idle: 'idle' };
  const tri = (state, hu, why) => ({ state, ink: TRIAGE_INK[state], hu, why: why || '', rank: TRIAGE_ORDER.indexOf(state) });
  /** A SessionWatch card (the session's transcript, any session). */
  function triageCard(c, t, now) {
    t = Object.assign({}, TRIAGE, t || {});
    const pct = c.context && typeof c.context.pct === 'number' ? c.context.pct : null;
    const huf = c.cost && typeof c.cost.huf === 'number' ? c.cost.huf : null;
    if (c.perm) return tri('blocked', 'VÁR RÁD', (c.perm.question || 'engedélyre vár'));
    if (c.live && pct != null && pct >= t.contextPct) return tri('burning', 'ÉGET', 'kontextus ' + pct + '% (≥ ' + t.contextPct + '%)');
    if (c.live && huf != null && t.budgetHuf > 0 && huf >= t.budgetHuf) return tri('burning', 'ÉGET', huf + ' Ft (≥ ' + t.budgetHuf + ' Ft)');
    if (c.live) {
      const age = (now - Date.parse(c.updated)) / 60000;
      return Number.isFinite(age) && age >= t.stallMin ? tri('stalled', 'BEÁLLT', Math.round(age) + ' perce nincs változás') : tri('working', 'FUT');
    }
    return c.turns ? tri('done', 'KÉSZ') : tri('idle', 'ÁLL');
  }
  /** A session vrg-link reports (lib/link.js view). */
  function triageLink(s, t, now) {
    t = Object.assign({}, TRIAGE, t || {});
    if (!s.live) return tri('idle', 'ÁLL', 'nincs jel');
    if (s.stopPending) return tri('stopping', 'LEÁLLÍTÁS…');
    if (s.working && (s.turnRefusals || 0) >= t.refusals) return tri('blocked', 'TILTÁSOK', s.turnRefusals + ' tiltás ebben a körben');
    if (s.working && typeof s.actAt === 'number' && (now - s.actAt) / 60000 >= t.stallMin) return tri('stalled', 'BEÁLLT', Math.round((now - s.actAt) / 60000) + ' perce nincs jel');
    if (s.working) return tri('working', 'DOLGOZIK');
    return s.turns ? tri('done', 'KÉSZ · VÁR') : tri('idle', 'VÁR');
  }

  /** P6 E14: which of the Stack's anchors go in: the picked ones that the Stack still names, else its first three. */
  function stackPick(pack, anchors) {
    const list = Array.isArray(anchors) ? anchors : [];
    const pk = pack && pack.prompt && pack.prompt.stack ? pack.prompt.stack.pick : [];
    const chosen = pk.length ? list.filter(a => pk.includes(a.id)) : list.slice(0, 3);
    return chosen.slice(0, 6);
  }

  // ---------------------------------------------------------------- the fence (P8)
  // A pack's fence, made concrete for one work line: the folders the session may write (absolute) and the commands it may not
  // run. Tokens: {workpoint} = the work line's root, {cwd} = the session's folder, {repo} = the main checkout, {full} = the folder
  // that holds it. An absolute Windows path is taken as it is. Refused: '..', a drive root, the backup repos, a quote.
  // The launch writes it beside the ticket (vrg-fence v1); vrg-guard holds the writable part, the settings' permissions.deny the
  // commands (so the commands hold even without the mod).
  const FENCE_TOKEN = /^\{(workpoint|cwd|repo|full)\}(?:[\\/](.*))?$/;
  const FENCE_DENY = /^(?=.*[A-Za-z])[^"`$<>\r\n]{1,120}$/;
  function fenceResolve(pack, worklines) {
    const list = Array.isArray(worklines) ? worklines : [];
    const wl = workpointOf(pack, list);
    const main = list.find(w => w.isMain) || null;
    const base = {
      workpoint: wl ? wl.path : null,
      cwd: wl ? joinWin(wl.path, pack.workpoint.kind === 'free' ? '.' : pack.workpoint.cwd) : null,
      repo: main ? main.path : null,
      full: main ? main.path.replace(/[\\/]+[^\\/]+[\\/]*$/, '') : null,
    };
    const writable = [], deny = [], problems = [];
    for (const raw of pack.fence.writable) {
      const e = String(raw).trim();
      const m = FENCE_TOKEN.exec(e);
      let abs = null;
      if (m) {
        if (!base[m[1]]) { problems.push('{' + m[1] + '}: nincs ilyen mappa ezen a gépen'); continue; }
        abs = joinWin(base[m[1]], m[2] || '');
      } else if (/^[A-Za-z]:[\\/]/.test(e)) abs = e.replace(/\//g, '\\');
      else { problems.push('„' + e.slice(0, 60) + '”: sem jelző ({workpoint}, {cwd}, {repo}, {full}), sem abszolút út'); continue; }
      abs = abs.replace(/[\\]+$/, '');
      if (/"/.test(abs) || /(^|\\)\.\.(\\|$)/.test(abs)) problems.push(e.slice(0, 60) + ': idézőjel vagy .. nem lehet benne');
      else if (/^[A-Za-z]:$/.test(abs)) problems.push(e.slice(0, 60) + ': egy egész meghajtó nem lehet írható');
      else if (/\\Backup\\code(\\|$)/i.test(abs)) problems.push(e.slice(0, 60) + ': a backup repók nem írhatók');
      else if (!writable.some(w => w.toLowerCase() === abs.toLowerCase())) writable.push(abs);
    }
    for (const raw of pack.fence.deny) {
      const d = String(raw).trim();
      if (!FENCE_DENY.test(d)) problems.push('„' + d.slice(0, 40) + '”: nem tiltható parancsminta');
      else if (!deny.includes(d)) deny.push(d);
    }
    return { writable, deny, problems };
  }
  /** The settings' permissions.deny for the fence's commands, in both shells (as the night driver writes them). */
  const fenceDenyRules = deny => ['Bash', 'PowerShell'].flatMap(sh => deny.map(d => sh + '(' + d + ')'));

  // ---------------------------------------------------------------- preflight (Go / No-Go)
  // st: { pack, worklines, request, check: E.check(pick) | null, gate: { verdict, effective } | null, mods, accounts:{ A:bool, B:bool }, anchors? }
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

    const boxed = s.target === 'karanten';
    if (boxed) {   // P7 E9: the disposable VM gets a read-only copy of HEAD; nothing of the host's session setup goes in
      if (wl && wl.kind !== 'local') add('contain', 'nogo', 'Karanténba csak helyi git munkavonal mehet (a HEAD-je megy be másolatként).');
      else add('contain', 'go', 'Karantén: Windows Sandbox, van hálózat, nincs vágólap; a HEAD csak olvasható másolat, a változás patch-ként jön ki.');
      if (wl && wl.dirty > 0) add('containDirty', 'warn', wl.dirty + ' nem commitolt változás: a karanténba csak a HEAD megy be, ezek nem.');
      add('containLogin', 'info', 'Bent be kell jelentkezni (/login): hitelesítés nem lép át a határon. A modok és a CLAUDE.md-n túli beállítások nem mennek be.');
      if (s.permissionMode === 'plan' || s.permissionMode === 'default') add('containMode', 'info', 'A karantén eldobható: ott az automatikus mód is vállalható.');
    }
    if (wl && wl.kind === 'local' && !boxed) {
      if (wl.dirty > 0) add('dirty', 'warn', wl.dirty + ' nem commitolt változás a munkaponton.');
      if (wl.ahead > 0) add('ahead', 'info', wl.ahead + ' nem pusholt commit.');
      if (s.permissionMode === 'auto' && wl.isMain && wl.branch === 'main' && s.target !== 'ejszaka') add('automain', 'warn', 'Automatikus mód közvetlenül a main-en: worktree javasolt.');
    }

    if (pack.prompt.stack && pack.prompt.stack.inject && !boxed) {
      if (!pack.mods.use.includes('vrg-link')) add('stack', 'warn', 'A Stack-horgonyokat a vrg-link viszi be a munkamenetbe, de nincs a modok közt.');
      else if (Array.isArray(st.anchors) && !st.anchors.length) add('stack', 'info', 'A Stack nem adott horgonyt ehhez a kéréshez: nem kerül be semmi.');
      else add('stack', 'go', 'Stack-horgonyok: ' + (pack.prompt.stack.pick.length || Math.min(3, (st.anchors || []).length) || '?') + ' kerül a munkamenet rendszerpromptjába.');
    }
    if (!boxed && wl) {   // P8: the pack's fence, made concrete for this work line
      const fz = fenceResolve(pack, st.worklines);
      if (fz.problems.length) add('fence', 'nogo', 'Kerítés: ' + fz.problems.join('; ') + '.');
      else if (!fz.writable.length) add('fence', 'info', 'Kerítés: csak olvasható munkamenet (a temp mappán kívül sehová sem írhat)' + (fz.deny.length ? '; ' + fz.deny.length + ' tiltott parancs.' : '.'));
      else add('fence', 'go', 'Kerítés: írható ' + fz.writable.length + ' mappa' + (fz.deny.length ? ', ' + fz.deny.length + ' tiltott parancs' : '') + '.');
    }
    if (!boxed && st.mods) {   // P8: the guard's (or another mod's) blocks switched off for this session
      const bo = blocksOff(pack, st.mods);
      const list = Object.entries(bo.off).map(([m, ids]) => m + ': ' + ids.join(', '));
      if (bo.bad.length) add('blocks', 'warn', 'Nem kapcsolható ki, ezek bekapcsolva maradnak: ' + bo.bad.join('; ') + '.');
      if (list.length) add('blocksOff', 'info', 'Kikapcsolt blokkok: ' + list.join(' · ') + '.');
    }
    if (!pack.mods.use.includes('vrg-guard') && s.target !== 'felho' && !boxed) add('guard', 'warn', 'A vrg-guard nélkül indul: a CLAUDE.md szabályait és a kerítés írható részét semmi sem tartja (a tiltott parancsokat a Claude Code maga tiltja).');
    if (s.model === 'haiku' && (s.effort === 'xhigh' || s.effort === 'max')) add('effort', 'info', 'Haiku nagyon mély gondolkodással: ritkán éri meg.');
    if (st.accounts && st.accounts[s.account] === false && !boxed) add('account', 'warn', 'A(z) ' + s.account + ' fiók mappája nincs meg ezen a gépen.');
    if (s.target === 'ejszaka' && s.permissionMode !== 'auto') add('night', 'warn', 'Éjszakai sorhoz automatikus mód kell.');
    if (s.target !== 'terminal' && !boxed) add('target', 'info', 'Cél: ' + HU.target[s.target] + ' — ebben a fázisban csak másolható szöveg készül.');
    return out;
  }

  // nogo: something must change; hold: warnings not yet acknowledged; go: everything green or acknowledged
  function verdict(checks, acks) {
    const a = acks instanceof Set ? acks : new Set(acks || []);
    if (checks.some(c => c.state === 'nogo')) return 'nogo';
    if (checks.some(c => c.state === 'warn' && !a.has(c.id))) return 'hold';
    return 'go';
  }

  const M = { psq, joinWin, EFFORTS, PERM_MODES, MODELS, ACCOUNTS, TARGETS, KNOWN_MODS, HU, readPack, blankPack, slug, padToSession, sessionToPad, workpointOf, command, applyProfile, profileOf, modsStation, preflight, stackPick, verdict, TRIAGE, TRIAGE_ORDER, triageCard, triageLink, blocksOff, fenceResolve, fenceDenyRules, laneName, lanePlan, mergeChecklist };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (root) root.VRGMezo = M;
})(typeof window !== 'undefined' ? window : null);
