// check.mjs: value checks shared by the IPC, the stored files and the manifests. A check is (value) => boolean.
// Pure: no Node, no DOM. Everything in core/ can also run in the Android companion's page.

export const isPlain = v => {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
  const p = Object.getPrototypeOf(v);
  return p === null || Object.getPrototypeOf(p) === null;          // also true for an object made in another realm
};
export const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// Size of v as JSON text, or -1 when v is not plain JSON data (or nests deeper than 40).
export function jsonSize(v, depth = 0) {
  if (depth > 40) return -1;
  if (v === null || typeof v === 'boolean') return 5;
  if (typeof v === 'number') return Number.isFinite(v) ? String(v).length : -1;
  if (typeof v === 'string') return JSON.stringify(v).length;
  let n = 2;
  if (Array.isArray(v)) {
    for (const x of v) { const s = jsonSize(x, depth + 1); if (s < 0) return -1; n += s + 1; }
    return n;
  }
  if (!isPlain(v)) return -1;
  for (const k of Object.keys(v)) {
    if (k === '__proto__') return -1;
    const s = jsonSize(v[k], depth + 1);
    if (s < 0) return -1;
    n += JSON.stringify(k).length + 2 + s;
  }
  return n;
}

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/;                 // Windows device names cannot be file names

export const is = {
  bool: v => typeof v === 'boolean',
  int: (a, b) => v => Number.isInteger(v) && v >= a && v <= b,
  num: (a, b) => v => typeof v === 'number' && v >= a && v <= b,
  text: max => v => typeof v === 'string' && v.length <= max,
  label: max => v => typeof v === 'string' && v.trim().length > 0 && v.length <= max,
  oneOf: (...all) => v => all.includes(v),
  // the id of a feature, a document, a command or a connector; also safe as a file name and as a host name
  id: v => typeof v === 'string' && /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(v) && v.length <= 40 && !RESERVED.test(v),
  json: max => v => { const n = jsonSize(v); return n >= 0 && n <= max; },
  nullOr: t => v => v === null || t(v),
  list: (t, max) => v => Array.isArray(v) && v.length <= max && v.every(x => t(x)),
  map: (key, val, max) => v => isPlain(v) && Object.keys(v).length <= max && Object.keys(v).every(k => key(k) && val(v[k])),
  // exactly these keys; the ones named in `optional` may be missing
  shape: (shape, optional = []) => v => isPlain(v)
    && Object.keys(v).every(k => has(shape, k))
    && Object.keys(shape).every(k => (has(v, k) ? shape[k](v[k]) : optional.includes(k))),
};
