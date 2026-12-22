// store.mjs: which sessions HEX has started (its own file, outside the repo). No message and no answer is kept here, only how to find and
// continue a session. One that was running when HEX stopped has no end written; at the next start it is marked as cut off.
import path from 'node:path';
import { is } from '../../core/check.mjs';
import { readJson, writeJson } from '../../main/files.mjs';
import { ID } from './scan.mjs';

const one = is.shape({ id: v => typeof v === 'string' && ID.test(v), name: is.text(120), cwd: is.text(1000), model: is.text(80), mode: is.text(40),
  startedAt: is.int(0, 1e14), endedAt: is.int(0, 1e14), cut: is.bool, parent: v => v === '' || (typeof v === 'string' && ID.test(v)) });
// version 2 (2026-12-23) added `parent`: the session from whose page this one was started, or ''
const KIND = { format: 'hex-claude-sessions', version: 2, check: d => is.list(one, 1000)(d.sessions),
  older: { 1: d => (Array.isArray(d.sessions) ? { ...d, version: 2, sessions: d.sessions.map(s => ({ ...s, parent: '' })) } : null) } };

export function createStore(home, now = Date.now) {
  const file = path.join(home, 'sessions.json'), r = readJson(file, KIND);
  const list = r.state === 'ok' ? r.doc.sessions : [];
  const save = () => writeJson(file, KIND, { format: KIND.format, version: KIND.version, sessions: list });
  const open = list.filter(s => !s.endedAt);
  if (open.length) { for (const s of open) { s.endedAt = now(); s.cut = true; } save(); }
  return {
    list: () => list, get: id => list.find(s => s.id === id),
    put(s) { const i = list.findIndex(x => x.id === s.id); if (i >= 0) list.splice(i, 1); list.unshift(s); list.splice(500); save(); },
    drop(id) { const i = list.findIndex(x => x.id === id); if (i >= 0) { list.splice(i, 1); save(); } },
    end(id, cut) { const s = list.find(x => x.id === id); if (s) { s.endedAt = now(); s.cut = cut; save(); } },
  };
}
