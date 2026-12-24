// The session view: every Claude Code session of this PC on one screen. The connector (connectors/claude-code) knows what happens; this
// page shows it, and passes on what the person presses. It starts, answers and stops nothing by itself.
import { connect } from '/_hex/client.mjs';
import { attachDivider } from '/_hex/divider.mjs';
import { T } from './text.mjs';
import * as L from './logic.mjs';
import { family } from './family.mjs';
import { paint, columns } from './heat.mjs';
import { createTerminal } from './terminal.mjs';

const hex = await connect();
const $ = s => document.querySelector(s);
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== false) n.setAttribute(k, v === true ? '' : v);
  n.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
  return n;
}
const call = (action, args = null) => hex.connector('claude-code', action, args);
const phone = hex.device === 'phone', narrow = matchMedia('(max-width: 640px)');
const MODES = ['manual', 'plan', 'acceptEdits', 'auto'], AWAY = 10 * 60_000, SHOW = { idle: 12, ended: 8 };

let all = new Map(), status = {}, state = 'loading';                 // loading | off | on
let current = null, form = null, detail = null, since = 0, more = new Set(), stopping = false;
let seen = { look: 0, at: {} }, view = { list: 290, info: 330, over: 560, dividers: true, carry: false, form: { cwd: '', model: '', mode: 'manual' } };
// fam: all of them, and who is under whom; came: the sub-session the person has just come back from; whole: the long result is open
let fam = family([]), came = null, whole = false;
let look = 0, touched = Date.now();                                 // look: when the person last looked before this visit

const list = () => fam.all;
const renew = () => { fam = family([...all.values()], { carry: view.carry === true }); };
const ago = at => { const [u, v] = L.ago(at, Date.now()); return u === 'now' ? T.ago.now : T.ago[u](v); };
let noteTimer = 0;
function note(text) { $('#note').textContent = text; clearTimeout(noteTimer); noteTimer = setTimeout(() => { $('#note').textContent = ''; }, 8000); }
const failed = e => note(T.errors[e.code] || T.errors.other);

const terminal = createTerminal({ box: $('#term'), call, onError: failed, claims: !phone });
hex.onLook(t => terminal.look(t));

// ---- what is remembered
const validSeen = d => d && typeof d.look === 'number' && d.at && typeof d.at === 'object';
let saveTimer = 0;
const saveView = () => hex.write('view', view).catch(() => {});
function saveSeen() { clearTimeout(saveTimer); saveTimer = 0; seen = L.mergeSeen(seen, { look: touched, at: current ? { [current]: touched } : {} }); return hex.write('seen', seen).catch(() => {}); }
hex.onDocument('seen', ({ data }) => { if (validSeen(data)) { seen = L.mergeSeen(seen, data); drawList(); } });
hex.onDocument('view', ({ data }) => { view = { ...view, ...data }; draw(); });
hex.onFlush(() => saveSeen());
function touch() {                                                  // back after a while: from now on "since" means since the last sign of the person
  const now = Date.now();
  if (now - touched > AWAY) { look = touched; if (current) { since = touched; loadDetail(); } draw(); }
  touched = now;
  if (!saveTimer) saveTimer = setTimeout(saveSeen, 60_000);
}
for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(e, touch, { passive: true, capture: true });

// ---- the news
hex.onConnector('claude-code', m => {
  if (m.kind === 'sessions') { for (const s of m.changed) all.set(s.id, s); for (const k of m.gone) all.delete(k); status = m.status; draw(); if (m.changed.some(s => s.id === current)) loadDetail(); }
  else if (m.kind === 'switched') load();
  else terminal.news(m);
});
async function load() {
  try {
    const r = await call('list');
    all = new Map(r.sessions.map(s => [s.id, s])); status = { ...r.status, claude: r.claude }; renew();
    if (state !== 'on') { state = 'on'; if (!current && !form && !narrow.matches) { const f = L.order(list())[0]; if (f && f.state === 'waiting') pick(f.id); } }
  } catch (e) { if (e.code === 'connector-off') { state = 'off'; all.clear(); terminal.show(null); } else failed(e); }
  draw();
}
setInterval(() => { if (state !== 'off') load(); }, 30_000);          // keeps the reading going while the page is open
setInterval(() => drawList(), 30_000);                              // the ages
let asked = 0;
async function loadDetail() {
  const id = current, no = ++asked;
  if (!id) return;
  try { const d = await call('detail', { id, since }); if (no === asked) { detail = d; drawInfo(); } } catch { /* the next news brings it */ }
}

