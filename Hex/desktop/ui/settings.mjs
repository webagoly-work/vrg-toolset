// settings.mjs: the settings dialog (Ctrl+,): the look, the work area, the connectors, the features and where the data is.
import { AXES, SCALES, START, createHand } from './core/mix.mjs';
import { DEFAULT_MIX, STEPS } from './core/look.mjs';
import { el, $ } from './dom.mjs';
import { T } from './text.mjs';

export function createSettings({ app, call, notice, toggleDividers, onMix }) {
  const box = $('#settings');
  const part = (title, ...kids) => el('section', {}, el('h3', {}, title), ...kids);
  // data-key names a control, so the focus finds it again after the dialog was drawn anew
  const check = (key, label, on, onchange) => { const i = el('input', { type: 'checkbox', 'data-key': key, onchange }); i.checked = on; return el('label', {}, i, label); };

  const hand = createHand();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // a scale that an older mix does not have stands at the design's start value
  const valueOf = a => app.settings.mix[a] ?? DEFAULT_MIX[a];
  const percent = v => Math.round(v * 100) + '%';
  // under a scale: what is on now, and what comes next
  function stepNote(a) {
    if (a === 'motion' && calm.matches) return T.scales.calm;
    const v = valueOf(a), at = STEPS[a], names = Object.keys(T.scales.steps[a]).sort((p, q) => at[p] - at[q]);
    const on = names.filter(s => v >= at[s]).pop(), next = names.find(s => v < at[s]);
    return (on ? T.scales.now + T.scales.steps[a][on] : T.scales.none[a]) + '. ' + (next ? T.scales.next(percent(at[next]), T.scales.steps[a][next]) : T.scales.top);
  }
  function look() {
    const rows = [...AXES, ...SCALES].map(a => {
      const slider = el('input', { type: 'range', min: 0, max: 1, step: 0.01, 'data-axis': a, 'data-key': 'axis ' + a }), out = el('output', {}), note = SCALES.includes(a) ? el('p', { class: 'step' }) : null;
      slider.addEventListener('input', () => { onMix(hand(app.settings.mix, a, Number(slider.value)), false); show(); });
      slider.addEventListener('change', () => onMix(app.settings.mix, true));
      return { a, slider, out, note, row: el('label', { class: 'axis' }, el('span', {}, T.axes[a]), slider, out) };
    });
    const show = () => rows.forEach(({ a, slider, out, note }) => { slider.value = valueOf(a); out.textContent = percent(valueOf(a)); if (note) note.textContent = stepNote(a); });
    show();
    const back = el('button', { type: 'button', class: 'text', 'data-key': 'start mix', onclick: () => { onMix({ ...START }, true); show(); } }, T.startMix);
    const weights = rows.filter(r => !r.note), scales = rows.filter(r => r.note);
    return part(T.look, ...weights.map(r => r.row), el('p', { class: 'step' }, T.together), ...scales.flatMap(r => [r.row, r.note]), back);
  }

  function connectors() {
    if (!app.connectors.length) return part(T.connectors, el('p', {}, T.noConnectors));
    return part(T.connectors, ...app.connectors.flatMap(c => [
      check('connector ' + c.id, c.name, c.on, async e => {
        const r = await call('connector.turn', { id: c.id, on: e.target.checked });
        if (r.ok) app.connectors = r.value; else notice(r.code === 'connector-busy' ? T.busy : T.failed);
        draw();
      }), el('p', {}, c.about)]));
  }

  function draw() {
    const scroll = box.scrollTop, held = box.contains(document.activeElement) && document.activeElement.dataset.key;
    box.replaceChildren(
      el('header', {}, el('h2', { id: 'settings-title' }, T.settings), el('button', { type: 'button', class: 'text', 'data-key': 'close', onclick: () => box.close() }, T.close)),
      look(),
      part(T.work, check('dividers', T.dividersLong, app.settings.dividers, toggleDividers)),
      connectors(),
      part(T.features, ...app.features.map(f => el('p', {}, el('code', {}, f.name), f.about ? ': ' + f.about : '')), ...(app.features.length ? [] : [el('p', {}, T.none)]),
        ...app.problems.features.map(p => el('p', { class: 'bad' }, `${T.faulty}: ${p.folder} (${p.why})`))),
      part(T.data, el('p', {}, T.dataAt), el('p', {}, el('code', {}, app.home)),
        ...app.problems.files.map(p => el('p', { class: 'bad', ...(p.key ? { 'data-kept': p.key } : {}) }, T.problem(p))), el('p', {}, 'HEX ' + app.version)));
    const again = held && box.querySelector(`[data-key="${held}"]`);
    if (again) again.focus({ preventScroll: true });
    box.scrollTop = scroll;
  }
  box.setAttribute('aria-labelledby', 'settings-title');
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
  return {
    open() { if (!box.open) { draw(); box.showModal(); } },
    close() { if (box.open) box.close(); },
    refresh() { if (box.open) draw(); },
    settled(key) { for (const n of box.querySelectorAll(`[data-kept="${key}"]`)) n.remove(); },   // it was changed, so its old value is gone
  };
}
