// shell.mjs: the window of HEX: the bar, the list of features, the work area, the palette and the settings.
import * as L from './core/layout.mjs';
import { lookOf, validTokens } from './core/look.mjs';
import './design/hex-specks.js';                                    // the particles; they wait for 'hx:mix'
import { createBridge } from './bridge.mjs';
import { createPalette } from './palette.mjs';
import { createSettings } from './settings.mjs';
import { createWardrobe } from './wear.mjs';
import { createPhone } from './phone.mjs';
import { listenKeys } from './client/keys.mjs';
import { attachDivider } from './client/divider.mjs';
import { el, icon, $ } from './dom.mjs';
import { T } from './text.mjs';

const call = (name, arg) => hexShell.call(name, arg);
const first = await call('app.state');
if (!first.ok) throw new Error('HEX: no state, ' + first.code);
const app = first.value;                                            // { version, home, features, settings, layout, connectors, problems, maximized }
const byId = new Map(app.features.map(f => [f.id, f]));
let layout = app.layout;

// ---- notices and saving
let noticeTimer = 0;
function notice(text) { $('#notice').textContent = text; HexSpecks.burst($('#notice'), 'ask'); clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { $('#notice').textContent = ''; }, 8000); }
const saveFailed = code => notice(T.notSaved + ' ' + (T.notSavedWhy[code] || ''));
async function setSetting(key, value) {
  app.settings[key] = value;
  const r = await call('settings.set', { key, value });
  if (!r.ok) return saveFailed(r.code);
  app.problems.files = app.problems.files.filter(p => p.key !== key); settings.settled(key);
}
async function saveLayout() { const r = await call('layout.set', layout); if (!r.ok) saveFailed(r.code); }

// ---- look
// What the particles live on in this window. The swarm needs open ground, so it keeps to the empty panes, the gaps and the phone's stage.
Object.assign(HexSpecks.targets, { lock: '.pane.active', cut: 'body:not(.locked) .pane', swarm: '.pane:not(:only-child), .empty .picks button, #phone .room',
  press: '.bar button, nav button, .head button, .empty button' });
const wardrobe = createWardrobe({
  look(mix) { const l = lookOf(mix); if (validTokens(l.tokens)) return l; console.error('look: the mix gave no valid set'); return null; },
  put(changed, specks) {
    for (const [k, v] of changed) document.documentElement.style.setProperty(k, v);
    document.dispatchEvent(new CustomEvent('hx:mix', { detail: { specks } }));
  },
  tell: () => bridge.look(),
});

// ---- features in panes
const bridge = createBridge({
  call, look: () => ({ look: wardrobe.worn().tokens, specks: wardrobe.worn().specks }), onSaveFail: saveFailed, onKey: k => pressed(k), onStale: () => phone.reload(),
  // the word arrives a moment later than the focus did, so it counts only if the focus is still there
  onFocus: id => { const p = L.paneOf(layout, id); if (p && p.id !== layout.active && document.activeElement === frameOf(id)) change(l => L.setActive(l, p.id)); },
});

const frameOf = id => $(`iframe[data-feature="${id}"]`);
const focusActive = () => { const c = sections.get(layout.active).querySelector('.content'); (c.querySelector('button') || c).focus(); };

// Every change of the layout goes through here, one at a time. A feature that is about to leave its pane saves first.
let queue = Promise.resolve();
function change(edit, focus = false) {
  queue = queue.then(async () => {
    const before = L.panes(layout).map(p => p.feature).filter(Boolean), after = edit(layout);
    await Promise.all(before.filter(f => !L.paneOf(after, f)).map(f => bridge.flush(f)));
    layout = edit(layout);                                          // again, in case a divider moved meanwhile
    render();
    if (focus) focusActive();
    await saveLayout();
  }).catch(e => { console.error(e); notice(T.failed); });
  return queue;
}
async function openFeature(id, command) {
  await change(l => L.open(l, id), true);
  if (command) bridge.command(id, command);
}

const glyph = f => el('span', { class: 'glyph', 'aria-hidden': 'true' }, f.mark);
const featureButton = f => el('button', { type: 'button', title: f.about || f.name, onclick: () => openFeature(f.id) }, glyph(f), el('span', {}, f.name));

