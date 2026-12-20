// Ötlettér · mouse, touch and wheel → actions (HARNESS.md §2.3). The prototype's camera feel, unchanged:
// drag orbits with inertia, pinch and wheel zoom, a short tap picks.
'use strict';
OtletterApp.inputs.register('pointer', {
  label: 'Egér és érintés',
  start(ctx) {
    const cv = ctx.canvas, fingers = new Map();
    let dragging = false, lx = 0, ly = 0, moved = 0, pinch = 0;
    const down = e => {
      cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]);
      dragging = true; moved = 0; lx = e.clientX; ly = e.clientY; cv.classList.add('huz');
      ctx.emit({ type: 'hold', on: true });
      if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    };
    const move = e => {
      if (dragging && fingers.has(e.pointerId)) {
        fingers.set(e.pointerId, [e.clientX, e.clientY]);
        if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) ctx.emit({ type: 'zoom', factor: pinch / d }); pinch = d; moved += 5; return; }
        const dx = e.clientX - lx, dy = e.clientY - ly; moved += Math.abs(dx) + Math.abs(dy);
        ctx.emit({ type: 'orbit', dx, dy }); lx = e.clientX; ly = e.clientY; return;
      }
      ctx.emit({ type: 'hover', x: e.clientX, y: e.clientY });
    };
    const up = e => {
      fingers.delete(e.pointerId); if (fingers.size < 2) pinch = 0; if (fingers.size) return;
      dragging = false; cv.classList.remove('huz'); ctx.emit({ type: 'hold', on: false });
      if (moved < 6) ctx.emit({ type: 'tap', x: e.clientX, y: e.clientY });
    };
    const cancel = e => { fingers.delete(e.pointerId); dragging = false; ctx.emit({ type: 'hold', on: false }); };
    const wheel = e => { e.preventDefault(); ctx.emit({ type: 'zoom', factor: 1 + e.deltaY * .001 }); };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', cancel);
    cv.addEventListener('wheel', wheel, { passive: false });
    return () => {
      cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', cancel); cv.removeEventListener('wheel', wheel);
    };
  },
});
