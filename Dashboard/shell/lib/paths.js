// paths.js — the only module that knows where personal state lives (CONTRACT §5).
// Tests point it at a temp dir with VRG_DESK_HOME. Directories are created on first use.
'use strict';
const fs = require('fs'), path = require('path');

// The work folder ({full}) is the one beside the checkout: this file sits in <repo>\Dashboard\shell\lib, and a worktree
// (<repo>\.claude\worktrees\<name>) belongs to the main checkout's {full}. VRG_FULL overrides. Never a fixed drive: the
// rescue copy on C: runs the same code as H: (2026-12-05, the Asztal died on mkdir H:\... while H: was failing).
const REPO = (() => {
  const r = path.resolve(__dirname, '..', '..', '..');
  const m = r.match(/^(.*?)[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/i);
  return m ? m[1] : r;
})();
const full = () => process.env.VRG_FULL || path.dirname(REPO);
const DEFAULT_HOME = path.join(path.dirname(REPO), 'home', 'desktop');

const home = () => process.env.VRG_DESK_HOME || DEFAULT_HOME;
const user = () => 'founder';                                       // D17 (team) changes this

const ensure = d => { fs.mkdirSync(d, { recursive: true }); return d; };
const userDir = () => ensure(path.join(home(), user()));
const sub = name => ensure(path.join(userDir(), name));
const logs = () => sub('logs');
const cache = () => sub('cache');
const packs = () => sub('packs');
const machine = () => path.join(home(), 'machine.json');           // optional, never created here

module.exports = { full, home, user, userDir, logs, cache, packs, machine, DEFAULT_HOME };
