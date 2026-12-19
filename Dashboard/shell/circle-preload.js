// circle-preload.js — the Kör overlay's only bridge (lib/circle.js): the fixed circle:* channels and the "new shot" event. No vrg API.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const call = ch => p => ipcRenderer.invoke('circle:' + ch, p === undefined ? {} : p).catch(() => ({ ok: false, err: 'bad-request' }));
contextBridge.exposeInMainWorld('circle', {
  ready: call('ready'), ocr: call('ocr'), copy: call('copy'), search: call('search'), lens: call('lens'),
  save: call('save'), list: call('list'), exportAll: call('export'), close: call('close'), photo: call('photo'),
  onShot: cb => { ipcRenderer.on('circle:shot', (e, s) => { try { cb(s); } catch (x) {} }); },
});
