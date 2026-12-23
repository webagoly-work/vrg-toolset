// ---------------------------------------------------------------- state
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = 48,
  NC = G * G,
  DX = 2 / (G - 1),
  HMAX = 2,
  GR = 4,
  MU = 0.6,
  SUB = 3,
  DT = 1 / 180;
const h = new Float32Array(NC),
  act = new Float32Array(NC),
  lq = new Float32Array(NC),
  agit = new Float32Array(NC),
  dh = new Float32Array(NC);
const vx = new Float32Array((G - 1) * G),
  vz = new Float32Array(G * (G - 1)),
  tex = new Float32Array(NC * 4);
const S = {
  L: 1,
  vs: 0.25,
  ratio: 2.8,
  mode: 'look',
  auto: false,
  life: true,
  cube: true,
  limbs: 5,
  limbMode: 0,
  limbAuto: true,
  body: 8192,
  grains: RM ? 16384 : 32768,
  engine: 'grains',
  manners: true, // the small quick movements of a jumping spider (spider.js)
  trueFluid: true, // in the fluid state the grains weigh how crowded they are (grains.js), not only bump

  shell: { cover: 1, free: 0.3, fuse: 0.4, smooth: 0.3, edge: 0.2, gloss: 0.8 },
  skin: { amt: 0, fuse: 0.45, smooth: 0.5, edge: 0.3, gloss: 0.4, deep: 0.5, hide: false },
};
try {
  const o = JSON.parse(localStorage.getItem('sandpet.env.v1') || 'null');
  if (o) for (const k of ['vs', 'ratio', 'mode', 'grains', 'cube', 'limbs', 'body', 'engine', 'trueFluid', 'manners']) if (k in o) S[k] = o[k];
  if (o && o.skin) for (const k in S.skin) if (typeof o.skin[k] === typeof S.skin[k]) S.skin[k] = o.skin[k];
  if (o && o.shell) for (const k in S.shell) if (typeof o.shell[k] === 'number') S.shell[k] = o.shell[k];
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
    localStorage.setItem(
      'sandpet.env.v1',
      JSON.stringify({
        vs: S.vs,
        ratio: S.ratio,
        mode: S.mode,
        grains: S.grains,
        cube: S.cube,
        limbs: S.limbs,
        body: S.body,
        engine: S.engine,
        trueFluid: S.trueFluid,
        manners: S.manners,
        skin: S.skin,
        shell: S.shell,
      }),
    );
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
  const m = HMAX * (S.vs + (vf() - S.vs) * S.L);
  for (let j = 0; j < G; j++)
    for (let i = 0; i < G; i++) {
      const x = (i / (G - 1)) * 2 - 1,
        z = (j / (G - 1)) * 2 - 1;
      h[i + j * G] = Math.max(
        0,
        Math.min(HMAX, m + (S.L < 0.5 ? 0.16 * (Math.sin(x * 3.1 + 1.2) * Math.cos(z * 2.3 + 0.4) + 0.5 * Math.sin((x + z) * 5.2)) : 0)),
      );
    }
  vx.fill(0);
  vz.fill(0);
  agit.fill(0);
  act.fill(0);
  swirlW = 0;
  if (typeof freshGrains === 'function' && S.engine === 'grains') freshGrains();
}
