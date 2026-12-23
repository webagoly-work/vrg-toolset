// bed: the light engine. The bed is one height per cell of a grid; sand slides when its slope is steeper than it can hold, fluid
// sloshes. What it is made of comes from MQ (matter.js derive): the slope it holds, what it holds at rest and loses once moving,
// how the fluid carries and drags. No page: a bed is plain arrays, and a step is given the pull on it.
export const HMAX = 2; // the height of the cube, in the bed's units
const BED_GR = 4,
  BED_DT = 1 / 180;
export const newBed = (G) => ({
  G,
  NC: G * G,
  DX: 2 / (G - 1),
  h: new Float32Array(G * G), // height
  act: new Float32Array(G * G), // how much it has just moved
  lq: new Float32Array(G * G), // how fluid it is there
  agit: new Float32Array(G * G), // stirred, shaken
  dh: new Float32Array(G * G),
  vx: new Float32Array((G - 1) * G),
  vz: new Float32Array(G * (G - 1)),
  lqMean: 0,
});
// a new bed: level at the room its state takes (c.vs as sand, c.vf as fluid, c.L how fluid), with dunes when it is sand
export function bedFresh(B, c) {
  const { G, h } = B,
    m = HMAX * (c.vs + (c.vf - c.vs) * c.L);
  for (let j = 0; j < G; j++)
    for (let i = 0; i < G; i++) {
      const x = (i / (G - 1)) * 2 - 1,
        z = (j / (G - 1)) * 2 - 1;
      h[i + j * G] = Math.max(
        0,
        Math.min(HMAX, m + (c.L < 0.5 ? 0.16 * (Math.sin(x * 3.1 + 1.2) * Math.cos(z * 2.3 + 0.4) + 0.5 * Math.sin((x + z) * 5.2)) : 0)),
      );
    }
  B.vx.fill(0);
  B.vz.fill(0);
  B.agit.fill(0);
  B.act.fill(0);
  return B;
}
// one step. gx, gz, gd: the pull along x and z and straight down; o: swirlW, shakeE, L (how fluid it is asked to be), vs and vf
// (the room it takes as sand and as fluid), MQ, T (the time, for living matter)
export function bedStep(B, gx, gz, gd, o) {
  const { G, NC, DX, h, act, lq, agit, dh, vx, vz } = B,
    MQ = o.MQ,
    T = o.T || 0;
  const ax = gx / gd,
    az = gz / gd,
    w2 = o.swirlW * o.swirlW * 0.05;
  let sum = 0;
  for (let j = 0; j < G; j++) {
    const fc = 0;
    for (let i = 0; i < G; i++) {
      const c = i + j * G,
        f = i / (G - 1);
      let v = o.L * 1.6 - 0.6 * f;
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      v = v * v * (3 - 2 * v);
      v += (agit[c] + (o.shakeE || 0) * 0.9) * MQ.loosen;
      lq[c] = v > 1 ? 1 : v;
      sum += lq[c];
    }
  }
  B.lqMean = sum / NC;
  dh.fill(0);
  for (let j = 0; j < G; j++)
    for (let i = 0; i < G - 1; i++) {
      const a = i + j * G,
        b = a + 1,
        e = i + j * (G - 1),
        l = 0.5 * (lq[a] + lq[b]),
        xm = ((i + 0.5) / (G - 1)) * 2 - 1;
      const d = (h[a] - h[b]) / DX + ax + w2 * xm,
        mu = (MQ.mu + MQ.yield * (1 - MQ.brk * 0.5 * (act[a] + act[b]))) * (1 - l),
        ex = d > mu ? d - mu : d < -mu ? d + mu : 0;
      let v = vx[e] * l * l * MQ.carry + BED_DT * BED_GR * MQ.g * ex * (1.6 - 0.6 * l) * (1 - MQ.drag * l);
      v = v > 3 ? 3 : v < -3 ? -3 : v;
      vx[e] = v;
      let q = (BED_DT * v * (v > 0 ? h[a] : h[b])) / DX;
      if (q > 0) {
        q = Math.min(q, h[a] * 0.24, (HMAX - h[b]) * 0.25);
      } else {
        q = -Math.min(-q, h[b] * 0.24, (HMAX - h[a]) * 0.25);
      }
      dh[a] -= q;
      dh[b] += q;
    }
  for (let j = 0; j < G - 1; j++)
    for (let i = 0; i < G; i++) {
      const a = i + j * G,
        b = a + G,
        l = 0.5 * (lq[a] + lq[b]),
        zm = ((j + 0.5) / (G - 1)) * 2 - 1;
      const d = (h[a] - h[b]) / DX + az + w2 * zm,
        mu = (MQ.mu + MQ.yield * (1 - MQ.brk * 0.5 * (act[a] + act[b]))) * (1 - l),
        ex = d > mu ? d - mu : d < -mu ? d + mu : 0;
      let v = vz[a] * l * l * MQ.carry + BED_DT * BED_GR * MQ.g * ex * (1.6 - 0.6 * l) * (1 - MQ.drag * l);
      v = v > 3 ? 3 : v < -3 ? -3 : v;
      vz[a] = v;
      let q = (BED_DT * v * (v > 0 ? h[a] : h[b])) / DX;
      if (q > 0) {
        q = Math.min(q, h[a] * 0.24, (HMAX - h[b]) * 0.25);
      } else {
        q = -Math.min(-q, h[b] * 0.24, (HMAX - h[a]) * 0.25);
      }
      dh[a] -= q;
      dh[b] += q;
    }
  let tot = 0;
  for (let c = 0; c < NC; c++) {
    h[c] += dh[c];
    act[c] = act[c] * 0.965 + Math.abs(dh[c]) * 90;
    if (act[c] > 1) act[c] = 1;
    agit[c] = agit[c] * MQ.decay + (MQ.alive > 0 ? MQ.alive * 0.012 * Math.max(0, Math.sin(c * 0.37 + T * 1.7) * Math.sin(c * 0.011 - T * 0.9)) : 0);
    tot += h[c];
  }
  // the room the bed takes follows its state: sand packs to a share of the cube, fluid spreads to a larger one
  const want = HMAX * (o.vs + (o.vf - o.vs) * B.lqMean) * NC;
  for (let k = 0; k < 3; k++) {
    const add = (want - tot) / NC;
    if (Math.abs(add) < 1e-6) break;
    tot = 0;
    for (let c = 0; c < NC; c++) {
      let y = h[c] + add;
      y = y < 0 ? 0 : y > HMAX ? HMAX : y;
      h[c] = y;
      tot += y;
    }
  }
}
// the bed's top at a point of the cube, in the cube's own heights (-1 the floor)
export function bedTopAt(B, x, z) {
  const G = B.G,
    i = Math.round(((Math.max(-1, Math.min(1, x)) + 1) / 2) * (G - 1)),
    j = Math.round(((Math.max(-1, Math.min(1, z)) + 1) / 2) * (G - 1));
  return -1 + B.h[i + j * G];
}
// a finger stirs it at (x, z): a dent, widest at the middle, and the bed round it is loosened and set moving for a while
export function bedStir(B, x, z) {
  const { G, h, act, agit } = B,
    ci = Math.round(((x + 1) / 2) * (G - 1)),
    cj = Math.round(((z + 1) / 2) * (G - 1));
  for (let j = Math.max(0, cj - 5); j <= Math.min(G - 1, cj + 5); j++)
    for (let i = Math.max(0, ci - 5); i <= Math.min(G - 1, ci + 5); i++) {
      const r = Math.hypot(i - ci, j - cj) / 5;
      if (r > 1) continue;
      const c = i + j * G,
        w = (1 - r) * (1 - r);
      agit[c] = Math.min(1, agit[c] + w * 0.5);
      h[c] = Math.max(0, h[c] - w * 0.012);
      act[c] = Math.min(1, act[c] + w * 0.4);
    }
}
