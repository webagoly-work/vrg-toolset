// links.mjs: who started whom. It is never guessed: a link comes from a source below, or there is none.
// A source is { id, always?, start?, refresh?(wanted, force), forget?(), about?(), parentOf(child) }. parentOf answers the parent's id, '' when it
// knows that no parent may be shown (two notes that contradict each other), or undefined when it does not know. The first source that knows counts,
// so the surer one stands first. `start` is whether it is on before the person has chosen; `always` cannot be switched off.
// The page (features/sessions/family.mjs) sorts out loops and parents that are not on the list.
import fs from 'node:fs/promises';
import path from 'node:path';
import { is, has } from '../../core/check.mjs';
import { readJson, writeJson } from '../../main/files.mjs';
import { readNote, MAX_BYTES } from './note.mjs';

const KIND = { format: 'hex-claude-links', version: 1, check: is.shape({ format: is.text(40), version: is.int(1, 1), on: is.map(is.id, is.bool, 20) }) };
const MAX_NOTES = 1000;

// a session started from an orchestrator's page in HEX: noted in HEX's own file (store.mjs)
const hexStarts = store => ({ id: 'hex', always: true, parentOf: k => store.get(k)?.parent || undefined });

// the notes of orchestrators outside HEX (note.mjs). Nothing in the folder is trusted: a bad note is counted and left out.
function notes({ folder, now, pause, max }) {
  const known = new Map();                                          // file name → { key, note }
  let parents = new Map(), readAt = 0, round = 0, about = { state: 'none', read: 0, bad: 0, skipped: 0 };
  const forget = () => { round++; known.clear(); parents = new Map(); readAt = 0; about = { state: 'none', read: 0, bad: 0, skipped: 0 }; };
  async function one(name) {
    const file = path.join(folder, name);
    try {
      const s = await fs.lstat(file), key = s.mtimeMs + ':' + s.size, o = known.get(name);
      if (o && o.key === key) return;
      known.set(name, { key, note: s.isFile() && s.size <= MAX_BYTES ? readNote(await fs.readFile(file, 'utf8')) : null });
    } catch (e) { if (e.code === 'ENOENT') known.delete(name); }     // busy: what was known stays, the next round reads it
  }
  return {
    id: 'notes', start: true, forget, about: () => about,
    parentOf: k => parents.get(k),
    async refresh(wanted, force) {
      if (!folder || (!force && now() - readAt < pause)) return;
      readAt = now();
      const mine = ++round;
      let all;
      try { all = (await fs.readdir(folder)).filter(n => n.endsWith('.json')); } catch (e) { const at = readAt; forget(); readAt = at; if (e.code !== 'ENOENT') about.state = 'unreadable'; return; }
      const first = new Set(wanted.map(k => k + '.json'));           // with too many files, those of the sessions on the screen are read first
      const names = all.length > max ? [...all.filter(n => first.has(n)), ...all.filter(n => !first.has(n))].slice(0, max) : all, here = new Set(names);
      for (const n of known.keys()) if (!here.has(n)) known.delete(n);
      await Promise.all(names.map(one));
      if (mine !== round) return;                                    // switched off, or read again, meanwhile
      const next = new Map(); let read = 0, bad = 0;
      for (const { note } of known.values()) {
        if (!note) { bad++; continue; }
        read++;
        next.set(note.child, next.has(note.child) && next.get(note.child) !== note.parent ? '' : note.parent);
      }
      parents = next; about = { state: 'ok', read, bad, skipped: all.length - names.length };
    },
  };
}

// folder: where the notes are (main/main.mjs says it); home: the connector's own folder, for the one setting `on`
export function createLinks({ home, folder = '', store, now = Date.now, pause = 10_000, max = MAX_NOTES }) {
  // The plug point: a further source goes into this list, with its words in features/sessions/text.mjs (T.sources). Nothing else changes.
  // Considered and not built: the Dev Night registry (docs/hex/SESSIONS-MULTI.md, section 3, source C). It would start as off.
  const sources = [hexStarts(store), notes({ folder, now, pause, max })];
  const file = path.join(home, 'links.json'), r = readJson(file, KIND);
  let set = r.state === 'ok' ? r.doc.on : {};
  const isOn = s => s.always === true || (has(set, s.id) ? set[s.id] : s.start === true);
  return {
    parentOf(k) { for (const s of sources) if (isOn(s)) { const p = s.parentOf(k); if (p !== undefined) return p === k ? '' : p; } return ''; },
    async refresh(wanted, force = false) { for (const s of sources) if (s.refresh && isOn(s)) await s.refresh(wanted, force); },
    list: () => sources.map(s => ({ id: s.id, always: s.always === true, on: isOn(s), ...(s.about ? s.about() : {}) })),
    canTurn: id => sources.some(s => s.id === id && !s.always),
    turn(id, on) {
      const next = { ...set, [id]: on };
      writeJson(file, KIND, { format: KIND.format, version: KIND.version, on: next });
      set = next;
      if (!on) sources.find(s => s.id === id).forget?.();           // switched off, nothing of it stays in memory
    },
  };
}
