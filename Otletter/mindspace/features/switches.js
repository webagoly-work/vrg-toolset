// MindSpace · the switches (DESIGN.md §16, the Original rule).
//   FRONTEND = anything a person sees, hears or feels. With the Original theme it looks like the source page; every
//              change to it starts OFF and only a person turns it on (set(..., { by: 'person' })). Code never does.
//   BACKEND  = everything else. Open ground: any function may be added. Each backend function names its frontend
//              expression, and the two switch independently. A frontend expression shows only while its backend is on.
// Browser: window.MindSpaceSwitches; Node: require(). Storage: anything with getItem / setItem (localStorage).
'use strict';
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MindSpaceSwitches = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const FORMAT = { format: 'mindspace-switches', version: 1 };
  const KEY = 'mindspace-switches';

  // status: built = works today; planned = the switch exists, the function is still to be written
  const FEATURES = [
    { id: 'theme', layer: 'frontend', kind: 'choice', default: 'original', choices: ['original', 'oltony-hex'], status: 'built',
      hu: 'Téma', about: 'The look. Original = the source page. Öltöny Hex = our own (themes/oltony-hex; in the page: H). Another theme is a choice a person makes.' },
    { id: 'gizmo.hex', layer: 'frontend', status: 'built', key: 'H',
      hu: 'Öltöny Hex a térben', about: 'gizmos/hexfx.js: the suit wash, hex field and scan, traces, cells, lock and callouts, the chrome; Shift+H = suit / graphite / crt.' },
    { id: 'gizmo.sik', layer: 'frontend', status: 'built', key: 'D',
      hu: '2D nézet', about: 'gizmos/sik.js: the space as a plane; time left → right, lineage top → bottom; a selected idea moves to the middle with its ancestors above, descendants below, context beside.' },
    { id: 'gizmo.raj', layer: 'frontend', status: 'built', key: 'R',
      hu: 'Raj', about: 'gizmos/raj.js: the swarm around bodies and threads, eight behaviours; wears the suit while Öltöny Hex is on.' },
    { id: 'switchboard', layer: 'frontend', kind: 'gesture', status: 'planned',
      hu: 'Kapcsolótábla', about: 'The panel of these switches. Opens only on a deliberate gesture (Alt+Shift+M); nothing on screen points to it.' },

    { id: 'files.classify', layer: 'backend', default: true, status: 'built', expression: 'files.nodes',
      hu: 'Fájltípus felismerése', about: 'A file name → its category, body and palette (nodes/filetypes.js, 821 extensions).' },
    { id: 'files.nodes', layer: 'frontend', status: 'built', needs: ['files.classify'],
      hu: 'Fájlok saját testtel', about: 'A file floats as its type\'s body (nodes/bodies-filetype.js, 31 designs).' },
    { id: 'files.hexNodes', layer: 'frontend', status: 'built', needs: ['files.classify'],
      hu: 'Fájlok Hex testtel', about: 'In the Öltöny Hex view a file is its category\'s line instrument (themes/oltony-hex/bodies-hex.js, 32 designs).' },
    { id: 'files.tag', layer: 'frontend', status: 'planned', needs: ['files.classify'],
      hu: 'Kiterjesztés a címkén', about: 'The hover label adds ".pdf · dokumentum".' },

    { id: 'files.import', layer: 'backend', default: true, status: 'planned', expression: 'files.dropzone',
      hu: 'Fájlok behozása', about: 'Read dropped or picked files into the store: text kept, binaries as a reference with size and hash.' },
    { id: 'files.dropzone', layer: 'frontend', status: 'planned', needs: ['files.import'],
      hu: 'Ejtőzóna', about: 'Dropping files on the space brings them in, each born as its type\'s body.' },

    { id: 'files.export', layer: 'backend', default: true, status: 'planned', expression: 'files.exportMenu',
      hu: 'Kivitel', about: 'Write the space out: store JSON, capsule, MindMap, Markdown, CSV, OPML, a picture of the space.' },
    { id: 'files.exportMenu', layer: 'frontend', status: 'planned', needs: ['files.export'],
      hu: 'Kivitel menü', about: 'A menu that offers the export formats.' },
  ];

  const BY_ID = new Map(FEATURES.map(f => [f.id, f]));
  const defaultOf = f => f.layer === 'frontend' ? (f.kind === 'choice' ? f.default : false) : f.default !== false;

  function createSwitches(storage, opts = {}) {
    const defs = opts.features || FEATURES;
    const byId = new Map(defs.map(f => [f.id, f]));
    let saved = {};
    try { const j = JSON.parse((storage && storage.getItem(KEY)) || 'null'); if (j && j.format === FORMAT.format && j.version === FORMAT.version && j.on) saved = j.on; } catch { /* a broken record = all defaults */ }
    const listeners = new Set();
    const own = id => { const f = byId.get(id); if (!f) throw new Error(`switches: unknown ${id}`); return id in saved ? saved[id] : defaultOf(f); };
    function value(id) {
      const f = byId.get(id), v = own(id);
      if (f.needs && f.needs.some(n => !own(n))) return f.kind === 'choice' ? defaultOf(f) : false;
      return v;
    }
    const isOn = id => !!value(id);
    function save() { if (storage) try { storage.setItem(KEY, JSON.stringify(Object.assign({}, FORMAT, { on: saved }))); } catch { /* storage full or blocked */ } }
    // by: 'person' (a click, a key, a spoken command the person gave) | 'code'
    function set(id, v, { by = 'code' } = {}) {
      const f = byId.get(id); if (!f) throw new Error(`switches: unknown ${id}`);
      if (f.layer === 'frontend' && by !== 'person') return { ok: false, why: 'a frontend change is turned on by a person, not by code' };
      if (f.kind === 'choice' && !f.choices.includes(v)) return { ok: false, why: `no ${id} called ${v}` };
      if (f.kind === 'gesture') return { ok: false, why: `${id} opens on its gesture; it has no stored state` };
      saved[id] = f.kind === 'choice' ? v : !!v; save();
      for (const fn of listeners) fn(id, value(id));
      return { ok: true };
    }
    function reset({ by = 'code' } = {}) {
      // back to the Original: frontend changes off. Code may always turn the frontend back toward the source.
      for (const f of defs) if (f.layer === 'frontend') delete saved[f.id];
      if (by === 'person') saved = {};
      save(); for (const fn of listeners) fn('*', null);
    }
    return {
      value, isOn, set, reset,
      list: () => defs.map(f => Object.assign({}, f, { value: value(f.id) })),
      on: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    };
  }

  // the rule, checked: every backend names an existing frontend expression that needs it
  function audit(defs = FEATURES) {
    const errs = [], by = new Map(defs.map(f => [f.id, f]));
    for (const f of defs) {
      if (!['frontend', 'backend'].includes(f.layer)) errs.push(`${f.id}: layer must be frontend or backend`);
      if (f.layer === 'backend') {
        const x = by.get(f.expression);
        if (!x) errs.push(`${f.id}: names no frontend expression`);
        else if (x.layer !== 'frontend') errs.push(`${f.id}: its expression ${x.id} is not frontend`);
        else if (!(x.needs || []).includes(f.id)) errs.push(`${x.id}: must need ${f.id}`);
      }
      if (f.layer === 'frontend' && f.kind !== 'choice' && f.default) errs.push(`${f.id}: a frontend switch starts off`);
      for (const n of f.needs || []) if (!by.has(n)) errs.push(`${f.id}: needs unknown ${n}`);
    }
    return errs;
  }

  return { FORMAT, KEY, FEATURES, createSwitches, audit, feature: id => BY_ID.get(id) || null };
});
