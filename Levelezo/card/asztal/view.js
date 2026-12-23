// One card in its own window: Enter turns it over, c switches the tube effect, Esc closes.
'use strict';
(async () => {
  const host = document.getElementById('card');
  const r = await window.levelezo.card();
  if (!r || !r.ok) {
    const p = document.createElement('p');
    p.className = 'vc-error';
    p.setAttribute('role', 'alert');
    p.textContent = 'Nem érvényes levél: ' + ((r && r.errors) || ['nincs fájl']).join(' · ');
    host.append(p);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') window.close(); });
    return;
  }
  let crt = r.card.style === 'crt';
  const card = window.VrgCard.mount(host, r.card, { crt, onClose: () => window.close() });
  document.addEventListener('keydown', e => {
    if (e.key === 'c' && !e.ctrlKey && !e.altKey && !e.metaKey) card.setCrt(crt = !crt);
  });
})();
