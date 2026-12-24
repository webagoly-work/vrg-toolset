import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { readRecord } from '../connectors/claude-code/records.mjs';
import { readFacts } from '../connectors/claude-code/scan.mjs';
import { SLICE, COLS, MAX, WINDOW, columns, flameOf, colour, paint } from '../features/sessions/heat.mjs';

// made-up records only. NOW is the last moment of a slice, so the columns of both strips begin at the same times.
const NOW = Math.floor(Date.parse('2026-01-05T10:00:00Z') / SLICE) * SLICE - 1;
const row = (ago, content, type = 'assistant', o) => JSON.stringify({ type, timestamp: new Date(NOW - ago * 1000).toISOString(), message: { role: type, content }, ...o }) + '\n';
const use = (name, input = {}) => [{ type: 'tool_use', id: name + Math.random(), name, input }], failed = [{ type: 'tool_result', tool_use_id: 'x', is_error: true, content: 'x' }];
const RECORD = row(4000, use('Edit')) + row(470, use('Read')) + row(300, use('Bash', { command: 'npm test' })) + row(290, failed, 'user') + row(200, [{ type: 'thinking', thinking: 'x' }, { type: 'text', text: 'x' }])
  + row(130, use('Agent')) + row(100, use('WebFetch')) + row(65, use('Bash', { command: 'git commit -m "x"' })) + [1, 2, 3, 4, 5].map(n => row(20 + n, use('Edit'))).join('') + row(5, use('Edit'));

test('heat: the same measure as the strip of the VRG terminals', () => {
  const { strip, heatRgb, SLICE: slice, HEAT_MAX } = createRequire(import.meta.url)('../../../tools/living/strip.js');
  assert.deepEqual([SLICE, MAX], [slice, HEAT_MAX]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-heat-')), file = path.join(dir, 'a.jsonl');
  try {
    fs.writeFileSync(file, RECORD);
    const theirs = [...strip(file, { ansi: true, now: NOW, others: 0, cols: COLS }).matchAll(/\x1b\[48;2;(\d+);(\d+);(\d+)m/g)].map(m => m.slice(1).map(Number));
    const { fuel, bad } = columns(readRecord(RECORD).heat, NOW);
    assert.equal(theirs.length, COLS);
    assert.deepEqual(fuel.map((h, c) => (bad[c] ? [200, 40, 60] : heatRgb(h))), theirs);
    assert.ok(bad.filter(Boolean).length === 1 && Math.max(...fuel) === MAX);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('heat: only the last 8 minutes go to the page, and they cool by the clock alone', () => {
  const { heat } = readRecord(RECORD);
  assert.ok(heat.length < COLS && heat.every(([no]) => no > Math.floor(NOW / SLICE) - COLS), 'the edit of an hour ago is left out');
  assert.equal(columns(heat, NOW).lit, true);
  assert.equal(columns(heat, NOW + 3 * SLICE).fuel[COLS - 4], columns(heat, NOW).fuel[COLS - 1]);
  assert.equal(columns(heat, NOW + WINDOW).lit, false);
  assert.deepEqual([readRecord('').heat, columns(undefined, NOW).lit], [[], false]);
});
test('heat: a helper\'s work counts, and does not end the turn', () => {
  const f = readRecord(row(30, use('Bash', { command: 'x' })) + row(5, use('Edit'), 'assistant', { isSidechain: true }));
  assert.deepEqual([columns(f.heat, NOW).fuel.at(-1), f.turn], [9, 'open']);
});
test('heat: of a long and busy record enough is read for the whole strip', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-heat-')), file = path.join(dir, 'a.jsonl'), wide = [{ type: 'tool_result', tool_use_id: 'x', content: 'x'.repeat(100_000) }];
  try {
    fs.writeFileSync(file, row(9000, 'Az eleje', 'user') + row(8000, wide, 'user') + row(440, use('Edit')) + Array.from({ length: 8 }, (x, i) => row(300 - i * 30, wide, 'user')).join('') + row(5, use('Read')));
    assert.equal(columns((await readFacts(file, NOW)).heat, NOW).fuel.filter(Boolean).length, 2);
    assert.equal(columns((await readFacts(file, NOW + 9e6)).heat, NOW).fuel.filter(Boolean).length, 1, 'an old one is not read further back for it');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('heat: the flame is never hotter than what burns beside it, and stands still when asked', () => {
  const { heat } = readRecord(RECORD), { fuel } = columns(heat, NOW), node = { style: {} };
  for (let i = 0; i < 200; i++) flameOf(fuel).forEach((h, c) => assert.ok(h >= 0 && h <= Math.max(fuel[c], fuel[Math.min(COLS - 1, c + 1)])));
  assert.deepEqual(flameOf(Array(COLS).fill(0)), Array(COLS).fill(0), 'nothing burns where nothing happened');
  assert.equal(paint(node, heat, NOW, true), true);
  const calm = node.style.background, [above, below] = calm.split(' top / '); paint(node, heat, NOW, true);
  assert.equal(node.style.background, calm); assert.match(below, /var\(--hx-stop\)/); assert.doesNotMatch(above, /hx-stop/);
  for (let h = 0; h <= MAX; h += .5) assert.match(colour(h), /^(var\(--hx-hair\)|color-mix\(in oklab, var\(--hx-\w+\) \d+%, var\(--hx-\w+\)\))$/);
});
