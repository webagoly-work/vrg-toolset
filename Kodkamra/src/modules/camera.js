// camera: the stage's arithmetic, with no page (seam S7'). Matrices are column-major, 16 numbers, as WebGL takes them.
// The camera circles a target at a distance: yaw about the up axis (y), pitch above the horizon.
import { columnOf } from './cloud.js';
import { kkClamp } from './kk-util.js';

const camNorm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const camCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function camMul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
export const CAM_PITCH = 1.45; // it never goes over the top
export const CAM_FOV = 0.7; // the field of view, top to bottom, in radians
// where the camera is (C) and its forward, right and up
export function orbitCamera(cam) {
  const p = kkClamp(cam.pitch, -CAM_PITCH, CAM_PITCH),
    cp = Math.cos(p),
    t = cam.target || [0, 0, 0],
    C = [t[0] + Math.sin(cam.yaw) * cp * cam.dist, t[1] + Math.sin(p) * cam.dist, t[2] + Math.cos(cam.yaw) * cp * cam.dist],
    f = camNorm([t[0] - C[0], t[1] - C[1], t[2] - C[2]]),
    r = camNorm(camCross(f, [0, 1, 0])),
    u = camCross(r, f);
  return { C, f, r, u };
}
// the whole matrix, world to clip, for a screen of that shape; near and far are set round the target by `reach`
export function cameraVP(cam, aspect, reach = 4) {
  const k = orbitCamera(cam),
    near = Math.max(0.01, cam.dist - reach),
    far = cam.dist + reach,
    t = 1 / Math.tan((cam.fov || CAM_FOV) / 2),
    P = new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]),
    V = new Float32Array([k.r[0], k.u[0], -k.f[0], 0, k.r[1], k.u[1], -k.f[1], 0, k.r[2], k.u[2], -k.f[2], 0, -(k.r[0] * k.C[0] + k.r[1] * k.C[1] + k.r[2] * k.C[2]), -(k.u[0] * k.C[0] + k.u[1] * k.C[1] + k.u[2] * k.C[2]), k.f[0] * k.C[0] + k.f[1] * k.C[1] + k.f[2] * k.C[2], 1]);
  return { vp: camMul(P, V), near, far };
}
// how many pixels one unit covers at distance 1 on a screen h pixels high (a look's env.px)
export const pixelScale = (h, fov = CAM_FOV) => h / (2 * Math.tan(fov / 2));
// where a point of the world falls on a screen w by h: [x, y, distance]; x, y from the top left; distance <= 0 is behind
export function projectPoint(vp, p, w, h) {
  const cx = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12],
    cy = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13],
    cw = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
  return [(cx / cw * 0.5 + 0.5) * w, (0.5 - cy / cw * 0.5) * h, cw];
}
// the distance from which a box fits the screen, whatever way the camera is turned
export function fitDistance(bounds, aspect, fov = CAM_FOV) {
  const r = Math.hypot(bounds.hi[0] - bounds.lo[0], bounds.hi[1] - bounds.lo[1], bounds.hi[2] - bounds.lo[2]) / 2,
    half = Math.min(fov / 2, Math.atan(Math.tan(fov / 2) * aspect));
  return r / Math.sin(half);
}
// a drag of dx, dy pixels turns the camera; a wheel or a pinch by `zoom` (>1: closer) changes the distance
export function orbitDrag(cam, dx, dy, zoom = 1, limits = [0.5, 40]) {
  return { ...cam, yaw: cam.yaw - dx * 0.008, pitch: kkClamp(cam.pitch + dy * 0.008, -CAM_PITCH, CAM_PITCH), dist: kkClamp(cam.dist / zoom, limits[0], limits[1]) };
}
// the point drawn under the pointer: of the points whose disc covers (x, y), the nearest to the camera; -1 for none.
// opts: px (pixelScale), size (the look's point width), slack (pixels a finger may miss by)
export function pickPoint(cloud, vp, w, h, x, y, opts = {}) {
  const P = cloud.columns.P.data,
    S = columnOf(cloud, 'size').data,
    px = opts.px || pixelScale(h),
    size = opts.size || 0.01,
    slack = opts.slack === undefined ? 3 : opts.slack;
  let best = -1,
    bestW = Infinity;
  for (let i = 0; i < cloud.n; i++) {
    const cw = vp[3] * P[i * 3] + vp[7] * P[i * 3 + 1] + vp[11] * P[i * 3 + 2] + vp[15];
    if (cw <= 0 || cw >= bestW) continue;
    const sx = ((vp[0] * P[i * 3] + vp[4] * P[i * 3 + 1] + vp[8] * P[i * 3 + 2] + vp[12]) / cw * 0.5 + 0.5) * w - x,
      sy = (0.5 - (vp[1] * P[i * 3] + vp[5] * P[i * 3 + 1] + vp[9] * P[i * 3 + 2] + vp[13]) / cw * 0.5) * h - y,
      r = Math.max(1, (px * size * S[i]) / cw) / 2 + slack;
    if (sx * sx + sy * sy <= r * r) {
      best = i;
      bestW = cw;
    }
  }
  return best;
}
// the glass: the twelve edges of a box as line segments (24 points, x y z each)
export function glassLines(lo, hi) {
  const c = (i) => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]],
    out = [];
  for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) out.push(...c(i), ...c(i | b));
  return new Float32Array(out);
}