function fill(section, featureId) {
  const old = section.dataset.feature;
  if (old === (featureId || '')) return;                            // a new pane has no such mark yet, so it is always filled
  if (old && byId.has(old)) bridge.remove(old);
  section.dataset.feature = featureId || '';
  const f = byId.get(featureId);
  section.querySelector('.label').textContent = f ? f.name : featureId || T.emptyPane;
  section.querySelector('.content').replaceWith(content(f, featureId));
}
function content(f, featureId) {
  if (!f) {
    const note = featureId ? T.gone(featureId) : app.features.length ? T.pick : T.none;
    return el('div', { class: 'empty content' }, el('p', {}, note), el('div', { class: 'picks' }, ...app.features.map(featureButton)));
  }
  const frame = el('iframe', { class: 'content', title: f.name, sandbox: 'allow-scripts allow-same-origin', 'data-feature': f.id });
  bridge.add(f, frame);
  frame.src = 'hex-app://' + f.id + '/' + f.page;
  return frame;
}

const phone = createPhone({ app, byId, bridge, call, setSetting, openFeature, glyph });

const gapNow = () => (app.settings.dividers ? 7 : 1);
// a pane is split only when both halves have room for their buttons
const splitPane = (l, id, dir) => { if (L.canSplit(l, id, dir, $('#work').clientWidth, $('#work').clientHeight, gapNow(), L.MIN_PANE)) return L.split(l, id, dir); notice(T.noRoom); return l; };

const sections = new Map(), dividers = new Map();
function newPane(id) {
  const act = (label, shape, edit) => el('button', { type: 'button', title: label, 'aria-label': label, onclick: () => change(edit, true) }, icon(shape));
  const s = el('section', { class: 'pane', 'data-pane': id, 'aria-label': T.pane },
    el('div', { class: 'head' }, el('div', { class: 'label' }),
      el('div', { class: 'acts' },
        act(T.splitRight, 'M.5 .5h10v10h-10zM5.5 .5v10', l => splitPane(l, id, 'row')),
        act(T.splitDown, 'M.5 .5h10v10h-10zM.5 5.5h10', l => splitPane(l, id, 'col')),
        act(T.closePane, 'M1 1l9 9M10 1l-9 9', l => L.close(l, id)))),
    el('div', { class: 'content' }));
  s.addEventListener('pointerdown', e => { if (!e.target.closest('button') && layout.active !== id) change(l => L.setActive(l, id)); });
  return s;
}

function render() {
  const work = $('#work'), on = app.settings.dividers, gap = gapNow();
  document.body.classList.toggle('locked', !on);
  $('#dividers-toggle').setAttribute('aria-pressed', on);
  $('#nav').hidden = $('#nav-divider').hidden = !layout.navOpen;
  $('#nav-toggle').setAttribute('aria-expanded', layout.navOpen);
  $('#nav').style.width = layout.nav + 'px';
  $('#nav-divider').style.width = gap + 'px';
  navDivider.set({ on, value: layout.nav, min: L.NAV.min, max: L.NAV.max });
  for (const b of $('#nav').children) b.classList.toggle('open', !!L.paneOf(layout, b.dataset.open));

  const spots = L.place(layout, work.clientWidth, work.clientHeight, gap, L.MIN_PANE), nodes = new Map(L.panes(layout).map(p => [p.id, p]));
  const put = (node, r) => { for (const [k, v] of [['left', r.x], ['top', r.y], ['width', r.w], ['height', r.h]]) node.style[k] = v + 'px'; };
  for (const [id, s] of sections) if (!nodes.has(id)) { if (byId.has(s.dataset.feature)) bridge.remove(s.dataset.feature); s.remove(); sections.delete(id); }
  // when a feature moves to another pane, the old pane lets go of it before the new one takes it
  for (const [id, s] of sections) if (s.dataset.feature && s.dataset.feature !== nodes.get(id).feature) fill(s, null);
  for (const r of spots.panes) {
    let s = sections.get(r.id);
    if (!s) { s = newPane(r.id); sections.set(r.id, s); work.append(s); }
    put(s, r);
    s.classList.toggle('active', r.id === layout.active);
    fill(s, nodes.get(r.id).feature);
  }
  const seen = new Set(spots.dividers.map(d => d.id));
  for (const [id, d] of dividers) if (!seen.has(id)) { d.node.remove(); dividers.delete(id); }
  for (const r of spots.dividers) {
    let d = dividers.get(r.id);
    if (!d) {
      const node = el('div', {});
      d = attachDivider(node, { label: T.dividers, onMove: px => { layout = L.setRatio(layout, r.id, d.room ? Math.min(d.max, Math.max(d.min, px)) / d.room : 0.5); render(); }, onDone: saveLayout });
      d.node = node; dividers.set(r.id, d); work.append(node);
    }
    Object.assign(d, { room: r.room, min: r.min, max: r.max });
    d.node.className = 'divider ' + r.dir + (d.dragging() ? ' drag' : '');
    put(d.node, r);
    d.set({ on, value: r.at, min: r.min, max: r.max });
  }
  phone.render(nodes.get(layout.active).feature);
}

