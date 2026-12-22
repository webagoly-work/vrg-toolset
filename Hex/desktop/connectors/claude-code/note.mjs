// note.mjs: the two-id note, "this session was started by that one". An orchestrator writes it, HEX only reads it (links.mjs).
// One small file per sub-session, <HEX_HOME>\links\sessions\<child>.json. The format in words: docs/hex/SESSION-LINKS.md.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { is } from '../../core/check.mjs';
import { ID } from './scan.mjs';

export const FORMAT = 'hex-session-link', VERSION = 1, MAX_BYTES = 2000;
const id = v => typeof v === 'string' && ID.test(v);
const time = v => typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,9})?)?(Z|[+-]\d\d:\d\d)$/.test(v) && !Number.isNaN(Date.parse(v));
// exactly these keys: a note that carries anything more is not used
const valid = is.shape({ format: v => v === FORMAT, version: v => v === VERSION, child: id, parent: id, at: time });

// → { child, parent }, or null for anything that is not a good note
export function readNote(text) {
  if (typeof text !== 'string' || text.length > MAX_BYTES) return null;
  let j; try { j = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return null; }
  return valid(j) && j.child !== j.parent ? { child: j.child, parent: j.parent } : null;
}

export class NoteError extends Error { constructor(code) { super(code); this.code = code; } }

// → the file's path. Written under a temporary name, then renamed, so HEX never sees half a note.
// A session has one parent for good: a second note with another parent is refused, the same one again changes nothing.
export function writeNote(folder, { child, parent }, at = new Date()) {
  if (!id(child) || !id(parent)) throw new NoteError('bad-id');
  if (child === parent) throw new NoteError('same-id');
  const file = path.join(folder, child + '.json');
  let old = null; try { old = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (old !== null) {
    const n = readNote(old);
    if (n && n.child === child && n.parent === parent) return file;
    throw new NoteError(n ? 'other-parent' : 'other-file');
  }
  fs.mkdirSync(folder, { recursive: true });
  const tmp = path.join(folder, `${child}.${randomUUID().slice(0, 8)}.tmp`);
  try {
    fs.writeFileSync(tmp, JSON.stringify({ format: FORMAT, version: VERSION, child, parent, at: at.toISOString() }) + '\n', { flag: 'wx' });
    fs.renameSync(tmp, file);
  } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  return file;
}
