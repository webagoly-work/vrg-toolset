// ---------------------------------------------------------------- the bed: the light engine is bed.js; this gives it the page's state
function stepBed(gx, gz, gd) {
  bedStep(BED, gx, gz, gd, { swirlW, shakeE, L: S.L, vs: S.vs, vf: vf(), MQ, T });
  lqMean = BED.lqMean;
}
