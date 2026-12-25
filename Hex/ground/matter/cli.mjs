#!/usr/bin/env node
// Layer 1 without a screen: plain text in, plain text out.   node cli.mjs help
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CODES, MatterError, bytes, fingerprint, plain, text, value } from './core/index.mjs';
import host from './host/today.mjs';
import { calls } from './calls.mjs';

const HELP = `HEX foundation, layer 1: Matter

  <function> <inputs>          any function below, by its name in SPEC.md
  file <path> [fingerprint]    the fingerprint of a file, or whether it still has that one
  value <path> [to]            read a value from a JSON text file (or .cbor) and write it as
                               text (default), pretty, hex, cbor or fingerprint
  explain [code]               what an error code means; all codes without one
  test                         run the test vectors on this machine

An input of - is read from standard input. An input of @path is read from a UTF-8 file. Write @@ for a real @ at the start.
Exit code: 0 answered, 1 refused (or the file does not match), 2 the command itself was wrong.

  node cli.mjs number.divide 100 3 0.01 half-away
  node cli.mjs unit.convert "2.5 km" m
  node cli.mjs time.resolve 2026-10-25T02:30 Europe/Budapest later
  node cli.mjs text.sort @names.txt hu-windows-1
  node cli.mjs id.make

Functions:`;
const table = calls(host);
class Usage extends Error {}
const put = s => fs.writeSync(1, s);
const line = s => put(s + '\n');
const readFile = p => { try { return fs.readFileSync(p === '-' ? 0 : p); } catch (e) { throw new Usage(`cannot read ${p === '-' ? 'standard input' : p}: ${e.code === 'ENOENT' ? 'no such file' : e.message}`); } };
const input = a => (a === '-' ? text.decode(readFile('-')).replace(/\r?\n$/, '') : a.startsWith('@@') ? a.slice(1) : a.startsWith('@') ? text.decode(readFile(a.slice(1))).replace(/\r?\n$/, '') : a);

const commands = {
  help() {
    line(HELP); for (const [name, [args]] of Object.entries(table)) line(`  ${name}${args && ' ' + args.replace(/\S+/g, a => (a.endsWith('?') ? `[${a.slice(0, -1)}]` : `<${a}>`))}`);
    line('\nOrders for sorting (the first is used when none is named):\n'); for (const o of text.orders()) line(`  ${o.name.padEnd(14)}${o.like}`);
  },
  file(path, want) {
    if (!path) throw new Usage('file needs a path');
    if (want) fingerprint.read(want);
    let got;
    if (path === '-') got = fingerprint.ofBytes(readFile('-'));
    else {                                                                                 // in pieces, so that size does not matter
      let fd; try { fd = fs.openSync(path, 'r'); } catch (e) { throw new Usage(`cannot read ${path}: ${e.code === 'ENOENT' ? 'no such file' : e.message}`); }
      try { const f = fingerprint.begin(), b = new Uint8Array(1 << 20); for (let n; (n = fs.readSync(fd, b)) > 0;) f.add(b.subarray(0, n)); got = f.end(); } catch (e) { throw new Usage(`cannot read ${path}: ${e.message}`); } finally { fs.closeSync(fd); }
    }
    if (!want) return line(got);
    if (want.split(':')[0] !== 'sha-256') throw new MatterError('fingerprint.unknown-algorithm', `unknown method ${want.split(':')[0]}`);
    line(got === want ? 'the same' : `different: the file now has ${got}`);
    return got === want ? 0 : 1;
  },
  value(path, to = 'text') {
    if (!path) throw new Usage('value needs a path');
    const out = { text: v => line(plain.write(v)), pretty: v => line(plain.write(v, { indent: 2 })), hex: v => line(bytes.toHex(value.encode(v))), cbor: v => { fs.writeSync(1, value.encode(v)); }, fingerprint: v => line(fingerprint.ofValue(v)) };
    if (!Object.keys(out).includes(to)) throw new Usage(`value can write ${Object.keys(out).join(', ')}, not ${to}`);
    const raw = readFile(path);
    out[to](/\.cbor$/i.test(path) ? value.decode(raw) : plain.read(text.decode(raw)));
  },
  explain(code) {
    if (code && !Object.keys(CODES).includes(code)) throw new Usage(`there is no error code ${code}`);
    for (const c of code ? [code] : Object.keys(CODES)) line(`${c}\n  ${CODES[c]}`);
  },
  async test() {
    const { runVectors } = await import('./test/run-vectors.mjs');
    const r = runVectors(JSON.parse(fs.readFileSync(fileURLToPath(new URL('vectors.json', import.meta.url)), 'utf8')));
    for (const f of r.failed) line(`WRONG ${f.call} ${f.in}\n  expected ${JSON.stringify(f.want)}\n  got      ${JSON.stringify(f.got)}`);
    line(`${r.total - r.failed.length} of ${r.total} right`);
    return r.failed.length ? 1 : 0;
  },
};

async function main([name = 'help', ...args]) {
  if (name === '--help' || name === '-h') name = 'help';
  if (Object.keys(commands).includes(name)) return await commands[name](...args) || 0;
  if (!Object.keys(table).includes(name)) {
    const near = Object.keys(table).filter(k => k.toLowerCase().includes(name.toLowerCase()));
    throw new Usage(`there is no function ${name}` + (near.length ? `; did you mean ${near.join(', ')}?` : '. Try: help'));
  }
  const [shape, run] = table[name], names = shape.split(' ').filter(Boolean), must = names.filter(n => !n.endsWith('?')).length;
  if (args.length < must || args.length > names.length) throw new Usage(`${name} takes ${names.length ? names.map(n => (n.endsWith('?') ? `[${n.slice(0, -1)}]` : `<${n}>`)).join(' ') : 'no input'}, got ${args.length}`);
  const out = run(...args.map(input));
  line(typeof out === 'string' ? out : JSON.stringify(out));
  return 0;
}

try { process.exitCode = await main(process.argv.slice(2)); } catch (e) {
  if (e instanceof MatterError) { fs.writeSync(2, `refused (${e.code}): ${e.message}\n${e.hint}\n`); process.exitCode = 1; }
  else if (e instanceof Usage) { fs.writeSync(2, e.message + '\n'); process.exitCode = 2; }
  else if (e.code !== 'EPIPE') throw e;
}
