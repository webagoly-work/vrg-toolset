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
// does bone b carry a patch when `cov` (0..1) of the creature is shelled?
export function plateWant(K, b, cov) {
  const k = K.kind[b];
  if (!(cov > 0)) return 0;
  if (k === 0) return hash(b) < cov * 1.25 ? 1 : 0;
  if (k === 1) return hash(b) < (cov - 0.3) * 1.3 * (1 - (0.75 * K.nb[b]) / 12) ? 1 : 0;
  return 0;
}
export const newPlates = () => ({ v: new Float32Array(256), sig: '', n: 0, of: 0 });
export function stepPlates(PL, K, cov, dt) {
  if (PL.sig !== K.sig) {
    PL.sig = K.sig;
    PL.v.fill(0);
  }
  let n = 0,
    of = 0;
  const k = Math.min(1, dt * 1.5);
  for (let b = 0; b < K.n && b < 256; b++) {
    if (K.kind[b] < 2) of++;
    PL.v[b] += (plateWant(K, b, cov) - PL.v[b]) * k;
    if (PL.v[b] > 0.5) n++;
  }
  PL.n = n;
  PL.of = of;
  return PL;
}
