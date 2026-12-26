// recipe: a scene as data (seam S3). A recipe is a list of nodes; each node is one operator with its settings:
//   { format: 'vrg-recipe', version: 1, seed, nodes: [ { id, op, params?, in? } ], out? }
// A node reads the node before it, unless `in` names the nodes it reads (so fork A, the stack, and fork B, the graph,
// are one file format: a stack is a graph with one path). `out` names the node whose cloud is the scene: the last one
// when it is left out. The same recipe, seed and time give the same cloud on every machine.
// An operator is { kind, inputs (how many clouds it reads), params (a schema, kk-util checkParams), timed?(params), run(inputs,
// params, ctx) -> cloud }; ctx = { rnd (its own seeded generator), t (the time), assets (clouds by name) }.
// An operator never changes a cloud it is given.
import { withColumn, columnOf, subsetCloud, mergeClouds, boundsOf, checkCloud } from './cloud.js';
import { shapeCloud, SHAPES } from './sources.js';
import { kkRng, kkHash, kkClamp, checkParams, fillParams } from './kk-util.js';

export const RECIPE_FORMAT = 'vrg-recipe';
export const RECIPE_VERSION = 1;

const V3 = (d) => ({ type: 'vec3', default: d });
function opMapP(c, f) {
  const P = c.columns.P.data,
    out = new Float32Array(P.length),
    p = [0, 0, 0];
  for (let i = 0; i < c.n; i++) {
    p[0] = P[i * 3];
    p[1] = P[i * 3 + 1];
    p[2] = P[i * 3 + 2];
    f(p, i);
    out.set(p, i * 3);
  }
  return withColumn(c, 'P', 3, 'f32', out);
}
// how far p is outside (+) or inside (-) a shape centred on `at`
function opDistance(shape, p, at, size) {
  const x = p[0] - at[0], y = p[1] - at[1], z = p[2] - at[2];
  if (shape === 'sphere') return Math.hypot(x, y, z) - size[0] / 2;
  if (shape === 'plane') return y;
  if (shape === 'torus') return Math.hypot(Math.hypot(x, z) - (size[0] / 2 - size[1] / 2), y) - size[1] / 2;
  const qx = Math.abs(x) - size[0] / 2, qy = Math.abs(y) - size[1] / 2, qz = Math.abs(z) - size[2] / 2; // box
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
}

