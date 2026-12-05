// Kokpit (PromptHarness, WP-68): the Path view's model. Every tick has a source; a station without one is 'unknown', never ticked.
//   node --test PromptHarness/test/path.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('../catalog.js');
const E = require('../engine.js')(C);
const P = require('../path.js')(E);

const ws = (pick, extra = {}) => ({ format: 'vrg-harness-workspace', version: 1, prompts: [{ text: 'Javítsd ki a hibát.\n\nRészletek.', pick, ...extra }], ...('target' in extra ? { target: extra.target } : {}) });
const preset = id => C.PRESETS.find(p => p.id === id).pick;
const by = r => Object.fromEntries(r.stations.map(s => [s.id, s]));
const GATE = { ok: true, verdict: 'context', effective: 'context', score: 0.74, threshold: 0.5, cwd: 'repo',
  anchors: [{ id: 'n1', title: 'Planner', kind: 'term', source: 'stack' }, { id: 'GO-MOBILE', title: 'GO MOBILE', kind: 'codephrase', source: 'GO-MOBILE' }],
  signals: [{ kind: 'codephrase', text: 'GO MOBILE', weight: 1 }] };
const ENV = { hooks: [{ event: 'SessionStart', name: 'Stack/hook', scope: 'project' }, { event: 'UserPromptSubmit', name: 'Prefilter/hook', scope: 'user' }],
  mode: { repo: 'default', free: 'default' }, accounts: ['A', 'B'], account: 'A' };

test('the stations come in the order of the circuit, each with a state from the allowed five', () => {
  const r = P.path(ws(preset('p.fix')));
  assert.deepEqual(r.stations.map(s => s.id), ['sections', 'conflicts', 'gate', 'folder', 'hooks', 'perms', 'skills', 'memory', 'target']);
  for (const s of r.stations) assert.ok(['on', 'off', 'unknown', 'warn', 'block'].includes(s.state), s.id + ': ' + s.state);
});

test('a template gives the expected ticks; the standalone page (no gate, no env) leaves the external stations unknown', () => {
  const s = by(P.path(ws(preset('p.fix'))));
  assert.equal(s.sections.state, 'on');
  const items = Object.fromEntries(s.sections.items.map(i => [i.section, i]));
  assert.equal(items.perm.state, 'on'); assert.match(items.perm.label, /Engedélyek 2/);          // perm.edit, perm.run
  assert.equal(items.rule.state, 'on'); assert.match(items.rule.label, /Szabályok 3/);
  assert.equal(items.agents.state, 'off');
  assert.ok(s.sections.from.includes('meth.tdd'));
  assert.equal(s.conflicts.state, 'on');
  for (const id of ['gate', 'folder', 'hooks', 'perms', 'skills', 'memory']) assert.equal(s[id].state, 'unknown', id);
  assert.match(s.gate.detail, /nem ismert/);
  assert.deepEqual(s.perms.from, ['perm.edit', 'perm.run']);
  assert.equal(s.target.state, 'on');
  assert.ok(s.target.items.some(i => i.state === 'unknown' && /fiók/.test(i.label)), 'no account outside the Vezérlő');
});

test('a hard conflict turns Conflicts into block; a soft one into warn', () => {
  // out.report requires perm.edit; perm.read excludes perm.edit → a hard conflict
  const hard = by(P.path(ws({ on: ['perm.read', 'out.report'] })));
  assert.equal(hard.conflicts.state, 'block');
  assert.ok(hard.conflicts.from.includes('perm.read'));
  const soft = by(P.path(ws({ on: ['perm.commit'], single: { task: 'task.question' } })));
  assert.equal(soft.conflicts.state, 'warn');
  assert.equal(by(P.path(ws({ on: [] }))).sections.state, 'off');
});

test('with the gate and env (the Vezérlő): verdict, folder, hooks per folder, mode, codephrases, stack anchors', () => {
  const s = by(P.path(ws(preset('p.feature')), GATE, ENV));
  assert.equal(s.gate.state, 'on'); assert.match(s.gate.detail, /VRG-kontextus · 74% \/ küszöb 50%/);
  assert.equal(s.folder.state, 'on'); assert.match(s.folder.detail, /repóban/);
  assert.equal(s.hooks.state, 'on'); assert.deepEqual(s.hooks.items.map(i => i.state), ['on', 'on']);
  assert.equal(s.perms.state, 'on'); assert.match(s.perms.detail, /alap/);
  assert.equal(s.skills.state, 'on'); assert.ok(s.skills.items.some(i => i.label === 'GO MOBILE'));
  assert.equal(s.memory.state, 'on'); assert.ok(s.memory.items.some(i => i.label === 'Planner'));
  assert.ok(s.target.items.some(i => i.label === 'A fiók'));
  // an independent request: the project hook passes by, and "Házirend" in a folder without CLAUDE.md warns
  const free = by(P.path(ws({ on: ['ctx.rules'] }), { ...GATE, verdict: 'independent', effective: 'independent', cwd: 'free', anchors: [], signals: [] }, ENV));
  assert.deepEqual(free.hooks.items.map(i => i.state), ['off', 'on']);
  assert.equal(free.folder.state, 'warn');
  assert.equal(free.skills.state, 'off');
  // "no project context" but the gate puts it in the repo
  assert.equal(by(P.path(ws({ on: ['ctx.none'] }), GATE, ENV)).folder.state, 'warn');
  // an unsure verdict warns; a gate error is unknown with its message
  assert.equal(by(P.path(ws({ on: [] }), { ...GATE, verdict: 'unsure', effective: 'unsure' }, ENV)).gate.state, 'warn');
  const err = by(P.path(ws({ on: [] }), { ok: false, hu: 'Az Előszűrő nem érhető el.' }, ENV)).gate;
  assert.equal(err.state, 'unknown'); assert.match(err.detail, /nem érhető el/);
});

