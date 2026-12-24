// homokkocka-glsl.js - the sand cube's GPU passes (WebGL2, GLSL ES 3.00), generated from the same constants as the CPU
// solver in homokkocka.js and mirroring it line by line: predict, cell keys, a bitonic sort of (cell, grain), the cell
// table (binary search), per iteration the density lambda, the solve (the density push in both phases, grain contacts,
// the glass walls and the three objects) and the grain friction, then velocities, sleeping, agitation and phase (two
// outputs). Plus a reduction for the readout and the grains' point sprites.
// Strings only (no WebGL here), so node can check them.
// ---- In the Sand pet (SandPet/src/modules/echo-glsl.js) -----------------------------------------------------------
// A copy of Echo's src/creator/homokkocka-glsl.js from living-space3d (commit 10b91d2). Changed here, and nothing else:
//   1. it reads the rules from ./echo.js (the namespace ECHO in the page);
//   2. sources(n, fill): the share of the cube the grains fill at rest is an argument (it was the constant HK.fill);
//   3. friction and damping are no longer constants but the uniform uMat (muS, muK, dampSand, dampFluid), and the
//      density pass takes uRoom and each grain's phase (uP): as water a grain asks for uRoom times the room;
//   4. a new pass pair, heightVS / heightFS: the grains seen from above into a small picture (height of the top grain,
//      its phase, its agitation), which the page reads back as the bed's height map.
//   5. one pool (pool.js): PARK_Y, PARK_AT; the keys pass puts a parked grain in no cell; the update pass takes uI, uActive,
//      uActive0 and uGive[16], parks the grains numbered uActive and up, and sets down the ones that come back.
// The original's own grain sprites (drawVS, drawFS) are kept but not used: the pet draws the grains its own way.
import * as ECHO from './echo.js';
const { HK, kernel } = ECHO;

// the grains' texture: one texel per grain, n = W x TH (the GPU counts are powers of two; the CPU path pads)
export function texSize(n) { const W = n >= 32768 ? 256 : 128; return [W, Math.ceil(n / W)]; }
const f = (x) => { const s = Number(x).toPrecision(9); return /[.e]/.test(s) ? s : s + '.0'; };

