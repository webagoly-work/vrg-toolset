// settings.mjs: the settings page: the look's sliders, what runs here and what does not, and where the data is.
import { AXES, SCALES, START, createHand } from './core/mix.mjs';
import { DEFAULT_MIX, STEPS } from './core/look.mjs';
import { el, $ } from './ui/dom.mjs';
import { T as D } from './ui/text.mjs';
import { T } from './text.mjs';

export function createSettingsPage({ store, features, left, mix, onMix }) {
  const box = $('#settings'), hand = createHand(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const part = (title, ...kids) => el('section', {}, el('h2', {}, title), ...kids);
  const valueOf = a => mix()[a] ?? DEFAULT_MIX[a], percent = v => Math.round(v * 100) + '%';
  function stepNote(a) {
    if (a === 'motion' && calm.matches) return T.calm;
    const v = valueOf(a), at = STEPS[a], names = Object.keys(D.scales.steps[a]).sort((p, q) => at[p] - at[q]);
    const on = names.filter(s => v >= at[s]).pop(), next = names.find(s => v < at[s]);
    return (on ? D.scales.now + D.scales.steps[a][on] : D.scales.none[a]) + '. ' + (next ? D.scales.next(percent(at[next]), D.scales.steps[a][next]) : D.scales.top);
  }
  const rows = [...AXES, ...SCALES].map(a => {
    const slider = el('input', { type: 'range', min: 0, max: 1, step: 0.01, 'data-axis': a }), out = el('output', {}), note = SCALES.includes(a) ? el('p', {}) : null;
    slider.addEventListener('input', () => { onMix(hand(mix(), a, Number(slider.value)), false); show(); });
    slider.addEventListener('change', () => onMix(mix(), true));
    return { a, slider, out, note, row: el('label', { class: 'axis' }, el('span', {}, D.axes[a]), slider, out) };
  });
  const show = () => { for (const { a, slider, out, note } of rows) { slider.value = valueOf(a); out.textContent = percent(valueOf(a)); if (note) note.textContent = stepNote(a); } };

  function draw() {
    box.replaceChildren(
      part(D.look, ...rows.filter(r => !r.note).map(r => r.row), el('p', {}, D.together), ...rows.filter(r => r.note).flatMap(r => [r.row, r.note]),
        el('button', { type: 'button', class: 'wide', id: 'start-mix', onclick: () => { onMix({ ...START }, true); show(); } }, D.startMix)),
      part(D.features, ...features.map(f => el('p', {}, f.name + (f.about ? ': ' + f.about : ''))), ...left.map(l => el('p', l.why === 'faulty' ? { class: 'bad' } : {}, T.left(l)))),
      part(D.data, el('p', { id: 'data-at' }, T.dataAt[store.kind]), ...store.problems.map(p => el('p', { class: 'bad' }, D.problem(p)))));
    show();
  }
  box.setAttribute('aria-label', D.settings);
  return { open() { draw(); box.hidden = false; box.scrollTop = 0; box.focus({ preventScroll: true }); }, close() { box.hidden = true; }, isOpen: () => !box.hidden };
}
