// ---- the page: which scene is shown, the change from one to the next on beats, the pointer, a dropped file.
// The address can set it up: #scene=ring&n=200000&turn=0&morph=cpu (the browser test uses this). morph=cpu works a
// change out on the processor every frame (the reference); without it the graphics card does it.
const HASH = new URLSearchParams(location.hash.slice(1)),
  BPM = 90,
  BEATS = [2, 4, 8, 16],
  $ = (id) => document.getElementById(id),
  stage = newPageStage().mount(),
  ST = {
    n: Math.max(100, Math.min(2000000, +HASH.get('n') || 60000)),
    scene: SCENES[HASH.get('scene')] && HASH.get('scene') !== 'loaded' ? HASH.get('scene') : 'house',
    beats: 4,
    turn: HASH.get('turn') !== '0',
    onCard: HASH.get('morph') !== 'cpu',
    assets: {},
    recipes: {}, // each scene's recipe as it stands now: the director's patches land here
    caches: {}, // and its clouds, node by node, so a patch works out again only what is downstream of it
    hist: newHistory(),
    gesture: 1,
    timed: false, // the scene on the stage follows the time, so it is worked out again every frame
    morph: null, // { M, t0, to }
    picked: -1,
    said: '',
    frames: 0,
    fps: 0,
    fpsAt: 0,
    lastTouch: 0,
    note: '',
  };
const sceneRecipe = (name) => (ST.recipes[name] = ST.recipes[name] || SCENES[name](ST.n));
function sceneCloud(name, t = 0) {
  ST.caches[name] = ST.caches[name] || newRecipeCache();
  return evaluate(sceneRecipe(name), t, { assets: ST.assets, cache: ST.caches[name] });
}
// the cloud as it is now: the scene at rest, or the change at this moment (worked out here, once, when it is asked for)
const beatNow = () => ((performance.now() - ST.morph.t0) / 60000) * BPM;
const cloudNow = (only) => (ST.morph ? ST.morph.M.atBeat(beatNow(), only) : stage.cloud);
function say() {
  const c = ST.morph ? null : stage.cloud,
    parts = ['<b>' + (ST.morph ? SCENE_NAMES[ST.scene] + ' → ' + SCENE_NAMES[ST.morph.to] : SCENE_NAMES[ST.scene]) + '</b>', stage.count().toLocaleString('en') + ' points', ST.fps + ' frames a second'];
  if (ST.picked >= 0 && c && ST.picked < c.n) {
    const P = c.columns.P.data,
      i = ST.picked;
    parts.push('point ' + i + ' at ' + [0, 1, 2].map((k) => P[i * 3 + k].toFixed(3)).join(', '));
  }
  if (ST.note) parts.push(ST.note);
  const text = parts.join(' · ');
  if (text !== ST.said) $('say').innerHTML = ST.said = text;
}
function pressed() {
  for (const b of $('scenes').querySelectorAll('button')) {
    b.setAttribute('aria-pressed', String(b.dataset.scene === (ST.morph ? ST.morph.to : ST.scene)));
    if (b.dataset.scene === 'loaded') b.disabled = !ST.assets.loaded;
  }
  $('turn').setAttribute('aria-pressed', String(ST.turn));
  const p = lookParams(stage.look);
  $('glow').setAttribute('aria-pressed', String(p.glow));
  $('shimmer').setAttribute('aria-pressed', String(p.shimmer > 0));
  $('beats').textContent = ST.beats + ' beats';
  $('undo').disabled = !histPeek(ST.hist, 'undo');
  $('redo').disabled = !histPeek(ST.hist, 'redo');
}
// become another scene: from whatever is on the stage now, even half way through a change
function become(name) {
  if (!SCENES[name] || (name === 'loaded' && !ST.assets.loaded)) return;
  if (!ST.morph && name === ST.scene) return;
  try {
    const to = sceneCloud(name),
      from = cloudNow(['Cd', 'size']);
    ST.morph = { M: MORPHS.paired.plan(from, to, { beats: ST.beats, seed: 1 + ((Math.random() * 1e6) | 0) }), t0: performance.now(), to: name };
    if (ST.onCard) stage.setMorph(ST.morph.M.card());
    ST.picked = -1;
  } catch (e) {
    ST.note = e.message;
  }
  pressed();
  renderPanel();
}
// ---- the director (seam S8): every control hands over a patch; it is checked, applied, remembered, and can be undone
const shownScene = () => (ST.morph ? ST.morph.to : ST.scene);
const stateOf = (scene) => ({ recipe: sceneRecipe(scene), look: stage.look });
// a state the director made, put on the stage. An error working the scene out is handed back, with nothing changed.
function showState(scene, state) {
  const was = ST.recipes[scene];
  ST.recipes[scene] = state.recipe;
  try {
    if (scene === ST.scene && !ST.morph) stage.setCloud(sceneCloud(scene));
  } catch (e) {
    ST.recipes[scene] = was;
    return e.message;
  }
  stage.setLook(state.look);
  ST.timed = recipeTimed(sceneRecipe(ST.scene));
  return '';
}
function doPatch(patch, gesture) {
  const scene = shownScene(),
    r = histDo(ST.hist, stateOf(scene), patch, { gesture, tag: scene });
  let bad = r.error;
  if (!bad && r.entry) {
    bad = showState(scene, r.state);
    if (bad) histUndo(ST.hist, r.state); // the scene cannot be worked out with it: it is taken back
  }
  ST.note = bad ? 'Not applied: ' + bad : '';
  pressed();
  return !bad;
}
function stepBack(which) {
  const entry = histPeek(ST.hist, which);
  if (!entry) return;
  const r = (which === 'undo' ? histUndo : histRedo)(ST.hist, stateOf(entry.tag));
  ST.note = showState(entry.tag, r.state) || (which === 'undo' ? 'Undone: ' : 'Redone: ') + (entry.patch.node ? SCENE_NAMES[entry.tag] + ' · ' + entry.patch.node : 'look') + ' · ' + entry.patch.param;
  pressed();
  renderPanel();
}
const setLookParam = (name, value) => {
  doPatch({ target: 'look', param: name, value });
  renderPanel();
};