export function sources(n, fill = HK.fill) {
  const k = kernel(n, HK.H, fill), [W, TH] = texSize(n), cells = k.G ** 3, CW = Math.min(256, cells), CH = Math.ceil(cells / CW), A = HK.agit;
  const head = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define PARK_Y 50.
#define PARK_AT 10.
#define W ${W}
#define TH ${TH}
#define NP ${n}
#define G ${k.G}
#define CW ${CW}
const float HB = ${f(HK.H)}, CELL = ${f(k.cell)}, KH = ${f(k.h)}, KH2 = ${f(k.h * k.h)}, DD = ${f(k.d)}, RAD = ${f(k.r)};
const float RHO0 = ${f(k.rho0)}, EPS = ${f(k.eps)}, WDQ = ${f(k.wdq)}, SCK = ${f(k.scorrK)}, K6 = ${f(k.k6)}, KS = ${f(k.ks)};
uniform vec4 uMat; uniform float uRoom;
#define MUS uMat.x
#define MUK uMat.y
#define DAMPS uMat.z
#define DAMPF uMat.w
const float OMEGA = ${f(HK.omega)}, VMAX = ${f(HK.vmax)}, SLEEP = ${f(HK.sleep)};
const float DF = ${f(HK.grip * k.d)}, GW = ${f((HK.grip - 1) * k.d / 2)}, MAXPUSH = ${f(HK.maxPush * k.d)};
const float FILL = ${f(fill)}, GRAV = ${f(HK.g)};
const float A_TAU = ${f(A.tau)}, A_V0 = ${f(A.v0)}, A_KV = ${f(A.kv)}, A_KC = ${f(A.kc)}, A_KS = ${f(A.ks)}, A_A0 = ${f(A.a0)}, A_A1 = ${f(A.a1)}, A_REACH = ${f(A.reach)};
const float P_MELT = ${f(HK.phase.melt)}, P_SETTLE = ${f(HK.phase.settle)};
ivec2 tc(int i) { return ivec2(i % W, i / W); }
ivec2 ctc(int c) { return ivec2(c % CW, c / CW); }
int cellOf(vec3 x) { ivec3 q = clamp(ivec3(floor((x + HB) / CELL)), ivec3(0), ivec3(G - 1)); return (q.z * G + q.y) * G + q.x; }
`;
  // the three objects in the cube's frame: the ball (centre, radius; centre a step ago) and two boxes (the cube, the paddle)
  const objects = `
uniform vec4 uBall; uniform vec3 uBall0; uniform float uBallOn;
uniform vec3 uBoxC[2]; uniform vec3 uBoxC0[2]; uniform vec3 uBoxH[2]; uniform mat3 uBoxR[2]; uniform mat3 uBoxR0[2]; uniform float uBoxOn[2];
vec3 carryBall(vec3 x0) { return x0 + uBall.xyz - uBall0; }
vec3 carryBox(int b, vec3 x0) { return uBoxR[b] * (transpose(uBoxR0[b]) * (x0 - uBoxC0[b])) + uBoxC[b]; }
float distBall(vec3 x) { return length(x - uBall.xyz) - uBall.w; }
float distBox(int b, vec3 x) { vec3 q = transpose(uBoxR[b]) * (x - uBoxC[b]); vec3 o = abs(q) - uBoxH[b]; return length(max(o, 0.)) + min(max(o.x, max(o.y, o.z)), 0.); }
vec3 friction(vec3 e, vec3 n, float pen, float sand) {
  vec3 t = e - dot(e, n) * n; float lt = length(t);
  float fr = lt < MUS * pen ? 1. : min(MUK * pen / max(lt, 1e-12), 1.);
  return sand * fr * t;
}
vec3 wallsAndObjects(vec3 q, vec3 x0, float phi) {
  float sand = 1. - phi; vec3 lo = vec3(-HB + RAD), hi = vec3(HB - RAD);
  vec3 c = clamp(q, lo, hi); vec3 pen = max(vec3(0.), max(lo + GW - q, q - (hi - GW))); float pm = max(pen.x, max(pen.y, pen.z));
  if (pm > 0. && sand > 0.) {
    vec3 m = vec3(greaterThan(pen, vec3(0.))); vec3 t = (c - x0) * (1. - m); float lt = length(t);
    float fr = sand * (lt < MUS * pm ? 1. : min(MUK * pm / max(lt, 1e-12), 1.));
    c -= fr * t;
  }
  if (uBallOn > .5) {
    vec3 dx = c - uBall.xyz; float L = length(dx), R = uBall.w + RAD;
    if (L < R) {
      vec3 n = L > 1e-9 ? dx / L : vec3(0., 1., 0.); float pn = R - L; c = uBall.xyz + n * R;
      if (sand > 0.) c -= friction(c - carryBall(x0), n, pn, sand);
      c = clamp(c, lo, hi);
    }
  }
  for (int b = 0; b < 2; b++) {
    if (uBoxOn[b] < .5) continue;
    vec3 q2 = transpose(uBoxR[b]) * (c - uBoxC[b]); vec3 bb = uBoxH[b] + RAD;
    if (!all(lessThan(abs(q2), bb))) continue;
    vec3 s = bb - abs(q2); int a = (s.x <= s.y && s.x <= s.z) ? 0 : (s.y <= s.z ? 1 : 2);
    float sg = q2[a] >= 0. ? 1. : -1.; q2[a] = sg * bb[a];
    vec3 nl = vec3(0.); nl[a] = sg; float pn = s[a];
    c = uBoxR[b] * q2 + uBoxC[b]; vec3 n = uBoxR[b] * nl;
    if (sand > 0.) c -= friction(c - carryBox(b, x0), n, pn, sand);
    c = clamp(c, lo, hi);
  }
  return c;
}
`;
  // every grain in the 27 cells around x (one contiguous range per row of three cells: the grains are kept in cell
  // order, see reorder)
  const nbBegin = (x) => `
  { ivec3 q0 = clamp(ivec3(floor((${x} + HB) / CELL)), ivec3(0), ivec3(G - 1));
    for (int dz = -1; dz <= 1; dz++) for (int dy = -1; dy <= 1; dy++) {
      int zz = q0.z + dz, yy = q0.y + dy; if (zz < 0 || zz >= G || yy < 0 || yy >= G) continue;
      int rowc = (zz * G + yy) * G;
      int s0 = int(texelFetch(uC, ctc(rowc + max(q0.x - 1, 0)), 0).x), e0 = int(texelFetch(uC, ctc(rowc + min(q0.x + 1, G - 1)), 0).y);
      for (int j = s0; j < e0; j++) {`;
  const nbEnd = `
  } } }`;

  const quad = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

  const predict = head + `
uniform sampler2D uP, uV; uniform vec3 uG, uA, uW, uAl; uniform float uDt;
out vec4 O;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec4 p = texelFetch(uP, c, 0), v = texelFetch(uV, c, 0);
  vec3 x = p.xyz, u = v.xyz;
  vec3 a = uG - uA - cross(uAl, x) - cross(uW, cross(uW, x)) - 2. * cross(uW, u);
  u += a * uDt; float s = length(u); if (s > VMAX) u *= VMAX / s;
  O = vec4(x + u * uDt, 0.);
}`;

  const keys = head + `
