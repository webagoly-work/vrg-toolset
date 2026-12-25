// VRG Stack — H · Hozzáértés (competence, S20). Run:  node --test test/competence.test.js
// Invented data only: an invented pillar pair, an invented persona's steps, an invented ask and decisions.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const CP = require('../lib/competence');

const n = (id, layer, kind, title, extra = {}) => ({ id, layer, kind, title, t: '2026-11-20', state: extra.state || '', ...extra });

// a small graph after the pillars: two pillars, one with code
function graph() {
  const nodes = [
    n('E:widget', 'E', 'pillar', 'Widget'), n('E:gadget', 'E', 'pillar', 'Gadget'),
    n('C:Widget/src', 'C', 'folder', 'Widget/src'), n('C:Gadget/src', 'C', 'folder', 'Gadget/src'),
    n('A:agent.ada', 'A', 'agent', 'Ada'), n('A:agent.bo', 'A', 'agent', 'Bo'),
    n('W:person.owner', 'W', 'person', 'Founder (owner)'), n('W:seat.ada', 'W', 'seat', 'Ada · Head of Widgets'),
    n('W:owns.ada.widget', 'W', 'ownership', 'Widget'),
    n('S:ask.aaaa1111.3', 'S', 'ask', 'make the widget faster', { t: '2026-11-21' }),
    n('S:ask.aaaa1111.9', 'S', 'ask', 'widget again', { t: '2026-11-22' }),
    n('S:ask.aaaa1111.12', 'S', 'ask', 'and once more', { t: '2026-11-23' }),
    n('Q:WID-Q1', 'Q', 'decision', 'WID-Q1', { state: 'answered', t: '2026-11-24' }), n('Q:WID-Q2', 'Q', 'decision', 'WID-Q2', { state: 'answered' }),
    n('Q:WID-Q3', 'Q', 'decision', 'WID-Q3', { state: 'open≈' }),
  ];
  const edges = [
    { a: 'C:Widget/src', b: 'E:widget', rel: 'pillar' }, { a: 'C:Gadget/src', b: 'E:gadget', rel: 'pillar' },
    { a: 'A:agent.ada', b: 'E:widget', rel: 'pillar' }, { a: 'W:owns.ada.widget', b: 'E:widget', rel: 'pillar' },
    { a: 'Q:WID-Q1', b: 'E:widget', rel: 'pillar' }, { a: 'Q:WID-Q2', b: 'E:widget', rel: 'pillar' }, { a: 'Q:WID-Q3', b: 'E:widget', rel: 'pillar' },
    { a: 'W:seat.ada', b: 'A:agent.ada', rel: 'played-by' }, { a: 'W:seat.ada', b: 'W:owns.ada.widget', rel: 'owns' },
    { a: 'S:ask.aaaa1111.3', b: 'C:Widget/src', rel: 'led-to' }, { a: 'S:ask.aaaa1111.9', b: 'C:Widget/src', rel: 'mentions' },
    { a: 'S:ask.aaaa1111.12', b: 'C:Widget/src', rel: 'led-to' },
  ];
  return { nodes, edges };
}
const work = {
  personas: {
    ada: { steps: { 'C:Widget/src': 20 }, calls: 2, last: '2026-11-25T10:00:00Z' },
    bo: { steps: { 'C:Gadget/src': 9 }, calls: 1, last: '2026-11-26T10:00:00Z' },
    Explore: { steps: { 'C:Widget/src': 40 }, calls: 3, last: '2026-11-26T10:00:00Z' },
  },
};

test('work: a subagent step counts for its persona on the nodes it touched; an Agent call is a call', () => {
  const steps = {
    aaaa1111: [
      { span: 'invoke_agent', actor: 'agent', agent: 'ada', t: '2026-11-20T09:00:00Z', nodes: [] },
      { span: 'execute_tool', actor: 'subagent', agent: 'ada', t: '2026-11-20T09:01:00Z', nodes: ['C:Widget/src'] },
      { span: 'execute_tool', actor: 'subagent', agent: 'ada', t: '2026-11-20T09:02:00Z', nodes: ['C:Widget/src', 'C:Gadget/src'] },
      { span: 'execute_tool', actor: 'agent', t: '2026-11-20T09:03:00Z', nodes: ['C:Widget/src'] },   // the main thread: no persona
    ],
  };
  const w = CP.work({ aaaa1111: { sid: 'aaaa1111-0000' } }, sid8 => steps[sid8]);
  assert.deepEqual(w.personas.ada.steps, { 'C:Widget/src': 2, 'C:Gadget/src': 1 });
  assert.equal(w.personas.ada.calls, 1);
  assert.equal(w.personas.ada.last, '2026-11-20T09:02:00Z');
  assert.equal(Object.keys(w.personas).length, 1);
});

