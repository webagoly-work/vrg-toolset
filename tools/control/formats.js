// tools/control/formats.js - the review loop's file formats (MULTI-LEVEL-CONTROL §3.1, VZ-02; WP M74 Átnézés).
//
//   vrg-review-item v1     H:\VRG\Full\inbox\review\items\<id>.json (+ <id>.md beside it)   push.js writes, the relay and the phone read
//   vrg-review-answer v1   ...\answers\<item>-<n>.json (append-only)                         the relay writes (from the phone), apply.js reads
//   vrg-push-manifest v1   ...\manifests\<stamp>.json                                         push.js writes (dedupe by sha), audit
//   vrg-review-applied v1  ...\applied.json                                                   apply.js writes: which answers are written back
//   vrg-run v1             H:\VRG\Full\night\runs\<runId>\run.json                             the driver writes (tools/driver/runrec.js), serve.js and the relay read
//   vrg-night-questions v1 <a night role's docs dir>\questions.json                              a night run asks (tools/review/nightq.js ask), the closing collects
//   vrg-drivers v1         Mobile/catalogue/drivers.json                                         the drivers START, serve.js and the phone may start
//
// Every reader refuses a format it does not know and a version above its own (CLAUDE.md "File formats carry
// { format, version }"). The same shapes are checked by kit-core Review.kt on the phone, against the shared fixtures in
// Mobile/tests/fixtures/review-*.json. No I/O here: validate(obj) -> { ok, errors[] }.
'use strict';

const VERSIONS = { 'vrg-review-item': 1, 'vrg-review-answer': 1, 'vrg-push-manifest': 1, 'vrg-review-applied': 1,
  'vrg-run': 1, 'vrg-night-questions': 1, 'vrg-drivers': 1 };
const ITEM_ID = /^ri-[a-z0-9][a-z0-9-]{3,90}$/;
const DECISION_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,40}$/;
const SHA = /^[0-9a-f]{64}$/;
const KEY = /^[A-F]$/;
const NONCE = /^[0-9a-f]{16,64}$/;
const KINDS = ['brief', 'report', 'decision', 'plan', 'log'];
const PRIVACY = ['internal', 'client'];
const TARGETS = ['review', 'board', 'notes'];
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d/;

const str = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;

function header(o, errors) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) { errors.push('not an object'); return null; }
  const v = VERSIONS[o.format];
  if (!v) { errors.push('unknown format: ' + String(o.format).slice(0, 40)); return null; }
  if (!Number.isInteger(o.version) || o.version < 1) { errors.push('version missing'); return null; }
  if (o.version > v) { errors.push(`${o.format} v${o.version} is newer than this reader (v${v})`); return null; }
  return o.format;
}

function decision(d, i, errors) {
  const at = `decisions[${i}]`;
  if (!d || typeof d !== 'object') { errors.push(at + ' not an object'); return; }
  if (!DECISION_ID.test(String(d.id || ''))) errors.push(at + '.id bad');
  if (!str(d.question, 600)) errors.push(at + '.question missing');
  if (!Array.isArray(d.options) || d.options.length < 2 || d.options.length > 6) { errors.push(at + '.options: 2..6'); return; }
  const keys = new Set();
  let defaults = 0;
  d.options.forEach((o, k) => {
    if (!o || !KEY.test(String(o.key || ''))) errors.push(`${at}.options[${k}].key bad`);
    else if (keys.has(o.key)) errors.push(`${at}.options[${k}].key twice`); else keys.add(o.key);
    if (typeof (o && o.text) !== 'string' || o.text.length > 400) errors.push(`${at}.options[${k}].text bad`);
    if (o && o.default === true) defaults++;
  });
  if (defaults > 1) errors.push(at + ' has more than one default');
  if (d.file != null && !str(d.file, 300)) errors.push(at + '.file bad');
  if (d.line != null && !(Number.isInteger(d.line) && d.line > 0)) errors.push(at + '.line bad');
}

function item(o, errors) {
  if (!ITEM_ID.test(String(o.id || ''))) errors.push('id bad');
  if (!KINDS.includes(o.kind)) errors.push('kind not one of ' + KINDS.join('|'));
  if (!str(o.title, 200)) errors.push('title missing');
  if (!PRIVACY.includes(o.privacy)) errors.push('privacy not internal|client');
  const b = o.body || {};
  if (!str(b.file, 200) || b.file !== `items/${o.id}.md`) errors.push('body.file must be items/<id>.md');
  if (!SHA.test(String(b.sha256 || ''))) errors.push('body.sha256 bad');
  if (!(Number.isInteger(b.bytes) && b.bytes >= 0)) errors.push('body.bytes bad');
  if (o.source != null && (typeof o.source !== 'object' || !str(o.source.path, 400))) errors.push('source.path missing');
  if (!Array.isArray(o.decisions)) errors.push('decisions not a list');
  else { const ids = new Set(); o.decisions.forEach((d, i) => { decision(d, i, errors); if (d && ids.has(d.id)) errors.push(`decisions[${i}].id twice`); ids.add(d && d.id); }); }
  if (!ISO.test(String(o.at || ''))) errors.push('at bad');
}

function answer(o, errors) {
  if (!ITEM_ID.test(String(o.item || ''))) errors.push('item bad');
  if (!SHA.test(String(o.itemSha || ''))) errors.push('itemSha bad');
  if (!DECISION_ID.test(String(o.decision || ''))) errors.push('decision bad');
  if (!KEY.test(String(o.option || ''))) errors.push('option bad');
  if (typeof o.note !== 'string' || o.note.length > 200) errors.push('note bad');
  if (!NONCE.test(String(o.nonce || ''))) errors.push('nonce bad');
  if (o.device != null && !str(o.device, 80)) errors.push('device bad');
  if (!ISO.test(String(o.at || ''))) errors.push('at bad');
}