// The focus never scrolls by itself: the browser would scroll HEX's own window around this page too, and push the phone view out of its frame.
const focusOn = n => n?.focus({ preventScroll: true });
function toMiddle(n) { const box = narrow.matches ? $('#cols') : $('#info'), a = box.getBoundingClientRect(), b = n.getBoundingClientRect(); box.scrollTop += b.top - a.top - (box.clientHeight - b.height) / 2; }
function pick(id, focus = false) {
  if (current && current !== id) seen = L.mergeSeen(seen, { look: seen.look, at: { [current]: Date.now() } });
  if (current !== id) { current = id; detail = null; since = seen.at[id] || 0; stopping = false; whole = false; came = null; if (id) loadDetail(); saveSeen(); }
  form = null;
  draw();
  if (focus) focusOn($('#info').querySelector('h2'));
}

// ---- drawing
const button = (label, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, label);
const pip = g => el('span', { class: 'pip ' + g, 'aria-hidden': 'true' });
const doing = s => (s.state === 'running' && s.call ? `${s.call.tool}: ${s.call.what.split('\n')[0]}` : T.why[s.why] || '');

// ---- the living strip (heat.mjs): in the rows and on the session's page. Painted again each second; it flickers only if running work moves in this look.
let moves = true;
const still = matchMedia('(prefers-reduced-motion: reduce)'), burns = s => view.heat !== false && (s.state === 'running' || columns(s.heat, Date.now()).lit);
hex.onLook(t => { moves = t['--hx-moving'] !== 'none'; });
function heat(s, props = {}) { const n = el('i', { class: 'heat', 'data-heat': s.id, ...props }); paint(n, s.heat, Date.now(), still.matches || !moves); return n; }
const signOf = s => { const v = Math.max(0, Math.floor((Date.now() - s.lastAt) / 1000)); return T.heat.last(v < 60 ? T.heat.seconds(v) : ago(s.lastAt)); };
function heatBox(s) {
  const box = el('section', { class: 'heat-box', title: T.heat.how }, heat(s, { role: 'img', 'aria-label': T.heat.name }), el('small', {}, T.heat.from), el('small', { class: 'sign' }, signOf(s)));
  box.hidden = !burns(s);
  return box;
}
setInterval(() => {
  if (document.hidden) return;
  for (const n of document.querySelectorAll('.heat')) {
    const s = fam.get(n.dataset.heat), box = n.closest('.heat-box');
    if (!s) continue;
    paint(n, s.heat, Date.now(), still.matches || !moves);
    if (box) { box.hidden = !burns(s); box.querySelector('.sign').textContent = signOf(s); }
  }
}, 1000);

// While a mouse button is down nothing is redrawn: a button replaced between press and release would lose the click.
let held = false, owed = false;
addEventListener('pointerdown', () => { held = true; }, true);
// 'blur' only of the window itself: pressing the button also takes the focus from another element, and that is no release
for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, x => { if (e === 'blur' && x.target !== window) return; held = false; if (owed) setTimeout(draw); }, true);

