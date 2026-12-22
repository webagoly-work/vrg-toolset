// The specimen page: the mixer and the base components in every state. ?mix=west | hex | tech | machine | even, or four
// numbers (?mix=.25,.4,.2,.15), opens a given mix; without it the last mix comes back.
'use strict';
const $ = id => document.getElementById(id), KEY = 'hex-specimen-mix';
const el = (tag, attrs, ...kids) => { const n = document.createElement(tag); for (const k in attrs || {}) { if (k === 'text') n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]); } n.append(...kids); return n; };
const rec = (west, hex, tech, machine) => ({ format: 'hex-mix', version: 1, west, hex, tech, machine });
const PRESETS = { west: HexMix.pure('west'), hex: HexMix.pure('hex'), tech: HexMix.pure('tech'), machine: HexMix.pure('machine'), alap: { ...HexMix.DEFAULT }, even: rec(.25, .25, .25, .25) };
const NAMES = { west: 'Öltöny', hex: 'Hex', tech: 'Tech', machine: 'Gép', alap: 'Alap', even: 'Egyenlő' };
const time = () => new Date().toTimeString().slice(0, 8);

// ---------- the components, state by state
const stateBox = (label, node) => el('div', { class: 'state' }, node, el('span', { class: 'hx-data', text: label }));
const BTN = [['alap', {}], ['fölötte', { class: 'is-hover' }], ['lenyomva', { class: 'is-press' }], ['fókusz', { class: 'is-focus' }], ['tiltva', { disabled: '' }]];
const btn = (text, a) => el('button', { ...a, class: 'hx-btn ' + (a.class || ''), text });
for (const [text, kind] of [['Mentés', 'main'], ['Csere', ''], ['Törlés', 'stop'], ['Mégse', 'quiet']]) {
  const line = el('div', { class: 'states' });
  for (const [label, a] of BTN) line.append(stateBox(label, btn(text, kind ? { ...a, 'data-kind': kind } : a)));
  if (!kind) line.append(stateBox('bekapcsolva', btn(text, { 'aria-pressed': 'true' })));
  $('buttons').append(line);
}
for (const [label, cls, state, value, note] of [['Üres', '', '', '', 'alap'], ['Kitöltött', 'is-hover', '', 'Téli mérés', 'fölötte'], ['Fókusz', 'is-focus', '', 'Őrtűz', 'írás közben'], ['Hibás', '', 'stop', '24,5,1', 'Egy vessző kell'], ['Tiltott', '', 'off', 'Zárolt', 'tiltva']]) {
  const input = el('input', { placeholder: 'Név', 'aria-label': label }); input.value = value; if (state === 'off') input.disabled = true;
  const f = el('div', { class: 'hx-field ' + cls }, el('span', { class: 'hx-label', text: label }), el('div', { class: 'hx-field__box' }, input), el('span', { class: 'hx-data hx-field__note', text: note }));
  if (state) f.dataset.state = state;
  $('fields').append(f);
}
for (const [label, on, cls, off] of [['Ki', 0, ''], ['Be', 1, ''], ['Fölötte', 0, 'is-hover'], ['Fókusz', 1, 'is-focus'], ['Tiltott', 0, '', 1], ['Tiltott be', 1, '', 1]]) {
  const i = el('input', { type: 'checkbox', role: 'switch' }); i.checked = !!on; i.disabled = !!off;
  $('switches').append(el('label', { class: 'hx-switch ' + cls }, i, el('span', { class: 'hx-switch__track' }, el('i', { class: 'hx-switch__thumb' })), el('span', { class: 'hx-label', text: label })));
}
for (const [name, data, state, cls, a] of [['Téli mérés', '12 pont', 'pass', '', {}], ['Őrtűz', 'fölötte', '', 'is-hover', {}], ['Hídfő', 'kijelölt', 'live', '', { 'aria-selected': 'true' }], ['Árnyék', 'fókusz', 'run', 'is-focus', {}], ['Vízjel', 'lenyomva', 'ask', 'is-press', {}], ['Zárt mező', 'tiltva', '', '', { 'aria-disabled': 'true' }]])
  $('rows').append(el('div', { class: 'hx-row ' + cls, role: 'option', 'data-state': state, ...a }, el('i', { class: 'hx-mark' }), el('span', { text: name }), el('span', { class: 'hx-data', text: data }), el('i', { class: 'hx-lock' })));
$('rows').addEventListener('click', e => {
  const row = e.target.closest('.hx-row'); if (!row || row.getAttribute('aria-disabled')) return;
  $('rows').querySelectorAll('[aria-selected]').forEach(r => r.removeAttribute('aria-selected')); row.setAttribute('aria-selected', 'true');
});
for (const [state, text] of [['', 'Tétlen'], ['live', 'Él'], ['run', 'Fut'], ['ask', 'Vár'], ['stop', 'Leállt'], ['pass', 'Rendben']])
  $('chips').append(el('span', { class: 'hx-chip', ...(state && { 'data-state': state }) }, el('i', { class: 'hx-mark' }), text));

