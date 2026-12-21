// MindSpace · file names → categories → bodies.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const F = require('../nodes/filetypes.js');

const HEX = /^#[0-9a-f]{6}$/;

test('a large set of extensions, each in exactly one category (the module refuses to load otherwise)', () => {
  assert.ok(F.extensions().length >= 800, `${F.extensions().length} extensions`);
  assert.ok(F.CATEGORIES.length >= 30);
  for (const e of F.extensions()) assert.match(e, /^[a-z0-9_+.-]+$/, e);
});

test('every category has a body, a Hungarian and English label, [bright, deep] palettes and a source motion', () => {
  for (const c of F.CATEGORIES) {
    assert.match(c.body, /^ft-[a-z]+$/, c.id);
    assert.ok(c.hu && c.en, c.id);
    assert.ok(['kering', 'lebeg', 'forog', 'pulzal'].includes(c.mozgas), c.id);
    assert.ok(c.energia >= 0 && c.energia <= 1, c.id);
    for (const [a, b] of c.pal) { assert.match(a, HEX); assert.match(b, HEX); }
  }
  for (const [e, [a, b]] of Object.entries(F.PALETTE_OF)) { assert.ok(F.extensions().includes(e), e); assert.match(a, HEX); assert.match(b, HEX); }
});

test('typical names land where a person expects', () => {
  const cases = {
    'Ajánlat 2026.PDF': 'document', 'notes.md': 'text', 'budget.xlsx': 'spreadsheet', 'deck.pptx': 'presentation',
    'photo.jpeg': 'image', 'IMG_0001.CR2': 'raw', 'logo.svg': 'vector', 'mock.fig': 'design', 'song.flac': 'audio',
    'tune.mid': 'score', 'clip.mp4': 'video', 'app.tsx': 'code', 'build.ps1': 'script', 'index.html': 'markup',
    'config.yaml': 'data', 'app.sqlite': 'database', 'backup.tar.gz': 'archive', 'setup.exe': 'executable',
    'ubuntu.iso': 'disk', 'Inter.woff2': 'font', 'part.stl': 'model3d', 'floor.dwg': 'cad', 'ride.gpx': 'gis',
    'mail.eml': 'message', 'meet.ics': 'calendar', 'analysis.ipynb': 'science', 'id.pem': 'security',
    'site.url': 'link', 'flow.drawio': 'diagram', 'draft.tmp': 'temp', 'mystery.qqq': 'unknown', 'photos/': 'folder',
    Dockerfile: 'code', LICENSE: 'text', '.gitignore': 'data', 'C:\\work\\plan.docx': 'document', 'types.d.ts': 'code',
  };
  for (const [name, cat] of Object.entries(cases)) assert.strictEqual(F.classify(name).category, cat, name);
  assert.strictEqual(F.classify('x', { folder: true }).category, 'folder');
  assert.strictEqual(F.classify('mystery.qqq').known, false);
  assert.strictEqual(F.classify('a.pdf').known, true);
});

test('bodyOf gives the source page\'s own body record, stable for the same name', () => {
  const T = F.bodyOf('report.pdf');
  assert.deepStrictEqual(Object.keys(T).sort(), ['energia', 'forma', 'megtestesules', 'mozgas', 'nev', 'szin', 'szin2']);
  assert.strictEqual(T.forma, 'ft-kodex');
  assert.match(T.szin, HEX); assert.match(T.szin2, HEX);
  assert.deepStrictEqual(F.bodyOf('report.pdf'), T);
  assert.ok(F.bodyOf('a'.repeat(80) + '.txt').nev.length <= 40);
});
