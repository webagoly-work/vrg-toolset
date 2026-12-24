// For the checks: a picture of a hand, made from its 21 points. Skin-coloured capsules of a known girth round the
// bones and a filled palm, on a ground of another colour. half: half a finger's width, in palm lengths.
import { BONES } from './src/hand.js';

export function picture(pts, w, h, half, { skin = [205, 150, 120], ground = [30, 40, 60], noise = 0 } = {}) {
  const P = pts.map((p) => [p[0] * w, p[1] * h]), palm = Math.hypot(P[0][0] - P[9][0], P[0][1] - P[9][1]), px = new Uint8ClampedArray(w * h * 4);
  const poly = [0, 1, 5, 9, 13, 17].map((i) => P[i]);
  const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > y) !== (poly[j][1] > y) && x < ((poly[j][0] - poly[i][0]) * (y - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; };
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5) * 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let hit = inside(x, y);
    if (!hit) for (const [a, b] of BONES) { const d = [P[b][0] - P[a][0], P[b][1] - P[a][1]], l2 = d[0] * d[0] + d[1] * d[1] || 1, t = Math.max(0, Math.min(1, ((x - P[a][0]) * d[0] + (y - P[a][1]) * d[1]) / l2)); if (Math.hypot(x - P[a][0] - d[0] * t, y - P[a][1] - d[1] * t) <= half * palm) { hit = true; break; } }
    const c = hit ? skin : ground, i = (y * w + x) * 4;
    px[i] = c[0] + rnd() * noise; px[i + 1] = c[1] + rnd() * noise; px[i + 2] = c[2] + rnd() * noise; px[i + 3] = 255;
  }
  return px;
}
