// preload.cjs: the shell page's only door to the main process. Features never see it: they talk to the shell page (ui/bridge.mjs).
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const CALLS = ['app.state', 'settings.set', 'layout.set', 'doc.read', 'doc.write', 'connector.turn', 'connector.call', 'window.do', 'window.grow', 'app.flushed', 'app.close'];
const EVENTS = ['window', 'flush', 'hold', 'connector'];

if (location.origin === 'hex-app://shell' || location.href.startsWith('hex-app://shell/')) {
  contextBridge.exposeInMainWorld('hexShell', {
    call: (name, arg) => (CALLS.includes(name) ? ipcRenderer.invoke('hex:' + name, arg) : Promise.resolve({ ok: false, code: 'bad-request' })),
    on: (name, fn) => { if (EVENTS.includes(name) && typeof fn === 'function') ipcRenderer.on('hex:' + name, (e, data) => fn(data)); },
  });
}
