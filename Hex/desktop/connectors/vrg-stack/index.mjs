// The connector to the VRG Stack: reads one file, stack.json, and only reads it. Where that is, the person chooses; nothing is guessed.
// The file holds the person's own prompts and client names: nothing of it is written to a log, an error or HEX's own files.
import fs from 'node:fs';
import path from 'node:path';
import { is } from '../../core/check.mjs';
import { ConnectorError } from '../../core/connectors.mjs';
import { readJson, writeJson } from '../../main/files.mjs';
import { T } from '../../features/mindspace/text.mjs';
import { parseStack, batchOf, itemOf, findIn } from './read.mjs';

const PLACE = { format: 'hex-vrg-stack', version: 1, check: d => typeof d.folder === 'string' && d.folder.length <= 1000 };
const MAX = 200_000_000, NAME = 'stack.json';
const fail = code => { throw new ConnectorError(code); };
const none = v => v === null, layers = v => is.list(x => typeof x === 'string' && /^[A-Z]$/.test(x), 26)(v) && v.length > 0;

// the folder itself, a checkout's Stack/out, or Stack; only a folder on this PC (a network path could send the sign-in elsewhere)
const placesIn = folder => ['', 'out', path.join('Stack', 'out')].map(p => path.join(folder, p, NAME));
const local = folder => /^[a-z]:[\\/]/i.test(folder) && !/[\u0000-\u001f]/.test(folder);

export function createVrgStack() {
  let host = null, folder = '', kept = null, reading = null;        // kept: { file, mtime, graph }
  const placeFile = () => path.join(host.home, 'place.json');
  const statOf = async file => { try { const s = await fs.promises.stat(file); return s.isFile() ? s : null; } catch { return null; } };
  async function find(dir) { for (const f of placesIn(dir)) { const s = await statOf(f); if (s) return { file: f, mtime: s.mtimeMs, size: s.size }; } return null; }

  async function load() {
    if (!folder) fail('no-place');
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
  async function status() {
    const at = folder ? await find(folder) : null;
    return { folder, found: !!at, stamp: at ? Math.round(at.mtime) : 0 };
  }
  async function use(dir) {
    if (!local(dir)) fail('bad-place');
    const at = await find(dir);
    if (!at) fail('no-file');
    writeJson(placeFile(), PLACE, { format: PLACE.format, version: PLACE.version, folder: dir });
    folder = dir; kept = null;
    return status();
  }

  return {
    id: 'vrg-stack', name: T.connector.name, about: T.connector.about,
    actions: {
      status: { check: none, run: status },
      pick: { check: none, async run() { const dir = host.pickFolder ? await host.pickFolder() : null; return dir ? use(dir) : null; } },
      use: { check: is.shape({ folder: is.label(1000) }), run: a => use(a.folder.trim()) },
      batch: { check: is.shape({ layers }), run: async a => batchOf(await graph(), a.layers) },
      item: { check: is.shape({ id: is.label(200), layers }), run: async a => itemOf(await graph(), a.id, a.layers) },
      find: { check: is.shape({ words: is.label(100), layers }), run: async a => findIn(await graph(), a.words, a.layers) },
    },
    start(h) { host = h; const r = readJson(placeFile(), PLACE); folder = r.state === 'ok' ? r.doc.folder : ''; },
    stop() { kept = null; folder = ''; },
  };
}
