// instruments.js — Kokpit: the board as an instrument panel (the "Műszerfal" view). Every section is its own module with its own kind
// of control and a live readout in its head, so the categories look like what they do instead of ten identical button grids:
//   perm   Engedélyek      breaker panel: flip levers (striped = the dangerous powers) · readout: access meter with a padlock
//   rule   Szabályok       interlock bank: I/O rockers · readout: a shield with the number of hard limits
//   guide  Irányelvek      soft push buttons with LED rings · readout: a compass rose, one spoke per guideline
//   task   Feladat típusa  rotary selector (one position, 0 = none) · readout: the chosen job's glyph in a socket
//   ctx    Kontextus       patch bay: jacks cabled to a bus · readout: a radar with one blip per source
//   out    Kimenet formája a length fader + format ports · readout: a live preview of the answer's shape
//   meth   Munkamódszer    a rail with stations · readout: the route, one stop per method
//   check  Ellenőrzés      test points · readout: an oscilloscope trace that grows with every probe
//   hand   Átadás          tear-off tickets · readout: the receipt printing its lines
//   role   Szerep          persona cartridges (one slotted in) · readout: the persona's glyph behind scanlines
//   agents Ügynökök        thread lanes · readout: the threads forking
//   model  Modell, keret   rotary knobs + guarded switches · readout: a power gauge with a needle
//   tech   Technikák       a 3-way slide selector + IC chips · readout: the chosen text structure as a pictogram
// The cockpit (cockpit.js) builds each module's frame (head, info box, own lines) and asks this file for the controls and the readout:
//   VRGKokpitInst.body(section, ctx) → Element      VRGKokpitInst.readout(section, ctx) → Element|null
//   VRGKokpitInst.HUE[section.id], VRGKokpitInst.HOW[section.id] (the info box's "how to use it" line), VRGKokpitInst.glyph(name, colour)
//   ctx = { h, pr, st(o) → { on, auto, blocked, warn, title }, toggle(o), val(o) → slider index, slide(o, index), attach: { … } }
// Every switch keeps class kp-opt + data-opt and every slider kp-slider + data-opt, so the Path view's hover links keep working.
// Same rules as cockpit.js: no fetch, no window.prompt, no HTML strings (glyph SVG from FJIcons goes through DOMParser, as pathview.js).
(function (root) {
  'use strict';
  const W = root;
  const NS = 'http://www.w3.org/2000/svg';

  const HUE = { perm: 'alert', rule: 'stock', guide: 'know', att: 'link', task: 'plan', ctx: 'env', out: 'run', meth: 'know', check: 'run',
    hand: 'stock', role: 'link', agents: 'env', model: 'alert', tech: 'plan' };
  const INST = { perm: 'breaker', rule: 'interlock', guide: 'pads', task: 'rotary', ctx: 'patch', out: 'output', meth: 'rail', check: 'probes',
    hand: 'tickets', role: 'carts', agents: 'lanes', model: 'reactor', tech: 'chips' };
  const HOW = {
    perm: 'Karok: felkapcsolva = engedély. A sárga-fekete csíkos karok (törlés, telepítés, commit, push) nagyobb hatalmat adnak. A mérő a kiadott jogok súlyát mutatja, a lakat azt, hogy írhat-e.',
    rule: 'Billenőkapcsolók: „I” állásban kötelező a szabály. A pajzs a bekapcsolt kemény határok számát mutatja.',
    guide: 'Gombok: a világító gyűrű = bekapcsolt irányelv. Az iránytű küllői mutatják, merre tereled a munkát.',
    att: 'Húzz ide fájlt, vagy írj útvonalat, linket (https://…) vagy plugin:nevet, és Enter. A rekeszek számlálója mutatja, mi van csatolva.',
    task: 'Forgasd a választógombot (kattintás, görgő vagy ←/→), vagy bökj egy állásra a listában. Egy állás lehet aktív; a 0 = nincs megadva.',
    ctx: 'Dugd be a forrásokat: a bedugott jack kábele a buszra fut. A radar a bekapcsolt forrásokat mutatja.',
    out: 'A tolószabályzó a válasz hosszát állítja, a portok a formáját. Az előnézet élőben rajzolja, milyen lesz a válasz.',
    meth: 'A sín állomásai a munkamódszer: kattints egy állomásra, és a vonal megáll ott. Az útvonal-jel a megállók számát mutatja.',
    check: 'Mérőpontok: minden bekapcsolt pont egy ellenőrzés. Az oszcilloszkóp jele annál gazdagabb, minél több a próba.',
    hand: 'Jegyek: a kihúzott jegy a végső jelentés része lesz. A blokk élőben nyomtatja a sorait.',
    role: 'Kazetták: egyet tolhatsz be, ez lesz a szerep a prompt legelején. Újra kattintva kiveszed.',
    agents: 'Sávok: minden bekapcsolt sáv egy újabb szál vagy segítő. A rajz mutatja, hány ágon fut majd a munka.',
    model: 'Forgatógombok: húzd fel-le, görgess, nyilazz, vagy kattints (Shift+kattintás = vissza). A mutató az összteljesítményt jelzi.',
    tech: 'A csúszka a kész szöveg tagolását állítja (folyó / címsorok / XML), a chipek a profi technikák. A jel a választott szerkezetet mutatja.',
  };
  // a Fényjel glyph (shared/fenyjel/icons.js) per option where a picture says it better than the label
  const GLYPH = {
    'task.question': 'info', 'task.explain': 'sphere', 'task.fix': 'settings', 'task.feature': 'launch', 'task.refactor': 'sheets', 'task.review': 'radar',
    'task.research': 'search', 'task.plan': 'planner', 'task.docs': 'notes', 'task.data': 'pulse',
    'role.senior': 'terminal', 'role.reviewer': 'radar', 'role.architect': 'planner', 'role.mentor': 'fuzet', 'role.devil': 'pager', 'role.electric': 'measure',
    'role.pm': 'watch', 'role.writer': 'notes',
    'ctx.rules': 'vault', 'ctx.stack': 'stack', 'ctx.git': 'git', 'ctx.files': 'drop', 'ctx.nolarge': 'inventory', 'ctx.prev': 'update', 'ctx.docs': 'fuzet', 'ctx.none': 'back',
    'out.bullets': 'catalog', 'out.table': 'sheets', 'out.code': 'terminal', 'out.diff': 'git', 'out.report': 'archive', 'out.page': 'screen', 'out.en': 'web',
    'att.files': 'drop', 'att.media': 'photo', 'att.links': 'web', 'att.agents': 'claude', 'att.skills': 'apps', 'att.plugins': 'ports',
  };
  const HAZARD = new Set(['perm.install', 'perm.delete', 'perm.commit', 'perm.push']);
  const PERM_W = { 'perm.edit': 2, 'perm.run': 2, 'perm.install': 1, 'perm.delete': 2, 'perm.commit': 1, 'perm.push': 2, 'perm.web': 1 };

  // ------------------------------------------------------------------ small DOM / SVG helpers
  function sv(tag, attrs, ...kids) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) e.setAttribute(k, String(v));
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
    return e;
  }
  const svgBox = (w, hgt, cls, ...kids) => sv('svg', { viewBox: '0 0 ' + w + ' ' + hgt, class: cls, 'aria-hidden': 'true', focusable: 'false' }, ...kids);
  const polar = (cx, cy, r, deg) => { const a = (deg - 90) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  function arc(cx, cy, r, a0, a1) {
    const [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1);
    return 'M' + x0.toFixed(2) + ' ' + y0.toFixed(2) + ' A' + r + ' ' + r + ' 0 ' + (a1 - a0 > 180 ? 1 : 0) + ' 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2);
  }
  function parseSvg(markup) {
    try {
      const el = new DOMParser().parseFromString(markup, 'text/html').body.firstElementChild;   // the HTML parser puts <svg> in the SVG namespace
      return el && el.nodeName.toLowerCase() === 'svg' ? document.importNode(el, true) : null;
    } catch (e) { return null; }
  }
  /** A Fényjel pixel glyph in the module's colour; a two-letter monogram where FJIcons or the glyph is missing. */
  function glyph(name, colour, mono) {
    const F = W.FJIcons;
    if (F && name && F.ICONS && F.ICONS[name]) { const g = parseSvg(F.svg(name, { colour: colour || 'var(--kp-hue)' })); if (g) { g.classList.add('kp-gl'); return g; } }
    const span = document.createElement('span'); span.className = 'kp-gl kp-gl-mono'; span.textContent = (mono || name || '?').slice(0, 2); return span;
  }
  /** A number on the Fényjel 5×7 LED grid (text where FJIcons is missing). */
  function digits(text) {
    const F = W.FJIcons, t = String(text);
    if (F && F.digits && F.digitsFit && F.digitsFit(t)) { const d = parseSvg(F.digits(t)); if (d) { d.classList.add('kp-dg'); return d; } }
    const b = document.createElement('b'); b.className = 'kp-dg kp-dg-text'; b.textContent = t; return b;
  }
  const word = t => { const e = document.createElement('span'); e.className = 'kp-cap'; e.textContent = t; return e; };

  /** A switch: one button, the state classes the old grid used (on / auto / blocked / warn), aria-pressed and the long tooltip. */
  function ctl(ctx, o, cls, ...kids) {
    const st = ctx.st(o);
    return ctx.h('button', { type: 'button', class: 'kp-opt kp-ctl ' + cls + (st.on ? ' on' : '') + (st.auto ? ' auto' : '') + (st.blocked ? ' blocked' : '') + (st.warn ? ' warn' : ''),
      'data-opt': o.id, 'aria-pressed': st.on ? 'true' : 'false', title: st.title, onclick: () => ctx.toggle(o) }, ...kids);
  }
  const switches = s => s.options.filter(o => o.type !== 'slider');
  const onIds = (s, ctx) => switches(s).filter(o => ctx.st(o).on).map(o => o.id);

  // ------------------------------------------------------------------ the knob: one drawing for the rotary selector and the model knobs
  // value 0 … n-1 over a 270° sweep; drag up/down, wheel, arrows, click (Shift = back). commit(v) is called once per change; while the pointer
  // drags only the drawing moves (the board redraws on commit).
  function knob(ctx, o, n, value, commit, opts = {}) {
    const size = opts.size || 64, c = size / 2, R = c - 6;
    const span = n > 1 ? 270 / (n - 1) : 0, ang = v => -135 + v * span;
    const box = ctx.h('div', { class: 'kp-knob' + (opts.big ? ' big' : ''), role: 'slider', tabindex: '0', 'aria-label': opts.label || o.hu,
      'aria-valuemin': '0', 'aria-valuemax': String(n - 1), title: opts.title || o.hint || '' });
    let cur = value;
    function draw(v) {
      const kids = [sv('path', { class: 'kp-knob-track', d: arc(c, c, R, -135, 135) })];
      if (v > 0) kids.push(sv('path', { class: 'kp-knob-val', d: arc(c, c, R, -135, ang(v)) }));
      for (let i = 0; i < n; i++) { const [x0, y0] = polar(c, c, R + 1, ang(i)), [x1, y1] = polar(c, c, R + 5, ang(i)); kids.push(sv('line', { class: 'kp-knob-tick' + (i <= v && v > 0 ? ' lit' : ''), x1: x0, y1: y0, x2: x1, y2: y1 })); }
      kids.push(sv('circle', { class: 'kp-knob-body', cx: c, cy: c, r: R - 6 }));
      for (let i = 0; i < 12; i++) { const [x0, y0] = polar(c, c, R - 6, i * 30), [x1, y1] = polar(c, c, R - 9, i * 30); kids.push(sv('line', { class: 'kp-knob-grip', x1: x0, y1: y0, x2: x1, y2: y1 })); }
      const [px, py] = polar(c, c, R - 10, ang(v)), [qx, qy] = polar(c, c, (R - 6) * 0.25, ang(v));
      kids.push(sv('line', { class: 'kp-knob-ptr', x1: qx, y1: qy, x2: px, y2: py }));
      box.replaceChildren(svgBox(size, size, 'kp-knob-svg', ...kids));
      box.setAttribute('aria-valuenow', String(v));
      if (opts.text) box.setAttribute('aria-valuetext', opts.text(v));
      if (opts.onDraw) opts.onDraw(v);
    }
    const set = v => { v = Math.max(0, Math.min(n - 1, v)); if (v !== cur) { cur = v; draw(v); commit(v); } };
    box.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (d) { e.preventDefault(); set(cur + d); } else if (e.key === 'Home') { e.preventDefault(); set(0); } else if (e.key === 'End') { e.preventDefault(); set(n - 1); }
    });
    box.addEventListener('wheel', e => { e.preventDefault(); set(cur + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
    let drag = null;
    box.addEventListener('pointerdown', e => { drag = { y: e.clientY, v: cur, moved: false }; try { box.setPointerCapture(e.pointerId); } catch (x) {} });
    box.addEventListener('pointermove', e => {
      if (!drag) return;
      const v = Math.max(0, Math.min(n - 1, drag.v + Math.round((drag.y - e.clientY) / 18)));
      if (v !== drag.v || drag.moved) { drag.moved = true; if (v !== drag.live) { drag.live = v; draw(v); } }
    });
    box.addEventListener('pointerup', e => {
      if (!drag) return;
      const d = drag; drag = null;
      if (d.moved) { const v = d.live == null ? cur : d.live; if (v !== cur) { cur = v; commit(v); } return; }
      set(e.shiftKey ? (cur > 0 ? cur - 1 : n - 1) : (cur + 1) % n);   // a click turns one notch (and wraps)
    });
    box.addEventListener('pointercancel', () => { drag = null; draw(cur); });
    draw(cur);
    return box;
  }

  // ------------------------------------------------------------------ the bodies, one per section
  const BODY = {
    // a breaker panel of flip levers
    breaker(s, ctx) {
      return ctx.h('div', { class: 'kp-breakers' }, switches(s).map(o => ctl(ctx, o, 'kp-lever' + (HAZARD.has(o.id) ? ' haz' : ''),
        ctx.h('i', { class: 'kp-led' }), ctx.h('span', { class: 'kp-lever-box' }, ctx.h('span', { class: 'kp-lever-bat' })), word(o.hu))));
    },
    // I/O rockers in an interlock bank
    interlock(s, ctx) {
      return ctx.h('div', { class: 'kp-rockers' }, switches(s).map(o => ctl(ctx, o, 'kp-rocker',
        ctx.h('span', { class: 'kp-rock' }, ctx.h('b', null, 'I'), ctx.h('b', null, 'O')), word(o.hu))));
    },
    // soft round push buttons with LED rings
    pads(s, ctx) {
      return ctx.h('div', { class: 'kp-pads' }, switches(s).map(o => ctl(ctx, o, 'kp-pad', ctx.h('span', { class: 'kp-ring' }, ctx.h('span', { class: 'kp-ring-core' })), word(o.hu))));
    },
    // a rotary selector beside its scale of positions
    rotary(s, ctx) {
      const opts = switches(s), cur = ctx.pr.pick.single[s.id], idx = cur ? opts.findIndex(o => o.id === cur) + 1 : 0;
      const pick = v => { const now = ctx.pr.pick.single[s.id]; if (v === 0) { if (now) ctx.toggle(opts.find(o => o.id === now)); } else if (opts[v - 1].id !== now) ctx.toggle(opts[v - 1]); };
      const k = knob(ctx, { hu: s.hu, id: s.id }, opts.length + 1, idx, pick, { size: 118, big: true, label: s.hu + ': választógomb', title: 'Kattintás: következő állás · Shift: előző · görgő, nyilak',
        text: v => (v ? opts[v - 1].hu : 'nincs megadva') });
      const scale = ctx.h('div', { class: 'kp-scale' },
        ctx.h('button', { type: 'button', class: 'kp-pos kp-pos0' + (idx === 0 ? ' on' : ''), title: 'Nincs megadva', onclick: () => pick(0) }, ctx.h('b', { class: 'kp-pos-n' }, '0'), word('nincs')),
        opts.map((o, i) => ctl(ctx, o, 'kp-pos', ctx.h('b', { class: 'kp-pos-n' }, String(i + 1)), glyph(GLYPH[o.id], null, o.hu), word(o.hu))));
      return ctx.h('div', { class: 'kp-rotary' }, ctx.h('div', { class: 'kp-rotary-dial' }, k, ctx.h('span', { class: 'kp-rotary-read' }, idx ? opts[idx - 1].hu : '—')), scale);
    },
    // a patch bay: jacks cabled up to a bus
    patch(s, ctx) {
      return ctx.h('div', { class: 'kp-patch' }, ctx.h('span', { class: 'kp-bus', 'aria-hidden': 'true' }),
        ctx.h('div', { class: 'kp-jacks' }, switches(s).map(o => ctl(ctx, o, 'kp-jack', ctx.h('span', { class: 'kp-cable' }), ctx.h('span', { class: 'kp-socket' }, glyph(GLYPH[o.id], null, o.hu)), word(o.hu)))));
    },
    // the length fader and the format ports
    output(s, ctx) {
      const len = s.options.find(o => o.type === 'slider');
      const ports = ctx.h('div', { class: 'kp-ports' }, switches(s).map(o => ctl(ctx, o, 'kp-port', ctx.h('span', { class: 'kp-port-face' }, glyph(GLYPH[o.id], null, o.hu)), word(o.hu))));
      return ctx.h('div', { class: 'kp-output' }, len ? fader(ctx, len) : null, ports);
    },
    // a rail with stations
    rail(s, ctx) {
      return ctx.h('ol', { class: 'kp-rail' }, switches(s).map((o, i) => ctx.h('li', null, ctl(ctx, o, 'kp-stop', ctx.h('span', { class: 'kp-stop-dot' }, digits(i + 1)), word(o.hu)))));
    },
    // test points
    probes(s, ctx) {
      return ctx.h('div', { class: 'kp-probes' }, switches(s).map(o => ctl(ctx, o, 'kp-probe', ctx.h('span', { class: 'kp-probe-pt' }, ctx.h('span', { class: 'kp-probe-tip' })), word(o.hu))));
    },
    // tear-off tickets
    tickets(s, ctx) {
      return ctx.h('div', { class: 'kp-tickets' }, switches(s).map(o => ctl(ctx, o, 'kp-ticket', ctx.h('span', { class: 'kp-ticket-stub' }), word(o.hu))));
    },
    // persona cartridges
    carts(s, ctx) {
      return ctx.h('div', { class: 'kp-carts' }, switches(s).map(o => ctl(ctx, o, 'kp-cart', ctx.h('span', { class: 'kp-cart-label' }, glyph(GLYPH[o.id], null, o.hu)), ctx.h('span', { class: 'kp-cart-pins' }), word(o.hu))));
    },
    // thread lanes
    lanes(s, ctx) {
      return ctx.h('div', { class: 'kp-lanes' }, switches(s).map(o => ctl(ctx, o, 'kp-lane', ctx.h('i', { class: 'kp-led' }), word(o.hu), ctx.h('span', { class: 'kp-lane-track' }))));
    },
    // knobs for the sliders, guarded switches for the rest
    reactor(s, ctx) {
      const knobs = s.options.filter(o => o.type === 'slider').map(o => {
        const out = ctx.h('output', { class: 'kp-knob-out' }, o.steps[ctx.val(o)].hu);
        const k = knob(ctx, o, o.steps.length, ctx.val(o), v => ctx.slide(o, v), { text: v => o.steps[v].hu, onDraw: v => { out.textContent = o.steps[v].hu; } });
        return ctx.h('div', { class: 'kp-slider kp-knobcell', 'data-opt': o.id }, ctx.h('span', { class: 'kp-knob-name' }, o.hu), k, out);
      });
      const guards = switches(s).map(o => ctl(ctx, o, 'kp-guard', ctx.h('span', { class: 'kp-guard-cover' }), ctx.h('i', { class: 'kp-led' }), word(o.hu)));
      return ctx.h('div', { class: 'kp-reactor' }, ctx.h('div', { class: 'kp-knobs' }, knobs), ctx.h('div', { class: 'kp-guards' }, guards));
    },
    // a 3-way slide selector and IC chips
    chips(s, ctx) {
      const st = s.options.find(o => o.type === 'slider');
      let sel = null;
      if (st) {
        const v = ctx.val(st), PICT = ['¶', 'H', '</>'];
        sel = ctx.h('div', { class: 'kp-slider kp-slide3', 'data-opt': st.id, role: 'radiogroup', 'aria-label': st.hu, style: '--n:' + st.steps.length + ';--v:' + v },
          ctx.h('span', { class: 'kp-slide3-name' }, st.hu), ctx.h('span', { class: 'kp-slide3-thumb', 'aria-hidden': 'true' }),
          st.steps.map((x, i) => ctx.h('button', { type: 'button', role: 'radio', 'aria-checked': i === v ? 'true' : 'false', class: i === v ? 'on' : '', title: x.hu, onclick: () => ctx.slide(st, i) },
            ctx.h('b', null, PICT[i] || String(i)), ctx.h('span', null, x.hu))));
      }
      return ctx.h('div', { class: 'kp-chipset' }, sel, ctx.h('div', { class: 'kp-ics' }, switches(s).map(o => ctl(ctx, o, 'kp-ic', ctx.h('span', { class: 'kp-ic-notch' }), word(o.hu)))));
    },
  };

  // a vertical fader over an LED ladder (top = the longest step)
  function fader(ctx, o) {
    const v = ctx.val(o), n = o.steps.length;
    const ladder = ctx.h('div', { class: 'kp-ladder' });
    for (let i = n - 1; i >= 0; i--) ladder.append(ctx.h('button', { type: 'button', class: 'kp-rung' + (i <= v ? ' lit' : '') + (i === v ? ' cur' : ''), title: o.steps[i].hu, onclick: () => ctx.slide(o, i) }, ctx.h('i'), ctx.h('span', null, o.steps[i].hu)));
    const box = ctx.h('div', { class: 'kp-slider kp-fader', 'data-opt': o.id, role: 'slider', tabindex: '0', 'aria-label': o.hu, 'aria-valuemin': '0', 'aria-valuemax': String(n - 1), 'aria-valuenow': String(v),
      'aria-valuetext': o.steps[v].hu, title: o.hint, style: '--n:' + n + ';--v:' + v },
      ctx.h('span', { class: 'kp-fader-name' }, o.hu), ctx.h('div', { class: 'kp-fader-body' }, ctx.h('span', { class: 'kp-fader-slot' }, ctx.h('span', { class: 'kp-fader-cap' })), ladder));
    box.addEventListener('keydown', e => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); ctx.slide(o, Math.max(0, Math.min(n - 1, v + d))); } });
    box.addEventListener('wheel', e => { e.preventDefault(); ctx.slide(o, Math.max(0, Math.min(n - 1, v + (e.deltaY < 0 ? 1 : -1)))); }, { passive: false });
    return box;
  }

  // ------------------------------------------------------------------ readouts: small live infographics in each module's head
  const RO = {
    perm(s, ctx) {
      const on = new Set(onIds(s, ctx)), ro = on.has('perm.read');
      const score = [...on].reduce((a, id) => a + (PERM_W[id] || 0), 0), segs = Math.min(8, Math.round(score * 8 / 11));
      const kids = [];
      // the padlock: shut when nothing may be written
      const shut = ro || !['perm.edit', 'perm.run', 'perm.delete', 'perm.install'].some(x => on.has(x));
      kids.push(sv('path', { class: 'kp-ro-line', d: shut ? 'M8 18 V12 a6 6 0 0 1 12 0 V18' : 'M8 18 V12 a6 6 0 0 1 12 0 V9', fill: 'none' }));
      kids.push(sv('rect', { class: shut ? 'kp-ro-fill' : 'kp-ro-hot', x: 5, y: 18, width: 18, height: 14, rx: 2 }));
      for (let i = 0; i < 8; i++) kids.push(sv('rect', { class: 'kp-ro-seg ' + (i < segs ? (i < 3 ? 'ok' : i < 6 ? 'warn' : 'crit') : 'off'), x: 32 + i * 10, y: 12, width: 8, height: 20, rx: 1 }));
      if (on.has('perm.ask')) kids.push(sv('path', { class: 'kp-ro-shield', d: 'M118 8 l7 3 v7 c0 6 -4 9 -7 11 c-3 -2 -7 -5 -7 -11 v-7 z' }));
      return fig(svgBox(130, 40, 'kp-ro', ...kids), ro ? 'csak olvas' : segs ? (segs < 4 ? 'szűk' : segs < 7 ? 'bő' : 'teljes') + ' jog' : 'nincs jog');
    },
    rule(s, ctx) {
      const n = onIds(s, ctx).length;
      return fig(svgBox(40, 40, 'kp-ro', sv('path', { class: n ? 'kp-ro-hot' : 'kp-ro-line', d: 'M20 3 l14 5 v11 c0 10 -8 15 -14 18 c-6 -3 -14 -8 -14 -18 v-11 z', fill: n ? null : 'none' })), null, digits(n));
    },
    guide(s, ctx) {
      const opts = switches(s), on = new Set(onIds(s, ctx)), kids = [sv('circle', { class: 'kp-ro-line', cx: 20, cy: 20, r: 17, fill: 'none' })];
      opts.forEach((o, i) => { const a = i * 360 / opts.length, [x, y] = polar(20, 20, on.has(o.id) ? 16 : 7, a), [l, m] = polar(20, 20, 3, a - 25), [p, q] = polar(20, 20, 3, a + 25);
        kids.push(sv('path', { class: on.has(o.id) ? 'kp-ro-hot' : 'kp-ro-dim', d: 'M' + l + ' ' + m + ' L' + x + ' ' + y + ' L' + p + ' ' + q + ' Z' })); });
      kids.push(sv('circle', { class: 'kp-ro-fill', cx: 20, cy: 20, r: 2.5 }));
      return fig(svgBox(40, 40, 'kp-ro', ...kids), null, digits(on.size));
    },
    task(s, ctx) {
      const cur = ctx.pr.pick.single[s.id], o = cur && s.options.find(x => x.id === cur);
      const sock = document.createElement('span'); sock.className = 'kp-ro-socket' + (o ? ' lit' : '');
      sock.append(o ? glyph(GLYPH[o.id], null, o.hu) : word('—'));
      return fig(sock, o ? o.hu : 'nincs megadva');
    },
    ctx(s, ctx) {
      const opts = switches(s), on = new Set(onIds(s, ctx));
      const kids = [sv('circle', { class: 'kp-ro-line', cx: 20, cy: 20, r: 17, fill: 'none' }), sv('circle', { class: 'kp-ro-line', cx: 20, cy: 20, r: 10, fill: 'none' }),
        sv('path', { class: 'kp-ro-line', d: 'M20 3 V37 M3 20 H37' }), sv('path', { class: 'kp-ro-sweep', d: 'M20 20 L20 3 A17 17 0 0 1 32 8 Z' })];
      opts.forEach((o, i) => { if (!on.has(o.id)) return; const [x, y] = polar(20, 20, i % 2 ? 13 : 7, i * 360 / opts.length + 20); kids.push(sv('circle', { class: 'kp-ro-blip', cx: x, cy: y, r: 2 })); });
      return fig(svgBox(40, 40, 'kp-ro kp-ro-radar', ...kids), null, digits(on.size));
    },
    out(s, ctx) {
      const len = s.options.find(o => o.type === 'slider'), v = len ? ctx.val(len) : 2, on = new Set(onIds(s, ctx));
      const rows = [1, 2, 4, 6, 8][v] || 4, kids = [sv('path', { class: 'kp-ro-line', d: 'M4 2 H30 L36 8 V38 H4 Z', fill: 'none' })];
      if (on.has('out.table')) { for (let r = 0; r <= Math.min(rows, 6); r++) kids.push(sv('line', { class: 'kp-ro-dim', x1: 7, x2: 33, y1: 8 + r * 4.5, y2: 8 + r * 4.5 })); kids.push(sv('line', { class: 'kp-ro-dim', x1: 20, x2: 20, y1: 8, y2: 8 + Math.min(rows, 6) * 4.5 })); }
      else for (let r = 0; r < rows; r++) {
        const y = 8 + r * 3.6, ind = on.has('out.code') ? (r % 3) * 3 : 0, bul = on.has('out.bullets');
        if (bul) kids.push(sv('circle', { class: 'kp-ro-hot', cx: 8, cy: y, r: 1 }));
        const diff = on.has('out.diff') ? (r % 2 ? 'kp-ro-ok' : 'kp-ro-crit') : 'kp-ro-fill';
        kids.push(sv('rect', { class: diff, x: (bul ? 11 : 7) + ind, y: y - 1, width: Math.max(6, (r === rows - 1 ? 14 : 24) - ind - (bul ? 4 : 0)), height: 1.8 }));
      }
      const tags = [on.has('out.report') && '⤓', on.has('out.page') && '▣', on.has('out.en') && 'EN'].filter(Boolean);
      return fig(svgBox(40, 40, 'kp-ro', ...kids), len ? len.steps[v].hu : null, tags.length ? word(tags.join(' ')) : null);
    },
    meth(s, ctx) {
      const opts = switches(s), on = new Set(onIds(s, ctx)), kids = [sv('line', { class: 'kp-ro-line', x1: 4, x2: 96, y1: 20, y2: 20 })];
      const lit = opts.filter(o => on.has(o.id));
      if (lit.length > 1) kids.push(sv('line', { class: 'kp-ro-wire', x1: 4 + 92 * opts.indexOf(lit[0]) / (opts.length - 1), x2: 4 + 92 * opts.indexOf(lit[lit.length - 1]) / (opts.length - 1), y1: 20, y2: 20 }));
      opts.forEach((o, i) => kids.push(sv('circle', { class: on.has(o.id) ? 'kp-ro-hot' : 'kp-ro-dim', cx: 4 + 92 * i / (opts.length - 1), cy: 20, r: on.has(o.id) ? 4 : 2.2 })));
      return fig(svgBox(100, 40, 'kp-ro', ...kids), null, digits(lit.length));
    },
    check(s, ctx) {
      const n = onIds(s, ctx).length, kids = [sv('rect', { class: 'kp-ro-scope', x: 1, y: 1, width: 98, height: 38, rx: 3 })];
      for (let x = 10; x < 100; x += 10) kids.push(sv('line', { class: 'kp-ro-grid', x1: x, x2: x, y1: 2, y2: 38 }));
      kids.push(sv('line', { class: 'kp-ro-grid', x1: 2, x2: 98, y1: 20, y2: 20 }));
      let d = 'M2 20';
      for (let x = 2; x <= 98; x += 2) { let y = 20; for (let k = 1; k <= n; k++) y -= Math.sin(x / (16 / k) + k) * (13 / (k + 0.6)); d += ' L' + x + ' ' + y.toFixed(1); }
      kids.push(sv('path', { class: n ? 'kp-ro-trace' : 'kp-ro-dim', d, fill: 'none' }));
      return fig(svgBox(100, 40, 'kp-ro', ...kids), null, digits(n + '/' + switches(s).length));
    },
    hand(s, ctx) {
      const n = onIds(s, ctx).length, hgt = 8 + n * 4, kids = [];
      let d = 'M6 2 H34 V' + hgt; for (let x = 34; x > 6; x -= 4) d += ' L' + (x - 2) + ' ' + (hgt + 2) + ' L' + (x - 4) + ' ' + hgt; d += ' Z';
      kids.push(sv('path', { class: 'kp-ro-paper', d }));
      for (let i = 0; i < n; i++) kids.push(sv('rect', { class: 'kp-ro-ink', x: 10, y: 6 + i * 4, width: i % 2 ? 14 : 20, height: 1.6 }));
      return fig(svgBox(40, 40, 'kp-ro', ...kids), null, digits(n));
    },
    role(s, ctx) {
      const cur = ctx.pr.pick.single[s.id], o = cur && s.options.find(x => x.id === cur);
      const sock = document.createElement('span'); sock.className = 'kp-ro-socket kp-ro-persona' + (o ? ' lit' : '');
      sock.append(o ? glyph(GLYPH[o.id], null, o.hu) : word('?'));
      return fig(sock, o ? o.hu : 'nincs szerep');
    },
    agents(s, ctx) {
      const on = new Set(onIds(s, ctx)), kids = [sv('line', { class: 'kp-ro-wire', x1: 2, x2: 98, y1: 20, y2: 20 })];
      const forks = on.has('agents.solo') ? 0 : (on.has('agents.parallel') ? 2 : 0) + (on.has('agents.search') ? 1 : 0) + (on.has('agents.review') ? 1 : 0);
      for (let i = 0; i < forks; i++) { const y = i % 2 ? 20 + 7 * Math.ceil((i + 1) / 2) : 20 - 7 * Math.ceil((i + 1) / 2); kids.push(sv('path', { class: 'kp-ro-wire', d: 'M14 20 C24 20 24 ' + y + ' 34 ' + y + ' H70 C80 ' + y + ' 80 20 90 20', fill: 'none' })); }
      if (on.has('agents.worktree')) kids.push(sv('path', { class: 'kp-ro-hot-l', d: 'M40 20 L52 34 H88', fill: 'none' }));
      if (on.has('agents.session')) kids.push(sv('line', { class: 'kp-ro-hot-l', x1: 2, x2: 98, y1: 37, y2: 37 }));
      if (on.has('agents.background')) kids.push(sv('line', { class: 'kp-ro-dash', x1: 2, x2: 98, y1: 4, y2: 4 }));
      kids.push(sv('circle', { class: 'kp-ro-hot', cx: 96, cy: 20, r: 3 }));
      return fig(svgBox(100, 40, 'kp-ro', ...kids), null, digits(on.has('agents.solo') ? 1 : 1 + forks + (on.has('agents.session') ? 1 : 0)));
    },
    model(s, ctx) {
      const sl = s.options.filter(o => o.type === 'slider'), tot = sl.reduce((a, o) => a + ctx.val(o), 0), max = sl.reduce((a, o) => a + o.steps.length - 1, 0) || 1;
      const a = -90 + 180 * tot / max, kids = [sv('path', { class: 'kp-ro-line', d: arc(30, 34, 26, -90, 90), fill: 'none' })];
      kids.push(sv('path', { class: 'kp-ro-band ok', d: arc(30, 34, 22, -90, -30), fill: 'none' }), sv('path', { class: 'kp-ro-band warn', d: arc(30, 34, 22, -30, 40), fill: 'none' }), sv('path', { class: 'kp-ro-band crit', d: arc(30, 34, 22, 40, 90), fill: 'none' }));
      const [x, y] = polar(30, 34, 24, a);
      kids.push(sv('line', { class: 'kp-ro-needle', x1: 30, y1: 34, x2: x, y2: y }), sv('circle', { class: 'kp-ro-fill', cx: 30, cy: 34, r: 3 }));
      return fig(svgBox(60, 40, 'kp-ro', ...kids), null, digits(Math.round(100 * tot / max) + '%'));
    },
    tech(s, ctx) {
      const st = s.options.find(o => o.type === 'slider'), v = st ? ctx.val(st) : 1, n = onIds(s, ctx).length, kids = [];
      if (v === 0) for (let r = 0; r < 6; r++) kids.push(sv('rect', { class: 'kp-ro-fill', x: 4, y: 6 + r * 5, width: r === 5 ? 18 : 32, height: 2 }));
      else if (v === 1) [0, 1].forEach(b => { kids.push(sv('rect', { class: 'kp-ro-hot', x: 4, y: 4 + b * 17, width: 16, height: 3 })); for (let r = 0; r < 2; r++) kids.push(sv('rect', { class: 'kp-ro-fill', x: 4, y: 10 + b * 17 + r * 4, width: 30, height: 2 })); });
      else { kids.push(sv('path', { class: 'kp-ro-hot-l', d: 'M8 8 L3 12 L8 16 M14 8 L19 12 L14 16 M8 26 L3 30 L8 34 M14 26 L19 30 L14 34', fill: 'none' })); for (let r = 0; r < 2; r++) kids.push(sv('rect', { class: 'kp-ro-fill', x: 22, y: 11 + r * 18, width: 14, height: 2 })); }
      return fig(svgBox(40, 40, 'kp-ro', ...kids), null, digits(n));
    },
    att(_s, ctx) {
      const a = ctx.pr.attach || {}, n = ['files', 'media', 'links', 'agents', 'skills', 'plugins'].reduce((x, k) => x + (Array.isArray(a[k]) ? a[k].length : 0), 0);
      const kids = [sv('path', { class: n ? 'kp-ro-hot' : 'kp-ro-line', d: 'M4 14 L20 6 L36 14 V32 L20 38 L4 32 Z', fill: n ? null : 'none' }), sv('path', { class: 'kp-ro-line', d: 'M4 14 L20 22 L36 14 M20 22 V38', fill: 'none' })];
      return fig(svgBox(40, 40, 'kp-ro', ...kids), null, digits(n));
    },
  };
  function fig(pic, caption, num) {
    const f = document.createElement('figure'); f.className = 'kp-readout';
    f.append(pic);
    if (num) f.append(num);
    if (caption) { const c = document.createElement('figcaption'); c.textContent = caption; f.append(c); }
    return f;
  }

  W.VRGKokpitInst = {
    HUE, INST, HOW, GLYPH,
    has: id => !!INST[id],
    body: (sec, ctx) => (INST[sec.id] && BODY[INST[sec.id]] ? BODY[INST[sec.id]](sec, ctx) : null),
    readout: (sec, ctx) => (RO[sec.id] ? RO[sec.id](sec, ctx) : null),
    glyph, digits,
  };
})(typeof window !== 'undefined' ? window : this);
