// Nooro, the land as one cellular automaton: the rules (stage 1, bedrock + sand).
//
// One module for both sides: nooro/land/index.html runs the rules on the GPU (the GLSL below, WebGL2 fragment
// shaders over ping-pong integer textures) and nooro/land/test.js runs the same rules on the CPU in Node. Both use the
// same integer state, the same integer hash and the same integer thresholds, so a GPU field and a CPU field of the same
// seed, parameters and step count are equal cell for cell (the page's parity probe checks that).
//
// The page cannot load a second file (it stays one offline file), so nooro/land/build.js copies this module into
// index.html between its markers; test.js fails when the copy is stale.
//
// Written from the papers, no code copied:
//   Werner, B. T. (1995). Eolian dunes: computer simulations and attractor interpretation. Geology 23, 1107-1110.
//     (slabs picked up, carried a fixed hop downwind, dropped with a higher probability on sand than on bare ground,
//      always dropped in the lee shadow of a crest, then avalanched to the angle of repose)
//   Paris, A., Peytavie, A., Guerin, E., Argudo, O., Galin, E. (2019). Desertscapes Simulation. CGF 38(7).
//     (the layered cell: bedrock under sand, more layers above them)
//   Toffoli, T., Margolus, N. (1987). Cellular Automata Machines. (partitioning the grid into disjoint blocks so a
//     parallel update never lets two cells claim the same sand; here the blocks are pairs of neighbours)
//   Wellons, C. (2018). "Prospecting for hash functions" (nullprogram.com): the lowbias32 integer mixer constants.
//   gpu-io (A. Ghassaei) for the shape of a WebGL GPGPU loop (ping-pong textures, one pass per rule); no code taken.
//
// The parallel form of Werner's rule. Werner moves one random slab at a time; a fragment shader updates every cell at
// once, so the rule is restated as a gather that cannot lose or invent sand:
//   - Sand in flight is a per-cell count (carry). Every step all carried slabs move by the same integer hop vector,
//     a translation of the torus, so each cell receives exactly the carry of one upwind cell: no two senders collide.
//   - A cell that receives carry drops all of it when it lies in the lee shadow, else drops one slab with probability
//     pSand (on sand) or pBare (on bare bedrock); the rest flies on next step.
//   - A cell with sand, outside the shadow, lifts one slab with probability pErode into its carry.
//   - Avalanching works on disjoint pairs of neighbours (a Margolus-style partition): in each sub-pass every cell
//     belongs to exactly one pair along one direction; if the pair's drop is steeper than the angle of repose, sand
//     moves from the high cell to the low one, just enough to bring it back. Eight sub-passes (4 directions x 2
//     phases) make one cycle. Each move lowers the sum of squared heights, so settling always ends.
// Mass (sand + carry) is conserved exactly; bedrock never changes in stage 1.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LandRules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---- the cell -------------------------------------------------------------------------------------------------
  // One RGBA32I texel per cell, the same four ints in the CPU array: [bedrock, sand, carry, reserved].
  // Heights are in slabs; one slab is SLAB cell widths tall (cell ~ 1 m, slab ~ 10 cm).
  const CH = { bedrock: 0, sand: 1, carry: 2, reserved: 3 };

  // The layers of section 3 of docs/research/2026-12-09_cellular-automata.md. Stage 1 runs bedrock and sand; the
  // others are named stubs: documented, no state yet, their rule is "leave everything as it is".
  const LAYERS = [
    { id: 'bedrock', status: 'live', holds: 'height of old, settled ideas (slabs)', rule: 'fixed in stage 1; later slow wind abrasion (Desertscapes)', carries: 'the Strata' },
    { id: 'sand', status: 'live', holds: 'height of current ideas (slabs), plus the slabs in flight (carry)', rule: 'Werner slabs downwind + angle of repose', carries: 'dunes, Drift, Sandfall' },
    { id: 'chroma', status: 'stub', holds: 'colour state and cohesion of grains', rule: 'mass-conserving flow (Flow-Lenia); the water-like phase', carries: 'chroma sand, focus colour' },
    { id: 'moisture', status: 'stub', holds: 'the forgotten-but-running layer', rule: 'slow upward diffusion (reaction-diffusion)', carries: 'Water Table, oases, the Shore' },
    { id: 'attention', status: 'stub', holds: 'where the traveller has looked, decaying', rule: 'diffusion + decay; later steers the wind', carries: 'Attended Garden, Unwatched Field' },
    { id: 'ash', status: 'stub', holds: 'burned ground and its recovery (heat / ash)', rule: 'forest-fire CA: burn, then regrow richer', carries: 'Ashfields, Fulgurite' },
    { id: 'life', status: 'stub', holds: 'wisps, keepers, creatures as patterns', rule: 'Lenia / particle life', carries: 'wisps, the Keepers, Burrs' }
  ];
  // A stub's step: it takes the layer's state (none yet) and the land, and changes nothing.
  const STUBS = {};
  for (const l of LAYERS) if (l.status === 'stub') STUBS[l.id] = function stubStep(layerState) { return layerState; };

  const DEFAULTS = {
    windDeg: 0,        // the direction the wind blows toward, degrees clockwise from east on the map (y grows down)
    hop: 5,            // wind strength: cells a slab travels per hop (Werner used a few cells)
    supply: 12,        // sand supply: mean slabs of sand per cell at the start (applied at reset)
    pErode: 0.2,       // chance per step that a sand cell outside the shadow lifts a slab (sets the pace only)
    pSand: 0.6,        // chance a carried slab drops on sand (Werner: 0.6)
    pBare: 0.4,        // chance it drops on bare bedrock (Werner: 0.4)
    shadowDeg: 15,     // the lee shadow angle below a crest (Werner: 15 degrees)
    shadowReach: 12,   // how many cells upwind the shadow test looks
    reposeDeg: 33,     // the angle of repose of dry sand (30-34 degrees)
    slab: 0.1,         // slab height in cell widths
    cycles: 2          // avalanche cycles (8 sub-passes each) after every wind step
  };
  const MAX_REACH = 16; // the GLSL shadow arrays have this many entries

  // ---- the hash: one integer mixer, the same in JS and GLSL -----------------------------------------------------
  function mix32(x) {
    x = x >>> 0;
    x ^= x >>> 16; x = Math.imul(x, 0x7feb352d) >>> 0;
    x ^= x >>> 15; x = Math.imul(x, 0x846ca68b) >>> 0;
    x ^= x >>> 16;
    return x >>> 0;
  }
  // salt: 1 = drop, 2 = lift, 3 = init
  function hash(seed, step, idx, salt) {
    return mix32((idx >>> 0) ^ mix32((step >>> 0) ^ mix32((seed >>> 0) ^ (Math.imul(salt, 0x9e3779b9) >>> 0))));
  }
  const threshold = p => p <= 0 ? 0 : p >= 1 ? 0xffffffff : Math.floor(p * 4294967296) >>> 0;

  // ---- derived integers: everything a step needs, computed once in JS and handed to the GPU as uniforms ----------
  function derive(params) {
    const P = Object.assign({}, DEFAULTS, params || {});
    const a = P.windDeg * Math.PI / 180, cx = Math.cos(a), cy = Math.sin(a);
    const hop = Math.max(1, Math.round(P.hop));
    let dx = Math.round(hop * cx), dy = Math.round(hop * cy);
    if (dx === 0 && dy === 0) dx = cx >= 0 ? 1 : -1;
    const reach = Math.max(1, Math.min(MAX_REACH, Math.round(P.shadowReach)));
    const shadowSlope = Math.tan(P.shadowDeg * Math.PI / 180) / P.slab;   // slabs per cell of distance
    const shadowOff = [], shadowThr = [];
    for (let k = 1; k <= reach; k++) {
      const ox = Math.round(k * cx), oy = Math.round(k * cy);
      shadowOff.push([ox, oy]);
      // in shadow when (upwind height - my height) > thr; the upwind cell is |off| cells away
      shadowThr.push(Math.floor(Math.hypot(ox, oy) * shadowSlope));
    }
    const repose = Math.tan(P.reposeDeg * Math.PI / 180) / P.slab;
    return {
      P, hop: [dx, dy], reach, shadowOff, shadowThr,
      thrOrth: Math.max(1, Math.floor(repose)),   // the steepest allowed drop to an edge neighbour, slabs (>= 1, or a pair could swap forever)
      thrDiag: Math.max(1, Math.floor(repose * Math.SQRT2)), // to a corner neighbour
      tErode: threshold(P.pErode), tSand: threshold(P.pSand), tBare: threshold(P.pBare),
      cycles: Math.max(0, Math.round(P.cycles))
    };
  }
  // the eight avalanche sub-passes of one cycle: [ex, ey, axis, phase]; axis 0 = parity of x, 1 = parity of y
  const SUBPASSES = [];
  for (const [ex, ey, axis] of [[1, 0, 0], [0, 1, 1], [1, 1, 0], [1, -1, 0]]) for (const ph of [0, 1]) SUBPASSES.push([ex, ey, axis, ph]);

  // ---- the state ------------------------------------------------------------------------------------------------
  function createState(w, h, seed) {
    if (w % 2 || h % 2) throw new Error('the land needs an even width and height (the avalanche pairs wrap around)');
    return { w, h, seed: seed >>> 0, step: 0, cells: new Int32Array(w * h * 4) };
  }
  const wrap = (v, n) => ((v % n) + n) % n;

  // smooth value noise from the hash: lattice values every `scale` cells, smoothstep between them, wrapping at w/h
  function valueNoise(seed, salt, x, y, scale, w, h) {
    const gw = Math.max(1, Math.round(w / scale)), gh = Math.max(1, Math.round(h / scale));
    const fx = x * gw / w, fy = y * gh / h, x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const v = (i, j) => hash(seed, salt, wrap(j, gh) * gw + wrap(i, gw), 3) / 4294967296;
    const a = v(x0, y0), b = v(x0 + 1, y0), c = v(x0, y0 + 1), d = v(x0 + 1, y0 + 1);
    return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
  }

  // The starting land of a seed: low bedrock relief and a patchy sand sheet with mean `supply` slabs.
  // Only basic arithmetic (no Math.sin and the like), so every JS engine gives the same integers.
  function init(w, h, seed, params) {
    const P = Object.assign({}, DEFAULTS, params || {});
    const s = createState(w, h, seed), c = s.cells, supply = Math.max(0, P.supply);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const rock = 26 * valueNoise(seed, 11, x, y, 128, w, h) + 10 * valueNoise(seed, 12, x, y, 40, w, h)
        + 3 * valueNoise(seed, 13, x, y, 12, w, h);
      const patch = valueNoise(seed, 21, x, y, 64, w, h) * 0.75 + valueNoise(seed, 22, x, y, 20, w, h) * 0.25;
      const u = hash(seed, 23, y * w + x, 3) / 4294967296;
      c[i] = Math.floor(rock);
      c[i + 1] = Math.floor(supply * 2 * patch * (0.75 + 0.5 * u));
      c[i + 2] = 0; c[i + 3] = 0;
    }
    return s;
  }

  // ---- the CPU step ---------------------------------------------------------------------------------------------
  function inShadow(c, w, h, x, y, H, D) {
    for (let k = 0; k < D.reach; k++) {
      const j = (wrap(y - D.shadowOff[k][1], h) * w + wrap(x - D.shadowOff[k][0], w)) * 4;
      if (c[j] + c[j + 1] - H > D.shadowThr[k]) return true;
    }
    return false;
  }

  // the wind pass: carry moves one hop, drops, lifts; a gather from the old field into a new one
  function windPass(s, D) {
    const { w, h } = s, c = s.cells, n = new Int32Array(c.length), [hx, hy] = D.hop;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, idx = y * w + x;
      const rock = c[i], sand = c[i + 1], H = rock + sand;
      const cin = c[(wrap(y - hy, h) * w + wrap(x - hx, w)) * 4 + 2];
      const shadow = inShadow(c, w, h, x, y, H, D);
      let drop = 0;
      if (cin > 0) {
        if (shadow) drop = cin;
        else if (hash(s.seed, s.step, idx, 1) < (sand > 0 ? D.tSand : D.tBare)) drop = 1;
      }
      let lift = 0;
      if (sand > 0 && !shadow && hash(s.seed, s.step, idx, 2) < D.tErode) lift = 1;
      n[i] = rock; n[i + 1] = sand - lift + drop; n[i + 2] = cin - drop + lift; n[i + 3] = c[i + 3];
    }
    s.cells = n;
  }

  // one avalanche sub-pass over disjoint pairs; returns how many slabs moved
  function topplePass(s, D, sp) {
    const { w, h } = s, c = s.cells, [ex, ey, axis, ph] = sp;
    const T = ex !== 0 && ey !== 0 ? D.thrDiag : D.thrOrth;
    let moved = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if ((((axis ? y : x) + ph) & 1) !== 0) continue;   // only the "a" cell of each pair acts
      const a = (y * w + x) * 4, b = (wrap(y + ey, h) * w + wrap(x + ex, w)) * 4;
      const m = pairMove(c[a], c[a + 1], c[b], c[b + 1], T);
      if (m !== 0) { c[a + 1] -= m; c[b + 1] += m; moved += Math.abs(m); }
    }
    return moved;
  }
  // slabs moving from a to b (negative: from b to a); the GLSL below is the same function
  function pairMove(ra, sa, rb, sb, T) {
    const d = (ra + sa) - (rb + sb);
    if (d > T && sa > 0) return Math.min((d - T + 1) >> 1, sa);
    if (-d > T && sb > 0) return -Math.min((-d - T + 1) >> 1, sb);
    return 0;
  }

  function avalanche(s, D, cycles) {
    let moved = 0;
    for (let k = 0; k < cycles; k++) for (const sp of SUBPASSES) moved += topplePass(s, D, sp);
    return moved;
  }

  // one full step: wind, then the avalanche cycles; the step counter feeds the hash
  function step(s, params, D) {
    D = D || derive(params);
    windPass(s, D);
    avalanche(s, D, D.cycles);
    s.step++;
    return s;
  }
  // avalanche until nothing moves (or maxCycles); returns the cycles used
  function settle(s, params, maxCycles) {
    const D = derive(params);
    for (let k = 1; k <= (maxCycles || 10000); k++) if (avalanche(s, D, 1) === 0) return k;
    return -1;
  }

  // ---- measures -------------------------------------------------------------------------------------------------
  function census(s) {
    const c = s.cells; let rock = 0, sand = 0, carry = 0, bare = 0, maxSand = 0;
    for (let i = 0; i < c.length; i += 4) {
      rock += c[i]; sand += c[i + 1]; carry += c[i + 2];
      if (c[i + 1] === 0) bare++;
      if (c[i + 1] > maxSand) maxSand = c[i + 1];
    }
    return { rock, sand, carry, mass: sand + carry, bare, maxSand, cells: c.length / 4 };
  }
  // the worst excess over the angle of repose among neighbour pairs whose high cell still has sand (0 = settled)
  function reposeExcess(s, params) {
    const D = derive(params), { w, h } = s, c = s.cells; let worst = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [ex, ey] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const a = (y * w + x) * 4, b = (wrap(y + ey, h) * w + wrap(x + ex, w)) * 4;
      const T = ex && ey ? D.thrDiag : D.thrOrth, d = c[a] + c[a + 1] - c[b] - c[b + 1];
      if (d > T && c[a + 1] > 0) worst = Math.max(worst, d - T);
      if (-d > T && c[b + 1] > 0) worst = Math.max(worst, -d - T);
    }
    return worst;
  }

  // ---- the GPU side: GLSL ES 3.00 for WebGL2 ----------------------------------------------------------------------
  const GLSL_HASH = `
uint mix32(uint x){ x^=x>>16u; x*=0x7feb352du; x^=x>>15u; x*=0x846ca68bu; x^=x>>16u; return x; }
uint hash4(uint seed,uint stp,uint idx,uint salt){ return mix32(idx^mix32(stp^mix32(seed^(salt*0x9e3779b9u)))); }`;
  const GLSL_FETCH = `
uniform highp isampler2D uS; uniform ivec2 uN;
ivec4 cell(ivec2 p){ return texelFetch(uS,(p+uN*8)%uN,0); }`;
  const VERT = `#version 300 es
in vec2 aP; void main(){ gl_Position=vec4(aP,0.,1.); }`;
  const FRAG_WIND = `#version 300 es
precision highp float; precision highp int;
${GLSL_FETCH}${GLSL_HASH}
uniform uint uSeed, uStep, uTErode, uTSand, uTBare;
uniform ivec2 uHop; uniform int uReach;
uniform ivec2 uShOff[${MAX_REACH}]; uniform int uShThr[${MAX_REACH}];
out ivec4 o;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); ivec4 c=cell(p); int H=c.x+c.y;
  uint idx=uint(p.y*uN.x+p.x);
  int cin=cell(p-uHop).z;
  bool shadow=false;
  for(int k=0;k<${MAX_REACH};k++){ if(k>=uReach) break; ivec4 u=cell(p-uShOff[k]); if(u.x+u.y-H>uShThr[k]){ shadow=true; break; } }
  int drop=0;
  if(cin>0){ if(shadow) drop=cin; else if(hash4(uSeed,uStep,idx,1u)<(c.y>0?uTSand:uTBare)) drop=1; }
  int lift=0;
  if(c.y>0 && !shadow && hash4(uSeed,uStep,idx,2u)<uTErode) lift=1;
  o=ivec4(c.x, c.y-lift+drop, cin-drop+lift, c.w);
}`;
  const FRAG_TOPPLE = `#version 300 es
precision highp float; precision highp int;
${GLSL_FETCH}
uniform ivec2 uE; uniform int uAxis, uPhase, uT;
out ivec4 o;
int pairMove(ivec4 a, ivec4 b){
  int d=(a.x+a.y)-(b.x+b.y);
  if(d>uT && a.y>0) return min((d-uT+1)>>1, a.y);
  if(-d>uT && b.y>0) return -min((-d-uT+1)>>1, b.y);
  return 0;
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); ivec4 c=cell(p);
  int q=(uAxis==0?p.x:p.y)+uPhase;
  if((q&1)==0){ int m=pairMove(c,cell(p+uE)); c.y-=m; }
  else        { int m=pairMove(cell(p-uE),c); c.y+=m; }
  o=c;
}`;

  return {
    CH, LAYERS, STUBS, DEFAULTS, MAX_REACH, SUBPASSES,
    mix32, hash, threshold, derive, createState, init, valueNoise,
    windPass, topplePass, pairMove, avalanche, step, settle, census, reposeExcess,
    GLSL: { VERT, FRAG_WIND, FRAG_TOPPLE, HASH: GLSL_HASH, FETCH: GLSL_FETCH }
  };
});