uniform sampler2D uX; out vec4 O;
void main() { ivec2 c = ivec2(gl_FragCoord.xy); int i = c.y * W + c.x; vec3 x = texelFetch(uX, c, 0).xyz;
  // Sand pet: a grain out of the bed (parked far above) is in no cell, so no grain meets it
  O = vec4(x.y > PARK_AT ? float(G * G * G) : float(cellOf(x)), float(i), 0., 0.); }`;

  // one bitonic merge step (k, j): the lower index of a pair keeps the smaller key in an ascending block
  const sort = head + `
uniform sampler2D uK; uniform int uk, uj; out vec4 O;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int i = c.y * W + c.x, l = i ^ uj;
  vec4 a = texelFetch(uK, c, 0), b = texelFetch(uK, tc(l), 0);
  bool aLess = a.x < b.x || (a.x == b.x && a.y < b.y);
  bool up = (i & uk) == 0, lower = i < l;
  O = ((lower == up) ? aLess : !aLess) ? a : b;
}`;

  // after the sort the grains move to their key's place (positions, velocities, ids, predictions): neighbours sit next
  // to each other in memory and a sorted index is a grain index. The id keeps a grain's own colour wherever it goes.
  const reorder = head + `
uniform sampler2D uK, uP, uV, uI, uX;
layout(location = 0) out vec4 OP; layout(location = 1) out vec4 OV; layout(location = 2) out vec4 OI; layout(location = 3) out vec4 OX;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), s = tc(int(texelFetch(uK, c, 0).y));
  OP = texelFetch(uP, s, 0); OV = texelFetch(uV, s, 0); OI = texelFetch(uI, s, 0); OX = texelFetch(uX, s, 0);
}`;

  const table = head + `
uniform sampler2D uK; out vec4 O;
int lowerBound(float key) { int lo = 0, hi = NP; while (lo < hi) { int m = (lo + hi) >> 1; if (texelFetch(uK, tc(m), 0).x < key) lo = m + 1; else hi = m; } return lo; }
void main() { ivec2 c = ivec2(gl_FragCoord.xy); int cell = c.y * CW + c.x; if (cell >= G * G * G) { O = vec4(0.); return; }
  O = vec4(float(lowerBound(float(cell))), float(lowerBound(float(cell + 1))), 0., 0.); }`;

  const lambda = head + `
