// director: how a scene is steered (seam S8). Every control, whatever it is (a panel, a score, a prompt, a session
// through MCP), does one thing: it hands over a patch. A patch names one setting of the recipe or of the look:
//   { target: 'recipe', node, param, value }   or   { target: 'look', param, value }
// It is checked against that operator's or that look's own schema before anything changes; an invalid patch changes
// nothing and says why. Every patch that is applied is kept with what it replaced, so each can be undone and redone.
// The state a director works on is { recipe, look }; nothing here changes a state it is given.
// Fork A "Panel": panelOf(state) reads the same schemas and lists every setting as a control, so no control is hand-built.
import { OPS, checkRecipe } from './recipe.js';
import { LOOKS, checkLook } from './look.js';
import { checkParams, fillParams } from './kk-util.js';
import { checkPatchShape } from './contracts.js';

const dirSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// where a patch lands: { schema, params (as set now), where } or { bad }
function patchPlace(state, patch, ops, looks) {
  const bad = checkPatchShape(patch);
  if (bad) return { bad };
  if (patch.target === 'look') {
    const kind = looks[state.look.kind];
    return { schema: kind.params, params: state.look.params || {}, where: 'look: ' };
  }
  const node = state.recipe.nodes.find((x) => x.id === patch.node);
  if (!node) return { bad: 'no node ' + patch.node };
  return { schema: ops[node.op].params, params: node.params || {}, where: patch.node + ': ' };
}
// may this patch be applied? '' when it may, else why not
// (a value of null means "back to its default")
export function checkPatch(state, patch, ops = OPS, looks = LOOKS) {
  const at = patchPlace(state, patch, ops, looks);
  if (at.bad) return at.bad;
  if (patch.value === null) return at.schema[patch.param] ? '' : at.where + patch.param + ': no such setting';
  return checkParams(at.schema, { [patch.param]: patch.value }, at.where);
}
// the state with the patch applied (a new state), and what the setting was before (undefined: it stood at its default)
export function applyPatch(state, patch, ops = OPS, looks = LOOKS) {
  const bad = checkPatch(state, patch, ops, looks);
  if (bad) throw new Error('patch: ' + bad);
  const set = (params) => {
    const o = { ...(params || {}) };
    if (patch.value === null) delete o[patch.param];
    else o[patch.param] = patch.value;
    return o;
  };
  if (patch.target === 'look') return { state: { ...state, look: { ...state.look, params: set(state.look.params) } }, before: (state.look.params || {})[patch.param] };
  let before;
  const nodes = state.recipe.nodes.map((node) => {
    if (node.id !== patch.node) return node;
    before = (node.params || {})[patch.param];
    return { ...node, params: set(node.params) };
  });
  return { state: { ...state, recipe: { ...state.recipe, nodes } }, before };
}
// ---- the list of what was done. histDo applies a patch and remembers it; histUndo and histRedo walk the list.
// Each answers { state, error, entry }: on an error the state is the one handed in, untouched.
// opts.gesture: patches of one gesture (a slider being dragged) to the same setting count as one step.
// opts.tag: anything the caller wants back with the entry (the page keeps which scene the patch was for).
export const newHistory = () => ({ done: [], undone: [] });
export function histDo(h, state, patch, opts = {}, ops = OPS, looks = LOOKS) {
  const bad = checkPatch(state, patch, ops, looks);
  if (bad) return { state, error: bad, entry: null };
  const { state: next, before } = applyPatch(state, patch, ops, looks),
    last = h.done[h.done.length - 1],
    same = last && opts.gesture !== undefined && last.gesture === opts.gesture && last.patch.target === patch.target && last.patch.node === patch.node && last.patch.param === patch.param;
  if (dirSame(next, state)) return { state, error: '', entry: null }; // nothing changed: nothing to undo
  let entry;
  if (same) entry = Object.assign(last, { patch: { ...patch } }); // the same gesture: one step, from where it began
  else {
    entry = { patch: { ...patch }, before, gesture: opts.gesture, tag: opts.tag };
    h.done.push(entry);
  }
  h.undone.length = 0;
  return { state: next, error: '', entry };
}
const histBack = (entry) => ({ ...entry.patch, value: entry.before === undefined ? null : entry.before });
export function histUndo(h, state, ops = OPS, looks = LOOKS) {
  const entry = h.done[h.done.length - 1];
  if (!entry) return { state, error: 'nothing to undo', entry: null };
  const next = applyPatch(state, histBack(entry), ops, looks).state;
  h.done.pop();
  h.undone.push(entry);
  return { state: next, error: '', entry };
}
export function histRedo(h, state, ops = OPS, looks = LOOKS) {
  const entry = h.undone[h.undone.length - 1];
  if (!entry) return { state, error: 'nothing to redo', entry: null };
  const next = applyPatch(state, entry.patch, ops, looks).state;
  h.undone.pop();
  h.done.push(entry);
  return { state: next, error: '', entry };
}
// the next entry an undo or a redo would take, without taking it (the page needs its tag to pick the right state)
export const histPeek = (h, which = 'undo') => (which === 'undo' ? h.done[h.done.length - 1] : h.undone[h.undone.length - 1]) || null;

