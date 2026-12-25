// setup.js — the Kulcstartó setup page (PLAN-USB K-3). Everything secret stays in this tab's memory:
// no localStorage, no sessionStorage, no cookies. The server only ever receives the encrypted KDBX bytes.
(function () {
  'use strict';
  const M = window.VrgKeyringModel, T = window.VrgKeyringTokens, F = window.VrgUsbFormats, K = window.kdbxweb;
  const $ = id => document.getElementById(id);
  const IDLE_LOCK_MS = 10 * 60 * 1000;

  const state = { db: null, profile: null, presets: {}, editing: null, server: { vault: false }, idle: null };

  const KIND_LABEL = { login: 'belépés', 'login-via': 'belépés ezen át', 'git-token': 'git token', 'api-token': 'token' };
  const BEH_LABEL = { auto: 'auto', pin: 'PIN', manual: 'kézi' };

  function say(text, isError) { const m = $('msg'); m.textContent = text || ''; m.className = isError ? 'error' : ''; }
  function fail(e) { say(e && e.message ? e.message : String(e), true); }

  async function boot() {
    if (!K || !window.hashwasm) {
      say('Hiányzik a kdbxweb vagy a hash-wasm. Futtasd: node tools/fetch-vendor.js kdbxweb hash-wasm', true);
      document.querySelectorAll('button').forEach(b => { b.disabled = true; });
      return;
    }
    M.wireArgon2(K, window.hashwasm);
    const pr = F.readProfile(await (await fetch('/profile.json')).text());
    if (!pr.ok) { say('A profil hibás: ' + pr.errors.join('; '), true); return; }
    state.profile = pr.value;
    for (const p of pr.value.presets) state.presets[p.id] = p;
    $('preset').innerHTML = '';
    for (const p of pr.value.presets) $('preset').add(new Option(p.title, p.id));
    try { state.server = await (await fetch('/api/info')).json(); } catch (e) { state.server = { vault: false }; }
    $('btn-open-stick').hidden = !(state.server.vault && state.server.vaultExists);
    $('btn-save-stick').hidden = !state.server.vault;
    wire();
  }

  // ---- vault open / create / lock ------------------------------------------------------------------------
  async function opened(db, how) {
    state.db = db;
    for (const id of ['new-pass', 'new-pass2', 'new-pin', 'new-pin2', 'open-pass']) $(id).value = '';
    $('open-file').value = '';
    const d = M.describeVault(db);
    $('vault-state').textContent = 'Megnyitva (' + how + ').';
    $('vault-info').textContent = 'KDBX ' + d.version + ' · ' + d.kdf + ' · ' + d.cipher + (d.hasStickPin ? ' · stick PIN beállítva' : ' · NINCS stick PIN');
    $('entries').hidden = false; $('save').hidden = false; $('vault-forms').hidden = true;
    render(); touch();
  }

  async function create(ev) {
    ev.preventDefault();
    try {
      const p1 = $('new-pass').value, p2 = $('new-pass2').value, n1 = $('new-pin').value, n2 = $('new-pin2').value;
      if (p1 !== p2) throw new Error('A két jelmondat nem egyezik.');
      if (p1.length < 12) throw new Error('A mesterjelmondat legalább 12 karakter.');
      if (!/^\d{4}$/.test(n1)) throw new Error('A PIN 4 számjegy.');
      if (n1 !== n2) throw new Error('A két PIN nem egyezik.');
      say('Trezor készül…');
      await opened(await M.createVault(K, p1, n1), 'új');
      say('Az új trezor kész. Mentsd el, mielőtt bezárod a lapot.');
    } catch (e) { fail(e); }
  }

  async function openBytes(bytes, how) {
    const pass = $('open-pass').value;
    if (!pass) throw new Error('Add meg a mesterjelmondatot.');
    say('Megnyitás…');
    try { await opened(await M.openVault(K, bytes, pass), how); say(''); }
    catch (e) { throw new Error(e && e.code === 'InvalidKey' ? 'Rossz jelmondat (vagy nem ez a trezor).' : 'Nem nyílt meg: ' + (e.message || e)); }
  }

  async function openFile(ev) {
    ev.preventDefault();
    try {
      const f = $('open-file').files[0];
      if (!f) throw new Error('Válassz egy .kdbx fájlt.');
      await openBytes(await f.arrayBuffer(), f.name);
    } catch (e) { fail(e); }
  }

  async function openStick() {
    try {
      const r = await fetch('/api/vault');
      if (!r.ok) throw new Error('A stick trezorja nem olvasható (' + r.status + ').');
      await openBytes(await r.arrayBuffer(), state.server.vaultName);
    } catch (e) { fail(e); }
  }

  function lock(reason) {
    state.db = null; state.editing = null;
    clearEditor();
    $('entries').hidden = true; $('editor').hidden = true; $('save').hidden = true; $('vault-forms').hidden = false;
    $('entry-list').tBodies[0].innerHTML = '';
    $('vault-state').textContent = 'Nincs megnyitott trezor.';
    say(reason || 'Lezárva.');
  }

  function touch() {
    clearTimeout(state.idle);
    if (state.db) state.idle = setTimeout(() => lock('Lezárva 10 perc tétlenség után.'), IDLE_LOCK_MS);
  }

  // ---- list ------------------------------------------------------------------------------------------------
  function badge(text, cls) { const s = document.createElement('span'); s.className = 'badge ' + cls; s.textContent = text; return s; }

  function render() {
    const tb = $('entry-list').tBodies[0];
    tb.innerHTML = '';
    const list = M.listEntries(state.db);
    $('empty').hidden = list.length > 0;
    const warnDays = state.profile.defaults.expiryWarnDays;
    for (const m of list) {
      const tr = tb.insertRow();
      tr.dataset.id = m.id;
      tr.insertCell().textContent = m.title;
      tr.insertCell().textContent = KIND_LABEL[m.kind] || m.kind;
      tr.insertCell().textContent = m.kind === 'login-via' ? '→ ' + ((state.presets[m.via] || {}).title || m.via) : m.username;
      tr.insertCell().appendChild(badge(BEH_LABEL[m.behaviour] + (m.ownPin ? ' ★' : ''), 'b-' + m.behaviour));
      const c = tr.insertCell();
      if (m.token) {
        const st = T.expiryStatus(m.token.expires, new Date(), warnDays), n = T.daysLeft(m.token.expires, new Date());
        c.appendChild(badge(st === 'expired' ? 'lejárt' : n + ' nap', 'exp-' + st));
      }
      tr.addEventListener('click', () => edit(m.id));
    }
  }

  // ---- editor ----------------------------------------------------------------------------------------------
  function clearEditor() {
    $('form-entry').reset();
    $('t-host').value = 'github.com';
    $('try-result').textContent = '';
  }

  function showEditor(m, preset) {
    clearEditor();
    state.editing = m;
    const kind = m.kind;
    $('editor-title').textContent = m.id ? 'Bejegyzés: ' + m.title : 'Új bejegyzés: ' + preset.title;
    $('preset-note').textContent = preset.note || '';
    $('e-title').value = m.title; $('e-url').value = m.url || ''; $('e-user').value = m.username || '';
    $('e-pass').value = m.password || ''; $('e-totp').value = m.totpSecret || ''; $('e-notes').value = m.notes || '';
    $('e-user-label').textContent = (preset.username && preset.username.label) || 'Felhasználónév';
    $('e-pass-label').textContent = kind === 'git-token' || kind === 'api-token' ? 'Token' : 'Jelszó';
    $('l-user').hidden = kind === 'login-via' || kind === 'api-token';
    $('l-pass').hidden = kind === 'login-via';
    $('l-totp').hidden = !preset.totp && !m.totpSecret;
    $('l-via').hidden = kind !== 'login-via';
    if (kind === 'login-via') {
      $('e-via').innerHTML = '';
      for (const p of state.profile.presets.filter(p => p.kind === 'login')) $('e-via').add(new Option(p.title, p.id));
      $('e-via').value = m.via || preset.via || 'google';
    }
    $('f-token').hidden = kind !== 'git-token';
    if (m.token) {
      $('t-name').value = m.token.name; $('t-host').value = m.token.host; $('t-repos').value = m.token.repos.join(', ');
      $('t-expires').value = m.token.expires;
    }
    expiryNote();
    document.querySelector('input[name=behaviour][value=' + m.behaviour + ']').checked = true;
    $('e-ownpin').checked = !!m.ownPin; $('l-newpin').hidden = !m.ownPin;
    $('btn-delete-entry').hidden = !m.id;
    $('editor').hidden = false;
    $('e-title').focus();
  }

  function expiryNote() {
    const v = $('t-expires').value;
    const st = T.expiryStatus(v, new Date(), state.profile.defaults.expiryWarnDays), n = T.daysLeft(v, new Date());
    $('t-expiry-note').textContent = st === 'none' ? 'A finomhangolt tokenek mindig lejárnak: add meg a dátumot.'
      : st === 'expired' ? 'Ez a token már lejárt.' : st === 'warn' ? 'Figyelem: ' + n + ' nap múlva lejár.' : n + ' nap van hátra.';
  }

  function add() {
    const p = state.presets[$('preset').value];
    showEditor({ id: null, kind: p.kind, preset: p.id, title: p.id === 'custom' ? '' : p.title, url: p.url || '', username: '', password: '',
      totpSecret: '', notes: '', behaviour: p.behaviour || state.profile.defaults.behaviour, via: p.via || '', ownPin: false,
      token: p.kind === 'git-token' ? { name: '', host: 'github.com', repos: [], expires: '' } : null }, p);
  }

  function edit(id) {
    const m = M.listEntries(state.db).find(x => x.id === id);
    if (m) showEditor(m, state.presets[m.preset] || state.presets.custom);
    touch();
  }

  function readEditor() {
    const m = state.editing;
    const ownPin = $('e-ownpin').checked;
    // A token's title carries its name, so the tokens stay apart in KeePassXC's list too.
    let title = $('e-title').value;
    const preset = state.presets[m.preset];
    if (m.kind === 'git-token' && preset && title.trim() === preset.title && $('t-name').value.trim()) title = preset.title + ' · ' + $('t-name').value.trim();
    return {
      id: m.id, kind: m.kind, preset: m.preset,
      title, url: $('e-url').value.trim(), username: $('e-user').value.trim(), password: $('e-pass').value,
      totpSecret: $('e-totp').value, notes: $('e-notes').value, via: $('e-via').value,
      behaviour: (document.querySelector('input[name=behaviour]:checked') || {}).value,
      newPin: ownPin ? $('e-newpin').value : '', clearPin: !ownPin && m.ownPin,
      token: m.kind === 'git-token' ? { name: $('t-name').value, host: $('t-host').value.trim(), repos: T.parseRepos($('t-repos').value), expires: $('t-expires').value } : null
    };
  }

  async function saveEntry(ev) {
    ev.preventDefault();
    try {
      const m = readEditor();
      if ($('e-ownpin').checked && !state.editing.ownPin && !m.newPin) throw new Error('Add meg a saját PIN-t, vagy vedd ki a pipát.');
      const errs = M.validate(m);
      if (errs.length) throw new Error(errs.join('; '));
      await M.saveEntry(K, state.db, m);
      $('editor').hidden = true; clearEditor(); state.editing = null;
      render(); touch();
      say('Bejegyzés mentve a megnyitott trezorba. A stickre / fájlba a Mentés gomb írja.');
    } catch (e) { fail(e); }
  }

  function removeEntry() {
    if (!state.editing || !state.editing.id) return;
    M.removeEntry(state.db, state.editing.id);
    $('editor').hidden = true; clearEditor(); state.editing = null; render();
    say('Bejegyzés a Lomtárba került (KeePassXC-ben visszaállítható).');
  }

  async function tryPin() {
    if (!state.editing || !state.editing.id) { $('try-result').textContent = 'Előbb mentsd a bejegyzést.'; return; }
    const ok = await M.checkEntryPin(state.db, state.editing.id, $('try-pin').value);
    $('try-pin').value = '';
    $('try-result').textContent = ok ? 'jó PIN' : 'rossz PIN';
    $('try-result').className = ok ? 'good' : 'bad';
  }

  // ---- save ------------------------------------------------------------------------------------------------
  async function bytes() { return new Uint8Array(await state.db.save()); }

  async function saveStick() {
    try {
      const r = await fetch('/api/vault', { method: 'PUT', headers: { 'X-Kulcstarto': '1', 'Content-Type': 'application/octet-stream' }, body: await bytes() });
      if (!r.ok) throw new Error('A mentés nem sikerült: ' + r.status + ' ' + await r.text());
      say('Mentve a stickre (' + state.server.vaultName + '; az előző változat .bak néven megmaradt).');
      $('btn-open-stick').hidden = false; state.server.vaultExists = true;
    } catch (e) { fail(e); }
  }

  async function download() {
    try {
      const url = URL.createObjectURL(new Blob([await bytes()], { type: 'application/octet-stream' }));
      const a = document.createElement('a'); a.href = url; a.download = 'kulcstarto.kdbx';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { fail(e); }
  }

  function wire() {
    $('form-create').addEventListener('submit', create);
    $('form-open').addEventListener('submit', openFile);
    $('btn-open-stick').addEventListener('click', openStick);
    $('btn-add').addEventListener('click', add);
    $('form-entry').addEventListener('submit', saveEntry);
    $('btn-cancel').addEventListener('click', () => { $('editor').hidden = true; clearEditor(); state.editing = null; });
    $('btn-delete-entry').addEventListener('click', removeEntry);
    $('btn-try-pin').addEventListener('click', tryPin);
    $('e-ownpin').addEventListener('change', () => { $('l-newpin').hidden = !$('e-ownpin').checked; });
    $('t-expires').addEventListener('input', expiryNote);
    $('btn-save-stick').addEventListener('click', saveStick);
    $('btn-download').addEventListener('click', download);
    $('btn-lock').addEventListener('click', () => lock());
    for (const ev of ['keydown', 'pointerdown']) document.addEventListener(ev, touch, { passive: true });
  }

  boot().catch(fail);
})();
