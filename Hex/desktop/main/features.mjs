// features.mjs: finds the features. A folder in features/ with a valid feature.json is a feature; a faulty one is reported, not loaded.
import fs from 'node:fs';
import path from 'node:path';
import { readManifest, sortFeatures } from '../core/manifest.mjs';

export function scanFeatures(root) {
  const features = [], problems = [];
  let entries = [];
  try { entries = fs.readdirSync(root, { withFileTypes: true }); } catch (e) { problems.push({ folder: '.', why: e.code }); }
  for (const e of entries) {
    if (!e.isDirectory() || /^[._]/.test(e.name)) continue;
    const dir = path.join(root, e.name);
    let raw;
    try { raw = JSON.parse(fs.readFileSync(path.join(dir, 'feature.json'), 'utf8').replace(/^\uFEFF/, '')); }
    catch (err) { problems.push({ folder: e.name, why: err.code === 'ENOENT' ? 'feature.json is missing' : 'feature.json cannot be read' }); continue; }
    const m = readManifest(raw, e.name);
    if (m.ok && !fs.existsSync(path.join(dir, m.feature.page))) { m.ok = false; m.why = 'the page "' + m.feature.page + '" is missing'; }
    if (m.ok && m.feature.phone.page && !fs.existsSync(path.join(dir, m.feature.phone.page))) { m.ok = false; m.why = 'the phone page "' + m.feature.phone.page + '" is missing'; }
    if (m.ok) features.push(m.feature); else problems.push({ folder: e.name, why: m.why });
  }
  return { features: sortFeatures(features), problems };
}
