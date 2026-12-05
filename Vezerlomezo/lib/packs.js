// packs.js — Vezérlőmező: launch packs on disk (`control/launch/<id>.json`, `vrg-launch` v1). Definitions live in the repo
// (reviewed and versioned like the driver specs of MULTI-LEVEL-CONTROL); a file of another format is listed as refused, never read.
//   const P = require('./packs.js')
//   P.list(dir) → { packs:[pack], refused:[file] }        P.save(dir, obj) → { ok, pack } | { ok:false, hu }
// Nothing is deleted: saving under an existing id first copies the old file to <dir>/_previous/<id>-<stamp>.json.
'use strict';
const nodeFs = require('fs'), path = require('path');
const M = require('../model.js');

function list(dir, fs = nodeFs) {
  const packs = [], refused = [];
  let names = [];
  try { names = fs.readdirSync(dir).filter(n => n.endsWith('.json')).sort(); } catch (e) { return { packs, refused }; }
  for (const n of names) {
    let obj = null;
    try { obj = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')); } catch (e) { obj = null; }
    const p = M.readPack(obj);
    if (p) packs.push(p); else refused.push(n);
  }
  return { packs, refused };
}

function save(dir, obj, { fs = nodeFs, now = () => new Date() } = {}) {
  const p = M.readPack(obj);
  if (!p) return { ok: false, hu: 'Ez nem indítócsomag (format: vrg-launch, version: 1 kell).' };
  const json = JSON.stringify(p, null, 2) + '\n';
  if (json.length > 256 * 1024) return { ok: false, hu: 'Túl nagy csomag.' };
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, p.id + '.json');
  if (fs.existsSync(file)) {
    const prev = path.join(dir, '_previous');
    fs.mkdirSync(prev, { recursive: true });
    fs.copyFileSync(file, path.join(prev, p.id + '-' + now().toISOString().replace(/[:.]/g, '-') + '.json'));
  }
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, json);
  fs.renameSync(tmp, file);
  return { ok: true, pack: p };
}

module.exports = { list, save };
