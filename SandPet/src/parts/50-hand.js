// ---------------------------------------------------------------- the hand
const down = new Map();
let pinch = 0;
const camera = () => cameraOf(yaw, pitch, dist),
  rot = () => tiltRows(tiltA + ovA, tiltB + ovB);
function stirAt(ev) {
  const b = cv.getBoundingClientRect(),
    ray = rayOf(camera(), rot(), ((ev.clientX - b.left) / b.width) * 2 - 1, 1 - ((ev.clientY - b.top) / b.height) * 2, b.width / b.height),
    at = rayHit(ray, dist, (x, z) => bedTopAt(BED, x, z));
  if (!at) return;
  bedStir(BED, at[0], at[2]);
  if (S.engine === 'grains' && GS) {
    kickGrains(GS, at[0], at[1], at[2], 0.34, 0.5);
    agitG = Math.min(1, agitG + 0.12);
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
    dist = zoomPinch(dist, pinch, d);
    pinch = d;
    return;
  }
  if (S.mode === 'look') {
    [yaw, pitch] = dragLook(yaw, pitch, dx, dy);
  } else if (S.mode === 'tilt') {
    [tiltA, tiltB] = dragTilt(tiltA, tiltB, yaw, dx, dy);
  } else stirAt(e);
});
const up = (e) => {
  if (tap && e.type === 'pointerup' && isTap(e.clientX - tap[0], e.clientY - tap[1], performance.now() - tap[2])) {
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
    dist = zoomWheel(dist, e.deltaY);
  },
  { passive: false },
);
