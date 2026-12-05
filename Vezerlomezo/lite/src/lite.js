// Vezérlő Lite — the Vezérlőmező as one offline page: type the request, dress it with the Kokpit's switches (PromptHarness
// catalog.js + engine.js, inlined unchanged), choose how the session should start, check the Go / No-Go list, copy the prompt and
// the command. Nothing here talks to a server. The full version's server-only parts are shown greyed when "Full version
// preview" is on. Settings are saved in this browser and can be baked into a copy of this file (Export customised HTML):
//   a JSON script tag with id "lite-config": { "format": "vrg-mezo-lite-config", "version": 1, … }
// The pack file is the full version's launch pack ({ "format": "vrg-launch", "version": 1 }); a reader refuses any other format.
(function () {
  'use strict';
  const W = window, D = document;
  const $ = id => D.getElementById(id);

  // the page exactly as it was served, before anything below changes it: the export rebuilds the file from these parts
  const PRISTINE = {
    app: $('app').outerHTML,
    head: [...D.querySelectorAll('title[data-lite],meta[data-lite],link[data-lite],style[data-lite]')].map(e => e.outerHTML),
    scripts: [...D.querySelectorAll('script[data-lite]:not(#lite-config)')].map(e => e.outerHTML),
  };

  const BASE = W.VMLCatalog, MAKE = W.VMLEngine;
  const CFG_FORMAT = 'vrg-mezo-lite-config';
  const LS_CFG = 'vml.config.v1', LS_DRAFT = 'vml.draft.v1';
  const ACCENTS = { teal: ['#3fc1c9', '#0b7f88'], blue: ['#5aa9ff', '#1f5fbf'], green: ['#5fcf80', '#1d7f3e'], violet: ['#a98bff', '#6340c9'], white: ['#e8ecef', '#30363b'] };
  const TARGETS = ['terminal', 'web', 'remote'];
  const ENGINE_TARGET = { terminal: 'desktop', web: 'web', remote: 'remote' };
  const LEVELS = ['alap', 'halado', 'pro'];
  const SLOTS = ['pre', 'post', 'tail'];

  // ------------------------------------------------------------------ words
  const T = {
    hu: {
      'sub': 'Prompt, kapcsolók, indítási parancs · offline', 'full.toggle': 'Teljes változat', 'full.chip': 'teljes változat', 'pal.btn': 'Paletta', 'set.btn': 'Beállítások',
      'z1.code': 'HOL', 'z1.h': 'Hol fut', 'hol.root': 'Projekt mappa', 'hol.cwd': 'Almappa (a projekten belül)',
      'hol.help': 'A mappát a parancs Set-Location / cd sora használja. Üresen hagyva a parancs ott fut, ahol a terminál épp áll.',
      'z2.code': 'MIT', 'z2.h': 'Mit kérsz', 'mit.req': 'Kérés', 'mit.prompt': 'A kész prompt', 'mit.preset': '— sablon —', 'mit.custom': 'Saját',
      'mit.placeholder': 'Írd ide, mit kérsz a munkamenettől. Az első bekezdés a lényeg; a kapcsolók ezt öltöztetik fel.',
      'lvl.alap': 'Alap', 'lvl.halado': 'Haladó', 'lvl.pro': 'Pro', 'lib.off': 'beépített kapcsolók kikapcsolva', 'lib.on': '{n} kapcsoló · {s} szakasz',
      'copy.prompt': '⧉ Prompt', 'chars': '{n} karakter', 'fix': 'Javítás: {x}', 'added': 'hozzáadva ({x} miatt)',
      'z3.code': 'HOGYAN', 'z3.h': 'Hogyan induljon', 'how.acct': 'Fiók', 'how.model': 'Modell', 'how.target': 'Cél', 'how.mods': 'Modok', 'how.load': 'Betöltés',
      'how.pre': 'Előrepülés', 'how.pack': 'Indítócsomag', 'pad.x': 'mélység →', 'pad.y': '↑ autonómia', 'pad.read': 'mélység {e} · autonómia {m}',
      'tg.terminal': 'terminál', 'tg.web': 'claude.ai', 'tg.remote': 'telefon', 'ld.installed': 'telepítve', 'ld.plugin-dir': '--plugin-dir',
      'prof.none': '— egyéni (kézzel) —', 'mods.none': 'Nincs mod megadva. A Beállítások → Modok fülön adhatsz hozzá.',
      'go': '⏎ Prompt másolása', 'copy.cmd': '⧉ Parancs', 'v.go': 'MEHET', 'v.hold': 'TARTÁS', 'v.nogo': 'ÁLLJ', 'ack': 'Tudomásul', 'acked': 'tudomásul véve',
      'st.go': 'OK', 'st.warn': 'FIGYELJ', 'st.nogo': 'ÁLLJ', 'st.info': 'INFÓ',
      'pf.req.no': 'Nincs kérés: írd be, mit kérsz.', 'pf.req.ok': 'Van kérés.', 'pf.len': 'A prompt {n} karakter, a határ {m}.', 'pf.len.ok': 'A prompt hossza rendben ({n}).',
      'pf.bypass': 'A parancssablon engedélyek nélküli futást kér (bypass / skip-permissions): ezt a Vezérlő nem kínálja.',
      'pf.conf': '{n} ütköző kapcsoló-pár ({x}).', 'pf.conf.ok': 'Nincs ütközés a kapcsolók közt.', 'pf.root': 'Nincs projekt mappa: a parancs ott fut, ahol a terminál áll.',
      'pf.auto': 'Automatikus mód: kérdés nélkül szerkeszt és futtat. Külön ágon vagy worktree-ben indítsd.', 'pf.rec': 'Ajánlott mod nélkül indul: {x}.',
      'pf.haiku': 'Haiku nagyon mély gondolkodással ritkán éri meg.', 'pf.target': 'Cél: {x} — ehhez csak a prompt kell, a parancs nem.',
      'cmd.web': 'claude.ai → új beszélgetés: illeszd be a promptot. Fájlt kézzel tölts fel; helyi ügynök és skill ott nincs.',
      'cmd.remote': 'Telefon / Remote Control: a munkamenet a gépeden fut; illeszd be a promptot. Röviden jobb.',
      'n.paste': 'A munkamenet indulása után illeszd be a promptot (⏎ vagy ⧉ Prompt).', 'n.modsdir': 'A --plugin-dir betöltéshez add meg a modok mappáját (Beállítások → Projekt).',
      'n.ps': 'PowerShell: az effort egy ideiglenes settings fájlba kerül (a Windows PowerShell 5.1 leveszi a JSON idézőjeleit).',
      'pk.dl': '↓ Letöltés', 'pk.copy': '⧉ JSON', 'pk.import': '↑ Betöltés', 'pk.new': 'Új', 'pk.title': 'Új indítócsomag',
      'copied': '{x} a vágólapon.', 'copy.fail': 'A vágólap nem érhető el: jelöld ki a szöveget kézzel.', 'the.prompt': 'A prompt', 'the.cmd': 'A parancs', 'the.json': 'A JSON',
      'not.go': 'Még nem MEHET: {x}', 'saved': 'Mentve.', 'declined': 'A mentés elmaradt.', 'loaded': 'Betöltve: {x}', 'refused': 'Ismeretlen formátum: csak vrg-launch v1 (csomag) vagy vrg-mezo-lite-config v1 (beállítás) tölthető be.',
      'z4.code': 'FUTÁS', 'z4.h': 'Mi fut most',
      'set.h': 'Beállítások', 'set.save': 'Mentés', 'set.cancel': 'Mégse', 'tab.general': 'Általános', 'tab.session': 'Munkamenet', 'tab.project': 'Projekt', 'tab.mods': 'Modok', 'tab.prompt': 'Prompt', 'tab.data': 'Adat',
      's.lang': 'Nyelv', 's.title': 'Cím', 's.sub': 'Alcím', 's.theme': 'Téma', 's.accent': 'Kiemelő szín (aktív állapot)', 's.intensity': 'Állapotszínek erőssége',
      's.models': 'Modellek (vesszővel)', 's.modes': 'Engedélymódok, alulról felfelé (a bypass nem vehető fel)', 's.efforts': 'Mélység-fokozatok, balról jobbra', 's.defmodel': 'Alap modell',
      's.accounts': 'Fiókok, soronként: azonosító | név | config mappa (CLAUDE_CONFIG_DIR, üresen = alapértelmezett)', 's.targets': 'Célok',
      's.root': 'Projekt mappa', 's.shell': 'Parancs-héj', 's.tpl': 'Claude-sor sablonja. Helyőrzők: {model} {mode} {effort} {settings} {plugins} {account}', 's.modsdir': 'Modok mappája (--plugin-dir)', 's.max': 'Prompt felső határa (karakter)',
      's.mods': 'Modok, soronként: név | leírás | * (* = ajánlott, hiánya figyelmeztet)', 's.profiles': 'Profilok, soronként: azonosító | cím | mod mod … | installed vagy plugin-dir',
      's.library': 'Beépített kapcsolók (VRG Kokpit könyvtár, magyar szövegekkel)', 's.hidden': 'Elrejtett kapcsolók (azonosítók vesszővel, pl. ctx.stack)', 's.snippets': 'Saját kapcsolók, soronként: cím | pre, post vagy tail | szöveg',
      's.presets': 'Kiinduló beállítás', 'pr.generic': 'Általános', 'pr.vrg': 'VRG', 's.presets.help': 'Betölti az űrlapba; a Mentés alkalmazza.',
      'd.export': 'Saját HTML exportálása', 'd.withpack': 'a jelenlegi csomaggal együtt', 'd.cfg.dl': '↓ Beállítás JSON', 'd.cfg.import': '↑ Beállítás betöltése', 'd.reset': 'Vissza az alapra',
      'd.help': 'Az exportált HTML ennek az oldalnak a másolata a mostani (mentett) beállításokkal beégetve. Megnyitva ugyanígy működik, és tovább szabható.',
      'd.reset.ok': 'Alapbeállítás visszaállítva.', 'd.store': 'A beállítások ebben a böngészőben maradnak; másik gépre az exportált HTML vagy a JSON viszi át.',
      'th.auto': 'rendszer', 'th.dark': 'sötét', 'th.light': 'világos', 'e.line': '{n}. sor nem értelmezhető ({x}).', 'e.empty': '{x}: legalább egy elem kell.',
      'io.export': 'Mentés kézzel', 'io.export.help': 'Ez a nézet nem tud fájlt menteni: másold ki a szöveget, és mentsd {x} néven.', 'io.import': 'Betöltés', 'io.import.help': 'Illeszd be a JSON-t, vagy válassz fájlt. Indítócsomag (vrg-launch v1) vagy beállítás (vrg-mezo-lite-config v1).',
      'io.file': 'Fájl…', 'io.load': 'Betöltés', 'io.copy': '⧉ Másolás', 'close': 'Bezárás',
      'pal.ph': 'Parancs, sablon, szakasz…', 'keys': 'Billentyűk', 'k.zones': 'zónák', 'k.req': 'kérés', 'k.pal': 'paletta', 'k.go': 'prompt másolása, ha MEHET', 'k.set': 'beállítások',
      'about': 'Az alap a VRG Vezérlőmező (Planner_VRG_U100 / Vezerlomezo) offline kivonata; a kapcsolók a Kokpit (PromptHarness) könyvtárából jönnek.',
      'g.helyzet': 'Helyzet-sáv', 'g.helyzet.n': 'A teljes változatban: ág, nem commitolt és nem pusholt változások, fiókok, riasztások — élőben a gépről.',
      'g.wl': 'Munkavonalak', 'g.wl.n': 'A teljes változatban a git munkapéldány, a worktree-k és a felhős ágak listája; innen választod a munkapontot.',
      'g.fence': 'Kerítés', 'g.fence.n': 'A teljes változatban: írható mappák és tiltott parancsok, amit a vrg-guard mod a munkamenetben kikényszerít.',
      'g.gate': 'Előszűrő', 'g.gate.n': 'A teljes változatban a szerver megmondja, kell-e projekt-kontextus a kéréshez, vagy önálló kérdés.',
      'g.launch': '▶ INDÍTÁS', 'g.launch.n': 'A teljes változatban MEHET-nél Enterre új terminálfül nyílik: a szerver újra ellenőriz, jegyet ír, a prompt a vrg-link modon jut be.',
      'g.log': 'Indítások', 'g.log.n': 'Az indítási jegyek: JEGY → ELINDULT → ÁTVÉVE.', 'g.asztal': 'VRG Asztal', 'g.asztal.n': 'Az asztali alkalmazás Vezérlő paneljéből ugyanez az oldal nyílik.',
      'g.sessions': 'Munkamenetek', 'g.sessions.n': 'A futó munkamenetek kártyái: dolgozik / vár rád / áll, kontextus-töltöttség.',
      'g.link': 'Kapcsolt · vrg-link', 'g.link.n': 'A vrg-link modos munkamenetek élőben jelentenek; a ■ Állj leállítja a futó kört (andon).',
      'g.stopall': '■ MINDENT LEÁLLÍT', 'g.stop': '■ Állj', 'g.night': 'Éjszakai hajtómű', 'g.night.n': 'Felügyelet nélküli futás szerepenként.', 'g.div': 'Divergencia', 'g.div.n': 'Ahol a munkavonalak eltérnek egymástól.',
      'g.example': 'példa', 'g.works': 'dolgozik', 'g.waits': 'vár rád', 'g.idle': 'áll',
      'cmd.label': 'Indítás', 'pal.go': 'Prompt másolása', 'pal.cmd': 'Parancs másolása', 'pal.full': 'Teljes változat előnézete', 'pal.set': 'Beállítások', 'pal.export': 'Saját HTML exportálása', 'pal.import': 'Betöltés (csomag vagy beállítás)', 'pal.preset': 'Sablon: ', 'pal.zone': 'Zóna: ',
    },
    en: {
      'sub': 'Prompt, switches, launch command · offline', 'full.toggle': 'Full version', 'full.chip': 'full version', 'pal.btn': 'Palette', 'set.btn': 'Settings',
      'z1.code': 'WHERE', 'z1.h': 'Where it runs', 'hol.root': 'Project folder', 'hol.cwd': 'Subfolder (inside the project)',
      'hol.help': 'The command\'s Set-Location / cd line uses this folder. Left empty, the command runs wherever the terminal is.',
      'z2.code': 'WHAT', 'z2.h': 'What you ask', 'mit.req': 'Request', 'mit.prompt': 'The finished prompt', 'mit.preset': '— preset —', 'mit.custom': 'Mine',
      'mit.placeholder': 'Type what you want the session to do. The first paragraph is the point; the switches dress it up.',
      'lvl.alap': 'Basic', 'lvl.halado': 'Advanced', 'lvl.pro': 'Pro', 'lib.off': 'built-in switches off', 'lib.on': '{n} switches · {s} sections',
      'copy.prompt': '⧉ Prompt', 'chars': '{n} characters', 'fix': 'Fix: {x}', 'added': 'added (because of {x})',
      'z3.code': 'HOW', 'z3.h': 'How it starts', 'how.acct': 'Account', 'how.model': 'Model', 'how.target': 'Target', 'how.mods': 'Mods', 'how.load': 'Loading',
      'how.pre': 'Preflight', 'how.pack': 'Launch pack', 'pad.x': 'depth →', 'pad.y': '↑ autonomy', 'pad.read': 'depth {e} · autonomy {m}',
      'tg.terminal': 'terminal', 'tg.web': 'claude.ai', 'tg.remote': 'phone', 'ld.installed': 'installed', 'ld.plugin-dir': '--plugin-dir',
      'prof.none': '— custom (by hand) —', 'mods.none': 'No mods set. Add them in Settings → Mods.',
      'go': '⏎ Copy prompt', 'copy.cmd': '⧉ Command', 'v.go': 'GO', 'v.hold': 'HOLD', 'v.nogo': 'NO-GO', 'ack': 'Acknowledge', 'acked': 'acknowledged',
      'st.go': 'OK', 'st.warn': 'WARN', 'st.nogo': 'STOP', 'st.info': 'INFO',
      'pf.req.no': 'No request yet: type what you want.', 'pf.req.ok': 'There is a request.', 'pf.len': 'The prompt is {n} characters; the limit is {m}.', 'pf.len.ok': 'Prompt length is fine ({n}).',
      'pf.bypass': 'The command template asks to skip permissions (bypass / skip-permissions). This page never offers that.',
      'pf.conf': '{n} conflicting switch pair(s) ({x}).', 'pf.conf.ok': 'No conflicts between the switches.', 'pf.root': 'No project folder: the command runs wherever the terminal is.',
      'pf.auto': 'Auto mode edits and runs commands without asking. Start it on its own branch or worktree.', 'pf.rec': 'Starts without a recommended mod: {x}.',
      'pf.haiku': 'Haiku with very deep thinking is rarely worth it.', 'pf.target': 'Target: {x}. This needs only the prompt, not the command.',
      'cmd.web': 'claude.ai → new chat: paste the prompt. Upload files by hand; local agents and skills do not exist there.',
      'cmd.remote': 'Phone / Remote Control: the session runs on your computer; paste the prompt. Shorter is better.',
      'n.paste': 'Once the session starts, paste the prompt (⏎ or ⧉ Prompt).', 'n.modsdir': 'For --plugin-dir loading, set the mods folder (Settings → Project).',
      'n.ps': 'PowerShell: effort goes in a temporary settings file (Windows PowerShell 5.1 strips the quotes of a JSON argument).',
      'pk.dl': '↓ Download', 'pk.copy': '⧉ JSON', 'pk.import': '↑ Load', 'pk.new': 'New', 'pk.title': 'New launch pack',
      'copied': '{x} copied.', 'copy.fail': 'The clipboard is not available: select the text by hand.', 'the.prompt': 'The prompt', 'the.cmd': 'The command', 'the.json': 'The JSON',
      'not.go': 'Not GO yet: {x}', 'saved': 'Saved.', 'declined': 'Not saved.', 'loaded': 'Loaded: {x}', 'refused': 'Unknown format: only vrg-launch v1 (a pack) or vrg-mezo-lite-config v1 (settings) can be loaded.',
      'z4.code': 'RUNNING', 'z4.h': 'What is running',
      'set.h': 'Settings', 'set.save': 'Save', 'set.cancel': 'Cancel', 'tab.general': 'General', 'tab.session': 'Session', 'tab.project': 'Project', 'tab.mods': 'Mods', 'tab.prompt': 'Prompt', 'tab.data': 'Data',
      's.lang': 'Language', 's.title': 'Title', 's.sub': 'Subtitle', 's.theme': 'Theme', 's.accent': 'Accent colour (active state)', 's.intensity': 'Status colour strength',
      's.models': 'Models (comma separated)', 's.modes': 'Permission modes, bottom to top (bypass cannot be added)', 's.efforts': 'Effort levels, left to right', 's.defmodel': 'Default model',
      's.accounts': 'Accounts, one per line: id | name | config folder (CLAUDE_CONFIG_DIR, empty = default)', 's.targets': 'Targets',
      's.root': 'Project folder', 's.shell': 'Command shell', 's.tpl': 'Claude line template. Placeholders: {model} {mode} {effort} {settings} {plugins} {account}', 's.modsdir': 'Mods folder (--plugin-dir)', 's.max': 'Prompt limit (characters)',
      's.mods': 'Mods, one per line: name | description | * (* = recommended, warns when missing)', 's.profiles': 'Profiles, one per line: id | title | mod mod … | installed or plugin-dir',
      's.library': 'Built-in switches (the VRG Kokpit library, Hungarian texts)', 's.hidden': 'Hidden switches (ids, comma separated, e.g. ctx.stack)', 's.snippets': 'Your own switches, one per line: title | pre, post or tail | text',
      's.presets': 'Starting point', 'pr.generic': 'Generic', 'pr.vrg': 'VRG', 's.presets.help': 'Fills the form; Save applies it.',
      'd.export': 'Export customised HTML', 'd.withpack': 'include the current pack', 'd.cfg.dl': '↓ Settings JSON', 'd.cfg.import': '↑ Load settings', 'd.reset': 'Reset to defaults',
      'd.help': 'The exported HTML is a copy of this page with the current (saved) settings baked in. Opened, it works the same and can be customised further.',
      'd.reset.ok': 'Defaults restored.', 'd.store': 'Settings stay in this browser; the exported HTML or the JSON carries them to another computer.',
      'th.auto': 'system', 'th.dark': 'dark', 'th.light': 'light', 'e.line': 'Line {n} cannot be read ({x}).', 'e.empty': '{x}: at least one item is needed.',
      'io.export': 'Save by hand', 'io.export.help': 'This view cannot save files: copy the text and save it as {x}.', 'io.import': 'Load', 'io.import.help': 'Paste the JSON or pick a file. A launch pack (vrg-launch v1) or settings (vrg-mezo-lite-config v1).',
      'io.file': 'File…', 'io.load': 'Load', 'io.copy': '⧉ Copy', 'close': 'Close',
      'pal.ph': 'Command, preset, section…', 'keys': 'Keys', 'k.zones': 'zones', 'k.req': 'request', 'k.pal': 'palette', 'k.go': 'copy the prompt at GO', 'k.set': 'settings',
      'about': 'Based on the VRG Vezérlőmező (Planner_VRG_U100 / Vezerlomezo), cut down to work offline; the switches come from the Kokpit (PromptHarness) library.',
      'g.helyzet': 'Situation strip', 'g.helyzet.n': 'In the full version: branch, uncommitted and unpushed changes, accounts, alarms, live from the computer.',
      'g.wl': 'Work lines', 'g.wl.n': 'In the full version: the git checkout, its worktrees and the cloud branches; you pick the work point here.',
      'g.fence': 'Fence', 'g.fence.n': 'In the full version: writable folders and denied commands, enforced in the session by the vrg-guard mod.',
      'g.gate': 'Prefilter', 'g.gate.n': 'In the full version the server says whether the request needs the project\'s context or stands alone.',
      'g.launch': '▶ LAUNCH', 'g.launch.n': 'In the full version Enter at GO opens a new terminal tab: the server checks again, writes a ticket, and the vrg-link mod submits the prompt.',
      'g.log': 'Launches', 'g.log.n': 'Launch tickets: TICKET → STARTED → CLAIMED.', 'g.asztal': 'VRG Desktop', 'g.asztal.n': 'The desktop app\'s Controller pane opens this same page.',
      'g.sessions': 'Sessions', 'g.sessions.n': 'Cards for the running sessions: working / waiting on you / idle, context use.',
      'g.link': 'Linked · vrg-link', 'g.link.n': 'Sessions with the vrg-link mod report live; ■ Stop aborts the running turn (andon).',
      'g.stopall': '■ STOP ALL', 'g.stop': '■ Stop', 'g.night': 'Night driver', 'g.night.n': 'Unattended runs, by role.', 'g.div': 'Divergence', 'g.div.n': 'Where the work lines drift apart.',
      'g.example': 'example', 'g.works': 'working', 'g.waits': 'waits on you', 'g.idle': 'idle',
      'cmd.label': 'Launch', 'pal.go': 'Copy prompt', 'pal.cmd': 'Copy command', 'pal.full': 'Full version preview', 'pal.set': 'Settings', 'pal.export': 'Export customised HTML', 'pal.import': 'Load (pack or settings)', 'pal.preset': 'Preset: ', 'pal.zone': 'Zone: ',
    },
  };
  const t = (k, vars) => String((T[S.cfg.lang] || T.hu)[k] ?? T.hu[k] ?? k).replace(/\{(\w+)\}/g, (m, v) => (vars && v in vars ? vars[v] : m));

  // ------------------------------------------------------------------ settings: defaults, the VRG preset, the reader
  const GENERIC = {
    format: CFG_FORMAT, version: 1, stamp: 'base', lang: 'hu', title: 'Vezérlő Lite', subtitle: '', theme: 'auto', accent: 'teal', intensity: 0.8,
    models: ['haiku', 'sonnet', 'opus'], defaultModel: 'opus', permissionModes: ['plan', 'default', 'acceptEdits', 'auto'], efforts: ['low', 'medium', 'high', 'xhigh', 'max'],
    accounts: [{ id: 'A', label: '', configDir: '' }], targets: TARGETS.slice(),
    projectRoot: '', shell: 'powershell', commandTemplate: 'claude --model {model} --permission-mode {mode} --settings {settings}{plugins}', modsDir: '', maxPrompt: 24000,
    mods: [], profiles: [], library: true, hidden: ['ctx.stack'], snippets: [], pack: null,
  };
  const VRG = Object.assign({}, GENERIC, {
    title: 'Vezérlőmező Lite', subtitle: 'VRG',
    accounts: [{ id: 'A', label: 'A', configDir: '' }, { id: 'B', label: 'B', configDir: '' }],
    mods: [
      { name: 'vrg-guard', description: 'CLAUDE.md rules as tool-call hooks', recommended: true },
      { name: 'vrg-band', description: 'Where this session works, above the prompt', recommended: false },
      { name: 'vrg-link', description: 'The line to the Vezérlőmező board: status, ticket prompt, andon', recommended: false },
    ],
    profiles: [
      { id: 'founder-local', title: 'Helyi munka (alap)', use: ['vrg-guard', 'vrg-band', 'vrg-link'], load: 'installed' },
      { id: 'night', title: 'Éjszakai futás', use: ['vrg-guard', 'vrg-link'], load: 'plugin-dir' },
      { id: 'guard-only', title: 'Csak az őr', use: ['vrg-guard'], load: 'installed' },
    ],
    hidden: [],
  });

  const str = (v, n, d = '') => (typeof v === 'string' ? v.slice(0, n) : d);
  const TOK = /^[A-Za-z0-9._-]{1,40}$/, MOD = /^[a-z0-9][a-z0-9-]{0,63}$/, PID = /^[a-z0-9][a-z0-9-]{0,59}$/;
  const tokens = (v, d, extra) => { const l = [...new Set((Array.isArray(v) ? v : []).filter(x => typeof x === 'string' && TOK.test(x) && (!extra || extra(x))))].slice(0, 12); return l.length ? l : d.slice(); };
  const noBypass = x => !/bypass|dangerous|skip/i.test(x);

  /** Settings from a file, storage or the form; null for any other format (the repo's { format, version } rule). */
  function readConfig(o) {
    if (!o || typeof o !== 'object' || o.format !== CFG_FORMAT || o.version !== 1) return null;
    const G = GENERIC;
    const c = {
      format: CFG_FORMAT, version: 1, stamp: str(o.stamp, 40, 'base') || 'base',
      lang: o.lang === 'en' ? 'en' : 'hu', title: str(o.title, 60, G.title).trim() || G.title, subtitle: str(o.subtitle, 80),
      theme: ['auto', 'dark', 'light'].includes(o.theme) ? o.theme : 'auto', accent: o.accent in ACCENTS ? o.accent : 'teal',
      intensity: Math.max(0.3, Math.min(1, Number(o.intensity) || G.intensity)),
      models: tokens(o.models, G.models), permissionModes: tokens(o.permissionModes, G.permissionModes, noBypass), efforts: tokens(o.efforts, G.efforts),
      accounts: (Array.isArray(o.accounts) ? o.accounts : []).filter(a => a && /^[A-Za-z0-9_-]{1,12}$/.test(a.id)).slice(0, 6).map(a => ({ id: a.id, label: str(a.label, 40), configDir: str(a.configDir, 300).trim() })),
      targets: (Array.isArray(o.targets) ? o.targets : []).filter(x => TARGETS.includes(x)),
      projectRoot: str(o.projectRoot, 300).trim(), shell: o.shell === 'bash' ? 'bash' : 'powershell',
      commandTemplate: str(o.commandTemplate, 400).trim() || G.commandTemplate, modsDir: str(o.modsDir, 300).trim(),
      maxPrompt: Math.max(1000, Math.min(200000, parseInt(o.maxPrompt, 10) || G.maxPrompt)),
      mods: (Array.isArray(o.mods) ? o.mods : []).filter(m => m && MOD.test(m.name)).slice(0, 24).map(m => ({ name: m.name, description: str(m.description, 160), recommended: m.recommended === true })),
      profiles: (Array.isArray(o.profiles) ? o.profiles : []).filter(p => p && PID.test(p.id) && Array.isArray(p.use)).slice(0, 24)
        .map(p => ({ id: p.id, title: str(p.title, 60, p.id) || p.id, use: p.use.filter(m => typeof m === 'string' && MOD.test(m)).slice(0, 12), load: p.load === 'plugin-dir' ? 'plugin-dir' : 'installed' })),
      library: o.library !== false,
      hidden: (Array.isArray(o.hidden) ? o.hidden : []).filter(x => typeof x === 'string' && /^[a-z]+\.[a-z0-9.-]{1,40}$/.test(x)).slice(0, 120),
      snippets: (Array.isArray(o.snippets) ? o.snippets : []).filter(s => s && typeof s.text === 'string' && s.text.trim()).slice(0, 30)
        .map(s => ({ title: str(s.title, 60).trim() || s.text.trim().slice(0, 40), slot: SLOTS.includes(s.slot) ? s.slot : 'pre', text: s.text.trim().slice(0, 600) })),
      pack: o.pack && typeof o.pack === 'object' && o.pack.format === 'vrg-launch' ? o.pack : null,
    };
    if (!c.accounts.length) c.accounts = G.accounts.map(a => Object.assign({}, a));
    if (!c.targets.length) c.targets = TARGETS.slice();
    c.defaultModel = c.models.includes(o.defaultModel) ? o.defaultModel : c.models[c.models.length - 1];
    return c;
  }

  // ------------------------------------------------------------------ storage: per-browser, never required
  const lsGet = k => { try { return JSON.parse(W.localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { W.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const lsDel = k => { try { W.localStorage.removeItem(k); } catch (e) { /* nothing stored */ } };

  // the baked config (an exported copy carries one); a fresh export wins over what this browser stored for an older one
  let BAKED = GENERIC, bakedBad = false;
  try { const raw = JSON.parse(($('lite-config') || {}).textContent || 'null'); if (raw) { const c = readConfig(raw); if (c) BAKED = c; else bakedBad = true; } } catch (e) { bakedBad = true; }

  // ------------------------------------------------------------------ state
  const S = { cfg: BAKED, E: null, C: null, pack: null, acks: new Set(), level: 'alap', full: false, open: new Set(['perm', 'task']), checks: [], verdict: 'nogo', assembled: null, cmd: null };
  const stored = lsGet(LS_CFG);
  if (stored && stored.stamp === BAKED.stamp) { const c = readConfig(stored.cfg); if (c) S.cfg = Object.assign(c, { stamp: BAKED.stamp }); }

  // ------------------------------------------------------------------ the switch library: the Kokpit catalog, filtered, plus your own
  function buildEngine() {
    const c = S.cfg;
    const hidden = new Set(c.hidden);
    const sections = !c.library ? [] : BASE.SECTIONS.map(s => Object.assign({}, s, { options: s.options.filter(o => o.type === 'slider' || !hidden.has(o.id)) })).filter(s => s.options.length);
    for (const slot of SLOTS) {
      const list = c.snippets.filter(s => s.slot === slot);
      if (!list.length) continue;
      sections.push({ id: 'mine-' + slot, group: 'flow', step: 99, level: 'alap', kind: 'multi', slot, hu: t('mit.custom') + ' · ' + slot, en: 'Mine · ' + slot,
        head: c.lang === 'en' ? 'My instructions' : 'Saját utasítások', intro: '', options: list.map((s, i) => ({ id: 'mine.' + slot + '.' + i, hu: s.title, hint: s.text.slice(0, 120), text: s.text })) });
    }
    S.C = { SLOTS: BASE.SLOTS, PRESETS: c.library ? BASE.PRESETS : [], SECTIONS: sections };
    S.E = MAKE(S.C);
  }

  // ------------------------------------------------------------------ the pack (the full version's vrg-launch v1)
  const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'csomag';
  const pickIn = (v, list, d) => (list.includes(v) ? v : d);
  function blankPack() {
    const c = S.cfg;
    return { id: 'uj', title: t('pk.title'), note: '', cwd: '.', text: '', pick: S.E ? S.E.blank() : { on: [], single: {}, sliders: {}, custom: {} },
      account: c.accounts[0].id, model: c.defaultModel, effort: pickIn('high', c.efforts, c.efforts[Math.floor(c.efforts.length / 2)]), mode: pickIn('default', c.permissionModes, c.permissionModes[0]),
      target: c.targets[0], mods: { use: c.mods.filter(m => m.recommended).map(m => m.name), load: 'installed', profile: '' } };
  }
  /** A vrg-launch v1 pack → this page's pack, fitted to the current settings; null for any other format. */
  function readPack(o) {
    if (!o || typeof o !== 'object' || o.format !== 'vrg-launch' || o.version !== 1) return null;
    const c = S.cfg, b = blankPack();
    const ws = o.prompt && S.E.readWorkspace(o.prompt.workspace);
    const pr = ws ? ws.prompts[ws.active] || ws.prompts[0] : null;
    const se = o.session && typeof o.session === 'object' ? o.session : {};
    const mo = o.mods && typeof o.mods === 'object' ? o.mods : {};
    const cwd = o.workpoint && typeof o.workpoint.cwd === 'string' && o.workpoint.cwd.length <= 200 && !/(^|[\\/])\.\.([\\/]|$)/.test(o.workpoint.cwd) && !/^([a-zA-Z]:|[\\/])/.test(o.workpoint.cwd) ? o.workpoint.cwd : '.';
    const tgt = { felho: 'web', asztal: 'terminal', ejszaka: 'terminal' }[se.target] || se.target;
    return {
      id: PID.test(o.id) ? o.id : slug(o.title), title: str(o.title, 80, b.title) || b.title, note: str(o.note, 300), cwd,
      text: pr ? pr.text : '', pick: pr ? pr.pick : b.pick,
      account: c.accounts.some(a => a.id === se.account) ? se.account : b.account, model: pickIn(se.model, c.models, b.model),
      effort: pickIn(se.effort, c.efforts, b.effort), mode: pickIn(se.permissionMode, c.permissionModes, b.mode), target: pickIn(tgt, c.targets, b.target),
      mods: { use: (Array.isArray(mo.use) ? mo.use : b.mods.use).filter(m => typeof m === 'string' && MOD.test(m)).slice(0, 12), load: mo.load === 'plugin-dir' ? 'plugin-dir' : 'installed', profile: typeof mo.profile === 'string' && PID.test(mo.profile) ? mo.profile : '' },
      level: ws ? ws.level : 'alap',
    };
  }
  function packOut() {
    const p = S.pack, E = S.E;
    const ws = E.readWorkspace({ format: 'vrg-harness-workspace', version: 1, prompts: [{ text: p.text, pick: E.clean(p.pick) }], level: S.level, target: ENGINE_TARGET[p.target] });
    return { format: 'vrg-launch', version: 1, id: slug(p.title), title: p.title, note: p.note,
      workpoint: { kind: 'repo', worktree: null, cwd: p.cwd || '.' }, prompt: { workspace: ws, gateMode: 'auto' },
      session: { account: p.account, model: p.model, effort: p.effort, permissionMode: p.mode, target: p.target },
      mods: { use: p.mods.use.slice(), load: p.mods.load, profile: p.mods.profile },
      fence: { writable: ['{workpoint}'], deny: ['git push --force*', 'git reset --hard*'] } };
  }
  /** Fit the pack to the settings after they change (a model or account that is gone falls back). */
  function fitPack() { const r = readPack(packOut()); if (r) { S.pack = r; S.pack.level = undefined; } }
  let draftTimer = 0;
  function persistDraft() { clearTimeout(draftTimer); draftTimer = setTimeout(() => lsSet(LS_DRAFT, { stamp: S.cfg.stamp, pack: packOut(), full: S.full }), 300); }

  // ------------------------------------------------------------------ assembling, the command, the preflight
  function assemble() {
    const p = S.pack;
    const a = S.E.assemble({ text: p.text, pick: p.pick }, { target: ENGINE_TARGET[p.target], structure: S.cfg.library ? undefined : 'markdown' });
    if (S.cfg.lang === 'en') a.text = a.text.replace(/^## Kérés \(folytatás\)$/m, '## Request (continued)').replace(/^## Kérés$/m, '## Request').replace(/^## Csatolt anyagok$/m, '## Attachments');
    return a;
  }
  const psq = s => "'" + String(s).replace(/'/g, "''") + "'";
  const shq = s => "'" + String(s).replace(/'/g, "'\\''") + "'";
  const join = (a, b, ps) => { const sep = ps ? '\\' : '/'; const base = a.replace(/[\\/]+$/, ''); return !b || b === '.' ? base : base + sep + b.replace(/^[\\/.]+/, '').replace(/[\\/]+/g, sep); };
  function command() {
    const p = S.pack, c = S.cfg, ps = c.shell === 'powershell', q = ps ? psq : shq;
    const lines = [], notes = [];
    if (p.target === 'terminal') {
      const acct = c.accounts.find(a => a.id === p.account) || c.accounts[0];
      if (acct && acct.configDir) lines.push(ps ? '$env:CLAUDE_CONFIG_DIR = ' + q(acct.configDir) : 'export CLAUDE_CONFIG_DIR=' + q(acct.configDir));
      if (c.projectRoot) { const dir = join(c.projectRoot, p.cwd, ps); lines.push(ps ? 'Set-Location -LiteralPath ' + q(dir) : 'cd ' + q(dir)); }
      let settings;
      if (ps) {
        lines.push('$vrgSettings = Join-Path $env:TEMP ' + q('vrg-effort-' + p.effort + '.json') + '; Set-Content -LiteralPath $vrgSettings -Encoding ASCII -Value ' + q(JSON.stringify({ effortLevel: p.effort })));
        settings = '$vrgSettings'; notes.push(t('n.ps'));
      } else settings = q(JSON.stringify({ effortLevel: p.effort }));
      let plugins = '';
      if (p.mods.load === 'plugin-dir' && p.mods.use.length) { if (c.modsDir) plugins = p.mods.use.map(m => ' --plugin-dir ' + q(join(c.modsDir, m, ps))).join(''); else notes.push(t('n.modsdir')); }
      const vals = { model: p.model, mode: p.mode, effort: p.effort, settings, plugins, account: p.account };
      lines.push(c.commandTemplate.replace(/\{(model|mode|effort|settings|plugins|account)\}/g, (m, k) => vals[k]));
      notes.push(t('n.paste'));
    } else lines.push(t(p.target === 'web' ? 'cmd.web' : 'cmd.remote'));
    return { text: lines.join('\n'), notes };
  }
  function preflight(a) {
    const p = S.pack, c = S.cfg, out = [];
    const add = (id, state, text) => out.push({ id, state, text });
    if (!p.text.trim()) add('request', 'nogo', t('pf.req.no')); else add('request', 'go', t('pf.req.ok'));
    if (a.text.length > c.maxPrompt) add('length', 'nogo', t('pf.len', { n: a.text.length, m: c.maxPrompt })); else if (a.text.length) add('length', 'go', t('pf.len.ok', { n: a.text.length }));
    if (p.target === 'terminal' && /bypass|dangerously|skip-permissions/i.test(c.commandTemplate)) add('bypass', 'nogo', t('pf.bypass'));
    const warns = S.E.check(p.pick).warnings;
    if (warns.length) add('conflicts', 'warn', t('pf.conf', { n: warns.length, x: String(warns[0].why || '').slice(0, 70) })); else add('conflicts', 'go', t('pf.conf.ok'));
    if (p.target === 'terminal' && !c.projectRoot) add('root', 'warn', t('pf.root'));
    if (p.mode === 'auto' || /auto|bypass/i.test(p.mode)) add('auto', 'warn', t('pf.auto'));
    const missing = c.mods.filter(m => m.recommended && !p.mods.use.includes(m.name)).map(m => m.name);
    if (p.target === 'terminal' && missing.length) add('rec', 'warn', t('pf.rec', { x: missing.join(', ') }));
    if (/haiku/i.test(p.model) && p.effort === c.efforts[c.efforts.length - 1] && c.efforts.length > 2) add('haiku', 'info', t('pf.haiku'));
    if (p.target !== 'terminal') add('target', 'info', t('pf.target', { x: t('tg.' + p.target) }));
    return out;
  }
  const verdictOf = checks => (checks.some(x => x.state === 'nogo') ? 'nogo' : checks.some(x => x.state === 'warn' && !S.acks.has(x.id)) ? 'hold' : 'go');

  // ------------------------------------------------------------------ small DOM helpers
  function el(tag, attrs, ...kids) {
    const e = D.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k);
    return e;
  }
  function seg(box, options, value, onPick, label) {
    box.replaceChildren(...options.map(o => el('button', { type: 'button', 'aria-pressed': String(o.value === value), title: o.title || null, onclick: () => onPick(o.value) }, o.text)));
    if (label) box.setAttribute('aria-label', label);
  }
  let toastTimer = 0;
  function toast(text, state) {
    const n = $('toast'); n.textContent = text; n.dataset.state = state || ''; n.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { n.hidden = true; }, 3200);
  }
  async function copy(text, what) {
    try { await navigator.clipboard.writeText(text); toast(t('copied', { x: what }), 'go'); return; } catch (e) { /* fall back below */ }
    const ta = el('textarea', { style: 'position:fixed;left:-9999px;top:0' }); ta.value = text; D.body.append(ta); ta.select();
    let ok = false; try { ok = D.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    if (ok) toast(t('copied', { x: what }), 'go'); else { toast(t('copy.fail'), 'alert'); openIO('export', text, 'prompt.txt'); }
  }

  // file saves: the viewer's downloads capability when the page runs on claude.ai, a plain download when opened as a file, else by hand
  let DL = null;
  try { if (W.claude && typeof W.claude.use === 'function') W.claude.use('downloads').then(d => { DL = d; }, () => { DL = null; }); } catch (e) { DL = null; }
  async function saveFile(name, text, mime) {
    if (DL) {
      try { await DL.save({ filename: name, data: new Blob([text], { type: mime }) }); toast(t('saved'), 'go'); return; }
      catch (e) { if (e && e.code === 'declined') { toast(t('declined')); return; } }
    } else if (!W.claude) {
      try {
        const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: mime })), download: name }); D.body.append(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast(t('saved'), 'go'); return;
      } catch (e) { /* by hand below */ }
    }
    openIO('export', text, name);
  }

  // ------------------------------------------------------------------ theme and words on the static markup
  function applyLook() {
    const c = S.cfg, r = D.documentElement;
    if (c.theme === 'auto') { if (r.dataset.vmlTheme) { r.removeAttribute('data-theme'); delete r.dataset.vmlTheme; } }
    else { r.setAttribute('data-theme', c.theme); r.dataset.vmlTheme = '1'; }
    r.style.setProperty('--acc-d', ACCENTS[c.accent][0]); r.style.setProperty('--acc-l', ACCENTS[c.accent][1]);
    r.style.setProperty('--fui-k-intensity', String(c.intensity));
    r.lang = c.lang;
    D.title = c.title;
    $('brand').textContent = c.title;
    $('sub').textContent = c.subtitle || t('sub');
    for (const n of D.querySelectorAll('[data-t]')) n.textContent = t(n.getAttribute('data-t'));
    $('req').placeholder = t('mit.placeholder');
    $('root').placeholder = c.shell === 'powershell' ? 'C:\\Users\\you\\project' : '~/project';
    $('copy-prompt').textContent = t('copy.prompt'); $('copy-cmd').textContent = t('copy.cmd'); $('go-btn').textContent = t('go');
    $('pack-dl').textContent = t('pk.dl'); $('pack-copy').textContent = t('pk.copy'); $('pack-import').textContent = t('pk.import'); $('pack-new').textContent = t('pk.new');
    $('set-save').textContent = t('set.save'); $('set-cancel').textContent = t('set.cancel'); $('io-close').textContent = t('close');
    $('pal-in').placeholder = t('pal.ph');
    seg($('lang-seg'), [{ value: 'hu', text: 'HU' }, { value: 'en', text: 'EN' }], c.lang, v => { S.cfg = Object.assign({}, S.cfg, { lang: v }); saveCfg(); rebuild(); }, 'Nyelv / Language');
    $('foot').replaceChildren(
      el('span', {}, t('keys') + ': ', el('kbd', { text: '1–4' }), ' ' + t('k.zones') + ' · ', el('kbd', { text: '/' }), ' ' + t('k.req') + ' · ', el('kbd', { text: 'Ctrl K' }), ' ' + t('k.pal') + ' · ',
        el('kbd', { text: '⏎' }), ' / ', el('kbd', { text: 'Ctrl ⏎' }), ' ' + t('k.go') + ' · ', el('kbd', { text: ',' }), ' ' + t('k.set')),
      el('span', { text: t('about') }));
  }

  // ------------------------------------------------------------------ 02 MIT
  function renderPresets() {
    const sel = $('preset');
    sel.replaceChildren(el('option', { value: '', text: t('mit.preset') }), ...S.C.PRESETS.map(p => el('option', { value: p.id, title: p.hint, text: p.hu })));
    sel.value = '';
    seg($('level-seg'), LEVELS.map(l => ({ value: l, text: t('lvl.' + l) })), S.level, v => { S.level = v; renderSecs(); persistDraft(); }, 'Szint / Level');
    const n = S.C.SECTIONS.reduce((a, s) => a + s.options.length, 0);
    $('lib-meta').textContent = S.cfg.library ? t('lib.on', { n, s: S.C.SECTIONS.length }) : t('lib.off');
  }
  function renderSecs() {
    const E = S.E, p = S.pack, chk = E.check(p.pick), { on } = E.closure(p.pick);
    const lv = LEVELS.indexOf(S.level);
    const box = $('secs'); box.replaceChildren();
    for (const s of S.C.SECTIONS) {
      if (LEVELS.indexOf(s.level) > lv && !s.options.some(o => on.has(o.id))) continue;
      const count = s.options.filter(o => on.has(o.id)).length;
      const opts = el('div', { class: 'opts' });
      for (const o of s.options) {
        if (o.type === 'slider') {
          const at = E.sliderAt(p.pick, o.id);
          const sg = el('div', { class: 'seg' });
          seg(sg, o.steps.map((st, i) => ({ value: i, text: st.hu, title: st.text || '' })), at, v => { p.pick = E.slide(p.pick, o.id, v); changed(); }, o.hu);
          opts.append(el('div', { class: 'slider' }, el('span', { class: 'lbl', text: o.hu }), sg));
          continue;
        }
        const pressed = s.kind === 'single' ? p.pick.single[s.id] === o.id : p.pick.on.includes(o.id);
        const added = !pressed && on.has(o.id);
        const blocked = chk.blocked[o.id];
        opts.append(el('button', { type: 'button', class: 'opt', 'aria-pressed': String(pressed), 'data-added': added ? 'true' : null, 'data-blocked': blocked ? 'true' : null,
          title: (blocked ? blocked.why : o.hint || '') + (added ? '\n' + t('added', { x: E.label((chk.added.find(x => x.id === o.id) || {}).because || '') }) : ''),
          onclick: () => { p.pick = E.toggle(p.pick, o.id); changed(); } }, o.hu));
      }
      const det = el('details', { class: 'sec', 'data-sec': s.id, open: S.open.has(s.id) || count > 0 ? true : null },
        el('summary', {}, el('span', { class: 'lbl lbl--strong', text: S.cfg.lang === 'en' && s.en ? s.en : s.hu }), el('span', { class: 'num dim sec__n', text: count ? String(count) : '' })), opts);
      det.addEventListener('toggle', () => { if (det.open) S.open.add(s.id); else S.open.delete(s.id); });
      box.append(det);
    }
    const ul = $('warns'); ul.replaceChildren();
    for (const w of chk.warnings) ul.append(el('li', { 'data-hard': w.hard ? 'true' : null }, el('span', { text: w.why }),
      w.fix ? el('div', {}, el('button', { type: 'button', class: 'btn btn--small', onclick: () => { p.pick = E.applyFix(p.pick, w.fix); changed(); }, text: t('fix', { x: w.instead }) })) : null));
  }
  function renderPrompt() {
    const a = S.assembled;
    $('prompt-out').textContent = a.text || '—';
    $('plen').textContent = t('chars', { n: a.text.length });
    $('plen').style.color = a.text.length > S.cfg.maxPrompt ? 'var(--fui-alert-ink)' : '';
    $('pnotes').replaceChildren(...a.notes.map(n => el('li', { text: n })));
  }

  // ------------------------------------------------------------------ 03 HOGYAN
  const pad = { x: 0.5, y: 0.5 };
  const band = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(Math.max(0, Math.min(1, v)) * n - 1e-9)));
  const mid = (i, n) => (i + 0.5) / n;
  function renderSession() {
    const c = S.cfg, p = S.pack;
    seg($('acct-seg'), c.accounts.map(a => ({ value: a.id, text: a.label || a.id, title: a.configDir || '' })), p.account, v => { p.account = v; changed(); }, t('how.acct'));
    seg($('model-seg'), c.models.map(m => ({ value: m, text: m })), p.model, v => { p.model = v; changed(); }, t('how.model'));
    seg($('target-seg'), c.targets.map(x => ({ value: x, text: t('tg.' + x) })), p.target, v => { p.target = v; changed(); }, t('how.target'));
    const E = c.efforts, M = c.permissionModes;
    const cells = $('pad-cells'); cells.style.gridTemplateColumns = 'repeat(' + E.length + ',1fr)'; cells.style.gridTemplateRows = 'repeat(' + M.length + ',1fr)';
    cells.replaceChildren(...Array.from({ length: E.length * M.length }, () => el('i')));
    pad.x = mid(Math.max(0, E.indexOf(p.effort)), E.length); pad.y = mid(Math.max(0, M.indexOf(p.mode)), M.length);
    $('pad-knob').style.left = (pad.x * 100) + '%'; $('pad-knob').style.top = ((1 - pad.y) * 100) + '%';
    $('pad-x').textContent = t('pad.x'); $('pad-y').textContent = t('pad.y');
    $('pad').setAttribute('aria-valuetext', p.effort + ' / ' + p.mode); $('pad').setAttribute('aria-label', t('pad.read', { e: '', m: '' }));
    $('pad-read').replaceChildren(...t('pad.read', { e: '\u0001', m: '\u0002' }).split(/(\u0001|\u0002)/).map(x => (x === '\u0001' ? el('b', { text: p.effort }) : x === '\u0002' ? el('b', { text: p.mode }) : x)));
    // mods
    const profSel = $('profile');
    const cur = profileOf();
    profSel.replaceChildren(el('option', { value: '', text: t('prof.none') }), ...c.profiles.map(pr => el('option', { value: pr.id, text: pr.title + ' · ' + pr.use.join(', ') + (pr.load === 'plugin-dir' ? ' · --plugin-dir' : '') })));
    profSel.value = cur ? cur.id : ''; profSel.hidden = !c.profiles.length;
    const names = [...new Set(c.mods.map(m => m.name).concat(p.mods.use))];
    $('mods').replaceChildren(...(names.length ? names.map(n => {
      const m = c.mods.find(x => x.name === n);
      return el('label', {}, el('input', { type: 'checkbox', checked: p.mods.use.includes(n) ? true : null, onchange: e => {
        p.mods.use = e.target.checked ? [...new Set(p.mods.use.concat(n))] : p.mods.use.filter(x => x !== n); p.mods.profile = ''; changed();
      } }), el('span', {}, n + (m && m.recommended ? ' ★' : ''), el('small', { text: m ? m.description : '' })));
    }) : [el('p', { class: 'help', text: t('mods.none') })]));
    seg($('load-seg'), ['installed', 'plugin-dir'].map(v => ({ value: v, text: t('ld.' + v) })), p.mods.load, v => { p.mods.load = v; p.mods.profile = ''; changed(); }, t('how.load'));
  }
  function profileOf() {
    const p = S.pack, same = pr => pr.load === p.mods.load && pr.use.length === p.mods.use.length && pr.use.every(m => p.mods.use.includes(m));
    return S.cfg.profiles.find(pr => pr.id === p.mods.profile && same(pr)) || S.cfg.profiles.find(same) || null;
  }
  function padFrom(ev) {
    const r = $('pad').getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width, y = 1 - (ev.clientY - r.top) / r.height;
    const c = S.cfg, p = S.pack;
    const e = c.efforts[band(x, c.efforts.length)], m = c.permissionModes[band(y, c.permissionModes.length)];
    if (e !== p.effort || m !== p.mode) { p.effort = e; p.mode = m; changed(); }
  }
  function renderPreflight() {
    const ul = $('pre-list'); ul.replaceChildren();
    for (const x of S.checks) {
      const acked = x.state === 'warn' && S.acks.has(x.id);
      ul.append(el('li', {}, el('span', { class: 'chip', 'data-state': acked ? 'go' : x.state === 'info' ? '' : x.state, text: t('st.' + x.state) }), el('span', { text: x.text }),
        x.state === 'warn' ? (acked ? el('span', { class: 'lbl', text: t('acked') }) : el('button', { type: 'button', class: 'btn btn--small', 'data-ack': x.id, onclick: () => { S.acks.add(x.id); update(); }, text: t('ack') })) : el('span')));
    }
    const v = $('verdict'); v.dataset.state = S.verdict; v.textContent = t('v.' + S.verdict);
    const hv = $('hd-verdict'); hv.dataset.state = S.verdict; hv.textContent = t('v.' + S.verdict);
    $('go-btn').disabled = S.verdict !== 'go';
    $('z3').setAttribute('data-state', S.verdict);
  }
  function renderCommand() {
    $('cmd-out').textContent = S.cmd.text;
    $('cmd-notes').replaceChildren(...S.cmd.notes.map(n => el('li', { text: n })));
    $('copy-cmd').disabled = S.pack.target !== 'terminal';
  }

  // ------------------------------------------------------------------ the full version, greyed (server-only parts)
  function ghost(title, note, ...body) {
    return el('div', { class: 'ghost', 'aria-disabled': 'true' }, el('div', { class: 'row' }, el('span', { class: 'lbl lbl--strong', text: title }), el('span', { class: 'chip', 'data-state': 'full', text: t('full.chip') })),
      el('p', { class: 'ghost__note', text: note }), ...body);
  }
  const dis = (text, cls) => el('button', { type: 'button', class: 'btn btn--small' + (cls ? ' ' + cls : ''), disabled: true, text });
  function renderGhosts() {
    const ex = ' · ' + t('g.example');
    $('g-hol').replaceChildren(el('div', { style: 'display:grid;gap:var(--fui-s2)' },
      ghost(t('g.helyzet'), t('g.helyzet.n'), el('div', { class: 'row' }, el('span', { class: 'chip', text: 'main' }), el('span', { class: 'chip', text: '3 Δ' }), el('span', { class: 'chip', text: '↑2' }), el('span', { class: 'chip', text: 'A ✓ B ✓' }))),
      ghost(t('g.wl'), t('g.wl.n'), el('ul', { class: 'ghost-list' },
        el('li', {}, el('span', { class: 'chip', text: 'main' }), el('span', { text: 'project · main' + ex })),
        el('li', {}, el('span', { class: 'chip', text: 'wt' }), el('span', { text: 'feature-x · wt/feature-x' })),
        el('li', {}, el('span', { class: 'chip', text: 'cloud' }), el('span', { text: 'claude/some-branch' })))),
      ghost(t('g.fence'), t('g.fence.n'), el('div', { class: 'num', text: '✓ {workpoint}   ✕ git push --force*   ✕ git reset --hard*' }))));
    $('g-gate').replaceChildren(ghost(t('g.gate'), t('g.gate.n'), el('div', { class: 'bar' }, el('i', { style: 'width:62%' }))));
    $('g-launch').replaceChildren(el('div', { style: 'display:grid;gap:var(--fui-s2)' },
      ghost(t('g.launch'), t('g.launch.n'), el('div', { class: 'row' }, dis(t('g.launch'), 'btn--go'))),
      ghost(t('g.log'), t('g.log.n'), el('ul', { class: 'ghost-list' },
        el('li', {}, el('span', { class: 'chip', text: 'CLAIMED' }), el('span', { text: '21:40 · ' + t('pk.title') + ex })),
        el('li', {}, el('span', { class: 'chip', text: 'TICKET' }), el('span', { text: '21:12 · …' })))),
      ghost(t('g.asztal'), t('g.asztal.n'), el('div', { class: 'row' }, dis('Vezérlőmező ›')))));
    const card = (name, st, pct) => el('div', { class: 'ghost' }, el('div', { class: 'row' }, el('span', { class: 'chip', text: st }), el('span', { text: name })), el('div', { class: 'bar' }, el('i', { style: 'width:' + pct + '%' })), el('span', { class: 'num', text: pct + '%' }));
    $('g-run').replaceChildren(el('div', { style: 'display:grid;gap:var(--fui-s3)' },
      ghost(t('g.sessions'), t('g.sessions.n'), el('div', { class: 'cards' }, card('project · main' + ex, t('g.works'), 38), card('feature-x', t('g.waits'), 71), card('notes', t('g.idle'), 12))),
      ghost(t('g.link'), t('g.link.n'), el('div', { class: 'row' }, dis(t('g.stopall'), 'btn--alert')), el('ul', { class: 'ghost-list' },
        el('li', {}, el('span', { class: 'chip', text: t('g.works') }), el('span', { text: 'project · opus · 4 · Edit' + ex }), dis(t('g.stop'), 'btn--alert')),
        el('li', {}, el('span', { class: 'chip', text: t('g.idle') }), el('span', { text: 'feature-x · sonnet · 2 · Read' }), dis(t('g.stop'), 'btn--alert')))),
      el('div', { class: 'cards' },
        ghost(t('g.night'), t('g.night.n'), el('div', { class: 'bar' }, el('i', { style: 'width:45%' })), el('div', { class: 'bar' }, el('i', { style: 'width:20%' }))),
        ghost(t('g.div'), t('g.div.n'), el('ul', { class: 'ghost-list' }, el('li', {}, el('span', { class: 'num', text: '2' }), el('span', { text: 'main ↔ feature-x' + ex })))))));
  }
  function setFull(on) {
    S.full = !!on; D.body.dataset.full = String(S.full); $('full-toggle').checked = S.full; persistDraft();
  }

  // ------------------------------------------------------------------ update cycle
  function update() {
    S.assembled = assemble();
    S.checks = preflight(S.assembled);
    S.verdict = verdictOf(S.checks);
    S.cmd = command();
    renderSecs(); renderPrompt(); renderSession(); renderPreflight(); renderCommand();
  }
  function changed() { update(); persistDraft(); }
  function syncInputs() {
    $('req').value = S.pack.text; $('cwd').value = S.pack.cwd === '.' ? '' : S.pack.cwd; $('root').value = S.cfg.projectRoot; $('pack-title').value = S.pack.title;
  }
  function rebuild() {
    buildEngine();
    if (S.pack) { S.pack.pick = S.E.clean(S.pack.pick); fitPack(); }
    applyLook(); renderPresets(); renderGhosts(); syncInputs(); update();
  }
  function saveCfg() { lsSet(LS_CFG, { stamp: S.cfg.stamp, cfg: S.cfg }); }

  // ------------------------------------------------------------------ actions
  function go() {
    if (S.verdict !== 'go') { const first = S.checks.find(x => x.state === 'nogo') || S.checks.find(x => x.state === 'warn' && !S.acks.has(x.id)); toast(t('not.go', { x: first ? first.text : '' }), 'warn'); return; }
    copy(S.assembled.text, t('the.prompt'));
  }
  function loadObject(obj, from) {
    if (obj && obj.format === 'vrg-launch') {
      const r = readPack(obj); if (!r) { toast(t('refused'), 'alert'); return false; }
      S.pack = r; if (r.level) S.level = r.level; S.acks.clear(); renderPresets(); syncInputs(); changed(); toast(t('loaded', { x: r.title }), 'go'); return true;
    }
    if (obj && obj.format === CFG_FORMAT) {
      const c = readConfig(obj); if (!c) { toast(t('refused'), 'alert'); return false; }
      S.cfg = Object.assign(c, { stamp: S.cfg.stamp }); saveCfg();
      if (c.pack) { const r0 = c.pack; rebuild(); const r = readPack(r0); if (r) S.pack = r; }
      rebuild(); toast(t('loaded', { x: from || c.title }), 'go'); return true;
    }
    toast(t('refused'), 'alert'); return false;
  }
  function exportHtml(withPack) {
    const cfg = Object.assign({}, S.cfg, { stamp: new Date().toISOString(), pack: withPack ? packOut() : null });
    const json = JSON.stringify(cfg, null, 1).replace(/</g, '\\u003c');
    const esc = s => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
    const head = PRISTINE.head.map(h => (/^<title/.test(h) ? '<title data-lite="">' + esc(cfg.title) + '</title>' : h));
    const doc = '<!doctype html>\n<html lang="' + cfg.lang + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
      head.join('\n') + '\n</head>\n<body>\n' + PRISTINE.app + '\n<script type="application/json" id="lite-config" data-lite="">' + json + '</' + 'script>\n' + PRISTINE.scripts.join('\n') + '\n</body>\n</html>\n';
    saveFile(slug(cfg.title) + '.html', doc, 'text/html');
    return doc;
  }

  // ------------------------------------------------------------------ overlays: import / export by hand, palette, settings
  let lastFocus = null;
  function openOv(id) { lastFocus = D.activeElement; for (const o of D.querySelectorAll('.ov')) o.hidden = o.id !== id; }
  function closeOv() { for (const o of D.querySelectorAll('.ov')) o.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  const anyOpen = () => [...D.querySelectorAll('.ov')].some(o => !o.hidden);

  function openIO(mode, text, name) {
    openOv('ov-io');
    const ta = $('io-text'), acts = $('io-actions'), err = $('io-err'); err.hidden = true;
    if (mode === 'export') {
      $('io-h').textContent = t('io.export'); $('io-help').textContent = t('io.export.help', { x: name }); ta.value = text; ta.readOnly = true;
      acts.replaceChildren(el('button', { type: 'button', class: 'btn btn--go', onclick: () => { ta.select(); copy(ta.value, name); }, text: t('io.copy') }));
      setTimeout(() => { ta.focus(); ta.select(); }, 30);
    } else {
      $('io-h').textContent = t('io.import'); $('io-help').textContent = t('io.import.help'); ta.value = ''; ta.readOnly = false;
      const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        const rd = new FileReader(); rd.onload = () => { ta.value = String(rd.result || ''); }; rd.readAsText(f);
      } });
      acts.replaceChildren(file, el('button', { type: 'button', class: 'btn', onclick: () => file.click(), text: t('io.file') }),
        el('button', { type: 'button', class: 'btn btn--go', id: 'io-load', onclick: () => {
          let obj = null; try { obj = JSON.parse(ta.value); } catch (e) { err.textContent = String(e.message || e); err.hidden = false; return; }
          if (loadObject(obj)) closeOv(); else { err.textContent = t('refused'); err.hidden = false; }
        }, text: t('io.load') }));
      setTimeout(() => ta.focus(), 30);
    }
  }

  let palSel = 0, palItems = [];
  function commands() {
    const list = [
      { hu: t('pal.go'), key: '⏎', run: go }, { hu: t('pal.cmd'), key: '', run: () => copy(S.cmd.text, t('the.cmd')) },
      { hu: t('pal.full'), key: '', run: () => setFull(!S.full) }, { hu: t('pal.set'), key: ',', run: openSettings },
      { hu: t('pal.export'), key: '', run: () => exportHtml(false) }, { hu: t('pal.import'), key: '', run: () => openIO('import') },
    ];
    for (const [i, k] of ['z1.h', 'z2.h', 'z3.h', 'z4.h'].entries()) if (i < 3 || S.full) list.push({ hu: t('pal.zone') + t(k), key: String(i + 1), run: () => focusZone(i + 1) });
    for (const p of S.C.PRESETS) list.push({ hu: t('pal.preset') + p.hu, key: '', run: () => applyPreset(p.id) });
    for (const s of S.C.SECTIONS) list.push({ hu: '§ ' + (S.cfg.lang === 'en' && s.en ? s.en : s.hu), key: '', run: () => { S.open.add(s.id); renderSecs(); const d = D.querySelector('[data-sec="' + s.id + '"]'); if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); d.querySelector('summary').focus(); } } });
    return list;
  }
  const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function renderPalette() {
    const q = fold($('pal-in').value);
    palItems = commands().filter(c => fold(c.hu).includes(q)).slice(0, 14);
    palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
    $('pal-list').replaceChildren(...palItems.map((c, i) => el('li', { role: 'option', 'aria-selected': String(i === palSel), onclick: () => runPal(i) }, el('span', { text: c.hu }), c.key ? el('kbd', { text: c.key }) : null)));
  }
  function runPal(i) { const c = palItems[i]; closeOv(); if (c) c.run(); }
  function openPalette() { openOv('ov-pal'); $('pal-in').value = ''; palSel = 0; renderPalette(); setTimeout(() => $('pal-in').focus(), 20); }

  function applyPreset(id) {
    const p = S.C.PRESETS.find(x => x.id === id); if (!p) return;
    S.pack.pick = S.E.clean(p.pick); changed(); toast(t('pal.preset') + p.hu);
  }
  function focusZone(n) {
    if (n === 4 && !S.full) return;
    for (const z of D.querySelectorAll('.zone')) z.removeAttribute('data-focus');
    const z = $('z' + n); if (!z) return;
    z.setAttribute('data-focus', 'true'); z.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const f = z.querySelector('textarea, input, button, [tabindex="0"]'); if (f) f.focus({ preventScroll: true });
  }

  // settings: a form over a working copy; Save checks it whole and applies it
  let setTab = 'general', draft = null;
  const lines = v => String(v || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const cells = s => s.split('|').map(x => x.trim());
  function formOf(c) {
    return {
      lang: c.lang, title: c.title, subtitle: c.subtitle, theme: c.theme, accent: c.accent, intensity: c.intensity,
      models: c.models.join(', '), defaultModel: c.defaultModel, modes: c.permissionModes.join(', '), efforts: c.efforts.join(', '),
      accounts: c.accounts.map(a => [a.id, a.label, a.configDir].join(' | ')).join('\n'), targets: c.targets.slice(),
      projectRoot: c.projectRoot, shell: c.shell, tpl: c.commandTemplate, modsDir: c.modsDir, maxPrompt: String(c.maxPrompt),
      mods: c.mods.map(m => [m.name, m.description, m.recommended ? '*' : ''].join(' | ').replace(/ \| $/, '')).join('\n'),
      profiles: c.profiles.map(p => [p.id, p.title, p.use.join(' '), p.load].join(' | ')).join('\n'),
      library: c.library, hidden: c.hidden.join(', '), snippets: c.snippets.map(s => [s.title, s.slot, s.text].join(' | ')).join('\n'),
    };
  }
  function configOf(f) {
    const errs = [];
    const list = (v, name) => { const l = String(v).split(/[\s,]+/).filter(Boolean); if (!l.length) errs.push(t('e.empty', { x: name })); return l; };
    const accounts = lines(f.accounts).map((ln, i) => { const [id, label = '', configDir = ''] = cells(ln); if (!/^[A-Za-z0-9_-]{1,12}$/.test(id)) errs.push(t('e.line', { n: i + 1, x: t('tab.session') })); return { id, label, configDir }; });
    const mods = lines(f.mods).map((ln, i) => { const [name, description = '', star = ''] = cells(ln); if (!MOD.test(name)) errs.push(t('e.line', { n: i + 1, x: t('tab.mods') })); return { name, description, recommended: star === '*' }; });
    const profiles = lines(f.profiles).map((ln, i) => { const [id, title = '', use = '', load = 'installed'] = cells(ln); if (!PID.test(id)) errs.push(t('e.line', { n: i + 1, x: 'profiles' })); return { id, title, use: use.split(/\s+/).filter(Boolean), load }; });
    const snippets = lines(f.snippets).map((ln, i) => { const c = cells(ln); if (c.length < 3 || !SLOTS.includes(c[1])) errs.push(t('e.line', { n: i + 1, x: t('tab.prompt') })); return { title: c[0], slot: c[1], text: c.slice(2).join(' | ') }; });
    const modes = list(f.modes, t('s.modes'));
    if (modes.some(m => !noBypass(m))) errs.push(t('pf.bypass'));
    const raw = { format: CFG_FORMAT, version: 1, stamp: S.cfg.stamp, lang: f.lang, title: f.title, subtitle: f.subtitle, theme: f.theme, accent: f.accent, intensity: Number(f.intensity),
      models: list(f.models, t('s.models')), defaultModel: f.defaultModel, permissionModes: modes, efforts: list(f.efforts, t('s.efforts')), accounts, targets: f.targets,
      projectRoot: f.projectRoot, shell: f.shell, commandTemplate: f.tpl, modsDir: f.modsDir, maxPrompt: f.maxPrompt, mods, profiles, library: f.library,
      hidden: String(f.hidden).split(/[\s,]+/).filter(Boolean), snippets, pack: null };
    if (!f.targets.length) errs.push(t('e.empty', { x: t('s.targets') }));
    return { cfg: readConfig(raw), errs };
  }
  function openSettings() { draft = formOf(S.cfg); openOv('ov-settings'); renderSettings(); setTimeout(() => { const b = $('set-tabs').querySelector('[aria-selected="true"]'); if (b) b.focus(); }, 20); }
  function renderSettings() {
    const tabs = ['general', 'session', 'project', 'mods', 'prompt', 'data'];
    $('set-tabs').replaceChildren(...tabs.map(k => el('button', { type: 'button', role: 'tab', 'aria-selected': String(k === setTab), id: 'tab-' + k, onclick: () => { setTab = k; renderSettings(); }, text: t('tab.' + k) })));
    const f = draft;
    const inp = (key, attrs) => el('input', Object.assign({ class: 'input', id: 's-' + key, value: f[key], oninput: e => { f[key] = e.target.value; } }, attrs || {}));
    const area = (key, rows) => el('textarea', { class: 'area area--mono', id: 's-' + key, rows: rows || 4, spellcheck: 'false', oninput: e => { f[key] = e.target.value; } }, f[key]);
    const sel = (key, opts) => { const s = el('select', { class: 'input', id: 's-' + key, onchange: e => { f[key] = e.target.value; } }, ...opts.map(o => el('option', { value: o[0], text: o[1] }))); s.value = f[key]; return s; };
    const field = (label, control, help) => el('label', { class: 'field' }, el('span', { class: 'lbl lbl--strong', text: label }), control, help ? el('span', { class: 'help', text: help }) : null);
    const body = el('div', { class: 'pane', role: 'tabpanel', 'aria-labelledby': 'tab-' + setTab });
    if (setTab === 'general') {
      body.append(field(t('s.lang'), sel('lang', [['hu', 'Magyar'], ['en', 'English']])), field(t('s.title'), inp('title')), field(t('s.sub'), inp('subtitle', { placeholder: t('sub') })),
        field(t('s.theme'), sel('theme', [['auto', t('th.auto')], ['dark', t('th.dark')], ['light', t('th.light')]])),
        field(t('s.accent'), sel('accent', Object.keys(ACCENTS).map(k => [k, k]))),
        field(t('s.intensity'), inp('intensity', { type: 'range', min: '0.3', max: '1', step: '0.05' })),
        el('div', { class: 'field' }, el('span', { class: 'lbl lbl--strong', text: t('s.presets') }), el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn', onclick: () => { draft = formOf(readConfig(Object.assign({}, GENERIC, { lang: f.lang }))); renderSettings(); }, text: t('pr.generic') }),
          el('button', { type: 'button', class: 'btn', onclick: () => { draft = formOf(readConfig(Object.assign({}, VRG, { lang: f.lang }))); renderSettings(); }, text: t('pr.vrg') })), el('span', { class: 'help', text: t('s.presets.help') })));
    } else if (setTab === 'session') {
      const tg = el('div', { class: 'row' }, ...TARGETS.map(x => el('label', { class: 'switch' }, el('input', { type: 'checkbox', checked: f.targets.includes(x) ? true : null, onchange: e => { f.targets = e.target.checked ? [...new Set(f.targets.concat(x))] : f.targets.filter(y => y !== x); } }), el('span', { text: t('tg.' + x) }))));
      body.append(field(t('s.models'), inp('models')), field(t('s.defmodel'), inp('defaultModel')), field(t('s.modes'), inp('modes')), field(t('s.efforts'), inp('efforts')),
        field(t('s.accounts'), area('accounts', 3)), el('div', { class: 'field' }, el('span', { class: 'lbl lbl--strong', text: t('s.targets') }), tg));
    } else if (setTab === 'project') {
      body.append(field(t('s.root'), inp('projectRoot', { class: 'input input--mono' })), field(t('s.shell'), sel('shell', [['powershell', 'PowerShell'], ['bash', 'bash / zsh']])),
        field(t('s.tpl'), area('tpl', 2)), field(t('s.modsdir'), inp('modsDir', { class: 'input input--mono' })), field(t('s.max'), inp('maxPrompt', { type: 'number', min: '1000', max: '200000', step: '1000' })));
    } else if (setTab === 'mods') {
      body.append(field(t('s.mods'), area('mods', 5)), field(t('s.profiles'), area('profiles', 4)));
    } else if (setTab === 'prompt') {
      body.append(el('label', { class: 'switch' }, el('input', { type: 'checkbox', id: 's-library', checked: f.library ? true : null, onchange: e => { f.library = e.target.checked; } }), el('span', { text: t('s.library') })),
        field(t('s.hidden'), inp('hidden', { class: 'input input--mono' })), field(t('s.snippets'), area('snippets', 6)));
    } else {
      const withPack = el('input', { type: 'checkbox', id: 's-withpack' });
      body.append(el('p', { class: 'help', text: t('d.help') }),
        el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn btn--go', id: 's-export', onclick: () => exportHtml(withPack.checked), text: t('d.export') }), el('label', { class: 'switch' }, withPack, el('span', { text: t('d.withpack') }))),
        el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn', onclick: () => saveFile(slug(S.cfg.title) + '.config.json', JSON.stringify(Object.assign({}, S.cfg, { pack: null }), null, 2), 'application/json'), text: t('d.cfg.dl') }),
          el('button', { type: 'button', class: 'btn', onclick: () => openIO('import'), text: t('d.cfg.import') }),
          el('button', { type: 'button', class: 'btn btn--alert', onclick: () => { lsDel(LS_CFG); lsDel(LS_DRAFT); S.cfg = BAKED; rebuild(); draft = formOf(S.cfg); renderSettings(); toast(t('d.reset.ok')); }, text: t('d.reset') })),
        el('p', { class: 'help', text: t('d.store') }));
    }
    $('set-body').replaceChildren(body);
    $('set-err').hidden = true;
  }
  function saveSettings() {
    const { cfg, errs } = configOf(draft);
    if (errs.length || !cfg) { $('set-err').textContent = errs.join(' '); $('set-err').hidden = false; return; }
    S.cfg = cfg; saveCfg(); rebuild(); closeOv(); toast(t('saved'), 'go');
  }

  // ------------------------------------------------------------------ wiring
  function wire() {
    $('req').addEventListener('input', e => { S.pack.text = e.target.value; changed(); });
    $('cwd').addEventListener('input', e => { S.pack.cwd = e.target.value.trim() || '.'; changed(); });
    $('root').addEventListener('input', e => { S.cfg = Object.assign({}, S.cfg, { projectRoot: e.target.value.trim() }); saveCfg(); changed(); });
    $('pack-title').addEventListener('input', e => { S.pack.title = e.target.value.slice(0, 80) || t('pk.title'); persistDraft(); });
    $('preset').addEventListener('change', e => { if (e.target.value) applyPreset(e.target.value); e.target.value = ''; });
    $('profile').addEventListener('change', e => {
      const pr = S.cfg.profiles.find(x => x.id === e.target.value);
      if (pr) { S.pack.mods.use = pr.use.slice(); S.pack.mods.load = pr.load; S.pack.mods.profile = pr.id; toast(pr.title); } else S.pack.mods.profile = '';
      changed();
    });
    $('copy-prompt').addEventListener('click', () => copy(S.assembled.text, t('the.prompt')));
    $('copy-cmd').addEventListener('click', () => copy(S.cmd.text, t('the.cmd')));
    $('go-btn').addEventListener('click', go);
    $('pack-dl').addEventListener('click', () => saveFile(slug(S.pack.title) + '.json', JSON.stringify(packOut(), null, 2), 'application/json'));
    $('pack-copy').addEventListener('click', () => copy(JSON.stringify(packOut(), null, 2), t('the.json')));
    $('pack-import').addEventListener('click', () => openIO('import'));
    $('pack-new').addEventListener('click', () => { S.pack = blankPack(); S.acks.clear(); syncInputs(); changed(); });
    $('full-toggle').addEventListener('change', e => setFull(e.target.checked));
    $('pal-btn').addEventListener('click', openPalette);
    $('settings-btn').addEventListener('click', openSettings);
    $('set-save').addEventListener('click', saveSettings);
    $('pal-in').addEventListener('input', () => { palSel = 0; renderPalette(); });
    for (const b of D.querySelectorAll('[data-close]')) b.addEventListener('click', closeOv);
    for (const o of D.querySelectorAll('.ov')) o.addEventListener('click', e => { if (e.target === o) closeOv(); });
    const padEl = $('pad');
    let dragging = false;
    padEl.addEventListener('pointerdown', e => { dragging = true; try { padEl.setPointerCapture(e.pointerId); } catch (x) { /* old browser */ } padFrom(e); });
    padEl.addEventListener('pointermove', e => { if (dragging) padFrom(e); });
    padEl.addEventListener('pointerup', () => { dragging = false; });
    padEl.addEventListener('keydown', e => {
      const c = S.cfg, p = S.pack, ei = c.efforts.indexOf(p.effort), mi = c.permissionModes.indexOf(p.mode);
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return;
      e.preventDefault(); e.stopPropagation();
      p.effort = c.efforts[Math.max(0, Math.min(c.efforts.length - 1, ei + d[0]))]; p.mode = c.permissionModes[Math.max(0, Math.min(c.permissionModes.length - 1, mi + d[1]))]; changed();
    });
    D.addEventListener('keydown', onKey);
  }
  function onKey(e) {
    const tag = (e.target && e.target.tagName) || '', typing = /INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable);
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (!$('ov-pal').hidden) closeOv(); else openPalette(); return; }
    if (e.key === 'Escape') { if (anyOpen()) { e.preventDefault(); closeOv(); } else if (typing) e.target.blur(); return; }
    if (!$('ov-pal').hidden) {
      if (e.key === 'ArrowDown') { e.preventDefault(); palSel = Math.min(palItems.length - 1, palSel + 1); renderPalette(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); palSel = Math.max(0, palSel - 1); renderPalette(); }
      else if (e.key === 'Enter') { e.preventDefault(); runPal(palSel); }
      return;
    }
    if (anyOpen()) return;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.id === 'req') { e.preventDefault(); go(); return; }
    if (typing || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^[1-4]$/.test(e.key)) { e.preventDefault(); focusZone(+e.key); }
    else if (e.key === '/') { e.preventDefault(); $('req').focus(); }
    else if (e.key === ',') { e.preventDefault(); openSettings(); }
    else if (e.key === 'Enter' && !/BUTTON|SUMMARY|A/.test(tag)) { e.preventDefault(); go(); }
  }

  // ------------------------------------------------------------------ start
  function start() {
    buildEngine();
    const d = lsGet(LS_DRAFT);
    let pack = null;
    if (d && d.stamp === S.cfg.stamp) { pack = readPack(d.pack); S.full = d.full === true; }
    if (!pack && S.cfg.pack) pack = readPack(S.cfg.pack);
    S.pack = pack || blankPack();
    if (pack && pack.level) S.level = pack.level;
    if (!pack) { S.pack.text = S.cfg.lang === 'en' ? 'Fix the failing date parser test and explain the root cause.' : 'Javítsd ki a dátumfeldolgozó elbukó tesztjét, és írd le a hiba okát.'; const fx = S.C.PRESETS.find(p => p.id === 'p.fix'); if (fx) S.pack.pick = S.E.clean(fx.pick); }
    applyLook(); renderPresets(); renderGhosts(); syncInputs(); update(); wire();
    setFull(S.full);
    if (bakedBad) toast(t('refused'), 'alert');
  }
  W.VMLite = { state: () => S, readConfig, readPack, packOut, exportHtml: withPack => exportHtml(withPack), GENERIC, VRG };
  start();
})();
