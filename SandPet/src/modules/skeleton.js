import { anatomyBones, limbRoots } from './anatomy.js';
import { sm } from './util.js';
import { LC, limbPt, setLimbRoots } from './limbs.js';
import { NODES, nodeS } from './chain.js';
// skeleton: the invisible inside of the entity. Points joined by bones; every bone has two radii and a weight.
// Nothing here is drawn. The grains are free: field.js lets them gather, hover and orbit round these bones, so the
// skeleton's weights give the body its rough shape and the grains give it its surface.
// kind: 0 body, 1 limb, 2+c the inner swarm c.
export const MAXB = 320,
  SEG = NODES - 1,
  TRAIL = 9;
export const newSkeleton = () => ({
  n: 0,
  sig: '',
  a: new Float32Array(MAXB * 3),
  b: new Float32Array(MAXB * 3),
  ra: new Float32Array(MAXB),
  rb: new Float32Array(MAXB),
  w: new Float32Array(MAXB),
  kind: new Uint8Array(MAXB),
  lj: new Int8Array(MAXB).fill(-1),
  na: new Uint8Array(MAXB),
  nb: new Uint8Array(MAXB),
  va: new Float32Array(MAXB * 3),
  vb: new Float32Array(MAXB * 3),
});
// a bone's weight: about the room it offers to grains (its length and girth, with a little skin). gain says how strongly it pulls for its size.
export function addBone(K, ax, ay, az, bx, by, bz, ra, rb, kind, gain) {
  const i = K.n;
  if (i >= MAXB) return;
  const o = i * 3;
  K.a[o] = ax;
  K.a[o + 1] = ay;
  K.a[o + 2] = az;
  K.b[o] = bx;
  K.b[o + 1] = by;
  K.b[o + 2] = bz;
  K.ra[i] = ra;
  K.rb[i] = rb;
  K.kind[i] = kind;
  K.lj[i] = -1;
  const len = Math.hypot(bx - ax, by - ay, bz - az),
    g = (ra + rb) / 2 + 0.012;
  K.w[i] = (gain == null ? 1 : gain) * (len + ra + rb) * g * g;
  K.n = i + 1;
}
// where the inner swarms sit in each form's body: a centre and a size along each axis
const CORE = {
  fish: [0, 0, 0, 0.11, 0.12, 0.03],
  medusa: [0, 0.05, 0, 0.11, 0.05, 0.11],
  bat: [0, 0, 0, 0.06, 0.03, 0.03],
  spider: [-0.09, 0, 0, 0.05, 0.05, 0.05],
  platelet: [0, 0, 0, 0.11, 0.015, 0.11],
  aurora: [-0.1, 0, 0, 0.1, 0.03, 0.03],
  orb: [0, 0, 0, 0.05, 0.05, 0.05],
  amoeba: [0, 0, 0, 0.07, 0.04, 0.07],
  veil: [0, 0, 0, 0.03, 0.1, 0.2],
  twin: [0, 0, 0, 0.03, 0.03, 0.12],
  flock: [0, 0, 0, 0.14, 0.08, 0.14],
  storm: [0, 0, 0, 0.09, 0.09, 0.09],
  ideoform: [0, 0, 0, 0.06, 0.06, 0.06],
};
const P = [0, 0, 0],
  P2 = [0, 0, 0],
  P3 = [0, 0, 0],
  R0 = [0, 0, 0];