// ---- the panel: every setting of the look and of each node as a control, read from the schemas.
//   [ { title, target, node?, controls: [ { param, label, type, value, default, changed, min?, max?, options?, scale, live } ] } ]
// scale: 'log' when a slider must cover a thousandfold or more, 'linear' when it has both ends, 'free' when it has not.
// live: whether it may be applied while it is dragged (a whole number of points is applied when it is let go).
const dirLabel = (s) => s.charAt(0).toUpperCase() + s.slice(1).replace(/([a-z])([A-Z])/g, '$1 $2');
function dirControls(schema, params) {
  const full = fillParams(schema, params);
  return Object.entries(schema).map(([param, d]) => {
    const numeric = d.type === 'number' || d.type === 'int',
      ends = numeric && d.min !== undefined && d.max !== undefined,
      scale = !numeric ? 'none' : !ends ? 'free' : d.min > 0 && d.max / d.min >= 1000 ? 'log' : d.min === 0 && d.max >= 1000 ? 'free' : 'linear';
    return { param, label: dirLabel(param), type: d.type, value: full[param], default: d.default, changed: !dirSame(full[param], d.default), min: d.min, max: d.max, options: d.options, scale, live: d.type !== 'int' && d.type !== 'text' };
  });
}
export function panelOf(state, ops = OPS, looks = LOOKS) {
  const out = [{ title: 'Look · ' + state.look.kind, target: 'look', controls: dirControls(looks[state.look.kind].params, state.look.params) }];
  for (const node of state.recipe.nodes) {
    const controls = dirControls(ops[node.op].params, node.params);
    if (controls.length) out.push({ title: node.id + ' · ' + node.op, target: 'recipe', node: node.id, controls });
  }
  return out;
}
// a slider runs 0..1000; these turn its place into a control's value and back
export function sliderValue(c, place) {
  const u = Math.min(1, Math.max(0, place / 1000)),
    v = c.scale === 'log' ? c.min * (c.max / c.min) ** u : c.min + (c.max - c.min) * u;
  if (c.type === 'int') return Math.round(v);
  const digits = Math.max(0, 3 - Math.floor(Math.log10(Math.max(Math.abs(v), 1e-9)))); // four significant figures
  return Math.min(c.max, Math.max(c.min, +v.toFixed(Math.min(8, digits))));
}
export function sliderPlace(c, value) {
  const v = Math.min(c.max, Math.max(c.min, value));
  return Math.round((c.scale === 'log' ? Math.log(v / c.min) / Math.log(c.max / c.min) : (v - c.min) / (c.max - c.min)) * 1000);
}
// is the state whole? (what a director leaves behind must still run and draw)
export const checkState = (state, ops = OPS, looks = LOOKS) => checkRecipe(state.recipe, ops) || checkLook(state.look, looks);
