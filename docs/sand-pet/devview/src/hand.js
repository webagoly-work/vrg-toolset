// The hand: the viewer's own hand, seen by a camera of the device, brought into the pet's room.
// Tracking is our Kézjel pipeline (Mobile/web/kezjel/hands.js, WP M76): MediaPipe's Hand Landmarker, 21 points a hand.
// This file adds what the room needs: reading a hand's 21 points as a gesture (open, hold, a turning fingertip), and
// running a camera through the tracker. The picture is used in this page only, frame by frame, and is never stored or sent.
//
// Landmarks are MediaPipe's: 0 wrist; 4, 8, 12, 16, 20 the tips of thumb, index, middle, ring, little finger;
// 5, 9, 13, 17 the knuckles. Image points are [x, y, z] with x and y from 0 to 1 across the picture, y downward.

export const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// One hand, read. pts: its 21 image points. world: the same 21 points in metres about the hand's own middle (MediaPipe's
// "world landmarks"); the hand's shape is read from these, because they do not flatten when fingers point at the camera.
// Without them the picture's own points are used. aspect: the picture's width over its height.
//   palm    the middle of the palm, in the picture     size    the palm's length in the picture (its distance, in effect)
//   curl    0 an open hand … 1 a fist                  pinch   0 apart … 1 thumb tip on index tip
//   hold    it is gripping: a fist or a pinch          open    it is plainly open     point   one finger out
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] || 0) - (b[2] || 0));
export function read(pts, aspect = 4 / 3, world = null) {
  const flat = pts.map((q) => [q[0] * aspect, q[1], 0]);
  // the picture's size of the hand: the longest of three palm lengths, so a palm seen end-on still has one
  const size = Math.max(d3(flat[0], flat[9]), d3(flat[5], flat[17]) * 1.6, d3(flat[0], flat[5]));
  if (!(size > 1e-4)) return null;
  const w = world || flat, unit = d3(w[0], w[9]);
  if (!(unit > 1e-5)) return null;
  const palm = [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + pts[i][0] / 5, a[1] + pts[i][1] / 5], [0, 0]);
  const far = [8, 12, 16, 20].reduce((a, i) => a + d3(w[i], w[0]) / unit / 4, 0); // open about 1.9, a fist about 0.9
  const curl = Math.max(0, Math.min(1, (1.75 - far) / 0.75));
  const pinch = Math.max(0, Math.min(1, (0.62 - d3(w[4], w[8]) / unit) / 0.42));
  const index = d3(w[8], w[0]) / unit; // a pointing finger is no grip, however the others are curled
  return { palm, size, curl, pinch, hold: (curl > 0.72 && index < 1.4) || pinch > 0.78, open: curl < 0.3 && pinch < 0.4, point: index > 1.6 && curl > 0.45, tip: [pts[8][0], pts[8][1]] };
}

// A fingertip going round: fed one point at a time, it reports how fast the point is circling its own recent middle,
// in turns of angle a second (radians a second, positive one way, negative the other). A point that only wanders, or
// goes back and forth, reads near nothing.
export function swirl() {
  const seen = []; // { t, x, y }
  let rate = 0;
  return {
    get rate() { return rate; },
    reset() { seen.length = 0; rate = 0; },
    add(t, x, y) {
      seen.push({ t, x, y });
      while (seen.length && t - seen[0].t > 1.5) seen.shift();
      if (seen.length < 6) return (rate = 0);
      const cx = seen.reduce((a, s) => a + s.x, 0) / seen.length, cy = seen.reduce((a, s) => a + s.y, 0) / seen.length;
      // a circle is as wide as it is tall; a stroke to and fro is a line: its narrow way is far smaller than its long way
      let xx = 0, yy = 0, xy = 0;
      for (const q of seen) ((xx += (q.x - cx) ** 2), (yy += (q.y - cy) ** 2), (xy += (q.x - cx) * (q.y - cy)));
      const tr = xx + yy, det = xx * yy - xy * xy, root = Math.sqrt(Math.max(0, tr * tr / 4 - det));
      const round = tr > 0 ? (tr / 2 - root) / (tr / 2 + root) : 0;
      let turned = 0, radius = 0;
      for (let i = 1; i < seen.length; i++) {
        const a = Math.atan2(seen[i - 1].y - cy, seen[i - 1].x - cx), b = Math.atan2(seen[i].y - cy, seen[i].x - cx);
        let da = b - a;
        da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
        turned += da;
        radius += Math.hypot(seen[i].x - cx, seen[i].y - cy) / (seen.length - 1);
      }
      const span = seen[seen.length - 1].t - seen[0].t;
      // a circle keeps one direction: at least two fifths of a turn inside the window, on a circle of some size
      const now = span > 0.35 && round > 0.10 && Math.abs(turned) > 2.6 && radius > 0.012 ? turned / span : 0;
      rate += (now - rate) * 0.35;
      return rate;
    },
  };
}

