// phone.mjs: the phone's shell: one feature at a time, the switcher under the thumb, the settings, the back button.
// Everything it shares with the desktop is the desktop's own file (tools/build.mjs).
import { lookOf, validTokens } from './core/look.mjs';
import { phonePage } from './core/phone.mjs';
import './design/hex-specks.js';
import { createBridge, PHONE } from './ui/bridge.mjs';
import { createWardrobe } from './ui/wear.mjs';
import { el, $ } from './ui/dom.mjs';
import { T as D } from './ui/text.mjs';
import { T } from './text.mjs';
import { createStore } from './store.mjs';
import { findHost } from './hosts.mjs';
import { createSettingsPage } from './settings.mjs';

const { features, left } = await (await fetch('features.json')).json();
const store = await createStore({ host: findHost(), features });
const byId = new Map(features.map(f => [f.id, f]));
let mix = store.settings().mix;

let noticeTimer = 0;
function notice(text) { $('#notice').textContent = text; clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { $('#notice').textContent = ''; }, 8000); }
const saveFailed = code => notice(D.notSaved + ' ' + (D.notSavedWhy[code] || ''));
async function setSetting(key, value) { const r = await store.call('settings.set', { key, value }); if (!r.ok) saveFailed(r.code); }

// ---- look. The phone has no open ground for the swarm, so nothing here matches .no-ground.
Object.assign(HexSpecks.targets, { lock: '#bar [aria-current="page"]', cut: '.no-ground', swarm: '.no-ground', press: '#bar button, .wide' });
const wardrobe = createWardrobe({
  look(m) { const l = lookOf(m); if (validTokens(l.tokens)) return l; console.error('look: the mix gave no valid set'); return null; },
  put(changed, specks) {
    for (const [k, v] of changed) document.documentElement.style.setProperty(k, v);
    document.dispatchEvent(new CustomEvent('hx:mix', { detail: { specks } }));
  },
  tell: () => bridge.look(),
});

// ---- the feature. One change at a time, and the page that leaves saves first.
const bridge = createBridge({ call: store.call, look: () => ({ look: wardrobe.worn().tokens, specks: wardrobe.worn().specks }), onSaveFail: saveFailed, onStale() {}, onFocus() {},
  onKey: k => { if (k === 'settings') openSettings(); } });
let shown = null, want = null, chain = Promise.resolve();
const before = [];                                                  // the features the back button returns to
function show(id, back = false) {
  if (want && want !== id && !back) { before.push(want); if (before.length > 20) before.shift(); }
  want = id;
  settings.close();
  render();
  chain = chain.then(async () => {
    if (shown === want) return;
    if (shown) { await bridge.flush(PHONE); bridge.remove(PHONE); }
    shown = want;
    const f = byId.get(shown), frame = el('iframe', { title: f.name, sandbox: 'allow-scripts allow-same-origin' });
    bridge.add(f, frame, PHONE);
    frame.src = `${location.protocol}//${f.id}${location.host.slice(location.host.indexOf('.'))}/${phonePage(f)}`;
    $('#stage').replaceChildren(frame);
    await setSetting('phone', { ...store.settings().phone, feature: shown });
  }).catch(e => { console.error(e); notice(D.failed); });
  return chain;
}

const settings = createSettingsPage({ store, features, left, mix: () => mix,
  onMix(m, done) { mix = m; if (done) { wardrobe.settle(m); setSetting('mix', m); } else wardrobe.step(m); } });
function openSettings() { if (!settings.isOpen()) { settings.open(); render(); } }

function render() {
  const inSettings = settings.isOpen();
  $('#title').textContent = inSettings ? D.settings : byId.get(want).name;
  for (const b of $('#bar').querySelectorAll('button')) {
    const on = b.dataset.open ? !inSettings && b.dataset.open === want : inSettings;
    if (on) { b.setAttribute('aria-current', 'page'); b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } else b.removeAttribute('aria-current');
  }
}

// ---- back: out of the settings, then to the feature before. false: nothing left here, so Android puts the app away.
globalThis.hexBack = () => {
  if (settings.isOpen()) { settings.close(); render(); return true; }
  if (!before.length) return false;
  show(before.pop(), true);
  return true;
};

$('#bar').setAttribute('aria-label', T.switcher);
$('#features').append(...features.map(f => el('button', { type: 'button', 'data-open': f.id, onclick: () => show(f.id) }, el('span', { class: 'glyph', 'aria-hidden': 'true' }, f.mark), el('span', {}, f.name))));
$('#settings-open').append(el('span', {}, D.settings));
$('#settings-open').onclick = openSettings;
// Android may end a hidden app without a word, so everything is saved the moment it is left
document.addEventListener('visibilitychange', () => { if (document.hidden) bridge.flush(PHONE); });

wardrobe.settle(mix);
document.body.hidden = false;
const last = store.settings().phone.feature;
await show(byId.has(last) ? last : features[0].id);
if (store.problems.length) notice(store.problems.map(D.problem).join(' '));
document.documentElement.dataset.ready = '';
