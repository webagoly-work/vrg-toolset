// main.mjs: the main process of HEX. It owns the window, the files and the connectors; the pages own nothing but their screen.
//   electron.exe Hex/desktop [--dev]          HEX_HOME=<folder> keeps the data elsewhere (the self-test does)
import { app, BrowserWindow, dialog, ipcMain, Menu, protocol, screen, session } from 'electron';
import path from 'node:path';
import { is } from '../core/check.mjs';
import { pageMaySet } from '../core/settings.mjs';
import { validLayout } from '../core/layout.mjs';
import { tokensFor } from '../core/look.mjs';
import { grown } from '../core/phone.mjs';
import { createConnectors } from '../core/connectors.mjs';
import { CONNECTORS } from '../connectors/index.mjs';
import { createStorage, MAX_DOC } from './storage.mjs';
import { scanFeatures } from './features.mjs';
import { createScheme, frameMayGo, SCHEME, SHELL_PAGE, PRIVILEGES } from './scheme.mjs';
import { createIpc } from './ipc.mjs';

const ROOT = path.join(import.meta.dirname, '..');                   // Hex/desktop
const REPO = path.join(ROOT, '..', '..');
const HOME = path.resolve(process.env.HEX_HOME || path.join(app.getPath('appData'), 'HexFields'));
const DEV = process.argv.includes('--dev');
// the self-test types into the example feature, so it never runs on the real data folder
const TEST = process.env.HEX_HOME ? (process.argv.find(a => a.startsWith('--selftest=')) || '').slice(11) : '';
const log = (...a) => console.log('[hex]', ...a);

protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: PRIVILEGES }]);
app.enableSandbox();
app.setAppUserModelId('HexFields.Desktop');

let win = null, storage = null;
try { storage = createStorage({ home: HOME, repo: REPO }); } catch (e) { log(e.message); app.exit(3); }

if (storage) {
  app.setPath('userData', path.join(HOME, 'chromium'));
  if (!app.requestSingleInstanceLock()) app.exit(0);
  else {
    app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
    app.on('window-all-closed', () => app.quit());
    app.whenReady().then(start).catch(e => { log(e.stack); app.exit(3); });
  }
}

