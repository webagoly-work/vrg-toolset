// electron.mjs: finds the portable Electron: HEX_ELECTRON, else tools/electron in the nearest folder above this one.
import fs from 'node:fs';
import path from 'node:path';

export const APP = path.join(import.meta.dirname, '..');
export function findElectron() {
  if (process.env.HEX_ELECTRON) return process.env.HEX_ELECTRON;
  for (let d = APP; ; d = path.dirname(d)) {
    const exe = path.join(d, 'tools', 'electron', 'electron.exe');
    if (fs.existsSync(exe)) return exe;
    if (path.dirname(d) === d) throw new Error('No portable Electron found. Set HEX_ELECTRON to electron.exe.');
  }
}
// ELECTRON_RUN_AS_NODE is set inside some editors and terminals; with it Electron would open no window
export const cleanEnv = extra => { const e = { ...process.env, ...extra }; delete e.ELECTRON_RUN_AS_NODE; return e; };
