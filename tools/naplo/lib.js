'use strict';
/* The Napló made durable: the Munkavászon's own session model (no copy) turned into saved entries.
   The model is the block between model:begin / model:end in SessionCanvas/vrg-munkavaszon.html; the reader
   of the saved format is the block between read:begin / read:end in naplo.html. */
const fs = require('fs'), path = require('path'), vm = require('vm');

function block(file, name) {
  const page = fs.readFileSync(file, 'utf8');
  const a = page.indexOf('/* ' + name + ':begin */'), b = page.indexOf('/* ' + name + ':end */');
  if (a < 0 || b < a) throw new Error('no ' + name + ' block in ' + file);
  return page.slice(a, b);
}
function load(file, name, expr) {
  const box = { module: { exports: null }, URL };
  vm.runInNewContext(block(file, name) + '\nmodule.exports = ' + expr + ';', box);
  return box.module.exports;
}
const loadModel = () => load(path.join(__dirname, '..', '..', 'SessionCanvas', 'vrg-munkavaszon.html'), 'model', 'SCModel');
const loadReader = () => load(path.join(__dirname, 'naplo.html'), 'read', 'NaploRead');

const HEADER = { format: 'vrg-naplo', version: 1 };

/* obvious credentials never reach a saved file */
const SECRETS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\bsk-[A-Za-z0-9_-]{16,}/g, /\bgh[pousr]_[A-Za-z0-9]{20,}/g, /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g, /\bxox[baprs]-[A-Za-z0-9-]{10,}/g, /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
];
const scrub = (s) => SECRETS.reduce((t, re) => t.replace(re, '‹secret›'), String(s == null ? '' : s));
const cut = (s, n) => (s.length > n ? s.slice(0, n) + '\n…' : s);

/* what the Munkavászon's Napló panel lists: the main session's items (a call only when it failed) and every image */
function entriesOf(model, session) {
  const S = model.S, out = [];
  S.items.forEach((it) => {
    if (!((it.agent === 'root' && (it.kind !== 'call' || it.error)) || it.kind === 'image')) return;
    if (it.t == null) return;
    let kind = it.kind, text = it.text || '', ref = it.ref || it.id || it.msg || null, max = 20000;
    if (kind === 'call') { kind = 'error'; text = it.name + (it.label ? ' · ' + it.label : '') + '\n' + it.out; max = 2000; }
    else if (kind === 'think') { text = text || '(gondolkodás · a szöveg nincs a naplóban)'; max = 2000; }
    else if (kind === 'note') { if (it.note === 'error') kind = 'error'; if (it.note === 'compact') text = 'compact'; }
    else if (kind === 'image') { text = it.path || '(kép egy eszköz eredményében)'; }
    else if (kind === 'say' && it.api) kind = 'error';
    out.push({ time: new Date(it.t).toISOString(), session, kind, text: cut(scrub(text), max), ref, seq: it.seq });
  });
  return out;
}
const byTime = (a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : String(a.session).localeCompare(String(b.session)) || a.seq - b.seq);

const toJsonl = (entries) => [JSON.stringify(HEADER)].concat(entries.map((e) => JSON.stringify(e))).join('\n') + '\n';

/* batch markers from a fork's log.md: a "## ... HH:MM ..." heading, or a line that starts with date and time.
   A log entry is written after its batch, so it closes it. */
function batchesOf(log, day) {
  const out = [];
  String(log || '').replace(/^﻿/, '').split(/\r?\n/).forEach((line) => {
    const head = /^#{2,4}\s+(.*)$/.exec(line);
    const body = head ? head[1] : /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(line) ? line : null;
    if (body == null) return;
    const tm = /\b([01]\d|2[0-3]):([0-5]\d)\b/.exec(body);
    if (!tm) return;
    const d = /\d{4}-\d\d-\d\d/.exec(body);
    const t = new Date((d ? d[0] : day) + 'T' + tm[0] + ':00'); // local time, as the forks write it
    if (!isNaN(t)) out.push({ t: t.getTime() + 59999, title: body.trim() });
  });
  return out.sort((a, b) => a.t - b.t);
}

const two = (n) => String(n).padStart(2, '0');
const clock = (iso) => { const d = new Date(iso); return two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()); };
/* a transcript's text must not add headings to the page: every line of it is quoted */
const quote = (s) => String(s).split('\n').map((l) => '> ' + l).join('\n');
const mdEntry = (e, who) => '**' + clock(e.time) + ' · ' + (who ? who + ' · ' : '') + e.kind + '** `' + String(e.session).slice(0, 8) + '`\n\n' + quote(e.text) + '\n';

function forkMd(code, entries, batches) {
  const out = ['# Napló · ' + code, ''];
  let i = 0;
  batches.forEach((b) => {
    out.push('## ' + b.title, '');
    while (i < entries.length && Date.parse(entries[i].time) <= b.t) out.push(mdEntry(entries[i++]));
  });
  if (i < entries.length) { out.push(batches.length ? '## (since the last log.md line)' : '## (no batch logged yet)', ''); while (i < entries.length) out.push(mdEntry(entries[i++])); }
  return out.join('\n');
}
const allMd = (night, entries) => ['# Napló · all forks · night ' + night, ''].concat(entries.map((e) => mdEntry(e, e.fork))).join('\n');

module.exports = { loadModel, loadReader, HEADER, scrub, entriesOf, byTime, toJsonl, batchesOf, forkMd, allMd };
