// The rules about the files themselves: nothing from outside, the generated parts up to date, the spec complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { at } from './lib.mjs';
import { calls } from '../calls.mjs';
import { CODES, needs, text, typed } from '../core/index.mjs';
import { names } from '../core/kinds.mjs';

const core = fs.readdirSync(at('core')).map(f => [f, fs.readFileSync(at('core/' + f), 'utf8')]), spec = fs.readFileSync(at('SPEC.md'), 'utf8');
test('the core imports only itself and calls nothing of Node or the browser', () => {
  for (const [f, s] of core) {
    for (const [, from] of s.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)) assert.match(from, /^\.\/[a-z0-9-]+\.mjs$/, `${f} imports ${from}`);
    const code = s.replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
    const bad = code.match(/\b(?:process|require|Buffer|globalThis|window|document|navigator|crypto|fetch|setTimeout|TextEncoder|TextDecoder|Intl|localeCompare|Date|console|performance)\b|Math\.random/);
    assert.equal(bad && bad[0], null, f);
  }
});
test('the core avoids syntax newer than 2020, for older WebViews', () => {
  for (const [f, s] of core) assert.doesNotMatch(s, /\?\?=|\|\|=|&&=|\.at\(|\.hasOwn\(|#[a-z]+\s*[=(;]|structuredClone|replaceAll|\.findLast|\.toSorted/, f);
});
test('the unit table in the code and in SPEC.md comes from units.json', () => { execFileSync(process.execPath, [at('tools/build-units.mjs'), '--check']); });
test('SPEC.md names every function, kind, need and every code a vector can ask for', () => {
  for (const n of Object.keys(calls({}))) assert.ok(spec.includes(n), n);
  for (const [n, [takes]] of Object.entries(calls({}))) assert.ok(spec.includes(`| \`${n}\` | ${takes || 'nothing'} |`), `the call table in §12: ${n}`);
  for (const k of [...names(), ...Object.keys(needs.NEEDS)]) assert.ok(spec.includes(k), k);
  for (const c of Object.keys(CODES).filter(c => !['argument', 'value.kind', 'host.missing', 'host.clock', 'plain.text'].includes(c))) assert.ok(spec.includes(c), c);
  assert.equal(typed('colour', 'x').text, 'x'); assert.equal(text.same('a', 'a'), true);
});