async function start() {
  const { features, problems } = scanFeatures(path.join(ROOT, 'features'));
  const byId = new Map(features.map(f => [f.id, f]));
  const isFeature = id => byId.has(id);
  const feature = id => byId.get(id);
  const tellPage = (id, data) => { if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send('hex:connector', { id, data }); };
  const connectors = createConnectors({
    list: CONNECTORS,
    isOn: id => storage.settings().connectors[id] === true,
    setOn: (id, on) => storage.setSetting('connectors', { ...storage.settings().connectors, [id]: on }),
    host: id => ({
      home: path.join(HOME, 'data', 'connectors', id),              // files of its own, outside the repo
      links: path.join(HOME, 'links'),                              // notes other programs leave for HEX; only read, never written
      emit: data => tellPage(id, data),
      pickFolder: async () => { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'] }); return r.canceled ? null : r.filePaths[0]; },
    }),
  });
  await connectors.startAll((id, e) => log('connector failed to start', id, e.message));

  Menu.setApplicationMenu(null);
  closeTheDoors(isFeature);
  protocol.handle(SCHEME, createScheme({ root: ROOT, isFeature }).handle);

  const ipc = createIpc({ ipcMain, shellPage: SHELL_PAGE, log });
  const none = v => v === undefined;
  const ownDoc = v => isFeature(v.feature) && Object.hasOwn(feature(v.feature).documents, v.name);
  ipc.on('app.state', none, () => ({
    version: app.getVersion(), home: HOME, features, settings: storage.settings(), layout: storage.layout(), connectors: connectors.list(),
    problems: { features: problems, files: storage.problems }, maximized: win.isMaximized(),
  }));
  ipc.on('settings.set', v => is.shape({ key: is.text(40), value: () => true })(v) && pageMaySet(v.key, v.value), v => storage.setSetting(v.key, v.value));
  ipc.on('layout.set', validLayout, v => storage.setLayout(v));
  ipc.on('doc.read', v => is.shape({ feature: is.id, name: is.id })(v) && ownDoc(v), v => storage.readDoc(feature(v.feature), v.name));
  ipc.on('doc.write', v => is.shape({ feature: is.id, name: is.id, data: is.json(MAX_DOC) })(v) && ownDoc(v), v => storage.writeDoc(feature(v.feature), v.name, v.data));
  ipc.on('connector.turn', is.shape({ id: is.id, on: is.bool }), async v => { await connectors.turn(v.id, v.on); tellPage(v.id, { kind: 'switched', on: v.on }); return connectors.list(); });
  ipc.on('connector.call', v => is.shape({ feature: is.id, id: is.id, action: is.id, args: is.json(MAX_DOC) })(v) && isFeature(v.feature),
    v => connectors.call(feature(v.feature), v.id, v.action, v.args));
  ipc.on('window.do', is.oneOf('minimize', 'maximize', 'close'), v => {
    if (v === 'minimize') win.minimize(); else if (v === 'close') win.close(); else if (win.isMaximized()) win.unmaximize(); else win.maximize();
  });

  // room for the phone view on the right side; answers how much wider the window became (0 when it fills the screen)
  ipc.on('window.grow', is.int(-1000, 1000), by => {
    if (win.isMaximized() || win.isFullScreen()) return 0;
    const b = win.getBounds(), next = grown(b, screen.getDisplayMatching(b).workArea, by);
    win.setBounds(next);
    return Math.max(0, next.width - b.width);
  });

  createWindow(ipc, connectors);
  app.on('will-quit', () => { connectors.stopAll(); });
  if (TEST) (await import('./selftest.mjs')).run({ app, win, phase: TEST, storage });
}

// No page of HEX reaches the network, opens a window, leaves its place, downloads or asks for a device. Outside systems are the
// connectors' business, in this process, through a session of their own.
function closeTheDoors(isFeature) {
  const s = session.defaultSession;
  s.webRequest.onBeforeRequest((d, done) => done({ cancel: !new RegExp(`^(${SCHEME}|blob|data${DEV ? '|devtools' : ''}):`).test(d.url) }));
  s.setPermissionRequestHandler((wc, permission, done) => done(false));
  s.setPermissionCheckHandler(() => false);
  s.setDevicePermissionHandler(() => false);
  s.on('will-download', e => e.preventDefault());
  app.on('web-contents-created', (e, wc) => {
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-attach-webview', ev => ev.preventDefault());
    const guard = ev => { if (!frameMayGo({ isMain: ev.isMainFrame, from: ev.frame ? ev.frame.url : '', to: ev.url, isFeature })) { ev.preventDefault(); log('navigation blocked'); } };
    wc.on('will-frame-navigate', guard);
    wc.on('will-redirect', guard);
  });
}

function placeOnScreen(saved) {
  const b = saved && saved.bounds;
  const seen = b && screen.getAllDisplays().some(({ workArea: a }) => b.x + b.width > a.x + 80 && b.x < a.x + a.width - 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 40);
  return seen ? b : { width: 1280, height: 800 };
}

function createWindow(ipc, connectors) {
  const saved = storage.settings().window;
  win = new BrowserWindow({
    ...placeOnScreen(saved), minWidth: 720, minHeight: 480, frame: false, show: false, title: 'HEX',
    backgroundColor: tokensFor(storage.settings().mix)['--hx-bg'],
    webPreferences: {
      preload: path.join(import.meta.dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInSubFrames: false,
      nodeIntegrationInWorker: false, webSecurity: true, webviewTag: false, spellcheck: false, devTools: DEV, backgroundThrottling: !TEST,
    },
  });
  const wc = win.webContents;
  const tell = (name, data) => { if (!wc.isDestroyed()) wc.send('hex:' + name, data); };
  win.once('ready-to-show', () => { if (TEST) return; if (saved && saved.max) win.maximize(); win.show(); });
  win.on('maximize', () => tell('window', { maximized: true }));
  win.on('unmaximize', () => tell('window', { maximized: false }));

  if (DEV) wc.once('dom-ready', () => wc.openDevTools({ mode: 'detach' }));

  // closing would cut off what a connector still runs: the page asks first (unless the page itself is gone)
  let agreed = false;
  ipc.on('app.close', v => v === undefined, () => { agreed = true; win.close(); });

  // closing: the features save first, for at most 3 seconds
  let closing = 0;                                                  // 0 open, 1 waiting for the features, 2 may go
  const finish = () => { if (closing === 1) { closing = 2; win.close(); } };
  ipc.on('app.flushed', v => v === undefined, finish);
  win.on('close', e => {
    const holding = closing === 0 && !agreed && !wc.isCrashed() ? connectors.holding() : [];
    if (holding.length) { e.preventDefault(); if (win.isMinimized()) win.restore(); tell('hold', holding); return; }
    if (closing === 0) {
      try { storage.setSetting('window', { bounds: win.getNormalBounds(), max: win.isMaximized() }); } catch (err) { log('window place not saved', err.code); }
      closing = 1; tell('flush'); setTimeout(finish, 3000);
    }
    if (closing === 1) e.preventDefault();
  });
  let crashed = 0;                                                  // a page that stops twice within a minute is not started again
  wc.on('render-process-gone', (e, d) => {
    log('the page stopped', d.reason);
    if (closing === 1) finish();
    else if (closing === 0 && Date.now() - crashed > 60_000) { crashed = Date.now(); win.reload(); }
  });
  win.on('closed', () => { win = null; });
  win.loadURL(SHELL_PAGE);
}
