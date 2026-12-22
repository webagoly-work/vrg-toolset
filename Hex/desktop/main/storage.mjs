// storage.mjs: everything HEX remembers, in one folder outside the repo:
//   <home>/data/shell/settings.json, layout.json      <home>/data/features/<feature>/<document>.json      <home>/chromium (the engine's own)
import path from 'node:path';
import { is, isPlain } from '../core/check.mjs';
import { readSettings, unreadable, KEYS } from '../core/settings.mjs';
import { emptyLayout, validLayout } from '../core/layout.mjs';
import { readJson, writeJson, FileError } from './files.mjs';

export const MAX_DOC = 5_000_000;

const SETTINGS = { format: 'hex-settings', version: 1, check: d => isPlain(d.values) };
const LAYOUT = { format: 'hex-layout', version: 1, check: validLayout };
const DOC = {
  format: 'hex-document', version: 1,
  check: is.shape({ format: is.text(40), version: is.int(1, 1), feature: is.id, name: is.id, dataVersion: is.int(1, 9999), savedAt: is.text(40), data: is.json(MAX_DOC) }),
};

export const inside = (parent, child) => {
  const r = path.relative(path.resolve(parent), path.resolve(child));
  return r === '' || (r.split(path.sep)[0] !== '..' && !path.isAbsolute(r));
};

export function createStorage({ home, repo }) {
  if (!path.isAbsolute(home)) throw new Error('the storage folder must be a full path');
  if (inside(repo, home)) throw new Error('the storage folder must be outside the program folder: ' + home);
  const shellFile = n => path.join(home, 'data', 'shell', n + '.json');
  const docFile = (f, n) => path.join(home, 'data', 'features', f, n + '.json');
  const problems = [];                                              // what could not be read at start; the settings page shows it

  const s = readJson(shellFile('settings'), SETTINGS), l = readJson(shellFile('layout'), LAYOUT);
  for (const [name, r] of [['settings', s], ['layout', l]]) if (r.recovered) problems.push({ file: name, state: 'recovered' }); else if (r.state !== 'ok' && r.state !== 'missing') problems.push({ file: name, state: r.state });
  let settings = readSettings(s.doc && s.doc.values), layout = l.doc || emptyLayout();
  const kept = isPlain(s.doc && s.doc.values) ? s.doc.values : {};   // keys this version does not know stay in the file
  const bad = new Set(unreadable(kept));                            // and so does a value it cannot use, until that setting is changed
  for (const key of bad) problems.push({ file: 'settings', state: 'kept', key });

  return {
    home, problems,
    settings: () => settings,
    layout: () => layout,
    setSetting(k, v) {
      if (!KEYS[k] || !KEYS[k].check(v)) throw new FileError('bad-document', shellFile('settings'));
      const next = { ...settings, [k]: v };
      const values = { ...kept, ...next };
      for (const b of bad) if (b !== k) values[b] = kept[b];
      writeJson(shellFile('settings'), SETTINGS, { format: SETTINGS.format, version: SETTINGS.version, values });
      settings = next;
      if (bad.delete(k)) problems.splice(problems.findIndex(p => p.key === k), 1);
    },
    setLayout(next) { writeJson(shellFile('layout'), LAYOUT, next); layout = next; },

    // → null when nothing is saved yet, else { version, data }. An older version is handed over as it is: the feature converts it.
    readDoc(feature, name) {
      const f = docFile(feature.id, name), r = readJson(f, DOC);
      if (r.state === 'missing') return null;
      if (r.state !== 'ok') throw new FileError(r.state, f);
      if (r.doc.dataVersion > feature.documents[name]) throw new FileError('newer', f);
      return { version: r.doc.dataVersion, data: r.doc.data };
    },
    writeDoc(feature, name, data) {
      const f = docFile(feature.id, name), now = readJson(f, DOC);
      if (now.state === 'ok' && now.doc.dataVersion > feature.documents[name]) throw new FileError('newer', f);
      writeJson(f, DOC, { format: DOC.format, version: DOC.version, feature: feature.id, name, dataVersion: feature.documents[name], savedAt: new Date().toISOString(), data });
    },
  };
}
