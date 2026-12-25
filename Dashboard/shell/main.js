// main.js — the VRG Desktop Dashboard shell: bootstrap only. Electron from H:\VRG\Full\tools\electron, no npm install:
//   ..\..\..\tools\electron\electron.exe Dashboard\shell            (or "VRG Irányítópult.cmd" next to the page)
//   ... shell --selftest [--shot <out.png>] [--probe <wp>]   load, check the page, plan every act without running it, quit
//   ... shell --open-claude <spec.json>   start with a Claude Code session in the centre terminal of the session view (lib/openclaude.js)
// Rules (DASHBOARD-IDEA Q1 = B):
// - one frameless window loading ../vrg-dashboard.html; contextIsolation on, nodeIntegration off, sandboxed preload;
// - only this process starts programs, opens folders and starts servers, and only for an `act` id that collect()
//   (../build.js, from vrg-menu.json + features.json + the DevLog) hands out (lib/acts.js). The page never sends a path;
// - a START item runs the way vrg-ui.ps1 runs it (lib/runbat.js); action / phase / menu items stay in START: refused;
// - every 4 s the registry's server ports are probed on 127.0.0.1 and the result goes to the page (lib/ports.js).
'use strict';
const { app, BrowserWindow, WebContentsView, ipcMain, shell, screen, globalShortcut, Tray, Menu, nativeImage, safeStorage, clipboard, session, protocol, net } = require('electron');
const path = require('path'), os = require('os');
const build = require('../build.js');
const { createRegistry } = require('./lib/registry.js');
const { createRunner } = require('./lib/runbat.js');
const { createPorts } = require('./lib/ports.js');
const { createActs } = require('./lib/acts.js');
const { createSelftest } = require('./lib/selftest.js');
const { createIpc, types } = require('./lib/ipc.js');
const { createPostit } = require('./lib/postit.js');                     // WP-62: the Post-it overlay
const { createPower } = require('./lib/power.js');                       // the Varler power ON / OFF splash at start and exit
const { createWinModes } = require('./lib/winmodes.js');
const { createTray } = require('./lib/tray.js');
const { createAudit } = require('./lib/audit.js');
const settings = require('./lib/settings.js');
const { createSecrets } = require('./lib/secrets.js');

const layoutLib = require('./lib/layout.js');
const sheetsLib = require('./lib/sheets.js');
const { createViews } = require('./lib/views.js');
const { createPalette, loadKeymap } = require('./lib/palette.js');
const quickLib = require('./lib/quick.js');
const { createJobs } = require('./lib/jobs.js');
const deskLib = require('./lib/desk.js');
const { createCatalog } = require('./lib/catalog.js');
const circleMod = require('./lib/circle.js');                              // Kör: Circle to Search / Circle to Text (docs/circle/CIRCLE.md)
const { createAppScheme, PRIVILEGES: APP_SCHEME } = require('./lib/appscheme.js');
// in-shell HTML apps get a real origin on vrg-app:// (WP-43, DESKU-Q08); a privileged scheme must be registered before ready
protocol.registerSchemesAsPrivileged([{ scheme: 'vrg-app', privileges: APP_SCHEME }]);

const PAGE = path.join(__dirname, '..', 'vrg-dashboard.html');                 // the Kezdőlap, shown in a view
const FRAME = path.join(__dirname, '..', 'page', 'vrg-desktop.html');          // the main window: the frame page
const POSTIT_PAGE = path.join(__dirname, '..', 'page', 'postit.html');          // WP-62: the Post-it overlay window's page
const POWER_PAGE = path.join(__dirname, '..', '..', 'shared', 'varler-logo', 'splash', 'power-splash.html');   // the power ON / OFF studio logo
const SELFTEST = process.argv.includes('--selftest');
const TMP = path.join(os.tmpdir(), 'VRG');
if (SELFTEST) process.env.VRG_DESK_HOME = path.join(TMP, 'desk-test-home');       // the selftest never touches the real home (CONTRACT §4.9)
const secrets = createSecrets({ safeStorage });                                  // main-only: no IPC reaches it
// a selftest always starts from the default layout: panes a previous test run saved (terminal panes re-open as new sessions) must not start anything
if (SELFTEST) { try { settings.set('layout.tree', null); } catch (e) {} try { settings.set('desk.sheets', null); } catch (e) {} }   // … and no Lapok (WP-46)
// --start windows: boot straight into the Desktop view with its windows shown (the workbench the Irányítópult opened before the
// Desktop views, U5). The selftest probes written before them (WP-03 … WP-35) test that workbench, so they start there too.
const argVal = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const PROBE_NO = Number((/^wp-(\d+)$/i.exec(argVal('--probe') || '') || [])[1]) || 0;
const DESK_START = argVal('--start') === 'windows' || (SELFTEST && PROBE_NO > 0 && PROBE_NO < 40) ? 'windows' : '';

if (!SELFTEST && !app.requestSingleInstanceLock()) { app.quit(); return; }
app.setAppUserModelId('VRG.Dashboard');

let win = null, pollTimer = 0, winmodes = null, tray = null, views = null, postit = null;
const log = (...a) => console.log('[dash]', ...a);
const R = createRegistry({ build, log });
const run = createRunner({ R, shell, tmp: TMP });
const homeWc = () => { const v = views && views.get('home'); return v && !v.webContents.isDestroyed() ? v.webContents : null; };
const toPages = (ch, ...a) => {                                                // the frame and the Kezdőlap view both get the D1 events
  if (win && !win.isDestroyed()) win.webContents.send(ch, ...a);
  const h = homeWc(); if (h) h.send(ch, ...a);
};
// WP-48: registry servers run hidden inside the shell (lib/srvhost.js; setting srv.inside, default on): no console window, the output is
// kept and shown in a server console pane on request. termMgr is defined further down; the arrow is resolved at call time.
const { createServerHost } = require('./lib/srvhost.js');
const onSetting = (k, def) => { try { return settings.get(k); } catch (e) { return def; } };
const srvHost = createServerHost({ pty: () => termMgr(), emit: (ns, type, d) => ipc.emit(win, ns, type, d), log });
const ports = createPorts({ R, run, onChange: p => toPages('vrg:ports', p), host: srvHost, inside: () => onSetting('srv.inside', true) === true });
// claudeterm (WP-16, DESK-Q41 B): s:C/*, cont: and go: open Claude in an embedded terminal pane (setting term.embedClaude, default on).
// The arrow is resolved at call time: claudeTermGet and the pty manager are defined further down.
const acts = createActs({ R, run, ports, log, claudeterm: { open: o => claudeTermGet().open(o) } });

// The selftest looks at "the page" through win.webContents: that is now the Kezdőlap view (D1 ids ≥ 30), everything
// else (modes, sizes) is the real window. win.desk hands the frame and the views to the WP-07 probe.
const selftestWin = () => new Proxy(win, {
  get(t, k) {
    if (k === 'desk') return { frame: t, home: homeWc(), views, palette, jobs, selMenu, web: webHost, webOps, webBm, innerSearch, groupUrls, openDoor, mail: { lib: mailLib, providers: mailProviders, secrets, test: mailTest }, launch, login: { ctl: login, hook: loginHook, test: loginTest } };
    if (k === 'webContents') {
      const wc = homeWc() || t.webContents;
      return new Proxy(wc, { get(w, p) {
        if (p === 'once') return (ev, cb) => (ev === 'did-finish-load' && !w.isLoading() ? setImmediate(cb) : w.once(ev, cb));
        const v = w[p]; return typeof v === 'function' ? v.bind(w) : v;
      } });
    }
    const v = t[k]; return typeof v === 'function' ? v.bind(t) : v;
  },
});
const selftest = createSelftest({ app, getWin: selftestWin, build, R, acts, run, ports, argv: process.argv, tmp: TMP, stopPolling: () => clearInterval(pollTimer) });

function createWindow() {
  win = new BrowserWindow({
    width: 1500, height: 950, minWidth: 820, minHeight: 560, frame: false, show: false, backgroundColor: '#0a141c',
    title: 'VRG Irányítópult',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  const pageUrl = require('url').pathToFileURL(FRAME).href;
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));         // links go through act ids
  win.webContents.on('will-navigate', (e, url) => { if (url.split('#')[0] !== pageUrl) e.preventDefault(); });
  win.on('maximize', () => toPages('vrg:max', true));
  win.on('unmaximize', () => toPages('vrg:max', false));
  views = createViews({ WebContentsView, win, preload: path.join(__dirname, 'preload.js'), homePage: PAGE, log, scale: uiScale });
  // ui.scale: the frame zooms too (Chromium keeps a zoom per origin, so it is set again on every load); layout.bounds scales its rects back
  win.webContents.on('did-finish-load', () => applyScale());
  win.webContents.on('did-start-navigation', (e, u, inPlace, isMain) => { if (isMain && !inPlace) login.closeAll(); });   // A1 step 0: a reloaded frame has no box for a sign-in tab
  if (SELFTEST || layoutLib.panes(currentTree().tree).some(p => p.kind === 'home')) views.createLocal('home');
  // WP-62 Post-it overlay (docs/notes/POSTIT.md): a transparent child window over the content; it redraws when a view moves
  const { dialog } = require('electron');
  postit = createPostit({ BrowserWindow, win, views, settings, dialog, dir: path.join(paths.userDir(), 'postit'), preload: path.join(__dirname, 'preload.js'),
    page: POSTIT_PAGE, ipc, types, log });
  for (const k of ['setBounds', 'hideAll', 'showAll', 'destroy']) { const f = views[k]; views[k] = (...a) => { const r = f(...a); postit.changed(); return r; }; }
  if (!SELFTEST) win.webContents.once('did-finish-load', () => postit.sync());
  win.on('closed', () => { webHost.closeAll(); views.destroyAll(); });
  winmodes = createWinModes({
    win, screen, log, settings,
  });
  // power ON plays in a splash window where the main window will appear; the main window shows when it has finished.
  // Closing the main window plays power OFF over it first. Off: settings power.splash = false or VRG_NO_SPLASH=1.
  let splashOn = true; try { splashOn = settings.get('power.splash') !== false; } catch (e) {}
  const power = createPower({ BrowserWindow, page: POWER_PAGE, enabled: !SELFTEST && splashOn && process.env.VRG_NO_SPLASH !== '1', log });
  power.start(win.getBounds());
  power.guardClose(win);
  win.once('ready-to-show', () => { if (!SELFTEST) power.reveal(win); });
  win.loadFile(FRAME);
}

// the layout tree lives in the settings key layout.tree (null = the default tree)
function currentTree() {
  let t = null;
  try { t = settings.get('layout.tree'); } catch (e) {}
  return { tree: t && layoutLib.validate(t).ok ? t : layoutLib.defaultTree() };
}
// the Lapok (WP-46) live in desk.sheets (null = none yet). A view-backed pane may sit in the tree or on a Lap, so "is it still open"
// is asked of both (livePanes): the Kezdőlap's view and the in-shell apps' views go only when neither holds their pane any more.
function currentSheets() {
  let d = null;
  try { d = settings.get('desk.sheets'); } catch (e) {}
  return d && sheetsLib.validate(d).ok ? d : sheetsLib.empty();
}
const livePanes = () => [...layoutLib.panes(currentTree().tree), ...sheetsLib.wins(currentSheets())];
function pruneViews() {
  const all = livePanes();
  if (!all.some(p => p.kind === 'home') && views.has('home')) views.destroy('home');                        // the pane closed: its view goes
  const apps = new Set(all.filter(p => p.kind === 'app' && p.state && typeof p.state.id === 'string').map(p => 'app:' + p.state.id));
  for (const v of views.ids()) if (/^app:/.test(v) && !apps.has(v)) views.destroy(v);   // an app pane closed: its view goes (WP-43)
}

function setupShell() {
  if (SELFTEST) return;                                    // the selftest never grabs the hotkey or adds a tray icon
  winmodes.restore();
  tray = createTray({
    Tray, Menu, nativeImage, iconPath: path.join(__dirname, 'icon.png'),
    handlers: {
      mode: m => { winmodes.mode(m); tray.setMode(m); },
      show: () => { if (win.isMinimized()) win.restore(); win.show(); win.focus(); },
      refresh: () => { build.write(); R.load(); ports.pollPorts(); reload(); },
      cards: () => levelezo.openInbox(),
      circle: () => { circleLib.start().catch(e => log('circle', e && e.message)); },
      circlePhoto: () => { circleLib.startPhoto().catch(e => log('circle', e && e.message)); },
      quit: () => app.quit(),
    },
  });
  // Kör: works while another program has focus; the same key again closes the overlay
  const ck = circleKey();
  let cok = false;
  try { cok = globalShortcut.register(ck, () => { circleLib.start().catch(e => log('circle', e && e.message)); }); } catch (e) {}
  if (!cok) {
    audit.write({ ch: 'app.hotkey', ok: false, err: 'taken', key: ck });
    win.webContents.once('did-finish-load', () => toast('A Kör billentyű foglalt: ' + ck, 'The Circle hotkey is taken: ' + ck));
  }
  tray.setMode(winmodes.state().mode);
  let ok = false;
  try { ok = globalShortcut.register(HOTKEY, () => { winmodes.toggleOverlay(); tray.setMode(winmodes.state().mode); }); } catch (e) {}
  if (!ok) {
    audit.write({ ch: 'app.hotkey', ok: false, err: 'taken', key: HOTKEY });
    win.webContents.once('did-finish-load', () => toast('A gyorsbillentyű foglalt: Ctrl+Alt+Space', 'The hotkey is taken: Ctrl+Alt+Space'));
  }
  registerGlobalVoice();                                                  // WP-56: only when voice.global and voice.enabled are on
  // quick bar (WP-30): works while another program has focus; brings the window forward (also from the hidden overlay), then the page opens the bar
  const quickKey = quickLib.loadHotkey(path.join(__dirname, '..', 'config', 'keymap.json'));
  let qok = false;
  try {
    qok = globalShortcut.register(quickKey, () => {
      if (winmodes.state().mode === 'overlay' && !winmodes.state().visible) { winmodes.toggleOverlay(); tray.setMode(winmodes.state().mode); }
      if (win.isMinimized()) win.restore();
      win.show(); win.focus();
      ipc.emit(win, 'quick', 'open', {});
    });
  } catch (e) {}
  if (!qok) {
    audit.write({ ch: 'app.hotkey', ok: false, err: 'taken', key: quickKey });
    win.webContents.once('did-finish-load', () => toast('A gyorskereső billentyű foglalt: ' + quickKey, 'The quick bar hotkey is taken: ' + quickKey));
  }
}