// ---- the panel (fork A): drawn from panelOf(), which reads the operators' and the look's own schemas
const hex = (c) => '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join(''),
  unhex = (h) => [1, 3, 5].map((i) => Math.round((parseInt(h.slice(i, i + 2), 16) / 255) * 1000) / 1000),
  shortNum = (v) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en') : String(+v.toPrecision(4)));
function el(tag, props, ...kids) {
  const e = Object.assign(document.createElement(tag), props || {});
  for (const k of kids) e.append(k);
  return e;
}
function controlRow(sec, c) {
  const id = 'c-' + (sec.node || 'look') + '-' + c.param,
    row = el('div', { className: 'row' + (c.changed ? ' changed' : '') }),
    send = (value, live) => {
      const done = doPatch({ target: sec.target, node: sec.node, param: c.param, value }, ST.gesture);
      if (!live) ST.gesture++;
      if (done) c.value = value;
      row.classList.toggle('changed', JSON.stringify(c.value) !== JSON.stringify(c.default));
      return done;
    },
    label = el('label', { htmlFor: id, textContent: c.label });
  let input,
    out = el('span');
  if (c.scale === 'log' || c.scale === 'linear') {
    out = el('output', { textContent: shortNum(c.value) });
    input = el('input', { id, type: 'range', min: 0, max: 1000, step: 1, value: sliderPlace(c, c.value) });
    input.addEventListener('input', () => {
      const v = sliderValue(c, +input.value);
      out.textContent = shortNum(v);
      if (c.live) send(v, true);
    });
    input.addEventListener('change', () => send(sliderValue(c, +input.value), false));
  } else if (c.type === 'number' || c.type === 'int') {
    input = el('input', { id, type: 'number', step: c.type === 'int' ? 1 : 'any', value: c.value });
    if (c.min !== undefined) input.min = c.min;
    if (c.max !== undefined) input.max = c.max;
    input.addEventListener('change', () => send(+input.value, false) || (input.value = c.value));
  } else if (c.type === 'bool') {
    input = el('input', { id, type: 'checkbox', checked: c.value });
    input.addEventListener('change', () => send(input.checked, false));
  } else if (c.type === 'choice') {
    input = el('select', { id }, ...c.options.map((o) => el('option', { value: o, textContent: o, selected: o === c.value })));
    input.addEventListener('change', () => send(input.value, false) || (input.value = c.value));
  } else if (c.type === 'color') {
    input = el('input', { id, type: 'color', value: hex(c.value) });
    input.addEventListener('input', () => send(unhex(input.value), true));
    input.addEventListener('change', () => send(unhex(input.value), false));
  } else if (c.type === 'vec3') {
    const boxes = [0, 1, 2].map((j) => el('input', { type: 'number', step: 'any', value: c.value[j], ariaLabel: c.label + ' ' + 'xyz'[j] }));
    boxes[0].id = id;
    input = el('div', { className: 'three' }, ...boxes);
    for (const b of boxes) b.addEventListener('change', () => send(boxes.map((x) => +x.value), false) || boxes.forEach((x, j) => (x.value = c.value[j])));
  } else {
    input = el('input', { id, type: 'text', value: c.value });
    input.addEventListener('change', () => send(input.value, false) || (input.value = c.value));
  }
  row.append(label, input, out);
  return row;
}
function renderPanel() {
  if ($('panel').hidden) return;
  const scene = shownScene(),
    open = new Set([...$('sections').querySelectorAll('details[open]')].map((d) => d.dataset.key)),
    first = !$('sections').children.length;
  $('panelTitle').textContent = 'Settings · ' + SCENE_NAMES[scene];
  $('sections').replaceChildren(
    ...panelOf(stateOf(scene)).map((sec, k) => {
      const key = sec.node || 'look',
        d = el('details', { open: first ? k === 0 : open.has(key) }, el('summary', { textContent: sec.title }), ...sec.controls.map((c) => controlRow(sec, c)));
      d.dataset.key = key;
      return d;
    }),
  );
  $('undo').disabled = !histPeek(ST.hist, 'undo');
  $('redo').disabled = !histPeek(ST.hist, 'redo');
}
function showPanel(on) {
  $('panel').hidden = !on;
  $('settings').setAttribute('aria-expanded', String(on));
  document.body.classList.toggle('paneled', on);
  stage.resize(); // the stage keeps to the part of the screen the panel leaves, and the cloud is fitted to it again
  stage.setCamera({ dist: fitDistance({ lo: [-1, -1, -1], hi: [1, 1, 1] }, canvas.clientWidth / canvas.clientHeight) });
  if (on) renderPanel();
  else $('settings').focus();
}
// a file as a cloud, by its name
function readAny(name, bytes) {
  const low = name.toLowerCase();
  if (low.endsWith('.vcloud')) return readCloud(bytes);
  if (low.endsWith('.ply')) return readPly(bytes);
  if (low.startsWith('points3d')) return readColmapPoints(bytes);
  if (low.endsWith('.json')) return readHouse3d(bytes);
  if (low.endsWith('.xyz') || low.endsWith('.txt')) return readXyz(bytes);
  throw new Error('I cannot tell what ' + name + ' is');
}
async function openFile(file) {
  try {
    const c = readAny(file.name, new Uint8Array(await file.arrayBuffer()));
    if (!c.n) throw new Error(file.name + ' holds no points');
    ST.assets = { loaded: c };
    if (ST.scene === 'loaded' && !ST.morph) ST.scene = '';
    become('loaded');
    ST.note = file.name + ': ' + c.n.toLocaleString('en') + ' points';
  } catch (e) {
    ST.note = 'Not opened: ' + e.message;
  }
  pressed();
}

