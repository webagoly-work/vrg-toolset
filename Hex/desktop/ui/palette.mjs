// palette.mjs: the command palette (Ctrl+K). Arrows move, Enter runs, Esc closes.
import { search } from './core/palette.mjs';
import { el, $ } from './dom.mjs';
import { T } from './text.mjs';

export function createPalette({ commands }) {
  const box = $('#palette'), input = $('#palette-input'), list = $('#palette-list');
  let hits = [], at = 0;
  input.placeholder = T.find;
  input.setAttribute('aria-label', T.find);

  function run(i) { const c = hits[i]; if (!c) return; box.close(); c.run(); }
  function mark(i) {
    if (!hits.length) return;
    at = (i + hits.length) % hits.length;
    [...list.children].forEach((li, n) => li.setAttribute('aria-selected', n === at));
    input.setAttribute('aria-activedescendant', 'hit-' + at);
    list.children[at].scrollIntoView({ block: 'nearest' });
  }
  function show() {
    hits = search(commands, input.value);
    list.replaceChildren(...hits.map((c, i) => el('li', { role: 'option', id: 'hit-' + i, onclick: () => run(i), onpointermove: () => { if (at !== i) mark(i); } }, el('span', {}, c.title), el('small', {}, c.group))));
    if (hits.length) mark(0);
    else { input.removeAttribute('aria-activedescendant'); list.append(el('li', { class: 'none' }, T.noHit)); }
  }
  input.addEventListener('input', show);
  input.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); mark(at + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mark(at - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); run(at); }
  });
  box.addEventListener('click', e => { if (e.target === box) box.close(); });

  const open = () => { if (box.open) return; input.value = ''; box.showModal(); show(); input.focus(); };
  const close = () => { if (box.open) box.close(); };
  return { open, close, toggle: () => (box.open ? close() : open()) };
}