function draw() {
  renew();
  if (held) { owed = true; return; }
  owed = false;
  document.body.classList.toggle('inside', !!(current || form));
  drawTop(); drawList(); drawInfo(); place();
}
function drawTop() {
  const c = L.counts(list());
  $('#top').replaceChildren(...[
    narrow.matches && (current || form) ? button('‹ ' + T.back, () => { form = null; pick(null); }, { 'data-act': 'back' }) : null,
    el('span', { class: 'count waiting' + (c.waiting ? ' some' : '') }, T.counts.waiting(c.waiting)), el('span', { class: 'count running' + (c.running ? ' some' : '') }, T.counts.running(c.running)),
    el('span', { class: 'gap' }),
    narrow.matches || state !== 'on' ? null : button(T.dividers, () => { view.dividers = !view.dividers; saveView(); draw(); }, { class: 'quiet', 'aria-pressed': String(view.dividers), title: T.dividersLong, 'data-act': 'dividers' }),
    button(T.fresh, openForm, { class: 'main', disabled: state !== 'on', 'data-act': 'new' }),
  ].filter(Boolean));
}
function drawList() {
  if (held) { owed = true; return; }
  const box = $('#list'), on = document.activeElement?.closest?.('#list [data-id], #list [data-act]')?.dataset, at = on && (on.id ? `[data-id="${on.id}"]` : `[data-act="${on.act}"]`), scroll = box.scrollTop, l = list(), kids = [];
  if (state === 'on') {
    const s = L.summary(l, look), parts = [s.waiting && T.since.waiting(s.waiting), s.finished && T.since.finished(s.finished), s.started && T.since.started(s.started)].filter(Boolean);
    if (look) kids.push(el('div', { class: 'since' }, el('b', {}, `${T.since.title} (${ago(look)})`), el('span', {}, parts.join(' · ') || T.since.nothing)));
    const warn = status.claude === false ? T.errors['no-claude'] : status.records === 'unreadable' ? T.noRecords : !['ok', 'new'].includes(status.list) ? T.listFailed : '';
    if (warn) kids.push(el('p', { class: 'warn' }, warn));
    for (const [g, items] of L.grouped(fam.listed())) {
      const n = more.has(g) ? items.length : SHOW[g] || items.length, shown = items.filter((x, i) => i < n || x.id === current || fam.counts(x.id).running || fam.path(current).some(p => p.id === x.id));
      kids.push(el('h3', { class: 'group' }, `${T.groups[g]} (${items.length})`));
      for (const x of shown) kids.push(row(x, g, { by: true }), ...unfolded(x.id, 1));
      if (shown.length < items.length) kids.push(button(`+ ${items.length - shown.length}`, () => { more.add(g); drawList(); }, { class: 'quiet more' }));
    }
    if (!l.length) kids.push(el('p', { class: 'hint' }, T.empty));
    if (!warn && status.list === 'new') kids.push(el('p', { class: 'hint', 'data-first': '' }, T.listNew));      // at the end: it goes away, and must not move the rows under a click
    if (status.older) kids.push(el('p', { class: 'hint' }, T.older(status.older)));
    kids.push(button(T.options.title, openOptions, { class: 'quiet more', 'data-act': 'options' }));
  } else if (state === 'loading') kids.push(el('p', { class: 'hint' }, T.loading));
  box.replaceChildren(...kids);
  box.scrollTop = scroll;
  if (at) box.querySelector(at)?.focus({ preventScroll: true });
}

// one session as a row: in the list, and as a tile on its orchestrator's page
function row(x, g, { by = false, tile = false, depth = 0 } = {}) {
  const over = by && fam.parent(x.id), c = fam.counts(x.id), say = !tile ? '' : x.state === 'waiting' ? (x.asks[0]?.text || x.call?.what || x.prompt?.text || '') : x.state !== 'running' && x.last ? x.last.text : '';
  return el('button', { type: 'button', class: 'item' + (tile ? ' tile ' + g : '') + (depth ? ' under d' + Math.min(depth, 3) : ''), 'data-id': x.id, 'aria-current': x.id === current ? 'true' : null, onclick: () => pick(x.id, tile || narrow.matches) },
    pip(g), el('span', { class: 'what' }, el('span', { class: 'name' }, L.isNews(x, seen.at, look) && x.id !== current ? el('i', { class: 'new' }, 'új') : null, x.title || T.noTitle),
      over ? el('small', { class: 'by' }, T.family.by(over.title || T.noTitle)) : null,
      el('small', {}, `${x.folder || '?'} · ${ago(x.lastAt)}`), el('small', { class: 'doing' }, doing(x)), say ? el('span', { class: 'say' }, say) : null,
      c.all ? el('small', { class: 'fam' }, T.family.line(c).flatMap(([t, k], i) => [i ? ' · ' : null, k ? el('b', { class: k }, t) : t])) : null,
      burns(x) ? heat(x, { 'aria-hidden': 'true' }) : null,
      g === 'running' ? el('i', { class: 'hx-flow', 'aria-hidden': 'true' }) : null));
}
// while a sub-session is open its siblings stand under their orchestrator in the list; on the orchestrator's own page they are on the page
function unfolded(id, depth) {
  const way = [...fam.path(current).map(p => p.id), current];
  if (!way.includes(id) || id === current) return [];
  const all = L.order(fam.kids(id).filter(x => x.state !== 'waiting')), key = 'u:' + id;
  const some = all.length <= 8 || more.has(key) ? all : all.filter((x, i) => i < 6 || way.includes(x.id));
  return [...some.flatMap(x => [row(x, L.groupOf(x), { depth }), ...unfolded(x.id, depth + 1)]),
    some.length < all.length ? button(`+ ${all.length - some.length}`, () => { more.add(key); drawList(); }, { class: 'quiet more under d' + depth }) : null].filter(Boolean);
}

