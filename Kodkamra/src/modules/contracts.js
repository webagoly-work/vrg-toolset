// contracts: the seams of the Ködkamra as checks (docs/kodkamra/CONTRACTS.md). Each check answers '' when the thing
// keeps its seam's contract, else what is missing; the same check serves every fork behind that seam, as checkEngine
// serves the Sand pet's four engines. The records' own checks live with their modules: checkCloud (cloud.js),
// checkRecipe and checkOp (recipe.js), checkLook (look.js).
function contractCalls(x, what, calls) {
  if (!x || typeof x.kind !== 'string' || !x.kind) return what + ' has a kind';
  for (const k of calls) if (typeof x[k] !== 'function') return x.kind + ': ' + k + '() is missing';
  return '';
}
const contractSchema = (x) => (x.params && typeof x.params === 'object' ? '' : x.kind + ': no params schema');

// S2: a source loads a cloud
export const checkSource = (s) => contractCalls(s, 'a source', ['load']);
// S4: a solver is the Sand pet's engine contract, widened: it is told the world each step and works on a cloud's columns
export function checkSolver(e) {
  const bad = contractCalls(e, 'a solver', ['fresh', 'step', 'stir', 'dispose']);
  if (bad) return bad;
  if (!(e.n >= 0)) return e.kind + ': n is not a count';
  if (!Array.isArray(e.reads) || !Array.isArray(e.writes)) return e.kind + ': it does not say which columns it reads and writes';
  return '';
}
// S5: a compute backend runs one kernel over columns
export const checkBackend = (b) => contractCalls(b, 'a backend', ['run', 'dispose']);
// S6: a kind of look is program text, the columns it draws from, and the uniforms it wants set
export function checkLookKind(l) {
  const bad = contractCalls(l, 'a look', ['uniforms']) || contractSchema(l);
  if (bad) return bad;
  if (!l.glsl || typeof l.glsl.vs !== 'string' || typeof l.glsl.fs !== 'string') return l.kind + ': no program text';
  if (!l.attributes || !Object.keys(l.attributes).length) return l.kind + ': it draws from no column';
  return '';
}
// S7: a morph plans the way from one cloud to another
export const checkMorph = (m) => contractCalls(m, 'a morph', ['plan']) || contractSchema(m);
// what a plan must be
export function checkMorphPlan(M) {
  const bad = contractCalls(M, 'a morph plan', ['at', 'atBeat']);
  if (bad) return bad;
  if (!(M.n > 0)) return M.kind + ': n is not a count';
  if (!M.extra || !(M.extra.a >= 0) || !(M.extra.b >= 0)) return M.kind + ': the difference in count is not declared';
  if (!M.bounds || !M.bounds.lo || !M.bounds.hi) return M.kind + ': no bounds';
  return '';
}
// S7': a stage shows a cloud in a page
export const checkStage = (s) => contractCalls(s, 'a stage', ['mount', 'setCamera', 'pick', 'draw', 'dispose']);
// S8: a director hands over patches; a patch names a record and one setting in it
export function checkPatchShape(p) {
  if (!p || (p.target !== 'recipe' && p.target !== 'look')) return 'a patch names its target: recipe or look';
  if (p.target === 'recipe' && typeof p.node !== 'string') return 'a recipe patch names a node';
  if (typeof p.param !== 'string') return 'a patch names a setting';
  if (p.value === undefined) return 'a patch has a value';
  return '';
}
