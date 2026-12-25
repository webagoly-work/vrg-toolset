// files.mjs: JSON files that survive a crash. Each opens with { format, version }.
// Write: a temp file is written and flushed, the last good file is copied to <file>.bak, then the temp file takes the name.
// Read: a missing or broken file falls back to its .bak. A file from another program or a newer HEX is never overwritten.
import fs from 'node:fs';
import path from 'node:path';
import { isPlain } from '../core/check.mjs';

export class FileError extends Error { constructor(code, file) { super(code + ': ' + path.basename(file)); this.code = code; } }

const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
// Windows virus scanners and indexers hold fresh files open for a moment
function retry(f) {
  for (let i = 0; ; i++) {
    try { return f(); } catch (e) {
      if (i >= 6 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      pause(15 * 2 ** i);
    }
  }
}

function look(file, kind) {
  let text;
  try { text = retry(() => fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return { state: 'missing' }; throw e; }
  let j;
  try { j = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return { state: 'broken' }; }
  if (!isPlain(j) || typeof j.format !== 'string') return { state: 'broken' };
  if (j.format !== kind.format) return { state: 'foreign' };
  if (Number.isInteger(j.version) && j.version > kind.version) return { state: 'newer' };
  const step = Number.isInteger(j.version) && j.version < kind.version && kind.older && kind.older[j.version];
  if (step) { const doc = step(j); return doc && kind.check(doc) ? { state: 'ok', doc } : { state: 'broken' }; }
  if (j.version !== kind.version || !kind.check(j)) return { state: 'broken' };
  return { state: 'ok', doc: j };
}

// kind = { format, version, check(doc), older? }. older: { 1: doc => the same as this version has it }, so an old file stays readable; it is
// written in the new version at the next save, and the old one is the .bak then. → { state: 'ok' | 'missing' | 'broken' | 'foreign' | 'newer', doc?, recovered? }
export function readJson(file, kind) {
  const main = look(file, kind);
  if (main.state !== 'missing' && main.state !== 'broken') return main;
  const bak = look(file + '.bak', kind);
  if (bak.state === 'ok') return { ...bak, recovered: true };
  return bak.state === 'missing' ? main : bak;
}

const flush = file => { const fd = fs.openSync(file, 'r+'); try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); } };

export function writeJson(file, kind, doc) {
  if (doc.format !== kind.format || doc.version !== kind.version || !kind.check(doc)) throw new FileError('bad-document', file);
  const now = look(file, kind);
  const blocked = [now, look(file + '.bak', kind)].find(s => s.state === 'foreign' || s.state === 'newer');
  if (blocked) throw new FileError(blocked.state, file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  retry(() => fs.writeFileSync(tmp, JSON.stringify(doc, null, 1) + '\n'));
  retry(() => flush(tmp));
  if (now.state === 'ok') {
    retry(() => fs.copyFileSync(file, file + '.bak.tmp'));
    retry(() => flush(file + '.bak.tmp'));
    retry(() => fs.renameSync(file + '.bak.tmp', file + '.bak'));
  } else if (now.state === 'broken') {                              // kept for a look, and it never replaces the good .bak
    retry(() => fs.renameSync(file, file + '.broken-' + new Date().toISOString().replace(/[:.]/g, '-')));
  }
  retry(() => fs.renameSync(tmp, file));
}
