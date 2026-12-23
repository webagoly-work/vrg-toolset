// The drop folder as a list; read again whenever the window gets the focus.
'use strict';
(() => {
  const list = document.getElementById('list'), where = document.getElementById('where');
  const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  async function load() {
    const r = await window.levelezo.list();
    if (!r) return;
    where.textContent = r.cards.length ? r.dir : 'Még nincs levél. Tegyél egy .card.json fájlt ide: ' + r.dir;
    list.textContent = '';
    for (const c of r.cards) {
      const li = el('li', ''), b = el('button', c.ok ? 'row' : 'row bad');
      b.type = 'button';
      if (c.ok) {
        b.style.setProperty('--accent', c.accent);
        b.append(el('strong', '', c.title), el('span', '', c.from + ' → ' + c.to + ' · ' + c.date));
      } else b.append(el('strong', '', c.name), el('span', '', c.error));
      b.addEventListener('click', () => window.levelezo.open(c.name));
      li.append(b);
      list.append(li);
    }
  }
  window.addEventListener('focus', load);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') window.close(); });
  load();
})();
