// MindSpace · files-core: import (text read, binaries as a reference, the round trip) and every export format.
// node --test "Otletter/mindspace/test/*.test.js"
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const FILES = require('../features/files-core.js');
const types = require('../nodes/filetypes.js');
const core = require('../../core/otlettar-core.js');

const mk = (name, body, type) => new File([body], name, { type: type || '' });

test('a text file is read into the idea; a binary comes in as a reference with its hash', async () => {
  const { ideas, skipped } = await FILES.importFiles([mk('jegyzet.md', '# Cím\nSzöveg'), mk('kep.png', new Uint8Array([137, 80, 78, 71]))], { types });
  assert.deepStrictEqual(skipped, []);
  assert.strictEqual(ideas.length, 2);
  assert.match(ideas[0].szoveg, /^jegyzet\.md\n\n# Cím\nSzöveg$/);
  assert.strictEqual(ideas[0].fajl.szoveges, true);
  assert.strictEqual(ideas[0].fajl.kat, 'text');
  assert.strictEqual(ideas[1].fajl.kat, 'image');
  assert.strictEqual(ideas[1].fajl.szoveges, false);
  assert.match(ideas[1].fajl.sha256, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(ideas[1].szoveg, /PNG/, 'a binary is never copied into the store');
});

test('long text is cut to the idea limit and marked', async () => {
  const { ideas } = await FILES.importFiles([mk('hosszu.txt', 'x'.repeat(5000))], { types });
  assert.strictEqual(ideas[0].szoveg.length, FILES.LIMIT.text);
  assert.strictEqual(ideas[0].fajl.csonkitva, true);
});

test('every one of the 32 categories classifies and imports', async () => {
  const pick = types.CATEGORIES.filter(c => c.ext.length).map(c => mk('minta.' + c.ext[0], 'a'));
  const { ideas, skipped } = await FILES.importFiles(pick, { types });
  assert.deepStrictEqual(skipped, []);
  const cats = new Set(ideas.map(o => o.fajl.kat));
  for (const c of types.CATEGORIES) if (c.ext.length) assert.ok(cats.has(c.id), c.id);
});

test('round trip: a MindSpace export and a capsule bring their ideas back, file references included', async () => {
  const ideas = [{ id: 'a1', szoveg: 'Első', ido: 1, test: { forma: 'kristaly', nev: 'Első' } },
    { id: 'a2', szoveg: 'kep.png · kép', szulok: ['a1'], fajl: { nev: 'kep.png', ext: 'png', kat: 'image', meret: 4, sha256: 'a'.repeat(64) } }];
  for (const fmt of ['mindspace', 'kapszula']) {
    const x = FILES.exportAs(fmt, ideas, { core });
    const back = (await FILES.importFiles([mk(x.name, x.text)], { types })).ideas;
    assert.deepStrictEqual(back.map(o => o.id), ['a1', 'a2'], fmt);
    if (fmt === 'mindspace') assert.strictEqual(back[1].fajl.sha256, 'a'.repeat(64));
  }
});

test('every export format is produced and readable', () => {
  const ideas = [{ id: 'a1', szoveg: 'Első, "idézett" sor\nmásodik', ido: Date.UTC(2026, 11, 21) }, { id: 'a2', szoveg: 'Gyerek <b>', szulok: ['a1'] }];
  const by = {};
  for (const f of FILES.FORMATS) { by[f.id] = FILES.exportAs(f.id, ideas, { core, now: Date.UTC(2026, 11, 21) }); assert.ok(by[f.id].text.length > 20, f.id); }
  assert.strictEqual(JSON.parse(by.mindspace.text).format, 'mindspace-export');
  assert.strictEqual(JSON.parse(by.kapszula.text).tipus, 'otletter');
  assert.strictEqual(JSON.parse(by.otlettar.text).format, 'vrg-otlettar');
  assert.ok(Array.isArray(JSON.parse(by.mindmap.text).nodes));
  assert.match(by.md.text, /^# MindSpace/);
  assert.match(by.csv.text, /"Első, ""idézett"" sor\nmásodik"/, 'CSV quotes commas, quotes and newlines');
  assert.match(by.opml.text, /<outline text="Első[^"]*"[^>]*>\n\s+<outline text="Gyerek &lt;b&gt;"/, 'OPML nests a child under its parent and escapes');
  assert.strictEqual(by.md.name, 'mindspace-2026-12-21.md');
});

test('a reader refuses what it does not know', () => {
  assert.strictEqual(FILES.ideasIn('{"format":"mindspace-export","version":2,"ideas":[]}'), null);
  assert.strictEqual(FILES.ideasIn('{"format":"valami"}'), null);
  assert.strictEqual(FILES.ideasIn('nem json'), null);
  assert.throws(() => FILES.exportAs('docx', []), /no export format/);
});

test('the vector picture keeps the frame: one group per body, the threads between known bodies, names escaped', () => {
  const scene = { W: 800, H: 500, t: 2,
    bodies: [{ id: 'a', x: 200, y: 200, z: 1000, r: 60, szin: '#7cf5d4', szin2: '#5b3cff', nev: 'Első <ötlet> & "más"' },
      { id: 'b', x: 600, y: 300, z: 2400, r: 40, szin: '#ff7ab6', szin2: '#7b2cff', nev: 'kép', ext: 'jpg', forma: 'ft-prizma' },
      { id: 'messze', x: 400, y: 100, z: 60, r: 30, szin: '#ffffff', nev: 'a kamera mögött' }],
    threads: [{ a: 'a', b: 'b', seed: .3, n: 2 }, { a: 'a', b: 'nincs', seed: .1, n: 1 }] };
  const svg = FILES.sceneSVG(scene, { now: Date.UTC(2026, 11, 21, 20, 0) });
  assert.match(svg, /^<\?xml[^>]+>\n<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 800 500"/);
  assert.match(svg, /<title>MindSpace · 2026-12-21 20:00<\/title>/);
  const groups = svg.match(/<g id="(a|b|messze)"/g) || [];
  assert.deepStrictEqual(groups.map(g => g.slice(7, -1)), ['a', 'b'], 'a body in front of the camera is faded out, as on the canvas');
  assert.ok(svg.includes('<title>Első &lt;ötlet&gt; &amp; &quot;más&quot;</title>'));
  assert.ok(svg.includes('<title>kép · .jpg</title>') && svg.includes('data-forma="ft-prizma"'));
  assert.strictEqual((svg.match(/<path /g) || []).length, 1, 'a thread to an unknown body is skipped');
  const far = svg.match(/<g id="b"[^>]*opacity="([\d.]+)"/)[1];
  assert.ok(+far < .6, 'depth fog dims the far body: ' + far);
  assert.doesNotMatch(svg, /NaN|undefined/);
  assert.strictEqual(FILES.sceneSVG(scene, { now: 0 }), FILES.sceneSVG(scene, { now: 0 }), 'the same moment draws the same picture');
});

test('a chosen theme travels into the vector picture; without one it is the Original', () => {
  const scene = { W: 400, H: 300, bodies: [{ id: 'a', x: 100, y: 100, z: 1000, r: 30, szin: '#7cf5d4' }], threads: [] };
  const plain = FILES.sceneSVG(scene, { now: 0 });
  const themed = FILES.sceneSVG(scene, { now: 0, look: { id: 'aurora', hue: -48, saturate: 1.12, curtains: [{ color: '#6dffa8', x: .2, w: .3, a: .16 }] } });
  assert.doesNotMatch(plain, /id="tema|id="feny"/);
  assert.match(themed, /<filter id="tema"[^>]*color-interpolation-filters="sRGB"><feColorMatrix type="hueRotate" values="-48"\/><feColorMatrix type="saturate" values="1.12"\/>/);
  assert.match(themed, /<g id="tema-aurora" filter="url\(#tema\)"><g id="hatter">/);
  assert.match(themed, /<\/g><\/g><g id="feny" style="mix-blend-mode:screen" filter="url\(#fenyBlur\)"><ellipse /);
  assert.strictEqual((themed.match(/<g[ >]/g) || []).length, (themed.match(/<\/g>/g) || []).length);
});
