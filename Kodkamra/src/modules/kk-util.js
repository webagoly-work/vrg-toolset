// kk-util: small maths every Ködkamra module shares. No page, no globals.
// A seeded generator (mulberry32): the same seed gives the same numbers on every machine, so a recipe is repeatable.
export function kkRng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// a number from a string (FNV-1a), to give each node of a recipe its own seed
export function kkHash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
export const kkClamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const kkSmooth = (t) => {
  const u = kkClamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
// spread the low 10 bits of v so that two zero bits follow each bit
function kkPart(v) {
  v &= 1023;
  v = (v | (v << 16)) & 0x030000ff;
  v = (v | (v << 8)) & 0x0300f00f;
  v = (v | (v << 4)) & 0x030c30c3;
  v = (v | (v << 2)) & 0x09249249;
  return v;
}
// the place of a point on a space-filling curve (Morton, 30 bits) inside the box lo..hi
export function kkMorton(x, y, z, lo, hi) {
  const q = (v, k) => {
    const d = hi[k] - lo[k];
    return d > 0 ? Math.min(1023, Math.max(0, Math.floor(((v - lo[k]) / d) * 1024))) : 0;
  };
  return (kkPart(q(x, 0)) | (kkPart(q(y, 1)) << 1) | (kkPart(q(z, 2)) << 2)) >>> 0;
}

// ---- parameters: one description for an operator's, a look's or a morph's settings.
// A schema is { name: { type, default, min?, max?, options? } }; type is number, int, bool, vec3, color, choice or text.
// The same description later draws the panel (S8) and checks a patch before it is applied.
export function checkParams(schema, params, where = '') {
  for (const k of Object.keys(params || {})) {
    const d = schema[k],
      v = params[k];
    if (!d) return where + k + ': no such setting';
    if (d.type === 'number' || d.type === 'int') {
      if (typeof v !== 'number' || !Number.isFinite(v)) return where + k + ' is not a number';
      if (d.type === 'int' && Math.floor(v) !== v) return where + k + ' is not whole';
      if (d.min !== undefined && v < d.min) return where + k + ' is under ' + d.min;
      if (d.max !== undefined && v > d.max) return where + k + ' is over ' + d.max;
    } else if (d.type === 'bool') {
      if (typeof v !== 'boolean') return where + k + ' is not true or false';
    } else if (d.type === 'vec3' || d.type === 'color') {
      if (!Array.isArray(v) || v.length !== 3 || v.some((x) => typeof x !== 'number' || !Number.isFinite(x))) return where + k + ' is not three numbers';
      if (d.type === 'color' && v.some((x) => x < 0 || x > 1)) return where + k + ' is not a colour (0..1)';
    } else if (d.type === 'choice') {
      if (!d.options.includes(v)) return where + k + ' is not one of ' + d.options.join(', ');
    } else if (d.type === 'text') {
      if (typeof v !== 'string') return where + k + ' is not text';
    } else return where + k + ': unknown type ' + d.type;
  }
  return '';
}
// the settings with every default filled in
export function fillParams(schema, params) {
  const o = {};
  for (const k of Object.keys(schema)) o[k] = params && params[k] !== undefined ? params[k] : schema[k].default;
  return o;
}
