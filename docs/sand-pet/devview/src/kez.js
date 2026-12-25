// Kéz: the hand's own view. The hand's node map (its 21 points and the bones between them) drawn large and always in
// the middle of the screen, whatever part of the camera's picture the hand is in, with moving drawings round it that
// show what the hand is doing. It is a view of its own, apart from the pet's room.
// Effects are a list: each is a function drawn every frame with the hand's state, so new ones can be added
// (addEffect) without touching the rest.
import { read, BONES } from './hand.js';
import { scan as scanHand, refuse as refuseScan, widths, merge, facing, PALM } from './scan.js';

const TIPS = [4, 8, 12, 16, 20], NAMES = { 0: 'wrist', 4: 'thumb', 8: 'index', 12: 'middle', 16: 'ring', 20: 'little' };

// The 21 picture points laid out for a screen of w by h: the palm's middle at the screen's middle, the hand one size
// (its palm three tenths of the shorter side), shrunk only if it would not fit. mirrored: a camera on the screen's side.
// palmAway: drawn as its owner sees it, the back of the hand toward the viewer: what is nearer the camera is farther.
// Returns { pts: [[x, y, depth]×21], scale, r } or null. depth: + nearer the viewer, in palm lengths.
export function layout(hand, w, h, { palmAway = false } = {}) {
  if (!hand || !hand.pts) return null;
  const asp = hand.aspect || 4 / 3, r = read(hand.pts, asp, hand.world || null);
  if (!r) return null;
  const flip = hand.mirrored ? -1 : 1, side = Math.min(w, h);
  const rel = hand.pts.map((p) => [(p[0] - r.palm[0]) * asp * flip, p[1] - r.palm[1], -(p[2] || 0) * asp * (palmAway ? -1 : 1)]);
  const reach = Math.max(...rel.map((p) => Math.abs(p[0]) / (w / 2 - 28)), ...rel.map((p) => Math.abs(p[1]) / (h / 2 - 28)), 1e-9);
  const scale = Math.min((side * 0.3) / r.size, 1 / reach); // pixels to one picture height
  return { pts: rel.map((p) => [w / 2 + p[0] * scale, h / 2 + p[1] * scale, p[2] / r.size]), scale, r };
}