export const OPS = {
  // -- where clouds enter
  shape: {
    kind: 'shape',
    inputs: 0,
    params: { shape: { type: 'choice', options: SHAPES, default: 'sphere' }, n: { type: 'int', default: 10000, min: 1, max: 4000000 }, size: V3([1, 1, 1]) },
    run: (_, p, ctx) => shapeCloud({ shape: p.shape, n: p.n, size: p.size, seed: Math.floor(ctx.rnd() * 4294967296) }),
  },
  asset: {
    kind: 'asset',
    inputs: 0,
    params: { name: { type: 'text', default: '' } },
    run: (_, p, ctx) => {
      const c = ctx.assets[p.name];
      if (!c) throw new Error('asset: nothing is loaded as "' + p.name + '"');
      return c;
    },
  },
  // -- one cloud in, one out
  transform: {
    kind: 'transform',
    inputs: 1,
    params: { move: V3([0, 0, 0]), turn: V3([0, 0, 0]), scale: V3([1, 1, 1]) }, // turn: degrees about x, then y, then z
    run: ([c], p) => {
      const [ax, ay, az] = p.turn.map((d) => (d * Math.PI) / 180),
        cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
      return opMapP(c, (q) => {
        let x = q[0] * p.scale[0], y = q[1] * p.scale[1], z = q[2] * p.scale[2], t;
        t = y * cx - z * sx; z = y * sx + z * cx; y = t;
        t = x * cy + z * sy; z = -x * sy + z * cy; x = t;
        t = x * cz - y * sz; y = x * sz + y * cz; x = t;
        q[0] = x + p.move[0]; q[1] = y + p.move[1]; q[2] = z + p.move[2];
      });
    },
  },
  crop: {
    kind: 'crop',
    inputs: 1,
    params: { lo: V3([-1, -1, -1]), hi: V3([1, 1, 1]), keep: { type: 'choice', options: ['inside', 'outside'], default: 'inside' } },
    run: ([c], p) => {
      const P = c.columns.P.data,
        idx = [];
      for (let i = 0; i < c.n; i++) {
        let inside = true;
        for (let k = 0; k < 3; k++) if (P[i * 3 + k] < p.lo[k] || P[i * 3 + k] > p.hi[k]) inside = false;
        if (inside === (p.keep === 'inside')) idx.push(i);
      }
      return subsetCloud(c, idx);
    },
  },
  thin: {
    kind: 'thin',
    inputs: 1,
    params: { keep: { type: 'number', default: 0.5, min: 0, max: 1 } },
    run: ([c], p, ctx) => {
      const idx = [];
      for (let i = 0; i < c.n; i++) if (ctx.rnd() < p.keep) idx.push(i);
      return subsetCloud(c, idx);
    },
  },
  jitter: {
    kind: 'jitter',
    inputs: 1,
    timed: (p) => p.speed > 0 && p.amount > 0, // it follows the time only when it is asked to move
    params: { amount: { type: 'number', default: 0.01, min: 0, max: 10 }, speed: { type: 'number', default: 0, min: 0, max: 100 } },
    // each point is moved by its own fixed offset; with a speed the offset turns in time, so the cloud shimmers in place
    run: ([c], p, ctx) =>
      opMapP(c, (q) => {
        const a = ctx.rnd() * Math.PI * 2 + ctx.t * p.speed, z = ctx.rnd() * 2 - 1, r = Math.sqrt(1 - z * z) * p.amount * Math.cbrt(ctx.rnd());
        q[0] += r * Math.cos(a); q[1] += z * p.amount; q[2] += r * Math.sin(a);
      }),
  },
  colour: {
    kind: 'colour',
    inputs: 1,
    // colour from a column: its part `part` is read, lo..hi is spread from colour `from` to colour `to`.
    // With lo = hi the range is the column's own least and greatest.
    params: { by: { type: 'text', default: 'P' }, part: { type: 'int', default: 1, min: 0, max: 15 }, lo: { type: 'number', default: 0 }, hi: { type: 'number', default: 0 }, from: { type: 'color', default: [0.1, 0.3, 0.6] }, to: { type: 'color', default: [1, 0.9, 0.7] } },
    run: ([c], p) => {
      const col = columnOf(c, p.by);
      if (p.part >= col.size) throw new Error('colour: column ' + p.by + ' has no part ' + p.part);
      let lo = p.lo, hi = p.hi;
      if (!(hi > lo)) {
        lo = Infinity; hi = -Infinity;
        for (let i = 0; i < c.n; i++) { const v = col.data[i * col.size + p.part]; if (v < lo) lo = v; if (v > hi) hi = v; }
      }
      const out = new Float32Array(c.n * 3);
      for (let i = 0; i < c.n; i++) {
        const u = hi > lo ? kkClamp((col.data[i * col.size + p.part] - lo) / (hi - lo), 0, 1) : 0;
        for (let k = 0; k < 3; k++) out[i * 3 + k] = p.from[k] + (p.to[k] - p.from[k]) * u;
      }
      return withColumn(c, 'Cd', 3, 'f32', out);
    },
  },
  attract: {
    kind: 'attract',
    inputs: 1,
    // every point goes `amount` of its way to the nearest place on a shape's surface (1: it lands on it)
    params: { shape: { type: 'choice', options: ['sphere', 'box', 'torus', 'plane'], default: 'sphere' }, at: V3([0, 0, 0]), size: V3([1, 1, 1]), amount: { type: 'number', default: 1, min: 0, max: 1 } },
    run: ([c], p) => {
      const e = 1e-3, g = [0, 0, 0], w = [0, 0, 0];
      return opMapP(c, (q) => {
        for (let s = 0; s < (p.amount === 1 ? 4 : 1); s++) { // a full pull is refined, so the point lands on the surface
          const d = opDistance(p.shape, q, p.at, p.size);
          for (let k = 0; k < 3; k++) {
            w[0] = q[0]; w[1] = q[1]; w[2] = q[2];
            w[k] += e;
            g[k] = (opDistance(p.shape, w, p.at, p.size) - d) / e;
          }
          const l = Math.hypot(g[0], g[1], g[2]) || 1, step = d * p.amount;
          for (let k = 0; k < 3; k++) q[k] -= (g[k] / l) * step;
        }
      });
    },
  },
  upright: {
    kind: 'upright',
    inputs: 1,
    params: {},
    // turned so that its own up is y: after this every cloud stands the same way, whatever its source's axes were
    run: ([c]) => {
      const turn = { y: null, '-y': (x, y, z) => [x, -y, -z], z: (x, y, z) => [x, z, -y], '-z': (x, y, z) => [x, -z, y], x: (x, y, z) => [-y, x, z], '-x': (x, y, z) => [y, -x, z] }[c.up];
      if (!turn) return c;
      let o = { ...c, up: 'y' };
      for (const name of ['P', 'N', 'v']) {
        if (!c.columns[name]) continue;
        const d = c.columns[name].data,
          out = new Float32Array(d.length);
        for (let i = 0; i < d.length; i += 3) out.set(turn(d[i], d[i + 1], d[i + 2]), i);
        o = withColumn(o, name, 3, 'f32', out);
      }
      return o;
    },
  },
  fit: {
    kind: 'fit',
    inputs: 1,
    // centred on the origin and scaled so that its longest side is `size`. The result is in the stage's own units
    // ('stage'): two clouds of any source can then share a stage and be morphed into each other.
    params: { size: { type: 'number', default: 2, min: 0.001, max: 1000 } },
    run: ([c], p) => {
      const { lo, hi } = boundsOf(c),
        side = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]),
        k = side > 0 ? p.size / side : 1,
        mid = lo.map((v, j) => (v + hi[j]) / 2);
      return { ...opMapP(c, (q) => { for (let j = 0; j < 3; j++) q[j] = (q[j] - mid[j]) * k; }), units: 'stage' };
    },
  },
  // -- two clouds in, one out
  merge: { kind: 'merge', inputs: 2, params: {}, run: ([a, b]) => mergeClouds(a, b) },
};

