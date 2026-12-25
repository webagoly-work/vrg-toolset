// The hand scan: the real hand measured from one camera picture, to give the node map a second level: its skin.
// The 21 tracked points say where the bones are; the picture says where the hand ends. From the two together:
//   the border   the hand's outline as it stood in the picture, with a depth for every point of it
//   the girth    how thick each finger bone is, so that the hand can be drawn with its true thickness in any pose
// The scan is a 3D object in the plain sense: bones with lengths (from the tracker's 3D points, in metres) and radii.
// One picture gives a finger's width only. Three views (palm, back, edge-on) merged give its thickness too, so that
// each finger is an oval tube, and the hand can be drawn true from any side.
// It measures skin against background by colour, so it needs a hand held open before a background of another colour.
// Plain functions on pixel arrays: the same in the browser and in node. Nothing is sent anywhere.
import { BONES, read } from './hand.js';

export const SCAN = 'vrg-hand-scan';
// the bones that are fingers (the rest lie inside the palm and have no width of their own)
export const FINGER_BONES = BONES.map(([a, b], i) => ({ a, b, i })).filter(({ a, b }) => b - a === 1 && a !== 0);
const PALM = [0, 1, 5, 9, 13, 17];

// Which way a hand faces its camera, from its 3D points: the palm's own direction against the camera's line of sight.
//   flat   0 edge-on … 1 flat to the camera (the palm or the back)        side   which flat side, +1 or -1
//   view   'a' or 'b' (the two flat sides; which is the palm depends on which hand it is), or 'edge'; null between them
export function facing(world) {
  if (!world) return null;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], u = sub(world[5], world[0]), v = sub(world[17], world[0]);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n);
  if (!(len > 1e-9)) return null;
  const nz = n[2] / len, flat = Math.abs(nz);
  return { flat, side: nz >= 0 ? 1 : -1, view: flat > 0.8 ? (nz >= 0 ? 'a' : 'b') : flat < 0.38 ? 'edge' : null };
}