test('permissions: a plan-only start mode against acting switches warns, item by item', () => {
  const s = by(P.path(ws({ on: ['perm.edit', 'perm.web'] }), GATE, { ...ENV, mode: { repo: 'plan', free: 'default' } })).perms;
  assert.equal(s.state, 'warn');
  assert.deepEqual(s.items.map(i => i.state), ['warn', 'on']);
  assert.match(s.detail, /Fájlokat szerkeszthet/);
  assert.equal(by(P.path(ws({ on: [] }), GATE, { ...ENV, hooks: [] })).hooks.state, 'off');
});

test('the strip: the assembled prompt\'s slots in order, sized by length, labelled with the sections that wrote them', () => {
  const pick = { ...preset('p.review') };
  const r = P.path(ws(pick, { attach: { links: [{ url: 'https://example.com' }] } }));
  const slots = r.strip.map(x => x.slot);
  assert.equal(slots[0], 'head');                                       // the role (p.review has role.reviewer)
  assert.deepEqual(slots, ['head', 'pre', 'task', 'mid', 'task', 'post', 'tail']);
  assert.ok(r.strip.find(x => x.slot === 'head').sections.includes('role'));
  assert.ok(r.strip.find(x => x.slot === 'mid').sections.includes('attach'));
  assert.ok(r.strip.find(x => x.slot === 'pre').sections.includes('perm'));
  assert.ok(r.strip.find(x => x.slot === 'tail').sections.includes('out'));
  const sum = r.strip.reduce((a, x) => a + x.chars, 0);
  assert.ok(Math.abs(sum - r.total) <= r.strip.length * 2, sum + ' vs ' + r.total);
  // a section moved at the Pro level moves its strip label
  const moved = P.path(ws(pick, { slots: { perm: 'tail' } }));
  assert.ok(moved.strip.find(x => x.slot === 'tail').sections.includes('perm'));
  assert.ok(!moved.strip.find(x => x.slot === 'pre') || !moved.strip.find(x => x.slot === 'pre').sections.includes('perm'));
});

test('the workspace keeps the Path view switch and its direction (off and horizontal by default)', () => {
  assert.deepEqual(E.workspace().ui, { path: false, dir: 'h', help: true, board: 'panel' });
  assert.deepEqual(E.readWorkspace({ format: 'vrg-harness-workspace', version: 1, prompts: [{}], ui: { path: true, dir: 'v' } }).ui, { path: true, dir: 'v', help: true, board: 'panel' });
  assert.deepEqual(E.readWorkspace({ format: 'vrg-harness-workspace', version: 1, prompts: [{}], ui: { path: 'yes', dir: 'x' } }).ui, { path: false, dir: 'h', help: true, board: 'panel' });
  // the Műszerfal: the guide boxes stay on until switched off (only false turns them off); the board view is panel unless 'list'
  const ui = x => E.readWorkspace({ format: 'vrg-harness-workspace', version: 1, prompts: [{}], ui: x }).ui;
  assert.equal(ui({ help: false }).help, false);
  assert.equal(ui({ help: 0 }).help, true);
  assert.equal(ui({ board: 'list' }).board, 'list');
  assert.equal(ui({ board: 'xyz' }).board, 'panel');
  assert.ok(P.path(null).stations.length === 9, 'a missing workspace draws a blank path');
});

test('a station click: the board section it scrolls to (none when locked at the level) and a one-line explanation', () => {
  const w = { ...ws(preset('p.fix')), level: 'pro' };
  const s = by(P.path(w));
  assert.equal(P.explain(s.sections, w).section, 'perm');                // the first section with a switch on
  assert.equal(P.explain(s.perms, w).section, 'perm');
  assert.equal(P.explain(s.memory, w).section, 'ctx');
  assert.equal(P.explain(s.hooks, w).section, null);
  assert.match(P.explain(s.hooks, w).text, /^Hookok: .*beállításfájl/);
  for (const id of Object.keys(P.NOTES)) assert.ok(P.explain(s[id], w).text.length > 20, id);
  const hard = { ...ws({ on: ['perm.read', 'out.report'] }), level: 'alap' };
  assert.equal(P.explain(by(P.path(hard)).conflicts, hard).section, 'perm');
  const lock = { ...ws({ on: ['meth.plan'] }), level: 'alap' };            // Munkamódszer is a Haladó section: not on the board at Alap
  assert.equal(P.explain(by(P.path(lock)).sections, lock).section, null);
});
