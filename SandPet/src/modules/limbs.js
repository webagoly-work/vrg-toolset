import { sm } from './util.js';
// limbs: one limb model for every form. A limb is a chain with a root on the body, a direction and eighteen numbers; a "use" is a set of those numbers.
// Every form only says where each limb sits and what it is used as, so limbs slide between uses and between forms without a jump.
// 0 len, 1 thickness, 2 taper, 3 wave size, 4 wave count, 5 wave speed, 6 second-axis wave, 7 curl, 8 droop, 9 length pulse, 10 pulse speed, 11 tip bulb, 12 blade width, 13 stride, 14 knee, 15 diffusion, 16 flap size, 17 flap speed
export const NP = 18,
  MAXL = 9;
export const LIMB = [
  ['Hair', 'fine floating hair', [0.42, 0.005, 0.5, 0.09, 5, 1.2, 1, 0, -0.06, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['Feeler', 'quick little feelers', [0.2, 0.008, 0.2, 0.05, 3, 5, 1, 0, 0, 0.15, 6, 0.014, 0, 0, 0, 0, 0, 0]],
  ['Stalk', 'sensing stalks', [0.26, 0.011, 0.1, 0.015, 2, 1, 1, 0, -0.1, 0.45, 0.9, 0.03, 0, 0, 0, 0, 0, 0]],
  ['Arm', 'soft octopus arms', [0.42, 0.024, 0.78, 0.12, 6, 1.6, 0.7, 0.3, 0.05, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['Walker', 'thick walking limbs', [0.3, 0.02, 0.3, 0, 0, 0, 0, 0, 1.15, 0, 0, 0.006, 0, 0.07, 0.42, 0, 0, 0]],
  ['Flapper', 'flappers', [0.26, 0.007, 0, 0.12, 2.5, 6, 0, 0, 0, 0, 0, 0, 0.13, 0, 0, 0, 0, 0]],
  ['Silk', 'web strands', [0.62, 0.003, 0, 0.01, 2, 0.7, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['Aerial', 'light wings', [0.36, 0.005, 0, 0.02, 1.5, 3.2, 0, 0, -0.3, 0, 0, 0, 0.2, 0, 0, 0, 0.12, 3.2]],
  ['Drift', 'drifting floats', [0.34, 0.012, 0.3, 0.05, 2, 0.5, 1, 0.1, -0.2, 0, 0, 0, 0, 0, 0, 0.02, 0, 0]],
  ['Ghost', 'weightless trails', [0.52, 0.008, 0, 0.1, 3, 0.6, 1, 0, -0.35, 0, 0, 0, 0, 0, 0, 0.075, 0, 0]],
];
export const USES = {
  fish: 'fins and feelers',
  medusa: 'soft arms',
  bat: 'wings and trailing hair',
  spider: 'walking limbs',
  platelet: 'drifting floats',
  aurora: 'weightless trails',
  orb: 'a halo of hair',
  amoeba: 'reaching pseudopods',
  veil: 'a trailing fringe',
  twin: 'threads between the two',
  flock: 'stragglers',
  storm: 'lashing tendrils',
};
// the limbs' current state: numbers, frame (direction, two side axes), root, direction and side hint
export const LC = Array.from({ length: MAXL }, () => LIMB[0][2].slice()),
  LF = new Float32Array(81),
  LA = new Float32Array(27),
  LD = new Float32Array(27).fill(0.577),
  LH = new Float32Array(27);
// an arm's own direction in form f, for arms.js
export function limbBase(f, j, L, c, out) {
  limbTarget0(f, j, L, c);
  const l = Math.hypot(tD[0], tD[1], tD[2]) || 1;
  out[0] = tD[0] / l;
  out[1] = tD[1] / l;
  out[2] = tD[2] / l;
  return out;
}
// the roots of the limbs of the user's own body, for the limb count they were made for (set by skeleton.js setAnatomy)
let ROOTS = null;
export const setLimbRoots = (r, L) => {
  ROOTS = r || null;
  if (ROOTS) ROOTS.L = L;
};
export const tA = [0, 0, 0],
  tD = [0, 0, 0],
  tH = [0, 0, 0],
  tP = new Array(NP).fill(0);
const set3 = (a, x, y, z) => {
  a[0] = x;
  a[1] = y;
  a[2] = z;
};
const use = (i, ...o) => {
  const b = LIMB[i][2];
  for (let k = 0; k < NP; k++) tP[k] = b[k];
  for (let k = 0; k < o.length; k += 2) tP[o[k]] = o[k + 1];
};
// what limb j of L is in form f: its root tA, direction tD, side hint tH and numbers tP. c carries hang, strand, walk and limbMode,
// arms: per-arm states from arms.js (or nothing),
// and rev: {j,use}, one limb that for a moment does what it did in another form (a reverie; mind.js).
export function limbTarget(f, j, L, c) {
  limbTarget0(f, j, L, c);
  // an arm with a will of its own (arms.js): reaching, it straightens and stretches toward what it reaches for; feeling about, its tip
  // quivers; curling in, it shortens and rolls up
  if (c.arms) {
    const a = c.arms[j],
      m = a.mode;
    if (m === 1 || m === 2) {
      const d = a.dir;
      let x = tD[0] * 0.2 + d[0],
        y = tD[1] * 0.2 + d[1],
        z = tD[2] * 0.2 + d[2];
      const l = Math.hypot(x, y, z) || 1;
      tD[0] = x / l;
      tD[1] = y / l;
      tD[2] = z / l;
      tP[0] *= 1.55;
      tP[7] = 0;
      tP[8] = 0;
      tP[9] = 0;
      if (m === 1) tP[3] *= 0.35;
      else {
        tP[3] = 0.022;
        tP[4] = 3;
        tP[5] = 8;
        tP[9] = 0.07;
        tP[10] = 9;
        tP[11] += 0.012;
      }
    } else if (m === 3) {
      tP[0] *= 0.7;
      tP[7] = 1.3;
      tP[3] *= 0.3;
      tP[9] = 0;
    }
  }
  if (c.rev && c.rev.j === j && c.rev.use >= 0) {
    const b = LIMB[c.rev.use][2],
      l = tP[0];
    for (let k = 0; k < NP; k++) tP[k] = b[k];
    tP[0] = Math.min(b[0], Math.max(l, 0.18));
  }
}
function limbTarget0(f, j, L, c) {
  set3(tH, 0, 1, 0);
  switch (f) {
    case 'fish':
      if (j === 0) {
        set3(tA, -0.17, 0, 0);
        set3(tD, -1, 0, 0);
        use(5, 0, 0.2, 12, 0.3, 3, 0.05, 4, 3, 5, 5.5);
      } else if (j < 3) {
        const sg = j === 1 ? 1 : -1;
        set3(tA, 0, sg * 0.13, 0);
        set3(tD, -0.5, sg, 0);
        set3(tH, 1, 0, 0);
        use(5, 0, 0.27, 12, 0.13, 3, 0.025, 5, 4);
      } else if (j < 5) {
        const sg = j === 3 ? 1 : -1;
        set3(tA, 0.07, -0.12, sg * 0.02);
        set3(tD, -0.3, -1, sg * 0.08);
        set3(tH, 1, 0, 0);
        use(1, 0, 0.32, 3, 0.02, 5, 2, 9, 0, 11, 0);
      } else {
        const sg = j % 2 ? 1 : -1;
        set3(tA, 0.08, -0.02, sg * 0.045);
        set3(tD, -0.4, -0.25, sg);
        use(5, 0, 0.12, 12, 0.06, 3, 0.04, 5, 8);
      }
      break;
    case 'medusa': {
      const th = (j / L) * 6.283,
        cs = Math.cos(th),
        sn = Math.sin(th);
      set3(tA, cs * 0.17, -0.02, sn * 0.17);
      set3(tD, cs * 0.12, -1, sn * 0.12);
      set3(tH, cs, 0, sn);
      use(3, 0, 0.42, 1, 0.014, 3, 0.05, 4, 5, 5, 2.2, 7, -0.12, 9, 0.12, 10, 5.65);
      break;
    }
    case 'bat':
      if (j < 2) {
        const sg = j ? 1 : -1;
        set3(tA, 0, 0.01, sg * 0.04);
        set3(tD, -0.1, 0.12, sg);
        set3(tH, sg, 0, 0);
        use(7, 0, 0.44, 1, 0.008, 12, 0.26, 3, 0, 8, 0, 16, 0.15, 17, 7.5);
      } else {
        const o = (j % 3) - 1;
        set3(tA, -0.1, -0.02, o * 0.03);
        set3(tD, -1, -0.25, o * 0.35);
        use(0, 0, 0.14, 1, 0.008, 3, 0.02, 5, 6);
      }
      break;
    case 'spider':
      if (c.hang > 0.5 && j === 0) {
        set3(tA, 0, 0.06, 0);
        set3(tD, 0, 1, 0);
        set3(tH, 1, 0, 0);
        use(6, 0, c.strand, 3, 0.004);
      } else {
        const sg = j % 2 ? 1 : -1,
          q = Math.floor(j / 2) / Math.max(1, Math.ceil(L / 2) - 1),
          al = 0.8 - 1.6 * q,
          cu = c.hang;
        set3(tA, 0.07 - q * 0.11, 0, sg * 0.04);
        set3(tD, Math.sin(al) * 0.8, 0.45, sg * Math.cos(al) * 0.8);
        use(4, 0, 0.34 * (1 - 0.4 * cu), 8, 0.8 - 0.5 * cu, 13, 0.07 * c.walk, 1, 0.012);
      }
      break;
    case 'platelet': {
      const th = (j / L) * 6.283,
        cs = Math.cos(th),
        sn = Math.sin(th);
      set3(tA, cs * 0.2, 0, sn * 0.2);
      set3(tD, cs, 0, sn);
      use(8, 0, 0.1, 3, 0.02, 8, 0, 1, 0.008);
      break;
    }
    case 'aurora': {
      const an = (j / L) * 6.283;
      set3(tA, -0.04, Math.cos(an) * 0.04, Math.sin(an) * 0.04);
      set3(tD, -1, Math.cos(an) * 0.25, Math.sin(an) * 0.25);
      use(9, 0, 0.34, 8, 0, 15, 0.022, 3, 0.05);
      break;
    }
    case 'orb': {
      const yy = 1 - (2 * (j + 0.5)) / L,
        r = Math.sqrt(1 - yy * yy),
        an = j * 2.39996;
      set3(tD, r * Math.cos(an), yy, r * Math.sin(an));
      set3(tA, tD[0] * 0.12, tD[1] * 0.12, tD[2] * 0.12);
      use(0, 0, 0.1, 1, 0.006, 3, 0.02);
      break;
    }
    case 'amoeba': {
      const an = (j / L) * 6.283 + 0.5,
        up = 0.35 * Math.sin(j * 1.9);
      set3(tD, Math.cos(an), up, Math.sin(an));
      set3(tA, tD[0] * 0.09, tD[1] * 0.05, tD[2] * 0.09);
      use(3, 0, 0.2, 1, 0.03, 2, 0.35, 3, 0.03, 4, 2, 5, 0.7, 7, 0.12, 9, 0.55, 10, 0.5 + 0.13 * j, 11, 0.02);
      break;
    }
    case 'veil': {
      const q = L > 1 ? j / (L - 1) : 0.5,
        z = (q - 0.5) * 0.5;
      set3(tA, 0.05 * Math.sin(q * 5), -0.13, z);
      set3(tD, -0.15, -1, 0);
      set3(tH, 0, 0, 1);
      use(0, 0, 0.2, 1, 0.006, 3, 0.05, 5, 1.6);
      break;
    }
    case 'twin': {
      const sg = j % 2 ? 1 : -1,
        an = j * 1.7;
      set3(tA, 0, 0, sg * 0.1);
      set3(tD, Math.cos(an) * 0.6, Math.sin(an) * 0.6, -sg);
      use(6, 0, 0.14, 1, 0.006, 3, 0.02, 5, 1.4);
      break;
    }
    case 'flock': {
      const an = (j / L) * 6.283;
      set3(tA, -0.1, Math.cos(an) * 0.05, Math.sin(an) * 0.05);
      set3(tD, -1, Math.cos(an) * 0.5, Math.sin(an) * 0.5);
      use(9, 0, 0.2, 15, 0.03, 3, 0.08, 5, 2.5);
      break;
    }
    case 'storm': {
      const yy = 1 - (2 * (j + 0.5)) / L,
        r = Math.sqrt(1 - yy * yy),
        an = j * 2.39996;
      set3(tD, r * Math.cos(an), yy, r * Math.sin(an));
      set3(tA, tD[0] * 0.08, tD[1] * 0.08, tD[2] * 0.08);
      use(3, 0, 0.42, 1, 0.016, 2, 0.6, 3, 0.16, 4, 4, 5, 5.5 + j * 0.7, 7, 0.35, 9, 0.5, 10, 2.3 + j * 0.9);
      break;
    }
    case 'mine': {
      // a body the user made: its limbs grow from its loose ends, on the way each end was pointing (anatomy.js limbRoots)
      const R = ROOTS && ROOTS.L === L ? ROOTS[j] : null;
      if (R) {
        const z = (j % 2 ? -1 : 1) * 0.18 * (1 + (j >> 1) * 0.3);
        set3(tA, R.x, R.y, 0);
        set3(tD, R.dx, R.dy, z);
        use(c.limbMode || 0);
        break;
      }
    }
    // falls through: no body, so as the ideoform
    default: {
      const yy = 1 - (2 * (j + 0.5)) / L,
        r = Math.sqrt(1 - yy * yy),
        an = j * 2.39996;
      set3(tD, r * Math.cos(an), yy, r * Math.sin(an));
      set3(tA, tD[0] * 0.06, tD[1] * 0.06, tD[2] * 0.06);
      use(c.limbMode || 0);
    }
  }
}
// ease every limb toward its target, one limb after another (since = seconds since the last change of form or use), then rebuild its frame
export function stepLimbs(dt, L, f, c, since) {
  const a = Math.min(1, dt * 2.6);
  for (let j = 0; j < L; j++) {
    const o3 = j * 3,
      o = j * 9;
    if (since > j * 0.16) {
      limbTarget(f, j, L, c);
      const p = LC[j];
      for (let k = 0; k < NP; k++) p[k] += (tP[k] - p[k]) * a;
      for (let k = 0; k < 3; k++) {
        LA[o3 + k] += (tA[k] - LA[o3 + k]) * a;
        LD[o3 + k] += (tD[k] - LD[o3 + k]) * a;
        LH[o3 + k] += (tH[k] - LH[o3 + k]) * a;
      }
    }
    let dx = LD[o3],
      dy = LD[o3 + 1],
      dz = LD[o3 + 2];
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl;
    dy /= dl;
    dz /= dl;
    let hx = LH[o3],
      hy = LH[o3 + 1],
      hz = LH[o3 + 2],
      ux = dy * hz - dz * hy,
      uy = dz * hx - dx * hz,
      uz = dx * hy - dy * hx,
      ul = Math.hypot(ux, uy, uz);
    if (ul < 0.05) {
      ux = 0;
      uy = -dz;
      uz = dy;
      ul = Math.hypot(uy, uz);
      if (ul < 0.05) {
        ux = dz;
        uy = 0;
        uz = -dx;
        ul = Math.hypot(ux, uz) || 1;
      }
    }
    ux /= ul;
    uy /= ul;
    uz /= ul;
    LF[o] = dx;
    LF[o + 1] = dy;
    LF[o + 2] = dz;
    LF[o + 3] = ux;
    LF[o + 4] = uy;
    LF[o + 5] = uz;
    LF[o + 6] = uy * dz - uz * dy;
    LF[o + 7] = uz * dx - ux * dz;
    LF[o + 8] = ux * dy - uy * dx;
  }
}
// where a grain sits on limb j: s runs 0 (root) to 1 (tip); (ux,uy,uz) scatters it across the limb's thickness; sd spreads it across a blade
export function limbPt(j, s, ux, uy, uz, sd, t, Q) {
  const p = LC[j],
    o = j * 9,
    o3 = j * 3,
    len = p[0] * (1 + p[9] * Math.sin(t * p[10] + j * 1.7)),
    a = s * len,
    lat = (p[3] * Math.sin(t * p[5] - s * p[4] + j * 2.1) + p[13] * Math.sin(t * 5 + j * 3.14159) + p[16] * Math.sin(t * p[17])) * s,
    lat2 =
      p[6] * p[3] * 0.6 * Math.cos(t * p[5] * 0.8 - s * p[4] * 0.9 + j) * s +
      p[7] * len * s * s +
      p[14] * len * (1 - Math.abs(2 * s - 1)) +
      (sd - 0.5) * p[12] * Math.sin(3.14159 * Math.min(1, s * 1.05)),
    th = p[1] * (1 - p[2] * s) + p[11] * sm(0.82, 0.95, s) + p[15] * s;
  Q[0] = LA[o3] + LF[o] * a + LF[o + 3] * lat + LF[o + 6] * lat2 + ux * th;
  Q[1] = LA[o3 + 1] + LF[o + 1] * a + LF[o + 4] * lat + LF[o + 7] * lat2 + uy * th - p[8] * len * s * s;
  Q[2] = LA[o3 + 2] + LF[o + 2] * a + LF[o + 5] * lat + LF[o + 8] * lat2 + uz * th;
}
// which use a limb takes for what the creature is doing (the order of LIMB: 0 hair, 1 feeler, 2 stalk, 3 arm, 4 walker, 5 flapper,
// 6 silk, 7 aerial, 8 drift, 9 ghost). c: fade, nearCeil, nearFloor, speed, inFluid, thinking, mood. `can(i)` says whether it knows use i yet;
// if not, the nearest simpler use it does know is taken.
export function useFor(c, can) {
  let u = 0;
  if (c.fade > 0.3) u = 9;
  else if (c.nearCeil) u = 6;
  else if (c.thinking) u = 2;
  else if (c.nearFloor && c.speed < 0.2) u = c.speed > 0.04 ? 4 : 1;
  else if (c.speed > 0.2) u = c.inFluid ? 5 : 7;
  else if (c.mood === 'lonely') u = 3;
  else if (c.mood === 'tired') u = 8;
  else if (c.mood === 'bored') u = 1;
  if (can) while (u > 0 && !can(u)) u--;
  return u;
}
