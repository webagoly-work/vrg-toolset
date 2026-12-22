// settings.mjs: the settings dialog (Ctrl+,): the look, the work area, the connectors, the features and where the data is.
import { AXES, setAxis } from './core/mix.mjs';
import { IS_PLACEHOLDER } from './core/look.mjs';
import { el, $ } from './dom.mjs';
import { T } from './text.mjs';

export function createSettings({ app, call, notice, toggleDividers, onMix }) {
  const box = $('#settings');
  const part = (title, ...kids) => el('section', {}, el('h3', {}, title), ...kids);
  const check = (label, on, onchange) => { const i = el('input', { type: 'checkbox', onchange }); i.checked = on; return el('label', {}, i, label); };

  function look() {
    const rows = AXES.map(a => {
      const slider = el('input', { type: 'range', min: 0, max: 1, step: 0.01, 'data-axis': a }), out = el('output', {});
      slider.addEventListener('input', () => { onMix(setAxis(app.settings.mix, a, Number(slider.value)), false); show(); });
      slider.addEventListener('change', () => onMix(app.settings.mix, true));
      return { a, slider, out, row: el('label', { class: 'axis' }, el('span', {}, T.axes[a]), slider, out) };
    });
    const show = () => rows.forEach(({ a, slider, out }) => { slider.value = app.settings.mix[a]; out.textContent = Math.round(app.settings.mix[a] * 100) + '%'; });
    show();
    return part(T.look, ...rows.map(r => r.row), ...(IS_PLACEHOLDER ? [el('p', {}, T.lookNote)] : []));
  }

  function connectors() {
    if (!app.connectors.length) return part(T.connectors, el('p', {}, T.noConnectors));
    return part(T.connectors, ...app.connectors.flatMap(c => [
      check(c.name, c.on, async e => {
        const r = await call('connector.turn', { id: c.id, on: e.target.checked });
        if (r.ok) app.connectors = r.value; else notice(T.failed);
        draw();
      }), el('p', {}, c.about)]));
  }

  function draw() {
    const scroll = box.scrollTop;
    box.replaceChildren(
      el('header', {}, el('h2', { id: 'settings-title' }, T.settings), el('button', { type: 'button', class: 'text', onclick: () => box.close() }, T.close)),
      look(),
      part(T.work, check(T.dividersLong, app.settings.dividers, toggleDividers)),
      connectors(),
      part(T.features, ...app.features.map(f => el('p', {}, el('code', {}, f.name), f.about ? ': ' + f.about : '')), ...(app.features.length ? [] : [el('p', {}, T.none)]),
        ...app.problems.features.map(p => el('p', { class: 'bad' }, `${T.faulty}: ${p.folder} (${p.why})`))),
      part(T.data, el('p', {}, T.dataAt), el('p', {}, el('code', {}, app.home)),
        ...app.problems.files.map(p => el('p', { class: 'bad' }, T.files[p.file] + ' ' + T.fileState[p.state])), el('p', {}, 'HEX ' + app.version)));
    box.scrollTop = scroll;
  }
  box.setAttribute('aria-labelledby', 'settings-title');
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
  return {
    open() { if (!box.open) { draw(); box.showModal(); } },
    close() { if (box.open) box.close(); },
    refresh() { if (box.open) draw(); },
  };
}