uniform sampler2D uX, uK, uC, uP; out vec4 O;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int i = c.y * W + c.x; vec3 xi = texelFetch(uX, c, 0).xyz;
  float rho = K6 * KH2 * KH2 * KH2, sg = 0.; vec3 gi = vec3(0.);` + nbBegin('xi') + `
    if (j == i) continue;
    vec3 r = xi - texelFetch(uX, tc(j), 0).xyz; float r2 = dot(r, r); if (r2 >= KH2) continue;
    float dd = KH2 - r2; rho += K6 * dd * dd * dd; if (r2 < 1e-14) continue;
    float rl = sqrt(r2), gm = -KS * (KH - rl) * (KH - rl) / rl / RHO0; gi += gm * r; sg += gm * gm * r2;` + nbEnd + `
  float C = max(0., rho * (1. + (uRoom - 1.) * texelFetch(uP, c, 0).w) / RHO0 - 1.);
  O = vec4(xi, -C / (sg + dot(gi, gi) + EPS));
}`;

  const solve = head + objects + `
uniform sampler2D uX, uP, uK, uC; out vec4 O;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int i = c.y * W + c.x;
  vec4 xl = texelFetch(uX, c, 0), p = texelFetch(uP, c, 0); vec3 xi = xl.xyz; float li = xl.w, phi = p.w; vec3 di = xi - p.xyz;
  vec3 dF = vec3(0.), dG = vec3(0.); float nc = 0.;` + nbBegin('xi') + `
    if (j == i) continue;
    vec4 xj = texelFetch(uX, tc(j), 0); vec3 r = xi - xj.xyz; float r2 = dot(r, r); if (r2 >= KH2 || r2 < 1e-14) continue;
    float pjw = texelFetch(uP, tc(j), 0).w, rl = sqrt(r2), w = .5 * (phi + pjw);
    float dd = KH2 - r2, wq = K6 * dd * dd * dd / WDQ, sc = SCK * wq * wq * wq * wq;
    dF += (li + xj.w - sc) * (-KS * (KH - rl) * (KH - rl) / rl) * r;      // incompressible in both phases
    if (w < 1. && rl < DD) { dG += (1. - w) * .5 * (DD - rl) * r / rl; nc += 1.; }
` + nbEnd + `
  dF /= RHO0; float fl = length(dF); if (fl > MAXPUSH) dF *= MAXPUSH / fl;
  vec3 xn = xi + dF; if (nc > 0.) xn += OMEGA * dG / nc;
  O = vec4(wallsAndObjects(xn, p.xyz, phi), 0.);
}`;

  // grain friction after the push: pairs within DF remove their relative sideways move (all of it below the static
  // limit), summed over the grips, never more than the grain's own move
  const friction = head + `
uniform sampler2D uX, uP, uK, uC; out vec4 O;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int i = c.y * W + c.x;
  vec3 xi = texelFetch(uX, c, 0).xyz; vec4 p = texelFetch(uP, c, 0); float phi = p.w; vec3 di = xi - p.xyz, T = vec3(0.);
  if (phi < 1.) {` + nbBegin('xi') + `
    if (j == i) continue;
    vec4 pj = texelFetch(uP, tc(j), 0); float w = .5 * (phi + pj.w); if (w >= 1.) continue;
    vec3 xj = texelFetch(uX, tc(j), 0).xyz, r = xi - xj; float r2 = dot(r, r); if (r2 >= DF * DF || r2 < 1e-14) continue;
    float rl = sqrt(r2), pf = DF - rl; vec3 n = r / rl, e = di - (xj - pj.xyz), t = e - dot(e, n) * n; float lt = length(t);
    T -= (1. - w) * .5 * (lt < MUS * pf ? 1. : min(MUK * pf / max(lt, 1e-12), 1.)) * t;
` + nbEnd + `
  }
  float tl = length(T), tm = length(di); if (tl > tm) T *= tm / tl;
  O = vec4(clamp(xi + T, vec3(-HB + RAD), vec3(HB - RAD)), 0.);
}`;

  const update = head + objects + `
