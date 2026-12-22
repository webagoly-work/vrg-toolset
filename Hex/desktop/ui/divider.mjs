// divider.mjs: one draggable divider, by mouse, pen, touch or arrow keys. `value` is the size in pixels of what lies before it.
export function attachDivider(node, { label, onMove, onDone }) {
  let s = { on: true, value: 0, min: 0, max: 0 }, drag = null;
  const row = () => node.classList.contains('row');
  const at = e => (row() ? e.clientX : e.clientY);
  node.setAttribute('role', 'separator');
  node.setAttribute('aria-label', label);

  node.addEventListener('pointerdown', e => {
    if (!s.on || e.button !== 0) return;
    drag = { from: at(e), value: s.value, moved: false };
    node.setPointerCapture(e.pointerId);
    node.classList.add('drag');
    document.body.classList.add('dragging');                        // or a feature's page would swallow the pointer
    e.preventDefault();
  });
  node.addEventListener('pointermove', e => { if (drag) { drag.moved = true; onMove(drag.value + at(e) - drag.from); } });
  node.addEventListener('lostpointercapture', () => {
    if (!drag) return;
    const { moved } = drag;
    drag = null;
    node.classList.remove('drag');
    document.body.classList.remove('dragging');
    if (moved) onDone();
  });
  node.addEventListener('keydown', e => {
    const step = { ArrowLeft: row() && -1, ArrowRight: row() && 1, ArrowUp: !row() && -1, ArrowDown: !row() && 1 }[e.key];
    if (!s.on || !step) return;
    e.preventDefault();
    onMove(s.value + step * (e.shiftKey ? 80 : 16));
    onDone();
  });
  return {
    dragging: () => !!drag,
    set(next) {
      s = next;
      node.tabIndex = s.on ? 0 : -1;
      node.setAttribute('aria-disabled', !s.on);
      node.setAttribute('aria-orientation', row() ? 'vertical' : 'horizontal');
      for (const [k, v] of [['now', s.value], ['min', s.min], ['max', s.max]]) node.setAttribute('aria-value' + k, v);
    },
  };
}
