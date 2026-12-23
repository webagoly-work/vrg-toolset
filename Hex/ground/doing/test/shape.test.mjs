// The rules about the files themselves.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CODES, NEEDS, STEPS } from '../core/index.mjs';

const at = p => new URL('../' + p, import.meta.url), core = fs.readdirSync(at('core')).map(f => [f, fs.readFileSync(at('core/' + f), 'utf8')]), spec = fs.readFileSync(at('SPEC.md'), 'utf8');
test('the core uses only itself and layer 1, and calls nothing of Node or the browser', () => {
  for (const [f, s] of core) {
    for (const [, from] of s.matchAll(/^(?:import|export)\b[^\n]*?\bfrom '([^']+)'|\bimport\s*\(([^)]*)\)/gm)) assert.match(from, /^(\.\/[a-z0-9-]+|\.\.\/\.\.\/matter\/core\/index)\.mjs$/, `${f} imports ${from}`);
    const bad = s.replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''").match(/\b(?:process|require|Buffer|globalThis|window|document|navigator|crypto|fetch|setTimeout|setInterval|Intl|Date|console|eval|Function)\b|Math\.random/);
    assert.equal(bad && bad[0], null, f);
    assert.doesNotMatch(s, /\?\?=|\|\|=|&&=|\.at\(|\.hasOwn\(|structuredClone|replaceAll|\.findLast|\.toSorted/, f);
  }
});
test('SPEC.md names every state, need and code', () => {
  for (const x of [...Object.keys(STEPS), ...Object.keys(NEEDS), ...Object.keys(CODES)]) assert.ok(spec.includes('`' + x + '`'), x);
  for (const [, x] of core.map(c => c[1]).join('\n').matchAll(/'((?:power|memory|limit|budget|after)\.[a-z-]+)'/g)) assert.ok(spec.includes('`' + x + '`'), x);
});