uniform sampler2D uX, uP, uV, uI; uniform float uDt, uLevel, uActive, uActive0; uniform vec3 uUp, uA, uW, uAl; uniform vec4 uGive[16];
layout(location = 0) out vec4 OP; layout(location = 1) out vec4 OV;
float influence(float dist, float speed) { float q = max(0., dist) / (A_REACH * KH); return speed * exp(-q * q); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec4 p = texelFetch(uP, c, 0), v = texelFetch(uV, c, 0); vec3 x1 = texelFetch(uX, c, 0).xyz;
  if (any(isnan(x1)) || any(isinf(x1))) x1 = p.xyz;
  vec3 u = (x1 - p.xyz) / uDt; float s = length(u), phi = p.w;
  if (phi < .3 && s < SLEEP) { x1 = p.xyz; u = vec3(0.); s = 0.; }
  u *= 1. - (DAMPS + (DAMPF - DAMPS) * phi);
  float infl = 0.;
  if (uBallOn > .5) infl = max(infl, influence(distBall(x1), length(carryBall(x1) - x1) / uDt));
  for (int b = 0; b < 2; b++) if (uBoxOn[b] > .5) infl = max(infl, influence(distBox(b, x1), length(carryBox(b, x1) - x1) / uDt));
  vec3 sh3 = uA + cross(uAl, x1) + cross(uW, cross(uW, x1)); float sh = max(0., length(sh3) / GRAV - .15);
  float ag = max(v.w * exp(-uDt / A_TAU), max(A_KV * max(0., s - A_V0), max(A_KC * infl, A_KS * sh)));
  float h01 = clamp((dot(x1, uUp) + HB) / (2. * HB * FILL), 0., 1.);
  float fl = clamp(uLevel * 1.6 - .6 * (1. - h01), 0., 1.); fl = fl * fl * (3. - 2. * fl);
  float tgt = max(fl, smoothstep(A_A0, A_A1, ag));
  phi += (tgt - phi) * (1. - exp(-uDt / (tgt > phi ? P_MELT : P_SETTLE)));
  OP = vec4(x1, phi); OV = vec4(u, ag);
  // Sand pet, one pool: grains numbered uActive and up are out of the bed (the creature holds them); one that comes back
  // is set down where the creature shed it (uGive, in the order of the numbers from uActive0)
  float id = texelFetch(uI, c, 0).x;
  if (id >= uActive) { OP = vec4(0., PARK_Y, 0., 0.); OV = vec4(0.); }
  else if (p.y > PARK_AT) { OP = vec4(uGive[int(clamp(id - uActive0, 0., 15.))].xyz, 0.); OV = vec4(0.); }
}`;

  // 16 x 16 blocks: (grains in the glass and finite, grains in the water phase, sum of phase, grains)
  const stats = head + `
uniform sampler2D uP; out vec4 O;
void main() {
  ivec2 b = ivec2(gl_FragCoord.xy) * 16; vec4 acc = vec4(0.);
  for (int y = 0; y < 16; y++) for (int x = 0; x < 16; x++) {
    ivec2 c = b + ivec2(x, y); if (c.x >= W || c.y >= TH) continue; if (c.y * W + c.x >= NP) continue;
    vec4 p = texelFetch(uP, c, 0); bool fin = !(any(isnan(p)) || any(isinf(p)));
    acc.x += (fin && all(lessThanEqual(abs(p.xyz), vec3(HB + 1e-4)))) ? 1. : 0.; acc.y += p.w > .5 ? 1. : 0.; acc.z += fin ? p.w : 0.; acc.w += 1.;
  }
  O = acc;
}`;

  // the grains: sand-coloured grains at rest, the sand sea's chroma (oil on water) in the water phase
  const drawVS = head + `
