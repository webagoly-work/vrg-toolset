// ---------------------------------------------------------------- the bed as real grains (grains.js): every grain a ball that rolls, slides, stacks and pours.
// It is the same bed to everything else: after each step the grains are read back into the height map the creature and the fluid's skin use.
let GS = null,
  gD = null,
  agitG = 0,
  lastMote = null;
const grainCount = () => grainsFor(S.grains, MAT.grain);
function freshGrains() {
  const n = grainCount();
  if (!GS || GS.n !== n) {
    GS = newGrains(n);
    gD = new Float32Array(n * 5);
  }
  fillGrains(GS, S.vs, MAT.spread);
  GS.made = MAT.grain + '|' + MAT.spread;
  agitG = 0;
}
function stepSand(dt, gx, gz, gd) {
  if (!GS || GS.n !== grainCount() || GS.made !== MAT.grain + '|' + MAT.spread) freshGrains();
  agitG = calm(agitG, MQ.decay, dt);
  const l = howFluid(S.L, agitG, shakeE, MQ.loosen);
  stepGrains(
    GS,
    dt,
    sandParams(MQ, l, [gx, gd, gz], {
      vol: S.vs + (vf() - S.vs) * l,
      grVol: GS.vol,
      swirlW,
      trueFluid: S.trueFluid,
      push: lastMote && S.cube && E.alive ? lastMote : null,
    }),
  );
  toHeight(GS, h, act, G, 3);
  lq.fill(l);
  lqMean = l;
  packGrains(GS, gD);
}
