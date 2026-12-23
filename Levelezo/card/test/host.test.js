'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { pathToFileURL } = require('url');
const H = require('../asztal/host.js');

const example = path.join(__dirname, '..', 'examples', 'holiday.card.json');
function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'level-'));
  const windows = [], handlers = {}, opened = [];
  let next = 1;
  class BrowserWindow {
    constructor(o) {
      this.options = o;
      this.webContents = { id: next++, on: (n, f) => { this['wc:' + n] = f; }, setWindowOpenHandler: f => { this.openHandler = f; } };
      windows.push(this);
    }
    on() {} show() {} focus() {} isDestroyed() { return false; }
    loadFile(p) { this.page = p; return Promise.resolve(); }
  }
  const host = H.createCardHost({ BrowserWindow, ipcMain: { handle: (n, f) => { handlers[n] = f; } }, shell: { openExternal: u => { opened.push(u); } }, dir });
  const ev = (page, id) => ({ senderFrame: { url: pathToFileURL(page).href }, sender: { id } });
  return { dir, host, windows, handlers, opened, ev };
}

test('the drop folder: valid cards newest first, broken ones with a reason, other files ignored', () => {
  const { dir, handlers, ev } = setup();
  fs.copyFileSync(example, path.join(dir, 'a.card.json'));
  fs.copyFileSync(path.join(path.dirname(example), 'notice.card.json'), path.join(dir, 'b.card.json'));
  fs.writeFileSync(path.join(dir, 'broken.json'), '{');
  fs.writeFileSync(path.join(dir, 'note.txt'), 'x');
  fs.mkdirSync(path.join(dir, 'folder.json'));
  const r = handlers['levelezo:list'](ev(H.INBOX_PAGE));
  assert.deepStrictEqual(r.cards.map(c => [c.name, c.ok]), [['a.card.json', true], ['b.card.json', true], ['broken.json', false]]);
});
test('only the inbox page lists and opens, and only a file of the drop folder', () => {
  const { dir, handlers, windows, ev } = setup();
  fs.copyFileSync(example, path.join(dir, 'a.card.json'));
  assert.strictEqual(handlers['levelezo:list'](ev(H.CARD_PAGE)), null);
  for (const name of ['../a.card.json', 'x\\..\\a.json', '/etc/passwd', 'a.txt', 7])
    assert.strictEqual(handlers['levelezo:open'](ev(H.INBOX_PAGE), name), false, String(name));
  assert.strictEqual(windows.length, 0);
  assert.strictEqual(handlers['levelezo:open'](ev(H.INBOX_PAGE), 'a.card.json'), true);
  const w = windows[0];
  assert.strictEqual(w.page, H.CARD_PAGE);
  assert.ok(w.options.webPreferences.sandbox && w.options.webPreferences.contextIsolation);
  assert.strictEqual(handlers['levelezo:card'](ev(H.CARD_PAGE, w.webContents.id)).card.id, 'holiday-2026');
});
test('a card window opens only the card\'s own links, outside, and never a window', () => {
  const { host, windows, opened } = setup();
  host.openFile(example);
  const w = windows[0];
  assert.deepStrictEqual(w.openHandler({ url: 'https://example.com/vrg/2026' }), { action: 'deny' });
  assert.deepStrictEqual(w.openHandler({ url: 'https://elsewhere.example/' }), { action: 'deny' });
  assert.deepStrictEqual(opened, ['https://example.com/vrg/2026']);
});
test('--card and --cards', () => {
  const { host, windows, dir } = setup();
  assert.strictEqual(host.fromArgv(['electron', 'shell']), false);
  assert.strictEqual(host.fromArgv(['electron', '--card', 'holiday.card.json'], path.dirname(example)), true);
  assert.strictEqual(host.fromArgv(['electron', '--cards']), true);
  assert.deepStrictEqual(windows.map(w => w.page), [H.CARD_PAGE, H.INBOX_PAGE]);
  assert.ok(fs.existsSync(dir));
});
