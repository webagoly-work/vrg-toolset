// patch.mjs: everything the multi-session view changes in the existing page, as exact replacements. The mockup is the real
// features/sessions/ with these applied (build.mjs), so this file is also the measure of the later build. Nothing in Hex/ is written.
// Each `from` must occur exactly once; if the page has moved on, the build stops and says which one no longer fits.

export const TEXT = [
  [`  ago: { now: 'most',`, `  family: {
    title: v => \`Munkamenetek alatta (\${v})\`, line: c => [[\`\${c.all} alatta\`], c.waiting && [T.counts.waiting(c.waiting), 'waiting'], c.maybe && [\`\${c.maybe} talán\`, 'waiting'], c.running && [T.counts.running(c.running)]].filter(Boolean),
    by: name => \`Irányítója: \${name}\`, back: name => \`Vissza ide: \${name}\`, whole: 'Teljes szöveg',
  },
  ago: { now: 'most',`],
];

export const PAGE = [
  [`import * as L from './logic.mjs';`, `import * as L from './logic.mjs';
import { family } from './family.mjs';`],
  [`let look = 0, touched = Date.now();`, `let fam = family([]), came = null, whole = false;                    // came: the sub-session the person has just come back from
let look = 0, touched = Date.now();`],
  [`detail = null; since = seen.at[id] || 0; stopping = false;`, `detail = null; since = seen.at[id] || 0; stopping = false; whole = false; came = null;`],

  // ---- an orchestrator that runs in HEX: its page keeps a height of its own above the terminal, so the tiles have room
  [`view = { list: 290, info: 330, dividers`, `view = { list: 290, info: 330, over: 560, dividers`],
  [`const on = view.dividers, main`, `const tall = fam.kids(current).length ? 'over' : 'info', on = view.dividers, main`],
  [`height = clamp(view.info, 120, h - 160);`, `height = clamp(view[tall], 120, h - 160);`],
  [`view.info = Math.round(px); place();`, `view[fam.kids(current).length ? 'over' : 'info'] = Math.round(px); place();`],

  // ---- the list: one row for a family, a row of its own for whoever waits, and the open family unfolded
  [`  const box = $('#list'), at =`, `  fam = family(list());
  const box = $('#list'), at =`],
  [`of L.grouped(l)) {`, `of L.grouped(fam.listed())) {`],
  [`i < n || x.id === current);`, `i < n || x.id === current || fam.counts(x.id).running || fam.path(current).some(p => p.id === x.id));`],   // never folded away while something runs under it
  [`      for (const x of shown) kids.push(el('button', { type: 'button', class: 'item', 'data-id': x.id, 'aria-current': x.id === current ? 'true' : null, onclick: () => pick(x.id, narrow.matches) },
        pip(g), el('span', { class: 'what' }, el('span', { class: 'name' }, L.isNews(x, seen.at, look) && x.id !== current ? el('i', { class: 'new' }, 'új') : null, x.title || T.noTitle),
          el('small', {}, \`\${x.folder || '?'} · \${ago(x.lastAt)}\`), el('small', { class: 'doing' }, doing(x)), g === 'running' ? el('i', { class: 'hx-flow', 'aria-hidden': 'true' }) : null)));
`, `      for (const x of shown) kids.push(row(x, g, { by: true }), ...unfolded(x.id, 1));
`],
  [`let shownKey = '', askKey = ''`, `// one session as a row: in the list, and as a tile on its orchestrator's page
function row(x, g, { by = false, tile = false, depth = 0 } = {}) {
  const over = by && fam.parent(x.id), c = fam.counts(x.id), say = !tile ? '' : x.state === 'waiting' ? (x.asks[0]?.text || x.call?.what || x.prompt?.text || '') : x.state !== 'running' && x.last ? x.last.text : '';
  return el('button', { type: 'button', class: 'item' + (tile ? ' tile ' + g : '') + (depth ? ' under d' + Math.min(depth, 3) : ''), 'data-id': x.id, 'aria-current': x.id === current ? 'true' : null, onclick: () => pick(x.id, tile || narrow.matches) },
    pip(g), el('span', { class: 'what' }, el('span', { class: 'name' }, L.isNews(x, seen.at, look) && x.id !== current ? el('i', { class: 'new' }, 'új') : null, x.title || T.noTitle),
      over ? el('small', { class: 'by' }, T.family.by(over.title || T.noTitle)) : null,
      el('small', {}, \`\${x.folder || '?'} · \${ago(x.lastAt)}\`), el('small', { class: 'doing' }, doing(x)), say ? el('span', { class: 'say' }, say) : null,
      c.all ? el('small', { class: 'fam' }, T.family.line(c).flatMap(([t, k], i) => [i ? ' · ' : null, k ? el('b', { class: k }, t) : t])) : null,
      g === 'running' ? el('i', { class: 'hx-flow', 'aria-hidden': 'true' }) : null));
}
// while a sub-session is open its siblings stand under their orchestrator in the list; on the orchestrator's own page they are on the page
function unfolded(id, depth) {
  const way = [...fam.path(current).map(p => p.id), current];
  if (!way.includes(id) || id === current) return [];
  const all = L.order(fam.kids(id).filter(x => x.state !== 'waiting')), key = 'u:' + id;
  const some = all.length <= 8 || more.has(key) ? all : all.filter((x, i) => i < 6 || way.includes(x.id));
  return [...some.flatMap(x => [row(x, L.groupOf(x), { depth }), ...unfolded(x.id, depth + 1)]),
    some.length < all.length ? button(\`+ \${all.length - some.length}\`, () => { more.add(key); drawList(); }, { class: 'quiet more under d' + depth }) : null].filter(Boolean);
}

// ---- the orchestrator's page: the same page, with its sub-sessions under its last result
const under = el('section', { class: 'family' });
function drawUnder(s) {
  const all = fam.shown(s.id), at = under.contains(document.activeElement) ? document.activeElement.dataset.id : null;
  if (!all.length) return under.replaceChildren();
  under.replaceChildren(el('h3', {}, T.family.title(fam.counts(s.id).all)), ...L.grouped(all).flatMap(([g, items]) => {
    const n = more.has('f:' + g) ? items.length : SHOW[g] || items.length, some = items.filter((x, i) => i < n || x.id === came);
    return [el('h4', {}, \`\${T.groups[g]} (\${items.length})\`), el('div', { class: 'tiles ' + g }, some.map(x => row(x, g, { tile: true, by: fam.parent(x.id).id !== s.id }))),
      some.length < items.length ? button(\`+ \${items.length - some.length}\`, () => { more.add('f:' + g); drawUnder(s); }, { class: 'quiet more' }) : null].filter(Boolean);
  }));
  if (at) under.querySelector(\`[data-id="\${at}"]\`)?.focus({ preventScroll: true });
}
// the way back: every orchestrator above this session, the top one first. Focus returns to the tile the person came from.
function crumb(s) {
  const way = fam.path(s.id);
  return way.length ? el('nav', { class: 'crumb', 'aria-label': T.family.by('') }, way.map((p, i) => button((i ? '› ' : '‹ ') + (p.title || T.noTitle), () => {
    const below = (way[i + 1] || s).id;
    pick(p.id); came = s.id; draw();
    const t = under.querySelector(\`[data-id="\${s.id}"]\`) || under.querySelector(\`[data-id="\${below}"]\`);
    if (t) { t.scrollIntoView({ block: 'center' }); t.focus({ preventScroll: true }); } else $('#info').querySelector('h2')?.focus();
  }, { class: 'quiet', title: T.family.back(p.title || T.noTitle), 'data-act': 'up' }))) : null;
}

let shownKey = '', askKey = ''`],
  [`  terminal.show(s.live ? s.id : null);
  const key = JSON.stringify([s, detail, since, stopping]);`, `  terminal.show(s.live ? s.id : null);
  fam = family(list());
  const tileAt = under.contains(document.activeElement) ? document.activeElement.dataset.id : null;
  drawUnder(s);
  const over = fam.kids(s.id).length > 0, key = JSON.stringify([s, detail, since, stopping, over, whole, fam.path(s.id).map(p => [p.id, p.title])]);`],
  [`    el('div', { class: 'head' }, el('h2'`, `    crumb(s),
    el('div', { class: 'head' }, el('h2'`],
  [`s.last ? el('div', { class: 'last' }, s.last.text) : el('p', { class: 'hint' }, T.noLast)),
`, `s.last ? el('div', { class: 'last' + (over && !whole ? ' short' : '') }, s.last.text) : el('p', { class: 'hint' }, T.noLast),
      over && !whole ? button(T.family.whole, () => { whole = true; drawInfo(); }, { class: 'quiet whole' }) : null),
    over ? under : null,
`],
  [`  box.scrollTop = top;
  if (at) box.querySelector(\`[data-key="\${at}"]\`)`, `  box.scrollTop = top;
  const cut = box.querySelector('.last.short'); if (cut && cut.scrollHeight <= cut.clientHeight + 2) box.querySelector('.whole').remove();
  if (tileAt) under.querySelector(\`[data-id="\${tileAt}"]\`)?.focus({ preventScroll: true });
  if (at) box.querySelector(\`[data-key="\${at}"]\`)`],
];
