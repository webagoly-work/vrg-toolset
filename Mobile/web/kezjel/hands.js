// GENERATED copy of Mobile/gesture/tester/hands.js by Mobile/gesture/sync-web.js; edit the original.
// Kézjel hand pipeline (WP M76), shared by the Kézjel tester and the VRG Kamera teszter: MediaPipe tasks-vision from the
// site's own mp/ folder (Mobile/gesture/fetch-mp.js puts the pinned, hash-checked files there at deploy; the testers'
// service workers cache them) or, with no mp/ (a mailed copy, a bare local server), from the CDN; the hand trackers made
// from it; and a tracker's result turned into the hands the Kézjel engine (engine.js) reads. The tester inlines this
// file (sync-web.js); other pages load its generated copy mobile/kezjel/hands.js, so every page runs the same pipeline on
// the same files.
//   KezjelHands.local          Promise<boolean>: mp/ found and current (the URLs below then point into it)
//   KezjelHands.MP, .MODEL     tasks-vision's folder, the model URLs by mp.json id (hl, gr, face, ...)
//   KezjelHands.vision()       Promise<{ mod, files }>: the tasks-vision module and its WASM fileset, loaded once
//   KezjelHands.task(cls, options, delegate?)   any tasks-vision task, GPU first and the CPU when the GPU fails
//   KezjelHands.tracker(kind, { delegate, numHands })   'hl' Hand Landmarker or 'gr' Gesture Recognizer, VIDEO mode
//   KezjelHands.detect(inst, kind, video, t)   one frame through a tracker
//   KezjelHands.hands(result)  [hand, hand2]: { image: [[x,y,z]×21], world: [[x,y,z]×21], score, handed, gesture }
(function (root) {
  'use strict';
  const VERSION = '0.10.14';
  const GCS = 'https://storage.googleapis.com/mediapipe-models/';
  const H = {
    VERSION,
    MP: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`,
    MODEL: {
      hl: GCS + 'hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
      gr: GCS + 'gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
      face: GCS + 'face_landmarker/face_landmarker/float16/1/face_landmarker.task',
    },
  };
  // mp/ lies next to this file when it is loaded as one (mobile/kezjel/hands.js), else next to the page (the tester)
  const cur = typeof document !== 'undefined' && document.currentScript && document.currentScript.src;
  const here = cur || (typeof location !== 'undefined' ? location.href : '');
  H.base = /^https?:/.test(here) ? new URL('mp/', here).href : '';
  H.local = (async () => {
    if (!H.base) return false;
    try {
      const r = await fetch(H.base + 'mp.json', { cache: 'no-cache' });
      const doc = r.ok ? await r.json() : null;
      if (!doc || doc.format !== 'vrg-kezjel-mp' || doc.version !== 1 || doc.tasksVision !== VERSION) return false;
      H.MP = H.base + 'tasks-vision';
      for (const f of doc.files) if (f.id) H.MODEL[f.id] = H.base + f.path;
      return true;
    } catch (e) { return false; }
  })();
  let vis = null;
  H.vision = () => vis || (vis = (async () => {
    await H.local;
    const mod = await import(`${H.MP}/vision_bundle.mjs`);
    return { mod, files: await mod.FilesetResolver.forVisionTasks(`${H.MP}/wasm`) };
  })().catch((e) => { vis = null; throw e; }));
  H.task = async (cls, options, delegate) => {
    const v = await H.vision();
    const C = typeof cls === 'string' ? v.mod[cls] : cls;
    const d0 = delegate || 'GPU';
    const opt = (d) => Object.assign({}, options, { baseOptions: Object.assign({}, options.baseOptions, { delegate: d }) });
    try { return { inst: await C.createFromOptions(v.files, opt(d0)), fellBack: false }; }
    catch (e) { if (d0 !== 'GPU') throw e; return { inst: await C.createFromOptions(v.files, opt('CPU')), fellBack: true }; }
  };
  H.tracker = async (kind, o) => {
    await H.local;
    return H.task(kind === 'hl' ? 'HandLandmarker' : 'GestureRecognizer', {
      baseOptions: { modelAssetPath: H.MODEL[kind] }, runningMode: 'VIDEO', numHands: (o && o.numHands) || 1,
      minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 }, (o && o.delegate) || 'GPU');
  };
  H.detect = (inst, kind, video, t) => (kind === 'hl' ? inst.detectForVideo(video, t) : inst.recognizeForVideo(video, t));
  H.hands = (r) => {
    const n = r && r.landmarks ? r.landmarks.length : 0;
    const one = (i) => ({
      image: r.landmarks[i].map((p) => [p.x, p.y, p.z]), world: r.worldLandmarks[i].map((p) => [p.x, p.y, p.z]),
      score: r.handedness && r.handedness[i] && r.handedness[i][0] ? r.handedness[i][0].score : 1,
      handed: r.handedness && r.handedness[i] && r.handedness[i][0] ? r.handedness[i][0].categoryName : 'Right',
      gesture: r.gestures && r.gestures[i] && r.gestures[i][0] ? { name: r.gestures[i][0].categoryName, score: r.gestures[i][0].score } : null,
    });
    return [n ? one(0) : null, n > 1 ? one(1) : null];
  };
  root.KezjelHands = H;
})(typeof window !== 'undefined' ? window : globalThis);
