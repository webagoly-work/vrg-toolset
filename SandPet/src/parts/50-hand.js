// ---------------------------------------------------------------- the hand
const down = new Map();
let pinch = 0;
function camera() {
  const cp = Math.cos(pitch),
    C = [Math.sin(yaw) * cp * dist, Math.sin(pitch) * dist - 0.25, Math.cos(yaw) * cp * dist],
    f = norm([-C[0], -0.25 - C[1], -C[2]]),
    r = norm(cross(f, [0, 1, 0])),
    u = cross(r, f);
  return { C, f, r, u };
}
function rot() {
  const a = tiltA + ovA,
    b = tiltB + ovB,
    ca = Math.cos(a),
    sa = Math.sin(a),
    cb = Math.cos(b),
    sb = Math.sin(b);
  return [cb, -sb, 0, ca * sb, ca * cb, -sa, sa * sb, sa * cb, ca];
} // rows of Rx(a)*Rz(b)
function stirAt(ev) {
  const b = cv.getBoundingClientRect(),
    nx = ((ev.clientX - b.left) / b.width) * 2 - 1,
    ny = 1 - ((ev.clientY - b.top) / b.height) * 2,
    k = camera(),
    t = Math.tan(0.3),
    as = b.width / b.height;
  const d = norm([
      k.f[0] + k.r[0] * nx * t * as + k.u[0] * ny * t,
      k.f[1] + k.r[1] * nx * t * as + k.u[1] * ny * t,
      k.f[2] + k.r[2] * nx * t * as + k.u[2] * ny * t,
    ]),
    R = rot();
  const L = (v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]],
    o = L(k.C),
    dl = L(d);
  for (let s = dist - 2.2; s < dist + 2.2; s += 0.03) {
    const x = o[0] + dl[0] * s,
      y = o[1] + dl[1] * s,
      z = o[2] + dl[2] * s;
    if (Math.abs(x) > 1 || Math.abs(z) > 1 || y > 1 || y < -1) continue;
    const ci = Math.round(((x + 1) / 2) * (G - 1)),
      cj = Math.round(((z + 1) / 2) * (G - 1));
    if (y <= -1 + h[ci + cj * G] + 0.02) {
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
      if (S.engine === 'grains' && GS) {
        kickGrains(GS, x, y, z, 0.34, 0.5);
        agitG = Math.min(1, agitG + 0.12);
      }
      return;
    }
  }
}
// where the hand is over the glass (a mouse that hovers, a finger that drags): the creature watches it (spider.js)
const HAND = { x: 0, y: 0, t: -9, on: false };
cv.addEventListener('pointermove', (e) => {
  const b = cv.getBoundingClientRect();
  HAND.x = e.clientX - b.left;
  HAND.y = e.clientY - b.top;
  HAND.t = performance.now() / 1000;
  HAND.on = true;
});
cv.addEventListener('pointerleave', () => (HAND.on = false));
let tap = null;
cv.addEventListener('pointerdown', (e) => {
  tap = [e.clientX, e.clientY, performance.now()];
  cv.setPointerCapture(e.pointerId);
  down.set(e.pointerId, [e.clientX, e.clientY]);
  cv.style.cursor = 'grabbing';
  if (down.size === 2) {
    const p = [...down.values()];
    pinch = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
  }
  if (S.mode === 'stir') stirAt(e);
});
cv.addEventListener('pointermove', (e) => {
  const o = down.get(e.pointerId);
  if (!o) return;
  const dx = e.clientX - o[0],
    dy = e.clientY - o[1];
  down.set(e.pointerId, [e.clientX, e.clientY]);
  if (down.size === 2) {
    const p = [...down.values()],
      d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
    if (pinch) dist = Math.min(14, Math.max(5, (dist * pinch) / d));
    pinch = d;
    return;
  }
  if (S.mode === 'look') {
    yaw -= dx * 0.008;
    pitch = Math.min(1.2, Math.max(-0.1, pitch + dy * 0.006));
  } else if (S.mode === 'tilt') {
    const lx = dx * Math.cos(yaw) + dy * Math.sin(yaw),
      lz = -dx * Math.sin(yaw) + dy * Math.cos(yaw),
      m = 0.96;
    tiltA = Math.min(m, Math.max(-m, tiltA + lz * 0.006));
    tiltB = Math.min(m, Math.max(-m, tiltB - lx * 0.006));
  } else stirAt(e);
});
const up = (e) => {
  if (tap && e.type === 'pointerup' && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 8 && performance.now() - tap[2] < 450) {
    const b = cv.getBoundingClientRect();
    if (Math.hypot(e.clientX - b.left - EN.sx, e.clientY - b.top - EN.sy) < 80) {
      if (E.alive) attend();
      else E.pres = Math.min(1, E.pres + 0.34);
    }
  }
  tap = null;
  down.delete(e.pointerId);
  pinch = 0;
  if (!down.size) cv.style.cursor = 'grab';
};
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
cv.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    dist = Math.min(14, Math.max(5, dist * (1 + Math.sign(e.deltaY) * 0.08)));
  },
  { passive: false },
);
