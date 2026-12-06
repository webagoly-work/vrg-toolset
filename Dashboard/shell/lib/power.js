// power.js — the Varler power ON / OFF studio logo around the main window (shared/varler-logo/splash).
//   const power = createPower({ BrowserWindow, page, enabled, log });
//   power.start(bounds)    at startup, before the main window is shown: a frameless black window plays ON
//   power.reveal(win)      instead of win.show(): the main window appears once ON has finished (or failed), under the
//                          splash, which then fades away
//   power.guardClose(win)  closing the main window plays OFF over it first, then really closes it
// The splash page reports the end by setting its title to 'vrg-power:done' (no preload, no IPC). Every wait has a
// timeout, so a missing or broken splash page can delay start or exit by a few seconds at most, never block them.
// Off: settings power.splash = false, env VRG_NO_SPLASH=1, or the selftest.
'use strict';
const fs = require('fs');

const DURATION = 3550;            // VarlerPower.DURATION (ON; OFF, DURATION_OFF, is a little shorter)
const FADE = 380;                 // splash fade in / out, ms
const GRACE = 3500;               // extra time before a silent splash is given up

function createPower({ BrowserWindow, page, enabled, log = () => {} }) {
  const on = !!enabled && fs.existsSync(page);
  if (enabled && !on) log('power', 'splash page missing: ' + page);

  function splashWin(bounds, dir) {
    const w = new BrowserWindow({
      ...bounds, frame: false, show: false, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
      backgroundColor: '#000000', title: 'VRG', skipTaskbar: dir === 'off', alwaysOnTop: dir === 'off', hasShadow: false,
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
    });
    w.setMenu(null);
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', e => e.preventDefault());
    return w;
  }
  // resolves when the page says it is done, fails to load, or stays silent past its time
  function finished(w, ms) {
    return new Promise(res => {
      let t = null, over = false;
      const end = why => { if (over) return; over = true; clearTimeout(t); if (why !== 'done') log('power', 'splash ended: ' + why); res(); };
      t = setTimeout(() => end('timeout'), ms);
      w.on('page-title-updated', (e, title) => { if (title === 'vrg-power:done') end('done'); });
      w.webContents.on('did-fail-load', (e, code, desc) => end('load failed: ' + desc));
      w.webContents.on('render-process-gone', () => end('renderer gone'));
      w.on('closed', () => end('closed'));
    });
  }
  function fade(w, from, to, ms) {
    return new Promise(res => {
      const t0 = Date.now();
      const step = () => {
        if (w.isDestroyed()) return res();
        const k = Math.min(1, (Date.now() - t0) / ms);
        w.setOpacity(from + (to - from) * k);
        if (k < 1) setTimeout(step, 16); else res();
      };
      step();
    });
  }

  let splash = null, onDone = Promise.resolve();
  function start(bounds) {
    if (!on) return;
    splash = splashWin(bounds, 'on');
    onDone = finished(splash, DURATION + GRACE);
    splash.once('ready-to-show', () => splash.show());
    splash.loadFile(page, { hash: 'on' }).catch(() => {});
  }
  async function reveal(win) {
    if (!splash) { win.show(); return; }
    await onDone;
    const s = splash; splash = null;
    if (s.isDestroyed()) { win.show(); return; }
    s.setAlwaysOnTop(true);
    win.showInactive();                                   // the app appears under the finished logo ...
    await fade(s, 1, 0, FADE);                            // ... which fades away
    if (!s.isDestroyed()) s.destroy();
    if (!win.isDestroyed()) win.focus();
  }

  function guardClose(win) {
    if (!on) return;
    let state = 'open';                                   // open -> playing -> done
    win.on('close', e => {
      if (state === 'done') return;
      e.preventDefault();
      if (state === 'playing') return;
      state = 'playing';
      const s = splashWin(win.isMinimized() ? win.getNormalBounds() : win.getBounds(), 'off');
      const done = finished(s, DURATION + FADE + GRACE);
      const close = () => { state = 'done'; if (!s.isDestroyed()) s.destroy(); if (!win.isDestroyed()) win.close(); };
      s.once('ready-to-show', async () => {
        s.setOpacity(0); s.showInactive();
        await fade(s, 0, 1, FADE);                        // the finished logo fades in over the app ...
        if (!win.isDestroyed()) win.hide();               // ... the app goes, OFF plays back to black
      });
      done.then(close);
      s.loadFile(page, { hash: 'off' }).catch(() => {});
    });
  }

  return { start, reveal, guardClose, enabled: on };
}

module.exports = { createPower };
