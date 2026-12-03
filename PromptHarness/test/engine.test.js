// Kokpit (PromptHarness, WP-64): the catalog's integrity, the switch rules, the dressing, the files, the agent / skill lists, the server.
//   node --test PromptHarness/test/engine.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const C = require('../catalog.js');
const E = require('../engine.js')(C);
const { lists } = require('../lists.js');

const ids = new Map();
for (const s of C.SECTIONS) for (const o of s.options) ids.set(o.id, { o, s });

test('catalog: unique ids, every reference resolves, 6–10 options a flow section, levels rise step by step, presets are clean', () => {
  const all = C.SECTIONS.flatMap(s => s.options.map(o => o.id));
  assert.equal(new Set(all).size, all.length, 'duplicate option id');
  for (const [id, { o, s }] of ids) {
    for (const r of [...(o.excludes || []), ...(o.requires || [])]) assert.ok(ids.has(r), id + ' → ' + r);
    for (const x of o.soft || []) { assert.ok(ids.has(x.with), id + ' soft.with ' + x.with); assert.ok(ids.has(x.instead), id + ' soft.instead ' + x.instead); }
    if (o.type === 'slider') assert.ok(o.steps.length >= 2, id); else assert.ok(o.text && o.text.length > 20, id + ' has a real text');
    assert.ok(C.SLOTS[s.slot], s.id + ' slot');
  }
  const flow = C.SECTIONS.filter(s => s.group === 'flow');
  assert.ok(flow.length >= 8);
  for (const s of flow) assert.ok(s.options.length >= 5 && s.options.length <= 10, s.id + ': ' + s.options.length + ' options');
  const rank = { alap: 0, halado: 1, pro: 2 };
  for (let i = 1; i < flow.length; i++) { assert.ok(flow[i].step > flow[i - 1].step); assert.ok(rank[flow[i].level] >= rank[flow[i - 1].level], flow[i].id + ' level goes down'); }
  for (const p of C.PRESETS) {
    const ch = E.check(p.pick);
    assert.deepEqual(ch.warnings.map(w => w.why), [], p.id + ' contradicts itself');
    for (const id of p.pick.on) assert.ok(!ch.blocked[id], p.id + ': ' + id + ' blocked');
    assert.deepEqual(E.clean(p.pick).on, p.pick.on, p.id + ' names an unknown or slider id in on[]');
  }
});

test('rules: excludes block both ways, a click on a blocked one swaps, requires are pulled in, singles keep one', () => {
  let p = E.toggle(E.blank(), 'perm.read');
  let ch = E.check(p);
  assert.ok(ch.blocked['perm.edit'] && ch.blocked['perm.commit']);
  p = E.toggle(p, 'perm.commit');                                      // blocked → swap: read goes off
  assert.deepEqual(p.on, ['perm.commit']);
  ch = E.check(p);
  assert.deepEqual(ch.added.map(x => x.id).sort(), ['perm.edit']);     // commit requires edit
  assert.ok(ch.blocked['perm.read'], 'read is blocked by the pulled-in edit');
  p = E.toggle(E.toggle(p, 'task.fix'), 'task.plan');
  assert.deepEqual(p.single, { task: 'task.plan' });
  // a switch whose requirement another switch excludes: a hard conflict with a fix
  p = E.blank(); p.on = ['perm.read', 'check.add'];
  ch = E.check(p);
  const hard = ch.warnings.find(w => w.hard);
  assert.ok(hard, JSON.stringify(ch.warnings));
  assert.equal(E.check(E.applyFix(p, hard.fix)).warnings.filter(w => w.hard).length, 0);
});

