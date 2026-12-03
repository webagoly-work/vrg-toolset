// situation.js — Vezérlőmező: the Helyzet strip. Where the board itself runs, the work root's state, the accounts, the night
// driver's stop flag, the environment record if the detector has written one, and the alarms that light the master caution.
//   require('./situation.js').situation({ repo, workRoot, full, backupRoot, worklines, accountsDir:{A,B}, fs, os, now })
//   → { host, platform, node, at, work:{ name, branch, ahead, dirty }, board:{ name, isWorkRoot }, accounts:{ A, B },
//       env: vrg-env | null, night:{ stop }, alarms:[{ id, level:'alert'|'warn'|'info', hu }] }
'use strict';
const nodeFs = require('fs'), nodeOs = require('os'), path = require('path');
const { norm, isUnder, base } = require('./worklines.js');

const isDir = (fs, p) => { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } };
function readJson(fs, p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; } }

function situation({ repo, workRoot, full, backupRoot, worklines = [], accountsDir = {}, fs = nodeFs, os = nodeOs, now = () => new Date() }) {
  const alarms = [];
  const main = worklines.find(w => w.kind === 'local' && w.isMain) || null;
  const boardIsWorkRoot = norm(repo) === norm(workRoot) || worklines.some(w => w.kind === 'local' && norm(w.path) === norm(repo));

  if (backupRoot && isUnder(repo, backupRoot)) alarms.push({ id: 'board-backup', level: 'alert', hu: 'A Vezérlőmező egy BACKUP repóból fut: indítsd a munkapéldányból.' });
  else if (!boardIsWorkRoot) alarms.push({ id: 'board-copy', level: 'warn', hu: 'A Vezérlőmező nem a munkapéldányból fut (' + base(repo) + '): a munkavonalak a munkapéldányéi.' });
  if (!main) alarms.push({ id: 'no-work-root', level: 'alert', hu: 'A munkapéldány nem található: ' + base(workRoot) + '.' });
  for (const w of worklines) {
    if (w.alarm === 'backup') alarms.push({ id: 'wl-backup:' + w.id, level: 'alert', hu: w.name + ': BACKUP repó a munkavonalak közt.' });
    if (w.kind === 'local' && w.prunable) alarms.push({ id: 'wl-prunable:' + w.id, level: 'info', hu: w.name + ': a worktree mappája eltűnt (git worktree prune).' });
  }

  const accounts = {};
  for (const id of ['A', 'B']) accounts[id] = accountsDir[id] ? isDir(fs, accountsDir[id]) : false;
  if (!accounts.A) alarms.push({ id: 'account-A', level: 'warn', hu: 'Az A fiók mappája nem található.' });

  const envRec = full ? readJson(fs, path.join(full, 'env.json')) : null;
  const env = envRec && envRec.format === 'vrg-env' && envRec.version === 1 ? envRec : null;

  const stop = full ? fs.existsSync(path.join(full, 'night', 'state', 'STOP')) : false;
  if (stop) alarms.push({ id: 'night-stop', level: 'info', hu: 'Az éjszakai hajtómű STOP jelzője be van állítva.' });

  return {
    host: os.hostname(), platform: process.platform, node: process.version, at: now().toISOString(),
    work: main ? { name: main.name, branch: main.branch, ahead: main.ahead, behind: main.behind, dirty: main.dirty } : null,
    board: { name: base(repo), isWorkRoot: boardIsWorkRoot },
    accounts, env, night: { stop }, alarms,
  };
}

module.exports = { situation };
