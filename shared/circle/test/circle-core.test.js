// node --test shared/circle/test — the Kör rules (circle-core.js) and the shared fixture the Kotlin twin also reads
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const C = require('../circle-core.js');
const FIX = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'clips-v1.json'), 'utf8');

const ring = (cx, cy, r, n = 40) => Array.from({ length: n + 1 }, (_, i) => ({ x: cx + r * Math.cos(i / n * 2 * Math.PI), y: cy + r * Math.sin(i / n * 2 * Math.PI) }));

test('a circle is a lasso, padded outwards, kept inside the image', () => {
  const s = C.selection(ring(100, 100, 50), { w: 1000, h: 800 });
  assert.equal(s.kind, 'lasso');
  assert.ok(s.rect.x <= 44 && s.rect.w >= 112, JSON.stringify(s.rect));
  assert.ok(C.pointInPolygon(100, 100, s.poly));
  assert.ok(!C.pointInPolygon(200, 200, s.poly));
  const edge = C.selection(ring(5, 5, 40), { w: 300, h: 300 });
  assert.equal(edge.rect.x, 0); assert.equal(edge.rect.y, 0);
});

test('an underline is a line band, a dot is a tap', () => {
  const line = C.selection([[10, 300], [200, 302], [400, 299]], { w: 800, h: 800 });
  assert.equal(line.kind, 'line');
  assert.ok(line.rect.h >= 28 && line.rect.w >= 390);
  const tap = C.selection([[400, 400], [401, 401]], { w: 800, h: 800 });
  assert.equal(tap.kind, 'tap');
  assert.equal(tap.rect.w, 180);
  assert.equal(C.selection([], { w: 10, h: 10 }).kind, 'tap');
});

test('an open hook is not taken for a closed circle', () => {
  const hook = [[0, 0], [300, 0], [300, 200]];          // an L: big box, the ends far apart
  assert.equal(C.selection(hook, { w: 800, h: 800 }).kind, 'line');
});

test('wordsIn keeps only the circled words, in reading order', () => {
  const words = [
    { text: 'B', bbox: { x0: 60, y0: 10, x1: 80, y1: 30 } }, { text: 'A', bbox: { x0: 10, y0: 12, x1: 50, y1: 30 } },
    { text: 'C', bbox: { x0: 10, y0: 50, x1: 40, y1: 70 } }, { text: 'kint', bbox: { x0: 500, y0: 500, x1: 540, y1: 520 } },
  ];
  assert.equal(C.wordsIn(words, [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]), 'A B\nC');
  assert.equal(C.wordsIn(words, null).split('\n').length, 3);
});

test('cleanText joins hyphenated Hungarian words and tidies spaces', () => {
  assert.equal(C.cleanText('villany-\nszerelés  \r\n\n\n\n  kész​'), 'villanyszerelés\n\nkész');
  assert.equal(C.cleanText('NYM-J\n3x1,5'), 'NYM-J\n3x1,5');     // a capital after the hyphen is a code, not a broken word
});

test('kindOf and searchUrl', () => {
  assert.equal(C.kindOf('https://varler.hu/a'), 'url');
  assert.equal(C.kindOf('info@example.com'), 'email');
  assert.equal(C.kindOf('+36 30 123 4567'), 'phone');
  assert.equal(C.kindOf('230 V'), 'number');
  assert.equal(C.kindOf('kábel'), 'text');
  assert.equal(C.searchUrl('Resi9  C16\nkismegszakító', 'ddg'), 'https://duckduckgo.com/?q=Resi9%20C16%20kismegszak%C3%ADt%C3%B3');
  assert.ok(C.searchUrl('x', 'evil.example').startsWith(C.ENGINES.google));
  assert.equal(C.searchUrl('   ', 'google'), '');
  assert.ok(C.searchUrl('a'.repeat(1000)).length < C.ENGINES.google.length + C.QUERY_MAX + 1);
});

test('the fixture parses, round-trips and merges without loss', () => {
  const r = C.parse(FIX);
  assert.ok(r.ok, r.err);
  assert.equal(r.bundle.clips.length, 2);
  const again = C.parse(JSON.stringify(C.bundle('desktop', r.bundle.clips, '2026-12-05T10:00:00.000Z')));
  assert.deepEqual(again.bundle.clips, r.bundle.clips);
  const extra = C.makeClip({ text: 'új', platform: 'vault', source: 'paste', at: '2026-12-05T11:00:00.000Z', id: 'cnew1' });
  const m = C.merge(r.bundle.clips, [extra, r.bundle.clips[0]]);
  assert.equal(m.clips.length, 3); assert.equal(m.added, 1); assert.equal(m.clips[0].id, 'cnew1');
});

test('parse refuses an unknown format, a newer version, and skips a bad clip', () => {
  assert.equal(C.parse('{"format":"vrg-postit/1","version":1,"clips":[]}').ok, false);
  assert.match(C.parse('{"format":"vrg-circle-clips","version":2,"clips":[]}').err, /version/);
  assert.equal(C.parse('nem json').ok, false);
  const r = C.parse({ format: 'vrg-circle-clips', version: 1, clips: [{ id: 'x' }, JSON.parse(FIX).clips[0]] });
  assert.equal(r.bundle.clips.length, 1); assert.equal(r.skipped.length, 1);
});

test('makeClip fills and caps fields', () => {
  const c = C.makeClip({ text: ' a \n', conf: 140, engine: 'tesseract-js', w: 10.4, h: 3.6, label: '  ' });
  assert.ok(C.checkClip(c).ok);
  assert.equal(c.text, 'a'); assert.equal(c.conf, 100); assert.equal(c.w, 10); assert.ok(!('label' in c));
  assert.match(C.toMarkdown([c]), /desktop \/ screen\n\na\n/);
});
