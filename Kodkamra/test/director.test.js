// node --test Kodkamra/test/ : seam S8, the director. Its facts: an invalid patch changes nothing and says why; every
// patch can be undone. And the panel is read from the schemas: every setting is there, none is hand-built.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPatch, applyPatch, newHistory, histDo, histUndo, histRedo, histPeek, panelOf, sliderValue, sliderPlace, checkState } from '../src/modules/director.js';
import { OPS, evaluate, recipeTimed } from '../src/modules/recipe.js';
import { LOOKS, newLook } from '../src/modules/look.js';
import { SCENES } from '../src/modules/scenes.js';
import { packCloud } from '../src/modules/cloud.js';

const fresh = () => ({ recipe: SCENES.house(2000), look: newLook('sprites') });
const snap = (s) => JSON.stringify(s);

test('patch: a valid patch gives a new state and leaves the old one as it was', () => {
  const s = fresh(),
    was = snap(s),
    { state, before } = applyPatch(s, { target: 'recipe', node: 'roofC', param: 'to', value: [0, 0, 1] });
  assert.equal(snap(s), was);
  assert.deepEqual(state.recipe.nodes.find((n) => n.id === 'roofC').params.to, [0, 0, 1]);
  assert.deepEqual(before, [0.9, 0.4, 0.25]);
  assert.equal(checkState(state), '');
  const l = applyPatch(s, { target: 'look', param: 'glow', value: true });
  assert.equal(l.state.look.params.glow, true);
  assert.equal(l.before, undefined, 'it stood at its default');
  assert.equal(l.state.recipe, s.recipe, 'the untouched half is shared');
});
test('patch: an invalid patch changes nothing and says why', () => {
  const s = fresh(),
    was = snap(s),
    h = newHistory();
  for (const [patch, why] of [
    [{ target: 'recipe', node: 'walls', param: 'n', value: 0 }, /walls: n is under 1/],
    [{ target: 'recipe', node: 'walls', param: 'n', value: 2.5 }, /not whole/],
    [{ target: 'recipe', node: 'walls', param: 'shape', value: 'teapot' }, /not one of/],
    [{ target: 'recipe', node: 'attic', param: 'n', value: 5 }, /no node attic/],
    [{ target: 'recipe', node: 'walls', param: 'colour', value: 1 }, /no such setting/],
    [{ target: 'recipe', node: 'walls', param: 'colour', value: null }, /no such setting/],
    [{ target: 'recipe', param: 'n', value: 5 }, /names a node/],
    [{ target: 'look', param: 'size', value: 9 }, /look: size is over 1/],
    [{ target: 'look', param: 'tint', value: [1, 1] }, /three numbers/],
    [{ target: 'camera', param: 'yaw', value: 1 }, /recipe or look/],
    [{ target: 'look', param: 'size' }, /has a value/],
  ]) {
    assert.match(checkPatch(s, patch), why);
    assert.throws(() => applyPatch(s, patch), why);
    const r = histDo(h, s, patch);
    assert.match(r.error, why);
    assert.equal(r.state, s, 'the very same state comes back');
  }
  assert.equal(snap(s), was);
  assert.equal(h.done.length, 0, 'and nothing is remembered');
});
test('history: every patch can be undone, back to the very same scene, and redone', () => {
  const s0 = fresh(),
    h = newHistory(),
    cloud0 = packCloud(evaluate(s0.recipe)),
    patches = [
      { target: 'recipe', node: 'walls', param: 'size', value: [4, 1, 2] },
      { target: 'look', param: 'glow', value: true },
      { target: 'recipe', node: 'roofT', param: 'move', value: [0, 1.5, 0] },
      { target: 'look', param: 'size', value: 0.03 },
      { target: 'recipe', node: 'walls', param: 'size', value: [2, 2, 2] },
    ],
    states = [s0];
  let s = s0;
  for (const p of patches) {
    const r = histDo(h, s, p);
    assert.equal(r.error, '');
    s = r.state;
    assert.equal(checkState(s), '');
    states.push(s);
  }
  assert.notDeepEqual(packCloud(evaluate(s.recipe)), cloud0);
  for (let k = patches.length - 1; k >= 0; k--) {
    const r = histUndo(h, s);
    assert.equal(r.error, '');
    assert.deepEqual(r.entry.patch, patches[k]);
    s = r.state;
    assert.equal(snap(s), snap(states[k]), 'undo ' + k);
  }
  assert.deepEqual(packCloud(evaluate(s.recipe)), cloud0, 'the scene is the one it was, point for point');
  assert.match(histUndo(h, s).error, /nothing to undo/);
  for (let k = 0; k < patches.length; k++) {
    s = histRedo(h, s).state;
    assert.equal(snap(s), snap(states[k + 1]), 'redo ' + k);
  }
  assert.match(histRedo(h, s).error, /nothing to redo/);
  // a new patch after an undo drops what was undone
  s = histUndo(h, s).state;
  s = histDo(h, s, { target: 'look', param: 'soft', value: 0.1 }).state;
  assert.equal(histPeek(h, 'redo'), null);
  assert.equal(histPeek(h).patch.param, 'soft');
});
test('history: one gesture on one setting is one step; a patch that changes nothing is no step; null is "the default"', () => {
  let s = fresh();
  const h = newHistory(),
    s0 = s;
  for (const v of [0.02, 0.03, 0.04, 0.05]) s = histDo(h, s, { target: 'look', param: 'size', value: v }, { gesture: 1, tag: 'house' }).state;
  assert.equal(h.done.length, 1);
  assert.equal(h.done[0].tag, 'house');
  s = histDo(h, s, { target: 'look', param: 'soft', value: 0.2 }, { gesture: 1 }).state;
  s = histDo(h, s, { target: 'look', param: 'size', value: 0.06 }, { gesture: 2 }).state;
  assert.equal(h.done.length, 3, 'another setting, or another gesture, is another step');
  s = histDo(h, s, { target: 'look', param: 'size', value: 0.06 }).state;
  assert.equal(h.done.length, 3, 'the same value again is no step');
  s = histUndo(h, histUndo(h, s).state).state;
  assert.equal(s.look.params.size, 0.05, 'the gesture is undone to where it ended');
  s = histUndo(h, s).state;
  assert.equal(snap(s), snap(s0), 'and then to where it began');
  s = histDo(h, s, { target: 'recipe', node: 'walls', param: 'n', value: 500 }).state;
  s = histDo(h, s, { target: 'recipe', node: 'walls', param: 'n', value: null }).state;
  assert.equal('n' in s.recipe.nodes[0].params, false);
  assert.equal(histUndo(h, s).state.recipe.nodes[0].params.n, 500);
});
test('panel: every setting of the look and of every node is a control, with its value, its default and its ends', () => {
  const s = histDo(newHistory(), fresh(), { target: 'look', param: 'glow', value: true }).state,
    panel = panelOf(s);
  assert.equal(panel[0].target, 'look');
  assert.deepEqual(panel[0].controls.map((c) => c.param), Object.keys(LOOKS.sprites.params));
  const glow = panel[0].controls.find((c) => c.param === 'glow');
  assert.deepEqual([glow.value, glow.default, glow.changed, glow.type], [true, false, true, 'bool']);
  for (const node of s.recipe.nodes) {
    const sec = panel.find((x) => x.node === node.id),
      want = Object.keys(OPS[node.op].params);
    if (!want.length) assert.equal(sec, undefined, node.id + ' has nothing to set');
    else assert.deepEqual(sec.controls.map((c) => c.param), want, node.id);
  }
  const walls = panel.find((x) => x.node === 'walls').controls;
  assert.equal(walls.find((c) => c.param === 'n').value, 1000);
  assert.equal(walls.find((c) => c.param === 'n').live, false, 'a count of points is applied when the slider is let go');
  assert.deepEqual(walls.find((c) => c.param === 'shape').options, ['box', 'sphere', 'torus', 'disc']);
  assert.equal(walls.find((c) => c.param === 'size').label, 'Size');
});
test('panel: every control can be set to its default and to its ends by a patch, in every scene and look', () => {
  for (const make of Object.values(SCENES)) {
    const s = { recipe: make(500), look: newLook('sprites') };
    for (const sec of panelOf(s))
      for (const c of sec.controls) {
        const values = [c.default, c.value];
        if (c.min !== undefined) values.push(c.min);
        if (c.max !== undefined) values.push(c.max);
        if (c.options) values.push(...c.options);
        for (const value of values) assert.equal(checkPatch(s, { target: sec.target, node: sec.node, param: c.param, value }), '', sec.title + ' ' + c.param + ' = ' + JSON.stringify(value));
      }
  }
});
test('panel: a slider covers its whole range, log where the range is a thousandfold, and lands on values the schema takes', () => {
  const s = fresh();
  let sliders = 0;
  for (const sec of panelOf(s))
    for (const c of sec.controls) {
      if (c.scale !== 'log' && c.scale !== 'linear') continue;
      sliders++;
      assert.ok(Math.abs(sliderValue(c, 0) - c.min) <= Math.abs(c.min) * 1e-3 && Math.abs(sliderValue(c, 1000) - c.max) <= Math.abs(c.max) * 1e-3, c.param + ' reaches its ends');
      for (let place = 0; place <= 1000; place += 50) {
        const v = sliderValue(c, place);
        assert.equal(checkPatch(s, { target: sec.target, node: sec.node, param: c.param, value: v }), '', c.param + ' at ' + place + ' = ' + v);
        // a value put back on the slider stays the value it was (a whole number may sit a few places off where it was read)
        if (c.type === 'int') assert.equal(sliderValue(c, sliderPlace(c, v)), v, c.param + ': ' + v + ' does not stay');
        else assert.ok(Math.abs(sliderPlace(c, v) - place) <= 2, c.param + ': ' + v + ' goes back to ' + sliderPlace(c, v) + ', not ' + place);
      }
    }
  assert.ok(sliders >= 5);
  const size = panelOf(s)[0].controls.find((c) => c.param === 'size'),
    n = panelOf(s).find((x) => x.node === 'walls').controls.find((c) => c.param === 'n');
  assert.equal(size.scale, 'log');
  assert.equal(n.scale, 'log');
  assert.equal(sliderValue(n, 500), Math.round(Math.sqrt(4000000)), 'half way along a log slider is the geometric middle');
  assert.equal(panelOf(s).find((x) => x.node === 'wallsC').controls.find((c) => c.param === 'lo').scale, 'free', 'no ends: a number box, not a slider');
});
test('timed: a recipe follows the time only when an operator in it is asked to move', () => {
  const s = { recipe: SCENES.slab(500), look: newLook() };
  assert.equal(recipeTimed(s.recipe), false);
  const moving = applyPatch(s, { target: 'recipe', node: 'j', param: 'speed', value: 3 }).state.recipe;
  assert.equal(recipeTimed(moving), true);
  assert.notDeepEqual(evaluate(moving, 0).columns.P, evaluate(moving, 1).columns.P);
  assert.equal(recipeTimed(applyPatch({ recipe: moving, look: s.look }, { target: 'recipe', node: 'j', param: 'amount', value: 0 }).state.recipe), false);
});