// ---- the controls
for (const name of Object.keys(SCENES)) {
  const b = document.createElement('button');
  b.textContent = SCENE_NAMES[name];
  b.dataset.scene = name;
  b.addEventListener('click', () => {
    ST.note = '';
    become(name);
  });
  $('scenes').appendChild(b);
}
$('beats').addEventListener('click', () => {
  ST.beats = BEATS[(BEATS.indexOf(ST.beats) + 1) % BEATS.length];
  pressed();
});
$('glow').addEventListener('click', () => setLookParam('glow', !lookParams(stage.look).glow));
$('shimmer').addEventListener('click', () => setLookParam('shimmer', lookParams(stage.look).shimmer > 0 ? 0 : 0.6));
$('turn').addEventListener('click', () => {
  ST.turn = !ST.turn;
  pressed();
});
$('settings').addEventListener('click', () => showPanel($('panel').hidden));
$('closePanel').addEventListener('click', () => showPanel(false));
$('undo').addEventListener('click', () => stepBack('undo'));
$('redo').addEventListener('click', () => stepBack('redo'));
addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || /^(text|number)$/.test(e.target.type || '')) return;
  e.preventDefault();
  stepBack(e.shiftKey ? 'redo' : 'undo');
});
$('open').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', (e) => e.target.files[0] && openFile(e.target.files[0]));
addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('dropping');
});
addEventListener('dragleave', () => document.body.classList.remove('dropping'));
addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dropping');
  if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]);
});

