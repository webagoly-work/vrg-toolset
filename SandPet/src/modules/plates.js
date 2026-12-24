// plates: the creature's shell. It does not get one skin all over, as the bed can: patches of shell form on some of its bones
// and give it a surface there, while the rest of it stays grains. Which bones, and how many, comes with growth: none before it
// can hold a creature's form, the trunk first, the roots of limbs later, never the inner swarms and never the tip of a limb.
// A patch grows in slowly, and after every change of form the shell has to form again.
export const SHELL_AT = 8; // the step the first patch comes at (the first corporeal form)
export const shellOf = (lv) => (lv < SHELL_AT ? 0 : Math.min(1, (lv - SHELL_AT + 1) / 14));
const hash = (b) => {
  const x = Math.sin(b * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
// does bone b carry a patch when `cov` (0..1) of the creature is shelled? u (0..1) is the bone's turn: the lower, the sooner it
// gets one. Without a pattern the turns are scattered; with one (plateTurns) they follow it.
export function plateWant(K, b, cov, u) {
  const k = K.kind[b],
    t = u == null ? hash(b) : u;
  if (!(cov > 0)) return 0;
  if (k === 0) return t < cov * 1.25 ? 1 : 0;
  if (k === 1) return t < (cov - 0.3) * 1.3 * (1 - (0.75 * K.nb[b]) / 12) ? 1 : 0;
  return 0;
}
export const newPlates = () => ({
  v: new Float32Array(256),
  turn: new Float32Array(256),
  val: new Float32Array(256),
  sig: '',
  n: 0,
  of: 0,
  pat: false,
});
// the pattern decides where the shell forms. The skeleton as built (K, in the body's own units) is laid on the pattern sheet as it
// is seen from the side, and every bone that can carry a patch gets its turn by how much pattern lies under its middle: the bones
// under a spot or a stripe come first, so patches follow the pattern and neighbours get theirs together. As many bones get a patch
// as without a pattern; only which ones changes. A bone that has its patch holds on to it a little, so the shell does not flicker.
// at(x, y): the pattern there, 0..1, x and y in 0..1 (fields.js sheetSample).
export function plateTurns(PL, K, at) {
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9;
  const N = Math.min(K.n, 256),
    ids = [];
  for (let b = 0; b < N; b++) {
    if (K.kind[b] > 1) continue;
    const mx = (K.a[b * 3] + K.b[b * 3]) / 2,
      my = (K.a[b * 3 + 1] + K.b[b * 3 + 1]) / 2;
    x0 = Math.min(x0, mx);
    x1 = Math.max(x1, mx);
    y0 = Math.min(y0, my);
    y1 = Math.max(y1, my);
    ids.push(b);
  }
  // the body takes up the middle three quarters of the sheet, at its own proportions (the sheet is half again as wide as it is high)
  const span = Math.max(x1 - x0, (y1 - y0) * 1.5, 1e-6);
  for (const b of ids) {
    const mx = (K.a[b * 3] + K.b[b * 3]) / 2,
      my = (K.a[b * 3 + 1] + K.b[b * 3 + 1]) / 2;
    PL.val[b] = at(0.5 + ((mx - (x0 + x1) / 2) / span) * 0.75, 0.5 + ((my - (y0 + y1) / 2) / span) * 1.5 * 0.75) + 0.12 * PL.v[b] + hash(b) * 1e-3;
  }
  ids.sort((p, q) => PL.val[q] - PL.val[p]);
  ids.forEach((b, r) => (PL.turn[b] = (r + 0.5) / ids.length));
  PL.pat = true;
  return PL;
}
// at: the pattern (see plateTurns), or nothing for a scattered shell
export function stepPlates(PL, K, cov, dt, at, Kb) {
  if (PL.sig !== K.sig) {
    PL.sig = K.sig;
    PL.v.fill(0);
  }
  if (at) plateTurns(PL, Kb || K, at);
  else PL.pat = false;
  let n = 0,
    of = 0;
  const k = Math.min(1, dt * 1.5);
  for (let b = 0; b < K.n && b < 256; b++) {
    if (K.kind[b] < 2) of++;
    PL.v[b] += (plateWant(K, b, cov, at ? PL.turn[b] : null) - PL.v[b]) * k;
    if (PL.v[b] > 0.5) n++;
  }
  PL.n = n;
  PL.of = of;
  return PL;
}
