// Builds power.js: the Varler power ON / OFF animation ("production studio logo") with logo v1's geometry baked in.
// node shared/varler-logo/power-build.js   (run after marks.js / logo.json / power-src.js change)
// Writes power.js here and the same file into splash/ (the folder VRG Mobile ships as assets, with power-splash.html).
const fs = require('fs'), path = require('path');
const { MARKS } = require('./marks.js');
const C = require('./logo.json').contours;
const f = v => +v.toFixed(2);

// The small leaf as traced is noisy (a step where the leaf gap meets the big leaf, a kink at its lower edge). Smooth
// each run between its true corners (stem joints, vein tip, vein base, leaf tip) and write it as cubic Béziers.
const RAW = C[0].q.slice(145, 225), CORNERS = [0, 7, 18, 48, 79];
function smoothRun(pts, passes) {
  let p = pts.map(a => a.slice());
  for (let k = 0; k < passes; k++) p = p.map((a, i) => (i === 0 || i === p.length - 1) ? a : [(p[i - 1][0] + 2 * a[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * a[1] + p[i + 1][1]) / 4]);
  return p;
}
function bez(p) { // Catmull-Rom through p, as C segments (endpoints keep their tangent toward the neighbour)
  let d = '';
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d;
}
let SMALL = `M${RAW[0][0]} ${RAW[0][1]}`;
for (let s = 0; s < CORNERS.length - 1; s++) {
  const run = RAW.slice(CORNERS[s], CORNERS[s + 1] + 1);
  SMALL += bez(smoothRun(run, run.length > 12 ? 4 : 1));
}
SMALL += 'Z';
// the leaf's outer edge only (no vein notch): the gap that the big leaf keeps round it follows this
let OUTER = `M${RAW[18][0]} ${RAW[18][1]}`;
for (const [a, b] of [[18, 48], [48, 79]]) OUTER += bez(smoothRun(RAW.slice(a, b + 1), 4));
OUTER += 'Z';
// a patch over the stem's tip, so the grown leaf and the stem read as one piece (no seam between the two layers)
const PATCH = 'M' + [C[0].q[142], C[0].q[143], C[0].q[144], RAW[0], RAW[79], C[0].q[225], C[0].q[226], C[0].q[227]].map(p => p[0] + ' ' + p[1]).join('L') + 'Z';
const RAWD = 'M' + RAW.map(p => p[0] + ' ' + p[1]).join('L') + 'Z';

const norm = o => ({ op: o.op, d: o.d === RAWD ? OUTER : o.d, w: o.w || 0, join: o.join || 'miter', cap: o.cap || 'butt' });
const ops = g => MARKS.F.ops.filter(o => o.g === g).map(norm);
// glass: the bulb line without the small leaf, so the stem ends bare until the leaf grows out of it
const glass = ops('bulb').concat([{ op: 'cut', d: RAWD, w: 0 }, { op: 'cutstroke', d: RAWD, w: 3, join: 'round', cap: 'round' }]);
const big = ops('leaf');                                               // large leaf: the gap round the small one, the vein sliver
const small = [{ op: 'fill', d: PATCH, w: 0 }, { op: 'fill', d: SMALL, w: 0 }, { op: 'stroke', d: SMALL, w: 1.2, join: 'round', cap: 'round' }]; // covers the seam
const metal = ops('base');
// Growth axes: each leaf grows from where it meets the stem toward its tip.
const tipOf = (b, pts) => pts.reduce((m, p) => Math.hypot(p[0] - b[0], p[1] - b[1]) > Math.hypot(m[0] - b[0], m[1] - b[1]) ? p : m, b);
const SB = [571.2, 424.9];
const AX = { big: { b: [486, 405], t: [455, 149] }, small: { b: SB, t: tipOf(SB, RAW) } };
const GEO = { glass, big, small, metal, AX };

const src = fs.readFileSync(path.join(__dirname, 'power-src.js'), 'utf8').replace('/*GEO*/null', JSON.stringify(GEO));
const out = '// Built by power-build.js from power-src.js + marks.js (logo v1, mark F). Do not edit by hand.\n' + src;
fs.writeFileSync(path.join(__dirname, 'power.js'), out);
fs.mkdirSync(path.join(__dirname, 'splash'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'splash', 'power.js'), out);
console.log('power.js + splash/power.js', out.length, 'bytes');