// pixels: RGBA bytes of a w by h picture. pts: 21 picture points [x, y, z] (0 to 1). world: the same in metres, or null.
// Returns { scan } or { refused: reason }. mirrored: the picture is from a camera on the screen's side.
export function scan(pixels, w, h, pts, world = null, { mirrored = true, at = new Date().toISOString() } = {}) {
  const r = read(pts, w / h, world);
  if (!r) return { refused: 'no hand in the picture' };
  if (!r.open) return { refused: 'hold the hand open, fingers apart' };
  const face = facing(world);
  const P = pts.map((p) => [p[0] * w, p[1] * h]);
  const palmPx = Math.max(Math.hypot(P[0][0] - P[9][0], P[0][1] - P[9][1]), 8);
  const pix = (x, y) => { const i = (Math.max(0, Math.min(h - 1, Math.round(y))) * w + Math.max(0, Math.min(w - 1, Math.round(x)))) * 4; return [pixels[i], pixels[i + 1], pixels[i + 2]]; };
  const chroma = ([R, G, B]) => [128 - 0.168736 * R - 0.331264 * G + 0.5 * B, 128 + 0.5 * R - 0.418688 * G - 0.081312 * B, 0.299 * R + 0.587 * G + 0.114 * B];
  // the hand's own colour: sampled along its bones
  const samples = [];
  for (const [a, b] of BONES) for (const t of [0.25, 0.5, 0.75]) samples.push(chroma(pix(P[a][0] + (P[b][0] - P[a][0]) * t, P[a][1] + (P[b][1] - P[a][1]) * t)));
  const med = (k) => { const s = samples.map((c) => c[k]).sort((x, y) => x - y); return s[s.length >> 1]; };
  const mid = [med(0), med(1), med(2)];
  const dev = (k) => { const s = samples.map((c) => Math.abs(c[k] - mid[k])).sort((x, y) => x - y); return s[Math.floor(s.length * 0.8)]; };
  const tol = [Math.max(9, dev(0) * 2.2), Math.max(9, dev(1) * 2.2), Math.max(60, dev(2) * 3)];
  const skin = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return false; const c = chroma(pix(x, y)); return Math.abs(c[0] - mid[0]) <= tol[0] && Math.abs(c[1] - mid[1]) <= tol[1] && Math.abs(c[2] - mid[2]) <= tol[2]; };
  // the picture must tell skin from what is behind it: a little way off the fingertips it must not be skin
  let outside = 0;
  for (const tip of [8, 12, 16, 20]) { const d = [P[tip][0] - P[tip - 1][0], P[tip][1] - P[tip - 1][1]], n = Math.hypot(d[0], d[1]) || 1; const x = Math.max(0, Math.min(w - 1, P[tip][0] + (d[0] / n) * palmPx * 0.45)), y = Math.max(0, Math.min(h - 1, P[tip][1] + (d[1] / n) * palmPx * 0.45)); if (!skin(x, y)) outside += 1; } // a place off the picture is judged by the picture's edge
  if (outside < 3) return { refused: 'the background is too near the hand’s colour: hold it before something darker or lighter' };

  // the girth of each finger bone: from its middle part, out to both sides until the skin ends
  const girth = {};
  for (const { a, b, i } of FINGER_BONES) {
    const d = [P[b][0] - P[a][0], P[b][1] - P[a][1]], len = Math.hypot(d[0], d[1]);
    if (len < 2) continue;
    const n = [-d[1] / len, d[0] / len], halves = [];
    for (const t of [0.3, 0.4, 0.5, 0.6, 0.7]) {
      const c = [P[a][0] + d[0] * t, P[a][1] + d[1] * t];
      for (const sgn of [-1, 1]) {
        let k = 0;
        while (k < palmPx * 0.5 && skin(c[0] + n[0] * sgn * (k + 1), c[1] + n[1] * sgn * (k + 1))) k++;
        if (k < palmPx * 0.5) halves.push(k + 0.5); // a side that never ends is two fingers touching, not a width
      }
    }
    if (halves.length >= 4) { halves.sort((x, y) => x - y); girth[i] = halves[halves.length >> 1] / palmPx; }
  }
  // across the palm, at its middle: its half-width seen flat, its half-thickness seen edge-on
  let palmHalf = null;
  {
    const d = [P[9][0] - P[0][0], P[9][1] - P[0][1]], len = Math.hypot(d[0], d[1]) || 1, n = [-d[1] / len, d[0] / len], halves = [];
    for (const t of [0.4, 0.5, 0.6, 0.7]) for (const sgn of [-1, 1]) {
      const c = [P[0][0] + d[0] * t, P[0][1] + d[1] * t];
      let k = 0;
      while (k < palmPx * 1.1 && skin(c[0] + n[0] * sgn * (k + 1), c[1] + n[1] * sgn * (k + 1))) k++;
      if (k < palmPx * 1.1) halves.push(k + 0.5);
    }
    if (halves.length >= 4) { halves.sort((x, y) => x - y); palmHalf = halves[halves.length >> 1] / palmPx; }
  }
  const got = Object.keys(girth).length;
  if (got < FINGER_BONES.length * 0.6) return { refused: 'the fingers could not be measured: spread them, and hold the hand flat to the camera' };
  const typical = Object.values(girth).sort((x, y) => x - y)[got >> 1];
  for (const { i } of FINGER_BONES) if (!(i in girth)) girth[i] = typical; // a finger that could not be measured takes the middle value

  // the border: the skin joined to the palm, within reach of the hand, traced round
  const reach = palmPx * 0.75, x0 = Math.max(0, Math.floor(Math.min(...P.map((p) => p[0])) - reach)), y0 = Math.max(0, Math.floor(Math.min(...P.map((p) => p[1])) - reach));
  const x1 = Math.min(w - 1, Math.ceil(Math.max(...P.map((p) => p[0])) + reach)), y1 = Math.min(h - 1, Math.ceil(Math.max(...P.map((p) => p[1])) + reach));
  const step = Math.max(1, Math.round(palmPx / 60)), gw = Math.floor((x1 - x0) / step) + 1, gh = Math.floor((y1 - y0) / step) + 1;
  const near = (x, y) => { // within reach of some bone: so that an arm or a face of the same colour is left out
    for (const [a, b] of BONES) { const d = [P[b][0] - P[a][0], P[b][1] - P[a][1]], l2 = d[0] * d[0] + d[1] * d[1] || 1, t = Math.max(0, Math.min(1, ((x - P[a][0]) * d[0] + (y - P[a][1]) * d[1]) / l2)); if (Math.hypot(x - P[a][0] - d[0] * t, y - P[a][1] - d[1] * t) < palmPx * 0.42) return true; }
    return false;
  };
  const mask = new Uint8Array(gw * gh), seen = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { const x = x0 + gx * step, y = y0 + gy * step; if (skin(x, y) && near(x, y)) mask[gy * gw + gx] = 1; }
  // only what is joined to the palm's middle
  const start = [Math.round((r.palm[0] * w - x0) / step), Math.round((r.palm[1] * h - y0) / step)], stack = [start[1] * gw + start[0]], body = new Uint8Array(gw * gh);
  if (!mask[stack[0]]) return { refused: 'the palm’s middle does not look like the rest of the hand' };
  while (stack.length) { const c = stack.pop(); if (seen[c] || !mask[c]) continue; seen[c] = body[c] = 1; const cx = c % gw; if (cx > 0) stack.push(c - 1); if (cx < gw - 1) stack.push(c + 1); if (c >= gw) stack.push(c - gw); if (c < gw * (gh - 1)) stack.push(c + gw); }
  const on = (gx, gy) => gx >= 0 && gy >= 0 && gx < gw && gy < gh && body[gy * gw + gx] === 1;
  // round the outside, keeping the skin on the left hand (Moore tracing from the topmost, leftmost cell)
  let sx = -1, sy = -1;
  for (let gy = 0; gy < gh && sx < 0; gy++) for (let gx = 0; gx < gw; gx++) if (on(gx, gy)) { sx = gx; sy = gy; break; }
  const DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const line = [];
  let cx = sx, cy = sy, dir = 0;
  for (let guard = 0; guard < gw * gh * 4; guard++) {
    line.push([x0 + cx * step, y0 + cy * step]);
    let found = false;
    for (let k = 0; k < 8; k++) { const d = (dir + 6 + k) % 8, nx = cx + DIR[d][0], ny = cy + DIR[d][1]; if (on(nx, ny)) { cx = nx; cy = ny; dir = d; found = true; break; } }
    if (!found || (cx === sx && cy === sy)) break;
  }
  if (line.length < 24) return { refused: 'the hand’s border could not be followed' };
  // fewer points: one kept wherever the border bends by more than a little (Douglas-Peucker)
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const eps = Math.max(0.75, palmPx * 0.008), todo = [[0, line.length - 1]];
  while (todo.length) {
    const [i, j] = todo.pop();
    let worst = 0, at = -1;
    const d = [line[j][0] - line[i][0], line[j][1] - line[i][1]], l = Math.hypot(d[0], d[1]) || 1;
    for (let k = i + 1; k < j; k++) { const e = Math.abs((line[k][0] - line[i][0]) * d[1] - (line[k][1] - line[i][1]) * d[0]) / l; if (e > worst) { worst = e; at = k; } }
    if (worst > eps) { keep[at] = 1; todo.push([i, at], [at, j]); }
  }
  const flip = mirrored ? -1 : 1, palm = [r.palm[0] * w, r.palm[1] * h], r4 = (v) => Math.round(v * 1e4) / 1e4;
  const depthAt = (x, y) => { // the depth of the nearest place on a bone
    let best = 1e9, z = 0;
    for (const [a, b] of BONES) { const d = [P[b][0] - P[a][0], P[b][1] - P[a][1]], l2 = d[0] * d[0] + d[1] * d[1] || 1, t = Math.max(0, Math.min(1, ((x - P[a][0]) * d[0] + (y - P[a][1]) * d[1]) / l2)), e = Math.hypot(x - P[a][0] - d[0] * t, y - P[a][1] - d[1] * t); if (e < best) { best = e; z = (pts[a][2] || 0) + ((pts[b][2] || 0) - (pts[a][2] || 0)) * t; } }
    return (-z * w) / palmPx;
  };
  const border = line.filter((_, i) => keep[i]).map(([x, y]) => [r4(((x - palm[0]) / palmPx) * flip), r4((y - palm[1]) / palmPx), r4(depthAt(x, y))]);
  const cells = body.reduce((a, v) => a + v, 0);
  const metres = world ? Math.hypot(world[0][0] - world[9][0], world[0][1] - world[9][1], world[0][2] - world[9][2]) : null; // the palm's length, wrist to middle knuckle
  return { scan: {
    format: SCAN, version: 1, at, mirrored, view: face ? face.view : null, flat: face ? r4(face.flat) : null, palmHalf: palmHalf === null ? null : r4(palmHalf), unit: 'palm lengths (wrist to middle knuckle)', palmMetres: metres ? r4(metres) : null,
    girth: Object.fromEntries(Object.entries(girth).map(([i, v]) => [i, r4(v)])), // by bone number (hand.js BONES): half its width
    bones: world ? BONES.map(([a, b]) => r4(Math.hypot(world[a][0] - world[b][0], world[a][1] - world[b][1], world[a][2] - world[b][2]) / (metres || 1))) : null, // each bone's length
    border, area: r4((cells * step * step) / (palmPx * palmPx)),
    pose: pts.map((p) => [r4(((p[0] * w - palm[0]) / palmPx) * flip), r4((p[1] * h - palm[1]) / palmPx), r4((-(p[2] || 0) * w) / palmPx)]), // where the 21 points stood
  } };
}

