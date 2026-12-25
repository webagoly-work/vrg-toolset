import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { at } from './lib.mjs';

const run = (args, input = '') => new Promise(done => {
  const p = spawn(process.execPath, [at('cli.mjs'), ...args]), out = [], err = [];
  p.stdout.on('data', b => out.push(b)); p.stderr.on('data', b => err.push(b)); p.stdin.on('error', () => {}); p.stdin.end(input);
  p.on('close', code => done({ code, raw: Buffer.concat(out), out: Buffer.concat(out).toString('utf8').trimEnd(), err: Buffer.concat(err).toString('utf8') }));
});
test('answers, refusals and wrong commands', async () => {
  const rows = await Promise.all([[['number.add', '0.1', '0.2']], [['unit.convert', '2.5 km', 'm']], [['number.read', '1,5']], [['number.add', '1']], [['nosuch']], [['time.addDays', '2026-12-22', '1.5']], [['time.doubts', '2026-12-22T00:00:00Z', '{bad']],
    [['text.sort', '-'], 'zsák\nősz\nzebra\nóra\n'], [['fingerprint.ofValue', '-'], '{"b":2.0,"a":1}'], [['explain', 'time.gap']], [['explain', 'x']], [['id.make']], [['help']], [['test']], [['text.sort', '-', 'hu-windows-1'], 'file10\nfile2\n'], [['text.sort', '-', 'windows'], 'a\n']].map(a => run(...a)));
  const [add, km, comma, few, none, days, facts, sorted, print, gap, what, id, help, vectors, windows, unknown] = rows;
  assert.equal(add.out, '0.3'); assert.equal(km.out, '2500 m'); assert.equal(comma.code, 1); assert.match(comma.err, /refused \(number\.text\).*\n.*decimal comma/); assert.equal(comma.out, '');
  assert.equal(few.code, 2); assert.match(few.err, /takes <number> <number>, got 1/); assert.equal(none.code, 2); assert.equal(days.code, 1); assert.equal(facts.code, 1);
  assert.equal(sorted.out, 'óra\nősz\nzebra\nzsák'); assert.match(print.out, /^sha-256:[0-9a-f]{64}$/); assert.match(gap.out, /put forward/); assert.equal(what.code, 2);
  assert.match(id.out, /^[0-9A-Z]{4}(-[0-9A-Z]{4}){4}$/); assert.match(help.out, /fingerprint\.matches/); assert.match(help.out, /hu-linux-1 /);
  assert.equal(windows.out, 'file2\nfile10'); assert.equal(unknown.code, 1); assert.match(unknown.err, /text\.order.*hu-windows-1/); assert.equal(unknown.out, '');
  assert.equal(vectors.code, 0, vectors.out);
});
test('files: fingerprint, checking, and a value through CBOR and back', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-matter-')), f = path.join(dir, 'árvíztűrő.json'), c = path.join(dir, 'v.cbor');
  try {
    fs.writeFileSync(f, '{ "ár": 1500.50, "nap": {"$date":"2026-12-22"} }\n');
    const print = await run(['file', f]); assert.match(print.out, /^sha-256:/);
    const [same, cbor, missing, hex] = await Promise.all([run(['file', f, print.out]), run(['value', f, 'cbor']), run(['file', path.join(dir, 'none')]), run(['value', f, 'hex'])]);
    assert.equal(same.out, 'the same'); assert.equal(missing.code, 2); assert.match(missing.err, /no such file/); assert.equal(cbor.raw.toString('hex'), hex.out);
    fs.writeFileSync(c, cbor.raw); fs.appendFileSync(f, ' ');
    const [changed, back] = await Promise.all([run(['file', f, print.out]), run(['value', c])]);
    assert.equal(changed.code, 1); assert.match(changed.out, /^different/); assert.equal(back.out, '{"nap":{"$date":"2026-12-22"},"ár":1500.5}');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