// IPC v2: schema-checked channels (lib/ipc.js, API.md). Only these two pages may call; a web view never can.
const fileUrl = p => require('url').pathToFileURL(p).href;
const audit = createAudit(SELFTEST ? { dir: path.join(TMP, 'desk-test-audit') } : {});   // default dir = paths.logs()
const ipc = createIpc({
  ipcMain, audit, log,
  allowedUrls: () => [fileUrl(PAGE), fileUrl(path.join(__dirname, '..', 'page', 'vrg-desktop.html')), fileUrl(POSTIT_PAGE)],
});
// libs: file: script URLs of the vendored libraries (tools/js-libs); a library that is not there is null, the page copes
const jsLib = (...rel) => {
  const base = process.env.VRG_JSLIBS || path.join(require('./lib/paths').full(), 'tools', 'js-libs');
  const f = path.join(base, ...rel);
  return require('fs').existsSync(f) ? require('url').pathToFileURL(f).href : null;
};
const libUrls = () => ({
  dompurify: jsLib('dompurify', 'DOMPurify-main', 'dist', 'purify.min.js'),
  markdownIt: jsLib('markdown-it', 'dist', 'markdown-it.min.js'),           // 14.1.0 UMD bundle from npm (DESK-Q36, see its VENDOR.json)
  // WP-48: xterm for the terminal panes. Without these the frame's adoptTerm fell back to <repo>/tools/js-libs, which no checkout has, so a
  // Claude terminal or a server console opened before any plain terminal showed "nem érhető el"
  xterm: jsLib('xterm', 'lib', 'xterm.js'),                                  // @xterm/xterm 6.0.0 (VENDOR.json)
  fit: jsLib('xterm-addon-fit', 'lib', 'addon-fit.js'),                      // @xterm/addon-fit 0.11.0 (VENDOR.json)
});
ipc.register('app', 'info', {}, async () => ({
  version: app.getVersion(), user: 'founder', mode: winmodes ? winmodes.state().mode : 'ablak', features: ipc.namespaces(), libs: libUrls(),
}));

// window modes (WP-04): ablak / munka / overlay, tray, global hotkey, login auto-start
const HOTKEY = 'Control+Alt+Space';
const toast = (hu, en) => ipc.emit(win, 'app', 'toast', { ok: false, hu, en: en || hu });
ipc.register('app', 'mode', { m: types.enum('ablak', 'munka', 'overlay') }, async ({ m }) => {
  const r = winmodes.mode(m);
  if (r.ok && tray) tray.setMode(m);
  return r;
});
ipc.register('app', 'toggleOverlay', {}, async () => {
  const r = winmodes.toggleOverlay();
  if (tray) tray.setMode(winmodes.state().mode);
  return { visible: r.visible };
});
ipc.register('app', 'autostart', { on: types.bool, userGesture: types.bool }, async (p, e) => {
  const cur = () => !!app.getLoginItemSettings().openAtLogin;
  if (p.on === undefined) return { on: cur() };
  const w = BrowserWindow.fromWebContents(e.sender);
  if (p.userGesture !== true || !w || w !== win || !w.isFocused()) return { ok: false, err: 'forbidden', hu: 'Csak felhasználói kattintásból.' };
  app.setLoginItemSettings({ openAtLogin: p.on });
  return { on: cur() };
}, { optional: ['on', 'userGesture'] });

// app.log: page-side log lines (frame.js; preload for channels main does not know, DESK-Q18). Page text, marked as such.
ipc.register('app', 'log', { level: types.enum('info', 'warn', 'error'), msg: types.text(500) }, async ({ level, msg }) => {
  audit.write({ ch: 'app.log', ok: true, from: 'page', level, msg });
  return {};
});
ipc.register('app', 'setting', { k: types.text(80), v: types.json(4096) }, async ({ k, v }) => {
  if (!settings.has(k)) return { ok: false, err: 'bad-request', hu: 'Ismeretlen beállítás.' };
  if (k === 'auth.enabled' && v !== undefined) return { ok: false, err: 'forbidden', hu: 'A belépés kapcsolója nem a lapról állítható.' };   // WP-43: only the settings file
  if (v === undefined) return { v: settings.get(k) };
  let r;
  try { r = { v: settings.set(k, v) }; } catch (e) { return { ok: false, err: 'bad-request', hu: 'Érvénytelen érték.' }; }
  if (postit && (/^postit\./.test(k) || k === 'desk.level')) postit.sync();                // WP-62: the overlay follows its switch and the level
  else if (postit && k === 'desk.view') postit.changed();
  if (k === 'ui.scale') applyScale();
  return r;
}, { optional: ['v'] });

// ui.scale (VRG Mobile's Kezelőfelület mérete, 0.8…1.3): Electron zoom on the frame and the in-shell views. The frame then reports its
// rects in zoomed CSS pixels, so layout.bounds multiplies them back into the window's own pixels before a view is placed.
function uiScale() { try { return settings.get('ui.scale'); } catch (e) { return 1; } }
function applyScale() {
  if (win && !win.isDestroyed()) { try { win.webContents.setZoomFactor(uiScale()); } catch (e) {} }
  if (views) views.rescale();
}
function frameZoom() { try { return win && !win.isDestroyed() ? win.webContents.getZoomFactor() : 1; } catch (e) { return 1; } }
const zoomed = (r, z) => (z === 1 ? r : { x: Math.round(r.x * z), y: Math.round(r.y * z), w: Math.round(r.w * z), h: Math.round(r.h * z) });

// layout (WP-07): the tree, and the rects of the view-backed panes. Views are only ever the ones main knows (viewId 'home').
const reload = () => { const h = homeWc(); if (h) h.reload(); else if (win) win.webContents.reload(); };
const coord = types.int(-20000, 20000), size = types.int(0, 20000);
ipc.register('layout', 'get', {}, async () => currentTree());
ipc.register('layout', 'set', { tree: types.json(65536) }, async ({ tree }) => {
  const v = layoutLib.validate(tree);
  if (!v.ok) return { ok: false, err: 'bad-request', hu: 'Érvénytelen elrendezés.' };
  settings.set('layout.tree', tree);
  pruneViews();
  return {};
});
// the Lapok (WP-46): the whole doc in one call each way, checked by lib/sheets.js; the presets come from config/sheets.json
const sheetPresets = () => {
  try {
    const j = JSON.parse(require('fs').readFileSync(path.join(__dirname, '..', 'config', 'sheets.json'), 'utf8'));
    const core = p => Object.assign({ id: p.id, name: p.name, wins: p.wins }, p.focus === undefined ? {} : { focus: p.focus });
    return (Array.isArray(j.presets) ? j.presets : []).map(p => Object.assign(core({ id: p.id, name: p.hu, wins: p.wins, focus: p.focus }), { en: p.en || '', level: p.level || 'user' }))
      .filter(p => ['user', 'dev', 'all'].includes(p.level) && !sheetsLib.validPreset(core(p)));
  } catch (e) { log('sheets.json: ' + e.message); return []; }
};
ipc.register('sheets', 'get', {}, async () => ({ doc: currentSheets(), presets: sheetPresets() }));
ipc.register('sheets', 'set', { doc: types.json(262144) }, async ({ doc }) => {
  const v = sheetsLib.validate(doc);
  if (!v.ok) return { ok: false, err: 'bad-request', hu: 'Érvénytelen lapok (' + v.err + ').' };
  settings.set('desk.sheets', doc);
  pruneViews();
  return {};
});
ipc.register('layout', 'bounds', { viewId: types.id, rect: types.obj({ x: coord, y: coord, w: size, h: size }) }, async ({ viewId, rect: css }) => {
  const rect = zoomed(css, frameZoom());                                          // ui.scale: CSS pixels → window pixels
  if (webHost.has(viewId)) return { ok: webHost.bounds(viewId, rect) };           // web tabs (WP-17)
  if (/^app:/.test(viewId)) {                                                    // in-shell HTML apps (WP-43): created on the first rect
    if (!views.has(viewId)) {
      const id = viewId.slice(4);
      if (catalog.appOwner(id) !== id) return { ok: false, err: 'not-found', hu: 'Nincs ilyen alkalmazás.' };
      const base = appScheme.urlFor(id);
      if (!base) return { ok: false, err: 'not-found', hu: 'Nincs ilyen alkalmazás.' };
      const url = base + (appHash.has(id) ? '#' + appHash.get(id) : '');           // a deep link asked before the view existed (archive.show)
      appHash.delete(id);
      views.createApp(viewId, url, { sameApp: u => appScheme.sameApp(id, u), onLink: u => ipc.emit(win, 'desktop', 'link', { url: u }),
        onItem: id === 'facility' || id === 'tablet' ? facilityItem : null });   // the Tablet speaks the Facility's vrg-item: protocol
    }
    return { ok: views.setBounds(viewId, rect) };
  }
  if (viewId !== 'home') return { ok: false, err: 'bad-request', hu: 'Ismeretlen nézet.' };
  if (!views.has(viewId)) {
    if (!livePanes().some(p => p.kind === 'home')) return { ok: false, err: 'not-found', hu: 'Nincs ilyen panel.' };
    views.createLocal(viewId);
  }
  return { ok: views.setBounds(viewId, rect) };
});

// command palette (WP-08): the index, and run(id) re-resolved in main. palette({open}) hides / shows the web views under the overlay.
// desk: the VRG Asztal's views and levels as palette commands (WP-41); main only forwards them to the frame, a level is also saved here
const DESK_CMDS = [['desk:toggle', 'Nézetváltás: Irányítópult ⇄ Asztal', 'Toggle Dashboard / Desktop view'], ['desk:view:dashboard', 'Irányítópult nézet', 'Dashboard view'],
  ['desk:view:desktop', 'Asztal nézet', 'Desktop view'], ['desk:level:user', 'Szint: Felhasználó', 'Level: User'], ['desk:level:dev', 'Szint: Fejlesztő', 'Level: Dev'],
  ['desk:level:all', 'Szint: Minden', 'Level: All'], ['desk:settings', 'Beállítások (VRG Asztal)', 'Settings'], ['desk:customize', 'Felső sáv testreszabása', 'Customise the top strip'],
  ['desk:look:grafit', 'Megjelenés: Grafit (sötétszürke, pontmátrix)', 'Look: Grafit (graphite, dot matrix)'], ['desk:look:melyviz', 'Megjelenés: Mélyvíz', 'Look: Mélyvíz'],
  ['desk:look:fenyjel', 'Megjelenés: Fényjel (jelzőfény, pixelikonok)', 'Look: Fényjel (signal, pixel icons)'],
  ['desk:look:toggle', 'Megjelenés váltása: Mélyvíz → Grafit → Fényjel', 'Toggle look: Mélyvíz / Grafit / Fényjel']];
const deskCmds = {
  paletteItems: () => DESK_CMDS.map(([id, hu, en]) => ({ id, hu, en })),
  run: id => {
    const c = DESK_CMDS.find(x => x[0] === id);
    if (!c) return { ok: false, hu: 'Ismeretlen parancs.', en: 'Unknown command.' };
    const cmd = id.slice(5);
    if (cmd.startsWith('level:')) { try { settings.set('desk.level', cmd.slice(6)); } catch (e) {} }
    if (cmd === 'look:grafit' || cmd === 'look:melyviz' || cmd === 'look:fenyjel') { try { settings.set('ui.look', cmd.slice(5)); } catch (e) {} }   // the page saves a toggle itself
    ipc.emit(win, 'desktop', 'cmd', { cmd });
    return { ok: true, hu: c[1], en: c[2] };
  },
};
const palette = createPalette({ R, acts, log, modules: { 'desk:': deskCmds }, openPane: kind => ipc.emit(win, 'layout', 'open', { kind, state: {} }) });

// WP-67 the 1×1 window face (page/face.js). snapshot: a still of a native view (a web tab, an in-shell app, the Kezdőlap) for the face's
// background, captured while the view is hidden (stayHidden) and scaled down to a small JPEG; the page names a view id, never a path.
// faceEsc: the views of the window a face click opened full; their Esc goes back to the frame (before-input-event below), not to the page.
const viewWc = id => { const w = webHost.has(id) ? webHost.webContents(id) : (views && views.get(id) ? views.get(id).webContents : null); return w && !w.isDestroyed() ? w : null; };
const faceEscWcs = new Set();
// Chromium paints nothing for a hidden view (every capture of it is empty), so the still is taken while the view is on screen: a live
// capture when it is visible, otherwise the last good one. stills keeps one small JPEG per view, refreshed every STILL_MS for the views
// on screen and on every snapshot call; a view opened straight into its face has none until it has been shown once.
const stills = new Map(), STILL_MS = 30000;
async function grabStill(id) {
  const wc = viewWc(id);
  if (!wc) return '';
  try {
    let img = await wc.capturePage(undefined, { stayHidden: true, stayAwake: false });
    if (!img || img.isEmpty() || img.getSize().width < 160) return '';
    if (img.getSize().width > 480) img = img.resize({ width: 480, quality: 'good' });
    const url = 'data:image/jpeg;base64,' + img.toJPEG(72).toString('base64');
    stills.set(id, { img: url, at: Date.now() });
    return url;
  } catch (e) { return ''; }
}
setInterval(() => {
  if (!win || win.isDestroyed() || win.isMinimized() || !win.isVisible()) return;
  for (const id of [...(views ? views.ids() : []), ...webHost.ids()]) if (/^(app:|home$|w\d)/.test(id) && (!views.rect(id) || views.rect(id).w > 0)) grabStill(id);
  for (const id of [...stills.keys()]) if (!viewWc(id)) stills.delete(id);
}, STILL_MS).unref();
ipc.register('layout', 'snapshot', { viewId: types.id }, async ({ viewId }) => {
  if (!viewWc(viewId)) return { ok: false, err: 'not-found', hu: 'Nincs ilyen nézet.' };
  const live = await grabStill(viewId);
  const kept = stills.get(viewId);
  return live ? { img: live, live: true } : kept ? { img: kept.img, at: kept.at } : { img: '' };
});
ipc.register('layout', 'faceEsc', { viewIds: types.arr(types.id, 40) }, async ({ viewIds }) => {
  faceEscWcs.clear();
  for (const id of viewIds) { const wc = viewWc(id); if (wc) faceEscWcs.add(wc.id); }
  return { n: faceEscWcs.size };
});
ipc.register('layout', 'palette', { open: types.bool }, async ({ open }) => {
  if (open === true) views.hideAll(); else if (open === false) views.showAll();
  if (open === false) return {};
  return { items: palette.index(), recent: palette.recent(), keymap: loadKeymap(path.join(__dirname, '..', 'config', 'keymap.json')) };
}, { optional: ['open'] });
ipc.register('layout', 'run', { cmdId: types.text(80) }, async ({ cmdId }) => palette.run(cmdId));

// job queue (WP-09): long work runs here; the page sees updates, answers questions and cancels. fs.answer will call jobs.answer (WP-12).
const jobs = createJobs({ emit: (type, data) => ipc.emit(win, 'jobs', type, data) });
ipc.register('jobs', 'list', {}, async () => ({ jobs: jobs.list() }));
ipc.register('jobs', 'cancel', { job: types.id }, async ({ job }) => jobs.cancel(job));
ipc.register('jobs', 'answer', { job: types.id, choice: types.id, all: types.bool }, async ({ job, choice, all }) => jobs.answer(job, choice, all), { optional: ['all'] });

// file roots, handles, listing (WP-10): the page holds handles only, main re-resolves every one against the roots
const paths = require('./lib/paths.js');
const { createRoots } = require('./lib/roots.js');
const { createHandles, createFsView } = require('./lib/handles.js');
const cloudattr = require('./lib/cloudattr.js');
const REPO_DIR = path.join(__dirname, '..', '..');
const FULL_DIR = require('fs').existsSync(path.join(REPO_DIR, '..', 'notes', 'features')) ? path.join(REPO_DIR, '..') : require('./lib/paths').full();
const fsRoots = createRoots({
  configFile: path.join(__dirname, '..', 'config', 'roots.json'), repo: path.resolve(REPO_DIR), full: path.resolve(FULL_DIR),
  getPath: n => app.getPath(n), machineFile: paths.machine(),
});
const fsHandles = createHandles({ roots: fsRoots });
const fsView = createFsView({ roots: fsRoots, handles: fsHandles, cloud: cloudattr });
ipc.register('fs', 'roots', {}, async () => { fsRoots.load(); return { roots: fsView.rootList() }; });
ipc.register('fs', 'list', { dir: types.handle, sort: types.enum('name', 'size', 'mtime'), filter: types.text(100) },
  async ({ dir, sort, filter }) => fsView.list(dir, { sort, filter }), { optional: ['sort', 'filter'] });
