// The review's way in: HEX exactly as it is (Hex/desktop/main/main.mjs), except that its window is shown without taking the keyboard
// from whoever is working at the PC. Nothing else differs; no file of HEX is changed.
import { BrowserWindow } from 'electron';

BrowserWindow.prototype.show = function show() { this.showInactive(); };
await import('../../../../../../Hex/desktop/main/main.mjs');
