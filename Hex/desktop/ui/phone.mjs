// phone.mjs: the phone view, a panel on the window's right side. It runs the same feature a second time at a phone's real size, live and
// usable, so desktop and mobile can be made side by side. The frame around it (bars, feature list) is a drawing of the companion app.
import { BARS, DEVICES, GAP, WIDTH, clampWidth, fit, phonePage, screenOf } from './core/phone.mjs';
import { PHONE } from './bridge.mjs';
import { attachDivider } from './client/divider.mjs';
import { el, icon, $ } from './dom.mjs';
import { T } from './text.mjs';

export function createPhone({ app, byId, bridge, call, setSetting, openFeature, glyph }) {
  const P = T.phone, panel = $('#phone'), body = panel.parentElement;
  let shown, want = null, menu = false, chain = Promise.resolve(), stale = 0;   // shown: undefined = nothing built yet
  const state = () => app.settings.phone;
  const save = edit => { const r = setSetting('phone', { ...state(), ...edit }); render(); return r; };

  // ---- the panel
  const act = (label, shape, onclick) => el('button', { type: 'button', title: label, 'aria-label': label, onclick }, icon(shape));
  const device = el('select', { 'aria-label': P.device, title: P.device, onchange: () => save({ device: device.value }) },
    ...Object.entries(DEVICES).map(([id, d]) => el('option', { value: id }, d.name)));
  const mirror = el('button', { type: 'button', class: 'word', title: P.mirrorLong, onclick: () => save(state().mirror ? { mirror: false, feature: want } : { mirror: true }) }, P.mirror);
  const turn = act(P.turn, 'M1 3.5h6v7h-6zM4.5 .5h6v6h-1.5', () => save({ turned: !state().turned }));
  const size = el('p', { class: 'size' });
  const name = el('span', { class: 'name' });
  const home = el('button', { type: 'button', class: 'home', title: P.home, onclick: () => { menu = !menu; render(); } }, 'HEX');
  const screen = el('div', { class: 'screen' }), list = el('div', { class: 'list' });
  const box = el('div', { class: 'box' }, el('div', { class: 'status' }), el('div', { class: 'app' }, home, name), screen, list, el('div', { class: 'gesture' }));
  const room = el('div', { class: 'room' }, box), stage = el('div', { class: 'stage' }, room);
  box.style.gridTemplateRows = `${BARS.status}px ${BARS.app}px minmax(0, 1fr) ${BARS.gesture}px`;
  panel.setAttribute('aria-label', P.title);
  panel.append(el('div', { class: 'head' }, device, el('div', { class: 'acts' }, mirror, turn, act(P.close, 'M1 1l9 9M10 1l-9 9', () => toggle()))), stage, size);
  list.append(...app.features.map(f => el('button', { type: 'button', onclick: () => pick(f.id) }, glyph(f), el('span', {}, f.name))));
  if (!app.features.length) list.append(el('p', {}, T.none));

  function pick(id) { menu = false; if (state().mirror) { openFeature(id); render(); } else save({ feature: id }); }

  // ---- what is on the phone. One change at a time, and the page that leaves saves first.
  function show(id) {
    want = id;
    chain = chain.then(async () => {
      if (shown === want) return;
      if (shown) { await bridge.flush(PHONE); bridge.remove(PHONE); }
      shown = want;
      screen.replaceChildren(...content(byId.get(shown)));
    }).catch(e => console.error(e));
  }
  function content(f) {
    if (!f) return shown ? [el('p', { class: 'note' }, T.gone(shown))] : [];
    const page = phonePage(f);
    if (!page) return [el('p', { class: 'note' }, P.never(f.name))];
    const frame = el('iframe', { title: P.title + ': ' + f.name, name: 'phone', sandbox: 'allow-scripts allow-same-origin' });
    bridge.add(f, frame, PHONE);
    frame.src = 'hex-app://' + f.id + '/' + page;
    return [frame];
  }

  // ---- drawing
  let active = null;                                                // the feature of the active pane
  function render(now = active) {
    if (now !== active) menu = false;
    active = now;
    const s = state(), on = s.open;
    panel.hidden = $('#phone-divider').hidden = !on;
    $('#phone-toggle').setAttribute('aria-pressed', on);
    if (!on) { show(null); return; }
    show(s.mirror ? active : s.feature);

    const gap = app.settings.dividers ? GAP : 1, nav = $('#nav').hidden ? 0 : $('#nav').offsetWidth + gap;
    const most = clampWidth(WIDTH.max, body.clientWidth - nav - gap - 200), width = clampWidth(s.width, most), all = body.clientWidth - gap;
    panel.style.width = width + 'px';
    $('#phone-divider').style.width = gap + 'px';
    divider.set({ on: app.settings.dividers, value: all - width, min: all - most, max: all - WIDTH.min });

    const d = screenOf(s), scale = fit(d, stage.clientWidth - 24, stage.clientHeight - 24);
    for (const [node, k] of [[box, 1], [room, scale]]) { node.style.width = d.w * k + 'px'; node.style.height = d.h * k + 'px'; }
    box.style.transform = `scale(${scale})`;
    size.textContent = `${d.w} × ${d.h} · ${Math.round(scale * 100)}%`;
    device.value = s.device;
    mirror.setAttribute('aria-pressed', s.mirror); turn.setAttribute('aria-pressed', s.turned);
    const f = byId.get(want);
    list.hidden = !(menu || !want);
    name.textContent = list.hidden ? (f ? f.name : want) : P.home;
  }
  const divider = attachDivider($('#phone-divider'), {
    label: P.title,
    onMove: px => { app.settings.phone = { ...state(), width: clampWidth(body.clientWidth - (app.settings.dividers ? GAP : 1) - px) }; render(); },
    onDone: () => save({}),
  });

  // Opening makes the window wider, so the work area keeps its size; closing gives back what was taken.
  let busy = false;
  async function toggle() {
    if (busy) return;
    busy = true;
    try {
      const s = state();
      if (s.open) {
        await save({ open: false, grew: 0 });
        await chain;                                               // the phone's page has saved
        if (s.grew) await call('window.grow', -s.grew);
      } else {
        const r = await call('window.grow', s.width + GAP);
        await save({ open: true, grew: r.ok ? r.value : 0 });
      }
    } finally { busy = false; }
  }

  new ResizeObserver(() => { if (state().open) render(); }).observe(stage);
  return {
    render, toggle,
    settled: () => chain,
    // the desktop copy saved something this page does not listen to: load the page again, once the typing stops
    reload() {
      clearTimeout(stale);
      stale = setTimeout(() => { const f = screen.querySelector('iframe'); if (f) f.src = f.getAttribute('src'); }, 700);
    },
  };
}
