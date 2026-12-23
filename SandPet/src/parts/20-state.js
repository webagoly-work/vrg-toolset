// ---------------------------------------------------------------- state
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = 48,
  NC = G * G,
  SUB = 3;
const BED = newBed(G),
  { h, act, lq, agit, dh, vx, vz } = BED,
  tex = new Float32Array(NC * 4);
const S = newSettings(RM);
try {
  readSettings(S, JSON.parse(localStorage.getItem('sandpet.env.v1') || 'null'));
} catch (e) {}
// what the bed is made of (matter.js): MAT the record, MQ the engine's numbers from it
let MAT = newMatter('sand'),
  MQ = derive(MAT);
try {
  const m = readMatter(JSON.parse(localStorage.getItem('sandpet.matter.v1') || 'null'));
  if (m) {
    MAT = m;
    MQ = derive(MAT);
  }
} catch (e) {}
function setMatter(m) {
  MAT = m;
  MQ = derive(MAT);
  try {
    localStorage.setItem('sandpet.matter.v1', JSON.stringify(packMatter(MAT)));
  } catch (e) {}
}
const save = () => {
  try {
    localStorage.setItem('sandpet.env.v1', JSON.stringify(packSettings(S)));
  } catch (e) {}
};
let tiltA = 0,
  tiltB = 0,
  ovA = 0,
  ovB = 0,
  yaw = 0.62,
  pitch = 0.36,
  dist = 8.2,
  T = 0,
  swirlW = 0,
  swAcc = 0,
  drift = 0,
  pres = 0,
  shakeE = 0,
  shakeT = 9,
  swirlT = 9,
  lqMean = 0;
let anim = null,
  autoT = 0,
  pgx = 0,
  pgz = 0,
  lastT = 0;
const vf = () => Math.min(1, S.vs * S.ratio);
function freshBed() {
  bedFresh(BED, { vs: S.vs, vf: vf(), L: S.L });
  swirlW = 0;
  if (typeof freshGrains === 'function' && S.engine === 'grains') freshGrains();
}
