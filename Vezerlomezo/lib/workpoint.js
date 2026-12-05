// workpoint.js — Vezérlőmező P6 (E8): the per-folder work point file. Like direnv's .envrc: entering a work line selects its
// launch pack and its ModKit profile. The file sits in the work line's root (the main checkout or a worktree) and is ignored
// by git (.gitignore), so each lane keeps its own and nothing of it reaches the repo.
//   { "format": "vrg-workpoint", "version": 1, "pack": "go-mobile", "profile": "figyelo", "note": "…", "saved": "…" }
//   WP.read(dir) → { ok:true, pack, profile, note, saved } | { ok:false, hu } (a file that is there but wrong) | null (no file)
//   WP.check(obj) → [error]         WP.write(dir, { pack, profile, note }) → { ok, file } | { ok:false, hu }
'use strict';
const fs = require('fs'), path = require('path');

const FILE = '.vrg-workpoint.json';
const FORMAT = 'vrg-workpoint', VERSION = 1;
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

function check(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return ['nem objektum'];
  if (o.format !== FORMAT) return ["ismeretlen formátum: '" + o.format + "'"];
  if (o.version !== VERSION) return ['ismeretlen változat: ' + o.version];
  const e = [];
  if (o.pack !== undefined && o.pack !== '' && !ID.test(String(o.pack))) e.push('pack: rossz azonosító');
  if (o.profile !== undefined && o.profile !== '' && !ID.test(String(o.profile))) e.push('profile: rossz azonosító');
  if (!o.pack && !o.profile) e.push('se csomag, se profil');
  if (o.note !== undefined && typeof o.note !== 'string') e.push('note: szöveg');
  return e;
}

function read(dir) {
  if (!dir) return null;
  const f = path.join(dir, FILE);
  let raw;
  try { raw = fs.readFileSync(f, 'utf8'); } catch (e) { return null; }
  let o;
  try { o = JSON.parse(raw.replace(/^﻿/, '')); } catch (e) { return { ok: false, hu: FILE + ': nem olvasható JSON.' }; }
  const err = check(o);
  if (err.length) return { ok: false, hu: FILE + ': ' + err.join('; ') + '.' };
  return { ok: true, pack: o.pack || '', profile: o.profile || '', note: String(o.note || '').slice(0, 200), saved: String(o.saved || '') };
}

function write(dir, { pack = '', profile = '', note = '' } = {}, now = () => new Date()) {
  const o = { format: FORMAT, version: VERSION, pack: String(pack || ''), profile: String(profile || ''), note: String(note || '').slice(0, 200), saved: now().toISOString() };
  const err = check(o);
  if (err.length) return { ok: false, hu: 'Munkapont: ' + err.join('; ') + '.' };
  if (!dir || !fs.existsSync(dir)) return { ok: false, hu: 'A munkavonal mappája nincs meg.' };
  const f = path.join(dir, FILE);
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(o, null, 2) + '\n');
  fs.renameSync(tmp, f);
  return { ok: true, file: f, workpoint: { ok: true, pack: o.pack, profile: o.profile, note: o.note, saved: o.saved } };
}

module.exports = { FILE, FORMAT, VERSION, check, read, write };
