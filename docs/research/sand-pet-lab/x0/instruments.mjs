// Sand pet lab, experiment X0: the instruments. No dependency; node's own zlib for the compression score.
//   1. activity:    bodies (connected patches above a level) followed through time; how long each lasts,
//                   and how many new ones outlast anything the shadow run produced
//   2. compression: how much order a frame holds beyond its mix of values, and how much of a frame is new
//                   against the one before
//   3. reuse:       how many lasting bodies were made from an earlier lasting body, and how deep that goes
import { brotliCompressSync, constants } from 'node:zlib';

// ---- bodies -------------------------------------------------------------------------------------------
// Connected patches (four neighbours, wrapped edges) of cells above `level`.
export function label(frame, n, level) {
  const lab = new Int32Array(n * n).fill(-1);
  const sizes = [];
  const stack = [];
  for (let s = 0; s < n * n; s++) {
    if (lab[s] !== -1 || !(frame[s] > level)) continue;
    const id = sizes.length;
    let size = 0;
    lab[s] = id;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop();
      size++;
      const x = i % n;
      const y = (i - x) / n;
      const nb = [y * n + ((x + 1) % n), y * n + ((x + n - 1) % n), ((y + 1) % n) * n + x, ((y + n - 1) % n) * n + x];
      for (const j of nb)
        if (lab[j] === -1 && frame[j] > level) {
          lab[j] = id;
          stack.push(j);
        }
    }
    sizes.push(size);
  }
  return { lab, sizes };
}

// Follows bodies from sample to sample by overlap.
//   no overlap with an earlier body      -> a new body with no parent
//   an earlier body overlapped by several -> the one sharing most cells carries on; the others are its children
//   several earlier bodies under one      -> it carries on as the one it shares most cells with
export function tracker(n, level) {
  const bodies = []; // { born, last, parent, gen }
  let prev = null; // { lab, ids }
  let t = -1;
  function push(frame) {
    t++;
    const { lab, sizes } = label(frame, n, level);
    const ids = new Array(sizes.length).fill(-1);
    if (prev) {
      // overlap counts: current patch -> earlier body -> cells
      const over = sizes.map(() => new Map());
      for (let i = 0; i < lab.length; i++) {
        const c = lab[i];
        const p = prev.lab[i];
        if (c === -1 || p === -1) continue;
        const b = prev.ids[p];
        over[c].set(b, (over[c].get(b) || 0) + 1);
      }
      // each current patch names the earlier body it shares most with
      const claim = over.map((m) => {
        let best = -1;
        let cells = 0;
        for (const [b, k] of m) if (k > cells) ((best = b), (cells = k));
        return { best, cells };
      });
      // each earlier body goes on in the claimant sharing most cells
      const heir = new Map();
      claim.forEach((c, patch) => {
        if (c.best === -1) return;
        const h = heir.get(c.best);
        if (!h || c.cells > h.cells) heir.set(c.best, { patch, cells: c.cells });
      });
      claim.forEach((c, patch) => {
        if (c.best === -1) return;
        if (heir.get(c.best).patch === patch) ids[patch] = c.best;
        else {
          ids[patch] = bodies.length;
          bodies.push({ born: t, last: t, parent: c.best, gen: bodies[c.best].gen + 1 });
        }
      });
    }
    for (let patch = 0; patch < ids.length; patch++) {
      if (ids[patch] === -1) {
        ids[patch] = bodies.length;
        bodies.push({ born: t, last: t, parent: -1, gen: 0 });
      }
      bodies[ids[patch]].last = t;
    }
    prev = { lab, ids };
    return ids.length;
  }
  return { push, bodies, samples: () => t + 1 };
}

export const age = (b) => b.last - b.born + 1;
export const median = (a) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
export const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

// ---- 1. activity ----------------------------------------------------------------------------------------
// `bar` is the longest life any body had in the shadow run. A body counts as lasting once it outlives the bar.
// Per window of samples: bodies alive, their mean and median age, and how many crossed the bar in that window.
export function activity(bodies, samples, bar, windows) {
  const out = [];
  const w = samples / windows;
  for (let k = 0; k < windows; k++) {
    const from = Math.round(k * w);
    const to = Math.round((k + 1) * w); // [from, to)
    const end = to - 1;
    const alive = bodies.filter((b) => b.born <= end && b.last >= end);
    const ages = alive.map((b) => end - b.born + 1);
    const crossed = bodies.filter((b) => age(b) > bar && b.born + bar >= from && b.born + bar < to);
    out.push({ alive: alive.length, meanAge: mean(ages), medianAge: median(ages), crossed: crossed.length });
  }
  return out;
}

// ---- 2. compression -------------------------------------------------------------------------------------
export function toBytes(frame, top = 0.5, levels = 32) {
  const out = new Uint8Array(frame.length);
  for (let i = 0; i < frame.length; i++) out[i] = Math.max(0, Math.min(levels - 1, Math.floor((frame[i] / top) * levels)));
  return out;
}
const packed = (bytes) =>
  brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_LGWIN]: 22 } }).length;

// Order: bits per cell the mix of values alone would need, less the bits per cell after compression.
// About 0 for shuffled cells whatever their values; above 0 when the arrangement holds a pattern.
export function order(bytes) {
  const count = new Float64Array(256);
  for (const b of bytes) count[b]++;
  let h = 0;
  for (const c of count) if (c) h -= (c / bytes.length) * Math.log2(c / bytes.length);
  return h - (8 * packed(bytes)) / bytes.length;
}

// Newness: the share of a frame that the frame before does not already give. 0 = a copy, 1 = unrelated.
export function newness(before, now) {
  const both = new Uint8Array(before.length + now.length);
  both.set(before);
  both.set(now, before.length);
  return Math.max(0, Math.min(1, (packed(both) - packed(before)) / packed(now)));
}

// ---- 3. reuse -------------------------------------------------------------------------------------------
// Among lasting bodies: how many were made from an earlier lasting body (copies), how many came from nothing,
// and the depth of the longest line of descent. Depth counts lasting ancestors only.
export function reuse(bodies, bar, from = 0, to = Infinity) {
  const lasting = (b) => age(b) > bar;
  const depth = new Array(bodies.length).fill(0);
  let copies = 0;
  let fresh = 0;
  let deepest = 0;
  bodies.forEach((b, i) => {
    if (!lasting(b)) return;
    const p = b.parent;
    const fromLasting = p !== -1 && lasting(bodies[p]);
    depth[i] = fromLasting ? depth[p] + 1 : 0;
    if (b.born < from || b.born >= to) return;
    if (fromLasting) copies++;
    else fresh++;
    if (depth[i] > deepest) deepest = depth[i];
  });
  return { copies, fresh, deepest };
}
