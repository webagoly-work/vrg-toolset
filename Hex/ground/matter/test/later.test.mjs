// SPEC §7.1: what version 1 stored keeps its bytes and its fingerprint in every later version. A made-up version 2 is built in the temp
// folder, once by the rules and once against each of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { at, vectors } from './lib.mjs';
import { rng } from './random.mjs';
import * as V1 from '../core/index.mjs';

// Texts version 1 accepts: names it knows, and names only a later version will know.
function stored() {
  const r = rng(7), hex = n => Array.from({ length: n }, () => '0123456789abcdef'[r.below(16)]).join(''), out = [];
  for (const u of ['kWh/m2', 'kW.h/m2', 'W/mK', 'W/(m.K)', 'parsec', 'pc', 'kwh', 'L/h', '[hp]', 'kWh', 'mm2', 'l']) for (const n of ['5', '0.5', '-3', '1e-300']) out.push(['quantity', `${n} ${u}`]);
  for (const t of ['Kis.Pista@Example.hu', 'kis.pista@example.hu', '', ' x ', 'not an address', 'É']) out.push(['email', t], ['colour', t]);
  for (const m of ['sha-512', 'sha-256', 'sha3-256', 'blake3', 'k13-256', 'own-1']) for (const n of [32, 40, 64, 128]) out.push(['fingerprint', `${m}:${hex(n)}`]);
  return out.map(([kind, t]) => JSON.stringify({ ['$' + kind]: t })).filter(t => { try { V1.plain.read(t); return true; } catch { return false; } });
}
// What V2 answers differently about them.
function changed(V2) {
  const print = (V, v) => V.bytes.toHex(V.value.encode(v)) + V.fingerprint.ofValue(v), bad = [];
  for (const t of stored()) {
    const v = V1.plain.read(t), b = V1.value.encode(v), want = print(V1, v); let bytes, text;
    try { bytes = print(V2, V2.value.decode(b)); } catch (e) { bytes = e.code; }
    try { text = print(V2, V2.plain.read(t)); } catch (e) { text = e.code; }
    if (bytes !== want || text !== want) bad.push(t);
  }
  return bad;
}
async function build(edits, use) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-later-'));
  try {
    for (const d of ['core', 'tools']) fs.cpSync(at(d), path.join(dir, d), { recursive: true });
    for (const f of ['units.json', 'SPEC.md', 'calls.mjs']) fs.copyFileSync(at(f), path.join(dir, f));
    for (const [f, from, to] of edits) { const p = path.join(dir, f), s = fs.readFileSync(p, 'utf8'); assert.equal(s.split(from).length, 2, `${f}: ${from}`); fs.writeFileSync(p, s.replace(from, () => to)); }
    const units = spawnSync(process.execPath, [path.join(dir, 'tools/build-units.mjs')], { encoding: 'utf8' });
    return await use(await import(pathToFileURL(path.join(dir, 'core/index.mjs')).href), units, dir);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const LAST = '{"code":"USD"', unit = row => ['units.json', LAST, `${JSON.stringify(row)},\n    ${LAST}`];
const kwh = { code: 'kW.h/m2', symbol: 'kWh/m²', kind: 'energy per area', times: '3600000', since: 2 };

test('a version 2 made by the rules reads everything version 1 stored, with the same bytes and fingerprints', () => build([
  unit({ ...kwh, also: ['kWh/m²'] }),
  ['core/kinds.mjs', 'const LATER = [];', "const LATER = ['email', 'colour'];"],
  ['core/fingerprint.mjs', "  if (name !== 'sha-256')", "  if (name === 'own-1') return want.endsWith('0');\n  if (name !== 'sha-256')"],
], async (V2, units, dir) => {
  assert.equal(units.status, 0, units.stderr);
  assert.deepEqual(changed(V2), []);
  assert.equal(V2.unit.write(V2.unit.convert('5 kWh/m²', 'kW.h/m2')), '5 kW.h/m2');      // it did learn the unit
  assert.throws(() => V1.unit.read('5 kWh/m²'), { code: 'unit.unknown' });
  // and all of version 1's vectors that have an answer keep it; a refusal may become an answer
  const { calls } = await import(pathToFileURL(path.join(dir, 'calls.mjs')).href), { hostOf } = await import('./run-vectors.mjs');
  const V = vectors(), table = calls(hostOf(V.zones)), input = x => (x && typeof x === 'object' && x.repeat ? x.repeat[0].repeat(x.repeat[1]) : x);
  for (const { call, cases } of V.groups) for (const c of cases) if ('out' in c) assert.deepEqual(table[call][1](...c.in.map(input)), c.out, `${call} ${JSON.stringify(c.in).slice(0, 200)}`);
}));
test('a version 2 that breaks a rule is caught', async () => {
  await build([unit({ ...kwh, also: ['kWh/m2'] })], (V2, units) => { assert.equal(units.status, 1); assert.match(units.stderr, /plain ASCII/); });
  await build([unit({ code: 'pc', symbol: 'pc', kind: 'length', times: '30856775814913673' })], (V2, units) => { assert.equal(units.status, 1); assert.match(units.stderr, /has no "since"/); });
  await build([['core/kinds.mjs', 'const READ = {', 'const READ = { email: t => t.toLowerCase(),']], V2 => assert.ok(changed(V2).length > 0));
  await build([['core/fingerprint.mjs', "const DIGITS = {", "const DIGITS = { blake3: 64,"]], V2 => assert.ok(changed(V2).length > 0));
});
