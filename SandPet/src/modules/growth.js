// growth: 25 steps in four tiers. A step sets how many grains are awake, the size, the limbs, which forms and limb uses it knows,
// and how organised its inside is (the inner swarms).
export const MAXLV = 25,
  TIERS = [
    [1, 'Seed'],
    [3, 'Sigil'],
    [8, 'Servitor'],
    [19, 'Egregore'],
  ];
export const FORM_AT = {
  mine: 1,
  ideoform: 1,
  orb: 2,
  amoeba: 3,
  aurora: 4,
  veil: 5,
  twin: 5,
  flock: 6,
  storm: 7,
  fish: 8,
  medusa: 10,
  bat: 12,
  spider: 14,
  platelet: 16,
};
export const USE_AT = [1, 3, 3, 5, 7, 6, 7, 6, 4, 4]; // by the order of limbs.js LIMB
export const levelOf = (xp) => Math.max(1, Math.min(MAXLV, 1 + Math.floor(xp || 0)));
export const tierOf = (l) => {
  let n = TIERS[0][1];
  for (const t of TIERS) if (l >= t[0]) n = t[1];
  return n;
};
export const growthOf = (l, bodyN) => ({
  K: l < 3 ? 1 : l < 5 ? 2 : l < 8 ? 3 : l < 12 ? 4 : l < 16 ? 5 : l < 19 ? 6 : l < 22 ? 7 : l < 24 ? 8 : 9,
  org: l < 3 ? 0 : Math.min(0.9, 0.35 + 0.03 * (l - 3)),
  mem: l < 5 ? 0 : Math.min(0.3, 0.1 + 0.012 * (l - 5)),
  ring: l >= 19 ? 1 : 0,
  scale: 0.5 + 0.5 * Math.min(1, (l - 1) / 11),
  active: Math.round(bodyN * (0.12 + 0.88 * Math.pow((l - 1) / 24, 0.8))),
  limbs: 3 + Math.floor((l - 1) / 4),
});
export const newSwarms = () => ({
  lv: 0,
  K: 1,
  org: 0,
  mem: 0,
  ring: 0,
  scale: 1,
  active: 0,
  limbs: 3,
  cc: new Float32Array(27),
  rad: new Float32Array(9),
  fire: new Float32Array(9),
  charge: new Float32Array(9),
});
// the inner swarms: each drifts inside the body, charges up, fires, and nudges two others to fire (an excitable net). Returns how many fired.
export function stepSwarms(W, dt, t, beat, alive, rate) {
  let n = 0;
  for (let c = 0; c < W.K; c++) {
    const o = c * 3,
      sp = W.K > 1 ? 0.5 : 0;
    W.cc[o] = sp * Math.sin(t * 0.31 + c * 2.1);
    W.cc[o + 1] = sp * 0.8 * Math.sin(t * 0.27 + c * 1.3 + 1);
    W.cc[o + 2] = sp * Math.cos(t * 0.23 + c * 2.9);
    W.rad[c] = W.K < 3 ? 0.5 : 0.3 + (0.1 * ((c * 37) % 5)) / 4;
    W.fire[c] = Math.max(0, W.fire[c] - dt * 2.2);
    W.charge[c] += dt * (0.12 + 0.05 * c + 0.25 * beat) * (alive ? (rate == null ? 1 : rate) : 0);
    if (W.charge[c] >= 1) {
      W.charge[c] = 0;
      W.fire[c] = 1;
      n++;
      if (W.K > 1) {
        W.charge[(c + 1) % W.K] += 0.3;
        W.charge[(c + 3) % W.K] += 0.18;
      }
    }
  }
  return n;
}
