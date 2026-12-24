// The attribute wheel: a ring of axes, each a value from 0 to max, drawn as one shape. Taken from our own "attribute
// matrix" in the Varler SUI Rings study (Archive/files/sui-rings.html, the radar() function) and reworked for the Hex
// suit: there the values were set with sliders beside the wheel; here the wheel itself is the slider. Drag anywhere on
// it (the nearest axis takes the value of the distance from the middle), or focus a point and use the arrow keys.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};

// svg: an empty <svg>. axes: [{ key, name }]. values: { key: number }. base: the same shape, drawn as a dashed ghost.
// onChange(key, value, values) is called on every change. Returns { set(values), values }.
export function wheel(svg, { title, axes, values, base, max = 20, onChange = () => {} }) {
  const W = 400, H = 372, cx = 200, cy = 186, r = 112, n = axes.length;
  const ang = (i) => -Math.PI / 2 + (i / n) * 2 * Math.PI;
  const at = (rad, a) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
  const vals = { ...values };
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', title);
  svg.innerHTML = '';

  for (let l = 1; l <= 10; l++) el('circle', { cx, cy, r: (r * l) / 10, class: l % 5 ? 'wh-ring' : 'wh-ring wh-major' }, svg);
  for (let i = 0; i < n * 5; i++) { // the rim's ticks, a long one at each axis
    const a = -Math.PI / 2 + (i / (n * 5)) * 2 * Math.PI, [x1, y1] = at(r + 3, a), [x2, y2] = at(r + (i % 5 ? 6 : 10), a);
    el('line', { x1, y1, x2, y2, class: 'wh-tick' }, svg);
  }
  const labels = axes.map((ax, i) => {
    const a = ang(i), [x, y] = at(r, a), [lx, ly] = at(r + 22, a), c = Math.cos(a), s = Math.sin(a);
    el('line', { x1: cx, y1: cy, x2: x, y2: y, class: 'wh-axis' }, svg);
    const t = el('text', { x: lx, y: ly + (s > 0.5 ? 10 : s < -0.5 ? -3 : 4), 'text-anchor': Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end', class: 'wh-label' }, svg);
    const num = el('tspan', { class: 'wh-num' }, t);
    el('tspan', {}, t).textContent = ' ' + ax.name;
    return num;
  });
  const poly = (v) => axes.map((ax, i) => at((r * v[ax.key]) / max, ang(i)).map((z) => z.toFixed(1)).join(',')).join(' ');
  el('polygon', { points: poly(base), class: 'wh-base' }, svg);
  const shape = el('polygon', { class: 'wh-shape' }, svg);
  el('circle', { cx, cy, r: 15, class: 'wh-hub' }, svg);
  const sum = el('text', { x: cx, y: cy + 4, 'text-anchor': 'middle', class: 'wh-sum' }, svg);
  const dots = axes.map((ax, i) => {
    const d = el('circle', { r: 5.5, class: 'wh-dot', tabindex: 0, role: 'slider', 'aria-label': ax.name, 'aria-valuemin': 0, 'aria-valuemax': max, 'data-key': ax.key }, svg);
    d.addEventListener('keydown', (e) => {
      const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key];
      const to = e.key === 'Home' ? 0 : e.key === 'End' ? max : step ? vals[ax.key] + step : null;
      if (to === null) return;
      e.preventDefault();
      e.stopPropagation();
      put(i, to);
    });
    return d;
  });

  function draw() {
    shape.setAttribute('points', poly(vals));
    axes.forEach((ax, i) => {
      const [x, y] = at((r * vals[ax.key]) / max, ang(i));
      dots[i].setAttribute('cx', x.toFixed(1));
      dots[i].setAttribute('cy', y.toFixed(1));
      dots[i].setAttribute('aria-valuenow', vals[ax.key]);
      labels[i].textContent = String(vals[ax.key]).padStart(2, '0');
    });
    sum.textContent = String(axes.reduce((a, ax) => a + vals[ax.key], 0));
  }
  function put(i, v) {
    const to = Math.max(0, Math.min(max, Math.round(v)));
    if (to === vals[axes[i].key]) return;
    vals[axes[i].key] = to;
    draw();
    onChange(axes[i].key, to, { ...vals });
  }
  // a touch anywhere on the wheel: the axis it is nearest keeps the pointer until it lifts
  let held = -1;
  const where = (e) => {
    const m = svg.getScreenCTM();
    if (!m) return [0, 0];
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [p.x - cx, p.y - cy];
  };
  svg.addEventListener('pointerdown', (e) => {
    const [x, y] = where(e), d = Math.hypot(x, y);
    if (d > r + 30) return;
    const key = e.target.getAttribute && e.target.getAttribute('data-key');
    if (key) held = axes.findIndex((ax) => ax.key === key); // a point taken by itself, wherever it is
    else {
      const turn = (Math.atan2(y, x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI);
      held = Math.round((turn / (2 * Math.PI)) * n) % n;
      put(held, (d / r) * max);
    }
    svg.setPointerCapture(e.pointerId);
    dots[held].focus({ preventScroll: true });
    e.preventDefault();
  });
  svg.addEventListener('pointermove', (e) => {
    if (held < 0) return;
    const [x, y] = where(e), a = ang(held);
    put(held, ((x * Math.cos(a) + y * Math.sin(a)) / r) * max); // how far along its own axis
  });
  const drop = () => (held = -1);
  svg.addEventListener('pointerup', drop);
  svg.addEventListener('pointercancel', drop);

  draw();
  return {
    get values() { return { ...vals }; },
    set(v) { for (const ax of axes) if (v[ax.key] !== undefined) vals[ax.key] = Math.max(0, Math.min(max, Math.round(v[ax.key]))); draw(); },
  };
}

// The two wheels of the pet. Every axis runs 0 to 20 and 10 is the animal as it was made.
export const CHARACTER = [
  { key: 'curiosity', name: 'Curiosity', note: 'how far its head turns after what moves' },
  { key: 'alertness', name: 'Alertness', note: 'how fast it turns to look, how often it blinks' },
  { key: 'playfulness', name: 'Playfulness', note: 'how often it hops' },
  { key: 'calm', name: 'Calm', note: 'how long it stands when it stops' },
  { key: 'wanderlust', name: 'Wanderlust', note: 'how many of its stops it walks past' },
  { key: 'boldness', name: 'Boldness', note: 'how near the glass it walks' },
];
export const MOVEMENT = [
  { key: 'pace', name: 'Pace', note: 'how fast it walks' },
  { key: 'stride', name: 'Stride', note: 'how much floor one turn of the legs covers' },
  { key: 'swing', name: 'Swing', note: 'how far each leg swings' },
  { key: 'lift', name: 'Lift', note: 'how high a foot comes off the floor' },
  { key: 'bounce', name: 'Bounce', note: 'how much the body rides on its steps' },
  { key: 'tail', name: 'Tail', note: 'how widely the brush sways' },
];
export const MADE = Object.fromEntries([...CHARACTER, ...MOVEMENT].map((a) => [a.key, 10]));