// is it an operator? (the same check for every one; a new operator is done when this and the recipe facts pass)
export function checkOp(o) {
  if (!o || typeof o.kind !== 'string') return 'an operator has a kind';
  if (!(o.inputs >= 0)) return o.kind + ': inputs is not a count';
  if (!o.params || typeof o.params !== 'object') return o.kind + ': no params schema';
  if (typeof o.run !== 'function') return o.kind + ': run() is missing';
  return checkParams(o.params, fillParams(o.params, {}), o.kind + ': default of ');
}

// does this node's cloud change with the time? (its operator says, from its settings)
const opTimed = (op, params) => (typeof op.timed === 'function' ? !!op.timed(params) : !!op.timed);
// does anything in the recipe follow the time? (a stage then works it out again every frame)
export const recipeTimed = (recipe, ops = OPS) => recipe.nodes.some((node) => ops[node.op] && opTimed(ops[node.op], fillParams(ops[node.op].params, node.params)));
// which nodes a node reads: its `in`, or the node before it
function recipeInputs(recipe, k, ops) {
  const node = recipe.nodes[k],
    want = (ops[node.op] || { inputs: 0 }).inputs;
  if (node.in) return node.in;
  return want === 0 ? [] : k > 0 ? [recipe.nodes[k - 1].id] : [];
}
// is it a recipe that can be run? '' when it is, else what is wrong
export function checkRecipe(recipe, ops = OPS) {
  if (!recipe || recipe.format !== RECIPE_FORMAT) return 'not a ' + RECIPE_FORMAT;
  if (recipe.version !== RECIPE_VERSION) return RECIPE_FORMAT + ' version ' + recipe.version + ' is not known';
  if (!Array.isArray(recipe.nodes) || !recipe.nodes.length) return 'no nodes';
  if (recipe.seed !== undefined && !Number.isInteger(recipe.seed)) return 'seed is not a whole number';
  const seen = new Set();
  for (let k = 0; k < recipe.nodes.length; k++) {
    const node = recipe.nodes[k];
    if (!node || typeof node.id !== 'string' || !node.id) return 'node ' + k + ' has no id';
    if (seen.has(node.id)) return 'two nodes are called ' + node.id;
    const op = ops[node.op];
    if (!op) return node.id + ': no operator ' + node.op;
    const bad = checkParams(op.params, node.params || {}, node.id + ': ');
    if (bad) return bad;
    const ins = recipeInputs(recipe, k, ops);
    if (ins.length !== op.inputs) return node.id + ': ' + node.op + ' reads ' + op.inputs + ' cloud' + (op.inputs === 1 ? '' : 's') + ', it is given ' + ins.length;
    for (const i of ins) if (!seen.has(i)) return node.id + ': reads ' + i + ', which is not before it'; // so there is no loop
    seen.add(node.id);
  }
  if (recipe.out !== undefined && !seen.has(recipe.out)) return 'out names no node: ' + recipe.out;
  return '';
}
// a recipe from a plain list of [op, params] steps: the stack
export function stackRecipe(steps, seed = 1) {
  return { format: RECIPE_FORMAT, version: RECIPE_VERSION, seed, nodes: steps.map(([op, params], k) => ({ id: 'n' + (k + 1), op, params: params || {} })) };
}