uniform sampler2D uP, uI; uniform mat4 uMV, uPr; uniform float uSize, uPS, uT; uniform int uN;
out vec3 vC; out float vPhi;
vec3 hue(float h) { return .5 + .5 * cos(6.2832 * (h + vec3(0., .33, .67))); }
float psiF(vec2 p, float t) { return sin(p.x * .045 + t * .21) * cos(p.y * .05 - t * .17) + .6 * sin((p.x + p.y) * .071 - t * .29) + .35 * cos(p.x * .11 - p.y * .09 + t * .37); }
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  int i = gl_VertexID; vec4 p = texelFetch(uP, tc(i), 0);
  vec4 mv = uMV * vec4(p.xyz, 1.); gl_Position = i < uN ? uPr * mv : vec4(2., 2., 2., 1.);
  float phi = clamp(p.w, 0., 1.);
  gl_PointSize = max(1.5, uSize * (1. + .3 * phi) * uPS / max(.001, -mv.z));
  float id = texelFetch(uI, tc(i), 0).x, hs = hash(id * .731 + 1.3);
  vec3 sand = hs < .55 ? vec3(.86, .74, .52) : hs < .8 ? vec3(.76, .62, .41) : hs < .93 ? vec3(.94, .88, .72) : vec3(.52, .42, .31);
  sand *= .86 + .28 * hash(id * .173 + 7.1);
  float film = psiF(p.xz * 40. + vec2(uT * 3., -uT * 2.), uT * .6) * 1.3 + p.y * 1.5;
  vec3 water = mix(vec3(.75, .8, .9), hue(fract(film * .45 + .6)), .7) * .9;
  vC = mix(sand, water, smoothstep(.15, .85, phi)); vPhi = phi;
}`;
  const drawFS = `#version 300 es
precision highp float;
in vec3 vC; in float vPhi; uniform vec3 uL; out vec4 O;
void main() {
  vec2 pc = gl_PointCoord * 2. - 1.; float r2 = dot(pc, pc); if (r2 > 1.) discard;
  vec3 n = vec3(pc.x, -pc.y, sqrt(1. - r2)); float dif = .38 + .62 * max(0., dot(n, uL));
  float spec = pow(max(0., dot(reflect(-uL, n), vec3(0., 0., 1.))), 28.) * (.08 + .55 * vPhi);
  O = vec4(vC * dif + spec, 1.);
}`;
  // the bed from above, for the height map: every grain a small point at its (x, z); the depth test keeps the highest
  const heightVS = head + `
uniform sampler2D uP, uV; uniform float uPt, uSc; out vec4 vO;
void main() {
  int i = gl_VertexID; vec4 p = texelFetch(uP, tc(i), 0), v = texelFetch(uV, tc(i), 0);
  gl_Position = vec4(p.x / HB * uSc, p.z / HB * uSc, -p.y / HB * .999, 1.); gl_PointSize = uPt;
  vO = vec4(p.y + HB + RAD, p.w, v.w, 1.);
}`;
  const heightFS = `#version 300 es
precision highp float;
in vec4 vO; out vec4 O;
void main() { O = vO; }`;
  return { k, W, TH, CW, CH, cells, quad, predict, keys, sort, reorder, table, lambda, solve, friction, update, stats, drawVS, drawFS, heightVS, heightFS };
}

// the bitonic network for n keys: the (k, j) of every pass, in order
export function bitonicPasses(n) {
  const out = [];
  for (let k = 2; k <= n; k <<= 1) for (let j = k >> 1; j > 0; j >>= 1) out.push([k, j]);
  return out;
}
// the same network on the CPU, the way the shader runs it (each pass reads the previous whole array): for the tests
export function bitonicSortCPU(keys) {
  let a = keys.map((x) => x.slice());
  const less = (p, q) => p[0] < q[0] || (p[0] === q[0] && p[1] < q[1]);
  for (const [k, j] of bitonicPasses(a.length)) {
    const b = new Array(a.length);
    for (let i = 0; i < a.length; i++) {
      const l = i ^ j, x = a[i], y = a[l], aLess = less(x, y), up = (i & k) === 0, lower = i < l;
      b[i] = ((lower === up) ? aLess : !aLess) ? x : y;
    }
    a = b;
  }
  return a;
}
