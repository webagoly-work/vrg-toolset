// Materia: the shared grid and neighbour interface of every form (nooro/materia/TECH.md, part 3).
//
// One grid is w x h cells, row-major (cell index i = y * w + x). Its topology is one neighbour table, four cell indices
// per cell, in the order +x, -x, +y, -y. That is the layout of the Nooro land's gluings (non-Euclidean prototype P1,
// nooro/land/rules.js on the Nooro line): every step is a bijection and -x undoes +x, so every walk made of unit steps
// is a bijection too. A form never computes a neighbour itself; it reads the table, on the CPU (this module) and on the
// GPU (the same table as an RGBA32I texture, see GLSL below). So a form written against this interface runs unchanged
// on a torus, a Klein bottle, a projective plane, or any table the land hands over (fromTable).
//
// Scalar fields (heights, densities) need nothing more. Vector fields (a gradient, a flow) are read in the cell's own
// chart frame: a central difference u(+x) - u(-x) is always taken in the local frame, so normals and slopes stay
// right across a mirror seam. A vector *stored* in a cell and carried over a seam must be transported by the seam's
// map; seamFlip() tells which axes a step reverses.
//
// UMD: window.MateriaGrid in a page, require() in Node. No dependencies. Our own code.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MateriaGrid = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const NB = { xp: 0, xm: 1, yp: 2, ym: 3 };
  const KINDS = ['torus', 'klein', 'projective', 'open'];

  // the neighbour table of a w x h grid of one kind.
  //   torus:      x and y wrap
  //   klein:      crossing the x edge mirrors y (the glide axis is x)
  //   projective: crossing the x edge mirrors y, crossing the y edge mirrors x
  //   open:       a bounded sheet; a step off the edge stays in the cell (reflecting wall). Not a bijection at the rim,
  //               so a mass-moving rule must treat the rim itself; diffusion-like stencils are fine (zero-flux edge).
  function table(w, h, kind) {
    kind = kind || 'torus';
    if (KINDS.indexOf(kind) < 0) throw new Error('unknown grid kind "' + kind + '" (' + KINDS.join(', ') + ')');
    if (!(w > 1 && h > 1)) throw new Error('the grid needs at least 2 x 2 cells');
    const nb = new Int32Array(w * h * 4), mx = kind === 'klein' || kind === 'projective', my = kind === 'projective';
    const open = kind === 'open';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, k = i * 4;
      nb[k] = x + 1 < w ? i + 1 : open ? i : (mx ? h - 1 - y : y) * w;
      nb[k + 1] = x > 0 ? i - 1 : open ? i : (mx ? h - 1 - y : y) * w + w - 1;
      nb[k + 2] = y + 1 < h ? i + w : open ? i : (my ? w - 1 - x : x);
      nb[k + 3] = y > 0 ? i - w : open ? i : (h - 1) * w + (my ? w - 1 - x : x);
    }
    return nb;
  }

  // A grid: { w, h, n, kind, nb }. kind defaults to torus.
  function create(w, h, kind) {
    const nb = table(w, h, kind || 'torus');
    return { w, h, n: w * h, kind: kind || 'torus', nb };
  }

  // Adopt a table built elsewhere: the land's gluing object ({ w, h, kind, nb }), or null for its plain torus.
  // Checks that it is one-to-one (each step undone by its opposite), as the land does.
  function fromTable(w, h, landTopology) {
    if (!landTopology) return create(w, h, 'torus');
    const nb = landTopology.nb;
    if (!(nb instanceof Int32Array) || nb.length !== w * h * 4) throw new Error('the table must be an Int32Array of w*h*4');
    const g = { w, h, n: w * h, kind: landTopology.kind || 'custom', nb };
    const bad = checkBijective(g);
    if (bad >= 0) throw new Error('the table is not one-to-one at cell ' + bad);
    return g;
  }

  // -1 when every step is undone by its opposite, else the first cell where that fails. (The open sheet fails at the
  // rim by design; do not call this on it.)
  function checkBijective(g) {
    const nb = g.nb;
    for (let i = 0; i < g.n; i++)
      if (nb[nb[i * 4] * 4 + 1] !== i || nb[nb[i * 4 + 1] * 4] !== i || nb[nb[i * 4 + 2] * 4 + 3] !== i || nb[nb[i * 4 + 3] * 4 + 2] !== i)
        return i;
    return -1;
  }

  const step = (g, i, d) => g.nb[i * 4 + d];
  // the walk "dx unit steps along x, then dy along y" (the land's walk); walkYX goes y first. At a corner of a glued
  // land the two can differ (holonomy), so a form that needs diagonals must say which order it means.
  function walk(g, i, dx, dy) {
    for (let k = Math.abs(dx), s = dx > 0 ? 0 : 1; k > 0; k--) i = g.nb[i * 4 + s];
    for (let k = Math.abs(dy), s = dy > 0 ? 2 : 3; k > 0; k--) i = g.nb[i * 4 + s];
    return i;
  }
  function walkYX(g, i, dx, dy) {
    for (let k = Math.abs(dy), s = dy > 0 ? 2 : 3; k > 0; k--) i = g.nb[i * 4 + s];
    for (let k = Math.abs(dx), s = dx > 0 ? 0 : 1; k > 0; k--) i = g.nb[i * 4 + s];
    return i;
  }

  // which axes a unit step from cell i reverses (for transporting a stored vector): { fx, fy } each +1 or -1.
  function seamFlip(g, i, d) {
    const j = step(g, i, d), x = i % g.w, y = (i / g.w) | 0, xj = j % g.w, yj = (j / g.w) | 0;
    if (d < 2) {                                      // an x step: did y get mirrored?
      const wrapped = (d === 0 && x === g.w - 1) || (d === 1 && x === 0);
      return { fx: 1, fy: wrapped && yj !== y ? -1 : 1 };
    }
    const wrapped = (d === 2 && y === g.h - 1) || (d === 3 && y === 0);
    return { fx: wrapped && xj !== x ? -1 : 1, fy: 1 };
  }

  // the five-point Laplacian of a scalar field at cell i, in cell units (divide by dx^2 for physical units)
  function lap(g, f, i) {
    const k = i * 4, nb = g.nb;
    return f[nb[k]] + f[nb[k + 1]] + f[nb[k + 2]] + f[nb[k + 3]] - 4 * f[i];
  }
  // the same in float32 arithmetic, op by op, as a fragment shader does it (for GPU = CPU checks)
  const fr = Math.fround;
  function lap32(g, f, i) {
    const k = i * 4, nb = g.nb;
    return fr(fr(fr(fr(fr(f[nb[k]] + f[nb[k + 1]]) + f[nb[k + 2]]) + f[nb[k + 3]])) - fr(4 * f[i]));
  }
  // the whole field's Laplacian into out (Float32Array or Float64Array)
  function laplacian(g, f, out) {
    out = out || new f.constructor(g.n);
    for (let i = 0; i < g.n; i++) out[i] = lap(g, f, i);
    return out;
  }
  // central-difference gradient in the cell's own frame: [du/dx, du/dy] in cell units
  function grad(g, f, i) {
    const k = i * 4, nb = g.nb;
    return [0.5 * (f[nb[k]] - f[nb[k + 1]]), 0.5 * (f[nb[k + 2]] - f[nb[k + 3]])];
  }

  // The GLSL side (WebGL2, GLSL ES 3.00). A pass includes this and reads neighbours through nb():
  //   uniform highp isampler2D uNb;   // the table: RGBA32I, w x h, texel (x, y) = (+x, -x, +y, -y) cell indices
  //   uniform ivec2 uSize;            // (w, h)
  //   ivec2 cellXY(int i); int cellIndex(ivec2 p); ivec4 nbOf(ivec2 p); float at(sampler2D f, int i) (the .r channel)
  const GLSL = [
    'uniform highp isampler2D uNb;',
    'uniform ivec2 uSize;',
    'ivec2 cellXY(int i) { return ivec2(i % uSize.x, i / uSize.x); }',
    'int cellIndex(ivec2 p) { return p.y * uSize.x + p.x; }',
    'ivec4 nbOf(ivec2 p) { return texelFetch(uNb, p, 0); }',
    'vec4 fetchCell(highp sampler2D f, int i) { return texelFetch(f, cellXY(i), 0); }',
    // the five-point Laplacian of channel c, summed in the same order as lap32 on the CPU
    'vec4 lap4(highp sampler2D f, ivec2 p) {',
    '  ivec4 n = nbOf(p);',
    '  vec4 s = fetchCell(f, n.x) + fetchCell(f, n.y);',
    '  s = s + fetchCell(f, n.z);',
    '  s = s + fetchCell(f, n.w);',
    '  return s - 4.0 * texelFetch(f, p, 0);',
    '}'
  ].join('\n');

  return { NB, KINDS, table, create, fromTable, checkBijective, step, walk, walkYX, seamFlip, lap, lap32, laplacian, grad, GLSL };
});