ipc.register('fs', 'stat', { h: types.handle }, async ({ h }) => fsView.stat(h));

// file operations as jobs (WP-12): copy / move / rename / mkdir / trash; conflict answers go to the job queue
const { createFsOps } = require('./lib/fsops.js');
const fsOps = createFsOps({ fs: require('fs'), shell, jobs, handles: fsHandles, roots: fsRoots, view: fsView, cloud: cloudattr });
const policy = types.enum('ask', 'skip', 'overwrite', 'rename');
ipc.register('fs', 'copy', { src: types.arr(types.handle, 500), dst: types.handle, policy }, async ({ src, dst, policy }) => fsOps.copy(src, dst, policy), { optional: ['policy'] });
ipc.register('fs', 'move', { src: types.arr(types.handle, 500), dst: types.handle, policy }, async ({ src, dst, policy }) => fsOps.move(src, dst, policy), { optional: ['policy'] });
ipc.register('fs', 'rename', { h: types.handle, name: types.name }, async ({ h, name }) => fsOps.rename(h, name));
ipc.register('fs', 'mkdir', { dir: types.handle, name: types.name }, async ({ dir, name }) => fsOps.mkdir(dir, name));
ipc.register('fs', 'trash', { h: types.arr(types.handle, 500) }, async ({ h }) => fsOps.trash(h));
ipc.register('fs', 'answer', { job: types.id, choice: types.enum('skip', 'overwrite', 'rename', 'cancel', 'yes'), all: types.bool },
  async ({ job, choice, all }) => jobs.answer(job, choice, all), { optional: ['all'] });

// viewer and open-with (WP-13): read / open / reveal / edit / copyPath, all by handle
const { createFileView } = require('./lib/fsview.js');
const codeExe = () => {                                              // paths.code from the single action registry, {full} filled in
  try {
    const menu = JSON.parse(require('fs').readFileSync(path.join(REPO_DIR, 'launcher', 'vrg-menu.json'), 'utf8'));
    const c = menu && menu.paths && menu.paths.code;
    return typeof c === 'string' ? c.replace(/\{full\}/g, path.resolve(FULL_DIR)) : '';
  } catch (e) { return ''; }
};
const fileView = createFileView({ fs: require('fs'), shell, clipboard, handles: fsHandles, roots: fsRoots, cloud: cloudattr, execFile: require('child_process').execFile, codePath: codeExe });
ipc.register('fs', 'read', { h: types.handle, max: types.int(1, 2 * 1024 * 1024), fetch: types.bool },
  async ({ h, max, fetch }) => fileView.read(h, { max, fetch }), { optional: ['max', 'fetch'] });
ipc.register('fs', 'open', { h: types.handle }, async ({ h }) => fileView.open(h));
ipc.register('fs', 'reveal', { h: types.handle }, async ({ h }) => fileView.reveal(h));
ipc.register('fs', 'edit', { h: types.handle }, async ({ h }) => fileView.edit(h));
ipc.register('fs', 'copyPath', { h: types.handle }, async ({ h }) => fileView.copyPath(h));

// terminals (WP-14): ConPTY sessions owned by main; the page names a profile id and a folder handle, nothing else
const ptyLib = require('./lib/pty.js');
let ptyMgr = null;
const termSessions = new Map();                                      // term id → { prof, abs }: what a saved workspace remembers (WP-34)
const termMgr = () => {
  if (ptyMgr) return ptyMgr;
  ptyMgr = ptyLib.createPty({
    profiles: require('./lib/claudeterm.js').withBinOverride(ptyLib.readProfiles(path.join(__dirname, '..', 'config', 'profiles.json')), process.env, s => R.expand(s)),
    expand: s => R.expand(s), env: process.env,
    spawn: ptyLib.nodePtySpawn(ptyLib.loadNodePty(path.join(FULL_DIR, 'tools', 'js-libs', 'node-pty'))),
    max: 40,                                                          // WP-48: the servers run here too (18 in the registry), next to the shells
    extraEnv: (id, p) => loginHook.envFor(id, p && p.id),               // A1 step 0: claude-a / -b get BROWSER = login-hook.cmd and the pipe
  });
  ptyMgr.on('data', m => ipc.emit(win, 'term', 'data', m));
  ptyMgr.on('exit', m => { termSessions.delete(m.term); loginHook.forget(m.term); login.termExit(m.term); ipc.emit(win, 'term', 'exit', m); });
  ptyMgr.on('title', m => ipc.emit(win, 'term', 'title', m));
  return ptyMgr;
};
const termAt = v => types.handle(v) || v === 'repo' || (typeof v === 'string' && /^line:[\w-]+$/.test(v));
const termId = v => typeof v === 'string' && /^t[0-9]{1,6}$/.test(v);
ipc.register('term', 'profiles', {}, async () => ({ profiles: termMgr().profiles() }));
ipc.register('term', 'open', { prof: types.id, at: termAt }, async ({ prof, at }) => {
  if (/^srv-/.test(prof)) return { ok: false, err: 'not-found', hu: 'Ismeretlen profil.' };   // WP-48: the server profiles are main's own
  const cwd = ptyLib.resolveAt(at, { handles: fsHandles, repo: path.resolve(REPO_DIR), lines: R.C ? R.C.data.lines : [] });
  if (!cwd) return { ok: false, err: 'not-found', hu: 'Nincs ilyen mappa.' };
  const r = termMgr().open(prof, cwd);
  if (r.term) termSessions.set(r.term, { prof, abs: cwd });
  return r.term ? { term: r.term, title: r.title } : r;
}, { optional: ['at'] });
ipc.register('term', 'write', { term: termId, data: types.text(65536) }, async ({ term, data }) => { termMgr().write(term, data); return {}; });
ipc.register('term', 'resize', { term: termId, cols: types.int(2, 500), rows: types.int(2, 300) }, async ({ term, cols, rows }) => { termMgr().resize(term, cols, rows); return {}; });
ipc.register('term', 'kill', { term: termId }, async ({ term }) => { termMgr().kill(term); return {}; });
app.on('before-quit', () => { if (ptyMgr) ptyMgr.killAll(); });

// saved workspaces (WP-34): layout + terminals (profile, root id + folder names) + web tabs + stack cluster, optionally owned by a DevLog line.
// open() starts the terminals as new sessions and returns the data; the frame applies it. A `cont:<line>` act opens the line's workspace first
// (setting ws.openWithLine, default true; in settings.js KEYS since WP-35a, DESK-Q91 A).
const { createWorkspaces, LINE_RE } = require('./lib/workspaces.js');
const wsRoots = { get: id => { if (!fsRoots.list().length) fsRoots.load(); return fsRoots.get(id); }, rootOf: a => { if (!fsRoots.list().length) fsRoots.load(); return fsRoots.rootOf(a); } };
const wsLib = createWorkspaces({
  file: () => path.join(paths.userDir(), 'workspaces.json'), roots: wsRoots, getTree: () => currentTree().tree,
  terms: () => [...termSessions.values()],
  openTerm: (prof, abs) => { const r = termMgr().open(prof, abs); if (r.term) termSessions.set(r.term, { prof, abs }); return r; },
  defaultDir: () => path.resolve(REPO_DIR),
});
const wsLine = v => typeof v === 'string' && LINE_RE.test(v);
ipc.register('layout', 'workspaces', {}, async () => ({ workspaces: wsLib.list() }));
ipc.register('layout', 'saveWorkspace', { name: types.text(60), line: wsLine }, async ({ name, line }) => wsLib.save(name, line), { optional: ['line'] });
ipc.register('layout', 'openWorkspace', { id: types.id }, async ({ id }) => {
  const r = wsLib.open(id);
  if (r.ok) { try { settings.set('layout.tree', r.tree); } catch (e) {} }
  return r;
});
const wsOpenWithLine = () => { try { return settings.get('ws.openWithLine') !== false; } catch (e) { return true; } };
async function runActWithWorkspace(id) {
  const m = /^cont:([\w-]+)$/.exec(String(id));
  const w = m && wsOpenWithLine() ? wsLib.forLine(m[1]) : null;
  if (w && win && !win.isDestroyed()) {
    const r = wsLib.open(w.id);
    if (r.ok) { try { settings.set('layout.tree', r.tree); } catch (e) {} ipc.emit(win, 'layout', 'workspace', r); }
  }
  return acts.runAct(id);
}

// web views (WP-17): isolated tabs; the page names a URL or a view id, main does the rest. Downloads land in the `downloads` root after a yes.
const { createWebHost } = require('./lib/web.js');
const testDownloads = path.join(TMP, 'desk-test-downloads');                      // the selftest never writes into the real Downloads
if (SELFTEST) { try { require('fs').rmSync(testDownloads, { recursive: true, force: true }); require('fs').mkdirSync(testDownloads, { recursive: true }); } catch (e) {} }
// selection menu (WP-19): a feature that is not built stays false, so its item shows greyed with "(később)"
const { createSelMenu } = require('./lib/selmenu.js');
const selMenu = createSelMenu({
  Menu, clipboard, emit: (type, data) => ipc.emit(win, 'sel', type, data),
  features: () => ({ 'web.open': true, 'search.inner': true, 'chat.start': true, 'note.save': true, ctx: true }),   // all built (WP-20, 24, 25, 22); DESK-Q54/56/62 A
});
const webHost = createWebHost({
  onSelection: o => selMenu.popup({ ...o, window: win }),
  getViews: () => views, getSession: p => session.fromPartition(p), settings, jobs,
  emit: (type, data) => ipc.emit(win, 'web', type, data),
  downloadsDir: () => {
    if (SELFTEST) return testDownloads;
    fsRoots.load();
    const r = fsRoots.get('downloads');
    return r ? r.real : null;
  },
  tmpDir: path.join(TMP, SELFTEST ? 'desk-test-dlpart' : 'dl-part'), log,
});
const webSweep = setInterval(() => webHost.sweep(), 60000);
webSweep.unref();
app.on('certificate-error', webHost.certError);

// in-shell sign-in (Atelier A1 step 0, lib/login.js): a Claude terminal's BROWSER hook (login-hook.cmd) hands the sign-in URL over a named
// pipe; it opens as a web tab over that terminal (event term.login) and closes when the sign-in reaches Claude's callback. The system
// browser is the fallback only (the tab never placed, refused, failed, or the user's choice). The selftest never opens a browser.
const loginLib = require('./lib/login.js');
const loginTest = { externals: [], origins: [] };                                 // selftest only: a stand-in sign-in origin, the would-be opens
const login = loginLib.createLogin({
  web: webHost, emit: (type, d) => ipc.emit(win, 'term', type, d), log, extraOrigins: () => (SELFTEST ? loginTest.origins : []),
  openExternal: url => { if (SELFTEST) { loginTest.externals.push(url); return; } if (types.url(url)) shell.openExternal(url).catch(() => {}); },
});
webHost.on((type, d) => login.onWeb(type, d));
const loginHook = loginLib.createLoginHook({
  net: require('net'), cmd: path.join(__dirname, 'login-hook.cmd'),
  pipe: '\\\\.\\pipe\\vrg-asztal-login-' + process.pid + '-' + require('crypto').randomBytes(6).toString('hex'),
  rand: () => require('crypto').randomBytes(16).toString('hex'), log,
  onUrl: (term, url) => login.handle(term, url),
});
loginHook.listen();
app.on('will-quit', () => loginHook.close());
ipc.register('term', 'loginCancel', { term: termId }, async ({ term }) => (login.cancel(term) ? {} : { ok: false, err: 'not-found', hu: 'Nincs folyamatban bejelentkezés.' }));
ipc.register('term', 'loginExternal', { term: termId }, async ({ term }) => (login.external(term) ? {} : { ok: false, err: 'not-found', hu: 'Nincs folyamatban bejelentkezés.' }));

