// node --test tools/rajzmotor/ — the rajzmotor sketch: scene (room from a plan, scene check, cross-sheet check) and lint.
// The fixture is an invented room, not any client's: 4000 × 5000 mm, 150 mm walls, a door and a window.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('./scene.js');
const { lintSvg, lintSet } = require('./lint.js');

const DOC = {
  format: 'vplan', version: 1,
  project: {
    LH: { ground: 2600 }, DROPC: { ground: 100 },
    building: { walls: { ground: [
      { id: 'W1', x0: 850, y0: 850, x1: 5150, y1: 1000 },   // top (y = 1000 is the room's edge)
      { id: 'W2', x0: 850, y0: 6000, x1: 5150, y1: 6150 },  // bottom
      { id: 'W3', x0: 850, y0: 1000, x1: 1000, y1: 6000 },  // left
      { id: 'W4', x0: 5000, y0: 1000, x1: 5150, y1: 6000 }  // right
    ] } },
    data: {
      floors: [{ id: 'F1', level: 'ground', name: 'MINTASZOBA', poly: [[1000, 1000], [5000, 1000], [5000, 6000], [1000, 6000]] }],
      openings: [
        { id: 'B1', type: 'door', level: 'ground', x: 1700, y: 6075, ang: 0, w: 900, h: 2100, dtype: 'hinged' },
        { id: 'B2', type: 'window', level: 'ground', x: 925, y: 3000, ang: Math.PI / 2, w: 1200, h: 1400 },
        { id: 'B9', type: 'door', level: 'ground', x: 9000, y: 9000, ang: 0, w: 900, h: 2100 }        // another room
      ]
    }
  }
};

test('roomFromProject: unrotated room in room-local mm', () => {
  const s = S.roomFromProject(DOC, { room: 'MINTASZOBA' });
  assert.equal(s.format, 'vrg-scene'); assert.equal(s.version, 1);
  assert.deepEqual([s.room.w, s.room.d, s.room.h], [4000, 5000, 2500]);   // height = LH − suspended ceiling drop
  assert.deepEqual(s.room.poly[0], [0, 0]);
  assert.deepEqual(s.openings.map(o => o.id).sort(), ['B1', 'B2']);        // B9 belongs to another room
  const door = s.openings.find(o => o.id === 'B1'), win = s.openings.find(o => o.id === 'B2');
  assert.equal(door.side, 'back'); assert.equal(door.at, 700); assert.equal(door.w, 900);
  assert.equal(win.side, 'left'); assert.equal(win.at, 2000);
});

test('roomFromProject: turned 180° puts the far wall in front (u = x1 − x, v = y1 − y)', () => {
  const s = S.roomFromProject(DOC, { room: 'F1', rotate: 180 });
  assert.deepEqual([s.room.w, s.room.d], [4000, 5000]);
  const door = s.openings.find(o => o.id === 'B1'), win = s.openings.find(o => o.id === 'B2');
  assert.equal(door.side, 'front'); assert.equal(door.at, 3300);
  assert.equal(win.side, 'right'); assert.equal(win.at, 3000);
});

test('roomFromProject: a quarter turn swaps width and depth', () => {
  const s = S.roomFromProject(DOC, { room: 'MINTASZOBA', rotate: 90 });
  assert.deepEqual([s.room.w, s.room.d], [5000, 4000]);
  assert.throws(() => S.roomFromProject(DOC, { room: 'MINTASZOBA', rotate: 45 }), /rotate/);
  assert.throws(() => S.roomFromProject(DOC, { room: 'NINCS' }), /not on level/);
  assert.throws(() => S.roomFromProject({}, { room: 'X' }), /not a \.vplan/);
});

test('validateScene: format, objects, modes', () => {
  const s = S.roomFromProject(DOC, { room: 'MINTASZOBA' });
  s.modes = ['tv', 'mozi'];
  s.objects = [
    { id: 'sofa', kind: 'furniture', at: [2000, 4200], size: [2200, 900, 800] },
    { id: 'ring', kind: 'light', at: [2000, 2500, 2500], assumed: true, modes: { tv: true, mozi: false } }
  ];
  assert.deepEqual(S.validateScene(s), []);
  assert.match(S.validateScene({ format: 'other', version: 1 })[0], /unknown format/);
  assert.match(S.validateScene({ format: 'vrg-scene', version: 2 })[0], /unknown version/);
  const bad = JSON.parse(JSON.stringify(s));
  bad.objects.push({ id: 'sofa', kind: 'chair', at: [9000, 1] }, { id: 'x', kind: 'furniture', at: [1, 1], modes: { party: true } });
  const e = S.validateScene(bad).join(' | ');
  assert.match(e, /duplicate id/); assert.match(e, /kind "chair"/); assert.match(e, /outside the room/);
  assert.match(e, /mode "party"/); assert.match(e, /only lights/);
});

