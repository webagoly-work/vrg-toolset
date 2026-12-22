// Review rig only (docs/hex/reviews/cores.md). Loaded into Electron's main process with `-r`, before HEX's own main.mjs.
// HEX's window then opens without taking the keyboard focus from whoever is at the PC. Nothing in Hex/ is changed.
const { BrowserWindow } = require('electron');
BrowserWindow.prototype.show = function () { return this.showInactive(); };
BrowserWindow.prototype.focus = function () {};
BrowserWindow.prototype.maximize = function () {};                   // maximising would activate the window too
