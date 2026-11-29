// pathview.js — Kokpit (PromptHarness): the Path view (WP-68). Draws the model of path.js: the prompt as a current running from the request
// through every harness element into Claude, each station lit (on), dim and passed by (off), hollow (unknown, "nem ismert"), amber (warn)
// or red (block); under it the prompt strip, the assembled prompt's slots in order, each as wide (or tall) as its text.
//   VRGPathView.render(host, model, { dir:'h'|'v', compact?:bool, note?:{ id, text }, onStation?(station), onHover?({ opts?, sections? } | null) })
//     → host (its children replaced). onStation: a click (or Enter / Space) on a station; onHover: a station names the switches that feed
//     it (opts), a strip segment the sections that wrote it (sections); null when the pointer leaves. note: the one-line explanation shown
//     under the head after a click (the host keeps it across redraws).
// h = left → right under the board; v = down the board's right edge; compact = the Vezérlő's read-only one-line strip (section 1).
// Colours come only from the existing tokens (cockpit.css: --mv-* under Mélyvíz and the WP-66 palettes, --fj-* family colours under
// Fényjel). Glyphs: a Fényjel pixel icon where one fits (FJIcons), else a two-letter monogram. Nothing here changes the prompt.
(function () {
  'use strict';
  const W = window;
  const MARK = { on: '✓', off: '·', unknown: '○', warn: '!', block: '⛔' };
  const STATE_HU = { on: 'érvényes', off: 'nem érvényes, kikerüli', unknown: 'nem ismert', warn: 'figyelmeztetés', block: 'ütközés' };
  const SEC_SHORT = { perm: 'Engedélyek', rule: 'Szabályok', guide: 'Irányelvek', task: 'Feladat', ctx: 'Kontextus', out: 'Kimenet', meth: 'Módszer',
    check: 'Ellenőrzés', hand: 'Átadás', role: 'Szerep', agents: 'Ügynökök', model: 'Modell', tech: 'Technikák', attach: 'Csatolmányok' };

  const h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
    return e;
  };
  // a Fényjel glyph as an SVG element (parsed, not inserted as markup), or the monogram
  function glyph(name) {
    const F = W.FJIcons;
    if (F && F.ICONS && F.ICONS[name]) {
      try {
        // the HTML parser puts <svg> in the SVG namespace (the icon string has no xmlns, so an XML parse would not draw)
        const svg = new DOMParser().parseFromString(F.svg(name, { colour: 'var(--kp-st-c)' }), 'text/html').body.firstElementChild;
        if (svg && svg.nodeName.toLowerCase() === 'svg') return document.importNode(svg, true);
      } catch (e) { /* fall through to the monogram */ }
    }
    return h('span', { class: 'kp-mono' }, String(name).slice(0, 2).toUpperCase());
  }

  function station(s, compact) {
    const node = h('span', { class: 'kp-node' }, glyph(s.glyph));
    const title = s.label + ' — ' + STATE_HU[s.state] + (s.detail ? '\n' + s.detail : '') + (s.items.length ? '\n' + s.items.map(i => MARK[i.state] + ' ' + i.label).join('\n') : '');
    const li = h('li', { class: 'kp-st', 'data-st': s.id, 'data-state': s.state, 'data-family': s.family, 'data-fj-family': s.family, title: compact || !s.items.length ? title : null }, node);
    if (compact) return li;
    li.tabIndex = 0;                                           // the item list opens on hover or keyboard focus
    li.append(h('b', { class: 'kp-st-name' }, s.label),
      h('small', { class: 'kp-st-detail' }, s.state === 'unknown' && !/nem ismert/.test(s.detail) ? 'nem ismert · ' + s.detail : s.detail));
    if (s.items.length) li.append(h('ul', { class: 'kp-st-items' }, ...s.items.slice(0, 7).map(i => h('li', { 'data-state': i.state }, h('i', null, MARK[i.state]), ' ', i.label))));
    return li;
  }

  function strip(model, dir, compact) {
    const total = Math.max(1, model.strip.reduce((a, x) => a + x.chars, 0));
    const bar = h('div', { class: 'kp-strip', 'data-dir': dir });
    for (const seg of model.strip) {
      const names = seg.sections.map(id => SEC_SHORT[id] || id);
      const label = seg.slot === 'task' ? 'A kérésed' : names.join(', ');
      const el = h('div', { class: 'kp-seg-part', 'data-slot': seg.slot, 'data-sections': seg.sections.join(' '),
        title: seg.hu + ' · ' + seg.chars + ' karakter' + (names.length ? '\n' + names.join(', ') : '') }, compact ? null : h('b', null, seg.hu), compact ? null : h('span', null, label));
      el.style.flexGrow = String(Math.max(0.04, seg.chars / total));
      bar.append(el);
    }
    if (!model.strip.length) bar.append(h('div', { class: 'kp-seg-part kp-seg-empty' }, compact ? null : 'Még üres a prompt.'));
    return bar;
  }

  function render(host, model, o = {}) {
    const dir = o.dir === 'v' ? 'v' : 'h', compact = !!o.compact;
    host.classList.add('kp-path');
    host.dataset.dir = dir;
    host.dataset.compact = compact ? '1' : '';
    const kids = [], hover = typeof o.onHover === 'function' ? o.onHover : null, click = typeof o.onStation === 'function' ? o.onStation : null;
    if (!compact) kids.push(h('header', { class: 'kp-path-head' }, h('b', null, 'Útvonal'), h('span', null, 'a prompt útja a Claude munkamenetig · ' + model.total + ' karakter'),
      h('span', { class: 'kp-legend' }, ...['on', 'off', 'unknown', 'warn', 'block'].map(k => h('span', { 'data-state': k }, h('i', null, MARK[k]), ' ', STATE_HU[k])))));
    const wire = h('ol', { class: 'kp-wire' }, h('li', { class: 'kp-term', 'data-end': 'in', title: 'A kérésed' }, h('span', { class: 'kp-node' }, h('span', { class: 'kp-mono' }, '›')), compact ? null : h('b', { class: 'kp-st-name' }, 'Kérés')),
      ...model.stations.map(s => station(s, compact)));
    if (!compact && o.note && o.note.text) kids.push(h('p', { class: 'kp-path-note', 'data-st': o.note.id }, o.note.text));
    const bar = strip(model, compact ? 'h' : dir, compact);
    kids.push(wire, bar);
    host.replaceChildren(...kids);
    if (compact) return host;
    const byId = new Map(model.stations.map(x => [x.id, x]));
    for (const li of wire.querySelectorAll('.kp-st')) {
      const s = byId.get(li.dataset.st);
      if (click) {
        li.addEventListener('click', () => click(s));
        li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); click(s); } });
      }
      if (hover) { li.addEventListener('mouseenter', () => hover({ opts: s.from, station: s.id })); li.addEventListener('mouseleave', () => hover(null)); }
    }
    if (hover) for (const seg of bar.querySelectorAll('.kp-seg-part[data-slot]')) {
      seg.addEventListener('mouseenter', () => hover({ sections: (seg.dataset.sections || '').split(' ').filter(Boolean), slot: seg.dataset.slot }));
      seg.addEventListener('mouseleave', () => hover(null));
    }
    return host;
  }

  W.VRGPathView = { render, MARK, STATE_HU };
})();
