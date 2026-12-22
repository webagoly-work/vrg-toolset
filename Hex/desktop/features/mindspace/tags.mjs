// tags.mjs: the format of tags.json, hex-mindspace-tags v1. Tags are data: a new category is a new entry there, not new code.
//   layers  one entry per layer of the source: code, the tags it carries (several allowed), its shape, and its stage on the work's path
//   tags    one entry per category; `view` is the template the category starts with
//   ring    how far from the core the category lies, 0 = the core. Round 1 only checks it. The view of everything can lay the rings outwards,
//           and its flipped version is the same rings read the other way round, so no other data is needed for it.
//   name    of a tag made later; the one shipped here has its name in text.mjs
import { AXES } from './axes.mjs';
import { SHAPES } from './shapes.mjs';

export const LINKS = ['flows', 'chosen', 'off'];
const text = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
const id = v => typeof v === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(v);
const whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
const only = (o, ...keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => keys.includes(k));
const unique = list => new Set(list).size === list.length;

export const validTemplate = v => only(v, 'x', 'y', 'links') && AXES.includes(v.x) && AXES.includes(v.y) && v.x !== v.y && LINKS.includes(v.links);

// → { ok: true, tags, layers } or { ok: false, why }
export function readTags(d) {
  const no = why => ({ ok: false, why });
  if (!only(d, 'format', 'version', 'layers', 'tags') || d.format !== 'hex-mindspace-tags') return no('not a tag file');
  if (d.version !== 1) return no('version ' + d.version);
  if (!Array.isArray(d.tags) || !d.tags.length || !Array.isArray(d.layers)) return no('no tags or no layers');
  for (const t of d.tags) if (!only(t, 'id', 'name', 'ring', 'view') || !id(t.id) || !whole(t.ring, 20) || ('name' in t && !text(t.name, 60)) || !validTemplate(t.view)) return no('tag ' + (t && t.id));
  const known = d.tags.map(t => t.id);
  for (const l of d.layers) {
    if (!only(l, 'code', 'tags', 'shape', 'stage') || !/^[A-Z]$/.test(l.code) || !whole(l.stage, 99) || !Object.hasOwn(SHAPES, l.shape)) return no('layer ' + (l && l.code));
    if (!Array.isArray(l.tags) || !unique(l.tags) || !l.tags.every(t => known.includes(t))) return no('tags of layer ' + l.code);
  }
  if (!unique(known) || !unique(d.layers.map(l => l.code))) return no('something is listed twice');
  return { ok: true, tags: d.tags, layers: [...d.layers].sort((a, b) => a.stage - b.stage) };
}
export const layersOf = (t, tag) => t.layers.filter(l => l.tags.includes(tag));
