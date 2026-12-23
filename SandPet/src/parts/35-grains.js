// ---------------------------------------------------------------- the bed as real grains (grains.js): every grain a ball that rolls, slides, stacks and pours.
// It is the same bed to everything else: after each step the grains are read back into the height map the creature and the fluid's skin use.
let GS = null,
  gD = null,
  agitG = 0,
  lastMote = null;
function grainCount() {
  const base = S.grains > 40000 ? 5000 : S.grains > 20000 ? 3000 : 1500;
  return Math.max(300, Math.min(Math.round(base * 1.8), Math.round(base / Math.pow(0.4 + 1.2 * MAT.grain, 3))));
}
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
  agitG = Math.max(0, agitG * Math.pow(MQ.decay, dt * 180) - dt * 0.05);
  const l = Math.min(1, sm(0, 1, S.L) + (agitG + shakeE * 0.9) * MQ.loosen * 0.6),
    vol = S.vs + (vf() - S.vs) * l;
  stepGrains(GS, dt, {
    g: [6 * MQ.g * gx, -6 * MQ.g * gd, 6 * MQ.g * gz],
    mu: MQ.mu * (1 - l) + MQ.yield * 0.15 * (1 - l),
    coh: Math.min(0.5, MQ.yield * 0.3) * (1 - l),
    visc: Math.max(MQ.drag * (0.35 + 0.65 * l), 0.3 * l), // a fluid's grains always share some of their speed: without it they never rest
    fluid: S.trueFluid ? l : 0,
    keep: Math.pow(MQ.carry, 60) * (1 - 0.5 * MQ.drag),
    rs: Math.cbrt(vol / GS.vol),
    swirl: swirlW * (0.2 + 0.8 * l),
    push: lastMote && S.cube && E.alive ? lastMote : null,
  });
  toHeight(GS, h, act, G, 3);
  lq.fill(l);
  lqMean = l;
  for (let i = 0; i < GS.n; i++) {
    const o = i * 3,
      d = i * 5;
    gD[d] = GS.p[o];
    gD[d + 1] = GS.p[o + 1];
    gD[d + 2] = GS.p[o + 2];
    gD[d + 3] = GS.r[i];
    gD[d + 4] = Math.hypot(GS.v[o], GS.v[o + 1], GS.v[o + 2]);
  }
}
