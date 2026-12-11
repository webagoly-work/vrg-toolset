#!/usr/bin/env node
// Kézjel (WP M76): writes fixtures/hands-v1.json (vrg-hand-fixture v1), the scenarios both engines must
// replay to the same result. Synthetic cases come from synth.js; a real recording made on the phone with
// the lab page can be added with:   node build-fixture.js --add <recording.json> --name <id> --expect "<events>" --move <dir>
// (the expectation is written by hand, after checking the recording does what its name says).
'use strict';
const fs = require('fs');
const path = require('path');
const { hand, frame, POSES } = require('./synth');

const OUT = path.join(__dirname, 'fixtures', 'hands-v1.json');
const DT = 33;   // 30 fps

/** A run of frames: segments of [ms, poseOpts or null, (k) => extra opts]. */
function run(segments) {
  const frames = []; let t = 1000;
  for (const [ms, base, fn] of segments) {
    const n = Math.round(ms / DT);
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? i / (n - 1) : 1;
      if (base == null) frames.push({ t, none: true });
      else frames.push(frame(t, hand(Object.assign({}, base, fn ? fn(k) : {})), base.score || 0.95));
      t += DT;
    }
  }
  return frames;
}
const at = (x, y, z) => ({ pos: [x, y, z] });
const P = POSES;
const HOME = [0, 0.05, 0.38];

const cases = [];
const add = (name, note, frames, events, move) => cases.push({ name, note, frames, expect: { events, move } });

for (const [k, pose] of [['open', 'OPEN'], ['point', 'POINT'], ['two', 'TWO'], ['fist', 'FIST']]) {
  add(`pose-${k}`, `${k} held still`, run([[600, P[k]]]), ['armed', `pose:${pose}`], 'none');
}
add('no-arm-low-score', 'a weak track never arms', run([[600, Object.assign({ score: 0.4 }, P.open)]]), [], 'none');
add('no-arm-blink', 'seen for 150 ms only', run([[150, P.point], [600, null]]), [], 'none');

add('point-move', 'POINT, hand moves to the image\'s right = the user\'s left: the cursor goes left',
  run([[400, P.point], [500, P.point, (k) => at(HOME[0] + 0.06 * k, HOME[1], HOME[2])]]), ['armed', 'pose:POINT'], 'left');
add('point-forward', 'POINT, hand pushed towards the phone: the cursor goes up',
  run([[400, P.point], [500, P.point, (k) => at(HOME[0], HOME[1], HOME[2] - 0.08 * k)]]), ['armed', 'pose:POINT'], 'up');
add('fist-move', 'FIST is the clutch: the hand moves, the cursor does not',
  run([[400, P.fist], [500, P.fist, (k) => at(HOME[0] + 0.08 * k, HOME[1], HOME[2])]]), ['armed', 'pose:FIST'], 'none');
add('open-still-move', 'OPEN moving slowly: no cursor, no swipe',
  run([[400, P.open], [1200, P.open, (k) => at(HOME[0] + 0.05 * k, HOME[1], HOME[2])]]), ['armed', 'pose:OPEN'], 'none');

add('click', 'POINT → short PINCH → POINT = one left click',
  run([[400, P.point], [180, P.pinch], [300, P.point]]),
  ['armed', 'pose:POINT', 'pose:PINCH', 'pose:POINT', 'click:L'], 'none');
add('click-relaxed', 'a pinch from a relaxed open hand, back to open = a left click',
  run([[400, P.open], [180, P.pinchRelaxed], [300, P.open]]),
  ['armed', 'pose:OPEN', 'pose:PINCH', 'pose:OPEN', 'click:L'], 'none');
add('drag', 'POINT → PINCH held and moved → release = press, drag, release',
  run([[400, P.point], [200, P.pinch], [500, P.pinch, (k) => at(HOME[0] - 0.06 * k, HOME[1], HOME[2])],
    [300, P.point, () => at(HOME[0] - 0.06, HOME[1], HOME[2])]]),
  ['armed', 'pose:POINT', 'pose:PINCH', 'down:L', 'pose:POINT', 'up:L'], 'right');
