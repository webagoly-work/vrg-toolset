import test from 'node:test';
import assert from 'node:assert/strict';
import { vectors } from './lib.mjs';
import { runVectors } from './run-vectors.mjs';
import { calls } from '../calls.mjs';
import { CODES } from '../core/index.mjs';
import host from '../host/today.mjs';

test('every vector gives the written answer', () => { const r = runVectors(vectors()); assert.deepEqual(r.failed, []); assert.ok(r.total > 600); });
test('the vectors cover every function that has a fixed answer', () => {
  const have = new Set(vectors().groups.map(g => g.call));
  assert.deepEqual(Object.keys(calls(host)).filter(n => !have.has(n)), ['text.compare', 'unit.list', 'time.now', 'time.compareInstants']);
});
test('the vectors use only known error codes, and nearly all of them', () => {
  const used = new Set(vectors().groups.flatMap(g => g.cases.map(c => c.error).filter(Boolean)));
  assert.deepEqual([...used].filter(c => !(c in CODES)), []);
  assert.deepEqual(Object.keys(CODES).filter(c => !used.has(c)), ['number.float', 'value.kind', 'host.missing', 'host.clock']);
});
