#!/usr/bin/env node
// Builds HexCE for the device: node HexCE/build.js   (HEXCE_TCC = the arm-wince-tcc.exe, or as first argument)
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const tcc = process.argv[2] || process.env.HEXCE_TCC;
if (!tcc || !fs.existsSync(tcc)) { console.error('arm-wince-tcc.exe not found. See HexCE/README.md, "Compiler".'); process.exit(1); }
const out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true });
const exe = path.join(out, 'hexce.exe');
execFileSync(tcc, ['-nostdlib', '-nostdinc', '-I' + path.join(__dirname, 'src'), '-o', exe, path.join(__dirname, 'src', 'hexce.c'), path.join(__dirname, 'src', 'coredll.def')], { stdio: 'inherit' });
const b = fs.readFileSync(exe), pe = b.readUInt32LE(0x3c);
if (b.readUInt16LE(pe + 4) !== 0x1c0 || b.readUInt16LE(pe + 24 + 68) !== 9) { console.error('Not an ARM Windows CE program'); process.exit(1); }
console.log(`${exe}: ARM, Windows CE, ${b.length} bytes`);