// browser (WP-18): omnibox, find, zoom, bookmarks, history. The page sends words, ids and view ids; main turns them into URLs (lib/search.js).
const search = require('./lib/search.js');
const { createBookmarks } = require('./lib/bookmarks.js');
const webBm = createBookmarks({ file: () => path.join(paths.userDir(), 'web.json'), days: () => settings.get('web.history.days') });
// the VRG Böngésző's door to these links (T1, BRW-Q01): vrg-app://browser/__vrg/links, answered in the vrg-app handler below;
// the inbox Browser/serve.js leaves beside web.json is absorbed there and every 30 s while the Asztal runs
// T5: /__vrg/claude makes a context pack of the app's text and the frame opens the chat pane with it (ctxLib is made further down)
const appLinks = require('./lib/applinks.js').createAppLinks({ bookmarks: webBm, toClaude: (title, text) => {
  const r = ctxLib.packText(title, text);
  if (r.ok && win && !win.isDestroyed()) { ipc.emit(win, 'browser', 'claude', { packId: r.packId }); if (win.isMinimized()) win.restore(); win.focus(); }
  return r;
} });
setInterval(() => { try { webBm.absorb(); } catch (e) { log('links inbox', e.message); } }, 30000).unref();
const readJsonList = f => { try { const j = JSON.parse(require('fs').readFileSync(path.join(__dirname, '..', 'config', f), 'utf8')); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
const webServers = () => (R.C && R.C.menu && R.C.menu.servers) || [];
const NO_TARGET = { ok: false, err: 'not-found', hu: 'Nincs ilyen cél.' };
// open() targets: an http(s) URL, srv:<id>, web:<id> (config/web.json), srch:<id>:<words> (config/search.json), omni:<omnibox text>
const isTarget = v => typeof v === 'string' && v.length <= 4200 && (types.url(v) || /^(srv|web):[a-z0-9_-]{1,40}$/i.test(v) || /^srch:[a-z0-9_-]{1,40}:[\s\S]{0,2000}$/i.test(v) || /^omni:[\s\S]{1,4096}$/.test(v));
function targetUrl(target) {
  let m;
  if (types.url(target)) return target;
  if ((m = /^srv:([a-z0-9_-]+)$/i.exec(target))) { const s = R.server(m[1]); return s ? R.serverUrl(s) : ''; }
  if ((m = /^web:([a-z0-9_-]+)$/i.exec(target))) { const p = readJsonList('web.json').find(x => x && x.id === m[1]); return p && types.url(p.url) ? p.url : ''; }
  if ((m = /^srch:([a-z0-9_-]+):([\s\S]*)$/i.exec(target))) return search.providerUrl(m[1], m[2]);
  if (target.startsWith('omni:')) return search.decide(target.slice(5), { servers: webServers() }).url;
  return '';
}
const webOps = {
  open: target => { const url = targetUrl(target); return url ? webHost.open({ url }) : { ...NO_TARGET }; },
  go: (view, input) => {                                                   // T2: bangs, Tiszta link, Linkellenőr (search.decide)
    const d = search.decide(input, { servers: webServers() });
    return d.url ? webHost.go(view, d.url) : { ok: false, err: 'bad-request', hu: d.hu || 'Üres cím.' };
  },
  find: (view, q, dir) => webHost.find(view, q, dir),
  zoom: (view, z) => webHost.zoom(view, z),
  external: view => webHost.external(view, u => shell.openExternal(u)),
  bookmarks: () => ({ bookmarks: webBm.list() }),
  bookmark: view => { const s = webHost.state(view); return s ? webBm.toggle(s.url, s.title) : { ok: false, err: 'not-found', hu: 'Nincs ilyen lap.' }; },
  history: q => ({ history: webBm.history(q) }),
  clearHistory: () => { webBm.clear(); return {}; },
  servers: () => ({
    servers: webServers().map(s => ({ id: s.id, name: s.name, port: s.port })),
    presets: readJsonList('web.json').filter(p => p && typeof p.id === 'string').map(p => ({ id: p.id, hu: String(p.hu || p.id) })),
    providers: search.loadProviders().map(p => ({ id: p.id, hu: String(p.hu || p.id) })),
    groups: tabGroups.list(),                                                // the pane's tab groups (lib/tabgroups.js)
  }),
};
// a tab group (Dev Night, Delta): its servers started when down (deskServer, defined below), their URLs in order; the pane or the
// frame opens them as tabs. { urls, missed: [server ids that did not come up] }
const tabGroups = require('./lib/tabgroups.js');
async function groupUrls(id) {
  const urls = [], missed = [];
  for (const sid of tabGroups.resolve(id, x => !!R.server(x))) {
    const r = await deskServer(sid);
    if (r && r.url) urls.push(r.url); else missed.push(sid);
  }
  return { urls, missed };
}
webHost.on((type, d) => { if (type === 'state' && d && !d.loading && d.title !== 'Hiba' && webHost.webContents(d.view)) webBm.visit(d.url, d.title); });
app.on('before-quit', () => webBm.flush());
ipc.register('web', 'open', { target: isTarget, newTab: types.bool }, async ({ target }) => webOps.open(target), { optional: ['newTab'] });
ipc.register('web', 'go', { view: types.id, input: types.text(4096) }, async ({ view, input }) => webOps.go(view, input));
ipc.register('web', 'find', { view: types.id, q: types.text(200), dir: types.enum('next', 'prev') }, async ({ view, q, dir }) => webOps.find(view, q, dir), { optional: ['dir'] });
ipc.register('web', 'zoom', { view: types.id, z: v => (typeof v === 'number' && v >= 0.25 && v <= 5) || ['in', 'out', 'reset'].includes(v) }, async ({ view, z }) => webOps.zoom(view, z));
ipc.register('web', 'external', { view: types.id }, async ({ view }) => webOps.external(view));
ipc.register('web', 'bookmarks', {}, async () => webOps.bookmarks());
ipc.register('web', 'bookmark', { view: types.id }, async ({ view }) => webOps.bookmark(view));
ipc.register('web', 'history', { q: types.text(200) }, async ({ q }) => webOps.history(q), { optional: ['q'] });
ipc.register('web', 'clearHistory', {}, async () => webOps.clearHistory());
ipc.register('web', 'servers', {}, async () => webOps.servers());
ipc.register('web', 'group', { id: types.id }, async ({ id }) => groupUrls(id));
ipc.register('web', 'nav', { view: types.id, cmd: types.enum('back', 'fwd', 'reload', 'stop', 'home') }, async ({ view, cmd }) => webHost.nav(view, cmd));
ipc.register('web', 'close', { view: types.id }, async ({ view }) => webHost.close(view));
ipc.register('web', 'answer', { ask: types.id, allow: types.bool }, async ({ ask, allow }) => webHost.answer(ask, allow));

// selection menu (WP-19): the page sends the selected text and where it came from; main pops the native menu, the choice returns as event sel.pick.
// dryRun is a probe-only flag (selftest runs only): it returns the labels instead of popping the menu.
ipc.register('sel', 'menu', { text: types.text(65536), origin: types.enum('frame', 'term', 'file', 'chat'), dryRun: types.bool }, async ({ text, origin, dryRun }) => {
  if (dryRun === true && SELFTEST) { const t = selMenu.build(text, origin); return { template: t ? selMenu.labels(t) : null }; }
  return { shown: selMenu.popup({ text, origin, window: win }) };
}, { optional: ['dryRun'] });

// internal search (WP-20): the VRG Stack and the code index. The page sends words and a hit index; stack dir, repo and handles are main's.
const { createInnerSearch } = require('./lib/innersearch.js');
const nodeExe = () => { const n = path.join(FULL_DIR, 'tools', 'node', 'node.exe'); return require('fs').existsSync(n) ? n : 'node'; };
const innerSearch = createInnerSearch({
  execFile: require('child_process').execFile, node: nodeExe(), full: path.resolve(FULL_DIR), repo: path.resolve(REPO_DIR),
  issue: abs => { if (!fsRoots.list().length) fsRoots.load(); return fsHandles.issue(abs); },
  statusFile: path.join(FULL_DIR, 'notes', 'stack', 'out', 'STATUS.md'),
});
ipc.register('search', 'inner', { q: types.text(300), layers: types.text(20), budget: types.int(100, 4000), only: types.enum('code', 'stack') }, async ({ q, layers, budget, only }) => innerSearch.inner({ q, layers, budget, only }), { optional: ['layers', 'budget', 'only'] });
// quick bar (WP-30): route() decides, main executes what is main's (a palette command, a web URL it resolves itself); the rest goes back as { kind, text }
// for the page to open (search panel, chat, note dialog, palette). An empty input only returns the history.
const quickHistory = quickLib.createHistory({ file: path.join(paths.userDir(), 'quick.json') });
ipc.register('search', 'quick', { input: types.text(500) }, async ({ input }) => {
  const r = quickLib.route(input, { items: palette.index() });
  if (r.kind === 'none') return { kind: 'none', history: quickHistory.list() };
  quickHistory.add(input);
  const out = { kind: r.kind, text: r.text, history: quickHistory.list() };
  if (r.kind === 'command') { const c = await palette.run(r.target); return { ...out, ...(c && c.ok === false ? c : {}) }; }
  if (['google', 'ai', 'url', 'server'].includes(r.kind)) {
    const url = targetUrl(r.target);
    return url ? { ...out, url } : { ...NO_TARGET };
  }
  return out;
});
ipc.register('search', 'openHit', { kind: types.enum('code', 'doc'), i: types.int(0, 199) }, async ({ kind, i }) => innerSearch.openHit(i, kind));
ipc.register('search', 'node', { id: types.text(160) }, async ({ id }) => innerSearch.node(id));

// context packs (WP-22): stack-json.js writes the pack, main keeps packId → file, "send to Claude" opens an embedded Claude terminal (WP-16)
const { createCtx, validId: ctxId } = require('./lib/ctx.js');
const { createClaudeTerm } = require('./lib/claudeterm.js');
let claudeTerm = null;
const claudeTermGet = () => { if (!claudeTerm) claudeTerm = createClaudeTerm({ pty: termMgr(), emit: (ns, type, d) => ipc.emit(win, ns, type, d), env: process.env, expand: s => R.expand(s), log, repo: path.resolve(REPO_DIR) }); return claudeTerm; };
const claudeTermLazy = { open: o => claudeTermGet().open(o), resume: (account, session) => claudeTermGet().resume(account, session), show: (t, l) => claudeTermGet().show(t, l) };
// --open-claude <spec.json> (Atelier, 2026-12-16): start with a Claude session in the centre terminal of the session view. Off unless given.
// main reads the spec once; the frame asks for it when it has booted (layout.launch), so the session starts with a page to adopt it.
const launch = require('./lib/openclaude.js').createLaunch({
  claudeterm: claudeTermLazy, log,
  readFile: f => require('fs').readFileSync(f, 'utf8'),
  isDir: d => { try { return require('fs').statSync(d).isDirectory(); } catch (e) { return false; } },
});
if (!SELFTEST && argVal('--open-claude')) { const r = launch.load(path.resolve(argVal('--open-claude'))); if (!r.ok) log('open-claude', 'not started: ' + r.err); }
ipc.register('layout', 'launch', {}, async () => launch.take());
const ctxLib = createCtx({
  execFile: require('child_process').execFile, node: nodeExe(), stackDir: path.join(FULL_DIR, 'notes', 'stack'),
  paths, claudeterm: claudeTermLazy, repo: path.resolve(REPO_DIR),
});
const ctxIds = max => v => Array.isArray(v) && v.length >= 1 && v.length <= max && v.every(ctxId);
ipc.register('ctx', 'expand', { ids: ctxIds(50), layers: types.text(20), depth: types.int(1, 2) }, async ({ ids, layers, depth }) => ctxLib.expand(ids, layers, depth));
ipc.register('ctx', 'pack', { ids: ctxIds(80), budget: types.int(300, 20000), withL0: types.bool, withLines: types.bool, note: types.text(2000) },
  async ({ ids, budget, withL0, withLines, note }) => ctxLib.pack(ids, { budget, withL0, withLines, note }), { optional: ['withL0', 'withLines', 'note'] });
ipc.register('ctx', 'clusters', {}, async () => ctxLib.clusters());
ipc.register('ctx', 'saveCluster', { name: types.text(80), ids: ctxIds(80) }, async ({ name, ids }) => ctxLib.saveCluster(name, ids));
ipc.register('ctx', 'deleteCluster', { id: types.id }, async ({ id }) => ctxLib.deleteCluster(id));
ipc.register('ctx', 'sendToClaude', { packId: types.id, how: types.enum('term-A', 'term-B', 'chat') }, async ({ packId, how }) => ctxLib.sendToClaude(packId, how));

// chat engine (WP-23): headless `claude -p` stream-json; the prompt goes on stdin, the page gets deltas as events (chat.*)
const { createChat } = require('./lib/chat.js');
const chatLib = createChat({
  // the test binary (VRG_CLAUDE_BIN = a .js) runs through process.execPath = electron.exe: only then it needs ELECTRON_RUN_AS_NODE to behave as node (stdin works)
  spawn: (exe, args, o) => require('child_process').spawn(exe, args, exe === process.execPath ? { ...o, env: { ...o.env, ELECTRON_RUN_AS_NODE: '1' } } : o),
  execFile: require('child_process').execFile, env: process.env, repo: path.resolve(REPO_DIR),
  bin: () => R.C ? R.expand('{claude}') : '', claudeDirB: path.join(path.resolve(FULL_DIR), 'home', 'claude-account-b'), paths,
  emit: (type, data) => ipc.emit(win, 'chat', type.replace(/^chat\./, ''), data),
  packText: id => { const f = ctxLib.packFile(id); try { return f ? require('fs').readFileSync(f, 'utf8') : null; } catch (e) { return null; } },
  readFile: async h => {
    const r = await fileView.read(h, { max: 65536 });
    if (!r || r.kind !== 'text' || typeof r.text !== 'string') return null;
    const st = await fsView.stat(h);
    return { name: st && st.item && st.item.name, text: r.text };
  },
  keepText: () => { try { return settings.get('chat.keepText') === true; } catch (e) { return false; } },   // default off (DESK-Q60 A)
  log,
});
ipc.register('chat', 'start', {
  account: types.enum('A', 'B'), prompt: types.text(256 * 1024), tools: types.enum('read', 'none'),
  attach: types.obj({ text: types.text(64 * 1024), packId: types.id, file: types.handle }, { optional: ['text', 'packId', 'file'] }),
}, async p => chatLib.start(p), { optional: ['attach'] });
ipc.register('chat', 'follow', { chat: types.id, prompt: types.text(256 * 1024) }, async ({ chat, prompt }) => chatLib.follow(chat, prompt));
ipc.register('chat', 'stop', { chat: types.id }, async ({ chat }) => chatLib.stop(chat));
ipc.register('chat', 'list', {}, async () => chatLib.list());
ipc.register('chat', 'history', { chat: types.id }, async ({ chat }) => chatLib.history(chat));   // DESK-Q63 B
// "Folytatás terminálban" (WP-24): main looks the session up itself; the page only names the chat
ipc.register('chat', 'toTerminal', { chat: types.id }, async ({ chat }) => {
  const c = chatLib.list().chats.find(x => x.chat === chat);
  if (!c) return { ok: false, err: 'not-found', hu: 'Nincs ilyen beszélgetés.' };
  if (!c.session) return { ok: false, err: 'not-found', hu: 'A beszélgetés még nem folytatható.' };
  const r = claudeTermLazy.resume(c.account, c.session);
  return r && r.term ? { term: r.term } : (r || { ok: false, err: 'error', hu: 'A terminál nem indult el.' });
});
app.on('before-quit', () => chatLib.killAll());

// Munkamenetek (WP-50): the local Claude Code sessions of A (~/.claude) and B (<full>/home/claude-account-b), opened in an embedded Claude
// terminal (resume / fork / with Remote Control), the cloud picker (--teleport), the Munkavászon on one. The page names an account and a
// session id; main finds the transcript and its folder (lib/sessions.js).
const sessionsLib = require('./lib/sessions.js').createSessions({
  roots: () => require('./lib/sessions.js').rootsFrom(process.env, [{ account: 'A', dir: path.join(os.homedir(), '.claude') }, { account: 'B', dir: path.join(path.resolve(FULL_DIR), 'home', 'claude-account-b') }]),
  claudeterm: claudeTermLazy, server: (id, p) => deskServer(id, p), repo: path.resolve(REPO_DIR), log,
});
const sessAcc = types.enum('A', 'B');
const sessId = v => typeof v === 'string' && require('./lib/sessions.js').SESSION_RE.test(v);
ipc.register('sessions', 'list', {}, async () => sessionsLib.list());
ipc.register('sessions', 'resume', { account: sessAcc, session: sessId, fork: types.bool, remote: types.bool, stronger: types.bool },
  async p => { const r = sessionsLib.resume(p); return r && r.term ? { term: r.term } : r; }, { optional: ['fork', 'remote', 'stronger'] });
ipc.register('sessions', 'teleport', { account: sessAcc }, async p => { const r = sessionsLib.teleport(p); return r && r.term ? { term: r.term } : r; });
ipc.register('sessions', 'canvas', { account: sessAcc, session: sessId }, async p => sessionsLib.canvas(p));

// Munkamenet-figyelő (WP-63): the running sessions as cards in the Vezérlő's section 3 (SessionWatch/, standalone first). Cards carry no
// path; a permission prompt is answered only for a session running in one of our terminals (claudeterm's link table), by its number key.
const watchLib = require(path.join(path.resolve(REPO_DIR), 'SessionWatch', 'watch.js')).createWatch({
  roots: () => require('./lib/sessions.js').rootsFrom(process.env, [{ account: 'A', dir: path.join(os.homedir(), '.claude') }, { account: 'B', dir: path.join(path.resolve(FULL_DIR), 'home', 'claude-account-b') }]),
  terms: () => (claudeTerm ? claudeTerm.linked() : []), screen: t => (claudeTerm ? claudeTerm.screen(t) : ''), write: (t, b) => (claudeTerm ? claudeTerm.write(t, b) : false),
});
ipc.register('watch', 'cards', {}, async () => watchLib.cards());
ipc.register('watch', 'answer', { account: sessAcc, session: sessId, key: types.enum('1', '2', '3', '4', '5', '6', '7', '8', '9', 'esc') }, async p => watchLib.answer(p));

// Kokpit (WP-64): the agents and skills a dressed prompt may name — names and one-line descriptions only, never a path
const harnessLists = require(path.join(path.resolve(REPO_DIR), 'PromptHarness', 'lists.js'));
ipc.register('harness', 'lists', {}, async () => harnessLists.lists({ dirs: harnessLists.defaultDirs(path.resolve(REPO_DIR), os.homedir()) }));
// Kokpit Path view (WP-68): the hooks and the start mode a new session gets, from the settings files main can read — names only (no command,
// no path). The account's own settings apply everywhere; the repo's .claude settings only to a session started in the repo.
const kokpitEnv = require(path.join(path.resolve(REPO_DIR), 'PromptHarness', 'env.js'));
ipc.register('kokpit', 'env', { account: types.enum('A', 'B') }, async p => {
  const acc = [{ id: 'A', dir: path.join(os.homedir(), '.claude') }, { id: 'B', dir: path.join(path.resolve(FULL_DIR), 'home', 'claude-account-b') }];
  const dir = (acc.find(a => a.id === (p.account || 'A')) || acc[0]).dir;
  const proj = path.join(path.resolve(REPO_DIR), '.claude');
  return kokpitEnv.readEnv({ user: [path.join(dir, 'settings.json')], project: [path.join(proj, 'settings.json'), path.join(proj, 'settings.local.json')], accounts: acc, account: p.account || 'A' });
}, { optional: ['account'] });

// Vezérlő (WP-52): one prompt box → the Előszűrő (Prefilter/, offline) → a new Claude Code session with the dressed prompt. The page names
// attachment ids ('a<n>') that main issued from its own dialog, the recent list, a preset folder or a camera photo; never a path.
// An independent request starts in Full/home/claude-free (no CLAUDE.md there: no VRG context is loaded), a context request in the repo.
const gateLib = require('./lib/gate.js').createGate({
  prefilter: () => { try { return require(path.join(path.resolve(REPO_DIR), 'Prefilter', 'prefilter.js')); } catch (e) { return null; } },
  // "folytasd" = the most recent local session (its first prompt); a forced route = an evaluation label (Prefilter/.cache/eval)
  prior: () => { const s = sessionsLib.list().sessions[0]; return s && s.title ? { text: s.title, title: s.title } : null; },
  record: rec => { try { require(path.join(path.resolve(REPO_DIR), 'Prefilter', 'eval.js')).appendLabel(rec); } catch (e) {} },
  claudeterm: claudeTermLazy, repo: path.resolve(REPO_DIR), full: path.resolve(FULL_DIR), git: () => { try { return gitExe(); } catch (e) { return ''; } },
  freeDir: path.join(path.resolve(FULL_DIR), 'home', 'claude-free'), inboxDir: path.join(path.resolve(FULL_DIR), 'inbox', 'vezerlo'),
  pictures: (() => { try { return app.getPath('pictures'); } catch (e) { return undefined; } })(),
  folders: () => { try { return fsRoots.list().filter(r => r.abs).map(r => ({ id: r.id, hu: r.hu, abs: r.abs })); } catch (e) { return []; } },
  dialog: async opts => {
    if (SELFTEST) return [];
    const r = await require('electron').dialog.showOpenDialog(win, opts);
    return r.canceled ? [] : r.filePaths;
  },
  recentStore: { get: () => onSetting('gate.recent', []), set: v => settings.set('gate.recent', v) },
  log,
});
const gateIds = v => Array.isArray(v) && v.length <= 10 && v.every(x => typeof x === 'string' && /^a[0-9]{1,6}$/.test(x));
const gateMode = types.enum('auto', 'context', 'independent');
ipc.register('gate', 'analyze', { text: types.text(8000), attach: gateIds, mode: gateMode }, async p => gateLib.analyze(p), { optional: ['attach', 'mode'] });
ipc.register('gate', 'send', { text: types.text(8000), attach: gateIds, mode: gateMode, account: types.enum('A', 'B'), model: types.enum('haiku', 'sonnet', 'opus') },
  async p => { const r = gateLib.send(p); return r && r.term ? { term: r.term } : r; }, { optional: ['attach', 'mode', 'model'] });
ipc.register('gate', 'pick', { kind: types.enum('browse', 'gallery', 'folder'), root: types.id }, async p => gateLib.pick(p), { optional: ['root'] });
ipc.register('gate', 'recent', {}, async () => gateLib.recent());
ipc.register('gate', 'folders', {}, async () => gateLib.folders());
ipc.register('gate', 'photo', { data: types.text(12 * 1024 * 1024) }, async p => gateLib.photo(p));
// the frame's permissions (lib/frameperms.js): the microphone only while Diktálás is on, the camera once after Fotó / QR, nothing else
const framePerms = require('./lib/frameperms.js').createFramePerms({ settings, log });
ipc.register('gate', 'camera', {}, async () => framePerms.armCamera());

// Diktálás (WP-54): push-to-talk speech-to-text, offline (Voice/: whisper.cpp's whisper-server with the model resident, on 127.0.0.1).
// The page owns the microphone and sends 16 kHz PCM16 chunks of the session main issued; main sends partial / final text back to the
// frame only. The text fills our own text boxes; nothing is typed anywhere else, and no audio or transcript is written to disk.
const voiceLib = require('./lib/voice.js').createVoice({
  repo: path.resolve(REPO_DIR), full: path.resolve(FULL_DIR), settings, log,
  emit: (type, data) => ipc.emit(win, 'voice', type, data),
  spawn: (exe, args, o) => require('child_process').spawn(exe, args, o),
});
const voiceId = v => typeof v === 'string' && require('./lib/voice.js').SESSION_RE.test(v);
ipc.register('voice', 'status', {}, async () => voiceLib.status());
ipc.register('voice', 'enable', { on: types.bool }, async ({ on }) => voiceLib.enable(on));
ipc.register('voice', 'start', { mode: types.enum('dictate', 'command'), lang: types.enum('auto', 'hu', 'en') }, async p => voiceLib.start(p), { optional: ['lang'] });
ipc.register('voice', 'chunk', { id: voiceId, data: v => typeof v === 'string' && v.length <= 90000 && /^[A-Za-z0-9+/]*={0,2}$/.test(v) }, async p => voiceLib.chunk(p));
ipc.register('voice', 'stop', { id: voiceId }, async p => voiceLib.stop(p));
ipc.register('voice', 'cancel', { id: voiceId }, async p => voiceLib.cancel(p));
app.on('before-quit', () => { voiceLib.close().catch(() => {}); });
setTimeout(() => { if (onSetting('voice.enabled', false) === true && !SELFTEST) voiceLib.warm().catch(() => {}); }, 4000);   // the model loads once, in the background

// Szem és hang (WP-56, WP-57): the Parancs-héj reads the screen (read-only: UI Automation, OCR as the fallback, redacted, an allow / deny
// policy) and says its short answer aloud (offline TTS). Both are off by default (screen.enabled, speak.enabled). The global push-to-talk
// key (voice.global, voice.globalKey) works while another program is in front: press = listen, press again (or 8 s) = stop; the window
// in front is read at the moment of the press (the glance), and the answer shows in a small always-on-top window (lib/hudwin.js).
const POWERSHELL = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe') : 'pwsh';
const voiceToolDir = (...p) => path.join(path.resolve(FULL_DIR), 'tools', 'voice', ...p);
// the client job folders (<Full>/jobs/*) as title rules: a window showing one of them is never read (Voice/screen jobTitleRules).
// Listed again at most every 5 minutes; the names stay in memory only.
let jobTitlesAt = 0, jobTitlesList = [];
function jobTitles() {
  if (Date.now() - jobTitlesAt < 300000) return jobTitlesList;
  jobTitlesAt = Date.now();
  try {
    const names = require('fs').readdirSync(path.join(path.resolve(FULL_DIR), 'jobs'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
    jobTitlesList = require(path.join(path.resolve(REPO_DIR), 'Voice', 'screen', 'screen.js')).jobTitleRules(names);
  } catch (e) { jobTitlesList = []; }
  return jobTitlesList;
}
const eyesLib = require('./lib/eyes.js').createEyes({
  loadScreen: () => require(path.join(path.resolve(REPO_DIR), 'Voice', 'screen', 'screen.js')),
  enabled: () => onSetting('screen.enabled', false) === true && !SELFTEST,
  opts: () => ({
    spawn: (exe, args, o) => require('child_process').spawn(exe, args, { windowsHide: true, ...o }), powershell: POWERSHELL, log,
    policy: () => ({ allow: onSetting('screen.allow', []), deny: onSetting('screen.deny', []), denyTitles: [...onSetting('screen.denyTitles', []), ...jobTitles()], redact: true }),
    ownPids: () => { try { return app.getAppMetrics().map(m => m.pid).concat(process.pid); } catch (e) { return [process.pid]; } },
    capture: async () => {
      // the display under the cursor, in memory only (never written to disk)
      const { desktopCapturer } = require('electron');
      const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
      const size = { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) };
      const srcs = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size });
      const src = srcs.find(s => String(s.display_id) === String(d.id)) || srcs[0];
      return src ? { png: src.thumbnail.toPNG(), width: size.width, height: size.height } : null;
    },
    ocr: (() => { try { return require(path.join(path.resolve(REPO_DIR), 'Voice', 'screen', 'ocr.js')).createOcr({ engine: 'tesseract-js', langs: ['hun', 'eng'], dataDir: voiceToolDir('tessdata') }); } catch (e) { return null; } })(),
  }),
  log,
});
// Kör (Circle to Search / Circle to Text): the hotkey (keymap.json "circle", default Ctrl+Alt+C) freezes the display under the cursor,
// the circled part is read by the offline OCR, copied to the clipboard and kept as a clip in <user>/circle/clips.json (vrg-circle-clips v1)
let circleOcr = null;
const circleLib = circleMod.createCircle({
  BrowserWindow, ipcMain, screen, clipboard, ClipboardItem: require('electron').ClipboardItem, nativeImage, shell, dialog: require('electron').dialog, log,
  page: path.join(__dirname, '..', 'page', 'circle.html'), preload: path.join(__dirname, 'circle-preload.js'),
  store: circleMod.createClipStore({ file: path.join(SELFTEST ? path.join(TMP, 'desk-test-circle') : paths.userDir(), 'circle', 'clips.json') }),
  engine: () => onSetting('circle.engine', 'google'),
  capture: async d => {                                                    // the display, in memory only (never written to disk)
    const { desktopCapturer } = require('electron');
    const size = { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) };
    const srcs = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size });
    const src = srcs.find(s => String(s.display_id) === String(d.id)) || srcs[0];
    return src ? { png: src.thumbnail.toPNG(), width: size.width, height: size.height } : null;
  },
  get ocr() {
    if (!circleOcr) { try { circleOcr = require(path.join(path.resolve(REPO_DIR), 'Voice', 'screen', 'ocr.js')).createOcr({ engine: 'tesseract-js', langs: ['hun', 'eng'], dataDir: voiceToolDir('tessdata') }); } catch (e) { circleOcr = null; } }
    return circleOcr;
  },
});
const circleKey = () => {
  try { const k = JSON.parse(require('fs').readFileSync(path.join(__dirname, '..', 'config', 'keymap.json'), 'utf8')).circle; if (typeof k === 'string' && /^(?:(?:Control|Ctrl|Alt|Shift)\+)+[A-Za-z0-9]$/.test(k)) return k; } catch (e) {}
  return 'Control+Alt+C';
};
const speakLib = require('./lib/speak.js').createSpeak({
  loadTts: () => require(path.join(path.resolve(REPO_DIR), 'Voice', 'tts', 'tts.js')),
  enabled: () => onSetting('speak.enabled', false) === true,
  engine: () => onSetting('speak.engine', 'sherpa'),
  opts: () => {
    // the layout Voice/tts/fetch-tts.js writes: <Full>\tools\voice\tts\{node (the sherpa-onnx-node addon), <voice dirs>}
    const dirs = { models: voiceToolDir('tts'), node: voiceToolDir('tts', 'node') };
    let loadAddon = () => null;
    try { loadAddon = require(path.join(path.resolve(REPO_DIR), 'Voice', 'tts', 'tts.js')).addonLoader(dirs); } catch (e) {}
    return { dirs, powershell: POWERSHELL, log, loadAddon, spawn: (exe, args, o) => require('child_process').spawn(exe, args, { windowsHide: true, ...o }) };
  },
  log,
});
const hudWin = require('./lib/hudwin.js').createHudWin({ BrowserWindow, screen, file: path.join(__dirname, '..', 'page', 'hud.html'), preload: path.join(__dirname, 'hud-preload.js'), log });
const HUD_STATES = ['listen', 'busy', 'result', 'error', 'speak', 'acting'];
ipc.register('screen', 'describe', { what: types.enum('focused', 'windows', 'error', 'read') }, async p => eyesLib.describe(p));
ipc.register('screen', 'status', {}, async () => eyesLib.status());
ipc.register('speak', 'say', { text: types.text(600), lang: types.enum('auto', 'hu', 'en') }, async p => speakLib.say(p), { optional: ['lang'] });
ipc.register('speak', 'stop', {}, async () => speakLib.stop());
ipc.register('speak', 'status', {}, async () => speakLib.status());
// the overlay's answer outside the window: shown only while the VRG Asztal is not the window in front
ipc.register('hud', 'show', { state: types.enum(...HUD_STATES), say: types.text(200), detail: types.text(400) }, async p => {
  if (SELFTEST || (win && !win.isDestroyed() && win.isFocused() && win.isVisible())) { hudWin.hide(); return { ok: true, shown: false }; }
  return { ok: true, shown: await hudWin.show(p) };
}, { optional: ['detail'] });
// Kéz (WP-58): controlled actions in OTHER programs through UI Automation (Voice/hands: click / toggle / select / expand / scroll / switch
// window / window state) — never text entry into another program (the Founder's rule), never the Asztal's own windows, never elevated or
// denied windows. Dev level and above only (checked here, not in the page); every plan has a risk class from Voice/hands/rules.json; the
// page asks "igen" for confirm-class plans; blocked plans are refused. Kill switch: the global voice key while an action runs, or "állj".
// Hangazonosítás (WP-59): the speaker check over the last command's audio (main keeps it in memory: voiceLib.takeAudio); the voiceprint is
// encrypted with safeStorage (lib/secrets.js). A match only replaces the spoken "igen" for confirm-class actions at the Dev level.
const handsMod = () => require(path.join(path.resolve(REPO_DIR), 'Voice', 'hands', 'hands.js'));
let handsInst = null;
const handsLib = () => {
  if (handsInst) return handsInst;
  try {
    handsInst = handsMod().createHands({
      spawn: (exe, args, o) => require('child_process').spawn(exe, args, { windowsHide: true, ...o }), powershell: POWERSHELL, log,
      policy: () => ({ allow: onSetting('screen.allow', []), deny: onSetting('screen.deny', []), denyTitles: onSetting('screen.denyTitles', []) }),
      ownPids: () => { try { return app.getAppMetrics().map(m => m.pid).concat(process.pid); } catch (e) { return [process.pid]; } },
      now: () => Date.now(),
      // the action log on disk: one JSON line per action, names only (Voice/hands never passes screen text here)
      append: line => { try { const f = path.join(paths.logs(), 'hands.jsonl'); require('fs').mkdirSync(path.dirname(f), { recursive: true }); require('fs').appendFileSync(f, (typeof line === 'string' ? line : JSON.stringify(line)).replace(/\n+$/, '') + '\n'); } catch (e) {} },
    });
  } catch (e) { log('hands', 'load failed', e && e.message); handsInst = null; }
  return handsInst;
};
const HANDS_OFF = { ok: false, err: 'disabled', hu: 'A műveletek ki vannak kapcsolva (Beállítás: hands.enabled).' };
const handsGate = () => {
  if (SELFTEST || onSetting('hands.enabled', false) !== true) return HANDS_OFF;
  if (!['dev', 'all'].includes(onSetting('desk.level', 'user'))) return { ok: false, err: 'level', hu: 'Ehhez fejlesztői szint kell.' };
  return handsLib() ? null : { ok: false, err: 'unavailable', hu: 'A művelet-modul nem érhető el (Voice/hands).' };
};
let handsBusy = false;
ipc.register('hands', 'plan', {
  verb: types.enum('invoke', 'toggle', 'select', 'expand', 'collapse', 'scroll', 'focus-window', 'window'), target: types.text(80),
  role: types.enum('button', 'checkbox', 'tab', 'menuitem', 'link', 'listitem', 'window'), arg: types.enum('down', 'up', 'page-down', 'page-up', 'top', 'bottom', 'minimize', 'maximize', 'restore', 'close'), window: types.text(80),
}, async p => { const g = handsGate(); return g || handsLib().plan(p); }, { optional: ['target', 'role', 'arg', 'window'] });
ipc.register('hands', 'act', { id: types.id }, async ({ id }) => {
  const g = handsGate(); if (g) return g;
  handsBusy = true;
  try { return await handsLib().act(id); } finally { handsBusy = false; }
});
ipc.register('hands', 'stop', {}, async () => { if (handsInst) handsInst.stop(); handsBusy = false; return { ok: true }; });
ipc.register('hands', 'log', {}, async () => ({ ok: true, log: handsInst ? handsInst.log() : [] }));
const identityLib = (() => {
  let inst = null;
  return () => {
    if (inst) return inst;
    try {
      const dirs = { models: voiceToolDir('tts'), node: voiceToolDir('tts', 'node') };
      const T = require(path.join(path.resolve(REPO_DIR), 'Voice', 'tts', 'tts.js'));
      const I = require(path.join(path.resolve(REPO_DIR), 'Voice', 'identity', 'identity.js'));
      const dir = voiceToolDir('identity');
      // the active model is the one Voice/identity/fetch-identity.js named in installed.json (two may be fetched)
      let model = '';
      try { const inst = JSON.parse(require('fs').readFileSync(path.join(dir, 'installed.json'), 'utf8')); if (inst && typeof inst.model === 'string' && !/[\\/]|\.\./.test(inst.model)) model = path.join(dir, inst.model); } catch (e) {}
      inst = I.createIdentity({
        loadAddon: T.addonLoader(dirs), modelPath: model, log,
        store: { get: () => { const v = secrets.get('voice.identity'); return v ? Buffer.from(v, 'base64') : null; }, set: b => { if (b) secrets.put('voice.identity', Buffer.from(b).toString('base64')); else secrets.del('voice.identity'); } },
      });
    } catch (e) { log('identity', 'load failed', e && e.message); inst = null; }
    return inst;
  };
})();
const ID_NONE = { ok: false, err: 'unavailable', hu: 'A hangazonosítás nem érhető el (Voice/identity).' };
const NO_AUDIO = { ok: false, err: 'no-audio', hu: 'Nincs friss hangfelvétel: mondd újra a gomb nyomva tartásával.' };
ipc.register('identity', 'status', {}, async () => { const I = identityLib(); return I ? { ...(await I.status()), enabled: onSetting('identity.enabled', false) === true } : ID_NONE; });
ipc.register('identity', 'enroll', {}, async () => { const I = identityLib(); if (!I) return ID_NONE; const a = voiceLib.takeAudio(); return a ? I.enroll(a) : NO_AUDIO; });
ipc.register('identity', 'verify', {}, async () => {
  if (onSetting('identity.enabled', false) !== true) return { ok: false, err: 'disabled', hu: 'A hangazonosítás ki van kapcsolva (Beállítás: identity.enabled).' };
  const I = identityLib(); if (!I) return ID_NONE;
  const a = voiceLib.takeAudio(); return a ? I.verify(a) : NO_AUDIO;
});
ipc.register('identity', 'reset', {}, async () => { const I = identityLib(); if (!I) return ID_NONE; I.reset(); return { ok: true }; });

