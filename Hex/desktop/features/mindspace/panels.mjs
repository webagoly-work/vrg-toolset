// panels.mjs: the two side panels. Left: what is shown and how. Right: what is chosen, as text; it is also the picture in words and numbers.
import { byName } from '/_hex/names.mjs';
import { el, icon } from './dom.mjs';
import { T } from './text.mjs';
import { AXES } from './axes.mjs';
import { LINKS } from './tags.mjs';
import { linksOf, plain, grainsIn, limitsOf, dayText, localDay } from './model.mjs';
import { dateText, slotText, bandText } from './draw.mjs';

const MANY = 200;
const button = (text, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, text);
const field = (id, label, node) => { node.id = id; return el('div', { class: 'field' }, el('label', { for: id }, label), node); };
const choose = (value, options, onchange, props = {}) => { const s = el('select', { onchange: e => onchange(e.target.value), ...props }, options.map(([v, text, off]) => el('option', { value: v, disabled: off }, text))); s.value = value; return s; };
export const layerName = (m, code) => T.layers[code] || (m && m.layerNames[code]) || code;
export const dayOf = n => (n.day === null ? T.undated : (n.via ? '≈ ' : '') + dateText(n.day));
// a small heap of points, one for each grain of age; the words beside it say the same in days
const HEAP = 120;
export const grains = days => { const n = grainsIn(days); return n ? el('span', { class: 'grains', title: T.grains(n), 'aria-hidden': 'true' }, Array.from({ length: Math.min(n, HEAP) }, () => el('i'))) : null; };
const sinceDay = day => localDay(Date.now()) - day;
const kindOf = n => T.kinds[n.layer + ':' + n.kind] || T.kinds[n.kind] || T.kinds[n.kind.split('/')[0]] || n.kind;
export const tagName = t => T.tags[t.id]?.name || t.name || t.id;

// A field somebody may be typing in stays the same element through every redraw (s.fields): its cursor and half-typed parts live in it.
// Leaving it with the mouse: the redraw waits for the end of the click, or it would take away what is being clicked.
let pressed = false;
addEventListener('pointerdown', () => { pressed = true; }, true);
for (const up of ['pointerup', 'pointercancel']) addEventListener(up, () => { pressed = false; }, true);
function whenLeft(to, f) {
  let over = false;
  const go = () => { if (!over) { over = true; setTimeout(f); } };
  if (!pressed) go(); else for (const [n, type] of to && to.tagName === 'SELECT' ? [[to, 'change'], [to, 'blur']] : [[window, 'pointerup'], [window, 'pointercancel']]) n.addEventListener(type, go, { once: true, capture: true });
}
// puts what is in `fresh` in the place of what is in `old`, all but `keep`, which never leaves the page; `stand` holds its place in `fresh`
function renewAround(old, fresh, keep, stand) {
  const way = [...old.childNodes].find(n => n.contains(keep)), kids = [...fresh.childNodes], at = kids.findIndex(n => n.contains(stand));
  for (const n of [...old.childNodes]) if (n !== way) n.remove();
  way.before(...kids.slice(0, at)); way.after(...kids.slice(at + 1));
  if (way !== keep) renewAround(way, kids[at], keep, stand);
}
// Chromium tells of a change at every digit that makes a date, the year 2 included. So a typed date is taken on Enter or when the field is
// left; one picked from the calendar at once.
function dayField(s, a) {
  let keys = false;                                                 // the last change was typed, not picked (space, F4 and Alt+down open the calendar)
  const n = el('input', { type: 'date', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); take(); } else if (e.key === ' ' || e.key === 'F4' || (e.altKey && e.key === 'ArrowDown')) keys = false; else if (e.key !== 'Tab') keys = n.typed = true; }, onpointerdown: () => { keys = false; }, onchange: () => { if (!keys) take(); },
    onblur: e => { keys = false; whenLeft(e.relatedTarget, () => { if (document.activeElement !== n && s.fields.day === n) take(); }); } });
  const take = () => {
    if (n.validity.badInput) return;                                // half a date: it stays for later
    const f = s.view.focus; keys = n.typed = false;
    if (n.value !== (f && f.kind === 'day' ? f.day : '')) a.focus(n.value ? { kind: 'day', day: n.value } : null);
  };
  return n;
}
// n.typed: there is something in it that was not sent yet; until then the field does not follow the view
function wordField(a) {
  const n = el('input', { type: 'search', placeholder: T.word, maxlength: 100, oninput: () => { n.typed = true; }, onkeydown: e => { if (e.key === 'Enter') n.send(); } });
  n.send = () => { const text = n.value.trim(); n.typed = false; a.focus(text ? { kind: 'word', text } : null); };
  return n;
}
function itemField(s, a) {
  const n = el('input', { type: 'search', autocomplete: 'off', oninput: () => n.look() });
  n.hits = el('ul', { class: 'rows few', hidden: true });
  n.look = () => {
    const found = a.search(n.value);
    n.hits.hidden = !n.value.trim();
    n.hits.replaceChildren(...(found.length ? found.map(i => row(s, i, () => { n.value = ''; a.focus({ kind: 'item', id: s.model.items[i].id }); })) : [el('li', { class: 'hint' }, T.noHit)]));
  };
  return n;
}

