// manifest.mjs: feature.json, the contract between the shell and a feature (docs/hex/ARCHITECTURE.md §3).
import { byName } from '../ui/client/names.mjs';
import { is, isPlain, has } from './check.mjs';

export const HOST_IDS = ['shell'];                                  // names the hex-app:// scheme keeps for itself

const page = v => typeof v === 'string' && v.length <= 80 && /^[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9_-]*)*\.html$/i.test(v);
const command = is.shape({ id: is.id, title: is.label(80) });
const unique = list => new Set(list).size === list.length;

const FIELDS = {
  format: is.oneOf('hex-feature'),
  version: is.oneOf(1),
  id: v => is.id(v) && !HOST_IDS.includes(v),
  name: is.label(40),
  about: is.text(200),
  mark: is.label(2),                                               // one or two characters shown beside the name
  order: is.int(0, 9999),
  page,
  commands: v => is.list(command, 50)(v) && unique(v.map(c => c.id)),
  documents: is.map(is.id, is.int(1, 9999), 50),                    // document name → the data version this feature writes
  connectors: v => is.list(is.id, 20)(v) && unique(v),
  phone: v => is.bool(v) || is.shape({ page })(v),                  // true: the same page; { page }: one of its own; false: not on a phone
};
const DEFAULTS = { about: '', order: 1000, page: 'index.html', commands: [], documents: {}, connectors: [], phone: true };

// → { ok: true, feature } or { ok: false, why } with the first field that is wrong
export function readManifest(raw, folder) {
  if (!isPlain(raw)) return { ok: false, why: 'feature.json is not an object' };
  for (const k of Object.keys(raw)) if (!has(FIELDS, k)) return { ok: false, why: 'unknown field "' + k + '"' };
  const m = { ...structuredClone(DEFAULTS), ...raw };
  if (!has(m, 'mark')) m.mark = String(m.name || '').trim().slice(0, 1).toUpperCase();
  for (const k of Object.keys(FIELDS)) if (!has(m, k) || !FIELDS[k](m[k])) return { ok: false, why: 'field "' + k + '" is missing or not valid' };
  if (m.id !== folder) return { ok: false, why: 'the id "' + m.id + '" differs from the folder name "' + folder + '"' };
  return { ok: true, feature: m };
}

export const sortFeatures = list => byName([...list].sort((a, b) => (a.id < b.id ? -1 : 1)), f => f.name).sort((a, b) => a.order - b.order);
