// Kézjel teszter · Beállítások (WP M76): the settings drawn from the registry (core.js), the module switches,
// export / import (vrg-kezjel-tester-settings v1), the phone-overlay preview (K6: sleep, wake, pause, the corner
// badge) and the bindings (event pattern -> action), which flash on the stage when they match.
{
  'use strict';
  const A = window.__kezjelTester, { T, mods, bus, C } = A, $ = (id) => document.getElementById(id), esc = A.esc;
  const cfg = A.cfg;
  const SET_FORMAT = 'vrg-kezjel-tester-settings';
  const fmt = (v, s) => { const st = s.step || 1, dp = st >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(st) - 1e-9)); return Number(v).toFixed(dp); };

  // ---------------- the phone overlay preview (K6) ----------------
  T.def('wake.hold', { group: 'Átfedés', label: 'Ébresztés: tenyér tartása', def: 800, min: 300, max: 2500, step: 50, unit: 'ms' });
  T.def('wake.sleep', { group: 'Átfedés', label: 'Elalvás kéz nélkül', def: 10000, min: 2000, max: 60000, step: 500, unit: 'ms' });
  T.def('wake.pause', { group: 'Átfedés', label: 'Szünet: ököl tartása', def: 700, min: 300, max: 2500, step: 50, unit: 'ms' });
  const wake = { state: 'alszik', since: 0, prog: 0, lostAt: 0, fistAt: 0, palmAt: 0 };
  if (!cfg().wake) cfg().wake = { on: false, corner: 'tr' };
  const wset = (st, t) => { if (wake.state !== st) { wake.state = st; wake.since = t; bus.emit('wake:' + { alszik: 'off', aktív: 'on', szünet: 'pause' }[st]); } };
  A.HOOKS.blockers.push(() => cfg().wake.on && wake.state !== 'aktív');
  A.HOOKS.frame.push(({ hand, t, label }) => {
    const w = cfg().wake; if (!w.on) return;
    const palm = hand && label === 'OPEN' && A.orientOf(hand) === 'cam';
    if (hand) wake.lostAt = 0; else if (!wake.lostAt) wake.lostAt = t;
    if (wake.state === 'alszik' || wake.state === 'szünet') {
      if (palm) { if (!wake.palmAt) wake.palmAt = t; wake.prog = A.clamp((t - wake.palmAt) / T.v('wake.hold'), 0, 1); if (wake.prog >= 1) { wset('aktív', t); wake.palmAt = 0; wake.prog = 0; } }
      else { wake.palmAt = 0; wake.prog = 0; }
      if (wake.state === 'szünet' && wake.lostAt && t - wake.lostAt > T.v('wake.sleep')) wset('alszik', t);
    } else {
      if (wake.lostAt && t - wake.lostAt > T.v('wake.sleep')) wset('alszik', t);
      if (hand && label === 'FIST') { if (!wake.fistAt) wake.fistAt = t; if (t - wake.fistAt > T.v('wake.pause')) { wset('szünet', t); wake.fistAt = 0; } } else wake.fistAt = 0;
    }
  });
  const WINK = { alszik: '#3a3a38', aktív: '#9fc8a6', szünet: '#d6c28f' };
  A.HOOKS.draw.push((g, px, d, t) => {
    const w = cfg().wake, b = $('wakeBadge');
    if (!w.on) { if (!b.hidden) b.hidden = true; return; }
    b.hidden = false; b.className = w.corner;
    if (wake.state !== 'aktív') document.documentElement.style.setProperty('--lamp', '#2a2a28');   // asleep: the border is off
    const ring = wake.prog > 0 ? `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="none" stroke="#f2f2ef" stroke-width="2" stroke-dasharray="${(188.5 * wake.prog).toFixed(1)} 189"/></svg>` : '';
    const key = wake.state + Math.round(wake.prog * 20);
    if (b.dataset.k !== key) { b.dataset.k = key; b.style.borderColor = WINK[wake.state]; b.style.color = WINK[wake.state]; b.innerHTML = `${ring}<span>${wake.prog > 0 ? 'ébred' : wake.state}</span>`; }
    void g; void px; void d; void t;
  });

  // ---------------- bindings: event pattern -> action ----------------
  const BIND_DEFAULT = [
    ['click:p3d', 'Bal kattintás'], ['pinch:pm', 'Jobb kattintás'], ['pinch:p3', 'Középső gomb'], ['snap:*', 'Lejátszás / szünet'],
    ['row:5', 'Asztal mutatása'], ['row:4', 'Ablakváltó'], ['combo:*', '(a kombó menüpontja)'], ['shape:Kör', 'Frissítés'],
    ['shape:Háromszög', 'Kapu megnyitása'], ['shape:Kereszt (X)', 'Bezárás'], ['shape:Pipa', 'Jóváhagyás'], ['knob:turn*', 'Hangerő'],
    ['sidebar:open', 'Oldalsáv be'], ['sidebar:closed', 'Oldalsáv ki'], ['mr:throw*', 'Elem félredobása'], ['mr:push', 'Közelebb (nagyítás)'],
    ['mr:pull', 'Távolabb'], ['mr:halt', 'Állj / szünet'], ['mr:pistol', 'Kijelölés'], ['mr:zoom*', 'Nagyítás'], ['mr:frame', 'Kivágás'], ['mr:scrub*', 'Léptetés az idővonalon'],
    ['motion:Söprés jobbra', 'Következő oldal'], ['motion:Söprés balra', 'Előző oldal'],
  ].map(([on, act]) => ({ on, act }));
  if (!Array.isArray(cfg().bind)) cfg().bind = BIND_DEFAULT.map((b) => Object.assign({}, b));
  let toastUntil = 0;
  bus.on((e) => {
    if (e.key.startsWith('sys:') || e.key.startsWith('pose:') || e.key.startsWith('att:')) return;
    const b = cfg().bind.find((x) => x.on && C.match(x.on, e.key)); if (!b) return;
    const act = b.act === '(a kombó menüpontja)' && e.detail && e.detail.item ? e.detail.item : b.act;
    const el = $('toast'); el.hidden = false; el.innerHTML = `<small>${esc(e.key)}</small>→ ${esc(act)}`; toastUntil = performance.now() + 1400;
  });
  setInterval(() => { if (toastUntil && performance.now() > toastUntil) { $('toast').hidden = true; toastUntil = 0; } }, 200);

  // ---------------- rendering ----------------
  function renderMods() {
    $('setMods').innerHTML = mods.schema().map((m) => `<label class="strip${mods.on(m.id) ? ' on' : ''}" style="grid-template-columns:22px minmax(0,1fr) auto">
      <input type="checkbox" data-mod="${m.id}"${mods.on(m.id) ? ' checked' : ''}><span><b>${esc(m.label)}</b><small>${esc(m.desc || '')}</small></span><span class="tag">${esc(m.group || '')}</span></label>`).join('');
  }
  function renderT() {
    const groups = {}; for (const s of T.schema()) (groups[s.group] = groups[s.group] || []).push(s);
    const u = T.user();
    $('setT').innerHTML = Object.keys(groups).map((g) => `<h3 style="margin-top:10px">${esc(g)}</h3>` + groups[g].map((s) => {
      const v = T.v(s.key), cls = T.overridden(s.key) ? ' ov' : s.key in u ? ' ch' : '';
      return `<div class="trow${cls}"><span>${esc(s.label)}<small>${esc(s.key)} · alap ${fmt(s.def, s)}${s.unit ? ' ' + esc(s.unit) : ''}</small></span>
        <input type="range" data-t="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${v}"><span class="v" id="tv-${s.key.replace(/\W/g, '_')}">${fmt(v, s)}</span>
        <button class="x" data-trst="${s.key}" title="alapra">×</button></div>`;
    }).join('')).join('');
  }
  function renderBind() {
    $('setBind').innerHTML = cfg().bind.map((b, i) => `<div class="row" style="margin:3px 0"><input type="text" data-bon="${i}" value="${esc(b.on)}" style="width:140px">
      <input type="text" data-bact="${i}" value="${esc(b.act)}" style="width:170px"><button class="x" data-bdel="${i}">×</button></div>`).join('');
  }
  let busAt = 0;
  bus.on(() => { const n = performance.now(); if (n - busAt < 250 || !$('p-set').classList.contains('on')) return; busAt = n; renderBus(); });
  function renderBus() {
    const L = bus.log().filter((e) => !e.key.startsWith('sys:')).slice(-14).reverse();
    $('busLog').innerHTML = L.map((e) => `<tr><td class="n">${(e.t / 1000).toFixed(1)}</td><td><b>${esc(e.key)}</b></td><td style="color:var(--faint)">${esc(e.detail ? JSON.stringify(e.detail).slice(0, 60) : '')}</td></tr>`).join('');
  }
  function renderWake() { $('wOn').checked = !!cfg().wake.on; $('wCorner').value = cfg().wake.corner; $('wState').textContent = cfg().wake.on ? `most: ${wake.state}` : ''; }
  function renderAll() { renderMods(); renderT(); renderBind(); renderWake(); renderBus(); }
  bus.on((e) => { if (e.key === 'sys:packs' && $('p-set').classList.contains('on')) { renderMods(); renderT(); } if (e.key.startsWith('wake:')) renderWake(); });

  // ---------------- events ----------------
  document.addEventListener('change', (e) => {
    const m = e.target.dataset && e.target.dataset.mod;
    if (m) { mods.set(m, e.target.checked); renderMods(); }
    const bo = e.target.dataset && e.target.dataset.bon, ba = e.target.dataset && e.target.dataset.bact;
    if (bo != null) { cfg().bind[+bo].on = e.target.value.trim(); A.save(); }
    if (ba != null) { cfg().bind[+ba].act = e.target.value.trim(); A.save(); }
  });
  document.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.t; if (!k) return;
    T.set(k, e.target.value); const s = T.schema().find((x) => x.key === k);
    const v = $('tv-' + k.replace(/\W/g, '_')); if (v) v.textContent = fmt(T.v(k), s);
    e.target.closest('.trow').classList.add('ch');
  });
  document.addEventListener('click', (e) => {
    const r = e.target.closest('[data-trst]'); if (r) { T.reset(r.dataset.trst); renderT(); return; }
    const bd = e.target.closest('[data-bdel]'); if (bd) { cfg().bind.splice(+bd.dataset.bdel, 1); A.save(); renderBind(); }
  });
  $('bBindAdd').addEventListener('click', () => { cfg().bind.push({ on: '', act: '' }); A.save(); renderBind(); });
  $('bBindRst').addEventListener('click', () => { cfg().bind = BIND_DEFAULT.map((b) => Object.assign({}, b)); A.save(); renderBind(); });
  $('wOn').addEventListener('change', () => { cfg().wake.on = $('wOn').checked; wake.state = 'alszik'; A.save(); renderWake(); });
  $('wCorner').addEventListener('change', () => { cfg().wake.corner = $('wCorner').value; A.save(); });
  $('bSetRst').addEventListener('click', () => { T.reset(); renderT(); });
  // export / import: thresholds, switches and everything learnt (poses, shapes, motions, calibration)
  const download = (name, obj) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(obj instanceof Blob ? obj : new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  A.download = download; A.stamp = stamp;
  function exportSettings() {
    const c = Object.assign({}, cfg()); delete c.results; delete c.packHist; delete c.packs;
    return { format: SET_FORMAT, version: 1, at: new Date().toISOString(), T: T.user(), effective: T.snapshot(), mods: mods.snapshot(), cfg: c };
  }
  $('bSetExp').addEventListener('click', () => download(`kezjel-beallitasok-${stamp()}.json`, exportSettings()));
  $('bSetImp').addEventListener('click', () => $('fSet').click());
  $('fSet').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const o = JSON.parse(await f.text());
      if (o.format !== SET_FORMAT) throw new Error(`ismeretlen formátum: ${o.format || '—'} (${SET_FORMAT} kell)`);
      if (o.version > 1) throw new Error(`újabb változat (${o.version}); ez a teszter az 1-est ismeri`);
      T.loadUser(o.T); mods.loadUser(o.mods);
      if (o.cfg) { const keep = { results: cfg().results, packHist: cfg().packHist, packs: cfg().packs }; Object.assign(cfg(), o.cfg, keep); }
      A.save(); A.renderStatic(); renderAll(); $('wState').textContent = 'betöltve';
    } catch (err) { $('wState').textContent = 'nem tölthető be: ' + err.message; }
  });
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => { if (b.dataset.tab === 'set') renderAll(); }));
  A.settings = { renderAll, exportSettings, wake };
  renderAll();
}
