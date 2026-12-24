import { PATTERNS } from './fields.js';
// settings: what the owner has chosen on the page, as one record that is kept on the device and can be read back.
// Kept: the cube (room taken, ratio, hand mode, grain count, shown or not), the body (limbs, grains), the engine, the skin, the shell.
// Written as { format: 'vrg-sandpet-settings', version: 1 }; a record from before it had a name (no format) is still read; any
// other format is refused.
export const SET_KEYS = ['vs', 'ratio', 'mode', 'grains', 'cube', 'limbs', 'body', 'engine', 'trueFluid', 'manners', 'fine', 'view'];
export const VIEWS = ['both', 'cube', 'pet'];
export const VIEW_NAMES = { both: 'Together', cube: 'Cube alone', pet: 'Creature alone' };
// the three renders: the cube and its matter alone, the creature alone, or the one inside the other. S.cube and S.pet follow the view.
export function applyView(S, view) {
  if (VIEWS.includes(view)) S.view = view;
  if (!VIEWS.includes(S.view)) S.view = 'both';
  S.cube = S.view !== 'pet';
  S.pet = S.view !== 'cube';
  return S;
}
export const newSettings = (reducedMotion) => ({
  L: 1, // how fluid the bed is asked to be
  vs: 0.25,
  ratio: 2.8,
  mode: 'look',
  auto: false,
  life: true,
  cube: true,
  pet: true,
  view: 'both',
  limbs: 5,
  limbMode: 0,
  limbAuto: true,
  body: 8192,
  grains: reducedMotion ? 16384 : 32768,
  engine: 'gpu', // 'gpu' Echo's solver on the graphics card, 'grains' the processor's balls, 'bed' the height map
  fine: reducedMotion ? 10 : 28, // how many fine grains each ball of the real-grain engine is drawn as (1: the balls themselves)
  manners: true, // small quick movements (spider.js)
  trueFluid: true, // in the fluid state the grains weigh how crowded they are (grains.js), not only bump
  shell: { cover: 1, free: 0.3, fuse: 0.4, smooth: 0.3, edge: 0.2, gloss: 0.8, pattern: 'spots' },
  skin: { amt: 0, fuse: 0.45, smooth: 0.5, edge: 0.3, gloss: 0.4, deep: 0.5, hide: false },
});
export function packSettings(S) {
  const o = { format: 'vrg-sandpet-settings', version: 1 };
  for (const k of SET_KEYS) o[k] = S[k];
  o.skin = { ...S.skin };
  o.shell = { ...S.shell };
  return o;
}
// read a kept record into S: only keys it knows, only values of the kind it expects. Returns false when the record is refused.
export function readSettings(S, o) {
  if (!o || typeof o !== 'object') return false;
  if ('format' in o && (o.format !== 'vrg-sandpet-settings' || o.version !== 1)) return false;
  for (const k of SET_KEYS) if (k in o && typeof o[k] === typeof S[k]) S[k] = o[k];
  if (o.skin) for (const k in S.skin) if (typeof o.skin[k] === typeof S.skin[k]) S.skin[k] = o.skin[k];
  if (o.shell) for (const k in S.shell) if (typeof o.shell[k] === 'number' && typeof S.shell[k] === 'number') S.shell[k] = o.shell[k];
  if (o.shell && PATTERNS.includes(o.shell.pattern)) S.shell.pattern = o.shell.pattern;
  // a record from before the three views knew only whether the cube was there
  if (!('view' in o) && o.cube === false) S.view = 'pet';
  applyView(S);
  return true;
}
