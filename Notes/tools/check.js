#!/usr/bin/env node
// VRG Jegyzetek: checks Notes/catalog/noteskit.json (the same rules as kit-core NotesKit.problems, WP M69).
// Exit 1 when something is wrong. Usage: node Notes/tools/check.js [file]
'use strict';
const fs = require('fs');
const path = require('path');

const file = process.argv[2] || path.join(__dirname, '..', 'catalog', 'noteskit.json');
let k;
try { k = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error('noteskit: cannot read ' + file + ': ' + e.message); process.exit(1); }

const out = [];
if (k.kind !== 'vrg-noteskit') out.push('kind must be vrg-noteskit');
const modules = k.modules || [], profiles = k.profiles || [], templates = k.templates || [], origins = k.origins || [];
const ID = /^[a-z0-9-]+$/;
function dup(what, list) {
  const seen = new Set();
  for (const x of list) {
    if (!x.id || !ID.test(x.id)) out.push(what + ': bad id ' + JSON.stringify(x.id));
    else if (seen.has(x.id)) out.push(what + ' twice: ' + x.id);
    seen.add(x.id);
    if (!x.label && !x.name) out.push(what + ' ' + x.id + ': no label');
  }
}
dup('module', modules); dup('profile', profiles); dup('template', templates); dup('origin', origins);
const mod = id => modules.find(m => m.id === id);
if (profiles.filter(p => p.default).length !== 1) out.push('exactly one profile must be the default');
for (const p of profiles) {
  for (const m of p.modules || []) {
    if (m === '*') continue;
    if (!mod(m)) out.push('profile ' + p.id + ': no module ' + m);
    else if (mod(m).planned) out.push('profile ' + p.id + ': ' + m + ' is only planned');
  }
  for (const t of p.templates || []) if (t !== '*' && !templates.some(x => x.id === t)) out.push('profile ' + p.id + ': no template ' + t);
  if (!['lista', 'kartyak'].includes(p.list || 'lista')) out.push('profile ' + p.id + ': list is lista or kartyak');
  if (!p.premise) out.push('profile ' + p.id + ': no premise');
}
for (const o of origins) {
  if (o.mirror && !o.link && !o.planned) out.push('origin ' + o.id + ': a mirror needs a link back');
  if (o.color && !/^#[0-9a-f]{6}$/i.test(o.color)) out.push('origin ' + o.id + ': colour is #rrggbb');
}
if (!origins.some(o => o.id === 'kezi')) out.push('origin kezi (notes written in the app) is missing');

// the list kit (WP M78): units, categories, suggested items of the Listák view
const lfile = path.join(path.dirname(file), 'listkit.json');
let lk = null;
if (fs.existsSync(lfile)) {
  try { lk = JSON.parse(fs.readFileSync(lfile, 'utf8')); } catch (e) { out.push('listkit: cannot read: ' + e.message); }
}
if (lk) {
  const L = require('../lib/notelist.js');
  try { L.kitFrom(lk); } catch (e) { out.push('listkit: ' + e.message); }
  const units = lk.units || [], cats = lk.categories || [], items = lk.items || [];
  const aliases = new Map();
  for (const u of units) {
    if (!u.id) out.push('listkit: a unit without id');
    for (const a of (u.aliases || []).concat([u.id])) {
      const f = L.fold(a);
      if (aliases.has(f) && aliases.get(f) !== u.id) out.push('listkit: alias ' + a + ' means both ' + aliases.get(f) + ' and ' + u.id);
      aliases.set(f, u.id);
    }
    if (u.step != null && !(u.step > 0)) out.push('listkit: unit ' + u.id + ': step must be > 0');
  }
  const cseen = new Set();
  for (const c of cats) {
    if (!c.id || !ID.test(c.id)) out.push('listkit: bad category id ' + JSON.stringify(c.id));
    else if (cseen.has(c.id)) out.push('listkit: category twice: ' + c.id);
    cseen.add(c.id);
    if (!c.label) out.push('listkit: category ' + c.id + ': no label');
    if (c.color && !/^#[0-9a-f]{6}$/i.test(c.color)) out.push('listkit: category ' + c.id + ': colour is #rrggbb');
  }
  if (cats.filter(c => c.fallback).length !== 1) out.push('listkit: exactly one category must be the fallback');
  for (const i of items) {
    if (!i.name) out.push('listkit: an item without name');
    if (i.cat && !cseen.has(i.cat)) out.push('listkit: item ' + i.name + ': no category ' + i.cat);
    if (i.unit && !units.some(u => u.id === i.unit)) out.push('listkit: item ' + i.name + ': no unit ' + i.unit);
  }
}

if (out.length) { out.forEach(l => console.error('noteskit: ' + l)); process.exit(1); }
console.log('noteskit: OK (' + modules.length + ' modules, ' + profiles.length + ' versions, ' + templates.length + ' templates, ' + origins.length + ' origins)' + (lk ? '; listkit: ' + (lk.units || []).length + ' units, ' + (lk.categories || []).length + ' categories, ' + (lk.items || []).length + ' items' : ''));