let globalVoice = { on: false, timer: null };
function globalVoiceKey() {
  if (handsBusy && handsInst) { handsInst.stop(); handsBusy = false; ipc.emit(win, 'hands', 'stopped', {}); hudWin.show({ state: 'error', say: 'Leállítva.' }); return; }   // WP-58: the kill switch
  if (globalVoice.on) {                                                   // the second press: stop
    clearTimeout(globalVoice.timer); globalVoice.on = false;
    ipc.emit(win, 'voice', 'global', { phase: 'stop' });
    return;
  }
  globalVoice.on = true;
  ipc.emit(win, 'voice', 'global', { phase: 'start' });                   // the page starts recording at once (the mic is warm)
  eyesLib.glance();                                                       // and the window in front is read in parallel
  if (!(win && win.isFocused())) hudWin.show({ state: 'listen', say: 'Hallgatlak…' });
  globalVoice.timer = setTimeout(() => { if (globalVoice.on) globalVoiceKey(); }, 8000);
}
function registerGlobalVoice() {
  if (SELFTEST || onSetting('voice.global', false) !== true || onSetting('voice.enabled', false) !== true) return;
  const key = onSetting('voice.globalKey', 'Control+Alt+V');
  let ok = false;
  try { ok = globalShortcut.register(key, globalVoiceKey); } catch (e) {}
  if (!ok) audit.write({ ch: 'app.hotkey', ok: false, err: 'taken', key });
}
app.on('before-quit', () => { eyesLib.close(); speakLib.close(); hudWin.destroy(); if (handsInst) handsInst.close(); circleLib.destroy(); if (circleOcr) circleOcr.close(); });
setTimeout(() => { if (onSetting('speak.enabled', false) === true && !SELFTEST) speakLib.warm(['hu', 'en']).catch(() => {}); }, 6000);   // the voices load once (0.5–0.9 s each), in the background

