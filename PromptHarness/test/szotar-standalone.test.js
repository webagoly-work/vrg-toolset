'use strict';
// The standalone Szótár (szotar/standalone.js): one file, no server, the dictionary plus the two chapters.
const test = require('node:test');
const assert = require('node:assert');
const { build, markdown } = require('../szotar/standalone.js');
const data = require('../szotar/szotar.json');

test('the standalone file carries every entry, the three tabs and the renderer', () => {
  const { html, entries, links } = build();
  assert.strictEqual(entries, data.entries.length);
  for (const v of ['dict', 'guide', 'why']) assert.ok(html.includes('data-view="' + v + '"'), 'tab ' + v);
  assert.ok(html.includes('window.VRGSzotar') || html.includes('VRGSzotar'), 'renderer inlined');
  assert.ok(!/<script[^>]+src=/.test(html), 'no external script');
  assert.ok(!/fetch\(/.test(html.split('id="sz-data"')[1]), 'no fetch after the data block');
  assert.ok(links > 0, 'switch names in the chapters link to entries');
  // the data block cannot close its script early
  const block = html.slice(html.indexOf('id="sz-data"'), html.indexOf('</script>', html.indexOf('id="sz-data"')));
  assert.ok(!block.includes('<'), 'no raw < in the JSON block');
});

test('the chapters are rendered, not left as Markdown', () => {
  const { html } = build();
  const docs = html.slice(html.indexOf('id="view-guide"'), html.indexOf('<footer>'));
  assert.ok(!/\*\*|`|^#{2,}\s/m.test(docs), 'no raw ** ` or ## in the chapters');
  assert.ok(docs.includes('<table>'), 'the before/after tables are tables');
});

test('the Markdown renderer: headings, lists, tables, inline marks, entry links, escaping', () => {
  const link = (c) => (c === 'rule.scope' ? 'sz.scope.only-asked' : null);
  const out = markdown('## Cím\n\nEgy **vastag** és *dőlt* `rule.scope` `x<y`\n\n- egy\n  folytatás\n- kettő\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n[web](https://example.com) [fájl](a.md)', link);
  assert.match(out, /<h2>Cím<\/h2>/);
  assert.match(out, /<strong>vastag<\/strong>/);
  assert.match(out, /<em>dőlt<\/em>/);
  assert.match(out, /href="#sz\.scope\.only-asked" data-entry="sz\.scope\.only-asked"><code>rule\.scope<\/code>/);
  assert.match(out, /<code>x&lt;y<\/code>/);
  assert.match(out, /<li>egy folytatás<\/li><li>kettő<\/li>/);
  assert.match(out, /<th>A<\/th><th>B<\/th>[\s\S]*<td>1<\/td><td>2<\/td>/);
  assert.match(out, /<a href="https:\/\/example\.com"[^>]*>web<\/a>/);
  assert.ok(out.includes(' fájl') && !out.includes('a.md'), 'a repo link becomes plain text');
});