// ---- the orchestrator's page: the same page, with its sub-sessions under its last result
const under = el('section', { class: 'family' });
function drawUnder(s) {
  const all = fam.shown(s.id), at = under.contains(document.activeElement) ? document.activeElement.dataset.id : null;
  if (!all.length) return under.replaceChildren();
  under.replaceChildren(el('h3', {}, T.family.title(fam.counts(s.id).all)), ...L.grouped(all).flatMap(([g, items]) => {
    const n = more.has('f:' + g) ? items.length : SHOW[g] || items.length, some = items.filter((x, i) => i < n || x.id === came || fam.counts(x.id).running);
    return [el('h4', {}, `${T.groups[g]} (${items.length})`), el('div', { class: 'tiles ' + g }, some.map(x => row(x, g, { tile: true, by: fam.parent(x.id).id !== s.id }))),
      some.length < items.length ? button(`+ ${items.length - some.length}`, () => { more.add('f:' + g); drawUnder(s); }, { class: 'quiet more' }) : null].filter(Boolean);
  }));
  if (at) under.querySelector(`[data-id="${at}"]`)?.focus({ preventScroll: true });
}
// the way back: every orchestrator above this session, the top one first. Focus returns to the tile the person came from.
function crumb(s) {
  const way = fam.path(s.id);
  return way.length ? el('nav', { class: 'crumb', 'aria-label': T.family.by('') }, way.map((p, i) => button((i ? '› ' : '‹ ') + (p.title || T.noTitle), () => {
    const below = (way[i + 1] || s).id;
    pick(p.id); came = s.id; draw();
    const t = under.querySelector(`[data-id="${s.id}"]`) || under.querySelector(`[data-id="${below}"]`);
    if (t) toMiddle(t);
    focusOn(t || $('#info').querySelector('h2'));
  }, { class: 'quiet', title: T.family.back(p.title || T.noTitle), 'data-act': 'up' }))) : null;
}

