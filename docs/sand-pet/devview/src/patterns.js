// Movement patterns: short recordings of a hand in motion, kept as learning material for how things move naturally.
// A recording is our Kézjel lab's own format (vrg-hand-recording v1: frames of 21 hand points with their times), so
// what is recorded here can be read there and the other way round. From each recording a pattern is drawn: the path of
// the palm, how its speed rises and falls, its rhythm, how round it is. Patterns are what the pet can be told to move
// like, and what the library as a whole teaches (how long a natural start and a natural stop take).
// Nothing here touches the page: these are plain functions, the same in the browser and in node.
import { read } from './hand.js';

export const RECORDING = 'vrg-hand-recording', PACK = 'vrg-movement-patterns';
export const LIMITS = { seconds: 8, frames: 600, least: 0.4 }; // the longest take, the most frames, the shortest take that is a movement

// ---- recording ----
// A recorder: add(tMs, hand | null) for every tracked frame; finish() gives the recording, or null if nothing was seen.
// hand: { pts: [[x,y,z]×21], world: [[x,y,z]×21] | null }.
export function recorder({ facing = 'user', note = '' } = {}) {
  const frames = [];
  const r4 = (v) => Math.round(v * 1e4) / 1e4;
  return {
    get length() { return frames.length; },
    get seconds() { return frames.length ? (frames[frames.length - 1].t - frames[0].t) / 1000 : 0; },
    get full() { return frames.length >= LIMITS.frames || this.seconds >= LIMITS.seconds; },
    add(t, hand) {
      if (this.full) return false;
      frames.push(hand ? { t: Math.round(t), s: 1, im: hand.pts.flat().map(r4), w: (hand.world || hand.pts).flat().map(r4) } : { t: Math.round(t), none: true });
      return true;
    },
    finish(at = new Date().toISOString()) {
      while (frames.length && frames[frames.length - 1].none) frames.pop(); // no empty tail
      while (frames.length && frames[0].none) frames.shift();
      if (!frames.length) return null;
      return { format: RECORDING, version: 1, meta: { at, mode: 'movement', facing, note }, axes: null, frames };
    },
  };
}

// A recording as it must be to be taken in. Returns the reason it is refused, or null when it is sound.
export function refuse(rec) {
  if (!rec || typeof rec !== 'object') return 'not a recording';
  if (rec.format !== RECORDING) return `not a ${RECORDING} file`;
  if (rec.version !== 1) return `a ${RECORDING} of a version this page does not know`;
  if (!Array.isArray(rec.frames) || !rec.frames.length) return 'a recording with no frames';
  if (rec.frames.length > LIMITS.frames * 4) return 'a recording too long to be a short movement';
  let last = -Infinity;
  for (const f of rec.frames) {
    if (!f || !Number.isFinite(f.t) || f.t < last) return 'a recording whose times do not run forward';
    last = f.t;
    if (f.none) continue;
    if (!Array.isArray(f.im) || f.im.length !== 63 || !f.im.every(Number.isFinite)) return 'a frame without its 21 points';
    if (f.w !== undefined && (!Array.isArray(f.w) || f.w.length !== 63 || !f.w.every(Number.isFinite))) return 'a frame with a broken shape';
  }
  return null;
}

// ---- the pattern in a recording ----
const N = 48; // points of a path
const triples = (a) => { const o = []; for (let i = 0; i < 63; i += 3) o.push([a[i], a[i + 1], a[i + 2]]); return o; };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

