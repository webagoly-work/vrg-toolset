// hand: what a finger or a mouse on the glass means, as arithmetic. A drag looks round the cube or tilts it, a pinch or the wheel
// comes nearer, a short still press is a tap, and a touch in stir mode is a ray into the cube that meets the bed somewhere. No page.
import { norm } from './view.js';
// a drag in look mode: round it, and over it (never under the floor, never straight down)
export const dragLook = (yaw, pitch, dx, dy) => [yaw - dx * 0.008, Math.min(1.2, Math.max(-0.1, pitch + dy * 0.006))];
// a drag in tilt mode: the cube tips the way the hand moves as the viewer sees it, whichever side they look from
export function dragTilt(a, b, yaw, dx, dy) {
  const lx = dx * Math.cos(yaw) + dy * Math.sin(yaw),
    lz = -dx * Math.sin(yaw) + dy * Math.cos(yaw),
    m = 0.96;
  return [Math.min(m, Math.max(-m, a + lz * 0.006)), Math.min(m, Math.max(-m, b - lx * 0.006))];
}
const NEAR = 5,
  FAR = 14;
export const zoomWheel = (dist, deltaY) => Math.min(FAR, Math.max(NEAR, dist * (1 + Math.sign(deltaY) * 0.08)));
// two fingers: was and now are the distance between them
export const zoomPinch = (dist, was, now) => (was && now ? Math.min(FAR, Math.max(NEAR, (dist * was) / now)) : dist);
// a tap: the finger hardly moved and came up soon
export const isTap = (dx, dy, ms) => Math.hypot(dx, dy) < 8 && ms < 450;
// the ray from the eye through a point of the screen, in the cube's own (tilted) frame. k: the camera (view.js cameraOf),
// R: the tilt (tiltRows), nx, ny: the point, -1..1 from the middle, ny up; as: the screen's width over its height.
export function rayOf(k, R, nx, ny, as) {
  const t = Math.tan(0.3),
    d = norm([
      k.f[0] + k.r[0] * nx * t * as + k.u[0] * ny * t,
      k.f[1] + k.r[1] * nx * t * as + k.u[1] * ny * t,
      k.f[2] + k.r[2] * nx * t * as + k.u[2] * ny * t,
    ]),
    L = (v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];
  return { o: L(k.C), d: L(d) };
}
// where a ray first meets the bed inside the cube: [x, y, z], or null. dist: how far the eye is; top(x, z): the bed's top there.
export function rayHit(ray, dist, top) {
  const { o, d } = ray;
  for (let s = dist - 2.2; s < dist + 2.2; s += 0.03) {
    const x = o[0] + d[0] * s,
      y = o[1] + d[1] * s,
      z = o[2] + d[2] * s;
    if (Math.abs(x) > 1 || Math.abs(z) > 1 || y > 1 || y < -1) continue;
    if (y <= top(x, z) + 0.02) return [x, y, z];
  }
  return null;
}