function manifest(o, errors) {
  if (!TARGETS.includes(o.target)) errors.push('target not one of ' + TARGETS.join('|'));
  if (!Array.isArray(o.items)) { errors.push('items not a list'); return; }
  o.items.forEach((x, i) => {
    if (!x || !ITEM_ID.test(String(x.id || ''))) errors.push(`items[${i}].id bad`);
    if (!x || !SHA.test(String(x.sha256 || ''))) errors.push(`items[${i}].sha256 bad`);
  });
  if (!ISO.test(String(o.at || ''))) errors.push('at bad');
}

function applied(o, errors) {
  if (!o.answers || typeof o.answers !== 'object' || Array.isArray(o.answers)) { errors.push('answers not a map'); return; }
  for (const [k, v] of Object.entries(o.answers)) {
    if (!/^[a-z0-9-]+-\d+$/.test(k)) errors.push('answer key bad: ' + k.slice(0, 40));
    if (!v || !['applied', 'refused', 'stale'].includes(v.state)) errors.push(k + '.state bad');
  }
}

// vrg-run: the run's states (MULTI-LEVEL-CONTROL §3.3) and each role's parts
const RUN_ID = /^\d{4}-\d\d-\d\d-[a-z0-9][a-z0-9-]{1,40}$/;
const DRIVER_ID = /^[a-z0-9][a-z0-9-]{1,40}$/;
const RUN_STATES = ['planned', 'queued', 'running', 'waiting-limit', 'closing', 'done', 'done-partial', 'stopped', 'skipped'];
const PART_STATES = ['pending', 'running', 'done', 'failed', 'skipped', 'limit'];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
function run(o, errors) {
  if (!RUN_ID.test(String(o.id || ''))) errors.push('id bad');
  if (!DRIVER_ID.test(String(o.driver || ''))) errors.push('driver bad');
  if (!RUN_STATES.includes(o.state)) errors.push('state not one of ' + RUN_STATES.join('|'));
  if (o.until != null && !ISO.test(String(o.until))) errors.push('until bad');
  if (!o.roles || typeof o.roles !== 'object' || Array.isArray(o.roles)) { errors.push('roles not a map'); return; }
  for (const [r, v] of Object.entries(o.roles)) {
    if (!/^[a-z][a-z0-9-]{0,30}$/.test(r)) errors.push('role name bad: ' + r.slice(0, 30));
    if (!v || !RUN_STATES.includes(v.state)) errors.push(r + '.state bad');
    if (!v || !v.parts || typeof v.parts !== 'object') { errors.push(r + '.parts not a map'); continue; }
    for (const [p, x] of Object.entries(v.parts)) if (!x || !PART_STATES.includes(x.state)) errors.push(`${r}.parts.${p.slice(0, 30)}.state bad`);
  }
  for (const k of ['decisions', 'pushed']) if (o[k] != null && !Array.isArray(o[k])) errors.push(k + ' not a list');
}
function questions(o, errors) {
  if (!Array.isArray(o.questions)) { errors.push('questions not a list'); return; }
  o.questions.forEach((q, i) => {
    const at = `questions[${i}]`;
    if (!q || !str(q.question, 600)) errors.push(at + '.question missing');
    if (!q || !Array.isArray(q.options) || q.options.length < 2 || q.options.length > 6) { errors.push(at + '.options: 2..6'); return; }
    q.options.forEach((x, k) => { if (!x || !KEY.test(String(x.key || '')) || !str(x.text, 400)) errors.push(`${at}.options[${k}] bad`); });
    if (q.default != null && !q.options.some(x => x.key === q.default)) errors.push(at + '.default not an option');
    if (q.collected != null && !DECISION_ID.test(String(q.collected))) errors.push(at + '.collected bad');
  });
}
function drivers(o, errors) {
  if (!Array.isArray(o.drivers) || !o.drivers.length) { errors.push('drivers not a list'); return; }
  const ids = new Set();
  o.drivers.forEach((d, i) => {
    const at = `drivers[${i}]`;
    if (!d || !DRIVER_ID.test(String(d.id || ''))) { errors.push(at + '.id bad'); return; }
    if (ids.has(d.id)) errors.push(at + '.id twice'); ids.add(d.id);
    if (!str(d.title, 80)) errors.push(at + '.title missing');
    if (!str(d.start, 200) || /\.\./.test(d.start)) errors.push(at + '.start bad');
    if (!str(d.stop, 200) || /\.\./.test(d.stop)) errors.push(at + '.stop bad');
    if (!HHMM.test(String(d.until || ''))) errors.push(at + '.until not HH:mm');
    if (!Array.isArray(d.roles) || !d.roles.length) errors.push(at + '.roles missing');
  });
}

const CHECKS = { 'vrg-run': run, 'vrg-night-questions': questions, 'vrg-drivers': drivers, 'vrg-review-item': item, 'vrg-review-answer': answer, 'vrg-push-manifest': manifest, 'vrg-review-applied': applied };

/** { ok, format, errors } for any of the formats above; an unknown format or a newer version is an error. */
function validate(o, want) {
  const errors = [];
  const f = header(o, errors);
  if (f && want && f !== want) errors.push(`expected ${want}, got ${f}`);
  if (f && !errors.length) CHECKS[f](o, errors);
  return { ok: errors.length === 0, format: f, errors };
}

module.exports = { validate, VERSIONS, ITEM_ID, DECISION_ID, SHA, NONCE, KINDS, PRIVACY, RUN_ID, DRIVER_ID, RUN_STATES, PART_STATES, HHMM };