// Returns null when the recording holds no movement (too short, too few frames with a hand), else:
//   seconds   how long it lasts              path     N points [x, y], x to the viewer's right, y up, the widest side ±1
//   extent    its size in the picture        speed    N-1 speeds along the path, the fastest 1
//   rise      seconds from its start to nearly its top speed          fall   seconds from the last such moment to its end
//   turn      turns round its own middle, signed (+ clockwise as seen)  tempo  seconds of one beat, when it repeats; else null
//   smooth    1 an even flow … 0 all jerks    grip     N values, 0 open … 1 closed
//   kind      'circle', 'wave', 'stroke' or 'hold'
export function pattern(rec, aspect = 4 / 3) {
  if (refuse(rec)) return null;
  const flip = rec.meta && rec.meta.facing === 'environment' ? 1 : -1; // a camera on the screen's side sees a mirror picture
  const seen = [];
  for (const f of rec.frames) {
    if (f.none) continue;
    const r = read(triples(f.im), aspect, f.w ? triples(f.w) : null);
    if (r) seen.push({ t: f.t / 1000, x: (r.palm[0] - 0.5) * aspect * flip, y: 0.5 - r.palm[1], grip: Math.max(r.curl, r.pinch) });
  }
  if (seen.length < 8) return null;
  const t0 = seen[0].t, seconds = seen[seen.length - 1].t - t0;
  if (!(seconds >= LIMITS.least)) return null;
  // the same movement at N even moments
  const at = (t) => {
    let i = 1;
    while (i < seen.length - 1 && seen[i].t < t) i++;
    const a = seen[i - 1], b = seen[i], k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
    return [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.grip + (b.grip - a.grip) * k];
  };
  let pts = Array.from({ length: N }, (_, i) => at(t0 + (seconds * i) / (N - 1)));
  pts = pts.map((p, i) => [0, 1, 2].map((j) => (pts[Math.max(0, i - 1)][j] + 2 * p[j] + pts[Math.min(N - 1, i + 1)][j]) / 4)); // the tracker's tremble taken out
  const cx = pts.reduce((a, p) => a + p[0], 0) / N, cy = pts.reduce((a, p) => a + p[1], 0) / N;
  const extent = Math.max(...pts.map((p) => Math.abs(p[0] - cx)), ...pts.map((p) => Math.abs(p[1] - cy)));
  const dt = seconds / (N - 1);
  const raw = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]) / dt);
  const top = Math.max(...raw);
  const still = extent < 0.03 || top < 0.02;
  const speed = raw.map((v) => (top > 0 ? v / top : 0));
  const first = speed.findIndex((v) => v >= 0.85), last = speed.length - 1 - [...speed].reverse().findIndex((v) => v >= 0.85);
  let turn = 0, flips = 0, dir = 0;
  for (let i = 1; i < N; i++) {
    let da = Math.atan2(-(pts[i][1] - cy), pts[i][0] - cx) - Math.atan2(-(pts[i - 1][1] - cy), pts[i - 1][0] - cx); // y up: clockwise as seen is positive
    da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
    turn += da / (2 * Math.PI);
  }
  // its long way: the direction it moves in most, and how often it turns back along it
  let xx = 0, yy = 0, xy = 0;
  for (const p of pts) ((xx += (p[0] - cx) ** 2), (yy += (p[1] - cy) ** 2), (xy += (p[0] - cx) * (p[1] - cy)));
  const ang = 0.5 * Math.atan2(2 * xy, xx - yy), ax = [Math.cos(ang), Math.sin(ang)];
  const half = xx + yy, root = Math.sqrt(Math.max(0, (half * half) / 4 - (xx * yy - xy * xy))), round = half > 0 ? (half / 2 - root) / (half / 2 + root) : 0;
  const along = pts.map((p) => (p[0] - cx) * ax[0] + (p[1] - cy) * ax[1]);
  const turns = [];
  for (let i = 1; i < N; i++) {
    const d = along[i] - along[i - 1];
    if (Math.abs(d) < extent * 0.01) continue;
    if (dir && Math.sign(d) !== dir) ((flips += 1), turns.push(i * dt));
    dir = Math.sign(d);
  }
  const beats = turns.slice(1).map((t, i) => (t - turns[i]) * 2); // there and back is one beat
  const rough = raw.slice(1).reduce((a, v, i) => a + Math.abs(v - raw[i]), 0) / Math.max(1e-9, raw.reduce((a, v) => a + v, 0));
  const kind = still ? 'hold' : Math.abs(turn) >= 0.7 && round > 0.12 ? 'circle' : flips >= 2 ? 'wave' : 'stroke';
  return {
    seconds, extent, kind, turn,
    path: pts.map((p) => [(p[0] - cx) / (extent || 1), (p[1] - cy) / (extent || 1)].map((v) => Math.round(v * 1000) / 1000)),
    speed: speed.map((v) => Math.round(v * 1000) / 1000),
    rise: still ? null : first * dt, fall: still ? null : (speed.length - 1 - last) * dt,
    tempo: kind === 'circle' ? seconds / Math.abs(turn) : beats.length ? median(beats) : null,
    smooth: Math.max(0, Math.min(1, 1 - rough * 1.2)),
    grip: pts.map((p) => Math.round(p[2] * 100) / 100),
  };
}

// What a library of patterns teaches: how long a natural start and stop take, and the beat things are done to.
// Movements that are held still teach nothing about starting and stopping, and are left out of those two.
export function learn(patterns) {
  const moving = patterns.filter((p) => p && p.kind !== 'hold');
  const kinds = {};
  for (const p of patterns) if (p) kinds[p.kind] = (kinds[p.kind] || 0) + 1;
  return {
    count: patterns.filter(Boolean).length, kinds,
    rise: median(moving.map((p) => p.rise).filter((v) => v !== null)), fall: median(moving.map((p) => p.fall).filter((v) => v !== null)),
    tempo: median(moving.map((p) => p.tempo).filter((v) => v !== null)),
    smooth: moving.length ? moving.reduce((a, p) => a + p.smooth, 0) / moving.length : null,
  };
}

// ---- a pack: the library as one file, for the Data Vault or another device ----
export function pack(items, made = new Date().toISOString()) {
  return { format: PACK, version: 1, made, about: 'Short hand movements kept as learning material: each a vrg-hand-recording v1 and the pattern drawn from it.',
    moves: items.map((m) => ({ id: m.id, name: m.name, at: m.at, pattern: m.pattern, recording: m.recording })) };
}
// A file's contents → the recordings in it (one recording, or a pack of them). Throws with the reason when it is neither.
export function unpack(doc) {
  if (doc && doc.format === PACK) {
    if (doc.version !== 1) throw new Error(`a ${PACK} of a version this page does not know`);
    if (!Array.isArray(doc.moves)) throw new Error('a pack with no moves');
    return doc.moves.map((m) => ({ name: typeof m.name === 'string' ? m.name.slice(0, 60) : '', recording: m.recording }));
  }
  if (doc && doc.format === RECORDING) return [{ name: '', recording: doc }];
  throw new Error(`neither a ${RECORDING} nor a ${PACK} file`);
}
