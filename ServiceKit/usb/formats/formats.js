// formats.js — the three Pendrive Műhely file formats (PLAN-USB §7), readers + validators.
//
//   vrg-stick-recipe     v1   a stick's layout + modules + options (premade templates and user recipes)
//   vrg-stick-manifest   v1   STICK.json, written on the stick: what was put there and its SHA-256
//   vrg-keyring-profile  v1   the Kulcstartó setup page's preset list (sites, field shapes) — NEVER secrets
//
// Every file opens with { "format": "<name>", "version": <n> } (CLAUDE.md). A reader refuses a format it
// does not know and a version newer than it understands. Each read* returns { ok, value, errors }; it never
// throws on bad input, so a page can show the errors instead of dying.
//
// Runs in Node (require) and in a browser (window.VrgUsbFormats). No dependencies.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VrgUsbFormats = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FORMATS = {
    'vrg-stick-recipe': 1,
    'vrg-stick-manifest': 1,
    'vrg-keyring-profile': 1
  };

  // The module list of PLAN-USB §2. Adding a module = a folder + a line here.
  const MODULES = {
    boot:      { layouts: ['ventoy'] },
    kit:       { layouts: ['exfat', 'ventoy'] },   // Ventoy's own data partition is exFAT
    deployer:  { layouts: ['exfat'] },
    roam:      { layouts: ['exfat'] },
    keyring:   { layouts: ['exfat', 'exfat+exfat'] },
    signer:    { layouts: ['exfat', 'exfat+exfat'], needs: ['keyring'] },
    container: { layouts: ['exfat', 'ntfs'] },
    backup:    { layouts: ['exfat'] }
  };
  const FILESYSTEMS = { exfat: 15, ntfs: 32, fat32: 11 };   // max volume label length
  const SCHEMES = ['mbr', 'gpt', 'ventoy'];
  const SIZE_CAP_GB_MAX = 256;                              // TP-Q10
  const BEHAVIOURS = ['auto', 'pin', 'manual'];
  const PRESET_KINDS = ['login', 'login-via', 'git-token', 'api-token'];

  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isStr = v => typeof v === 'string' && v.length > 0;
  const ID_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;
  const SHA256_RE = /^[0-9a-f]{64}$/;

  // The header check shared by all readers. Accepts a string (JSON text) or an already parsed object.
  function header(input, want) {
    let v = input;
    if (typeof input === 'string') {
      try { v = JSON.parse(input); } catch (e) { return { errors: ['not JSON: ' + e.message] }; }
    }
    if (!isObj(v)) return { errors: ['not a JSON object'] };
    if (!isStr(v.format)) return { errors: ['no "format" field'] };
    if (!(v.format in FORMATS)) return { errors: ['unknown format "' + v.format + '"'] };
    if (want && v.format !== want) return { errors: ['expected format "' + want + '", got "' + v.format + '"'] };
    if (!Number.isInteger(v.version) || v.version < 1) return { errors: ['"version" must be a positive integer'] };
    if (v.version > FORMATS[v.format]) return { errors: [v.format + ' version ' + v.version + ' is newer than this reader (' + FORMATS[v.format] + ')'] };
    return { value: v, errors: [] };
  }

  function done(value, errors) { return errors.length ? { ok: false, value: null, errors } : { ok: true, value, errors }; }

  // A relative path inside the stick: forward slashes, no drive, no "..", no leading slash.
  function safeRelPath(p) {
    if (!isStr(p) || p.includes('\0') || p.includes('\\')) return false;
    if (p.startsWith('/') || /^[a-zA-Z]:/.test(p)) return false;
    return p.split('/').every(s => s !== '' && s !== '.' && s !== '..');
  }

  // ---- vrg-stick-recipe v1 ----------------------------------------------------------------------------
  //
  // { format, version, id, title, template?, layout: { scheme, volumes: [{ fs, label, size }] },
  //   modules: [{ id, options? }], options: { backup: { files, image }, sizeCapGB } }
  //   size: "rest" (only the last volume) or "<n>MB" / "<n>GB".
  // The layout key a module checks against is the volumes' fs joined with "+", or "ventoy".
  function layoutKey(layout) {
    if (layout.scheme === 'ventoy') return 'ventoy';
    return (layout.volumes || []).map(v => v.fs).join('+');
  }

  function readRecipe(input) {
    const h = header(input, 'vrg-stick-recipe');
    if (!h.value) return done(null, h.errors);
    const r = h.value, e = [];
    if (!isStr(r.id) || !ID_RE.test(r.id)) e.push('id: lowercase letters, digits and "-" (max 48)');
    if (!isStr(r.title)) e.push('title: missing');
    if ('template' in r && typeof r.template !== 'boolean') e.push('template: must be true/false');

    const L = r.layout;
    if (!isObj(L)) e.push('layout: missing');
    else {
      if (!SCHEMES.includes(L.scheme)) e.push('layout.scheme: one of ' + SCHEMES.join(', '));
      if (L.scheme === 'ventoy') {
        if ('volumes' in L && !(Array.isArray(L.volumes) && L.volumes.length === 0)) e.push('layout.volumes: Ventoy owns the layout, leave it empty');
      } else if (!Array.isArray(L.volumes) || L.volumes.length === 0) e.push('layout.volumes: at least one');
      else {
        L.volumes.forEach((v, i) => {
          const at = 'layout.volumes[' + i + ']';
          if (!isObj(v)) { e.push(at + ': not an object'); return; }
          if (!(v.fs in FILESYSTEMS)) e.push(at + '.fs: one of ' + Object.keys(FILESYSTEMS).join(', '));
          else if (!isStr(v.label) || v.label.length > FILESYSTEMS[v.fs] || !/^[A-Z0-9_-]+$/.test(v.label)) e.push(at + '.label: A-Z 0-9 _ -, at most ' + FILESYSTEMS[v.fs] + ' characters for ' + v.fs);
          const last = i === L.volumes.length - 1;
          if (v.size === 'rest') { if (!last) e.push(at + '.size: "rest" only on the last volume'); }
          else if (!/^[1-9][0-9]{0,6}(MB|GB)$/.test(String(v.size))) e.push(at + '.size: "rest", "<n>MB" or "<n>GB"');
        });
        const labels = L.volumes.map(v => v && v.label);
        if (new Set(labels).size !== labels.length) e.push('layout.volumes: labels must differ');
      }
    }

    if (!Array.isArray(r.modules) || r.modules.length === 0) e.push('modules: at least one');
    else {
      const ids = r.modules.map(m => m && m.id);
      r.modules.forEach((m, i) => {
        if (!isObj(m) || !(m.id in MODULES)) { e.push('modules[' + i + ']: unknown module "' + (m && m.id) + '"'); return; }
        if ('options' in m && !isObj(m.options)) e.push('modules[' + i + '].options: must be an object');
        for (const need of MODULES[m.id].needs || []) if (!ids.includes(need)) e.push('modules: "' + m.id + '" needs "' + need + '"');
        if (isObj(L) && !e.some(x => x.startsWith('layout'))) {
          const key = layoutKey(L);
          if (!MODULES[m.id].layouts.includes(key)) e.push('modules: "' + m.id + '" does not fit layout "' + key + '" (fits ' + MODULES[m.id].layouts.join(' / ') + ')');
        }
      });
      if (new Set(ids).size !== ids.length) e.push('modules: listed twice');
    }

    const o = r.options;
    if (!isObj(o)) e.push('options: missing');
    else {
      if (!isObj(o.backup) || typeof o.backup.files !== 'boolean' || typeof o.backup.image !== 'boolean') e.push('options.backup: { files: bool, image: bool }');
      if (!Number.isInteger(o.sizeCapGB) || o.sizeCapGB < 1 || o.sizeCapGB > SIZE_CAP_GB_MAX) e.push('options.sizeCapGB: 1..' + SIZE_CAP_GB_MAX);
    }
    return done(r, e);
  }

  // ---- vrg-stick-manifest v1 (STICK.json) -------------------------------------------------------------
  //
  // { format, version, recipe: { id, version }, builder: { name, version }, createdAt, verifiedAt?,
  //   disk: { model, sizeBytes, serialTail }, volumes: [{ label, fs }], modules: [{ id, version }],
  //   files: [{ path, size, sha256, volume }] }
  // serialTail is the last 4 characters only: enough for the SK-6 guard's question, not a fingerprint.
  const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

  function readManifest(input) {
    const h = header(input, 'vrg-stick-manifest');
    if (!h.value) return done(null, h.errors);
    const m = h.value, e = [];
    if (!isObj(m.recipe) || !isStr(m.recipe.id) || !Number.isInteger(m.recipe.version)) e.push('recipe: { id, version }');
    if (!isObj(m.builder) || !isStr(m.builder.name) || !isStr(m.builder.version)) e.push('builder: { name, version }');
    if (!ISO_RE.test(m.createdAt || '')) e.push('createdAt: ISO-8601 UTC');
    if ('verifiedAt' in m && !ISO_RE.test(m.verifiedAt || '')) e.push('verifiedAt: ISO-8601 UTC');
    if (!isObj(m.disk) || !isStr(m.disk.model) || !Number.isInteger(m.disk.sizeBytes) || m.disk.sizeBytes <= 0) e.push('disk: { model, sizeBytes }');
    else if ('serialTail' in m.disk && !/^[A-Za-z0-9]{1,4}$/.test(m.disk.serialTail)) e.push('disk.serialTail: at most the last 4 characters');
    if (!Array.isArray(m.volumes) || !m.volumes.length || !m.volumes.every(v => isObj(v) && isStr(v.label) && v.fs in FILESYSTEMS)) e.push('volumes: [{ label, fs }]');
    if (!Array.isArray(m.modules) || !m.modules.every(x => isObj(x) && x.id in MODULES && isStr(x.version))) e.push('modules: [{ id, version }] with known ids');
    if (!Array.isArray(m.files)) e.push('files: missing');
    else {
      const seen = new Set();
      const labels = Array.isArray(m.volumes) ? m.volumes.map(v => v && v.label) : [];
      m.files.forEach((f, i) => {
        const at = 'files[' + i + ']';
        if (!isObj(f)) { e.push(at + ': not an object'); return; }
        if (!safeRelPath(f.path)) e.push(at + '.path: relative, "/" separated, no ".."');
        if (!Number.isInteger(f.size) || f.size < 0) e.push(at + '.size: bytes');
        if (!SHA256_RE.test(f.sha256 || '')) e.push(at + '.sha256: 64 lowercase hex');
        if (!labels.includes(f.volume)) e.push(at + '.volume: one of the volumes\' labels');
        const k = f.volume + ':' + String(f.path).toLowerCase();   // exFAT/NTFS are case-insensitive
        if (seen.has(k)) e.push(at + ': listed twice'); seen.add(k);
      });
    }
    return done(m, e);
  }

  // ---- vrg-keyring-profile v1 -------------------------------------------------------------------------
  //
  // { format, version, defaults: { behaviour, clipboardClearSeconds, expiryWarnDays },
  //   presets: [{ id, title, kind, url?, via?, username?: { label, hint }, totp, passkey, behaviour, note }] }
  // A profile is shareable: it must not carry a secret. Any key that names one is refused when it has a value.
  const SECRET_KEY_RE = /^(password|passwd|pass|secret|token|totp_secret|otp|pin|key|privatekey|apikey|api_key|seed)$/i;

  function findSecrets(v, at, out) {
    if (Array.isArray(v)) v.forEach((x, i) => findSecrets(x, at + '[' + i + ']', out));
    else if (isObj(v)) for (const k of Object.keys(v)) {
      if (SECRET_KEY_RE.test(k) && v[k] !== null && v[k] !== '' && v[k] !== false) out.push(at + '.' + k + ': a profile never carries secrets');
      findSecrets(v[k], at + '.' + k, out);
    } else if (typeof v === 'string' && /otpauth:\/\/|github_pat_|ghp_|sk-ant-/i.test(v)) out.push(at + ': looks like a secret');
    return out;
  }

  function readProfile(input) {
    const h = header(input, 'vrg-keyring-profile');
    if (!h.value) return done(null, h.errors);
    const p = h.value, e = [];
    const d = p.defaults;
    if (!isObj(d) || !BEHAVIOURS.includes(d.behaviour)) e.push('defaults.behaviour: one of ' + BEHAVIOURS.join(', '));
    else {
      if (!Number.isInteger(d.clipboardClearSeconds) || d.clipboardClearSeconds < 5 || d.clipboardClearSeconds > 300) e.push('defaults.clipboardClearSeconds: 5..300');
      if (!Number.isInteger(d.expiryWarnDays) || d.expiryWarnDays < 1 || d.expiryWarnDays > 90) e.push('defaults.expiryWarnDays: 1..90');
    }
    if (!Array.isArray(p.presets) || !p.presets.length) e.push('presets: at least one');
    else {
      const ids = new Set();
      p.presets.forEach((x, i) => {
        const at = 'presets[' + i + ']';
        if (!isObj(x)) { e.push(at + ': not an object'); return; }
        if (!isStr(x.id) || !ID_RE.test(x.id)) e.push(at + '.id: lowercase id');
        else if (ids.has(x.id)) e.push(at + '.id: duplicate "' + x.id + '"'); else ids.add(x.id);
        if (!isStr(x.title)) e.push(at + '.title: missing');
        if (!PRESET_KINDS.includes(x.kind)) e.push(at + '.kind: one of ' + PRESET_KINDS.join(', '));
        if ('url' in x && !/^https:\/\/[^\s/]+(\/\S*)?$/.test(x.url || '')) e.push(at + '.url: an https URL');
        if (x.kind === 'login-via' && !isStr(x.via)) e.push(at + '.via: the preset id it signs in through');
        if (!BEHAVIOURS.includes(x.behaviour)) e.push(at + '.behaviour: one of ' + BEHAVIOURS.join(', '));
        if (typeof x.totp !== 'boolean') e.push(at + '.totp: true/false');
        if (typeof x.passkey !== 'boolean') e.push(at + '.passkey: true/false');
      });
      p.presets.forEach((x, i) => {
        if (isObj(x) && x.kind === 'login-via' && isStr(x.via) && !ids.has(x.via)) e.push('presets[' + i + '].via: no preset "' + x.via + '"');
      });
    }
    findSecrets(p, '', e);
    return done(p, e);
  }

  // Dispatch on the format field: the one place a caller with "some JSON" goes.
  function read(input) {
    const h = header(input);
    if (!h.value) return done(null, h.errors);
    return { 'vrg-stick-recipe': readRecipe, 'vrg-stick-manifest': readManifest, 'vrg-keyring-profile': readProfile }[h.value.format](h.value);
  }

  return { FORMATS, MODULES, FILESYSTEMS, BEHAVIOURS, SIZE_CAP_GB_MAX, read, readRecipe, readManifest, readProfile, safeRelPath, layoutKey };
});