const navDivider = attachDivider($('#nav-divider'), { label: T.nav, onMove: px => { layout = L.setNav(layout, px); render(); }, onDone: saveLayout });

// ---- commands
const toggleNav = () => change(l => ({ ...l, navOpen: !l.navOpen }));
const toggleDividers = async () => { await setSetting('dividers', !app.settings.dividers); render(); settings.refresh(); };
const shellCommands = [
  { title: T.splitRight, run: () => change(l => splitPane(l, l.active, 'row'), true) },
  { title: T.splitDown, run: () => change(l => splitPane(l, l.active, 'col'), true) },
  { title: T.closePane, run: () => change(l => L.close(l, l.active), true) },
  { title: T.toggleNav, run: toggleNav },
  { title: T.toggleDividers, run: toggleDividers },
  { title: T.phone.toggle, run: phone.toggle },
  { title: T.settings, run: () => settings.open() },
].map(c => ({ ...c, group: T.groups.shell }));
const commands = [
  ...app.features.map(f => ({ title: f.name, group: T.groups.open, run: () => openFeature(f.id) })),
  ...app.features.flatMap(f => f.commands.map(c => ({ title: c.title, group: f.name, run: () => openFeature(f.id, c.id) }))),
  ...shellCommands,
];
const palette = createPalette({ commands });
const settings = createSettings({
  app, call, notice, toggleDividers,
  onMix(mix, done) { app.settings.mix = mix; if (done) { wardrobe.settle(mix); setSetting('mix', mix); } else wardrobe.step(mix); },
});

function pressed(key) { if (key === 'palette') { settings.close(); palette.toggle(); } else { palette.close(); settings.open(); } }

// ---- the bar and the main process
$('#palette-hint').textContent = T.find;
$('#nav-toggle').title = T.nav; $('#nav').setAttribute('aria-label', T.nav);
$('#dividers-toggle').textContent = T.dividers; $('#dividers-toggle').title = T.toggleDividers;
$('#settings-open').textContent = T.settings;
$('#nav').append(...app.features.map(f => { const b = featureButton(f); b.dataset.open = f.id; return b; }));
$('#nav-toggle').onclick = toggleNav;
$('#palette-open').onclick = () => palette.open();
$('#dividers-toggle').onclick = toggleDividers;
$('#phone-toggle').textContent = T.phone.word; $('#phone-toggle').title = T.phone.toggle;
$('#phone-toggle').onclick = phone.toggle;
$('#settings-open').onclick = () => settings.open();
// a connector still has something running: HEX closes only after the person has said so
hexShell.on('hold', list => {
  const box = $('#hold');
  if (box.open) return;
  palette.close(); settings.close();
  box.replaceChildren(el('h2', { id: 'hold-title' }, T.hold.title), ...list.map(h => el('p', {}, h.text)),
    el('div', { class: 'acts' }, el('button', { type: 'button', class: 'text', 'data-hold': 'stay', onclick: () => box.close() }, T.hold.stay),
      el('button', { type: 'button', class: 'text', 'data-hold': 'close', onclick: () => { box.close(); call('app.close'); } }, T.hold.close)));
  box.showModal();
});
hexShell.on('connector', m => bridge.connector(m.id, m.data));
for (const b of document.querySelectorAll('[data-win]')) { b.title = T.win[b.dataset.win]; b.setAttribute('aria-label', b.title); b.onclick = () => call('window.do', b.dataset.win); }
const showMax = max => { const b = $('[data-win="maximize"]'); b.title = max ? T.win.restore : T.win.maximize; b.setAttribute('aria-label', b.title); };
showMax(app.maximized);
hexShell.on('window', w => showMax(w.maximized));
listenKeys(pressed);
hexShell.on('flush', async () => { await queue; await phone.settled(); await Promise.all(bridge.ids().map(id => bridge.flush(id))); call('app.flushed'); });

wardrobe.settle(app.settings.mix);
document.body.hidden = false;
render();
new ResizeObserver(() => render()).observe($('#work'));
if (app.problems.files.length || app.problems.features.length) notice(app.problems.files.map(T.problem).concat(app.problems.features.map(p => T.faulty + ': ' + p.folder)).join(' '));
document.documentElement.dataset.ready = '';
