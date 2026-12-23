// Levél in the VRG Asztal: the inbox list (the drop folder inbox\cards\) and one window per card. Local and
// unencrypted. Main reads the files; a page names a file in the drop folder, never a path.
//   const h = createCardHost({ BrowserWindow, ipcMain, shell, dir, log })
//   h.openInbox() · h.openFile(path) · h.fromArgv(argv, cwd)   (--cards, or --card <file>)
'use strict';
const nodeFs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const F = require('../format.js');

const MAX_FILES = 200;
const NAME = /^[^\\/:*?"<>|\u0000-\u001f]{1,120}\.json$/i;
const INBOX_PAGE = path.join(__dirname, 'inbox.html');
const CARD_PAGE = path.join(__dirname, 'card.html');
const PRELOAD = path.join(__dirname, 'preload.js');

function readCard(file, fs = nodeFs) {
  try {
    const st = fs.statSync(file);
    if (!st.isFile() || st.size > F.LIMITS.bytes * 4) return { ok: false, errors: ['card: not a file, or too large'] };
    return F.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) { return { ok: false, errors: ['card: cannot be read'] }; }
}

// the drop folder's *.json files, newest date first; a broken one is listed with its reason
function listCards(dir, fs = nodeFs) {
  let names = [];
  try { names = fs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isFile() && NAME.test(d.name)).map(d => d.name); } catch (e) {}
  return names.sort().slice(0, MAX_FILES).map(name => {
    const r = readCard(path.join(dir, name), fs);
    if (!r.ok) return { name, ok: false, error: r.errors[0] };
    const c = r.card;
    return { name, ok: true, from: c.from, to: c.to, date: c.date, accent: c.accent, title: c.front.lines.find(l => l.trim()) || c.id };
  }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || a.name.localeCompare(b.name));
}

function createCardHost({ BrowserWindow, ipcMain, shell, dir, fs = nodeFs, log = () => {} }) {
  let inbox = null;
  const cards = new Map();                                            // webContents id → the parse result

  function makeWindow(page, o) {
    const w = new BrowserWindow({
      ...o, autoHideMenuBar: true, backgroundColor: '#0d0c0b',
      webPreferences: { preload: PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    const url = pathToFileURL(page).href;
    const id = w.webContents.id;
    w.webContents.on('will-navigate', (e, to) => { if (to.split('#')[0] !== url) e.preventDefault(); });
    // only the card's own links leave, to the system browser; nothing opens inside
    w.webContents.setWindowOpenHandler(({ url: target }) => {
      const r = cards.get(id);
      const links = r && r.ok ? [...(r.card.front.links || []), ...((r.card.back || {}).links || [])] : [];
      const norm = u => { try { return new URL(u).href; } catch (e) { return ''; } };
      if (links.some(l => norm(l.url) === norm(target))) Promise.resolve(shell.openExternal(target)).catch(e => log('levelezo', e.message));
      return { action: 'deny' };
    });
    w.on('closed', () => cards.delete(id));
    w.loadFile(page).catch(e => log('levelezo', 'load failed', e && e.message));
    return w;
  }

  function openFile(file) {
    const w = makeWindow(CARD_PAGE, { width: 720, height: 560, title: 'Levél' });
    cards.set(w.webContents.id, readCard(file, fs));
    return w;
  }
  function openInbox() {
    try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { log('levelezo', e.message); }
    if (inbox && !inbox.isDestroyed()) { inbox.show(); inbox.focus(); return inbox; }
    inbox = makeWindow(INBOX_PAGE, { width: 560, height: 680, title: 'Levelek' });
    return inbox;
  }
  function fromArgv(argv, cwd = process.cwd()) {
    const i = argv.indexOf('--card');
    if (i >= 0 && argv[i + 1]) { openFile(path.resolve(cwd, argv[i + 1])); return true; }
    if (argv.includes('--cards')) { openInbox(); return true; }
    return false;
  }

  const from = (e, page) => !!(e && e.senderFrame && String(e.senderFrame.url).split('#')[0] === pathToFileURL(page).href);
  ipcMain.handle('levelezo:list', e => (from(e, INBOX_PAGE) ? { dir, cards: listCards(dir, fs) } : null));
  ipcMain.handle('levelezo:open', (e, name) => {
    if (!from(e, INBOX_PAGE) || typeof name !== 'string' || !NAME.test(name) || path.basename(name) !== name) return false;
    openFile(path.join(dir, name));
    return true;
  });
  ipcMain.handle('levelezo:card', e => (from(e, CARD_PAGE) ? cards.get(e.sender.id) || null : null));

  return { openInbox, openFile, fromArgv };
}

module.exports = { createCardHost, listCards, readCard, INBOX_PAGE, CARD_PAGE };
