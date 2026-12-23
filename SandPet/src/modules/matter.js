// matter: what the bed in the cube is made of. One record of qualities, each 0..1, and derive() turns it into the numbers
// the bed engine and the grain shader use. The qualities act on each other: moisture makes grains cling (most at half wet,
// where water bridges hold them; soaked, it lubricates instead), a crust holds until it is broken and then gives way,
// thick fluid drags. A new consistency is a new record, never new engine code. docs/sand-pet/MATTER.md maps the whole field.
export const FIELDS = [
  // key, name, group, default, what it does
  ['grain', 'Grain size', 'grain', 0.5, 'from powder to pebbles'],
  ['spread', 'Mixed sizes', 'grain', 0.25, 'all grains alike, or fine and coarse together'],
  ['friction', 'Friction', 'grain', 0.4, 'how steep a slope it holds: glass beads to sharp gravel'],
  ['cohesion', 'Cling', 'grain', 0, 'grains hold to each other: it stands in walls and breaks in lumps'],
  ['clump', 'Clumps', 'grain', 0, 'grains gather into clods'],
  ['crust', 'Crust', 'grain', 0, 'a dry skin that holds until it is broken, then gives way at once'],
  ['wet', 'Moisture', 'between', 0, 'dry, damp (it clings most), soaked (it slides)'],
  ['loosen', 'Loosens when shaken', 'between', 0.5, 'how readily shaking or stirring turns it to fluid'],
  ['settle', 'Stays loose', 'between', 0.7, 'how long it goes on flowing after it was disturbed'],
  ['dust', 'Dust', 'between', 0, 'moving grains are thrown up and hang'],
  ['viscosity', 'Thickness', 'fluid', 0, 'water to honey'],
  ['slosh', 'Slosh', 'fluid', 0.5, 'how long a wave goes on'],
  ['gravity', 'Weight', 'world', 0.5, 'none to twice the usual'],
  ['alive', 'Restless', 'world', 0, 'it never quite lies still'],
  ['terrace', 'Terraces', 'world', 0, 'heights come in steps, as layers or blocks'],
];
export const KEYS = FIELDS.map((f) => f[0]);
export const GROUPS = { grain: 'The grains', between: 'Between grain and fluid', fluid: 'The fluid', world: 'The world' };
const BASE = Object.fromEntries(FIELDS.map((f) => [f[0], f[3]]));
const M = (name, o, tint, tintF) => ({ name, ...BASE, ...o, tint: tint || [0.8, 0.84, 0.92], tintF: tintF || [0.5, 0.78, 0.95] });
export const PRESETS = {
  sand: M('Fine sand', {}),
  dust: M('Dust', { grain: 0.08, spread: 0.1, friction: 0.3, cohesion: 0.12, dust: 0.9, settle: 0.9, gravity: 0.4 }, [0.78, 0.74, 0.68]),
  ash: M('Ash', { grain: 0.12, friction: 0.55, cohesion: 0.2, dust: 0.6, settle: 0.85, gravity: 0.3 }, [0.52, 0.52, 0.55]),
  gravel: M('Gravel', { grain: 1, spread: 0.8, friction: 0.75, loosen: 0.25, settle: 0.3 }, [0.6, 0.62, 0.66]),
  beads: M('Glass beads', { grain: 0.6, spread: 0, friction: 0.05, loosen: 0.7, settle: 0.9 }, [0.75, 0.92, 0.98]),
  dirt: M('Rough dirt', { grain: 0.65, spread: 1, friction: 0.6, cohesion: 0.45, clump: 0.8, wet: 0.25, loosen: 0.3 }, [0.5, 0.38, 0.28]),
  damp: M('Damp sand', { friction: 0.5, cohesion: 0.6, wet: 0.45, clump: 0.3, loosen: 0.3, settle: 0.4 }, [0.66, 0.58, 0.44]),
  mud: M(
    'Wet mud',
    { grain: 0.3, friction: 0.3, cohesion: 0.5, wet: 0.8, clump: 0.25, viscosity: 0.75, slosh: 0.1, loosen: 0.8, settle: 0.85 },
    [0.4, 0.3, 0.22],
    [0.42, 0.34, 0.26],
  ),
  clay: M(
    'Clay',
    { grain: 0.15, friction: 0.5, cohesion: 1, wet: 0.5, loosen: 0.1, settle: 0.2, viscosity: 0.9 },
    [0.72, 0.48, 0.36],
    [0.62, 0.44, 0.34],
  ),
  dried: M(
    'Overdried land',
    { grain: 0.35, friction: 0.6, cohesion: 0.5, crust: 1, clump: 0.9, loosen: 0.15, settle: 0.25, dust: 0.5, terrace: 0.35 },
    [0.74, 0.62, 0.46],
  ),
  quick: M(
    'Quicksand',
    { grain: 0.3, friction: 0.35, wet: 0.95, loosen: 1, settle: 1, viscosity: 0.5, slosh: 0.2 },
    [0.7, 0.62, 0.48],
    [0.62, 0.56, 0.44],
  ),
  snow: M(
    'Snow',
    { grain: 0.35, spread: 0.5, friction: 0.7, cohesion: 0.7, wet: 0.4, clump: 0.4, gravity: 0.35, dust: 0.4, settle: 0.3 },
    [0.94, 0.96, 1],
    [0.7, 0.86, 0.98],
  ),
  honey: M('Honey', { grain: 0.4, friction: 0.3, viscosity: 1, slosh: 0, loosen: 0.7, settle: 0.9 }, [0.86, 0.66, 0.28], [0.92, 0.66, 0.16]),
  oil: M('Oil', { friction: 0.2, viscosity: 0.45, slosh: 0.35, loosen: 0.7 }, [0.34, 0.32, 0.3], [0.24, 0.22, 0.2]),
  // consistencies no real matter has
  voxel: M('Block sand', { grain: 0.9, spread: 0, friction: 0.9, cohesion: 0.3, terrace: 1, loosen: 0.3, settle: 0.3 }, [0.62, 0.86, 0.7]),
  moon: M('Moon dust', { grain: 0.1, friction: 0.7, cohesion: 0.3, gravity: 0.12, dust: 1, settle: 1, slosh: 0.95 }, [0.8, 0.8, 0.84]),
  living: M('Living sand', { friction: 0.3, alive: 1, loosen: 0.8, settle: 0.9, slosh: 0.8, dust: 0.2 }, [0.72, 0.9, 0.84], [0.4, 0.9, 0.8]),
  jelly: M(
    'Jelly',
    { grain: 0.5, spread: 0, friction: 0.2, cohesion: 0.8, wet: 0.5, viscosity: 0.6, slosh: 1, loosen: 0.9, settle: 0.6, alive: 0.15 },
    [0.92, 0.56, 0.74],
    [0.94, 0.5, 0.72],
  ),
};
export const newMatter = (id) => ({ ...PRESETS[id || 'sand'], tint: [...PRESETS[id || 'sand'].tint], tintF: [...PRESETS[id || 'sand'].tintF] });
const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : +x || 0),
  ss = (a, b, x) => {
    x = c01((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
// the engine's numbers. With the default record these are exactly the constants the bed was first written with.
export function derive(m) {
  const bridge = 4 * m.wet * (1 - m.wet),
    soak = ss(0.6, 1, m.wet);
  return {
    mu: (0.1 + 1.25 * m.friction) * (1 - 0.6 * soak), // slope it holds once moving
    yield: 1.6 * m.cohesion * (0.25 + 0.75 * bridge) + 1.3 * m.crust * (1 - m.wet), // what it holds on top of that while at rest
    brk: 0.3 + 0.7 * m.crust, // how much of that hold is lost once it moves
    carry: 0.985 + 0.014 * m.slosh - 0.2 * m.viscosity * m.viscosity, // how much of the fluid's speed lives to the next step
    drag: 0.85 * m.viscosity, // how much slower the fluid answers a slope
    g: 2 * m.gravity,
    loosen: 2 * m.loosen * (1 - 0.6 * m.cohesion * (1 - soak)),
    decay: 0.985 + (m.settle - 0.7) * (m.settle > 0.7 ? 0.04 : 0.05),
    alive: m.alive,
    size: 0.35 + 1.3 * m.grain,
    spread: m.spread,
    clump: m.clump,
    terrace: m.terrace,
    dust: m.dust * (1 - 0.8 * soak),
    tint: m.tint,
    tintF: m.tintF,
  };
}
// one consistency between two
export function mixMatter(a, b, t) {
  const o = { name: t < 0.5 ? a.name : b.name, tint: [0, 0, 0], tintF: [0, 0, 0] };
  for (const k of KEYS) o[k] = a[k] + (b[k] - a[k]) * t;
  for (let i = 0; i < 3; i++) {
    o.tint[i] = a.tint[i] + (b.tint[i] - a.tint[i]) * t;
    o.tintF[i] = a.tintF[i] + (b.tintF[i] - a.tintF[i]) * t;
  }
  return o;
}
// in words, for the status line
export function describe(m) {
  const d = derive(m),
    w = [];
  w.push(m.grain < 0.2 ? 'powdery' : m.grain > 0.75 ? 'coarse' : 'fine');
  if (d.yield > 0.9) w.push(m.crust > 0.5 ? 'crusted' : 'firm');
  else if (d.yield > 0.3) w.push('clinging');
  else w.push('loose');
  w.push(m.wet < 0.15 ? 'dry' : m.wet < 0.65 ? 'damp' : 'soaked');
  if (m.viscosity > 0.6) w.push('thick');
  if (m.gravity < 0.25) w.push('nearly weightless');
  if (m.alive > 0.4) w.push('restless');
  return w.join(', ');
}
// a record that can be saved and shared; a reader refuses what it does not know
export const packMatter = (m) => ({
  format: 'vrg-sandpet-matter',
  version: 1,
  name: m.name,
  ...Object.fromEntries(KEYS.map((k) => [k, Math.round(m[k] * 1000) / 1000])),
  tint: m.tint.map((x) => Math.round(x * 1000) / 1000),
  tintF: m.tintF.map((x) => Math.round(x * 1000) / 1000),
});
export function readMatter(o) {
  if (!o || o.format !== 'vrg-sandpet-matter' || o.version !== 1) return null;
  const m = newMatter('sand');
  m.name = String(o.name || 'Mine').slice(0, 40);
  for (const k of KEYS) if (k in o) m[k] = c01(o[k]);
  for (const t of ['tint', 'tintF']) if (Array.isArray(o[t]) && o[t].length === 3) m[t] = o[t].map(c01);
  return m;
}
