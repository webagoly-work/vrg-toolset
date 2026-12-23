// Levél, the web renderer (no framework). Needs ../format.js loaded first.
//   const card = VrgCard.mount(host, json, { crt, side, keys, animate, onClose })
//   card.flip() · card.setCrt(bool) · card.side() · card.destroy()
// Card text only ever goes in through textContent: a card is data from someone else.
'use strict';
(function () {
  const FOOTER_FLIP = 'enter to turn back · esc to close';
  const FOOTER_ONE = 'esc to close';

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };

  function face(side, name) {
    const f = el('div', 'vc-face vc-' + name);
    const body = el('div', 'vc-body');
    for (const line of side.lines) body.append(el('p', line ? 'vc-line' : 'vc-gap', line));
    for (const l of side.links || []) {
      const p = el('p', 'vc-link');
      const a = el('a', '', l.text);
      a.href = l.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = l.url;
      p.append(a); body.append(p);
    }
    f.append(body);
    return f;
  }

  function mount(host, input, o = {}) {
    const F = window.VrgCardFormat;
    const r = typeof input === 'string' ? F.parse(input) : (v => ({ ...v, card: input }))(F.validate(input));
    host.textContent = '';
    if (!r.ok) {
      const bad = el('div', 'vc-error', 'Not a valid card: ' + r.errors.join(' · '));
      bad.setAttribute('role', 'alert');
      host.append(bad);
      return null;
    }
    const card = r.card;
    const root = el('article', 'vc-root');
    root.style.setProperty('--vc-card-accent', card.accent);
    root.setAttribute('aria-label', 'Card from ' + card.from + ' to ' + card.to + ', ' + card.date);

    const screen = el('div', 'vc-screen');
    const flipper = el('div', 'vc-flipper');
    const faces = { front: face(card.front, 'front') };
    if (card.back) faces.back = face(card.back, 'back');
    for (const k of Object.keys(faces)) flipper.append(faces[k]);
    screen.append(flipper);

    const footer = el('button', 'vc-footer', card.back ? FOOTER_FLIP : FOOTER_ONE);
    footer.type = 'button';
    root.append(screen, footer);

    let side = 'front';
    const paint = () => {
      root.classList.toggle('vc-flipped', side === 'back');
      for (const [k, f] of Object.entries(faces)) { f.inert = k !== side; f.setAttribute('aria-hidden', String(k !== side)); }
    };
    const flip = () => { if (!card.back) return side; side = side === 'front' ? 'back' : 'front'; paint(); return side; };
    const setCrt = on => root.classList.toggle('vrg-crt', !!on);
    const close = () => { if (o.onClose) o.onClose(); };
    footer.addEventListener('click', () => (card.back ? flip() : close()));

    const onKey = e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      // Enter on a focused link or button does what that control does
      if (e.key === 'Enter' && !(e.target.closest && e.target.closest('a,button,input,select'))) { e.preventDefault(); flip(); }
    };
    if (o.keys !== false) document.addEventListener('keydown', onKey);

    if (o.side === 'back' && card.back) side = 'back';
    setCrt(o.crt === undefined || o.crt === null ? card.style === 'crt' : o.crt);
    if (o.animate !== false) root.classList.add('vc-on');
    paint();
    host.append(root);
    return { flip, setCrt, side: () => side, root, destroy: () => { document.removeEventListener('keydown', onKey); root.remove(); } };
  }

  window.VrgCard = { mount, FOOTER_FLIP, FOOTER_ONE };
})();