test('crossCheck: one object in two places, one light in two states', () => {
  const r = S.crossCheck([
    { sheet: '01', id: 'spk-L', u: 300, v: 200 }, { sheet: '02', id: 'spk-L', u: 300, v: 210 }, { sheet: '04', id: 'spk-L', u: 900, v: 200 },
    { sheet: '05', id: 'floor-lamp', mode: 'mozi', on: true }, { sheet: '07', id: 'floor-lamp', mode: 'mozi', on: false }
  ]);
  assert.equal(r.length, 2);
  assert.equal(r[0].rule, 'place'); assert.match(r[0].msg, /u 300 on 01 but 900 on 04/);
  assert.equal(r[1].rule, 'mode');
});

const sheet = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 700" width="1000" height="700">${body}</svg>`;

test('lint: a clean sheet passes', () => {
  const svg = sheet('<defs><marker id="a1"/></defs><text x="100" y="100" font-size="20">Alaprajz &amp; nézet</text><text x="100" y="200" font-size="20">M 1:50</text>');
  // 277 mm paper over 1000 units = 0.277 mm/unit: 20 units = 5.5 mm; model 13.85 mm/unit → 1:50
  assert.deepEqual(lintSvg(svg, { paperMm: 277, modelMmPerUnit: 13.85 }).filter(r => r.severity !== 'info'), []);
});

test('lint: bare &, duplicate id, small text, off-sheet, overlap', () => {
  const svg = sheet('<g id="x"/><g id="x"/><text x="10" y="50" font-size="6">Tom & Jerry</text>' +
    '<text x="990" y="300" font-size="20">lelóg a lapról</text><text x="400" y="400" font-size="20">felirat egy</text><text x="405" y="402" font-size="20">felirat kettő</text>');
  const r = lintSvg(svg, { paperMm: 277 }), rules = r.map(x => x.rule);
  for (const k of ['escape', 'id', 'text-size', 'off-sheet', 'overlap']) assert.ok(rules.includes(k), k + ' expected in ' + rules.join(','));
});

test('lint: a printed scale that does not match the measured one', () => {
  // the 2026-12-17 case in miniature: the label says 1:100 "körül", the drawing measures ~1:51
  const svg = sheet('<text x="100" y="100" font-size="20">M 1:100 körül · méretek mm-ben</text>');
  // 277 mm of paper over 1000 units = 0.277 mm/unit; 14.1 model mm per unit → 14.1 / 0.277 ≈ 1:51
  const r = lintSvg(svg, { paperMm: 277, modelMmPerUnit: 14.1 });
  const scale = r.filter(x => x.rule === 'scale');
  assert.ok(scale.some(x => x.severity === 'error' && /measures 1:\d+/.test(x.msg)), JSON.stringify(scale));
  assert.ok(scale.some(x => x.severity === 'warn' && /approximate/.test(x.msg)));
});

test('lint: texts inside a transform are not measured, only counted', () => {
  const svg = sheet('<g transform="rotate(-90 50 50)"><text x="-10" y="-10" font-size="2">forgatva</text></g>');
  const r = lintSvg(svg, { paperMm: 277 });
  assert.deepEqual(r.map(x => x.rule), ['scope']);
});

test('lint: font sizes from a <style> block (class beats the text rule, inline style beats both)', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297"><style>text{font-size:3.5px}.xs{font-size:1.9px}.m{text-anchor:middle}</style>` +
    '<text x="50" y="50">rendben</text><text class="xs m" x="200" y="100">apró</text><text class="xs" style="font-size:2.5px" x="50" y="150">felülírva</text></svg>';
  const r = lintSvg(svg, { mmPerUnit: 1 });
  const size = r.filter(x => x.rule === 'text-size');
  assert.equal(size.length, 1); assert.match(size[0].msg, /1 text\(s\) under 2\.5 mm, smallest 1\.90 mm|1 text\(s\) under 2\.5 mm on paper, smallest 1\.90 mm/);
  assert.ok(!r.some(x => x.rule === 'scope'), 'every text measured');
});

test('lintSet: the same <defs> id in two sheets of one HTML', () => {
  const a = sheet('<defs><linearGradient id="glow"/></defs>'), b = sheet('<defs><linearGradient id="glow"/></defs>');
  const r = lintSet([{ name: '01.svg', svg: a }, { name: '02.svg', svg: b }]);
  assert.equal(r.length, 1); assert.match(r[0].msg, /"glow" in both 01\.svg and 02\.svg/);
});
