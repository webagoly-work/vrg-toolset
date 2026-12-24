// Levelezo/crypto/location.js — where the keystore lives, and where it must never live.
//
// Deleting an old key only works if no older copy of the keystore exists. OneDrive keeps versions of every file, so a
// keystore inside it is refused. (BACKUP archives overwritten files too, but only from its own list of folders:
// DESIGN.md §4.)
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fail } = require('./primitives');

const FILE = 'levelezo-keystore.json';      // a name of its own, so a backup can exclude it wherever it is

/** %LOCALAPPDATA%\VRG\keys\levelezo-keystore.json; elsewhere ~/.local/share/VRG/keys/. Per user, not roaming, not synced. */
function defaultKeystorePath({ platform = process.platform, env = process.env, home = os.homedir() } = {}) {
  const p = platform === 'win32' ? path.win32 : path.posix;
  const given = platform === 'win32' ? env.LOCALAPPDATA : env.XDG_DATA_HOME;
  const base = given && p.isAbsolute(given) ? given : platform === 'win32' ? p.join(home, 'AppData', 'Local') : p.join(home, '.local', 'share');
  return p.join(base, 'VRG', 'keys', FILE);
}

/** The path with every link and junction resolved, also when its last parts do not exist yet. */
function realPath(file, p = path, realpath = fs.realpathSync.native) {
  let dir = p.resolve(file);
  const rest = [];
  for (;;) {
    try { return p.join(realpath(dir), ...rest); }
    catch (e) {
      const up = p.dirname(dir);
      if (e.code !== 'ENOENT' || up === dir) return fail('bad-location', `cannot tell where the keystore would be: ${e.code}`);
      rest.unshift(p.basename(dir)); dir = up;
    }
  }
}

/**
 * Throws `synced-folder` when the file is, or through a link would be, inside a OneDrive folder. Known by the OneDrive
 * environment variables, and by a folder called "OneDrive" or "OneDrive - Company" anywhere in the path.
 */
function checkKeystorePath(file, { platform = process.platform, env = process.env, realpath = fs.realpathSync.native } = {}) {
  if (typeof file !== 'string' || file === '') fail('bad-argument', 'keystore path expected');
  const p = platform === 'win32' ? path.win32 : path.posix;
  const roots = ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial'].map(k => env[k]).filter(r => r && p.isAbsolute(r));
  // a left-over variable may name a drive that is gone; that folder counts by its name only
  for (const r of [...roots]) try { roots.push(realPath(r, p, realpath)); } catch { /* not there */ }
  const low = s => s.toLowerCase();
  const inside = (f, root) => { const r = p.relative(low(root), low(f)); return r !== '..' && !r.startsWith('..' + p.sep) && !p.isAbsolute(r); };
  const real = realPath(file, p, realpath);
  for (const f of [p.resolve(file), real]) {
    const named = p.dirname(f).split(/[\\/]/).some(s => /^onedrive( - .+)?$/i.test(s));
    if (named || roots.some(r => inside(f, r))) {
      fail('synced-folder', 'the keystore must not be in OneDrive: it keeps old versions, and with them the deleted keys');
    }
  }
  return real;
}

module.exports = { FILE, defaultKeystorePath, checkKeystorePath };
