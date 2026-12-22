// Run by the portable Electron: opens the page in an ordinary, sandboxed renderer (no Node in it) and prints its answer.
const { app, BrowserWindow, protocol, net } = require('electron');
const path = require('node:path'), { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '..'), out = process.env.HEX_MATTER_OUT, fs = require('node:fs');
app.setPath('userData', process.env.HEX_MATTER_HOME);
protocol.registerSchemesAsPrivileged([{ scheme: 'matter', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const finish = x => { fs.writeFileSync(out, JSON.stringify(x)); app.exit(0); };
setTimeout(() => finish({ error: 'the page did not answer in 60 seconds' }), 60000);
app.whenReady().then(async () => {
  protocol.handle('matter', q => { const f = path.resolve(root, '.' + decodeURIComponent(new URL(q.url).pathname)); return f.startsWith(root + path.sep) ? net.fetch(pathToFileURL(f).href) : new Response('', { status: 403 }); });
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  try { await w.loadURL('matter://core/test/browser.html'); finish(await w.webContents.executeJavaScript('window.answer')); } catch (e) { finish({ error: String(e && e.stack || e) }); }
});
