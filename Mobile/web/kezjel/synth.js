// GENERATED copy of Mobile/gesture/synth.js by Mobile/gesture/sync-web.js; edit the original.
// Kézjel (WP M76): a synthetic hand, for tests. Builds the 21 MediaPipe landmarks of a right hand held
// flat, palm down, fingertips towards the camera (the controller's set-up), with any finger curl and any
// pinch, and projects it into a front camera. Real recordings from the lab page (vrg-hand-recording v1)
// can sit beside these cases in the fixture; the synthetic ones make the expected outcome exact.
//
// Camera: at the origin, looking down +z; image x to the right, y down (MediaPipe's convention).
// World landmarks are metres around the hand's centre, in the camera's axes, as MediaPipe reports them.
(function (root) {
'use strict';

const SEG = [ // proximal, middle, distal (m) for index, middle, ring, pinky
  [0.045, 0.026, 0.022], [0.049, 0.030, 0.023], [0.045, 0.028, 0.023], [0.035, 0.020, 0.020],
];
const MCP_X = [-0.027, -0.009, 0.009, 0.025];   // across the knuckles (right hand, palm down: index on the left of the image... seen from the camera it flips, which does not matter here)
const FOCAL = 1.1;                                // normalised focal length (≈ 50° horizontal FOV)

function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function scale(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

/**
 * opts.curl: [index, middle, ring, pinky] bend per joint in degrees (0 = straight, 85 = fist).
 * opts.thumb: 'out' | 'tucked'; opts.pinch: 0..1 thumb tip to index tip; opts.pinch2: 0..1 to middle tip;
 * opts.thumbSide: 0..1 thumb tip onto the side of the index (a thumb tap); opts.pinch3: 0..1 thumb, index and
 * middle tips together (a three-finger pinch); opts.thumb 'row': the thumb straight beside the index, its tip in
 * the fingertips' row. opts.ring3: 0..1 thumb, index and middle tips spread on a ring (gripping a dial).
 * opts.pos: hand centre in camera space (m), default [0, 0.05, 0.38]; opts.pitch: fingers' tilt (deg),
 * 0 = pointing straight at the camera; opts.roll: turn about the hand's own forward axis (deg), as when
 * twisting a knob; positive = clockwise as the camera sees it. opts.spread: index and middle fanned apart (deg
 * each); opts.twist: turn about the camera axis after the pitch (deg), as when turning a dial facing the lens.
 */
function hand(opts = {}) {
  const curl = opts.curl || [10, 10, 10, 10];
  const pos = opts.pos || [0, 0.05, 0.38];
  const pitch = ((opts.pitch == null ? 0 : opts.pitch) * Math.PI) / 180;
  // Local frame: x across, y down (palm faces +y: palm down), z forward = towards the camera is −z.
  const L = new Array(21);
  L[0] = [0, 0.01, 0.085];                                 // wrist, behind the knuckles
  for (let f = 0; f < 4; f++) {
    const base = 5 + f * 4;
    let p = [MCP_X[f], 0, f === 1 ? -0.004 : 0];
    L[base] = p;
    let ang = 0;
    for (let j = 0; j < 3; j++) {
      ang += (curl[f] * Math.PI) / 180;
      // Curling bends the finger down (+y, under the palm) and back.
      p = add(p, [0, Math.sin(ang) * SEG[f][j], -Math.cos(ang) * SEG[f][j]]);
      L[base + 1 + j] = p;
    }
  }
  // Thumb: from the wrist's index side, forward and out.
  const cmc = [-0.03, 0.012, 0.06];
  let tip;
  if (opts.thumb === 'tucked') tip = [0.005, 0.035, 0.0];
  else if (opts.thumb === 'row') tip = [-0.05, 0.0, -0.075];
  else tip = [-0.07, 0.02, -0.01];
  if (opts.pinch) tip = lerp(tip, L[8], opts.pinch);
  if (opts.pinch2) tip = lerp(tip, L[12], opts.pinch2);
  if (opts.pinch3) {                                       // index and middle tips meet, the thumb joins them
    const mid = lerp(L[8], L[12], 0.5);
    L[8] = lerp(L[8], add(mid, [-0.006, 0, 0]), opts.pinch3); L[12] = lerp(L[12], add(mid, [0.006, 0, 0]), opts.pinch3);
    tip = lerp(tip, add(mid, [0, 0.008, 0]), opts.pinch3);
  }
  if (opts.ring3) {                                        // three outstretched fingertips holding a ring (the film's knob)
    const mid = lerp(L[8], L[12], 0.5), sp = 0.011 * opts.ring3;
    L[8] = add(L[8], [-sp, 0, 0]); L[12] = add(L[12], [sp, 0, 0]);
    tip = lerp(tip, add(mid, [0, 0.032, 0.004]), opts.ring3);
  }
  if (opts.spread) {                                       // index and middle fan apart about their knuckles (a V)
    for (const [f, sgn] of [[0, -1], [1, 1]]) {
      const base = 5 + f * 4, o = L[base], a = (sgn * opts.spread * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 1; j <= 3; j++) { const v = sub(L[base + j], o); L[base + j] = add(o, [v[0] * ca - v[2] * sa, v[1], v[0] * sa + v[2] * ca]); }
    }
  }
  if (opts.thumbSide) tip = lerp(tip, add(L[6], [-0.008, 0.004, 0]), opts.thumbSide);   // thumb tip onto the index's side (PIP)
  L[1] = cmc;
  L[2] = lerp(cmc, tip, 0.4); L[2][0] -= 0.008;
  L[3] = lerp(cmc, tip, 0.72); L[3][0] -= 0.004;
  L[4] = tip;
  // Roll about the forward axis (only when asked, so older fixtures stay bit-identical), pitch about x,
  // then centre on its mean.
  if (opts.roll) {
    const r = (opts.roll * Math.PI) / 180, cr = Math.cos(r), sr = Math.sin(r);
    for (let i = 0; i < 21; i++) { const [x, y, z] = L[i]; L[i] = [x * cr - y * sr, x * sr + y * cr, z]; }
  }
  const c = Math.cos(pitch), s = Math.sin(pitch);
  let R = L.map(([x, y, z]) => [x, y * c - z * s, y * s + z * c]);
  if (opts.twist) {                                        // turn about the camera's axis (after pitch), as when turning a dial that faces the lens
    const r = (opts.twist * Math.PI) / 180, cr = Math.cos(r), sr = Math.sin(r);
    R = R.map(([x, y, z]) => [x * cr - y * sr, x * sr + y * cr, z]);
  }
  const mean = R.reduce((a, p) => add(a, scale(p, 1 / 21)), [0, 0, 0]);
  const world = R.map((p) => add(p, scale(mean, -1)));
  const cam = R.map((p) => add(p, pos));
  const zw = cam[0][2];
  const image = cam.map(([x, y, z]) => [0.5 + (FOCAL * x) / z, 0.5 + (FOCAL * y) / z, (z - zw) * FOCAL / zw]);
  return { image, world };
}

const r4 = (v) => Math.round(v * 1e4) / 1e4;
function frame(t, h, score = 0.95) {
  return { t, s: score, im: h.image.flat().map(r4), w: h.world.flat().map(r4) };
}

const POSES = {
  open: { curl: [8, 8, 8, 8] },
  point: { curl: [6, 85, 85, 85], thumb: 'tucked' },
  two: { curl: [6, 6, 85, 85], thumb: 'tucked' },
  fist: { curl: [88, 88, 88, 88], thumb: 'tucked' },
  pinch: { curl: [28, 85, 85, 85], pinch: 1 },
  pinchRelaxed: { curl: [25, 12, 12, 12], pinch: 1 },
  pinch2: { curl: [10, 30, 85, 85], pinch2: 1 },
  knob: { curl: [46, 50, 54, 58], pinch: 0.55 },
  pinch3: { curl: [30, 30, 85, 85], pinch3: 1 },
  row: { curl: [4, 4, 4, 4], thumb: 'row' },
  ring3: { curl: [24, 24, 82, 82], ring3: 1 },        // the Minority Report dial: three fingertips round a ring
  pistol: { curl: [4, 88, 88, 88], thumb: 'out' },   // index out, thumb up (also one hand of the two-hand frame)
  dial3: { curl: [3, 3, 85, 85], thumb: 'out', spread: 16 },   // the film's outer dial: thumb, index, middle outstretched and spread
  pistolDown: { curl: [4, 88, 88, 88], thumb: 'out', thumbSide: 1 },   // the thumb hammer drops onto the index
  snapped: { curl: [10, 95, 88, 88] },               // just after a snap: middle slammed into the palm, thumb out     // grabbing a knob: fingers half bent, thumb opposed
};

const api = { hand, frame, POSES, FOCAL };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.KezjelSynth = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