add('fist-no-rclick', 'a fist (thumb over the middle finger) is never a right click',
  run([[400, P.point], [500, P.fist], [300, P.point]]), ['armed', 'pose:POINT', 'pose:FIST', 'pose:POINT'], 'none');
add('rclick', 'POINT → middle pinch → POINT = one right click',
  run([[400, P.point], [180, P.pinch2], [300, P.point]]),
  ['armed', 'pose:POINT', 'pose:PINCH2', 'click:R', 'pose:POINT'], 'none');
add('scroll-up', 'TWO, pushed towards the phone = scroll up',
  run([[400, P.two], [600, P.two, (k) => at(HOME[0], HOME[1], HOME[2] - 0.1 * k)]]),
  ['armed', 'pose:TWO', 'wheel:+'], 'none');
add('scroll-down', 'TWO, pulled back = scroll down',
  run([[400, P.two], [600, P.two, (k) => at(HOME[0], HOME[1], HOME[2] + 0.1 * k)]]),
  ['armed', 'pose:TWO', 'wheel:-'], 'none');
add('swipe-right', 'OPEN, a quick sweep to the image\'s left (the user\'s right) = swipe right',
  run([[400, P.open], [130, P.open, (k) => at(HOME[0] - 0.09 * k, HOME[1], HOME[2])], [400, P.open, () => at(HOME[0] - 0.09, HOME[1], HOME[2])]]),
  ['armed', 'pose:OPEN', 'swipe:RIGHT'], 'none');
add('swipe-left', 'OPEN, a quick sweep to the user\'s left = swipe left',
  run([[400, P.open], [130, P.open, (k) => at(HOME[0] + 0.09 * k, HOME[1], HOME[2])], [400, P.open, () => at(HOME[0] + 0.09, HOME[1], HOME[2])]]),
  ['armed', 'pose:OPEN', 'swipe:LEFT'], 'none');
add('lost-while-drag', 'the hand leaves the frame mid-drag: the button is released, always',
  run([[400, P.point], [500, P.pinch], [500, null]]),
  ['armed', 'pose:POINT', 'pose:PINCH', 'down:L', 'up:L', 'lost'], 'none');
add('blink-keeps-drag', 'a 200 ms tracker drop-out mid-drag changes nothing',
  run([[400, P.point], [500, P.pinch], [200, null], [300, P.pinch], [200, P.point]]),
  ['armed', 'pose:POINT', 'pose:PINCH', 'down:L', 'pose:POINT', 'up:L'], 'none');

function main() {
  const args = process.argv.slice(2);
  let doc = { format: 'vrg-hand-fixture', version: 1, note: 'WP M76 Kézjel: replayed by Mobile/gesture/test.js and gesture-core\'s FixtureTest', cases: [] };
  const synthetic = cases.map((c) => Object.assign({ source: 'synth' }, c));
  if (args[0] === '--add') {
    const rec = JSON.parse(fs.readFileSync(args[1], 'utf8'));
    if (rec.format !== 'vrg-hand-recording' || rec.version !== 1) throw new Error('not a vrg-hand-recording v1');
    const opt = (k) => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : null; };
    doc = JSON.parse(fs.readFileSync(OUT, 'utf8'));
    doc.cases.push({ source: 'recording', name: opt('--name'), note: rec.meta && rec.meta.note || '', axes: rec.axes || null,
      frames: rec.frames, expect: { events: (opt('--expect') || '').split(/\s+/).filter(Boolean), move: opt('--move') || 'none' } });
  } else {
    let kept = [];
    if (fs.existsSync(OUT)) kept = JSON.parse(fs.readFileSync(OUT, 'utf8')).cases.filter((c) => c.source === 'recording');
    doc.cases = synthetic.concat(kept);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(doc) + '\n');
  console.log(`fixtures/hands-v1.json: ${doc.cases.length} cases`);
}
main();
