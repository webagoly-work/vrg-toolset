// store.mjs: what the phone remembers, by the desktop's rules (desktop/main/storage.mjs and files.mjs): the same folders, the same
// { format, version } files, a .bak of the last good one, and never writing over a newer HEX's or another program's file.
// The host below it is small on purpose; everything that decides anything is here, where node --test reaches it.
//   host.kind                       'android' | 'memory'
//   await host.read(path)           → the text, or null when there is no such file
//   await host.write(path, text)    whole or not at all: after a crash the file is the old one or the new one
// Pure: no Node, no DOM.
import { is, isPlain, has } from './core/check.mjs';
import { pageMaySet, readSettings, unreadable } from './core/settings.mjs';

export const MAX_DOC = 5_000_000;
export class StoreError extends Error { constructor(code) { super('HEX: ' + code); this.code = code; } }

const SETTINGS = { format: 'hex-settings', version: 1, check: d => isPlain(d.values) };
const DOC = {
  format: 'hex-document', version: 1,
  check: is.shape({ format: is.text(40), version: is.int(1, 1), feature: is.id, name: is.id, dataVersion: is.int(1, 9999), savedAt: is.text(40), data: is.json(MAX_DOC) }),
};
const SETTINGS_FILE = 'data/shell/settings.json';
const docFile = (feature, name) => `data/features/${feature}/${name}.json`;

function look(text, kind) {
  if (text === null) return { state: 'missing' };
  let j;
  try { j = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return { state: 'broken' }; }
  if (!isPlain(j) || typeof j.format !== 'string') return { state: 'broken' };
  if (j.format !== kind.format) return { state: 'foreign' };
  if (Number.isInteger(j.version) && j.version > kind.version) return { state: 'newer' };
  if (j.version !== kind.version || !kind.check(j)) return { state: 'broken' };
  return { state: 'ok', doc: j };
}

export async function createStore({ host, features, now = () => new Date() }) {
  const byId = new Map(features.map(f => [f.id, f])), problems = [];
  let queue = Promise.resolve();                                    // one file operation at a time, so two saves never mix
  const inTurn = f => { const p = queue.then(f); queue = p.catch(() => {}); return p; };

  async function readJson(file, kind) {
    const main = look(await host.read(file), kind);
    if (main.state !== 'missing' && main.state !== 'broken') return main;
    const bak = look(await host.read(file + '.bak'), kind);
    if (bak.state === 'ok') return { ...bak, recovered: true };
    return bak.state === 'missing' ? main : bak;
  }
  async function writeJson(file, kind, doc) {
    if (!kind.check(doc)) throw new StoreError('bad-document');
    const text = await host.read(file), was = look(text, kind), bak = look(await host.read(file + '.bak'), kind);
    const blocked = [was, bak].find(s => s.state === 'foreign' || s.state === 'newer');
    if (blocked) throw new StoreError(blocked.state);
    if (was.state === 'ok') await host.write(file + '.bak', text);
    else if (was.state === 'broken') await host.write(file + '.broken-' + now().toISOString().replace(/[:.]/g, '-'), text);   // kept for a look
    await host.write(file, JSON.stringify(doc, null, 1) + '\n');
  }
  function known(a) {
    const f = isPlain(a) && typeof a.feature === 'string' && byId.get(a.feature);
    if (!f || typeof a.name !== 'string' || !has(f.documents, a.name)) throw new StoreError('bad-request');
    return { file: docFile(f.id, a.name), version: f.documents[a.name] };
  }

  const s = await readJson(SETTINGS_FILE, SETTINGS);
  if (s.recovered) problems.push({ file: 'settings', state: 'recovered' }); else if (s.state !== 'ok' && s.state !== 'missing') problems.push({ file: 'settings', state: s.state });
  const kept = s.doc ? s.doc.values : {};                           // keys and values this version cannot use stay in the file
  let settings = readSettings(kept);
  const bad = new Set(unreadable(kept));
  for (const key of bad) problems.push({ file: 'settings', state: 'kept', key });

  const calls = {
    'settings.set': ({ key, value } = {}) => {
      if (!pageMaySet(key, value)) throw new StoreError('bad-request');
      const next = { ...settings, [key]: value }, values = { ...kept, ...next };
      for (const b of bad) if (b !== key) values[b] = kept[b];
      return writeJson(SETTINGS_FILE, SETTINGS, { format: SETTINGS.format, version: SETTINGS.version, values }).then(() => {
        settings = next;
        if (bad.delete(key)) problems.splice(problems.findIndex(p => p.key === key), 1);
      });
    },
    // → null when nothing is saved yet, else { version, data }; an older version is the feature's to convert
    'doc.read': async a => {
      const d = known(a), r = await readJson(d.file, DOC);
      if (r.state === 'missing') return null;
      if (r.state !== 'ok') throw new StoreError(r.state);
      if (r.doc.dataVersion > d.version) throw new StoreError('newer');
      return { version: r.doc.dataVersion, data: r.doc.data };
    },
    'doc.write': async a => {
      const d = known(a);
      if (!is.json(MAX_DOC)(a.data)) throw new StoreError('bad-request');
      const was = await readJson(d.file, DOC);
      if (was.state === 'ok' && was.doc.dataVersion > d.version) throw new StoreError('newer');
      await writeJson(d.file, DOC, { format: DOC.format, version: DOC.version, feature: a.feature, name: a.name, dataVersion: d.version, savedAt: now().toISOString(), data: a.data });
    },
    'connector.call': async () => { throw new StoreError('connector-off'); },   // there is no connector on the phone yet
  };
  return {
    kind: host.kind, problems,
    settings: () => settings,
    // the same shape of answer as the desktop's hexShell.call, so ui/bridge.mjs works on both
    call: (name, args) => inTurn(async () => {
      if (!has(calls, name)) return { ok: false, code: 'bad-request' };
      try { const v = await calls[name](args); return { ok: true, value: v === undefined ? null : v }; }
      catch (e) { return { ok: false, code: typeof e.code === 'string' ? e.code : 'error' }; }
    }),
    settled: () => queue,
  };
}