const MESSAGES = [['pass', 'Mentve', '3 mező, 42 ms'], ['run', 'Mérés fut', '12 / 40 pont'], ['ask', 'Jóváhagyás kell', 'új eszköz jelentkezett'], ['stop', 'Nincs kapcsolat', 'a szerver nem válaszol']];
let voice = {};
const toast = ([state, what, reason]) => el('div', { class: 'hx-box hx-toast', 'data-state': state }, el('i', { class: 'hx-mark' }), el('span', { text: HexMix.say({ what, reason, time: time() }, voice) }), btn('Bezár', { 'data-kind': 'quiet' }));
let next = 0;
$('fireToast').onclick = () => { const t = toast(MESSAGES[next++ % 4]); $('toasts').append(t); setTimeout(() => t.remove(), 5000); };
document.addEventListener('click', e => { if (e.target.closest('#toasts .hx-btn')) e.target.closest('.hx-toast').remove(); });
const dialog = open => { $('scrim').hidden = !open; (open ? $('scrim').querySelector('[data-close]') : $('openDialog')).focus(); };
$('openDialog').onclick = () => dialog(true);
$('scrim').onclick = e => { if (e.target === $('scrim') || e.target.closest('[data-close]')) dialog(false); };
$('scrim').addEventListener('keydown', e => {
  if (e.key === 'Escape') return dialog(false);
  if (e.key !== 'Tab') return;
  const b = [...$('scrim').querySelectorAll('button')], i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus();
});
document.querySelectorAll('.hx-tab').forEach(t => { t.onclick = () => document.querySelectorAll('.hx-tab').forEach(o => o.setAttribute('aria-selected', o === t)); });

// ---------- the mixer
const sliders = {}, outs = {};
HexMix.ORDER.forEach(a => {
  sliders[a] = el('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': NAMES[a] }); outs[a] = el('output', { class: 'hx-data' });
  sliders[a].oninput = () => show(HexMix.shift(current, a, sliders[a].value / 100), a);
  $('axes').append(el('label', { class: 'axis' }, el('span', { class: 'hx-label', text: NAMES[a] }), outs[a], sliders[a]));
});
Object.keys(PRESETS).forEach(k => { const b = btn(NAMES[k], { 'data-preset': k }); b.onclick = () => show(PRESETS[k]); $('presets').append(b); });
const SWATCHES = ['bg', 'sunk', 'panel', 'raised', 'hair', 'line', 'edge', 'faint', 'dim', 'ink', 'live', 'run', 'ask', 'stop', 'pass'];
SWATCHES.forEach(k => $('swatches').append(el('div', { class: 'swatch' }, el('i', { style: `background:var(--hx-${k})` }), el('div', { class: 'hx-label', text: k }), el('div', { class: 'hx-data', id: 'sw-' + k }))));

let current = null;
function show(input, dragged) {
  const r = HexMix.apply(input); current = r.record; voice = r.voice;
  HexMix.ORDER.forEach(a => { if (a !== dragged) sliders[a].value = Math.round(current[a] * 100); outs[a].textContent = Math.round(current[a] * 100) + ' %'; });
  $('presets').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', HexMix.ORDER.every(a => Math.abs(PRESETS[b.dataset.preset][a] - current[a]) < .005)));
  $('record').textContent = HexMix.serialize(current).trim();
  const text = r.contrast.filter(c => c.min >= 4.5).reduce((a, b) => (b.ratio / b.min < a.ratio / a.min ? b : a));
  $('facts').textContent = `Legszűkebb szöveg: ${text.ratio.toFixed(2)} : 1 (${text.pair}). Vezet: ${NAMES[r.lead]}.`;
  $('lead').textContent = HexMix.ORDER.filter(a => r.layers[a]).map(a => ({ west: 'Az Öltöny adja a nyugalmat', hex: 'a Hex a formát', tech: 'a Tech a sűrűséget', machine: 'a Gép a figyelmet' })[a]).join(', ').replace(/^./, c => c.toUpperCase()) + '.';
  $('toastSamples').replaceChildren(...MESSAGES.map(toast));
  $('log').textContent = HexMix.say({ what: 'Mérés fut', reason: '12 / 40 pont', time: time() }, voice);
  SWATCHES.forEach(k => { $('sw-' + k).textContent = r.vars['--hx-' + k]; });
  try { localStorage.setItem(KEY, HexMix.serialize(current)); } catch (e) { /* no storage: the mix is simply not remembered */ }
}
const tick = () => { $('clock').textContent = time(); }; tick(); setInterval(tick, 1000);
function first() {
  const q = new URLSearchParams(location.search).get('mix');
  if (q) return PRESETS[q === 'default' ? 'alap' : q] || rec(...q.split(',').map(Number));
  try { const p = HexMix.parse(localStorage.getItem(KEY)); if (p.ok) return p.record; } catch (e) { /* as above */ }
  return HexMix.DEFAULT;
}
show(first());
