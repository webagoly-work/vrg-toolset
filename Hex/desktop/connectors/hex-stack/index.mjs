// The connector to the Hex Stack: reads one file, stack.json, and only reads it. It looks where Hex/stack/build.js writes (HEX_STACK_HOME, else
// the folder `stack` in HEX's home); the person can choose another folder instead.
// The file holds the person's own prompts and client names: nothing of it is written to a log, an error or HEX's own files.
import fs from 'node:fs';
import path from 'node:path';
import { is } from '../../core/check.mjs';
import { ConnectorError } from '../../core/connectors.mjs';
import { readJson, writeJson } from '../../main/files.mjs';
import { T } from '../../features/mindspace/text.mjs';
import { parseStack, batchOf, inParts, itemOf, findIn } from './read.mjs';

const PLACE = { format: 'hex-stack-place', version: 1, check: d => typeof d.folder === 'string' && d.folder.length <= 1000 };
const MAX = 200_000_000, NAME = 'stack.json';
const PART = 4_000_000;                                             // one answer: core/connectors.mjs lets 5 MB through
const MOST = 60_000;                                                // items in one picture; above it the page gets a reason instead
const fail = code => { throw new ConnectorError(code); };
const none = v => v === null, layers = v => is.list(x => typeof x === 'string' && /^[A-Z]$/.test(x), 26)(v) && v.length > 0;

// the folder itself or the `out` in it; only a folder on this PC (a network path could send the sign-in elsewhere)
const placesIn = folder => ['', 'out'].map(p => path.join(folder, p, NAME));
const local = folder => /^[a-z]:[\\/]/i.test(folder) && !/[\u0000-\u001f]/.test(folder);

export function createHexStack() {
  let host = null, chosen = '', kept = null, reading = null, cut = null;   // kept: { file, mtime, graph }; chosen: '' = the usual place; cut: the last batch in parts
  // host.home is <HEX's home>/data/connectors/<id> (main/main.mjs)
  const usual = () => path.resolve(process.env.HEX_STACK_HOME || path.join(host.home, '..', '..', '..', 'stack')), place = () => chosen || usual();
  const placeFile = () => path.join(host.home, 'place.json');
  const statOf = async file => { try { const s = await fs.promises.stat(file); return s.isFile() ? s : null; } catch { return null; } };
  async function find(dir) { for (const f of placesIn(dir)) { const s = await statOf(f); if (s) return { file: f, mtime: s.mtimeMs, size: s.size }; } return null; }

  async function load() {
    const folder = place();
    if (!local(folder)) fail('bad-place');
    const at = await find(folder);
    if (!at) fail('no-file');
    if (kept && kept.file === at.file && kept.mtime === at.mtime) return kept;
    if (at.size > MAX) fail('too-big');
    let source;
    try { source = await fs.promises.readFile(at.file, 'utf8'); } catch { fail('no-file'); }
    const r = parseStack(source);
    if (!r.ok) fail(r.why === 'schema' ? 'other-schema' : 'broken-file');
    kept = { file: at.file, mtime: at.mtime, graph: r.graph };
    return kept;
  }
  const graph = async () => { if (!reading) reading = load().finally(() => { reading = null; }); return (await reading).graph; };   // one reading at a time
  // The first answer has everything about the batch, its first items and how many parts there are; the rest is asked for part by part. stamp
  // keeps the parts of two builds from being put together.
  async function batch({ layers: want, part = 0, stamp = 0 }) {
    const g = await graph(), at = Math.round(kept.mtime), key = [...want].sort().join('');
    if (part && stamp !== at) fail('changed');
    if (!cut || cut.graph !== g || cut.key !== key) {
      const b = batchOf(g, want);
      if (b.items.length > MOST) fail('too-many');
      cut = { graph: g, key, ...inParts(b, PART) };
    }
    if (part >= cut.parts.length) fail('changed');
    return part ? cut.parts[part] : { ...cut.head, ...cut.parts[0], parts: cut.parts.length, stamp: at };
  }
  async function status() {
    const folder = place(), at = local(folder) ? await find(folder) : null;
    return { folder, usual: !chosen, found: !!at, stamp: at ? Math.round(at.mtime) : 0 };
  }
  // dir: as a person gives it. Explorer's "Copy as path" puts it in quotes, and it may be the file itself instead of its folder.
  async function use(dir) {
    dir = dir.trim().replace(/^"(.*)"$/, '$1').trim();
    if (local(dir) && path.basename(dir).toLowerCase() === NAME) dir = path.dirname(dir);
    if (!local(dir)) fail('bad-place');
    const at = await find(dir);
    if (!at) fail('no-file');
    return keep(dir);
  }
  function keep(dir) {
    writeJson(placeFile(), PLACE, { format: PLACE.format, version: PLACE.version, folder: dir });
    chosen = dir; kept = cut = null;
    return status();
  }

  return {
    id: 'hex-stack', name: T.connector.name, about: T.connector.about,
    actions: {
      status: { check: none, run: status },
      pick: { check: none, async run() { const dir = host.pickFolder ? await host.pickFolder() : null; return dir ? use(dir) : null; } },
      use: { check: is.shape({ folder: is.label(1000) }), run: a => use(a.folder) },
      usual: { check: none, run: () => keep('') },
      batch: { check: is.shape({ layers, part: is.int(0, 999), stamp: is.int(0, Number.MAX_SAFE_INTEGER) }, ['part', 'stamp']), run: batch },
      item: { check: is.shape({ id: is.label(200), layers }), run: async a => itemOf(await graph(), a.id, a.layers) },
      find: { check: is.shape({ words: is.label(100), layers }), run: async a => findIn(await graph(), a.words, a.layers) },
    },
    start(h) { host = h; const r = readJson(placeFile(), PLACE); chosen = r.state === 'ok' ? r.doc.folder : ''; },
    stop() { kept = cut = null; chosen = ''; },
  };
}
