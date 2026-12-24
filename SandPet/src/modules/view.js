// view: the camera's arithmetic, with no page. Matrices are column-major, 16 numbers, as WebGL takes them.
export const norm = (v) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
export const persp = (fy, asp, n, f) => {
  const t = 1 / Math.tan(fy / 2);
  return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
};
// the camera: it circles the cube at a distance and looks at a point a little below its middle. C where it is, f forward, r right, u up
export function cameraOf(yaw, pitch, dist) {
  const cp = Math.cos(pitch),
    C = [Math.sin(yaw) * cp * dist, Math.sin(pitch) * dist - 0.25, Math.cos(yaw) * cp * dist],
    f = norm([-C[0], -0.25 - C[1], -C[2]]),
    r = norm(cross(f, [0, 1, 0])),
    u = cross(r, f);
  return { C, f, r, u };
}
// the cube tilted by a (about x) and b (about z): the nine numbers of Rx(a) * Rz(b), by rows
export function tiltRows(a, b) {
  const ca = Math.cos(a),
    sa = Math.sin(a),
    cb = Math.cos(b),
    sb = Math.sin(b);
  return [cb, -sb, 0, ca * sb, ca * cb, -sa, sa * sb, sa * cb, ca];
}
// the view matrix of a camera
export const viewOf = (k) =>
  new Float32Array([
    k.r[0],
    k.u[0],
    -k.f[0],
    0,
    k.r[1],
    k.u[1],
    -k.f[1],
    0,
    k.r[2],
    k.u[2],
    -k.f[2],
    0,
    -(k.r[0] * k.C[0] + k.r[1] * k.C[1] + k.r[2] * k.C[2]),
    -(k.u[0] * k.C[0] + k.u[1] * k.C[1] + k.u[2] * k.C[2]),
    k.f[0] * k.C[0] + k.f[1] * k.C[1] + k.f[2] * k.C[2],
    1,
  ]);
// the field of view for a screen's shape: wider on a narrow (phone) screen so the cube still fits
export const fovOf = (asp) => Math.min(1.25, asp < 0.8 ? 0.6 * (0.8 / asp) ** 0.6 : 0.6);
// where a point of the world falls on a screen w by h: [x, y] from the top left
export function project(MV, p, w, h) {
  const cx = MV[0] * p[0] + MV[4] * p[1] + MV[8] * p[2] + MV[12],
    cy = MV[1] * p[0] + MV[5] * p[1] + MV[9] * p[2] + MV[13],
    cw = MV[3] * p[0] + MV[7] * p[1] + MV[11] * p[2] + MV[15];
  return [((cx / cw) * 0.5 + 0.5) * w, (1 - ((cy / cw) * 0.5 + 0.5)) * h];
}
