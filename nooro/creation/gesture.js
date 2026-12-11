// Nooro, the creation engine stage 1: the stroke recogniser and the stroke's quality.
//
// A stroke is a list of points [x, y] or [x, y, t] (t in milliseconds, optional), in screen units with y pointing
// down. recognise() names it as one of the base gestures from nooro/creation/gestures.json and measures how it was
// drawn: length, speed, curvature, wobble, closure, corners, direction and turning sense, folded into one cohesion
// value (a clean, slow, confident stroke is firm; a shaky or fast one is loose).
//
// The recogniser is of the $P family, written from the published description, no code copied:
//   Vatavu, R.-D., Anthony, L., Wobbrock, J. O. (2012). Gestures as point clouds: a $P recognizer for user interface
//     prototypes. Proc. ICMI '12, 273-280.
//   (a gesture is an unordered cloud of n = 32 points: resampled to equal spacing along the path, scaled uniformly,
//    moved to its centroid; two clouds are compared by greedily matching each point to its nearest unmatched partner,
//    weighting early matches more, trying about sqrt(n) starting points in both directions, keeping the minimum)
//   Wobbrock, J. O., Wilson, A. D., Li, Y. (2007). Gestures without libraries, toolkits or training: a $1 recognizer
//     for user interface prototypes. Proc. UIST '07 (the resampling step and the template idea).
// $P compares shapes, not drawing order or direction, so a stroke drawn backwards is the same gesture; direction and
// turning sense are measured separately and become features of their own. $P does not rotate or mirror clouds: a
// template asks for its rotated and mirrored copies in the data ("rotate": k copies round the circle, "mirror": true),
// so new gestures and their tolerances are data, not code.
//
// The point gesture (a tap) has no shape to compare: its template is a rule, "maxExtent" in screen units.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NooroGesture = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const N = 32;                 // points per cloud ($P uses 32)
  const NQ = 64;                // points for the quality measures (finer, so corners and jitter show)
  const DEFAULTS = {
    accept: 0.75,               // score at or above: a clean match
    floor: 0.60,                // score at or above (below accept): a close miss, the sand almost forms
    fastSpeed: 2500,            // units per second where a stroke starts to count as fast
    slowSpeed: 600,             // units per second under which it counts as slow
    wobbleMax: 0.03             // wobble (mean jitter / extent) at which cohesion has lost all it can lose to it
  };

  // ---- geometry ---------------------------------------------------------------------------------------------------
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function pathLength(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]); return L; }
  function bbox(pts) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
  }

  // n points at equal spacing along the path (the $1 / $P resampling step).
  function resample(pts, n) {
    const src = pts.map(p => [p[0], p[1]]);
    if (src.length === 1) return Array.from({ length: n }, () => src[0].slice());
    const I = pathLength(src) / (n - 1);
    if (!(I > 0)) return Array.from({ length: n }, () => src[0].slice());
    const out = [src[0].slice()];
    let D = 0;
    for (let i = 1; i < src.length; i++) {
      const a = src[i - 1], b = src[i], d = dist(a, b);
      if (D + d >= I && d > 0) {
        const t = (I - D) / d, q = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
        out.push(q);
        src.splice(i, 0, q);   // q becomes the next segment's start
        D = 0;
      } else D += d;
    }
    while (out.length < n) out.push(src[src.length - 1].slice());
    return out.slice(0, n);
  }

  // Scale uniformly by the larger side, then move the centroid to the origin.
  function normalise(pts) {
    const r = resample(pts, N), b = bbox(r), s = Math.max(b.w, b.h) || 1;
    let cx = 0, cy = 0;
    for (const p of r) { cx += p[0]; cy += p[1]; }
    cx /= r.length; cy /= r.length;
    return r.map(p => [(p[0] - cx) / s, (p[1] - cy) / s]);
  }

  // ---- $P cloud matching -------------------------------------------------------------------------------------------
  const WSUM = (N + 1) / 2;     // the sum of the weights 1 - k/n over one pass

  function cloudDistance(C, T, start) {
    const used = new Uint8Array(N);
    let sum = 0, i = start, k = 0;
    do {
      let best = Infinity, bj = -1;
      for (let j = 0; j < N; j++) {
        if (used[j]) continue;
        const dx = C[i][0] - T[j][0], dy = C[i][1] - T[j][1], d = dx * dx + dy * dy;
        if (d < best) { best = d; bj = j; }
      }
      used[bj] = 1;
      sum += (1 - k / N) * Math.sqrt(best);
      k++; i = (i + 1) % N;
    } while (i !== start);
    return sum;
  }

  function greedyMatch(C, T) {
    const step = Math.floor(Math.pow(N, 0.5));
    let min = Infinity;
    for (let i = 0; i < N; i += step) min = Math.min(min, cloudDistance(C, T, i), cloudDistance(T, C, i));
    return min;
  }

  // Mean weighted point distance -> a score in 0..1 (1 = the same cloud). 0.25 of the gesture's size apart on average
  // is no match at all.
  const scoreOf = d => Math.max(0, 1 - (d / WSUM) / 0.25);

  // ---- the template set (data) --------------------------------------------------------------------------------------
  function rotate(pts, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return pts.map(p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c]);
  }

  // gestures.json -> a template set: every variant of every gesture expanded into its rotated and mirrored copies.
  function loadTemplates(data) {
    if (!data || data.format !== 'nooro-gestures') throw new Error('not a nooro-gestures file: ' + (data && data.format));
    if (data.version !== 1) throw new Error('nooro-gestures version ' + data.version + ' is not known');
    const set = { names: [], rules: [], clouds: [], requires: {} };
    for (const g of data.gestures) {
      set.names.push(g.name);
      if (g.requires) set.requires[g.name] = g.requires;
      if (g.rule) { set.rules.push({ name: g.name, rule: g.rule }); continue; }
      for (const v of g.variants) {
        const base = v.points.map(p => [p[0], p[1]]);
        const shapes = [base];
        if (v.mirror) shapes.push(base.map(p => [-p[0], p[1]]));
        const k = Math.max(1, v.rotate | 0);
        for (const s of shapes) for (let r = 0; r < k; r++) {
          set.clouds.push({ name: g.name, variant: v.id || '', cloud: normalise(r ? rotate(s, 2 * Math.PI * r / k) : s) });
        }
      }
    }
    return set;
  }

  // Add one template at run time (for example a gesture learnt from a ghost): the same shape as a gestures.json entry.
  function addGesture(set, g) {
    const one = loadTemplates({ format: 'nooro-gestures', version: 1, gestures: [g] });
    if (!set.names.includes(g.name)) set.names.push(g.name);
    set.rules.push(...one.rules); set.clouds.push(...one.clouds); Object.assign(set.requires, one.requires);
    return set;
  }

  // ---- quality ----------------------------------------------------------------------------------------------------
  const DIRS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];   // screen compass, y down: 's' is down the screen

  function quality(pts, opt) {
    const o = Object.assign({}, DEFAULTS, opt);
    const length = pathLength(pts), b = bbox(pts), extent = Math.hypot(b.w, b.h);
    const hasT = pts.length > 1 && pts.every(p => typeof p[2] === 'number');
    const duration = hasT ? Math.max(0, pts[pts.length - 1][2] - pts[0][2]) : null;
    const speed = hasT && duration > 0 ? length / (duration / 1000) : null;

    const q = resample(pts, NQ);
    // a lightly smoothed copy (mean of +-2 neighbours): turning and corners are read from it, so hand jitter does not
    // count as curvature; the jitter itself is the wobble
    const sm = q.map((p, i) => {
      let mx = 0, my = 0, c = 0;
      for (let k = Math.max(0, i - 2); k <= Math.min(NQ - 1, i + 2); k++) { mx += q[k][0]; my += q[k][1]; c++; }
      return [mx / c, my / c];
    });
    let turnAbs = 0, turnSigned = 0, corners = 0;
    for (let i = 1; i < NQ - 1; i++) {
      const ax = sm[i][0] - sm[i - 1][0], ay = sm[i][1] - sm[i - 1][1], bx = sm[i + 1][0] - sm[i][0], by = sm[i + 1][1] - sm[i][1];
      if (!(ax || ay) || !(bx || by)) continue;
      const a = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
      turnAbs += Math.abs(a); turnSigned += a;
    }
    // corners: local peaks of sharp turning over a wider window (+-3 points)
    const wide = sm.map((p, i) => i >= 3 && i < NQ - 3 ? Math.abs(angleAt(sm, i)) : 0);
    for (let i = 3; i < NQ - 3; i++) if (wide[i] > Math.PI / 3 && wide[i] >= wide[i - 1] && wide[i] > wide[i + 1]) corners++;
    // wobble: the mean distance between the stroke and its smoothed copy, over the extent
    let jit = 0;
    for (let i = 2; i < NQ - 2; i++) jit += dist(q[i], sm[i]);
    const wobble = extent > 0 ? jit / (NQ - 4) / extent : 0;
    // bend: how far the smoothed stroke strays from the straight chord between its ends, over the extent
    let bend = 0;
    const cx = sm[NQ - 1][0] - sm[0][0], cy = sm[NQ - 1][1] - sm[0][1], cl = Math.hypot(cx, cy);
    for (const p of sm) {
      const d = cl > 0 ? Math.abs((p[0] - sm[0][0]) * cy - (p[1] - sm[0][1]) * cx) / cl : dist(p, sm[0]);
      if (d > bend) bend = d;
    }
    if (extent > 0) bend /= extent;
    const gap = dist(pts[0], pts[pts.length - 1]);
    const closure = extent > 0 ? Math.max(0, Math.min(1, 1 - gap / extent)) : 1;
    const ang = Math.atan2(pts[pts.length - 1][1] - pts[0][1], pts[pts.length - 1][0] - pts[0][0]);
    const dir = closure > 0.8 ? '-' : DIRS[((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8];
    // y is down, so a positive signed turn is clockwise on screen
    const sense = Math.abs(turnSigned) < Math.PI / 2 ? '-' : turnSigned > 0 ? 'cw' : 'ccw';
    const pace = speed === null ? 'even' : speed >= o.fastSpeed ? 'fast' : speed <= o.slowSpeed ? 'slow' : 'even';
    return {
      length, extent, duration, speed, pace,
      curvature: turnAbs / Math.PI,          // total turning in half-turns (a ring is about 2, a line 0)
      turning: turnSigned / (2 * Math.PI),   // net turns, signed (+ clockwise on screen)
      oneWay: oneWay(sm),                    // 1 = turns one way only (arc, ring), near 0 = swings both ways (wave)
      corners, wobble, bend, closure, dir, sense
    };
  }
  // net turning over total turning, read on a coarse 16-point copy so jitter cannot fake a swing
  function oneWay(sm) {
    const c = resample(sm, 16);
    let abs = 0, net = 0;
    for (let i = 1; i < c.length - 1; i++) {
      const ax = c[i][0] - c[i - 1][0], ay = c[i][1] - c[i - 1][1], bx = c[i + 1][0] - c[i][0], by = c[i + 1][1] - c[i][1];
      if (!(ax || ay) || !(bx || by)) continue;
      const a = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
      abs += Math.abs(a); net += a;
    }
    return abs > 0 ? Math.abs(net) / abs : 1;
  }
  function angleAt(q, i) {
    const ax = q[i][0] - q[i - 3][0], ay = q[i][1] - q[i - 3][1], bx = q[i + 3][0] - q[i][0], by = q[i + 3][1] - q[i][1];
    return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
  }

  // cohesion 0..1: how cleanly the stroke was meant. Recognition score, steadiness (wobble) and pace.
  function cohesionOf(score, f, o) {
    const steady = 1 - Math.min(1, f.wobble / o.wobbleMax) * 0.7;
    const paceF = f.speed === null ? 0.85 : f.speed <= o.slowSpeed ? 1 : f.speed >= o.fastSpeed * 2 ? 0.45
      : 1 - 0.55 * (f.speed - o.slowSpeed) / (o.fastSpeed * 2 - o.slowSpeed);
    return Math.max(0, Math.min(1, (0.4 + 0.6 * score) * steady * paceF));
  }
  const firmOf = c => c >= 0.7 ? 'firm' : c >= 0.4 ? 'even' : 'loose';

  // A template's measured requirements, each [min, max] with null = open: turns (net, either sense), closure, corners,
  // bend, oneWay. They settle what point clouds alone blur (a ring and a loose spiral, a flat wave and a line).
  function meets(req, f) {
    if (!req) return true;
    const have = { turns: Math.abs(f.turning), closure: f.closure, corners: f.corners, bend: f.bend, oneWay: f.oneWay };
    for (const k of Object.keys(req)) {
      if (!(k in have)) throw new Error('unknown requirement: ' + k);
      const [lo, hi] = req[k];
      if ((lo !== null && have[k] < lo) || (hi !== null && have[k] > hi)) return false;
    }
    return true;
  }

  // ---- recognise ----------------------------------------------------------------------------------------------------
  // -> { gesture, score, status: 'clean' | 'near' | 'unformed', runnerUp, features, cohesion, firm, token }
  // token is the small, quantised description the generator keys on.
  function recognise(set, pts, opt) {
    const o = Object.assign({}, DEFAULTS, opt);
    if (!pts || !pts.length) throw new Error('a stroke needs at least one point');
    const f = quality(pts, o);
    let gesture = null, score = 0, runnerUp = null, second = 0;
    // a rule template (the point): its maxExtent, or opt.pointExtent when the caller's screen needs another size
    const tap = set.rules.find(r => typeof r.rule.maxExtent === 'number' && f.extent <= (o.pointExtent || r.rule.maxExtent));
    if (tap) { gesture = tap.name; score = 1; }
    else {
      const C = normalise(pts), best = new Map();
      for (const t of set.clouds) {
        const s = scoreOf(greedyMatch(C, t.cloud));
        if (!(best.get(t.name) >= s)) best.set(t.name, s);
      }
      for (const [name, s] of best) if (!meets(set.requires[name], f)) best.set(name, s * 0.8);
      const ranked = [...best.entries()].sort((a, b) => b[1] - a[1]);
      if (ranked.length) { [gesture, score] = ranked[0]; if (ranked[1]) [runnerUp, second] = ranked[1]; }
    }
    const status = score >= o.accept ? 'clean' : score >= o.floor ? 'near' : 'unformed';
    const cohesion = cohesionOf(score, f, o);
    const firm = status === 'unformed' ? 'loose' : firmOf(cohesion);
    return {
      gesture, score, status, runnerUp, runnerUpScore: second, features: f, cohesion, firm,
      token: { gesture, status, dir: f.dir, sense: f.sense, firm, pace: f.pace, score }
    };
  }

  return { N, DEFAULTS, DIRS, resample, normalise, greedyMatch, scoreOf, loadTemplates, addGesture, quality, recognise, pathLength };
});