// a: what the page can do (mindspace.mjs); s: its state
export function drawLeft(box, s, a) {
  const { view, model, tags } = s, inTag = s.layers, count = new Map(), typing = s.fields[s.focusKind], stand = typing && typing === document.activeElement && box.contains(typing) ? el('i') : null;
  for (const n of model.items) count.set(n.layer, (count.get(n.layer) || 0) + 1);
  const axisList = () => AXES.map(k => [k, T.axes[k], k === 'step' && !view.focus]);
  // the layers of the view of everything stand under the names of their rings, from the core outwards
  const rings = new Map(s.rings.map(r => [r.code, r.ring])), all = [...new Set(rings.values())].sort((p, q) => p - q), tagOf = ring => tags.find(t => t.ring === ring), ringed = view.x === 'ring' || view.y === 'ring', middle = s.rings.find(r => r.middle), own = tags.find(t => t.id === view.tag).view, grouped = all.length > 1 && (own.x === 'ring' || own.y === 'ring');
  const kids = [
    el('section', {},
      tags.length > 1 ? [field('tag', T.view, choose(view.tag, tags.map(t => [t.id, tagName(t)]), a.tag)), T.tags[view.tag] ? el('p', { class: 'hint about' }, T.tags[view.tag].about) : null] : null,
      el('h3', {}, T.shown),
      (grouped ? all.flatMap(r => [tagName(tagOf(r)), ...inTag.filter(l => rings.get(l.code) === r)]) : inTag).map(l => {
        if (typeof l === 'string') return el('p', { class: 'hint ring' }, l);
         const i = el('input', { type: 'checkbox', 'data-layer': l.code, onchange: e => a.layer(l.code, e.target.checked) }); i.checked = !view.off.includes(l.code); return el('label', { class: 'layer' }, i, icon(l.shape), el('span', {}, layerName(model, l.code), model.kept.has(l.code) ? el('small', { class: 'kept', title: T.keptLong(dateText(model.kept.get(l.code).day)) }, T.kept(dateText(model.kept.get(l.code).day)), grains(sinceDay(model.kept.get(l.code).day))) : null), el('small', {}, String(count.get(l.code) || 0))); }),
      view.off.length ? button(T.all, () => a.layer(null, true), { class: 'quiet', 'data-act': 'all' }) : null),
    el('section', {}, el('h3', {}, T.axesTitle),
      field('axis-x', T.across, choose(view.x, axisList(), v => a.axis('x', v))), field('axis-y', T.down, choose(view.y, axisList(), v => a.axis('y', v))), el('div', { class: 'acts' }, button(T.swap, a.swap, { class: 'quiet', 'data-act': 'swap' }), ringed && all.length > 1 ? button(T.flip, a.flip, { class: 'quiet', 'data-act': 'flip', title: T.flipLong, 'aria-pressed': String(view.flip) }) : null),
      ringed && all.length > 1 && middle ? el('p', { class: 'hint', id: 'middle' }, T.middle(tagName(tagOf(middle.ring)))) : null),
    focusPart(s, a, stand),
    el('section', {}, el('h3', {}, T.links), choose(view.links, LINKS.map(k => [k, T.linkModes[k]]), a.links, { id: 'links', 'aria-label': T.links }), el('p', { class: 'hint', id: 'flow-count' })),
    el('section', {}, el('h3', {}, T.key), el('ul', { class: 'legend' },
      [['circle', '', false, T.keys.real], ['circle', '', true, T.keys.borrowed], ['square', 'open', false, T.keys.open], ['triangle', 'trouble', false, T.keys.trouble], ['hexagon', 'moving', false, T.keys.moving], ['hexagon', 'parked', false, T.keys.parked], ['hexagon', '', true, T.keys.group], ['triangle', 'open', false, T.keys.signal]]
        .map(([shape, is, hollow, text]) => el('li', {}, icon(shape, is, hollow), text)), el('li', {}, el('span', { class: 'grains', 'aria-hidden': 'true' }, [1, 2, 3].map(() => el('i'))), T.keys.grain), model.kept.size ? el('li', {}, el('i', { class: 'hatch', 'aria-hidden': 'true' }), T.keys.stale) : null)),
  ];
  // the panel is drawn again after a change; the focus stays on the same control
  const at = document.activeElement, id = box.contains(at) ? at.id || (at.dataset.layer && `[data-layer="${at.dataset.layer}"]`) || (at.dataset.act && `[data-act="${at.dataset.act}"]`) : '', scroll = box.scrollTop;
  const now = [...(s.phone ? [button(T.close, () => a.setting(false), { class: 'main', 'data-act': 'close-setting' })] : []), ...kids];
  if (stand) renewAround(box, el('div', {}, now), typing, stand); else box.replaceChildren(...now);
  box.scrollTop = scroll;
  if (id && !stand) { const n = box.querySelector(/^\[/.test(id) ? id : '#' + id); if (n) n.focus({ preventScroll: true }); }
}

const inTagHas = (s, code) => s.layers.some(l => l.code === code);
function focusPart(s, a, stand) {
  const { view, model } = s, f = view.focus, kind = s.focusKind;
  let control = null;
  if (kind === 'item') {
    const n = s.fields.item = s.fields.item || itemField(s, a), said = f && f.kind === 'item' && model.at.has(f.id) ? model.items[model.at.get(f.id)].title : '';
    n.placeholder = said || T.findItem; n.look();
    control = [field('focus-item', T.focusKinds.item, stand || n), n.hits];
  } else if (kind === 'line') {
    const lines = byName(model.items.filter(n => n.kind === 'line'), n => n.title);
    control = field('focus-line', T.focusKinds.line, choose(f && f.kind === 'line' ? f.id : '', [['', T.pickLine], ...lines.map(n => [n.id, n.title])], id => a.focus(id ? { kind: 'line', id } : null)));
  } else if (kind === 'word') {
    const n = s.fields.word = s.fields.word || wordField(a);
    if (!n.typed) n.value = f && f.kind === 'word' ? f.text : '';
    control = field('focus-word', T.focusKinds.word, el('div', { class: 'with' }, stand || n, button(T.go, n.send, { 'data-act': 'word-go' })));
    control.querySelector('label').setAttribute('for', 'focus-text'); n.id = 'focus-text';
  } else if (kind === 'day') {
    const n = s.fields.day = s.fields.day || dayField(s, a);
    if (model.range) for (const [k, d] of [['min', limitsOf(model.range).from], ['max', limitsOf(model.range).to]]) if (n[k] !== dayText(d)) n[k] = dayText(d);   // writing them empties a half-typed date
    if (!n.typed) n.value = f && f.kind === 'day' ? f.day : '';
    control = field('focus-day', T.focusKinds.day, stand || n);
  }
  const only = el('input', { type: 'checkbox', 'data-act': 'only', onchange: e => a.only(e.target.checked) });
  only.checked = view.only;
  return el('section', {}, el('h3', {}, T.focus),
    field('focus-kind', T.focus, choose(kind, Object.entries(T.focusKinds).map(([k, text]) => [k, text, k === 'line' && !inTagHas(s, 'L') && kind !== 'line']), a.focusKind)), control,
    !f ? el('p', { class: 'hint' }, T.focusHint) : s.focus ? [el('p', { class: 'hint', id: 'focus-near' }, T.near(s.focus.step.size)), el('label', { class: 'check' }, only, T.only)] : s.finding ? null : el('p', { class: 'warn' }, f.kind === 'word' ? T.noHit : T.focusGone),
    f ? button(T.clear, () => a.focus(null), { class: 'quiet', 'data-act': 'clear-focus' }) : null);
}

function row(s, i, onclick, note = '') {
  const n = s.model.items[i], hidden = !s.on.has(n.layer);
  return el('li', {}, el('button', { type: 'button', onclick, 'data-item': n.id }, icon(s.shapes.get(n.layer), n.is, !!n.via),
    el('span', {}, el('span', { class: 'name' }, n.title || n.id), el('small', {}, [note, note ? '' : kindOf(n), dayOf(n), hidden ? T.hidden : ''].filter(Boolean).join(' · ')))));
}

export function drawRight(box, s, a) {
  const at = document.activeElement, held = box.contains(at), { model, chosen, cell, lay } = s;
  const c = cell && lay.cells.get(cell), all = c ? [...c.signals, ...c.items] : [];
  let kids;
  if (chosen >= 0) kids = itemPart(s, a);
  else if (c) kids = [
    el('section', {}, el('h2', { tabindex: -1 }, cellTitle(s, c)), el('p', { class: 'hint' }, cellFacts(s, c).join(' · '))),
    el('div', { class: 'acts' }, button(T.zoomIn, () => a.zoomTo(c), { 'data-act': 'zoom-cell' })),
    el('ul', { class: 'rows' }, all.slice(0, MANY).map(i => row(s, i, () => a.choose(i))), all.length > MANY ? el('li', { class: 'hint' }, T.moreItems(all.length - MANY)) : null)];
  else {
    const rows = s.layers.filter(l => s.on.has(l.code)).map(l => { const n = s.items.filter(x => x.layer === l.code), via = n.filter(x => x.via).length, none = n.filter(x => x.day === null).length; return el('tr', {}, el('td', {}, layerName(model, l.code)), [n.length, n.length - via - none, via, none].map(v => el('td', {}, String(v)))); });
    kids = [el('section', {}, el('h3', {}, T.details), el('p', { class: 'hint' }, T.nothing)),
      el('section', {}, el('h3', {}, T.sums), el('table', {}, el('tr', {}, el('th', {}, ''), Object.values(T.sumRow).map(t => el('th', { scope: 'col' }, t))), rows))];
  }
  box.replaceChildren(...[s.phone && (chosen >= 0 || c) ? button(T.close, () => a.choose(-1, null), { class: 'quiet', 'data-act': 'close' }) : null, ...kids].filter(Boolean));
  box.scrollTop = 0;
  if (held) { const h = box.querySelector('h2'); if (h) h.focus(); }
}

export const cellTitle = (s, c) => { const part = (ax, slots, i) => (i < 0 ? T.undated : ax.kind === 'time' ? slotText(slots[i]) : bandText(ax.kind, slots[i].id, s.model)); return part(s.ay, s.lay.ys, c.b) + ', ' + part(s.ax, s.lay.xs, c.a); };
export function cellFacts(s, c) {
  const by = new Map();
  for (const i of c.items) { const l = s.model.items[i].layer; by.set(l, (by.get(l) || 0) + 1); }
  return [T.count(c.items.length), ...(by.size > 1 ? [...by].map(([l, n]) => `${layerName(s.model, l)}: ${n}`) : []), s.focus && c.near ? T.nearOf(c.near) : '', c.open ? T.openOf(c.open) : '', c.borrowed && s.timed ? T.borrowedOf(c.borrowed) : '', c.signals.length ? T.signalsOf(c.signals.length) : ''].filter(Boolean);
}

function itemPart(s, a) {
  const { model, chosen, info } = s, n = model.items[chosen], links = linksOf(model, chosen), more = info && info.id === n.id ? info : null;
  const isFocus = s.view.focus && s.view.focus.id === n.id;
  const verb = l => { const v = T.verbs[plain(l.rel)]; return (v ? v[l.out ? 0 : 1] : l.rel) + (/\?$/.test(l.rel) || l.rel === 'alike' ? ` (${T.inferred})` : ''); };
  const group = (title, list) => (list.length ? el('section', {}, el('h3', {}, `${title} (${list.length})`), el('ul', { class: 'rows' }, list.slice(0, MANY).map(l => row(s, l.item, () => a.choose(l.item), verb(l))), list.length > MANY ? el('li', { class: 'hint' }, T.moreItems(list.length - MANY)) : null)) : null);
  const day = n.day === null ? T.noDay : dateText(n.day) + (n.via ? `, ${T.via(more && more.via ? layerName(model, more.via.layer) : layerName(model, n.via.id[0]), more && more.via ? more.via.title : '…')}${n.via.steps > 1 ? ', ' + T.viaFar : ''}` : '');
  const pillars = n.pillars.map(p => model.pillarNames[p] || p).join(', '), facts = [[T.facts.layer, `${layerName(model, n.layer)}, ${kindOf(n)}`], [T.facts.state, T.states[n.is] + (n.state && n.is === 'none' ? T.stateRaw(n.state) : '')], [T.facts.day, day], pillars && [T.facts.pillar, pillars]].filter(Boolean);
  const outside = more ? Object.entries(more.outside) : [], none = !links.up.length && !links.down.length && !links.beside.length;
  return [
    el('section', {}, el('h2', { tabindex: -1 }, icon(s.shapes.get(n.layer), n.is, !!n.via), ' ', n.title || n.id)),
    el('div', { class: 'acts' }, button(isFocus ? T.isFocus : T.makeFocus, () => a.focus({ kind: n.kind === 'line' ? 'line' : 'item', id: n.id }), { disabled: isFocus, 'data-act': 'make-focus' }), s.cell ? button(T.back, () => a.choose(-1, s.cell), { class: 'quiet', 'data-act': 'back' }) : null),
    el('dl', { class: 'facts' }, facts.map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
    more && more.brief && more.brief !== n.title ? el('p', { class: 'brief' }, more.brief) : null,
    group(T.up, links.up), group(T.downs, links.down), group(T.beside, links.beside),
    none ? el('p', { class: 'hint' }, T.noLinks) : null,
    outside.length ? el('section', {}, el('h3', {}, T.outside), el('p', { class: 'hint' }, outside.map(([l, v]) => `${more.names[l]}: ${v}`).join(' · '))) : null,
  ].filter(Boolean);
}
