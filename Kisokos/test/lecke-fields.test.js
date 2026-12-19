// lecke-fields.test.js — the lesson card's optional predict / mistake fields (VM-LESSONS-PLAN K1).
//   node --test Kisokos/test/lecke-fields.test.js
// Works on an in-memory copy of the loaded cards; the sources are never written.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { load, check } = require('../kisokos.js');

const lesson = (K, id) => K.cards.find(c => c.vol === 'tk' && c.id === id);
const withCard = (K, id, patch) => { const c = lesson(K, id); return { ...K, cards: K.cards.map(x => (x === c ? { ...c, ...patch } : x)) }; };

test('the real cards pass, and the examples carry the new fields', () => {
  const K = load();
  assert.deepStrictEqual(check(K), []);
  assert.ok(lesson(K, 'k01-alapfogalmak').predict.q);
  assert.ok(lesson(K, 'k02-teljesitmeny').predict.a);
  const m = lesson(K, 's04-keresztmetszet').mistake;
  assert.ok(m.saw && m.meant && m.did);
});

test('a predict without its answer, or a mistake missing a step, is a problem', () => {
  const K = load();
  const p1 = check(withCard(K, 'k01-alapfogalmak', { predict: { q: 'only a question' } }));
  assert.ok(p1.some(x => /predict needs q and a/.test(x)), p1.join('\n'));
  const p2 = check(withCard(K, 's04-keresztmetszet', { mistake: { saw: 'x', meant: 'y' } }));
  assert.ok(p2.some(x => /mistake needs saw, meant and did/.test(x)), p2.join('\n'));
  const p3 = check(withCard(K, 'k03-soros-parhuzamos', { predict: null }));
  assert.ok(p3.some(x => /predict needs q and a/.test(x)));
});

test('the book and the 3D page show both fields, the predict answer hidden until opened', () => {
  const md = fs.readFileSync(path.join(__dirname, '..', 'tankonyv', 'KISOKOS.md'), 'utf8');
  assert.match(md, /\*\*Előbb tippelj\*\*\n\n[^\n]+\n\n<details><summary>Megoldás<\/summary>/);
  assert.match(md, /\*\*Gyakori hiba\*\*\n\n- \*Mit láttam:\*/);
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'Stack', 'kisokos.html'), 'utf8');
  assert.match(html, /row\('Előbb tippelj', `<details/);
  assert.match(html, /row\('Gyakori hiba'/);
  assert.ok(html.indexOf("row('Előbb tippelj'") < html.indexOf("row('Magyarázat'"), 'predict comes before the explanation');
});
