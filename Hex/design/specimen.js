// The specimen page. Two views: the four cores side by side, and the mixer. Any part can be shown alone in both.
//   ?view=cores | mix   ?part=icons   ?mix=west | hex | … | default | even, or weights in the cores' order (.25,.4,.2,.15)
//   ?take=icons:machine,motion:west   ?detail=.8&motion=1 set the two scales (both views). Without them the last mix comes back.
'use strict';
const $ = id => document.getElementById(id), KEY = 'hex-specimen-mix';
const el = (tag, attrs, ...kids) => { const n = document.createElement(tag); for (const k in attrs || {}) { if (k === 'text') n.textContent = attrs[k]; else if (attrs[k] !== null) n.setAttribute(k, attrs[k]); } n.append(...kids.filter(Boolean)); return n; };
const { ORDER, CORES, PARTS } = HexMix, name = a => CORES[a].name;
const NAMES = { color: 'Szín', type: 'Betű', shape: 'Vonal, forma', space: 'Térköz', motion: 'Mozdulat', ground: 'Alap', icons: 'Ikon', button: 'Gomb', field: 'Mező', list: 'Lista', tabs: 'Fül', panel: 'Panel', dialog: 'Párbeszéd', status: 'Állapot', empty: 'Üres állapot', data: 'Adat' };
const SCALE_NAMES = { detail: 'Részlet', motion: 'Mozgás' };
const STEPS = {
  detail: { fall: 'árnyék', more: 'segítő szöveg', sheen: 'fénylő él, alapminta, okok, idők', trace: 'vezetékek, pásztázó vonalak', extra: 'apró adatok', reasonAll: 'ok minden üzenetben', ticks: 'osztásjelek', stampAll: 'idő minden üzenetben' },
  motion: { change: 'átmenetek', work: 'futó munka', settle: 'kijelölés beáll', pulse: 'élő jel lüktet', workSpecks: 'szemcsék a munkán', lockSpecks: 'szemcsék a kijelöltön', sweep: 'pásztázás', burst: 'szemcsék kattintásra', swarm: 'raj a panelek körül', pointer: 'a raj kitér a mutató elől' },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const PRESETS = { ...Object.fromEntries(ORDER.map(a => [a, HexMix.pure(a)])), default: HexMix.DEFAULT, even: { format: 'hex-mix', version: 2, weights: Object.fromEntries(ORDER.map(a => [a, 1 / ORDER.length])) } };
const time = () => new Date().toTimeString().slice(0, 8);

const icon = k => el('i', { class: 'hx-icon', 'data-icon': k, 'aria-hidden': 'true' });
const mark = () => el('i', { class: 'hx-mark', 'aria-hidden': 'true' });
const lock = () => el('i', { class: 'hx-lock' });
const btn = (text, a = {}, ico) => el('button', { type: 'button', ...a, class: 'hx-btn ' + (a.class || '') }, ico && icon(ico), text);
const label = text => el('span', { class: 'hx-label', text }), data = text => el('span', { class: 'hx-data', text });
const line = (...k) => el('div', { class: 'line' }, ...k), stack = (...k) => el('div', { class: 'stack' }, ...k);
const state = (text, node) => el('div', { class: 'state' }, node, data(text));
const panel = (title, cls, ...k) => el('div', { class: 'hx-box hx-panel ' + cls }, el('div', { class: 'hx-panel__head' }, el('i', { class: 'hx-pip' }), el('h3', { class: 'hx-head', text: title })), el('div', { class: 'hx-panel__body' }, ...k), lock());
const chip = (s, text) => el('span', { class: 'hx-chip', 'data-state': s || null }, mark(), text);
const MESSAGES = [['pass', 'Mentve', '3 mező, 42 ms'], ['run', 'Mérés fut', '12 / 40 pont'], ['ask', 'Engedély kell', 'új eszköz'], ['stop', 'Nincs kapcsolat', 'a szerver nem válaszol']];
const toast = ([state, what, reason], voice) => el('div', { class: 'hx-box hx-toast', 'data-state': state }, mark(), el('span', { text: HexMix.say({ state, what, reason, time: time() }, voice) }));
let sent = 0;
const send = r => { const b = btn('Küldés'); b.onclick = () => { const t = toast(MESSAGES[sent++ % 4], r.voice); $('toasts').append(t); setTimeout(() => t.remove(), 5000); }; return b; };
const STATES = [['', 'Tétlen'], ['live', 'Él'], ['run', 'Fut'], ['ask', 'Vár'], ['stop', 'Leállt'], ['pass', 'Rendben']];
const VALUES = [.32, .45, .4, .62, .55, .78, .7, .9];

// ---------- one small scene per part; r is the mix it stands in
const SCENES = {
  color: r => el('div', { class: 'swatches' }, ...['bg', 'sunk', 'panel', 'raised', 'line', 'edge', 'faint', 'dim', 'ink', 'live', 'run', 'ask', 'stop', 'pass'].map(k => el('div', { title: r.vars['--hx-' + k] }, el('i', { style: `background:var(--hx-${k})` }), data(k)))),
  type: () => stack(el('div', { class: 'hx-title', text: 'Őrtűz' }), el('div', { class: 'hx-head', text: 'Téli mérés' }), label('Címke'), el('p', { class: 'hx-text', text: 'A hídfőnél mért értékek egy órán belül a naplóba kerülnek.' }), data('06:42:17 · 24,51 °C · 0O1lI')),
  shape: () => stack(el('div', { class: 'two' }, el('div', { class: 'hx-box shape' }, data('doboz')), el('div', { class: 'hx-box hx-panel is-locked shape' }, data('kijelölt'), lock())), el('div', { style: 'border-top:1px solid var(--hx-hair)' }), el('div', { style: 'border-top:1px solid var(--hx-line)' }), el('div', { style: 'border-top:1px solid var(--hx-edge)' })),
  space: r => el('div', { class: 'size' }, ...[['gap', 'köz'], ['pad', 'belső'], ['control', 'gomb'], ['row', 'sor']].flatMap(([k, t]) => [label(t), data(r.vars['--hx-' + k]), el('i', { style: `width:calc(var(--hx-${k}) * 3)` })])),
  motion: r => {
    const box = el('div', { class: 'hx-box hx-dialog still shape is-locked' }, data(`${r.vars['--hx-dur']} belépés`), lock()), again = btn('Lejátszás', {}, 'turn');
    again.onclick = () => { const copy = box.cloneNode(true); $('replay-' + r.where)?.replaceWith(copy); };
    box.id = 'replay-' + r.where;
    return stack(box, el('div', { class: 'hx-flow', title: 'folyamatban' }), again);
  },
  ground: () => el('div', { class: 'ground' }),
  icons: () => stack(el('div', { class: 'icons' }, ...Object.keys(CORES[ORDER[0]].icons).map(k => el('i', { class: 'hx-icon', 'data-icon': k, role: 'img', 'aria-label': k, title: k }))), line(...['M', 'P', 'T'].map(t => el('span', { class: 'hx-glyph', text: t })))),
  button: () => stack(line(btn('Mentés', { 'data-kind': 'main' }), btn('Csere'), btn('Törlés', { 'data-kind': 'stop' }), btn('Mégse', { 'data-kind': 'quiet' })),
    line(state('fölötte', btn('Csere', { class: 'is-hover' })), state('lenyomva', btn('Csere', { class: 'is-press' })), state('be', btn('Csere', { 'aria-pressed': 'true' })), state('fókusz', btn('Csere', { class: 'is-focus' })), state('tiltva', btn('Csere', { disabled: '' })), state('ikonnal', btn('Új', {}, 'plus')))),
  field: r => {
    const f = (t, value, cls, s, note) => { const i = el('input', { placeholder: 'Név', 'aria-label': t, disabled: s === 'off' ? '' : null }); i.value = value; return el('div', { class: 'hx-field ' + cls, 'data-state': s || null }, label(t), el('div', { class: 'hx-field__box' }, i), note && el('span', { class: 'hx-data hx-field__note' + (s === 'stop' ? '' : ' hx-more'), text: note })); };
    const sw = (t, on) => { const i = el('input', { type: 'checkbox', role: 'switch' }); i.checked = on; return el('label', { class: 'hx-switch' }, i, el('span', { class: 'hx-switch__track' }, el('i', { class: 'hx-switch__thumb' })), label(t)); };
    const ch = on => { const i = el('input', { type: 'checkbox', class: 'hx-check', 'aria-label': 'Jelölő' }); i.checked = on; return i; };
    return stack(f('Üres', '', '', '', 'legfeljebb 40 betű'), f('Írás közben', 'Téli mérés', 'is-focus'), f('Hibás', '24,5,1', '', 'stop', 'Egy vessző kell'), f('Tiltott', 'Zárolt', '', 'off'), el('input', { type: 'range', class: 'hx-range', 'aria-label': 'Csúszka' }), line(sw('Ki', false), sw('Be', true), ch(false), ch(true)));
  },
  list: () => {
    const rows = el('div', { class: 'hx-list', role: 'listbox', 'aria-label': 'Lista' }, ...[['Téli mérés', '12 pont', 'pass', '', {}], ['Őrtűz', 'fölötte', '', 'is-hover', {}], ['Hídfő', 'kijelölt', 'live', '', { 'aria-selected': 'true' }], ['Árnyék', 'fókusz', 'run', 'is-focus', {}], ['Zárt mező', 'tiltva', '', '', { 'aria-disabled': 'true' }]]
      .map(([t, d, s, cls, a]) => el('div', { class: 'hx-row ' + cls, role: 'option', 'data-state': s || null, ...a }, mark(), el('span', { text: t }), data(d), lock())));
    rows.onclick = e => { const row = e.target.closest('.hx-row'); if (!row || row.getAttribute('aria-disabled')) return; rows.querySelectorAll('[aria-selected]').forEach(x => x.removeAttribute('aria-selected')); row.setAttribute('aria-selected', 'true'); };
    return rows;
  },
  tabs: () => { const t = el('div', { class: 'hx-tabs', role: 'tablist', 'aria-label': 'Minta' }, ...['Mező', 'Napló', 'Eszköz'].map((x, i) => el('button', { type: 'button', class: 'hx-tab', role: 'tab', 'aria-selected': String(!i), text: x }))); t.onclick = e => { const b = e.target.closest('.hx-tab'); if (b) [...t.children].forEach(o => o.setAttribute('aria-selected', o === b)); }; return t; },
  panel: () => stack(panel('Alap', '', el('p', { class: 'hx-text hx-more', text: 'Egy panel, amely most nem aktív.' }), label('Tartalom')), panel('Aktív', 'is-locked', el('div', { class: 'hx-well' }, data('> mérés fut')))),
  dialog: () => { const p = panel('Törlés', 'hx-dialog still is-locked', el('p', { class: 'hx-text', text: 'A „Téli mérés” a naplóba kerül, onnan visszahozható.' }), el('div', { class: 'hx-dialog__foot' }, btn('Mégse', { 'data-kind': 'quiet' }), btn('Törlés', { 'data-kind': 'stop' }))); return el('div', { style: 'padding:22px 14px;background:var(--hx-scrim-image),var(--hx-scrim)' }, p); },
  status: r => stack(line(...STATES.map(([s, t]) => chip(s, t))), toast(MESSAGES[2], r.voice), toast(MESSAGES[0], r.voice), r.where === 'mix' && send(r)),
  empty: () => el('div', { class: 'hx-empty' }, el('p', { text: 'Még nincs mérés.' }), btn('Új mérés', {}, 'plus')),
  data: r => {
    const pts = VALUES.map((v, i) => [i / (VALUES.length - 1), v]), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); p.setAttribute('class', 'hx-line'); p.setAttribute('points', pts.map(([x, v]) => `${x * 100},${100 - v * 100}`).join(' ')); svg.append(p);
    const meter = (v, s) => el('div', { class: 'hx-meter', role: 'meter', 'aria-valuenow': v * 100, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Töltöttség', style: `--v:${v}`, 'data-state': s || null }, el('i'));
    return stack(el('div', { class: 'hx-figure' }, '62', el('small', { text: r.voice.reason ? '% · 12 / 40 pont' : '%' })), meter(.62), meter(.91, 'ask'),
      el('div', { class: 'two' }, el('div', { class: 'hx-bars', role: 'img', 'aria-label': 'Oszlopok' }, ...VALUES.map((v, i) => el('i', { style: `--v:${v}`, class: i === VALUES.length - 1 ? 'is-now' : null }))),
        el('div', { class: 'hx-plot', role: 'img', 'aria-label': 'Vonal' }, svg, ...pts.map(([x, v]) => el('i', { class: 'hx-point', style: `--x:${x};--v:${v}` })))),
      el('table', { class: 'hx-table' }, el('tr', {}, el('th', {}, label('Pont')), el('th', { class: 'is-number' }, label('Érték'))), ...[['Hídfő', '24,51'], ['Őrtűz', '19,08']].map(([a, b]) => el('tr', {}, el('td', { text: a }), el('td', { class: 'is-number' }, data(b))))));
  },
};

// ---------- the two views
const q = new URLSearchParams(location.search);
let view = q.get('view') === 'mix' ? 'mix' : 'cores', part = PARTS[q.get('part')] ? q.get('part') : '', current = null;
const shown = () => (part ? [part] : Object.keys(PARTS));
const alone = a => ({ ...HexMix.pure(a), detail: current.detail, motion: current.motion });
function drawCores() {
  $('cores').replaceChildren(...ORDER.map(a => {
    const box = el('section', { class: 'core hx-scope', 'aria-label': name(a), style: `grid-row:span ${shown().length + 1}` }), r = { ...HexMix.apply(alone(a), box), where: a };
    box.append(el('header', {}, el('h2', { class: 'hx-head', text: name(a) }), data(a)), ...shown().map(p => el('div', { class: 'cell stack' }, label(NAMES[p]), SCENES[p](r))));
    return box;
  }));
}
function drawDemo(r) {
  $('demo').replaceChildren(...shown().map(p => {
    const box = panel(NAMES[p], '', data(PARTS[p] === 'blend' && !r.parts[p] ? 'keverék' : name(r.cast[p])), SCENES[p]({ ...r, where: 'mix' }));
    box.querySelector('.hx-panel__head').append(el('span', { class: 'hx-data hx-extra', text: p }));           // third-level text: the part's name in a record
    return box;
  }));
}

const sliders = {}, outs = {}, takes = {};
ORDER.forEach(a => {
  sliders[a] = el('input', { type: 'range', class: 'hx-range', min: 0, max: 100, step: 1, 'aria-label': name(a) }); outs[a] = el('output', { class: 'hx-data' });
  sliders[a].oninput = () => show(HexMix.shift(current, a, sliders[a].value / 100), a);
  $('axes').append(el('label', { class: 'axis' }, label(name(a)), outs[a], sliders[a]));
});
// the two scales: outside the 100 %, each on its own; the note says what is on now and what comes next
const notes = {};
HexMix.SCALES.forEach(k => {
  sliders[k] = el('input', { type: 'range', class: 'hx-range', min: 0, max: 100, step: 1, 'aria-label': SCALE_NAMES[k] }); outs[k] = el('output', { class: 'hx-data' }); notes[k] = el('span', { class: 'hx-data note' });
  sliders[k].oninput = () => show(HexMix.shift(current, k, sliders[k].value / 100), k);
  sliders[k].onchange = () => { if (view === 'cores') drawCores(); show(current); };
  $('scales').append(el('label', { class: 'axis' }, label(SCALE_NAMES[k]), outs[k], sliders[k], notes[k]));
});
calm.addEventListener('change', () => show(current));
function note(k) {
  if (k === 'motion' && calm.matches) return 'A rendszer mozgáscsökkentést kér, ezért minden áll.';
  const at = HexMix[k.toUpperCase()], names = Object.keys(STEPS[k]), on = names.filter(s => current[k] >= at[s]).pop(), next = names.find(s => current[k] < at[s]);
  return (on ? 'Most: ' + STEPS[k][on] : k === 'detail' ? 'Csak a lényeg' : 'Minden áll') + (next ? `. ${Math.round(at[next] * 100)} %: ${STEPS[k][next]}.` : '. Ez a teteje.');
}
Object.keys(PARTS).forEach(p => {
  takes[p] = el('select', { id: 'take-' + p, class: 'hx-select' }, el('option', { value: '', text: 'keverék' }), ...ORDER.map(a => el('option', { value: a, text: name(a) })));
  takes[p].onchange = () => show(HexMix.take(current, p, takes[p].value || null));
  $('takes').append(el('label', { class: 'hx-data', for: 'take-' + p, text: NAMES[p] }), takes[p]);
});
// a preset moves the weights and leaves the scales; the default puts everything back
const preset = k => (k === 'default' ? PRESETS.default : { ...PRESETS[k], detail: current.detail, motion: current.motion });
Object.keys(PRESETS).forEach(k => { const b = btn(CORES[k] ? name(k) : { default: 'Alap', even: 'Egyenlő' }[k], { 'data-preset': k }); b.onclick = () => show(preset(k)); $('presets').append(b); });
[['', 'Minden rész'], ...Object.entries(NAMES)].forEach(([k, t]) => { const b = btn(t, { 'data-part': k }); b.onclick = () => { part = k; go(); }; $('parts').append(b); });
document.querySelectorAll('[data-view]').forEach(t => { t.onclick = () => { view = t.dataset.view; go(); }; });

let same = '';
function show(input, dragged) {
  const r = HexMix.apply(input); current = r.record;
  ORDER.forEach(a => { if (a !== dragged) sliders[a].value = Math.round(r.weights[a] * 100); outs[a].textContent = Math.round(r.weights[a] * 100) + ' %'; });
  HexMix.SCALES.forEach(k => { if (k !== dragged) sliders[k].value = Math.round(current[k] * 100); outs[k].textContent = Math.round(current[k] * 100) + ' %'; notes[k].textContent = note(k); });
  if (view === 'cores' && HexMix.SCALES.includes(dragged)) [...$('cores').children].forEach((box, i) => HexMix.apply(alone(ORDER[i]), box));
  Object.keys(PARTS).forEach(p => { takes[p].value = r.parts[p] || ''; });
  const text = HexMix.serialize(current);
  $('presets').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', HexMix.serialize(preset(b.dataset.preset)) === text));
  $('record').textContent = text.trim();
  const low = r.contrast.filter(c => c.min >= 4.5).reduce((a, b) => (b.ratio / b.min < a.ratio / a.min ? b : a));
  $('facts').textContent = `${view === 'mix' ? 'Vezet: ' + name(r.lead) + ' · ' : ''}legszűkebb szöveg ${low.ratio.toFixed(2)} : 1`;
  const key = JSON.stringify([r.cast, r.voice, r.parts, shown()]);          // while a slider moves, the scenes change through their values alone
  if (view === 'mix' && (key !== same || !dragged)) { same = key; drawDemo(r); }
  try { localStorage.setItem(KEY, text); } catch (e) { /* no storage: the mix is simply not remembered */ }
}
function go() {
  $('cores').hidden = view !== 'cores'; $('mix').hidden = view !== 'mix';
  document.querySelectorAll('[data-view]').forEach(t => t.setAttribute('aria-selected', t.dataset.view === view));
  $('parts').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.part === part));
  if (view === 'cores') drawCores();
  show(current);
}
function first() {
  const m = q.get('mix'), t = q.get('take');
  let r = null;
  if (m) r = PRESETS[m] || { format: 'hex-mix', version: 2, weights: Object.fromEntries(m.split(',').map((v, i) => [ORDER[i], Number(v)])) };
  else try { const p = HexMix.parse(localStorage.getItem(KEY)); if (p.ok) r = p.record; } catch (e) { /* as above */ }
  r = r || HexMix.DEFAULT;
  r = { ...r }; HexMix.SCALES.forEach(k => { if (q.get(k)) r[k] = Number(q.get(k)); });
  if (t) for (const one of t.split(',')) r = HexMix.take(r, ...one.split(':'));
  return HexMix.normalize(r).record;
}
current = first();
go();
