// forms: the forms the entity can take and how fast each travels. Their inner shape is in skeleton.js, their limbs in limbs.js.
// Two families. Corporeal: creatures with a working body. Incorporeal: blobs of itself with no creature in them, the forms
// it has before it can hold a body (the sigil steps) and the ones it slips back into as it fades.
export const NAMES = {
  mine: 'Mine',
    ideoform: 'Ideoform',
    orb: 'Orb',
    amoeba: 'Amoeba',
    aurora: 'Vapour',
    veil: 'Veil',
    twin: 'Twin',
    flock: 'Murmuration',
    storm: 'Obscurus',
    fish: 'Angelfish',
    medusa: 'Medusa',
    bat: 'Bat',
    spider: 'Spider',
    platelet: 'Platelet',
  },
  FORMS = Object.keys(NAMES).filter((f) => f !== 'mine'); // 'mine' is there only once a body has been made
export const INCORP = ['orb', 'amoeba', 'aurora', 'veil', 'twin', 'flock', 'storm'],
  isIncorp = (f) => INCORP.includes(f);
export const SPEED = {
  mine: 0.2,
  ideoform: 0.2,
  orb: 0.18,
  amoeba: 0.12,
  aurora: 0.5,
  veil: 0.16,
  twin: 0.15,
  flock: 0.42,
  storm: 0.5,
  fish: 0.38,
  medusa: 0.3,
  bat: 0.62,
  spider: 0.22,
  platelet: 0.25,
};
export const DOING = {
  mine: 'being the shape it was given',
  ideoform: 'hovering',
  orb: 'turning slowly',
  amoeba: 'creeping',
  aurora: 'drifting',
  veil: 'waving like a curtain',
  twin: 'dividing and joining',
  flock: 'wheeling like a flock',
  storm: 'roiling',
  fish: 'swimming',
  medusa: 'kicking upward',
  bat: 'flying',
  spider: 'walking',
  platelet: 'floating',
};
// how each form holds its grains: pull (1 = firm), noise (restlessness), orbit (how they circle), white (0..1 paleness), dark (0..1 smoke), mist (extra shedding)
// flex: how far the body bends along its spine, the path its head has just taken (0 = a rigid body)
const F = (pull, noise, orbit, white, dark, mist, flex) => ({ pull, noise, orbit, white, dark, mist, flex });
export const FEEL = {
  mine: F(1, 0, 1, 0, 0, 0, 0.5), // a body the user made (anatomy.js): its feel is set from how it was drawn
  ideoform: F(1, 0, 1, 0, 0, 0, 0.5),
  orb: F(1, 0.1, 2.6, 0.35, 0, 0, 0.3),
  amoeba: F(0.75, 0.25, 0.5, 0.15, 0, 0, 0.6),
  aurora: F(1, 0.25, 1, 0.7, 0, 0.5, 0),
  veil: F(0.9, 0.2, 0.4, 0.55, 0, 0.3, 0.8),
  twin: F(0.8, 0.2, 1.4, 0.25, 0, 0, 0.4),
  flock: F(0.55, 0.9, 2.4, 0.3, 0, 0.6, 1),
  storm: F(0.5, 1.9, 3.2, 0, 0.8, 1.5, 0.6),
  fish: F(1, 0, 1, 0, 0, 0, 1),
  medusa: F(1, 0, 1, 0, 0, 0, 0.6),
  bat: F(1, 0, 1, 0, 0, 0, 0.55),
  spider: F(1, 0, 1, 0, 0, 0, 0.25),
  platelet: F(1, 0, 1, 0, 0, 0, 0.3),
};
// the light-form: any creature held as a blob of light in its shape (g = 0 solid .. 1 light). It swells, loosens, pales and trails mist.
export const ghostly = (feel, g) => ({
  pull: feel.pull * (1 - 0.55 * g),
  noise: feel.noise + 0.7 * g,
  orbit: feel.orbit + 1.2 * g,
  white: Math.max(feel.white, 0.85 * g),
  dark: feel.dark * (1 - g),
  mist: feel.mist + 1.2 * g,
  swell: 1 + 0.45 * g,
  flex: Math.min(1, feel.flex + 0.3 * g),
});