// dev notes (WP-25): the Divergence outbox through `tools/divergence.js jot`; the page names a topic, a title, a text and a source label, never a path
const { createNotes, TOPIC_RE: NOTE_TOPIC } = require('./lib/notes.js');
const notesLib = createNotes({ execFile: require('child_process').execFile, node: nodeExe(), repo: path.resolve(REPO_DIR) });
ipc.register('note', 'topics', {}, async () => ({ ok: true, ...notesLib.topics() }));
ipc.register('note', 'save', {
  topic: v => typeof v === 'string' && NOTE_TOPIC.test(v), title: types.text(120), text: types.text(64 * 1024),
  source: types.obj({ kind: types.enum('url', 'file', 'node', 'term', 'chat'), ref: types.text(500) }),
}, async p => notesLib.save(p), { optional: ['source'] });

// git panel (WP-31, DESK-Q11 A): status / branches / commit / guarded push. The page names a repo id and file indexes of the last status reply, never a path.
// A push that needs credentials runs in an embedded `cmd` terminal (WP-15) so Git Credential Manager's own prompt shows; the panel never sees credentials.
const gitExe = () => {                                                            // paths.git from the single action registry, {full} filled in
  try {
    const g = JSON.parse(require('fs').readFileSync(path.join(REPO_DIR, 'launcher', 'vrg-menu.json'), 'utf8')).paths.git;
    const f = typeof g === 'string' ? g.replace(/\{full\}/g, path.resolve(FULL_DIR)) : '';
    return f && require('fs').existsSync(f) ? f : 'git';
  } catch (e) { return 'git'; }
};
const gitLib = require('./lib/git.js').createGit({
  execFile: require('child_process').execFile, git: gitExe(), node: nodeExe(), anonymiseJs: path.join(path.resolve(REPO_DIR), 'tools', 'anonymise.js'),
  // DESK-Q87 C: the gitignored map lives in the main checkout; a worktree (this one, wt-desktop-os) has none of its own. No map anywhere → every push refused.
  anonymiseMap: () => [path.join(path.resolve(REPO_DIR), 'tools', 'anonymise.map.json'), path.join(FULL_DIR, 'Planner_VRG_U100', 'tools', 'anonymise.map.json')]
    .find(f => { try { return require('fs').statSync(f).isFile(); } catch (e) { return false; } }) || '',
  repos: () => ((R.C && R.C.menu && R.C.menu.repos) || []).filter(r => r && r.name && r.path).map(r => ({ name: r.name, path: R.expand(r.path) })),
  openTerm: (cwd, args) => {
    if (SELFTEST) return { ok: false, hu: 'A teszt nem nyit terminált.' };
    const t = termMgr().open('cmd', cwd);
    if (!t.term) return t;
    ipc.emit(win, 'layout', 'open', { kind: 'term', term: t.term, prof: 'cmd' });
    setTimeout(() => { try { termMgr().write(t.term, '"' + gitExe() + '" ' + args + '\r'); } catch (e) {} }, 1000);
    return { term: t.term };
  },
});
const gitRepo = types.id, gitIx = types.int(0, 9999);
ipc.register('git', 'repos', {}, async () => gitLib.repos());
ipc.register('git', 'status', { repo: gitRepo }, async ({ repo }) => gitLib.status(repo));
ipc.register('git', 'branches', { repo: gitRepo }, async ({ repo }) => gitLib.branches(repo));
ipc.register('git', 'worktrees', { repo: gitRepo }, async ({ repo }) => gitLib.worktrees(repo));
ipc.register('git', 'log', { repo: gitRepo, n: types.int(1, 200) }, async ({ repo, n }) => gitLib.log(repo, n));
ipc.register('git', 'diff', { repo: gitRepo, fileIx: gitIx, cached: types.bool }, async ({ repo, fileIx, cached }) => gitLib.diff(repo, fileIx, cached), { optional: ['cached'] });
ipc.register('git', 'branch', { repo: gitRepo, name: types.text(60), switch: types.bool }, async ({ repo, name, switch: sw }) => gitLib.branch(repo, name, sw), { optional: ['switch'] });
ipc.register('git', 'commit', { repo: gitRepo, fileIxs: types.arr(gitIx, 2000), msg: types.text(2000) }, async ({ repo, fileIxs, msg }) => gitLib.commit(repo, fileIxs, msg));
ipc.register('git', 'push', { repo: gitRepo, confirm: types.text(80) }, async ({ repo, confirm }) => gitLib.push(repo, confirm));

// mail (WP-27): Gmail over OAuth (PKCE, loopback, system browser) + the webmail presets. Tokens stay in secrets.bin; the page gets ids and bools.
const { createOAuth } = require('./lib/oauth.js');
const { createGmail } = require('./lib/gmail.js');
const { createMail, linkPolicy } = require('./lib/mail.js');
const { webPrefs } = require('./lib/views.js');
const mailProviders = require('./lib/oauth.js').loadProviders();                 // one object: the WP-28 probe points it at the mock
const oauthLib = createOAuth({
  secrets, audit, providers: mailProviders,
  opener: async url => { if (SELFTEST || !types.url(url)) throw new Error('no-browser'); await shell.openExternal(url); },   // the selftest never opens a browser
});
// DESK-Q73 B (WP-35a): the Posta pane cleans the message HTML with DOMPurify (lib/mailclean.js); the read view below has no script either way.
const mailTest = { loopback: false };                                             // selftest only: lets the read view load the mock's http://127.0.0.1 image
const mailLink = u => {                                                           // a click in the read view: http(s) → the browser pane, mailto → copy offer, rest refused
  const p = linkPolicy(u);
  ipc.emit(win, 'mail', 'link', p.action === 'web' ? { action: 'web', url: p.url } : p.offer ? { action: 'refuse', offer: p.offer, address: p.address, hu: p.hu } : { action: p.action });
};
const mailDownloads = () => {
  if (SELFTEST) return testDownloads;
  fsRoots.load();
  const r = fsRoots.get('downloads');
  return r ? r.real : null;
};
const mailLib = createMail({
  oauth: oauthLib, gmail: createGmail({ oauth: oauthLib, providers: mailProviders }), presets: () => readJsonList('web.json'),
  jobs, downloadsDir: mailDownloads, loopback: () => SELFTEST && mailTest.loopback,
  template: (() => { try { return require('fs').readFileSync(path.join(__dirname, '..', 'page', 'mailview.html'), 'utf8'); } catch (e) { return ''; } })(),
  readView: {
    show: (doc, o) => views.createMailView(doc, { onLink: mailLink, onSelection: text => selMenu.popup({ text, origin: 'web', ref: '', window: win }) }),
    hide: () => views.destroy('mailview'),
  },
});
ipc.register('mail', 'accounts', {}, async () => ({ accounts: mailLib.accounts() }));
ipc.register('mail', 'signIn', { acc: types.id }, async ({ acc }) => mailLib.signIn(acc));
ipc.register('mail', 'signOut', { acc: types.id }, async ({ acc }) => mailLib.signOut(acc));
ipc.register('mail', 'list', { acc: types.id, q: types.text(200), page: types.text(200) }, async ({ acc, q, page }) => mailLib.list(acc, q, page), { optional: ['q', 'page'] });
ipc.register('mail', 'get', { acc: types.id, msg: types.id }, async ({ acc, msg }) => {
  const r = await mailLib.get(acc, msg);
  return r.ok ? { ok: true, headers: r.headers, html: r.html, text: r.text, attachments: r.attachments.map(a => ({ att: a.att, name: a.name, size: a.size })) } : r;   // html as sent; the pane cleans it (DESK-Q73 B)
});
ipc.register('mail', 'saveAttachment', { acc: types.id, msg: types.id, att: types.id }, async ({ acc, msg, att }) => mailLib.saveAttachment(acc, msg, att));
ipc.register('mail', 'render', { acc: types.id, msg: types.id, images: types.bool, html: types.text(1500000) }, async ({ acc, msg, images, html }) => mailLib.render(acc, msg, images, html), { optional: ['html'] });
ipc.register('mail', 'closeView', {}, async () => mailLib.closeView());