// ---- the pointer: one finger or the mouse turns it, two fingers or the wheel come closer, a tap reads a point
const fingers = new Map();
let moved = 0,
  pinch = 0;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  moved = 0;
  pinch = 0;
});
canvas.addEventListener('pointermove', (e) => {
  const was = fingers.get(e.pointerId);
  if (!was) return;
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  ST.lastTouch = performance.now();
  if (fingers.size === 1) {
    moved += Math.abs(e.clientX - was[0]) + Math.abs(e.clientY - was[1]);
    stage.setCamera(orbitDrag(stage.cam, e.clientX - was[0], e.clientY - was[1]));
  } else if (fingers.size === 2) {
    const [a, b] = [...fingers.values()],
      d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch > 0 && d > 0) stage.setCamera(orbitDrag(stage.cam, 0, 0, d / pinch));
    pinch = d;
    moved = 99;
  }
});
const lift = (e) => {
  if (fingers.delete(e.pointerId) && e.type === 'pointerup' && moved < 6) {
    const r = canvas.getBoundingClientRect();
    ST.picked = ST.morph ? -1 : stage.pick(e.clientX - r.left, e.clientY - r.top); // a point in a change has no lasting number
  }
  pinch = 0;
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  ST.lastTouch = performance.now();
  stage.setCamera(orbitDrag(stage.cam, 0, 0, Math.exp(-e.deltaY * 0.0015)));
}, { passive: false });
addEventListener('resize', () => stage.resize());

// ---- the frame
stage.setCamera({ dist: fitDistance({ lo: [-1, -1, -1], hi: [1, 1, 1] }, canvas.clientWidth / canvas.clientHeight) }); // the cloud's own box fills the screen; the glass stands a little wider
stage.setCloud(sceneCloud(ST.scene));
pressed();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  stage.resize();
  if (ST.morph) {
    const beat = beatNow(),
      done = beat >= ST.morph.M.beats;
    if (done) stage.setCloud(sceneCloud(ST.morph.to));
    else if (ST.onCard) stage.setMorphU(beat / ST.morph.M.beats);
    else stage.setCloud(ST.morph.M.atBeat(beat, ['Cd', 'size']));
    if (done) {
      ST.scene = ST.morph.to;
      ST.morph = null;
      ST.timed = recipeTimed(sceneRecipe(ST.scene));
      pressed();
    }
  } else if (ST.timed) stage.setCloud(sceneCloud(ST.scene, now / 1000));
  if (ST.turn && !fingers.size && now - ST.lastTouch > 1500) stage.setCamera({ yaw: stage.cam.yaw + dt * 0.12 });
  stage.draw(now / 1000);
  ST.frames++;
  if (now - ST.fpsAt >= 1000) {
    ST.fps = Math.round((ST.frames * 1000) / (now - ST.fpsAt));
    ST.frames = 0;
    ST.fpsAt = now;
  }
  say();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
