// R1, SPEC §10 (fingerprint), and what a later version does to bytes that version 1 wrote (§5, §7, §10).
//   node 11-fingerprint-and-later-versions.mjs
// The "later version" is a copy of core/ in the system's temp folder with three small additions; it is deleted at the end.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as V1 from '../../../../Hex/ground/matter/core/index.mjs';

const attempt = f => { try { return f(); } catch (e) { return e instanceof V1.MatterError || e.code ? 'ERROR ' + e.code : 'THROWS ' + e.message; } };
const say = (name, ...rest) => console.log(name.padEnd(40), ...rest);
const H64 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

// ---- 1. what fingerprint.read takes
for (const t of ['sha256:' + H64, 'sha-256:' + H64.slice(0, 62), 'sha256:' + H64.slice(0, 62), 'md5:' + H64.slice(0, 32), 'sha-1:' + H64.slice(0, 40), 'sha-256-128:' + H64.slice(0, 32),
  'sha-256-120:' + H64.slice(0, 30), 'x:' + H64, 'a-:' + H64, 'sha-256:' + H64.toUpperCase(), 'sha-512:' + H64]) say('1 read ' + t.slice(0, 26) + '…(' + t.split(':')[1].length + ')', String(attempt(() => V1.fingerprint.read(t))).slice(0, 30));
say('1 text form, capitals in the hex', attempt(() => V1.plain.write(V1.plain.read(`{"$fingerprint":"sha-256:${H64.toUpperCase()}"}`))));
say('1 text form, $bytes with capitals', attempt(() => V1.plain.write(V1.plain.read('{"$bytes":"00FF"}'))));
say('1 two typed values, one digest', V1.value.equal(V1.plain.read(`{"$fingerprint":"sha256:${H64}"}`), V1.plain.read(`{"$fingerprint":"sha-256:${H64}"}`)) ? 'equal' : 'different values, different fingerprints');

// ---- 2. a file and a value cannot be told apart by the fingerprint
{
  const v = V1.plain.read('{"a":1,"b":[true,null]}'), b = V1.value.encode(v);
  say('2 ofValue(v) = ofBytes(encode(v))', V1.fingerprint.ofValue(v) === V1.fingerprint.ofBytes(b));
}

// ---- 3. a later version: one unit row with an ASCII "also read" name, one new kind, one more known hash
const core = fileURLToPath(new URL('../../../../Hex/ground/matter/core/', import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-l1proof-'));
try {
  for (const f of fs.readdirSync(core)) fs.copyFileSync(path.join(core, f), path.join(dir, f));
  const patch = (file, from, to) => { const p = path.join(dir, file), s = fs.readFileSync(p, 'utf8'); if (!s.includes(from)) throw new Error('patch point gone in ' + file); fs.writeFileSync(p, s.replace(from, to)); };
  patch('units.mjs', '"units":[', '"units":[{"code":"kW.h/m2","symbol":"kWh/m²","kind":"energy per area","times":"3600000","also":["kWh/m2","kWh/m²"]},');
  patch('kinds.mjs', 'fingerprint: fingerprint.read };', 'fingerprint: fingerprint.read, email: t => t.toLowerCase() };');   // any kind with a canonical form
  patch('fingerprint.mjs', "{ 'sha-256': 32 }", "{ 'sha-256': 32, 'sha-512': 64 }");
  const V2 = await import(pathToFileURL(path.join(dir, 'index.mjs')).href);

  const cases = [
    ['3a quantity, unit unknown to v1', '{"$quantity":"5 kWh/m2"}'],
    ['3b quantity, same unit by its code', '{"$quantity":"5 kW.h/m2"}'],
    ['3c kind unknown to v1', '{"$email":"Kis.Pista@Example.hu"}'],
    ['3d hash unknown to v1, 32 bytes', `{"$fingerprint":"sha-512:${H64}"}`],
  ];
  for (const [name, json] of cases) {
    const v1 = V1.plain.read(json), b1 = V1.value.encode(v1), f1 = V1.fingerprint.ofValue(v1);
    say(name, json);
    say('   v1 stores', V1.plain.write(v1), f1.slice(0, 24) + '…');
    say('   v2 reads the bytes v1 stored', String(attempt(() => V2.plain.write(V2.value.decode(b1)))));
    const again = attempt(() => { const v2 = V2.plain.read(json); return V2.plain.write(v2) + ' ' + V2.fingerprint.ofValue(v2).slice(0, 24) + '…'; });
    say('   v2 reads the same JSON text', String(again), String(again).includes(f1.slice(0, 24)) ? '(same fingerprint)' : '(NOT the fingerprint v1 gave)');
  }
  // and the other way: what v2 wrote, v1 carries
  const b2 = V2.value.encode(V2.plain.read('{"$email":"kis.pista@example.hu"}'));
  say('3e v1 reads what v2 wrote', attempt(() => V1.plain.write(V1.value.decode(b2))));
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
