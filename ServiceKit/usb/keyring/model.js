// model.js — the Kulcstartó vault model on top of kdbxweb (KDBX 4). Browser and Node.
//
// The vault is a plain KDBX 4 file, so a stock KeePassXC opens it (PLAN-USB §5, DV P6). Everything that is ours
// lives in each entry's custom fields under the "VRG." prefix, which KeePassXC keeps untouched:
//
//   VRG.Kind       login | login-via | git-token | api-token | settings
//   VRG.Preset     the profile preset id (microsoft, google, github, github-token, claude, ...)
//   VRG.Behaviour  auto | pin | manual         (default pin)
//   VRG.Via        for login-via: the preset id it signs in through (claude -> google)
//   VRG.TokenName / VRG.Repos / VRG.Expires / VRG.Host   for git tokens (repos comma separated, YYYY-MM-DD)
//   VRG.PinHash    (protected) an entry's own PIN, when it has one; the stick PIN sits on the settings entry
//   otp            (protected) KeePassXC's own TOTP field: an otpauth:// URI, so KeePassXC makes the codes
//
// No crypto is written here: the vault is kdbxweb's (Argon2id via hash-wasm, ChaCha20), the PIN check value is
// the platform's PBKDF2 (WebCrypto), and it is stored inside the encrypted vault, never beside it.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VrgKeyringModel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PREFIX = 'VRG.';
  const GROUPS = { login: 'Bejelentkezesek', 'login-via': 'Bejelentkezesek', 'git-token': 'Git tokenek', 'api-token': 'Tokenek' };
  const SETTINGS_TITLE = 'Kulcstarto beallitas';
  const BEHAVIOURS = ['auto', 'pin', 'manual'];
  const KDF = { memoryBytes: 64 * 1024 * 1024, iterations: 3, parallelism: 2 };   // Argon2id
  const PIN_ITER = 310000;                                                         // PBKDF2-SHA256

  const subtle = () => (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : require('crypto').webcrypto.subtle;
  const rand = n => { const a = new Uint8Array(n); (typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto : require('crypto').webcrypto).getRandomValues(a); return a; };
  const b64 = u8 => { let s = ''; u8.forEach(c => { s += String.fromCharCode(c); }); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  // ---- PIN ---------------------------------------------------------------------------------------------
  const PIN_RE = /^\d{4}$/;
  async function pbkdf2(pin, salt, iter) {
    const key = await subtle().importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
  }
  async function hashPin(pin) {
    if (!PIN_RE.test(pin)) throw new Error('the PIN is 4 digits');
    const salt = rand(16);
    return 'pbkdf2-sha256$' + PIN_ITER + '$' + b64(salt) + '$' + b64(await pbkdf2(pin, salt, PIN_ITER));
  }
  async function checkPin(pin, stored) {
    const m = /^pbkdf2-sha256\$(\d+)\$([^$]+)\$([^$]+)$/.exec(stored || '');
    if (!m || !PIN_RE.test(String(pin))) return false;
    const got = await pbkdf2(String(pin), unb64(m[2]), Number(m[1]));
    const want = unb64(m[3]);
    let diff = got.length ^ want.length;
    for (let i = 0; i < got.length && i < want.length; i++) diff |= got[i] ^ want[i];
    return diff === 0;
  }

  // ---- TOTP --------------------------------------------------------------------------------------------
  // The secret as sites show it: base32, often in groups of four with spaces. Normalised, checked, wrapped in
  // the otpauth:// URI KeePassXC reads from its "otp" attribute.
  function normaliseTotpSecret(s) {
    const x = String(s || '').replace(/[\s-]/g, '').toUpperCase().replace(/=+$/, '');
    return /^[A-Z2-7]{16,128}$/.test(x) ? x : null;
  }
  function otpUri(secret, issuer, account) {
    const label = encodeURIComponent(issuer || 'Kulcstarto') + (account ? ':' + encodeURIComponent(account) : '');
    return 'otpauth://totp/' + label + '?secret=' + secret + '&period=30&digits=6&issuer=' + encodeURIComponent(issuer || 'Kulcstarto');
  }
  function secretFromOtpUri(uri) {
    const m = /[?&]secret=([A-Za-z2-7=]+)/.exec(uri || '');
    return m ? m[1].toUpperCase() : '';
  }

  // ---- vault ---------------------------------------------------------------------------------------------
  // kdbxweb needs an Argon2 implementation; hash-wasm's argon2 is wired in once per page / process.
  function wireArgon2(kdbxweb, hashwasm) {
    kdbxweb.CryptoEngine.setArgon2Impl(async (password, salt, memory, iterations, length, parallelism, type, version) => {
      const opts = { password: new Uint8Array(password), salt: new Uint8Array(salt), memorySize: memory, iterations, hashLength: length, parallelism, outputType: 'binary' };
      if (version !== 0x13) throw new Error('Argon2 version ' + version + ' is not supported');
      return type === 2 ? hashwasm.argon2id(opts) : hashwasm.argon2d(opts);
    });
  }

  function creds(kdbxweb, passphrase) {
    if (!passphrase || passphrase.length < 12) throw new Error('the master passphrase is at least 12 characters');
    return new kdbxweb.KdbxCredentials(kdbxweb.ProtectedValue.fromString(passphrase));
  }

  async function createVault(kdbxweb, passphrase, stickPin, opts) {
    const kdf = Object.assign({}, KDF, opts && opts.kdf);
    const db = kdbxweb.Kdbx.create(creds(kdbxweb, passphrase), 'Kulcstarto');
    db.setVersion(4);
    db.setKdf(kdbxweb.Consts.KdfId.Argon2id);
    const p = db.header.kdfParameters, VT = kdbxweb.VarDictionary.ValueType;
    p.set('M', VT.UInt64, kdbxweb.Int64.from(kdf.memoryBytes));
    p.set('I', VT.UInt64, kdbxweb.Int64.from(kdf.iterations));
    p.set('P', VT.UInt32, kdf.parallelism);
    db.header.dataCipherUuid = new kdbxweb.KdbxUuid(kdbxweb.Consts.CipherId.ChaCha20);
    const s = db.createEntry(db.getDefaultGroup());
    s.fields.set('Title', SETTINGS_TITLE);
    s.fields.set('Notes', 'Kulcstarto settings. The stick PIN check value; do not edit by hand.');
    s.fields.set(PREFIX + 'Kind', 'settings');
    s.fields.set(PREFIX + 'PinHash', kdbxweb.ProtectedValue.fromString(await hashPin(stickPin)));
    s.fields.set(PREFIX + 'FormatVersion', '1');
    return db;
  }

  async function openVault(kdbxweb, bytes, passphrase) {
    const buf = bytes instanceof ArrayBuffer ? bytes : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    return kdbxweb.Kdbx.load(buf, new kdbxweb.KdbxCredentials(kdbxweb.ProtectedValue.fromString(passphrase)));
  }

  const text = v => (v && typeof v.getText === 'function') ? v.getText() : (v == null ? '' : String(v));
  const all = db => [...db.getDefaultGroup().allEntries()].filter(e => !inRecycleBin(db, e));
  function inRecycleBin(db, e) {
    const bin = db.meta.recycleBinUuid && db.meta.recycleBinUuid.id;
    for (let g = e.parentGroup; g; g = g.parentGroup) if (bin && g.uuid.id === bin) return true;
    return false;
  }
  function settingsEntry(db) { return all(db).find(e => text(e.fields.get(PREFIX + 'Kind')) === 'settings') || null; }

  // A vault entry as the page edits it. Secrets come out as plain strings only because the page needs them in
  // its inputs; nothing here stores them anywhere.
  function toModel(e) {
    const f = k => text(e.fields.get(k));
    const kind = f(PREFIX + 'Kind') || 'login';
    return {
      id: e.uuid.id, kind, preset: f(PREFIX + 'Preset') || 'custom',
      title: f('Title'), url: f('URL'), username: f('UserName'), password: f('Password'), notes: f('Notes'),
      totpSecret: secretFromOtpUri(f('otp')), behaviour: BEHAVIOURS.includes(f(PREFIX + 'Behaviour')) ? f(PREFIX + 'Behaviour') : 'pin',
      via: f(PREFIX + 'Via'), ownPin: !!f(PREFIX + 'PinHash'),
      token: kind === 'git-token' ? { name: f(PREFIX + 'TokenName'), host: f(PREFIX + 'Host') || 'github.com', repos: f(PREFIX + 'Repos').split(',').map(s => s.trim()).filter(Boolean), expires: f(PREFIX + 'Expires') } : null
    };
  }

  function listEntries(db) {
    return all(db).filter(e => text(e.fields.get(PREFIX + 'Kind')) !== 'settings').map(toModel)
      .sort((a, b) => a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title));
  }

  // The checks the page shows before saving an entry. Returns a list of messages (empty = fine).
  function validate(m) {
    const e = [];
    if (!m.title || !m.title.trim()) e.push('title: missing');
    if (!BEHAVIOURS.includes(m.behaviour)) e.push('behaviour: auto, pin or manual');
    if (m.url && !/^https:\/\/\S+$/.test(m.url)) e.push('url: https only');
    if (m.totpSecret && !normaliseTotpSecret(m.totpSecret)) e.push('totp: a base32 secret (A-Z, 2-7), at least 16 characters');
    if (m.newPin && !PIN_RE.test(m.newPin)) e.push('pin: 4 digits');
    if (m.kind === 'git-token') {
      const t = m.token || {};
      if (!t.name || !t.name.trim()) e.push('token name: missing');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(t.expires || '')) e.push('token expiry: YYYY-MM-DD (fine-grained tokens always expire)');
      if (!/^[a-z0-9.-]+$/i.test(t.host || '')) e.push('token host: a host name');
      if (!m.password) e.push('token: missing');
      for (const r of t.repos || []) if (!/^([A-Za-z0-9_.-]+\/([A-Za-z0-9_.-]+|\*)|\*)$/.test(r)) e.push('repo "' + r + '": owner/name, owner/* or *');
    }
    if (m.kind === 'login-via' && !m.via) e.push('via: which login it goes through');
    return e;
  }

  // Create (m.id empty) or update an entry from the page's model. Returns the entry's id.
  async function saveEntry(kdbxweb, db, m) {
    const errs = validate(m);
    if (errs.length) throw new Error(errs.join('; '));
    let e = m.id ? all(db).find(x => x.uuid.id === m.id) : null;
    if (m.id && !e) throw new Error('no such entry');
    if (!e) {
      const name = GROUPS[m.kind] || GROUPS.login, root = db.getDefaultGroup();
      const g = root.groups.find(x => x.name === name) || db.createGroup(root, name);
      e = db.createEntry(g);
    } else e.pushHistory();
    const P = s => kdbxweb.ProtectedValue.fromString(s);
    const set = (k, v) => { if (v === '' || v == null) e.fields.delete(k); else e.fields.set(k, v); };
    set('Title', m.title.trim()); set('URL', m.url || ''); set('UserName', m.username || ''); set('Notes', m.notes || '');
    e.fields.set('Password', P(m.password || ''));
    const totp = normaliseTotpSecret(m.totpSecret);
    if (totp) e.fields.set('otp', P(otpUri(totp, m.title.trim(), m.username))); else e.fields.delete('otp');
    set(PREFIX + 'Kind', m.kind); set(PREFIX + 'Preset', m.preset); set(PREFIX + 'Behaviour', m.behaviour); set(PREFIX + 'Via', m.kind === 'login-via' ? m.via : '');
    if (m.kind === 'git-token') {
      set(PREFIX + 'TokenName', m.token.name.trim()); set(PREFIX + 'Host', m.token.host.toLowerCase());
      set(PREFIX + 'Repos', (m.token.repos || []).join(', ')); set(PREFIX + 'Expires', m.token.expires);
    } else for (const k of ['TokenName', 'Host', 'Repos', 'Expires']) e.fields.delete(PREFIX + k);
    if (m.clearPin) e.fields.delete(PREFIX + 'PinHash');
    if (m.newPin) e.fields.set(PREFIX + 'PinHash', P(await hashPin(m.newPin)));
    e.times.update();
    return e.uuid.id;
  }

  function removeEntry(db, id) {
    const e = all(db).find(x => x.uuid.id === id);
    if (!e) return false;
    db.remove(e);                 // to the recycle bin, as KeePassXC does
    return true;
  }

  // Which PIN gates this entry: its own, else the stick's. Behaviour auto/manual need none.
  async function checkEntryPin(db, id, pin) {
    const e = all(db).find(x => x.uuid.id === id);
    if (!e) return false;
    const own = text(e.fields.get(PREFIX + 'PinHash'));
    const s = settingsEntry(db);
    return checkPin(pin, own || (s ? text(s.fields.get(PREFIX + 'PinHash')) : ''));
  }

  function describeVault(db) {
    const p = db.header.kdfParameters;
    const uuid = p.get('$UUID');
    const kdfId = uuid ? b64(new Uint8Array(uuid)) : '';
    return {
      version: db.header.versionMajor,
      kdf: kdfId === kdbxIds.Argon2id ? 'argon2id' : kdfId === kdbxIds.Argon2d ? 'argon2d' : kdfId === kdbxIds.Aes ? 'aes-kdf' : 'unknown',
      cipher: db.header.dataCipherUuid && db.header.dataCipherUuid.toString() === kdbxIds.ChaCha20 ? 'chacha20' : 'aes',
      hasStickPin: !!(settingsEntry(db) && text(settingsEntry(db).fields.get(PREFIX + 'PinHash')))
    };
  }
  // KDBX constants as kdbxweb spells them (base64 UUIDs), so describeVault works without the library object.
  const kdbxIds = { Argon2d: '72Nt34wpREuR96mkA+MKDA==', Argon2id: 'nimLGVbbR3OyPfw+xvCh5g==', Aes: 'ydnzmmKKRGC/dA0IwYpP6g==', ChaCha20: '1gOKK4tvTLWlJDOaMdu1mg==' };

  return { PREFIX, BEHAVIOURS, KDF, hashPin, checkPin, normaliseTotpSecret, otpUri, secretFromOtpUri, wireArgon2,
    createVault, openVault, listEntries, validate, saveEntry, removeEntry, checkEntryPin, describeVault, settingsEntry };
});