test('layer: owns + declared + work make the persona an expert; the Founder knows it from asks and answered decisions', () => {
  const g = graph(), r = CP.layer({ nodes: g.nodes, edges: g.edges, work });
  const by = Object.fromEntries(r.nodes.map(x => [x.id, x]));
  // Ada: owns (3) + declared (1) + log2(21) = 8.4 → mester
  assert.equal(by['H:ada.widget'].state, 'mester');
  assert.deepEqual(by['H:ada.widget'].extra.ev, { owns: 1, declared: 1, worked: 20, asked: 0, decided: 0 });
  assert.equal(by['H:ada.widget'].t, '2026-11-25');
  // the Founder: 3 asks (1.5 · 2) + 2 answered decisions (1.5 · log2 3) = 5.4 → gyakorlott; the open one does not count
  assert.equal(by['H:owner.widget'].state, 'gyakorlott');
  assert.deepEqual(by['H:owner.widget'].extra.ev, { owns: 0, declared: 0, worked: 0, asked: 3, decided: 2 });
  assert.equal(by['H:owner.widget'].t, '2026-11-24');
  // Bo: log2(10) = 3.3 → gyakorlott on Gadget
  assert.equal(by['H:bo.gadget'].state, 'gyakorlott');
  // a built-in agent is counted, never shown
  assert.ok(!r.nodes.some(x => /explore/i.test(x.id)));
  assert.equal(r.builtin.Explore, 40);
  // links: to the pillar and to the holder
  assert.ok(r.edges.some(e => e.a === 'H:ada.widget' && e.b === 'E:widget' && e.rel === 'of-pillar'));
  assert.ok(r.edges.some(e => e.a === 'H:owner.widget' && e.b === 'W:person.owner' && e.rel === 'held-by'));
  assert.ok(r.edges.some(e => e.a === 'H:ada.widget' && e.b === 'A:agent.ada' && e.rel === 'held-by'));
});

test('privacy: an actor is a role or a persona; the Founder\'s node carries the role title, never a name', () => {
  const g = graph(), r = CP.layer({ nodes: g.nodes, edges: g.edges, work });
  for (const x of r.nodes) assert.match(x.extra.actor, /^(owner|ada|bo)$/);
  assert.equal(r.nodes.find(x => x.extra.actor === 'owner').title, 'Founder (owner) · Widget');
});

test('levels: the thresholds are tunable; nothing at all is no node', () => {
  const g = graph(), r = CP.layer({ nodes: g.nodes, edges: g.edges, work, opts: { expert: 100, practised: 50 } });
  assert.ok(r.nodes.every(x => x.state === 'ismeri'));
  assert.deepEqual(CP.levelOf(0, CP.DEFAULTS), null);
  assert.equal(CP.layer({ nodes: g.nodes, edges: g.edges, work: { personas: {} } }).nodes.filter(x => x.extra.actor !== 'owner').length, 1);   // Ada: declared + owns alone; Bo had only work
});

test('one head: a pillar with code that only one actor knows well; two holders are not', () => {
  const g = graph(), H = CP.layer({ nodes: g.nodes, edges: g.edges, work });
  const all = { nodes: [...g.nodes, ...H.nodes], edges: g.edges };
  const one = CP.oneHead(all);
  assert.deepEqual(one.map(o => o.pillar), ['E:gadget']);   // Widget: Ada (mester) and the Founder (gyakorlott)
  assert.equal(one[0].holder.id, 'H:bo.gadget');
  // the signal stands on the pillar
  const J = require('../lib/signals').detect({ nodes: new Map(all.nodes.map(x => [x.id, x])), edges: all.edges });
  const s = J.nodes.find(x => x.kind === 'one-head');
  assert.ok(s && s.id === 'J:one-head.gadget' && s.state === 'info');
  assert.ok(J.edges.some(e => e.a === s.id && e.b === 'E:gadget'));
});

test('recorder: a subagent\'s steps carry its persona from agent-<id>.meta.json; an Agent call carries the type it started', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-h-'));
  const sid = 'bbbb2222-0000-4000-8000-000000000000';
  const line = o => JSON.stringify(o);
  const main = path.join(dir, sid + '.jsonl'), subDir = path.join(dir, sid, 'subagents'), sub = path.join(subDir, 'agent-a1.jsonl');
  fs.mkdirSync(subDir, { recursive: true });
  fs.writeFileSync(main, [
    line({ type: 'user', timestamp: '2026-11-20T09:00:00Z', message: { role: 'user', content: 'plan the widget' } }),
    line({ type: 'assistant', timestamp: '2026-11-20T09:00:05Z', message: { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'Agent', input: { description: 'plan it', subagent_type: 'ada' } }] } }),
  ].join('\n'));
  fs.writeFileSync(sub, line({ type: 'assistant', timestamp: '2026-11-20T09:00:10Z', message: { role: 'assistant', content: [{ type: 'tool_use', id: 't2', name: 'Read', input: { file_path: 'Widget/src/a.js' } }] } }));
  fs.writeFileSync(path.join(subDir, 'agent-a1.meta.json'), JSON.stringify({ agentType: 'ada', isBuiltIn: false }));
  const REC = require('../lib/record');
  const { steps } = REC.recordSession({ sid, file: main, subs: [sub] }, { resolve: () => [], commits: [] });
  assert.equal(steps.find(s => s.span === 'invoke_agent').agent, 'ada');
  const read = steps.find(s => s.tool === 'Read');
  assert.equal(read.actor, 'subagent'); assert.equal(read.agent, 'ada');
  assert.ok(!steps.find(s => s.span === 'prompt').agent, 'the user\'s prompt has no persona');
  fs.rmSync(dir, { recursive: true, force: true });
});
