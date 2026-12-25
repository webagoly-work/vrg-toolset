// The rules about the files themselves: nothing from outside, nothing from a layer above, the README complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CODES } from '../core/index.mjs';

const dir = new URL('../core/', import.meta.url), core = fs.readdirSync(dir).map(f => [f, fs.readFileSync(new URL(f, dir), 'utf8')]), readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
test('the core imports only itself and layer 1, and calls nothing of Node or the browser', () => {
  for (const [f, s] of core) {
    for (const [, from] of s.matchAll(/^(?:import|export)\b[^\n]*? from '([^']+)'/gm)) assert.match(from, /^(\.|\.\.\/\.\.\/matter\/core)\/[a-z0-9-]+\.mjs$/, `${f} imports ${from}`);
    assert.doesNotMatch(s, /\bimport\s*[(']/, `${f}: every import is a line of its own with from`);
    const code = s.replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
    const bad = code.match(/\b(?:process|require|Buffer|globalThis|window|document|navigator|crypto|fetch|setTimeout|TextEncoder|TextDecoder|Intl|localeCompare|normalize|Date|console|performance)\b|Math\.random/);
    assert.equal(bad && bad[0], null, f);
  }
});
test('the core avoids syntax newer than 2020, for older WebViews', () => { for (const [f, s] of core) assert.doesNotMatch(s, /\?\?=|\|\|=|&&=|\.at\(\d|\.at\(-|\.hasOwn\(|#[a-z]+\s*[=(;]|structuredClone|replaceAll|\.findLast|\.toSorted/, f); });
test('every refusal in the code is in the list, and the README names every file and code', () => {
  for (const [f, s] of core) { for (const [, code] of s.matchAll(/fail\('([a-z.]+)'/g)) assert.ok(CODES[code], `${f}: ${code}`); assert.ok(readme.includes(f), f); }
  for (const c of Object.keys(CODES)) assert.ok(readme.includes('`' + c + '`'), c);
});
