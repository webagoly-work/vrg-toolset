// ---------------------------------------------------------------- the cube's side: one engine works out the bed (engine.js has the contract)
// The page asks for an engine by name (S.engine); if that one cannot run here, the next lighter one takes its place and says so.
const poolGave = []; // where grains the creature shed came to rest, waiting to be set down in the bed (pool.js)
let poolField = null; // the creature's grains, once there is a creature (60-entity)
let ENG = null,
  lastMote = null,
  engNote = '';
const grainCount = () => (ENG && ENG.n ? ENG.n : S.engine === 'gpu' ? echoCount(S.grains) : grainsFor(S.grains, MAT.grain));
// the world the engine is told each frame: what the hand does to the cube, what the bed is made of, and the creature's ball
const worldNow = (gx, gd, gz, sx) => ({
  pull: [gx, gd, gz],
  shakeX: sx,
  L: S.L,
  vs: S.vs,
  vf: vf(),
  MQ,
  MAT,
  swirlW,
  shakeE,
  T,
  trueFluid: S.trueFluid,
  count: S.grains,
  push: lastMote && S.cube && S.pet && E.alive ? lastMote : null,
  // one pool: the bed grains the creature's body holds, and where the ones it shed landed
  held: poolNow().held,
  gave: poolGave,
});
// the pool as it stands: the whole mass, what the creature holds of it, what one bed grain is worth in its grains
function poolNow() {
  const F = poolField ? poolField() : null,
    n = ENG && ENG.n ? ENG.n : S.grains,
    worth = worthOf(F ? F.n : S.body, n),
    held = F ? heldOf(F.out, worth, n) : 0;
  return { n, worth, held, bed: ENG && ENG.pool && ENG.pool.active >= 0 ? ENG.pool.active : n - held };
}
function setEngine() {
  if (ENG && ENG.want === S.engine) return;
  if (ENG) ENG.dispose();
  let e = null;
  engNote = '';
  if (S.engine === 'gpu') {
    try {
      e = gpuEngine(BED);
    } catch (err) {
      engNote = ' This device cannot run it (' + String(err.message || err).slice(0, 80) + '): the processor moves the grains instead.';
    }
  }
  if (!e) e = S.engine === 'bed' ? bedEngine(BED) : grainEngine(BED);
  const why = checkEngine(e);
  if (why) throw new Error(why);
  e.want = S.engine;
  ENG = e;
}
function freshBed() {
  bedFresh(BED, { vs: S.vs, vf: vf(), L: S.L });
  swirlW = 0;
  setEngine();
  ENG.fresh(worldNow(0, 1, 0, 0));
}
function stepWorld(dt, gx, gd, gz, sx) {
  setEngine();
  lqMean = ENG.step(dt, worldNow(gx, gd, gz, sx));
  if (ENG.note) engNote = ENG.note;
}