// ---- evaluation. A cache keeps each node's cloud under a key made of the node, the seed, what it reads and (for an
// operator that uses the time) the time: change one node and only it and what reads it are worked out again.
export const newRecipeCache = () => ({ map: new Map(), runs: 0, ran: [] });
export function evaluate(recipe, t = 0, opts = {}) {
  const ops = opts.ops || OPS,
    bad = checkRecipe(recipe, ops);
  if (bad) throw new Error('recipe: ' + bad);
  const cache = opts.cache || newRecipeCache(),
    assets = opts.assets || {},
    seed = recipe.seed || 1,
    keys = {},
    clouds = {},
    used = new Set();
  cache.ran = [];
  // a node's key holds the keys of what it reads, so a change (or the time, for a timed operator) reaches all that is downstream
  recipe.nodes.forEach((node, k) => {
    const op = ops[node.op],
      ins = recipeInputs(recipe, k, ops),
      key = JSON.stringify([node.op, fillParams(op.params, node.params), node.id, seed, opTimed(op, fillParams(op.params, node.params)) ? t : null, node.op === 'asset' ? assetStamp(assets[(node.params || {}).name]) : null, ins.map((i) => keys[i])]);
    keys[node.id] = kkHash(key) + ':' + key.length + ':' + node.id; // short, so a long chain's keys do not grow
    const hit = cache.map.get(keys[node.id]);
    if (hit) clouds[node.id] = hit;
    else {
      const c = op.run(ins.map((i) => clouds[i]), fillParams(op.params, node.params), { rnd: kkRng(kkHash(seed + ':' + node.id)), t, assets });
      const wrong = checkCloud(c);
      if (wrong) throw new Error('recipe: ' + node.id + ' (' + node.op + ') gave no cloud: ' + wrong);
      clouds[node.id] = c;
      cache.map.set(keys[node.id], c);
      cache.runs++;
      cache.ran.push(node.id);
    }
    used.add(keys[node.id]);
  });
  for (const k of cache.map.keys()) if (!used.has(k)) cache.map.delete(k); // keep only this recipe's clouds
  return clouds[recipe.out || recipe.nodes[recipe.nodes.length - 1].id];
}
// an asset is told apart by a stamp of its own (given once), so a replaced asset is read again
let assetCount = 0;
const assetStamps = new WeakMap();
function assetStamp(c) {
  if (!c) return 0;
  if (!assetStamps.has(c)) assetStamps.set(c, ++assetCount);
  return assetStamps.get(c);
}