// the body the user made, if any (anatomy.js): the form 'mine'
let MINE = null;
export const setAnatomy = (A, L) => {
  MINE = A && A.nodes && A.nodes.length ? A : null;
  setLimbs(L);
};
// its limbs are rooted for a given number of them: call again when that number changes
export const setLimbs = (L) => setLimbRoots(MINE && L ? limbRoots(MINE, L) : null, L);
export const hasAnatomy = () => !!MINE;
function bodyBones(K, f, t, medC) {
  const A = (ax, ay, az, bx, by, bz, ra, rb) => addBone(K, ax, ay, az, bx, by, bz, ra, rb == null ? ra : rb, 0, 1);
  if (f === 'mine' && MINE) return anatomyBones(MINE, t, A);
  switch (f) {
    case 'fish': {
      const sw = (x) => (Math.sin(t * 5.5 - x * 9) * 0.035 * (0.25 - x)) / 0.45;
      A(0.17, 0, sw(0.17), 0.02, 0, sw(0.02), 0.035, 0.045);
      A(0.02, 0, sw(0.02), -0.15, 0, sw(-0.15), 0.045, 0.03);
      for (const [x, h] of [
        [0.1, 0.11],
        [0.01, 0.17],
        [-0.08, 0.12],
      ]) {
        A(x, -h, sw(x), x, 0, sw(x), 0.03, 0.042);
        A(x, 0, sw(x), x, h, sw(x), 0.042, 0.03);
      }
      break;
    }
    case 'medusa': {
      const R = 0.2 * (1 - 0.25 * medC),
        H = 0.15 * (1 + 0.25 * medC);
      for (let i = 0; i < 8; i++) {
        const a = i * 0.7854,
          c = Math.cos(a),
          s = Math.sin(a),
          a2 = a + 0.7854,
          c2 = Math.cos(a2),
          s2 = Math.sin(a2);
        A(0, H - 0.02, 0, c * R * 0.72, H * 0.74 - 0.02, s * R * 0.72, 0.04, 0.032);
        A(c * R * 0.72, H * 0.74 - 0.02, s * R * 0.72, c * R, -0.02, s * R, 0.032, 0.024);
        A(c * R, -0.02, s * R, c2 * R, -0.02, s2 * R, 0.024);
      }
      break;
    }
    case 'bat':
      A(-0.1, -0.01, 0, 0.05, 0, 0, 0.03, 0.046);
      A(0.05, 0, 0, 0.12, 0.025, 0, 0.046, 0.036);
      A(0.12, 0.05, 0.022, 0.135, 0.1, 0.034, 0.014, 0.005);
      A(0.12, 0.05, -0.022, 0.135, 0.1, -0.034, 0.014, 0.005);
      A(-0.1, -0.01, 0, -0.15, -0.03, 0, 0.022, 0.01);
      break;
    case 'spider':
      A(-0.13, 0, 0, -0.06, 0, 0, 0.075, 0.085);
      A(0.03, 0, 0, 0.07, 0, 0, 0.052, 0.046);
      break;
    case 'platelet': {
      const w = (i) => 0.01 * Math.sin(t * 2 + i);
      A(0, 0, 0, 0, 0, 0, 0.035);
      for (let i = 0; i < 8; i++) {
        const a = i * 0.7854,
          c = Math.cos(a),
          s = Math.sin(a),
          a2 = a + 0.7854;
        A(c * 0.14, w(i), s * 0.14, Math.cos(a2) * 0.14, w(i + 1), Math.sin(a2) * 0.14, 0.028);
        if (i % 2 === 0) A(0, 0, 0, c * 0.14, w(i), s * 0.14, 0.03, 0.026);
      }
      break;
    }
    // vapour: a tapering streak. The page lays these TRAIL bones along the path it has travelled (a rope drawn behind the head).
    case 'aurora':
      for (let i = 0; i < TRAIL; i++) A(-0.07 * i, 0, 0, -0.07 * (i + 1), 0, 0, 0.058 - 0.005 * i, 0.058 - 0.005 * (i + 1));
      break;
    // the incorporeal forms: blobs of itself, no creature in them
    // orb: a hollow turning shell round a small core, breathing
    case 'orb': {
      const R = 0.13 * (1 + 0.07 * Math.sin(t * 1.3));
      A(0, 0, 0, 0, 0, 0, R);
      A(0, 0, 0, 0, 0, 0, 0.04);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.0472 + t * 0.4,
          a2 = a + 1.0472;
        A(Math.cos(a) * R, 0, Math.sin(a) * R, Math.cos(a2) * R, 0, Math.sin(a2) * R, 0.022);
      }
      break;
    }
    // amoeba: a mass with lobes that push out and draw back, each in its own time
    case 'amoeba': {
      A(0, 0, 0, 0, 0, 0, 0.095);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.2566 + 0.3 * Math.sin(t * 0.3 + i),
          r = 0.05 + 0.13 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.55 + i * 2.1), 2),
          y = 0.03 * Math.sin(t * 0.4 + i * 1.7);
        A(0, 0, 0, Math.cos(a) * r, y, Math.sin(a) * r, 0.08, 0.05);
      }
      break;
    }
    // veil: a curtain hung across its path, a slow wave running along it
    case 'veil': {
      let px = 0,
        pz = 0,
        first = true;
      for (let i = 0; i < 9; i++) {
        const z = (i / 8 - 0.5) * 0.5,
          x = 0.06 * Math.sin(t * 1.4 + i * 0.75) + 0.05 * Math.sin(i * 0.63),
          h = 0.13 + 0.04 * Math.sin(t * 0.9 + i * 1.3);
        A(x, -0.13, z, x, h, z, 0.04, 0.03);
        if (!first) A(px, h, pz, x, h, z, 0.02);
        px = x;
        pz = z;
        first = false;
      }
      break;
    }
    // twin: one becomes two and one again
    case 'twin': {
      const d = 0.2 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.7), 1.5),
        r = 0.085 + 0.02 * (1 - d / 0.2),
        br = Math.max(0.006, 0.07 * (1 - d / 0.14));
      A(0, 0, -d, 0, 0, -d, r);
      A(0, 0, d, 0, 0, d, r);
      A(0, 0, -d, 0, 0, d, br);
      break;
    }
    // murmuration: a stream of itself following its own leader round a looping path, like a flock turning
    case 'flock': {
      const at = (q, o) => {
        o[0] = 0.2 * Math.sin(1.7 * q);
        o[1] = 0.11 * Math.sin(2.3 * q + 1);
        o[2] = 0.2 * Math.cos(1.3 * q);
      };
      at(t * 1.1, P);
      for (let i = 1; i <= 9; i++) {
        at(t * 1.1 - i * 0.2, P2);
        const r = 0.05 * Math.sin((3.14159 * (i - 0.5)) / 9) + 0.014;
        A(P[0], P[1], P[2], P2[0], P2[1], P2[2], r);
        P[0] = P2[0];
        P[1] = P2[1];
        P[2] = P2[2];
      }
      break;
    }
    // obscurus: a storm of itself, never the same shape twice, swelling and clenching
    case 'storm': {
      const sw = 1 + 0.3 * Math.sin(t * 2.9) * Math.sin(t * 1.3);
      A(0, 0, 0, 0, 0, 0, 0.07 * sw);
      for (let i = 0; i < 6; i++) {
        const a = t * (1.1 + 0.23 * i) + i * 2.4,
          b = t * (0.9 + 0.17 * i) + i * 1.3,
          r = 0.13 * sw * (0.6 + 0.4 * Math.sin(t * 2.1 + i * 1.9));
        A(
          Math.cos(a) * Math.cos(b) * r,
          Math.sin(b) * r,
          Math.sin(a) * Math.cos(b) * r,
          Math.cos(a + 0.9) * Math.cos(b) * r * 1.5,
          Math.sin(b + 0.7) * r * 1.5,
          Math.sin(a + 0.9) * Math.cos(b) * r * 1.5,
          0.075,
          0.03,
        );
      }
      break;
    }
    default: {
      A(0, 0, 0, 0, 0, 0, 0.07);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094 + t * 0.5;
        A(Math.cos(a) * 0.06, (i - 1) * 0.05, Math.sin(a) * 0.06, Math.cos(a) * 0.06, (i - 1) * 0.05, Math.sin(a) * 0.06, 0.045);
      }
    }
  }
}
// the whole skeleton of form f with L limbs at time t, in the entity's own frame (forward +x, up +y). W is the swarm state (growth.js).
// G (optional, from mind.js): draw pulls every limb in toward its root, tw[j] one limb more (a twitch).
export function buildSkeleton(K, f, L, t, medC, W, G) {
  K.n = 0;
  bodyBones(K, f, t, medC);
  if (W && W.org > 0) {
    const c = CORE[f] || CORE.ideoform;
    for (let i = 0; i < W.K; i++) {
      const o = i * 3,
        x = c[0] + W.cc[o] * c[3],
        y = c[1] + W.cc[o + 1] * c[4],
        z = c[2] + W.cc[o + 2] * c[5],
        r = (0.02 + 0.035 * W.rad[i]) * (1 + 0.35 * W.fire[i]);
      addBone(K, x, y, z, x, y, z, r, r, 2 + i, 2.2 * W.org);
    }
  }
  for (let j = 0; j < L; j++) {
    const p = LC[j],
      blade = p[12] > 0.03,
      rad = (s) => Math.max(0.007, (p[1] * (1 - p[2] * s) + p[11] * sm(0.82, 0.95, s) + p[15] * s) * 1.5),
      q = G ? 1 - 0.38 * Math.min(1, G.draw + Math.sin(3.14159 * G.tw[j])) : 1,
      rib = Math.max(0.009, ((p[0] * q) / SEG) * 0.95),
      up = G && G.lift ? G.lift[j] * p[0] * 0.9 : 0;
    limbPt(j, 0, 0, 0, 0, 0.5, t, R0);
    const pt = (s, sd, o) => {
      limbPt(j, s, 0, 0, 0, sd, t, o);
      o[0] = R0[0] + (o[0] - R0[0]) * q;
      o[1] = R0[1] + (o[1] - R0[1]) * q;
      o[2] = R0[2] + (o[2] - R0[2]) * q;
      if (up) o[1] += up * s * (0.4 + 0.6 * s); // raised (spider.js): the tip most
    };
    P[0] = R0[0];
    P[1] = R0[1];
    P[2] = R0[2];
    for (let i = 1; i <= SEG; i++) {
      const s0 = nodeS(i - 1),
        s = nodeS(i);
      pt(s, 0.5, P2);
      addBone(K, P[0], P[1], P[2], P2[0], P2[1], P2[2], rad(s0), rad(s), 1, 1.2);
      {
        const b = K.n - 1;
        K.lj[b] = j;
        K.na[b] = i - 1;
        K.nb[b] = i;
      }
      // a bladed limb (a fin, a wing) also gets ribs across its width, wide enough to close into a membrane
      if (blade && i < SEG) {
        pt(s, 0.06, P);
        pt(s, 0.94, P3);
        addBone(K, P[0], P[1], P[2], P3[0], P3[1], P3[2], rib, rib, 1, 0.8);
        {
          const b = K.n - 1;
          K.lj[b] = j;
          K.na[b] = K.nb[b] = i;
        }
      }
      P[0] = P2[0];
      P[1] = P2[1];
      P[2] = P2[2];
    }
  }
  K.sig = f + L + ':' + K.n;
  return K;
}
// put the skeleton into the world: scale, flip (a ceiling walker), roll (about its own length), pitch, yaw, place. Bone speeds come from the last frame,
// so grains can ride a moving bone; when the layout changed (another form) the speeds start at rest.
export function toWorld(K, Wd, x, y, z, yaw, pitch, scale, inv, rg, dt, roll) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    cr = Math.cos(roll || 0),
    sr = Math.sin(roll || 0),
    same = Wd.sig === K.sig && dt > 0,
    fy = inv ? -scale : scale;
  for (let i = 0; i < K.n; i++) {
    const o = i * 3;
    for (let e = 0; e < 2; e++) {
      const src = e ? K.b : K.a,
        dst = e ? Wd.b : Wd.a,
        vel = e ? Wd.vb : Wd.va,
        lx = src[o] * scale,
        ly0 = src[o + 1] * fy,
        lz0 = src[o + 2] * scale,
        ly = ly0 * cr - lz0 * sr,
        lz = ly0 * sr + lz0 * cr,
        x1 = lx * cp - ly * sp,
        y1 = lx * sp + ly * cp,
        wx = x + x1 * cy - lz * sy,
        wy = y + y1,
        wz = z + x1 * sy + lz * cy;
      if (same) {
        vel[o] = (wx - dst[o]) / dt;
        vel[o + 1] = (wy - dst[o + 1]) / dt;
        vel[o + 2] = (wz - dst[o + 2]) / dt;
      } else {
        vel[o] = vel[o + 1] = vel[o + 2] = 0;
      }
      dst[o] = wx;
      dst[o + 1] = wy;
      dst[o + 2] = wz;
    }
    Wd.ra[i] = K.ra[i] * scale * rg;
    Wd.rb[i] = K.rb[i] * scale * rg;
    Wd.w[i] = K.w[i];
    Wd.kind[i] = K.kind[i];
    Wd.lj[i] = K.lj[i];
    Wd.na[i] = K.na[i];
    Wd.nb[i] = K.nb[i];
  }
  Wd.n = K.n;
  Wd.sig = K.sig;
  return Wd;
}
// the spine: a rope of JOINTS points drawn behind the head. The head goes where the creature goes; each point after it follows the one
// before at a fixed distance, so the rope lies along the path the head has just taken and swings wide through a turn.
export const JOINTS = TRAIL + 1;
export const newSpine = () => ({ p: new Float32Array(JOINTS * 3), seg: 0.1, ok: false, sig: '' });
export function stepSpine(Sp, hx, hy, hz, yaw, seg, t) {
  const p = Sp.p;
  Sp.seg = seg;
  if (!Sp.ok) {
    for (let i = 0; i < JOINTS; i++) {
      p[i * 3] = hx - Math.cos(yaw) * seg * i;
      p[i * 3 + 1] = hy;
      p[i * 3 + 2] = hz - Math.sin(yaw) * seg * i;
    }
    Sp.ok = true;
  }
  p[0] = hx;
  p[1] = hy;
  p[2] = hz;
  for (let i = 1; i < JOINTS; i++) {
    const o = i * 3;
    let dx = p[o] - p[o - 3],
      dy = p[o + 1] - p[o - 2] + 0.0012 * Math.sin(t * 3 + i),
      dz = p[o + 2] - p[o - 1],
      l = Math.hypot(dx, dy, dz);
    if (l < 1e-5) {
      dx = -Math.cos(yaw);
      dy = 0;
      dz = -Math.sin(yaw);
      l = 1;
    }
    p[o] = p[o - 3] + (dx / l) * seg;
    p[o + 1] = p[o - 2] + (dy / l) * seg;
    p[o + 2] = p[o - 1] + (dz / l) * seg;
  }
  return Sp;
}
// bend the skeleton along the spine: whatever lies behind the head's centre is carried sideways to where the spine really is, instead of
// where a rigid body would have it. flex 0 = rigid, 1 = wholly along the spine. Bone speeds are kept true.
export function bendAlong(Wd, Sp, yaw, pitch, flex, dt) {
  if (!(flex > 0)) return Wd;
  const p = Sp.p,
    cp = Math.cos(pitch),
    fx = Math.cos(yaw) * cp,
    fy = Math.sin(pitch),
    fz = Math.sin(yaw) * cp,
    hx = p[0],
    hy = p[1],
    hz = p[2],
    same = Sp.sig === Wd.sig && dt > 0,
    max = (JOINTS - 1) * Sp.seg - 1e-4;
  Sp.sig = Wd.sig;
  for (let b = 0; b < Wd.n; b++) {
    const o = b * 3;
    for (let e = 0; e < 2; e++) {
      const P = e ? Wd.b : Wd.a,
        V = e ? Wd.vb : Wd.va,
        xi = -((P[o] - hx) * fx + (P[o + 1] - hy) * fy + (P[o + 2] - hz) * fz);
      if (xi <= 0) continue;
      const q = Math.min(max, xi) / Sp.seg,
        i = Math.floor(q),
        u = q - i,
        i3 = i * 3,
        f = flex * Math.min(1, xi / (Sp.seg * 0.8));
      for (let k = 0; k < 3; k++) {
        const on = p[i3 + k] + (p[i3 + 3 + k] - p[i3 + k]) * u,
          straight = (k === 0 ? hx : k === 1 ? hy : hz) - (k === 0 ? fx : k === 1 ? fy : fz) * Math.min(max, xi),
          d = (on - straight) * f;
        P[o + k] += d;
        if (same) V[o + k] += d / dt;
      }
    }
  }
  return Wd;
}
