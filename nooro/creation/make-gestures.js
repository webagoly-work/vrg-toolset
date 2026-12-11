#!/usr/bin/env node
// Writes the first nooro/creation/gestures.json: the base strokes as point lists on a 0..100 grid, drawn here from
// plain curves. The JSON is the source from then on: a new gesture (one learnt from a ghost, say) is a new entry with
// its own points, recorded from a real stroke or written by hand; this script is only how the first seven were made.
//   node nooro/creation/make-gestures.js          (overwrites gestures.json)
'use strict';
const fs = require('fs'), path = require('path');

const r1 = v => Math.round(v * 10) / 10;
const P = (n, f) => Array.from({ length: n }, (_, i) => { const [x, y] = f(i / (n - 1)); return [r1(x), r1(y)]; });
const arc = deg => P(24, t => { const a = Math.PI + t * deg * Math.PI / 180; return [50 + 50 * Math.cos(a), 50 + 50 * Math.sin(a)]; });
const spiral = turns => P(48, t => { const a = t * turns * 2 * Math.PI, r = 50 * (1 - 0.9 * t); return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; });
const zigzag = (segs, amp) => P(segs + 1, t => [100 * t, Math.round(t * segs) % 2 ? 0 : amp]);
const wave = (periods, amp) => P(40, t => [100 * t, 50 + amp * Math.sin(t * periods * 2 * Math.PI)]);

const data = {
  format: 'nooro-gestures',
  version: 1,
  about: 'The base strokes of the creation engine (nooro/CREATION-ENGINE.md). Points are [x, y] on a 0..100 grid, y down. ' +
    'Each variant is expanded into "rotate" copies round the circle and, with "mirror", its mirror image: $P compares ' +
    'shapes without rotating them. "requires" names measured features the stroke must show (turns: net turns, either sense; closure 0..1; corners; bend: the farthest stray from the straight chord, over the size; oneWay: net turning over total turning, 1 for an arc, near 0 for a wave), a miss costs a fifth of the score. A gesture with a "rule" instead of variants is measured, not matched (the point). ' +
    'The set itself is an open question (CREATION-ENGINE.md): these seven are a start, not a decision.',
  gestures: [
    { name: 'line', requires: { bend: [null, 0.08] }, variants: [{ id: 'straight', rotate: 24, points: P(8, t => [100 * t, 50]) }] },
    { name: 'arc', requires: { oneWay: [0.6, null] }, variants: [
      { id: 'half', rotate: 16, points: arc(180) },
      { id: 'shallow', rotate: 16, points: arc(110) },
      { id: 'wide', rotate: 16, points: arc(250) }] },
    { name: 'ring', requires: { turns: [null, 1.35], closure: [0.7, null] }, variants: [
      { id: 'round', rotate: 1, points: arc(360) },
      { id: 'oval', rotate: 8, points: P(32, t => [50 + 50 * Math.cos(2 * Math.PI * t), 50 + 32 * Math.sin(2 * Math.PI * t)]) }] },
    { name: 'spiral', requires: { turns: [1.25, null] }, variants: [
      { id: 'two-turns', rotate: 8, mirror: true, points: spiral(2.2) },
      { id: 'loose', rotate: 8, mirror: true, points: spiral(1.5) }] },
    { name: 'zigzag', requires: { corners: [2, null] }, variants: [
      { id: 'three', rotate: 16, points: zigzag(3, 40) },
      { id: 'four', rotate: 16, points: zigzag(4, 40) },
      { id: 'five', rotate: 16, points: zigzag(5, 45) },
      { id: 'six', rotate: 16, points: zigzag(6, 30) },
      { id: 'tall', rotate: 16, points: zigzag(4, 70) }] },
    { name: 'wave', requires: { bend: [0.06, null], corners: [null, 2], oneWay: [null, 0.5] }, variants: [
      { id: 'one-and-half', rotate: 16, points: wave(1.5, 20) },
      { id: 'two', rotate: 16, points: wave(2, 20) },
      { id: 'flat', rotate: 16, points: wave(2, 11) },
      { id: 'deep', rotate: 16, points: wave(2.5, 30) },
      { id: 'three', rotate: 16, points: wave(3, 16) }] },
    { name: 'point', rule: { maxExtent: 12 } }
  ]
};

const out = path.join(__dirname, 'gestures.json');
// one variant per line keeps the file readable and its diffs small
const text = JSON.stringify(data, null, 2).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, '[$1, $2]')
  .replace(/"points": \[\s+([\s\S]*?)\s+\]/g, (m, body) => '"points": [' + body.replace(/\s*\n\s*/g, ' ') + ']');
fs.writeFileSync(out, text + '\n');
console.log('wrote ' + path.relative(process.cwd(), out));
