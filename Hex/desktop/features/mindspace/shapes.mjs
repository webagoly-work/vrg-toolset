// shapes.mjs: one shape per layer, so a layer is known without its colour. Points in a box from -1 to 1, used by the canvas and the icons.
const ring = (n, r = 1, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + i * 2 * Math.PI / n; return [r * Math.cos(a), r * Math.sin(a)]; });
export const SHAPES = {
  circle: ring(16, .92),
  star: ring(8, 1, -Math.PI / 2).map(([x, y], i) => (i % 2 ? [x * .45, y * .45] : [x * 1.15, y * 1.15])),
  diamond: ring(4, 1.12),
  square: [[-.84, -.84], [.84, -.84], [.84, .84], [-.84, .84]],
  hexagon: ring(6, 1.08),
  bar: [[-1.1, -.45], [1.1, -.45], [1.1, .45], [-1.1, .45]],
  triangle: [[0, -1.05], [1.05, .8], [-1.05, .8]],
  cross: [[-.4, -1], [.4, -1], [.4, -.4], [1, -.4], [1, .4], [.4, .4], [.4, 1], [-.4, 1], [-.4, .4], [-1, .4], [-1, -.4], [-.4, -.4]],
};
export const outline = name => 'M' + SHAPES[name].map(p => p.map(v => (v * 6 + 8).toFixed(2)).join(' ')).join('L') + 'Z';   // for a 16 × 16 icon
