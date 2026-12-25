// scan.mjs: finds and reads the session records: <config>/projects/<folder>/<session id>.jsonl. Read only; nothing there is ever written.
// Only the beginning and the end of a long record is read, and a record is read again only when it has changed.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readRecord } from './records.mjs';
import { WINDOW } from '../../features/sessions/heat.mjs';

export const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEAD = 64 * 1024, TAIL = 384 * 1024, TAIL_MAX = 6 * 1024 * 1024;
const FULL_EVERY = 15_000, HOT = 25;

async function pool(items, n, f) { const it = items[Symbol.iterator](); await Promise.all(Array.from({ length: n }, async () => { for (const x of it) await f(x); })); }

async function part(h, from, to) { const b = Buffer.alloc(to - from); let n = 0; while (n < b.length) { const r = await h.read(b, n, b.length - n, from + n); if (!r.bytesRead) break; n += r.bytesRead; } return b.toString('utf8', 0, n); }
export async function readFacts(file, now = Date.now()) {
  const h = await fs.open(file, 'r');
  try {
    const { size } = await h.stat();
    if (size <= HEAD + TAIL) return readRecord(await part(h, 0, size));
    const head = await part(h, 0, HEAD);
    for (let len = TAIL; ; len *= 4) {                              // one long line (a picture) can fill the end: then look further back
      const n = Math.min(len, size - HEAD, TAIL_MAX), f = readRecord(head, await part(h, size - n, size));
      const more = len === TAIL && f.lastAt > now - WINDOW && f.heatFrom > now - WINDOW;   // a busy one: one step further, for the whole strip
      if ((f.turn && !more) || n === size - HEAD || n === TAIL_MAX) return f;
    }
  } finally { await h.close(); }
}

export function createScan({ dir, now = Date.now, days = 7, max = 80 }) {
  const root = path.join(dir, 'projects'), all = new Map();          // id → { id, file, mtime, size, facts, read, helperAt }
  let fullAt = 0, older = 0, state = 'new';

  async function stat(id, file) {
    try {
      const s = await fs.stat(file), o = all.get(id);
      if (!s.isFile() || !s.size) return;
      if (o && o.file !== file && o.mtime >= s.mtimeMs) return;       // the same session under two folders: the newer record counts
      all.set(id, { helperAt: 0, facts: null, read: '', ...o, id, file, mtime: s.mtimeMs, size: s.size });
    } catch (e) { if (e.code === 'ENOENT' && all.get(id)?.file === file) all.delete(id); }
  }
  async function full() {
    let dirs;
    try { dirs = await fs.readdir(root, { withFileTypes: true }); state = 'ok'; } catch (e) { state = e.code === 'ENOENT' ? 'missing' : 'unreadable'; all.clear(); return; }
    const files = [], here = new Set();
    await pool(dirs.filter(d => d.isDirectory()), 16, async d => {
      try { for (const n of await fs.readdir(path.join(root, d.name))) if (n.endsWith('.jsonl') && ID.test(n.slice(0, -6))) { files.push([n.slice(0, -6), path.join(root, d.name, n)]); here.add(n.slice(0, -6)); } } catch { /* gone meanwhile */ }
    });
    for (const id of all.keys()) if (!here.has(id)) all.delete(id);
    await pool(files, 16, ([id, f]) => stat(id, f));
  }
  const newest = () => [...all.values()].sort((a, b) => b.mtime - a.mtime);

  return {
    get state() { return state; }, get older() { return older; },
    // `also`: ids that are wanted whatever their age (the sessions HEX has started)
    async refresh(also = [], running = []) {                       // a session HEX runs now is looked for at once, not only at the next full round
      if (now() - fullAt >= FULL_EVERY || running.some(k => !all.has(k))) { await full(); fullAt = now(); } else await pool(newest().slice(0, HOT), 8, s => stat(s.id, s.file));
      const list = newest(), young = list.filter(s => now() - s.mtime < days * 86_400_000).slice(0, max), keep = new Set(also);
      const shown = [...young, ...list.filter(s => keep.has(s.id) && !young.includes(s))];
      older = list.length - shown.length;
      await pool(shown, 4, async s => {
        const key = s.mtime + ':' + s.size;
        if (s.read !== key) try { s.facts = await readFacts(s.file, now()); s.read = key; } catch { /* busy or gone: the next round */ }
        if (s.facts && s.facts.pending.some(p => /^(Agent|Task|Workflow)$/.test(p.tool))) s.helperAt = await helpers(s.file);
      });
      return shown.filter(s => s.facts);
    },
  };
}
// the last sign of life of a session's helpers: they write records of their own beside it
async function helpers(file) {
  const dir = path.join(file.slice(0, -6), 'subagents');
  let at = 0;
  try { for (const n of (await fs.readdir(dir)).slice(-200)) at = Math.max(at, (await fs.stat(path.join(dir, n))).mtimeMs); } catch { /* none */ }
  return at;
}
