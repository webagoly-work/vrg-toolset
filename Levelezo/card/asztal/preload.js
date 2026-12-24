// The two Levél pages' whole API. Main checks the sending page on every call (host.js).
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('levelezo', {
  list: () => ipcRenderer.invoke('levelezo:list'),
  open: name => ipcRenderer.invoke('levelezo:open', String(name)),
  card: () => ipcRenderer.invoke('levelezo:card'),
});