// presets and feeds (WP-29): config/presets.json + <userDir>/presets.json; each run is a job, results are cached in the cache dir.
// An item's target (act id, web:/srv:/srch:, or the cached http(s) link) is resolved here; the page only sends a preset id and an item index.
const presetsMod = require('./lib/presets.js');
const readJsonFile = f => { try { return JSON.parse(require('fs').readFileSync(f, 'utf8')); } catch (e) { return null; } };
const presetsLib = presetsMod.createPresets({
  jobs, log,
  configFile: path.join(__dirname, '..', 'config', 'presets.json'),
  userFile: () => readJsonFile(path.join(paths.userDir(), 'presets.json')),
  cacheFile: () => path.join(paths.cache(), 'presets.json'),
  sources: {
    driftFile: path.join(FULL_DIR, 'notes', 'stack', 'out', 'DRIFT.md'),
    repoPath: name => { const r = ((R.C && R.C.menu && R.C.menu.repos) || []).find(x => x && x.name === name); return r ? R.expand(r.path) : ''; },
    ports: () => webServers().map(s => ({ id: s.id, name: s.name, port: s.port, up: !!ports.ports[s.port] })),
    lines: () => (R.C && R.C.data && R.C.data.lines) || [],
    mail: { accounts: () => mailLib.accounts(), list: (acc, q) => mailLib.list(acc, q) },
    // a page-watch that saw a change rings the phone (VRG Mobile Értesítések, M10) through the relay on this PC, as relay-notify.js
    // does; no relay running = no notice, the Hírek item stays. Never in a selftest.
    notify: n => {
      if (SELFTEST) return;
      const srv = ((R.C && R.C.menu && R.C.menu.servers) || []).find(x => x && x.id === 'gyro');
      const port = srv && Number.isInteger(srv.port) ? srv.port : 47291;
      const body = JSON.stringify({ title: String(n.title || '').slice(0, 120), text: String(n.text || '').slice(0, 500), level: n.level || 'info', link: n.link || null, from: 'VRG Böngésző' });
      const r = require('http').request({ host: '127.0.0.1', port, path: '/notify', method: 'POST', timeout: 3000,
        headers: { Host: 'localhost:' + port, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, res => res.resume());
      r.on('error', () => {}); r.on('timeout', () => r.destroy()); r.end(body);
    },
  },
});
presetsMod.bind(presetsLib);                                                      // the palette's pre:<id> items run through it
if (!SELFTEST) presetsLib.start();
ipc.register('feed', 'presets', {}, async () => presetsLib.list());
ipc.register('feed', 'run', { pre: types.id }, async ({ pre }) => presetsLib.run(pre));
ipc.register('feed', 'results', {}, async () => presetsLib.results());
ipc.register('feed', 'open', { pre: types.id, i: types.int(0, 199) }, async ({ pre, i }) => {
  const r = presetsLib.resolveOpen(pre, i);
  if (!r.ok) return r;
  if (isTarget(r.target)) return webOps.open(r.target);
  const c = await palette.run(r.target);
  return c && c.ok === false ? { ok: false, err: c.err || 'error', hu: c.hu } : { ok: true };
});
app.on('will-quit', () => presetsLib.stop());

// ------------------------------------------------------------ the VRG Asztal (Desktop unify U5–U7, WP-41 … WP-43)
// The catalog (launcher/vrg-catalog.json) says what exists; the page names a catalog id and main resolves it (lib/catalog.js resolve):
// a START act (an HTML app opens in-shell on vrg-app://), a server + path (started if down, then the browser pane), a pane kind,
// a primary view, a frame tool. Settings desk.* are per user; auth.enabled is read here, never set by the page.
const catalog = createCatalog({ file: path.join(REPO_DIR, 'launcher', 'vrg-catalog.json'), collect: () => R.C, kinds: layoutLib.KINDS });
const isFile = f => { try { return require('fs').statSync(f).isFile(); } catch (e) { return false; } };
const APP_ROOTS = [path.join(path.resolve(FULL_DIR), 'notes')];          // work folders whose pages may open in-shell too (the Thread Board, WP-46)
const appScheme = createAppScheme({ catalog, repo: path.resolve(REPO_DIR), expand: s => R.expand(s), isFile, realpath: p => require('fs').realpathSync.native(p), roots: APP_ROOTS });
const deskKeymap = () => { try { return JSON.parse(require('fs').readFileSync(path.join(__dirname, '..', 'config', 'keymap.json'), 'utf8')); } catch (e) { return {}; } };
const deskSetting = (k, def) => { try { return settings.get(k); } catch (e) { return def; } };
ipc.register('desktop', 'catalog', { level: types.enum('user', 'dev', 'all') }, async ({ level }) => {
  if (!catalog.raw().items.length) catalog.load();
  const lv = level || deskSetting('desk.level', 'user');
  return { level: lv, items: catalog.listFor(lv), groups: catalog.groups(), sections: catalog.sections(), errors: catalog.errors().length };
}, { optional: ['level'] });
ipc.register('desktop', 'state', {}, async () => ({
  level: deskSetting('desk.level', 'user'), view: deskSetting('desk.view', 'dashboard'), top: deskSetting('desk.top', null), dock: deskSetting('desk.dock', null),
  auth: deskSetting('auth.enabled', false) === true, toggle: deskLib.toggleSpec(deskKeymap()), start: DESK_START, look: deskSetting('ui.look', 'melyviz'),
}));
// Programok (WP-45): third-party programs from launcher/programs.json + the ServiceKit catalog, installed into Full\programs as jobs
// (kind 'program'). The page names program ids only; the level that gates an install is the saved desk.level, never the page's word.
// A selftest never downloads (its fetch refuses) and never starts a program (the runner is dry there).
const programs = require('./lib/programs.js').createPrograms({
  fs: require('fs'), execFile: require('child_process').execFile, jobs, log,
  net: SELFTEST ? { text: async () => { throw new Error('no downloads in a selftest'); }, save: async () => { throw new Error('no downloads in a selftest'); } } : undefined,
  file: path.join(REPO_DIR, 'launcher', 'programs.json'), expand: s => R.expand(s),
  fullPrograms: path.resolve(process.env.VRG_PROGRAMS || path.join(FULL_DIR, 'programs')),
  startExe: (name, exe, args, cwd) => run.startExe(name, exe, args, cwd), openUrl: u => run.openUrl(u),
});
const progReady = () => { if (!programs.all().length) programs.load(); };
const progId = v => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(v);
ipc.register('programs', 'list', { level: types.enum('user', 'dev', 'all') }, async ({ level }) => {
  progReady();
  return { level: level || deskSetting('desk.level', 'user'), programs: programs.list(level || deskSetting('desk.level', 'user')), errors: programs.errors().length };
}, { optional: ['level'] });
ipc.register('programs', 'install', { ids: types.arr(progId, 100) }, async ({ ids }) => { progReady(); return programs.install([...new Set(ids)], deskSetting('desk.level', 'user')); });
ipc.register('programs', 'launch', { id: progId }, async ({ id }) => { progReady(); return programs.launch(id); });
ipc.register('programs', 'page', { id: progId }, async ({ id }) => { progReady(); return programs.page(id); });
ipc.register('programs', 'folder', { id: progId }, async ({ id }) => {
  progReady();
  const f = programs.folder(id);
  if (!f) return { ok: false, err: 'not-installed', hu: 'Nincs telepítve.' };
  run.openPath(f);
  return { ok: true };
});

// Kedvencek (WP-70, docs/desktop/FAVORITES.md): <userDir>/favorites.json (vrg-favorites v1, lib/favorites.js). The page names refs only;
// export / import go through main's own dialogs (a selftest uses a fixed file in TMP). Every change → event fav.changed; the Rövidkódok
// card stars its words through vrg-app://powerwords/__vrg/fav (lib/favdoor.js, answered in the vrg-app handler below).
const favorites = require('./lib/favorites.js').createFavorites({ file: () => path.join(paths.userDir(), 'favorites.json'), kinds: layoutLib.KINDS });
const favChanged = () => ipc.emit(win, 'fav', 'changed', { items: favorites.list() });
const favDoor = require('./lib/favdoor.js').createFavDoor({ favorites, onChange: favChanged });
const favRef = v => require('./lib/favorites.js').okRef(v, layoutLib.KINDS);
const favLabel = types.text(200);
const favDo = r => { if (r && r.ok !== false && !r.already) favChanged(); return r; };
const FAV_TEST_FILE = path.join(TMP, 'desk-test-favorites-export.json');
ipc.register('fav', 'list', {}, async () => ({ items: favorites.list() }));
ipc.register('fav', 'toggle', { ref: favRef, label: favLabel }, async ({ ref, label }) => favDo(favorites.toggle(ref, label)), { optional: ['label'] });
ipc.register('fav', 'remove', { ref: favRef }, async ({ ref }) => favDo(favorites.remove(ref)));
ipc.register('fav', 'rename', { ref: favRef, label: favLabel }, async ({ ref, label }) => favDo(favorites.rename(ref, label)));
ipc.register('fav', 'move', { ref: favRef, to: types.int(0, 1000) }, async ({ ref, to }) => favDo(favorites.move(ref, to)));
ipc.register('fav', 'export', {}, async () => {
  let file = FAV_TEST_FILE;
  if (!SELFTEST) {
    const { dialog } = require('electron');
    const r = await dialog.showSaveDialog(win, { title: 'Kedvencek exportálása', defaultPath: 'vrg-kedvencek-' + new Date().toISOString().slice(0, 10) + '.json', filters: [{ name: 'VRG kedvencek', extensions: ['json'] }] });
    if (r.canceled || !r.filePath) return { ok: false, err: 'cancelled' };
    file = r.filePath;
  }
  require('fs').mkdirSync(path.dirname(file), { recursive: true });
  require('fs').writeFileSync(file, JSON.stringify(favorites.exportDoc(), null, 1));
  return { ok: true, count: favorites.list().length, file: path.basename(file) };
});
ipc.register('fav', 'import', {}, async () => {
  let file = FAV_TEST_FILE;
  if (!SELFTEST) {
    const { dialog } = require('electron');
    const r = await dialog.showOpenDialog(win, { title: 'Kedvencek behívása', properties: ['openFile'], filters: [{ name: 'VRG kedvencek', extensions: ['json'] }] });
    if (r.canceled || !r.filePaths || !r.filePaths.length) return { ok: false, err: 'cancelled' };
    file = r.filePaths[0];
  }
  let doc;
  try { if (require('fs').statSync(file).size > 1e6) throw new Error('size'); doc = JSON.parse(require('fs').readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); }
  catch (e) { return { ok: false, err: 'bad-format', hu: 'A fájl nem olvasható kedvencek-fájlként.' }; }
  const r = favorites.importDoc(doc);
  if (r.ok && r.added) favChanged();
  return r;
});

// Archívum (WP-47): the Artifact Archive, Archive/index.json + Archive/files/<id>.html (Archive/archive.js owns the format).
// list = the light fields for the Dashboard section; show = open the archive app at one entry (#<id>, or #<id>/open to run it);
// add = main asks for the page with its own file dialog (the page never names a path), copies it into Archive/files and indexes it.
const archiveLib = require(path.join(REPO_DIR, 'Archive', 'archive.js'));
const appHash = new Map();                                                       // app id → the #fragment its view opens at
const archId = v => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,47}$/.test(v);
const archDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
ipc.register('archive', 'list', {}, async () => {
  try { return { ok: true, ...archiveLib.list() }; } catch (e) { return { ok: false, err: 'read', hu: 'Az archívum nem olvasható: ' + e.message }; }
});
ipc.register('archive', 'show', { id: archId, run: types.bool }, async ({ id, run: go }) => {
  let ids;
  try { ids = archiveLib.read().items.map(i => i.id); } catch (e) { ids = []; }
  if (!ids.includes(id)) return { ok: false, err: 'not-found', hu: 'Nincs ilyen elem az archívumban.' };
  const frag = encodeURIComponent(id) + (go ? '/open' : '');
  const v = views.get('app:archive');
  if (v && !v.webContents.isDestroyed()) v.webContents.loadURL(appScheme.urlFor('archive') + '#' + frag).catch(() => {});
  else appHash.set('archive', frag);
  return { ok: true };
}, { optional: ['run'] });
ipc.register('archive', 'add', {
  meta: types.obj({ title: types.text(200), group: types.text(60), kind: types.enum(...archiveLib.KINDS), vrg: types.bool, url: types.text(120), created: archDate,
    summary: types.text(1000), purpose: types.text(600), context: types.arr(types.text(200), 6), tags: types.arr(types.text(40), 12) },
  { optional: ['title', 'group', 'kind', 'vrg', 'url', 'created', 'summary', 'purpose', 'context', 'tags'] }),
}, async ({ meta }) => {
  if (SELFTEST) return { ok: false, err: 'selftest', hu: 'Tesztben nincs fájlválasztó.' };
  const { dialog } = require('electron');
  const r = await dialog.showOpenDialog(win, { title: 'Oldal hozzáadása az archívumhoz', properties: ['openFile'], filters: [{ name: 'HTML', extensions: ['html', 'htm'] }] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, err: 'cancelled', hu: 'Megszakítva.' };
  const clean = Object.fromEntries(Object.entries(meta).filter(([, v]) => v !== '' && !(Array.isArray(v) && !v.length)));
  try {
    const it = archiveLib.add(r.filePaths[0], clean);
    log('archive add', it.id);
    return { ok: true, id: it.id, hu: 'Archiválva: ' + it.title };
  } catch (e) { return { ok: false, err: 'add', hu: String(e.message || e).replace(/^archive: /, '') }; }
}, { optional: [] });

// a registry server, started when it is down (never in a selftest), as the URL the browser pane opens
async function deskServer(id, urlPath) {
  const s = R.server(id);
  if (!s) return { ok: false, err: 'not-found', hu: 'Nincs ilyen szerver.' };
  const url = 'http://127.0.0.1:' + s.port + (urlPath || s.open || '/');
  if (!SELFTEST && !(await ports.up(s.port))) {
    const err = ports.startServer(s);
    if (err) return { ok: false, err: 'not-found', hu: err };
    let up = false;
    for (let i = 0; i < 20 && !up; i++) { await new Promise(r => setTimeout(r, 500)); up = await ports.up(s.port); }
    ports.pollPorts();
    if (!up) return { ok: false, err: 'error', hu: 'A szerver nem válaszol 10 mp alatt: ' + s.name };
  }
  return { do: 'web', url, server: s.id };
}
ipc.register('desktop', 'open', { id: types.id }, async ({ id }) => {
  if (!catalog.raw().items.length) catalog.load();
  const it = catalog.get(id);
  if (!it) return { ok: false, err: 'not-found', hu: 'Nincs ilyen elem a katalógusban.' };
  const r = catalog.resolve(id);
  if (!r) return { ok: false, err: 'not-found', hu: 'Ennek nincs mit megnyitni: ' + it.title.hu };
  if (r.do === 'act') {
    if (r.app) {
      const owner = catalog.appOwner(id);
      const t = owner && catalog.appTarget(owner, { repo: path.resolve(REPO_DIR), expand: s => R.expand(s), roots: APP_ROOTS });
      if (t && isFile(path.join(t.root || path.resolve(REPO_DIR), ...t.page.split('/')))) return { do: 'app', id: owner, title: catalog.get(owner).title.hu };
    }
    if (SELFTEST) return { do: 'done', result: { ok: true, hu: 'teszt: ' + r.act, plan: r.act } };   // the selftest never starts anything
    return { do: 'done', result: await runActWithWorkspace(r.act) };
  }
  if (r.do === 'web') return deskServer(r.server, new URL(r.url).pathname);
  return r;
});
ipc.register('desktop', 'server', { id: types.id }, async ({ id }) => deskServer(id));
// The VRG Facility (Facility/, an in-shell app): a room click is window.open('vrg-item:<x>'), and only that app's view passes it here.
// <x> is a catalog id (the page opens it as the Dashboard would: desktop.item), srv:<server id> (started if down, then the browser
// pane) or act:<START act> (a registry program, START → A); anything else is dropped. Never a path, never a URL.
async function facilityItem(x) {
  if (typeof x !== 'string' || x.length > 80) return;
  let m;
  if ((m = /^srv:([a-z0-9][a-z0-9-]{0,39})$/.exec(x))) {
    const r = await deskServer(m[1]);
    if (r && r.do === 'web') ipc.emit(win, 'desktop', 'link', { url: r.url });
    else log('facility: server', m[1], (r && r.hu) || 'failed');
    return;
  }
  if ((m = /^act:(s:[A-Z0-9]\/[A-Z0-9])$/.exec(x))) {
    if (R.C && R.C.startActs && R.C.startActs[m[1]] && !SELFTEST) await runActWithWorkspace(m[1]);
    return;
  }
  if (!catalog.raw().items.length) catalog.load();
  if (/^[\w.:-]{1,80}$/.test(x) && catalog.get(x)) ipc.emit(win, 'desktop', 'item', { id: x });
}
// the Munkák row's map pin: VRG Térkép at that job (?job=CODE; the map's own switches decide whether the job layer shows)
ipc.register('desktop', 'mapJob', { code: types.text(8) }, async ({ code }) => (/^[A-Z]{1,3}\d{1,3}$/.test(code)
  ? deskServer('terkep', '/?job=' + code) : { ok: false, err: 'bad-arg', hu: 'Érvénytelen munkakód.' }));
// WP-48: the console of a server the shell runs (a term pane that keeps the server alive when closed), stop, and the list
ipc.register('desktop', 'serverConsole', { id: types.id }, async ({ id }) => srvHost.console(id));
ipc.register('desktop', 'serverStop', { id: types.id }, async ({ id }) => { const r = srvHost.stop(id); setTimeout(() => ports.pollPorts(), 800); return r; });
ipc.register('desktop', 'serverList', {}, async () => ({ servers: srvHost.list() }));
// Fényjel R4 (shared/fenyjel/DESIGN.md §7.3): the home's console column. serverStart starts a registry server without opening its
// page (the column's switch; the row itself still opens the page); sys is this PC's CPU, memory and work drive, read with the same
// arithmetic the phone relay answers sys.stats with (Planner/projects/varler-planner/tools/relay-sys.js; Node os/fs only).
ipc.register('desktop', 'serverStart', { id: types.id }, async ({ id }) => {
  const s = R.server(id);
  if (!s) return { ok: false, err: 'not-found', hu: 'Nincs ilyen szerver.' };
  if (SELFTEST) return { ok: true, dry: true };                                   // the selftest never starts anything
  if (await ports.up(s.port)) return { ok: true, already: true };
  const err = ports.startServer(s);
  if (err) return { ok: false, err: 'not-found', hu: err };
  setTimeout(() => ports.pollPorts(), 1500);
  return { ok: true };
});
const SYS = require(path.join(REPO_DIR, 'Planner', 'projects', 'varler-planner', 'tools', 'relay-sys.js')).createSampler({ dir: REPO_DIR });
ipc.register('desktop', 'sys', {}, async () => SYS.sample());

// WP-49: Telefon — this PC's radios, every local server started for the phone, a QR per server through the relay's /p/<port>/ proxy
// (lib/phonelink.js). The page names a server id and an address the scan itself returned; main builds every URL. Setting phone.auto:
// when on, opening the panel (and the shell's start) with a wireless link up starts the servers without the click.
const phoneLink = require('./lib/phonelink.js').createPhoneLink({
  R, ports, srvHost, log, dry: SELFTEST, ifaces: () => os.networkInterfaces(),
  exec: (file, args) => new Promise((res, rej) => require('child_process').execFile(file, args, { windowsHide: true, timeout: 20000, maxBuffer: 4 << 20, encoding: 'utf8' }, (e, out) => (e ? rej(e) : res(out)))),
  httpGet: (port, p, method) => new Promise((res, rej) => {
    const rq = require('http').request({ host: '127.0.0.1', port, path: p, method: method || 'GET', timeout: 4000 }, r => { let b = ''; r.setEncoding('utf8'); r.on('data', d => { b += d; }); r.on('end', () => res(b)); });
    rq.on('timeout', () => rq.destroy(new Error('timeout'))); rq.on('error', rej); rq.end();
  }),
});
const ipv4 = types.text(15);
ipc.register('desktop', 'phoneScan', { fresh: types.bool }, async ({ fresh }) => {
  const radios = await phoneLink.radios({ fresh: fresh === true });
  return { ...radios, relay: await phoneLink.relay(), servers: phoneLink.servers(), auto: onSetting('phone.auto', false) === true };
}, { optional: ['fresh'] });
ipc.register('desktop', 'phoneStart', {}, async () => phoneLink.startAll());
ipc.register('desktop', 'phoneQr', { id: types.id, ip: ipv4 }, async ({ id, ip }) => phoneLink.qr(id, ip), { optional: ['ip'] });
ipc.register('desktop', 'phonePair', { ip: ipv4 }, async ({ ip }) => phoneLink.pair(ip), { optional: ['ip'] });
ipc.register('desktop', 'phoneApp', { ip: ipv4 }, async ({ ip }) => phoneLink.app(ip), { optional: ['ip'] });   // WP-49b
ipc.register('desktop', 'phoneClear', {}, async () => phoneLink.clear());
// WP-49b: the title bar's corner metrics (lib/netmeter.js; which ones show: settings net.show / net.metrics). The page asks every ~2 s
// while the row is shown. A selftest never reaches the internet: it gets a fixed sample.
const netMeter = require('./lib/netmeter.js');
const nm = netMeter.createNetMeter({
  exec: (file, args) => new Promise((res, rej) => require('child_process').execFile(file, args, { windowsHide: true, timeout: 5000, encoding: 'utf8' }, (e, out) => (e ? rej(e) : res(out)))),
  connect: netMeter.tcpConnect(require('net')),
  resolve: name => require('dns').promises.resolve4(name),
  cpus: () => os.cpus(), mem: () => ({ free: os.freemem(), total: os.totalmem() }),
});
const NET_FAKE = { wifi: 72, ping: 24, jitter: 3, loss: 0, dns: 31, link: 144, down: 1.4e6, up: 2.1e5, cpu: 18, ram: 64 };
ipc.register('desktop', 'netSample', {}, async () => (SELFTEST ? { at: Date.now(), values: NET_FAKE, ssid: 'Teszt', target: 'teszt' } : nm.sample()));
async function phoneAutoStart() {
  if (SELFTEST || onSetting('phone.auto', false) !== true) return;
  const r = await phoneLink.radios({ fresh: true }).catch(() => null);
  if (r && r.wireless) { const s = await phoneLink.startAll(); log('phone auto', s.started.length, 'started'); }
}

// WP-48: what used to open in the outside browser opens in an inner window (setting web.inner, default on). A URL becomes a browser
// pane (desktop.link); an HTML page that is a catalog app opens as that app (desktop.item). Anything else keeps the old way.
const innerOn = () => onSetting('web.inner', true) === true && !SELFTEST && win && !win.isDestroyed();
function appForFile(p) {
  if (!catalog.raw().items.length) catalog.load();
  const want = path.resolve(p).toLowerCase();
  for (const it of catalog.raw().items) {
    const owner = catalog.appOwner(it.id);
    const t = owner && catalog.appTarget(owner, { repo: path.resolve(REPO_DIR), expand: s => R.expand(s), roots: APP_ROOTS });
    if (!t) continue;
    const abs = t.root ? path.join(t.root, t.page) : path.join(path.resolve(REPO_DIR), ...t.page.split('/'));
    if (path.resolve(abs).toLowerCase() === want) return owner;
  }
  return null;
}
run.inner = {
  url: u => { if (!innerOn()) return false; ipc.emit(win, 'desktop', 'link', { url: u }); return true; },
  doc: p => { if (!innerOn()) return false; const id = appForFile(p); if (!id) return false; ipc.emit(win, 'desktop', 'item', { id }); return true; },
};
// the link door (Dev Night 2026-12-12, Delta): `vrg-open <url>` (launcher/vrg-open.js) reaches the running Asztal through a token-guarded
// 127.0.0.1 endpoint (lib/opendoor.js; port + token in <userDir>/open-door.json). A URL lands as a new, focused tab of the Böngésző pane
// (Tiszta link applied, a credentials link refused by search.decide); an HTML page opens as its catalog app. With web.inner off, or a
// page that is no app, the answer tells vrg-open to fall back to an outside browser. Never started in a selftest.
const focusWin = () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } };
const openDoor = require('./lib/opendoor.js').createOpenDoor({
  http: require('http'), fs: require('fs'), crypto: require('crypto'), log,
  file: path.join(paths.userDir(), require('./lib/opendoor.js').DOOR_FILE),
  onOpen: async ({ kind, value }) => {
    if (!innerOn()) return { ok: false, err: 'inner-off', hu: 'A belső böngésző ki van kapcsolva (web.inner).' };
    if (kind === 'url') {
      const d = search.decide(value, { servers: webServers() });
      if (!d.url) return { ok: false, err: 'credentials', hu: d.hu || 'Üres cím.' };
      focusWin(); ipc.emit(win, 'desktop', 'link', { url: d.url });
      return { opened: 'pane', url: d.url };
    }
    if (kind === 'file') {
      const id = appForFile(value);
      if (!id) return { ok: false, err: 'not-app', hu: 'Ez az oldal nem a katalógus alkalmazása.' };
      focusWin(); ipc.emit(win, 'desktop', 'item', { id });
      return { opened: 'app', id };
    }
    const g = await groupUrls(value);                                         // kind 'group': every tab of it, in the pane
    if (!g.urls.length) return { ok: false, err: 'not-found', hu: 'Nincs ilyen lapcsoport, vagy egy szervere sem indult el.' };
    focusWin(); ipc.emit(win, 'desktop', 'links', { urls: g.urls });
    return { opened: 'group', urls: g.urls, missed: g.missed };
  },
});
app.on('will-quit', () => openDoor.stop());
ipc.register('desktop', 'cover',{ on: types.bool }, async ({ on }) => { if (on) views.hideAll('cover'); else views.showAll('cover'); return {}; });