test('soft conflicts and slider combinations name an alternative, and the fix removes the warning', () => {
  const cases = [
    E.toggle(E.toggle(E.blank(), 'task.question'), 'perm.commit'),
    E.toggle(E.toggle(E.blank(), 'out.code'), 'hand.summary'),
    E.slide(E.slide(E.blank(), 'model.tier', 1), 'model.effort', 3),
    E.toggle(E.slide(E.blank(), 'out.length', 0), 'hand.next'),
  ];
  for (const p of cases) {
    const w = E.check(p).warnings;
    assert.equal(w.length, 1, JSON.stringify(p));
    assert.ok(w[0].instead && w[0].why);
    assert.equal(E.check(E.applyFix(p, w[0].fix)).warnings.length, 0, 'fixed: ' + w[0].why);
  }
});

test('dressing: role first, rules before the request, attachments after its first paragraph, output form last; three structures', () => {
  const pick = E.slide(E.toggle(E.toggle(E.toggle(E.toggle(E.blank(), 'role.reviewer'), 'rule.scope'), 'check.self'), 'out.bullets'), 'out.length', 1);
  const pr = { text: 'Első bekezdés a hibáról.\n\nMásodik bekezdés.', pick, attach: { files: [{ name: 'a.js', path: 'C:/x/a.js' }], links: [{ url: 'https://example.com/doc' }], agents: ['teddy'], skills: ['pdf'] } };
  const a = E.assemble(pr, { target: 'desktop' });
  const at = s => a.text.indexOf(s);
  assert.ok(at('Szigorú kódátnézőként') === 0, 'role first');
  assert.ok(at('Csak a kért részhez') < at('Első bekezdés'));
  assert.ok(at('Első bekezdés') < at('Fájl: C:/x/a.js') && at('Fájl: C:/x/a.js') < at('Második bekezdés'));
  assert.ok(at('Második bekezdés') < at('olvasd át a teljes saját'));
  assert.ok(at('olvasd át a teljes saját') < at('pontokba szedve'));
  assert.ok(a.text.trim().endsWith('egy gondolat egy pont.'), 'the output form is the last thing');
  assert.match(a.text, /## Kérés \(folytatás\)\nMásodik bekezdés\./);
  assert.match(a.text, /`teddy` ügynököt/); assert.match(a.text, /`pdf` skillt/);
  // the browser target: no paths, no local agents / skills, a note for each
  const w = E.assemble(pr, { target: 'web' });
  assert.ok(!w.text.includes('C:/x/a.js') && !w.text.includes('teddy') && !w.text.includes('`pdf`'));
  assert.ok(w.notes.length >= 3);
  const xml = E.assemble({ ...pr, pick: E.slide(pick, 'tech.structure', 2) });
  assert.match(xml.text, /<rule>[\s\S]*<\/rule>/); assert.match(xml.text, /<keres>[\s\S]*<\/keres>/);
  const plain = E.assemble({ ...pr, pick: E.slide(pick, 'tech.structure', 0) });
  assert.ok(!/^## /m.test(plain.text));
  // a section moved by the user (pro): the rules go to the end
  const moved = E.assemble({ ...pr, slots: { rule: 'tail' } });
  assert.ok(moved.text.indexOf('Csak a kért részhez') > moved.text.indexOf('Második bekezdés'));
  assert.equal(E.assemble({ text: 'x', pick: E.slide(E.blank(), 'model.tier', 3) }).flags.model, 'opus');
});

test('files: workspace and preset formats refuse strangers; bookmark round trip; the plan export marks when to send', () => {
  assert.equal(E.readWorkspace({ format: 'other', version: 1 }), null);
  assert.equal(E.readPreset({ format: 'vrg-harness-preset', version: 2 }), null);
  const ws = E.readWorkspace({ format: 'vrg-harness-workspace', version: 1, target: 'remote', prompts: [{ text: 'egy', kind: 'post' }, { text: 'kettő', kind: 'mid' }, { text: 'három', kind: 'bogus' }],
    presets: [E.preset('Saját', { on: ['perm.read', 'nope'] })] });
  assert.deepEqual(ws.prompts.map(p => p.kind), ['main', 'mid', 'post']);
  assert.deepEqual(ws.presets[0].pick.on, ['perm.read']);
  const all = E.exportAll(ws);
  assert.match(all, /===== 1\. Első prompt =====[\s\S]*egy[\s\S]*===== 2\. Közbeszúrt[\s\S]*kettő[\s\S]*===== 3\. Utóprompt[\s\S]*három/);
  const pick = C.PRESETS[1].pick;
  assert.deepEqual(E.decode(E.encode(pick)), E.clean(pick));
  assert.equal(E.decode('!!!'), null);
  const bad = E.cleanPrompt({ attach: { links: ['javascript:alert(1)', 'https://ok.example'], agents: ['../evil', 'teddy'] } }, 0);
  assert.deepEqual(bad.attach.links.map(l => l.url), ['https://ok.example']); assert.deepEqual(bad.attach.agents, ['teddy']);
});

test('lists: agent and skill names from front matter, never a path', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-kp-'));
  fs.mkdirSync(path.join(d, 'agents')); fs.mkdirSync(path.join(d, 'skills', 'synced', 'pdf'), { recursive: true });
  fs.writeFileSync(path.join(d, 'agents', 'teddy.md'), '---\nname: teddy\ndescription: "Finds where things are."\n---\nbody');
  fs.writeFileSync(path.join(d, 'agents', 'noname.md'), 'no front matter');
  fs.writeFileSync(path.join(d, 'skills', 'synced', 'pdf', 'SKILL.md'), '---\nname: pdf\ndescription: PDF tools\n---');
  const r = lists({ dirs: { agents: [path.join(d, 'agents'), path.join(d, 'missing')], skills: [path.join(d, 'skills')] } });
  assert.deepEqual(r.agents, [{ name: 'noname', desc: '' }, { name: 'teddy', desc: 'Finds where things are.' }]);
  assert.deepEqual(r.skills, [{ name: 'pdf', desc: 'PDF tools' }]);
  assert.ok(!JSON.stringify(r).includes(d));
});

test('serve: the page and its scripts, the lists, nothing for a foreign Host or another path', async () => {
  const { server } = require('../serve.js');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const get = (p, host) => new Promise((res, rej) => http.get({ host: '127.0.0.1', port, path: p, headers: { host: host || '127.0.0.1:8816' } }, r => {
    let b = ''; r.on('data', d => { b += d; }); r.on('end', () => res({ status: r.statusCode, body: b, type: r.headers['content-type'] }));
  }).on('error', rej));
  try {
    assert.match((await get('/')).body, /VRGCockpit\.mount/);
    for (const f of ['/catalog.js', '/engine.js', '/cockpit.js', '/cockpit.css']) assert.equal((await get(f)).status, 200, f);
    assert.ok(Array.isArray(JSON.parse((await get('/api/lists')).body).agents));
    assert.equal((await get('/', 'evil.example:8816')).status, 403);
    assert.equal((await get('/serve.js')).status, 404);
    assert.equal((await get('/../lists.js')).status, 404);
  } finally { server.close(); }
});

test('driver link: the dressed prompt as a driver task template keeps its {{PLACEHOLDERS}}; a hand edit wins', () => {
  const pick = C.PRESETS.find(p => p.id === 'p.review').pick;
  const d = E.driverTask({ text: 'Nézd át a(z) {{PART_ID}} részt: {{PATHS}}.\n\nPróba: {{ATTEMPT}}.', pick });
  assert.deepEqual(d.placeholders, ['{{PART_ID}}', '{{PATHS}}', '{{ATTEMPT}}']);
  assert.ok(d.text.includes('Nézd át a(z) {{PART_ID}} részt: {{PATHS}}.'), 'the request survives dressing');
  assert.ok(d.text.length > 200, 'the switches dressed it');
  assert.ok(d.text.endsWith('\n') && !d.text.endsWith('\n\n'));
  assert.equal(E.driverTask({ text: 'x', pick }, { text: 'kézzel {{NN}}' }).text, 'kézzel {{NN}}\n');
  assert.deepEqual(E.driverTask({ text: 'nincs helyőrző' }).placeholders, []);
});