// root: the element to draw in. Returns { show(on), feed(hand | null, tMs), addEffect(fn), palmAway, state }.
export function kezView(root) {
  const box = document.createElement('div');
  box.className = 'kez';
  box.hidden = true;
  box.innerHTML = '<canvas></canvas><p class="kez-said" role="status"></p><div class="kez-tools"><button type="button" id="kez-scan">Scan hand</button><button type="button" id="kez-skin" aria-pressed="false" disabled>Skin</button><button type="button" id="kez-save" disabled>Save scan</button><button type="button" id="kez-load">Load scan</button><input type="file" id="kez-file" accept=".json,application/json" hidden><span class="kez-note" role="status"></span></div>';
  root.appendChild(box);
  const canvas = box.firstChild, said = box.querySelector('.kez-said'), note = box.querySelector('.kez-note'), g = canvas.getContext('2d');
  const under = document.createElement('canvas'), ug = under.getContext('2d'); // the skin is drawn here first, then laid under the map
  let theScan = null, skin = false, grab = null, onScan = () => {}, counting = 0;
  let run = null; // a scan in progress: { views, step, steady, since, why }
  let on = false, raf = 0, hand = null, seenAt = -1e9, palmAway = false, lay = null, spin = 0, last = null, speed = [0, 0], turn = 0, clock = 0;
  const trails = TIPS.map(() => []); // each fingertip's last places, in the map
  const ACC = '126, 211, 223', INK = '233, 231, 226';

  // ---- the effects: each (g, s) with s = { lay, r, t, dt, w, h, speed: [x, y] of the hand in the picture, turn, trails } ----
  const effects = [
    // the air: specks that drift past the other way when the hand moves, so that a hand held in the middle still travels
    (() => {
      const specks = Array.from({ length: 70 }, (_, i) => [((i * 0.618) % 1), ((i * 0.379) % 1), 0.4 + ((i * 0.731) % 1) * 0.6]);
      return (g, s) => {
        for (const p of specks) {
          p[0] = (p[0] - s.speed[0] * s.dt * 0.9 * p[2] + 1) % 1;
          p[1] = (p[1] - s.speed[1] * s.dt * 0.9 * p[2] + 1) % 1;
          const v = Math.hypot(s.speed[0], s.speed[1]);
          g.strokeStyle = `rgba(${INK}, ${0.10 + Math.min(0.5, v * 0.6) * p[2]})`;
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(p[0] * s.w, p[1] * s.h);
          g.lineTo(p[0] * s.w + s.speed[0] * 26 * p[2] + 0.6, p[1] * s.h + s.speed[1] * 26 * p[2]);
          g.stroke();
        }
      };
    })(),
    // three arcs going round the palm; a circling finger takes them with it, the way it goes
    (g, s) => {
      turn += (0.5 + s.turn * 0.35) * s.dt;
      const c = s.lay.pts[9].map((v, i) => (v + s.lay.pts[0][i]) / 2), rad = s.lay.scale * s.r.size * (1.55 - 0.45 * s.r.curl);
      g.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) {
        const a = turn * (k % 2 ? -1 : 1) * (1 + k * 0.3) + k * 2.1;
        g.strokeStyle = `rgba(${ACC}, ${0.22 + 0.12 * k})`;
        g.beginPath();
        g.arc(c[0], c[1], rad + k * 14, a, a + 1.1 + Math.min(1.6, Math.abs(s.turn) * 0.3));
        g.stroke();
      }
    },
    // each fingertip leaves a fading line where it has been
    (g, s) => {
      TIPS.forEach((tip, k) => {
        const tr = s.trails[k];
        for (let i = 1; i < tr.length; i++) {
          g.strokeStyle = `rgba(${ACC}, ${(i / tr.length) * 0.5})`;
          g.lineWidth = 1 + (i / tr.length) * 3;
          g.beginPath();
          g.moveTo(tr[i - 1][0], tr[i - 1][1]);
          g.lineTo(tr[i][0], tr[i][1]);
          g.stroke();
        }
      });
    },
    // thumb and index coming together: a line between them that brightens, and a spark when they meet
    (g, s) => {
      if (s.r.pinch < 0.08) return;
      const a = s.lay.pts[4], b = s.lay.pts[8];
      g.strokeStyle = `rgba(${INK}, ${0.15 + 0.7 * s.r.pinch})`;
      g.lineWidth = 1 + 2 * s.r.pinch;
      g.setLineDash([4, 6 * (1 - s.r.pinch) + 0.01]);
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.stroke();
      g.setLineDash([]);
      if (s.r.pinch > 0.78) for (let k = 0; k < 8; k++) {
        const an = k * 0.785 + s.t * 3, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], len = 10 + 8 * Math.sin(s.t * 9 + k);
        g.beginPath();
        g.moveTo(m[0] + Math.cos(an) * 6, m[1] + Math.sin(an) * 6);
        g.lineTo(m[0] + Math.cos(an) * (6 + len), m[1] + Math.sin(an) * (6 + len));
        g.stroke();
      }
    },
  ];

  function draw(now) {
    raf = on ? requestAnimationFrame(draw) : 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = box.clientWidth, h = box.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) ((canvas.width = Math.round(w * dpr)), (canvas.height = Math.round(h * dpr)));
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    const t = now / 1000, dt = Math.min(0.05, Math.max(0, t - clock));
    clock = t;
    const fresh = hand && now - seenAt < 600;
    lay = fresh ? layout(hand, w, h, { palmAway }) : null;
    if (!lay) {
      said.textContent = hand === null && seenAt < 0 ? 'Turn Hand on, and hold a hand up to the camera.' : 'No hand in the picture.';
      trails.forEach((tr) => (tr.length = 0));
      speed = [0, 0];
      return;
    }
    said.textContent = `${lay.r.pinch > 0.78 && lay.r.curl < 0.6 ? 'pinch' : lay.r.hold ? 'grip' : lay.r.point ? 'pointing' : lay.r.open ? 'open' : 'half closed'} · pinch ${Math.round(lay.r.pinch * 100)}% · curl ${Math.round(lay.r.curl * 100)}%${palmAway ? ' · palm away' : ''}`;
    TIPS.forEach((tip, k) => { trails[k].push([lay.pts[tip][0], lay.pts[tip][1]]); if (trails[k].length > 16) trails[k].shift(); });
    const s = { lay, r: lay.r, t, dt, w, h, speed, turn: spin, trails };
    g.lineCap = 'round';
    for (const fx of effects) { g.save(); try { fx(g, s); } catch (e) { /* one effect failing must not take the map with it */ } g.restore(); }
    // the second level: the hand's skin, as thick as the scan measured each finger, in the pose the hand has now
    if (skin && theScan) {
      const face = facing(hand.world || null); // an oval finger is as wide as it looks from here: flat on, or edge-on
      const palmPx = lay.scale * lay.r.size, wide = widths(theScan, palmPx, face ? face.flat : 1);
      if (under.width !== canvas.width || under.height !== canvas.height) ((under.width = canvas.width), (under.height = canvas.height));
      const body = (grow) => { // the whole hand as one shape: every bone a round-ended stroke of its own width, the palm filled
        ug.lineCap = ug.lineJoin = 'round';
        ug.beginPath();
        PALM.forEach((i, k) => (k ? ug.lineTo(lay.pts[i][0], lay.pts[i][1]) : ug.moveTo(lay.pts[i][0], lay.pts[i][1])));
        ug.closePath();
        ug.fill();
        ug.lineWidth = wide[0] * 0.9 + grow;
        ug.stroke();
        BONES.forEach(([i, j], b) => { ug.lineWidth = wide[b] + grow; ug.beginPath(); ug.moveTo(lay.pts[i][0], lay.pts[i][1]); ug.lineTo(lay.pts[j][0], lay.pts[j][1]); ug.stroke(); });
      };
      ug.setTransform(dpr, 0, 0, dpr, 0, 0);
      ug.globalCompositeOperation = 'source-over';
      ug.clearRect(0, 0, w, h);
      ug.fillStyle = ug.strokeStyle = `rgba(${ACC}, 0.9)`;
      body(3.5); // a little larger …
      ug.globalCompositeOperation = 'destination-out';
      ug.fillStyle = ug.strokeStyle = '#000';
      body(0); // … with the hand itself cut out: what is left is its border
      ug.globalCompositeOperation = 'source-over';
      ug.fillStyle = ug.strokeStyle = `rgba(${ACC}, 0.10)`;
      body(0); // and a breath of colour inside it
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(under, 0, 0);
      g.restore();
    }
    if (counting > 0) { // a scan is coming: the count, large, behind the hand
      g.fillStyle = `rgba(${INK}, 0.22)`;
      g.font = '600 120px "Barlow Condensed", "VK Barlow Condensed", sans-serif';
      g.textAlign = 'center';
      g.fillText('·'.repeat(1 + Math.floor((0.8 - counting) / 0.27)), w / 2, h / 2);
      g.textAlign = 'left';
    }
    // the map itself: bones, then nodes (the nearer the larger), tips named, every node numbered
    g.strokeStyle = `rgba(${ACC}, 0.85)`;
    g.lineWidth = 2;
    for (const [i, j] of BONES) { g.beginPath(); g.moveTo(lay.pts[i][0], lay.pts[i][1]); g.lineTo(lay.pts[j][0], lay.pts[j][1]); g.stroke(); }
    g.font = '10px "JetBrains Mono", "VK JetBrains Mono", ui-monospace, monospace';
    g.textBaseline = 'middle';
    lay.pts.forEach((p, i) => {
      const rad = Math.max(3, Math.min(11, (TIPS.includes(i) ? 6.5 : 5) * (1 + p[2] * 0.5)));
      g.fillStyle = lay.r.hold ? `rgb(${INK})` : `rgb(${ACC})`;
      g.beginPath();
      g.arc(p[0], p[1], rad, 0, 6.2832);
      g.fill();
      g.fillStyle = '#000';
      g.beginPath();
      g.arc(p[0], p[1], rad * 0.45, 0, 6.2832);
      g.fill();
      g.fillStyle = `rgba(${INK}, ${NAMES[i] ? 0.95 : 0.5})`;
      // its number (and its name, for the wrist and the tips), set outward from the palm so that the words do not lie on the hand
      const mid = lay.pts[9], dx = p[0] - mid[0], dy = p[1] - mid[1], far = Math.hypot(dx, dy) || 1, word = NAMES[i] ? `${i} ${NAMES[i]}` : String(i);
      g.textAlign = dx < -far * 0.3 ? 'right' : dx > far * 0.3 ? 'left' : 'center';
      g.fillText(word, p[0] + (dx / far) * (rad + 8), p[1] + (dy / far) * (rad + 9) + (i === 9 ? -rad - 8 : 0));
    });
  }
  // ---- the scan: its buttons ----
  const skinBtn = box.querySelector('#kez-skin'), saveBtn = box.querySelector('#kez-save'), fileIn = box.querySelector('#kez-file');
  const setScan = (doc, tell = true) => {
    const no = doc ? refuseScan(doc) : null;
    if (no) return (note.textContent = `Not taken: ${no}.`), false;
    theScan = doc;
    skinBtn.disabled = saveBtn.disabled = !doc;
    setSkin(!!doc);
    if (tell) onScan(doc);
    return true;
  };
  const setSkin = (v) => { skin = !!v && !!theScan; skinBtn.setAttribute('aria-pressed', String(skin)); };
  // one picture and the hand in it, measured. Returns the scan, or throws with the reason.
  function measure(picture, h) {
    if (!picture) throw new Error('there is no camera picture: turn Hand on');
    if (!h) throw new Error('no hand in the picture');
    const out = scanHand(picture.data, picture.width, picture.height, h.pts, h.world || null, { mirrored: h.mirrored !== false });
    if (out.refused) throw new Error(out.refused);
    return out.scan;
  }
  // The scan, in three views, each taken by itself when the hand shows that side, open and still:
  // one flat side, the other flat side, then edge-on. A view that cannot be had is passed over; one view is enough.
  const STEPS = [
    { want: (f, v) => f.view === 'a' || f.view === 'b', say: 'Step 1 of 3: hold your open hand flat to the camera, fingers apart.' },
    { want: (f, v) => (f.view === 'a' || f.view === 'b') && !v[f.view], say: 'Step 2 of 3: now turn it round and show its other side, flat.' },
    { want: (f, v) => f.view === 'edge', say: 'Step 3 of 3: now edge-on, the thumb toward the camera.' },
  ];
  const scanBtn = box.querySelector('#kez-scan');
  // one picture taken in as a view of the running scan. Returns the view it was ('a', 'b', 'edge'), or throws with the reason.
  function addView(picture, h) {
    const doc = measure(picture, h);
    if (!doc.view) throw new Error('the hand is turned halfway: show it flat, or edge-on');
    (run || (run = { views: {}, step: 0, steady: 0, since: performance.now(), why: '' })).views[doc.view] = doc;
    return doc.view;
  }
  function finishScan() {
    const views = run ? run.views : {}, n = Object.keys(views).length;
    run = null;
    counting = 0;
    scanBtn.textContent = 'Scan hand';
    if (!n) return (note.textContent = 'No scan: no view could be measured.'), null;
    const doc = merge(views);
    setScan(doc);
    note.textContent = `Scanned from ${n} ${n === 1 ? 'side' : 'sides'}: width ${doc.measured.width ? 'measured' : 'estimated'}, thickness ${doc.measured.thickness ? 'measured' : 'estimated'}` + (doc.agree !== null ? `; the two flat sides agree to ${Math.round(doc.agree * 100)}% of a palm length.` : '.');
    return doc;
  }
  // every tracked frame while a scan runs: is the wanted side showing, open and still? Then it is taken.
  function scanStep(h, r, tMs) {
    const now = performance.now(), step = STEPS[run.step], f = h && facing(h.world || null), still = Math.hypot(speed[0], speed[1]) < 0.25;
    if (now - run.since > 25000) { run.step += 1; run.steady = 0; run.since = now; if (run.step >= STEPS.length) return finishScan(); } // this side could not be had: on to the next
    else if (f && r && r.open && still && step.want(f, run.views)) {
      run.steady += Math.min(0.2, (tMs - (run.last || tMs)) / 1000);
      if (run.steady >= 0.8) {
        try { addView(grab(), h); run.step += 1; run.since = now; run.why = ''; if (run.step >= STEPS.length) return finishScan(); }
        catch (e) { run.why = e.message; }
        run.steady = 0;
      }
    } else run.steady = 0;
    run.last = tMs;
    counting = run.steady > 0 ? 0.8 - run.steady + 0.01 : 0;
    note.textContent = STEPS[run.step].say + (run.steady > 0 ? ' Hold still.' : run.why ? ` (${run.why}.)` : '') + ` ${Object.keys(run.views).length} taken.`;
  }
  scanBtn.addEventListener('click', () => {
    if (run) return finishScan(); // pressed again: stop, and keep the sides taken so far
    if (!grab || !grab()) return (note.textContent = 'Turn Hand on first: the scan is made from the camera’s picture.');
    run = { views: {}, step: 0, steady: 0, since: performance.now(), why: '' };
    scanBtn.textContent = 'Finish scan';
    note.textContent = STEPS[0].say;
  });
  skinBtn.addEventListener('click', () => setSkin(!skin));
  saveBtn.addEventListener('click', () => {
    if (!theScan) return;
    const a = document.createElement('a');
    a.download = `hand-scan-${theScan.at.slice(0, 10)}.json`;
    a.href = URL.createObjectURL(new Blob([JSON.stringify(theScan)], { type: 'application/json' }));
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  box.querySelector('#kez-load').addEventListener('click', () => fileIn.click());
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0];
    fileIn.value = '';
    if (!f) return;
    try { if (setScan(JSON.parse(await f.text()))) note.textContent = 'Scan loaded.'; } catch (e) { note.textContent = 'Not taken: the file is not JSON.'; }
  });
  return {
    // the scan: set or read (null: none); skin: the second level on or off; grab: () => ImageData of the camera's picture now
    get scan() { return theScan; },
    setScan, measure, addView, finishScan,
    get scanning() { return run ? { step: run.step, views: Object.keys(run.views) } : null; },
    get skin() { return skin; },
    setSkin,
    set grab(fn) { grab = fn; },
    set onScan(fn) { onScan = fn; },
    get on() { return on; },
    get palmAway() { return palmAway; },
    set palmAway(v) { palmAway = !!v; },
    get state() { return { on, palmAway, effects: effects.length, pts: lay ? lay.pts.map((p) => [...p]) : null, said: said.textContent, note: note.textContent, skin, scanned: !!theScan, sides: theScan && theScan.views ? Object.keys(theScan.views) : theScan ? ['one'] : [], size: [box.clientWidth, box.clientHeight] }; },
    show(v) {
      on = !!v;
      box.hidden = !on;
      if (on && !raf) raf = requestAnimationFrame(draw);
    },
    // every tracked frame: the hand as the camera gave it, or null. turn: how fast a fingertip circles (signed).
    feed(h, tMs, turnRate = 0) {
      if (h && h.pts) {
        const r = read(h.pts, h.aspect || 4 / 3, h.world || null);
        if (r && last && tMs > last.t) {
          const k = 1000 / (tMs - last.t), flip = h.mirrored ? -1 : 1;
          speed = [speed[0] * 0.7 + (r.palm[0] - last.p[0]) * flip * k * 0.3, speed[1] * 0.7 + (r.palm[1] - last.p[1]) * k * 0.3];
        }
        last = r ? { t: tMs, p: r.palm } : null;
        hand = h;
        seenAt = performance.now();
        spin = turnRate;
        if (run && grab) scanStep(h, r, tMs);
      } else { hand = null; last = null; seenAt = Math.max(seenAt, 0); }
    },
    // fn(g, s): a 2D drawing context and the hand's state this frame; drawn under the map
    addEffect(fn) { effects.push(fn); return effects.length; },
    stop() { on = false; cancelAnimationFrame(raf); box.remove(); },
  };
}