// double Tab (configurable in config/keymap.json: desktopToggleKey, desktopToggleMs). The frame page watches its own keys (it knows the
// focused element before Tab moves it, page/desk.js); every other webContents (web tabs, in-shell apps, the Kezdőlap) is watched here,
// and the toggle is skipped when the focus was in something that takes text (input, textarea, contenteditable, a terminal) at either tap
const deskTap = deskLib.createDoubleTap(deskLib.toggleSpec(deskKeymap()));
const editable = wc => Promise.race([
  wc.executeJavaScript(deskLib.EDITABLE_PROBE, false).then(v => v === true).catch(() => false),
  new Promise(r => setTimeout(() => r(false), 250)),
]);
// the recorder notes the focus at each Tab keydown in an isolated world (lib/desk.js TAB_RECORDER); where it is missing (the page was not
// ready yet) the async probe is the fallback
const inWorld = (wc, code) => Promise.race([
  wc.executeJavaScriptInIsolatedWorld(deskLib.TAB_WORLD, [{ code }], false).catch(() => null),
  new Promise(r => setTimeout(() => r(null), 250)),
]);
let firstTap = null;
app.on('web-contents-created', (e, wc) => {
  wc.on('dom-ready', () => { if (win && !win.isDestroyed() && wc !== win.webContents) inWorld(wc, deskLib.TAB_RECORDER); });
  wc.on('before-input-event', (ev, input) => {
    if (!win || win.isDestroyed() || wc === win.webContents) return;
    // WP-67: Esc in a view whose window a face click opened full puts the window back (the page never sees that Esc)
    if (input.type === 'keyDown' && input.key === 'Escape' && !input.control && !input.alt && !input.shift && !input.meta && faceEscWcs.has(wc.id)) {
      ev.preventDefault();
      faceEscWcs.clear();
      ipc.emit(win, 'desktop', 'faceEsc', {});
      return;
    }
    const plain = input.type === 'keyDown' && input.key === deskTap.spec.key && !input.control && !input.alt && !input.shift && !input.meta && !input.isAutoRepeat;
    if (!deskTap.feed(input, Date.now())) { if (plain) firstTap = { wc, ed: editable(wc) }; return; }
    const first = firstTap && firstTap.wc === wc ? firstTap.ed : Promise.resolve(false);
    firstTap = null;
    // the second keydown reaches the page after this event: read the recorder a moment later
    const go = () => { if (win && !win.isDestroyed()) ipc.emit(win, 'desktop', 'toggle', {}); };
    const fallback = () => Promise.all([first, editable(wc)]).then(([a, b]) => { if (!a && !b) go(); });
    const read = tries => inWorld(wc, deskLib.TAB_READ).then(rec => {
      const v = deskLib.readPair(rec, deskTap.spec.ms);
      if (v === 'toggle') go();
      else if (v === 'stale') { if (tries > 0) setTimeout(() => read(tries - 1), 100); else fallback(); }
    });
    setTimeout(() => read(1), 40);
  });
});

ipc.legacy('handle', 'vrg:act',(e, id) => runActWithWorkspace(id));
ipc.legacy('handle', 'vrg:ports', () => ports.ports);
ipc.legacy('handle', 'vrg:refresh', () => { build.write(); R.load(); catalog.load(); ports.pollPorts(); reload(); return true; });
ipc.legacy('on', 'vrg:win', (e, cmd) => {
  if (!win) return;
  if (cmd === 'min') win.minimize();
  else if (cmd === 'max') win.isMaximized() ? win.unmaximize() : win.maximize();
  else if (cmd === 'close') win.close();
});

// Levél (Levelezo/card): the letter cards' list (the drop folder <full>\inbox\cards\) and card windows.
// Tray → Levelek, or --cards / --card <file> on the command line (a running Asztal takes them over).
const levelezo = require(path.join(REPO_DIR, 'Levelezo', 'card', 'asztal', 'host.js')).createCardHost({
  BrowserWindow, ipcMain, shell, log, dir: process.env.VRG_CARDS_DIR || path.join(path.resolve(FULL_DIR), 'inbox', 'cards'),
});

app.on('second-instance', (e, argv, cwd) => {
  if (levelezo.fromArgv(argv, cwd)) return;
  if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { globalShortcut.unregisterAll(); if (tray) tray.destroy(); if (ptyMgr) ptyMgr.killAll(); });   // DESK-Q40: before-quit can be skipped (session end); will-quit kills what is left

app.whenReady().then(async () => {
  build.write(); R.load();                                             // the page always starts on fresh data
  catalog.load();
  session.fromPartition('persist:vrg-app').protocol.handle('vrg-app', async req => {    // WP-43: only the app's folder + shared/
    if (require('./lib/applinks.js').isLinksRequest(req.url)) {                          // T1: the browser app's links, nothing else
      const body = req.method === 'POST' ? await req.text() : '';
      const r = appLinks.handle({ method: req.method, url: req.url, origin: req.headers.get('origin') || '', body });
      return new Response(JSON.stringify(r.json), { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    }
    if (require('./lib/favdoor.js').isFavRequest(req.url)) {                           // WP-70: the Rövidkódok card's ★, word: refs only
      const body = req.method === 'POST' ? await req.text() : '';
      const r = favDoor.handle({ method: req.method, url: req.url, origin: req.headers.get('origin') || '', body, ctype: req.headers.get('content-type') || '' });
      return new Response(JSON.stringify(r.json), { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    }
    const d = appScheme.decide(req.url);
    if (!d.ok) return new Response(d.why, { status: d.status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const r = await net.fetch(require('url').pathToFileURL(d.file).href);
    return new Response(r.body, { status: 200, headers: { 'content-type': d.type } });
  });
  framePerms.install(session.defaultSession);
  createWindow();
  setupShell();
  if (!SELFTEST) levelezo.fromArgv(process.argv);
  if (!SELFTEST) openDoor.start().catch(e => log('open door', e.message));   // vrg-open's way in (lib/opendoor.js)
  await ports.pollPorts();
  pollTimer = setInterval(ports.pollPorts, 4000);
  setTimeout(() => phoneAutoStart().catch(e => log('phone auto', e.message)), 3000);   // WP-49: after the window, never in a selftest
  if (SELFTEST) selftest();
});