// Where the tracker is: the site's own Kézjel page when this view is published beside it (its MediaPipe files are then
// the site's own, and nothing is fetched from elsewhere); otherwise the copy shipped with this view, which takes
// MediaPipe from its public addresses (cdn.jsdelivr.net and storage.googleapis.com).
const PLACES = ['../mobile/kezjel/hands.js', './kezjel/hands.js'];
let pipeline = null;
function kezjel() {
  return pipeline || (pipeline = (async () => {
    for (const src of PLACES) {
      const url = new URL(src, import.meta.url).href;
      try {
        const r = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
        if (!r.ok) continue;
      } catch (e) { continue; }
      delete window.KezjelHands;
      await new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = url; // the pipeline finds its mp/ folder beside its own address
        s.onload = ok;
        s.onerror = () => no(new Error('the hand tracker did not load'));
        document.head.appendChild(s);
      });
      if (window.KezjelHands) return { H: window.KezjelHands, own: await window.KezjelHands.local };
    }
    throw new Error('the hand tracker is not on this site');
  })().catch((e) => { pipeline = null; throw e; }));
}

// Start a camera and track one hand in it.
//   facing    'user' (the screen's side) or 'environment' (the far side)
//   onHand({ pts, world, aspect, mirrored } | null)   every tracked frame: 21 image points, or null when no hand is seen
//   onState(text)   what it is doing, in words
// Returns { stop(), video, facing, own } once the camera runs. Throws when there is no camera, no leave, or no tracker.
export async function watch({ facing = 'user', onHand, onState = () => {} }) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('this browser gives pages no camera');
  onState('asking for the camera');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } } });
  const video = document.createElement('video');
  video.playsInline = true;
  video.muted = true;
  video.srcObject = stream;
  let on = true, inst = null;
  const stop = () => {
    on = false;
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    if (inst && inst.close) try { inst.close(); } catch (e) { /* already gone */ }
  };
  try {
    await video.play();
    onState('loading the hand tracker');
    const { H, own } = await kezjel();
    const made = await H.tracker('hl', { numHands: 1 });
    inst = made.inst;
    if (!on) return (stop(), null);
    const got = stream.getVideoTracks()[0].getSettings().facingMode;
    const mirrored = (got || facing) !== 'environment'; // a camera on the screen's side shows a mirror picture
    onState(`watching${made.fellBack ? ' (on the processor)' : ''}`);
    let last = -1;
    const tick = () => {
      if (!on) return;
      if (video.readyState >= 2 && video.currentTime !== last) {
        last = video.currentTime;
        let hand = null;
        try { hand = H.hands(H.detect(inst, 'hl', video, performance.now()))[0]; } catch (e) { /* a frame it could not read */ }
        onHand(hand ? { pts: hand.image, world: hand.world, aspect: video.videoWidth / Math.max(1, video.videoHeight), mirrored } : null);
      }
      (video.requestVideoFrameCallback ? video.requestVideoFrameCallback.bind(video) : requestAnimationFrame)(tick);
    };
    tick();
    return { stop, video, facing: got || facing, own };
  } catch (e) {
    stop();
    throw e;
  }
}

// A film of a hand, run through the same tracker from its start to its end (at most `most` seconds of it).
// onHand({ pts, world } | null, tMs) for every frame read. Resolves with the number of frames read.
export async function track(file, onHand, { most = 8, onState = () => {} } = {}) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.src = URL.createObjectURL(file);
  let inst = null;
  try {
    await new Promise((ok, no) => { video.onloadeddata = ok; video.onerror = () => no(new Error('the film could not be read')); });
    onState('loading the hand tracker');
    const { H } = await kezjel();
    inst = (await H.tracker('hl', { numHands: 1 })).inst;
    const step = 1 / 30, end = Math.min(most, video.duration || most);
    let n = 0;
    for (let t = 0; t <= end; t += step) { // frame by frame, so a slow device reads the film as well as a fast one
      await new Promise((ok) => { video.onseeked = ok; video.currentTime = t; });
      let hand = null;
      try { hand = H.hands(H.detect(inst, 'hl', video, t * 1000))[0]; } catch (e) { /* a frame it could not read */ }
      onHand(hand ? { pts: hand.image, world: hand.world, aspect: video.videoWidth / Math.max(1, video.videoHeight) } : null, t * 1000);
      n += 1;
    }
    return n;
  } finally {
    if (inst && inst.close) try { inst.close(); } catch (e) { /* already gone */ }
    URL.revokeObjectURL(video.src);
  }
}
