// VRG Tablet — boot: settings, pages, the Desktop face, the last state, keys, the clock, server probes.
applySettings();
buildPages();
desk.init();
$('face-desk').classList.add('asleep');
document.querySelectorAll('[data-flip]').forEach(b => b.addEventListener('click', () => flip()));
document.querySelectorAll('[data-go]').forEach(b => { if (!b.closest('#pnav')) b.addEventListener('click', () => goPage(b.dataset.go)); });

// the running chip in the top bar
on('run', () => { const c = $('runchip'); c.querySelector('b').textContent = String(RUN.size); c.classList.toggle('run', RUN.size > 0); autosave(); });
on('settings', autosave); on('pins', autosave);

// the last state: the autosave, if there is one (a broken one is dropped, never fatal)
const last = SET.autosave ? LS.get('autosave') : null;
if (last) { try { restore(last); } catch (e) { LS.set('autosave', null); } }
const want = location.hash.slice(1);
// the page is jumped to, not scrolled: the first WebGL frame can hold the main thread long enough to stall a smooth scroll
goPage(D.pages.some(p => p.id === want) ? want : (last?.tablet?.page || 'hq'), { instant: true, keepFace: true });

// keys: F flip · Space radial · 1–9, 0 pages · Esc closes overlays
document.addEventListener('keydown', e => {
  if (e.target.closest('input, textarea, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (!$('radial').hidden) closeRadial(); else campus && campus.select(null); return; }
  if (e.key === 'f' || e.key === 'F') { flip(); e.preventDefault(); return; }
  if (e.key === ' ' && !isFlipped()) { $('radial').hidden ? openRadial() : closeRadial(); e.preventDefault(); return; }
  if (/^[0-9]$/.test(e.key) && !isFlipped()) { const i = e.key === '0' ? 9 : +e.key - 1; const p = D.pages[i]; if (p) goPage(p.id); }
});
const tick = () => { const d = new Date(); $('clock').textContent = pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
tick(); setInterval(tick, 15000);
probeServers(); setInterval(() => { if (!document.hidden) probeServers(); }, 20000);
window.addEventListener('beforeunload', () => { if (SET.autosave) LS.set('autosave', snapshot('autosave')); });