// A scan as it must be to be used. Returns the reason it is refused, or null.
export function refuse(s) {
  if (!s || s.format !== SCAN) return `not a ${SCAN} file`;
  if (s.version !== 1 && s.version !== 2) return `a ${SCAN} of a version this page does not know`;
  if (s.version === 2 && !(s.views && Object.keys(s.views).length)) return 'a scan with no views in it';
  if (!s.girth || !FINGER_BONES.every(({ i }) => s.girth[i] > 0 && s.girth[i] < 1)) return 'a scan without its fingers’ girth';
  if (!Array.isArray(s.border) || s.border.length < 8 || !s.border.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))) return 'a scan without a border';
  return null;
}

// Several views of one hand, merged (version 2). views: { a, b, edge } of version 1 scans, any of them missing.
// Each finger's width is the mean of what the flat views measured; its thickness is what the edge-on view measured.
// Edge-on the fingers hide one another, so one thickness is taken for each joint row (the middle value across fingers).
export function merge(views, at = new Date().toISOString()) {
  const flats = ['a', 'b'].map((k) => views[k]).filter(Boolean), edge = views.edge || null, first = flats[0] || edge;
  if (!first) return null;
  const r4 = (v) => Math.round(v * 1e4) / 1e4, girth = {}, thick = {};
  for (const { i } of FINGER_BONES) girth[i] = flats.length ? r4(flats.reduce((a, v) => a + v.girth[i], 0) / flats.length) : null;
  if (edge) {
    for (let row = 0; row < 3; row++) { // the bones nearest the palm, the middle ones, the fingertips'
      const rowBones = FINGER_BONES.filter((_, k) => k % 3 === row), vals = rowBones.map(({ i }) => edge.girth[i]).sort((x, y) => x - y), mid = vals[vals.length >> 1];
      for (const { i } of rowBones) thick[i] = r4(mid);
    }
  }
  // with flat views only, a finger is taken to be four fifths as thick as it is wide; with the edge only, the other way round
  for (const { i } of FINGER_BONES) { if (!(i in thick)) thick[i] = r4(girth[i] * 0.8); if (girth[i] === null) girth[i] = r4(thick[i] / 0.8); }
  const spread = flats.length === 2 ? r4(Math.max(...FINGER_BONES.map(({ i }) => Math.abs(flats[0].girth[i] - flats[1].girth[i])))) : null;
  return {
    format: SCAN, version: 2, at, mirrored: first.mirrored, unit: first.unit, palmMetres: first.palmMetres, bones: first.bones,
    girth, thick, measured: { width: flats.length > 0, thickness: !!edge },
    palmHalf: flats.length ? r4(flats.reduce((a, v) => a + (v.palmHalf || 0), 0) / flats.length) || null : null, palmThick: edge ? edge.palmHalf : null,
    agree: spread, // the most the two flat views differ on any one bone: small when the scan is good
    border: (flats[0] || edge).border, area: (flats[0] || edge).area, pose: (flats[0] || edge).pose,
    views: Object.fromEntries(Object.entries(views).filter(([, v]) => v).map(([k, v]) => [k, { at: v.at, flat: v.flat, girth: v.girth, palmHalf: v.palmHalf, border: v.border, pose: v.pose }])),
  };
}

// The skin of a live hand: for each bone of a laid-out hand (palmLenPx = pixels to a palm length), the width to draw
// it with. flat (0 edge-on … 1 flat to the viewer): a finger is an oval tube, seen from where the viewer stands.
// Palm bones take the width of the finger that starts at them.
export function widths(s, palmLenPx, flat = 1) {
  const out = BONES.map(() => 0), f2 = Math.max(0, Math.min(1, flat)) ** 2;
  for (const { i } of FINGER_BONES) { const w = s.girth[i], t = s.thick ? s.thick[i] : w; out[i] = Math.sqrt(w * w * f2 + t * t * (1 - f2)) * 2 * palmLenPx; }
  BONES.forEach(([a, b], i) => { if (!out[i]) { const next = BONES.findIndex(([c, d], j) => out[j] && (c === b || c === a)); out[i] = next >= 0 ? out[next] * 1.15 : palmLenPx * 0.3; } });
  return out;
}
export { PALM };