let shownKey = '', askKey = '', askSince = 0, info = '';
function drawInfo() {
  if (held) { owed = true; return; }
  const box = $('#info'), s = fam.get(current);
  if (form) { if (box.firstChild !== form) { shownKey = 'form'; box.replaceChildren(form); if (narrow.matches) $('#cols').scrollTop = 0; } terminal.show(null); return; }
  if (!s) {
    shownKey = 'none'; info = '';
    box.replaceChildren(el('div', { class: 'blank' }, ...(state === 'off' ? [el('h2', {}, T.off), el('p', {}, T.offHow)] : state === 'on' ? [el('p', {}, T.pickOne)] : [])));
    terminal.show(null);
    return;
  }
  terminal.show(s.live ? s.id : null);
  const tileAt = under.contains(document.activeElement) ? document.activeElement.dataset.id : null;
  drawUnder(s);
  // nothing new: the text under the person's selection stays
  const over = fam.kids(s.id).length > 0, key = JSON.stringify([s, detail, since, stopping, over, whole, fam.path(s.id).map(p => [p.id, p.title])]);
  if (key === info && shownKey === s.id) return;
  info = key;
  if (narrow.matches && shownKey !== s.id) $('#cols').scrollTop = 0;   // on the phone the whole page scrolls: another session starts at its top
  const top = shownKey === s.id ? box.scrollTop : 0, at = shownKey === s.id ? document.activeElement?.dataset?.key : null;
  shownKey = s.id;
  const g = L.groupOf(s);
  box.replaceChildren(...[
    crumb(s),
    el('div', { class: 'head' }, el('h2', { tabindex: '-1' }, s.title || T.noTitle), el('span', { class: 'chip ' + g }, pip(g), T.states[g]),
      s.sure ? null : el('span', { class: 'guess', title: T.guessLong }, T.guess), el('span', { class: 'why' }, T.why[s.why] || '')),
    heatBox(s),
    askBox(s), sinceBox(),
    s.state === 'running' && s.call ? el('section', { class: 'call' }, el('h3', {}, T.running), el('pre', {}, `${s.call.tool}\n${s.call.what}`)) : null,
    el('section', {}, el('h3', {}, T.last + (s.last ? ` (${ago(s.last.at)})` : '')), s.last ? el('div', { class: 'last' + (over && !whole ? ' short' : '') }, s.last.text) : el('p', { class: 'hint' }, T.noLast),
      over && s.last && !whole ? button(T.family.whole, () => { whole = true; drawInfo(); }, { class: 'quiet whole' }) : null),
    over ? under : null,
    actsBox(s), factsBox(s),
  ].filter(Boolean));
  box.scrollTop = top;
  trim();
  if (tileAt) under.querySelector(`[data-id="${tileAt}"]`)?.focus({ preventScroll: true });
  if (at) box.querySelector(`[data-key="${at}"]`)?.focus({ preventScroll: true });
}
function trim() { const cut = $('#info .last.short'); if (cut) $('#info .whole').style.display = cut.scrollHeight > cut.clientHeight + 2 ? '' : 'none'; }
function sinceBox() {
  const d = detail, parts = !since ? [T.since.first] : !d ? [] : ['done', 'commits', 'files', 'errors'].filter(k => d[k]).map(k => T.since[k](d[k]));
  const names = since && d && d.names.length ? d.names.join(', ') + (d.files > d.names.length ? ' …' : '') : '';
  return el('section', { class: 'since' }, el('b', {}, T.since.title + (since ? ` (${ago(since)})` : '')), el('span', {}, (since && d && d.partial && parts.length ? T.since.partial + ' ' : '') + (parts.join(' · ') || (d || !since ? T.since.nothing : '…'))), names ? el('small', {}, names) : null);
}
function askBox(s) {
  if (s.state !== 'waiting') { askKey = ''; return null; }
  const p = s.live ? s.prompt : null, key = s.id + (p ? p.mark : s.askedAt);
  if (key !== askKey) { askKey = key; askSince = performance.now(); }
  const kids = [el('h3', {}, T.ask)];
  if (p) {
    if (p.text) kids.push(el('pre', {}, p.text));
    if (!p.whole) kids.push(el('p', { class: 'warn' }, T.notWhole));
    if (p.many) kids.push(el('p', {}, T.many));
    else {
      // a click that was on its way when the question appeared, or one made by a script, is not an answer
      const answer = k => async e => {
        if (!e.isTrusted || performance.now() - askSince < 500) return;
        for (const b of e.currentTarget.parentNode.children) b.disabled = true;
        try { await call('answer', { id: s.id, mark: p.mark, key: k }); } catch (err) { failed(err); info = ''; drawInfo(); }
      };
      kids.push(el('div', { class: 'acts options' }, p.options.map(o => button(`${o.key}. ${o.text}`, answer(o.key), { 'data-key': 'answer-' + o.key })), button(T.esc, answer('esc'), { class: 'quiet', 'data-key': 'answer-esc' })), el('p', { class: 'hint' }, T.typed));
    }
  } else {
    for (const q of s.asks) kids.push(el('p', { class: 'question' }, q.text), q.options.length ? el('ul', {}, q.options.map(o => el('li', {}, o))) : null);
    if (!s.asks.length) kids.push(el('p', { class: 'question' }, T.why[s.why]));
    if (!s.asks.length && s.call && s.call.what) kids.push(el('h3', {}, T.call), el('pre', {}, `${s.call.tool}\n${s.call.what}`));
    if (!s.live) kids.push(el('p', { class: 'where' }, s.place === 'background' ? T.answerAt.background(s.job) : T.answerAt[s.place]));
  }
  return el('section', { class: 'ask' + (s.sure ? '' : ' maybe') }, kids.filter(Boolean));
}
function actsBox(s) {
  const run = f => async e => { if (!e.isTrusted) return; e.currentTarget.disabled = true; try { await f(); } catch (err) { failed(err); } info = ''; drawInfo(); };
  if (s.canResume) return el('div', { class: 'acts' }, button(T.resume, run(async () => { await call('resume', { id: s.id, cols: 100, rows: 30 }); }), { class: 'main', 'data-act': 'resume' }), el('span', { class: 'hint' }, T.resumeWhy));
  if (!s.live) return null;
  if (!stopping) return el('div', { class: 'acts' }, button(T.stop, () => { stopping = true; drawInfo(); }, { class: 'quiet', 'data-act': 'stop' }));
  return el('div', { class: 'acts' }, el('span', {}, T.stopSure), button(T.stop, run(async () => { await call('stop', { id: s.id }); stopping = false; }), { class: 'danger', 'data-act': 'stop-yes' }), button(T.form.cancel, () => { stopping = false; drawInfo(); }));
}
function factsBox(s) {
  const rows = [[T.facts.folder, s.cwd], [T.facts.branch, s.branch], [T.facts.model, s.model], [T.facts.mode, T.modes[s.mode] || s.mode], [T.facts.where, T.where[s.place]]].filter(r => r[1]);
  return el('dl', { class: 'facts' }, rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
}

// ---- the start form
function openForm() {
  if (state !== 'on') return;
  if (form && form.dataset.kind === 'start') return void form.querySelector('textarea').focus();
  const F = T.form, last = view.form, known = L.folders(list());
  const cwd = el('input', { id: 'f-cwd', list: 'f-known', spellcheck: 'false', autocomplete: 'off', maxlength: 1000 }), prompt = el('textarea', { id: 'f-prompt', rows: 6, maxlength: 8000, placeholder: F.promptHint });
  const name = el('input', { id: 'f-name', maxlength: 120, placeholder: F.nameHint, autocomplete: 'off' });
  const model = el('select', { id: 'f-model' }, Object.entries(F.models).map(([v, t]) => el('option', { value: v }, t)));
  const mode = el('select', { id: 'f-mode' }, MODES.map(m => el('option', { value: m }, T.modes[m]))), help = el('p', { class: 'hint' });
  cwd.value = last.cwd || known[0] || ''; model.value = Object.hasOwn(F.models, last.model) ? last.model : '';
  mode.value = 'manual';                                            // always the normal mode at first; a freer one is chosen each time
  // opened from an orchestrator's page it goes under that one, and says so; from any other session's page only when the person asks for it
  const head = fam.get(current), above = el('div', { class: 'acts above' });
  let parent = head && fam.kids(head.id).length ? head.id : '';
  const sayParent = move => {
    const name = head.title || T.noTitle, turn = to => () => { parent = to; sayParent(true); };
    above.replaceChildren(...(parent ? [el('span', {}, T.family.by(name)), button('×', turn(''), { class: 'quiet', title: F.alone, 'aria-label': F.alone, 'data-act': 'alone' })] : [button(F.under(name), turn(head.id), { class: 'quiet', 'data-act': 'under' })]));
    if (move) above.querySelector('button').focus();
  };
  if (head) sayParent();
  const say = () => { help.textContent = T.modeHelp[mode.value]; };
  mode.addEventListener('change', say); say();
  const go = button(F.start, async e => {
    if (!e.isTrusted) return;                                       // only a real click or key press starts a session
    if (!cwd.value.trim()) { note(F.needFolder); cwd.focus(); return; }
    go.disabled = true; go.textContent = F.starting;
    try {
      const { id } = await call('start', { cwd: cwd.value.trim(), prompt: prompt.value, name: name.value, model: model.value, mode: mode.value, cols: 100, rows: 30, parent });
      view.form = { cwd: cwd.value.trim(), model: model.value }; saveView();
      form = null; await load(); pick(id); terminal.focus();
    } catch (err) { failed(err); go.disabled = false; go.textContent = F.start; }
  }, { class: 'main', 'data-act': 'start' });
  const row = (id, label, ...kids) => el('div', { class: 'field' }, el('label', { for: id }, label), ...kids);
  form = el('div', { class: 'form', 'data-kind': 'start' }, el('h2', {}, F.title), head ? above : null,
    row('f-cwd', F.folder, el('div', { class: 'with' }, cwd, button(F.pick, async () => { try { const p = await call('pick-folder'); if (p) cwd.value = p; } catch (e) { failed(e); } }, { 'data-act': 'pick' })), el('datalist', { id: 'f-known' }, known.map(k => el('option', { value: k })))),
    row('f-prompt', F.prompt, prompt), row('f-name', F.name, name), el('div', { class: 'two' }, row('f-model', F.model, model), row('f-mode', F.mode, mode, help)),
    el('div', { class: 'acts' }, go, button(F.cancel, () => { form = null; draw(); })));
  draw();
  focusOn(cwd.value ? prompt : cwd);
}

// ---- the settings of this page: where links come from (kept by the connector), and what an orchestrator's state means (kept in `view`)
function openOptions() {
  if (state !== 'on') return;
  const O = T.options, tick = (label, on, act, onchange, ...about) => { const i = el('input', { type: 'checkbox', 'data-act': act, onchange }); i.checked = on; return el('div', { class: 'field' }, el('label', { class: 'tick' }, i, label), about.map(a => (typeof a === 'string' ? el('p', { class: 'hint' }, a) : a))); };
  const sources = (status.sources || []).filter(s => !s.always && T.sources[s.id]).map(s => {
    const W = T.sources[s.id], seen = el('p', { class: 'hint' }), say = x => { seen.textContent = x.on && x.state !== 'none' ? W.seen(x) : ''; };
    say(s);
    return tick(W.name, s.on, 'source-' + s.id, async e => {
      const i = e.target, on = i.checked;
      i.disabled = true;
      try { say((await call('link-source', { id: s.id, on })).find(x => x.id === s.id)); await load(); } catch (err) { failed(err); i.checked = !on; }
      i.disabled = false; i.focus();
    }, W.about, seen);
  });
  form = el('div', { class: 'form', 'data-kind': 'options' }, el('h2', { tabindex: '-1' }, O.title), el('h3', {}, O.links), el('p', { class: 'hint' }, O.always), sources,
    el('h3', {}, O.state), tick(O.carry, view.carry === true, 'carry', e => { view.carry = e.target.checked; saveView(); draw(); }, O.carryWhy),
    el('h3', {}, T.heat.title), tick(T.heat.show, view.heat !== false, 'heat', e => { view.heat = e.target.checked; saveView(); info = ''; draw(); }, T.heat.how),
    el('div', { class: 'acts' }, button(O.done, () => { form = null; draw(); $('#list [data-act="options"]')?.focus(); }, { class: 'main', 'data-act': 'options-done' })));
  draw();
  focusOn(form.querySelector('h2'));
}
hex.onCommand('options', () => openOptions());
hex.onCommand('new', () => openForm());
hex.onCommand('next-waiting', () => { const id = L.nextWaiting(list(), current); if (id) pick(id, true); });

// ---- sizes
const clamp = (v, a, b) => Math.min(Math.max(a, v), Math.max(a, b));
function place() {
  const tall = fam.kids(current).length ? 'over' : 'info', on = view.dividers, main = $('#main'), live = !!terminal.id, w = document.body.clientWidth, h = main.clientHeight;
  document.body.classList.toggle('locked', !on); document.body.classList.toggle('live', live);
  const width = clamp(view.list, 200, w - 320), height = clamp(view[tall], 120, h - 160);
  $('#list').style.width = narrow.matches ? '' : width + 'px';
  $('#info').style.height = live && !narrow.matches ? height + 'px' : '';
  listDivider.set({ on, value: width, min: 200, max: Math.max(200, w - 320) });
  termDivider.set({ on, value: height, min: 120, max: Math.max(120, h - 160) });
  trim();
}
const listDivider = attachDivider($('#list-divider'), { label: T.dividers, onMove: px => { view.list = Math.round(px); place(); }, onDone: saveView });
const termDivider = attachDivider($('#term-divider'), { label: T.dividers, onMove: px => { view[fam.kids(current).length ? 'over' : 'info'] = Math.round(px); place(); }, onDone: saveView });
$('#list').setAttribute('aria-label', T.title); $('#term').setAttribute('aria-label', T.terminal);
new ResizeObserver(place).observe(document.body);
narrow.addEventListener('change', draw);

try { const s = await hex.read('seen'); if (s && validSeen(s.data)) { seen = s.data; look = seen.look; } } catch { /* starts empty */ }
try { const v = await hex.read('view'); if (v) view = { ...view, ...v.data, form: { ...view.form, ...(v.data.form || {}) } }; } catch { /* the start values */ }
draw();
await load();
document.documentElement.dataset.sessionsReady = '';
