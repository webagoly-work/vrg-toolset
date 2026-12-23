// ---------------------------------------------------------------- anatomy: the page behind the creature. It lies on a table, seen from the side:
// Look shows the hidden skeleton of the form it has now; Draw makes a body free-hand (the marks become nodes and lines, and how they were
// made becomes how it behaves); Edit changes a body node by node. anatomy.js does the thinking; this draws it and reads the hand.
const AN = {
  mode: 'look',
  tool: 'pen',
  thick: 10,
  smooth: 0.4,
  strokes: [],
  A: null,
  traits: null,
  sel: -1,
  cur: null,
  drag: -1,
  moved: 0,
  taps: { i: -2, n: 0, tm: 0 },
};
const anCv = $('anatCv'),
  anX = anCv.getContext('2d');
// the table: body units to pixels and back
const anView = () => tableView(anCv.clientWidth, anCv.clientHeight),
  anPx = tablePx,
  anUnit = tableUnit;
function anSave() {
  try {
    if (AN.A && AN.used)
      localStorage.setItem(
        'sandpet.anatomy.v1',
        JSON.stringify({ format: 'vrg-sandpet-body', version: 1, anatomy: packAnatomy(AN.A), feel: FEEL.mine, limbs: S.limbs }),
      );
  } catch (e) {}
}
// give the creature the body on the table
function anUse() {
  if (!AN.A || !AN.A.nodes.length) return;
  AN.used = true;
  S.limbs = limbsOf(AN.A); // one for each loose end
  setAnatomy(AN.A, S.limbs);
  if (AN.traits) {
    Object.assign(FEEL.mine, AN.traits.feel);
    if (GW.lv >= USE_AT[AN.traits.use]) S.limbMode = AN.traits.use;
  }
  $('mineB').hidden = false;
  S.life = false;
  E.age = 99;
  E.form = '';
  setForm('mine');
  anSave();
  save();
  syncUI();
  anShow(false);
}
function anRebuild() {
  AN.A = AN.strokes.length ? toAnatomy(AN.strokes, 'Mine') : null;
  AN.traits = AN.strokes.length ? traitsOf(AN.strokes) : null;
  AN.sel = -1;
}
function anSay() {
  const A = AN.A;
  $('anatSays').textContent = tableText(AN.mode, E.form, SK.n, A, AN.traits, A ? limbsOf(A) : 0);
  $('anatHelp').textContent = tableHelp(AN.mode);
  for (const b of document.querySelectorAll('[data-am]')) b.setAttribute('aria-pressed', b.dataset.am === AN.mode);
  for (const b of $('anatTools').children) b.setAttribute('aria-pressed', b.dataset.tool === AN.tool);
  $('anatTools').hidden = AN.mode !== 'draw';
  $('anThick').parentElement.hidden = $('anSmooth').parentElement.hidden = $('anUndo').hidden = AN.mode !== 'draw';
  $('anDel').hidden = AN.mode !== 'edit';
  $('anDel').disabled = AN.sel < 0;
  $('anFrom').hidden = AN.mode !== 'look';
  $('anClear').hidden = AN.mode === 'look';
  $('anUse').disabled = AN.mode === 'look' || !A || !A.nodes.length;
  $('anThick').nextElementSibling.textContent = AN.thick;
  $('anSmooth').nextElementSibling.textContent = Math.round(AN.smooth * 100) + '%';
}
function anDraw() {
  if ($('anat').hidden) return;
  requestAnimationFrame(anDraw);
  const dpr = Math.min(2, devicePixelRatio || 1),
    V = anView();
  if (!V.w || !V.h) return;
  if (anCv.width !== Math.round(V.w * dpr) || anCv.height !== Math.round(V.h * dpr)) {
    anCv.width = Math.round(V.w * dpr);
    anCv.height = Math.round(V.h * dpr);
  }
  const x = anX;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, V.w, V.h);
  // the table: a faint grid, the middle line, and which way it faces
  x.strokeStyle = '#17323d';
  x.lineWidth = 1;
  for (let u = -1.5; u <= 1.5; u += 0.25) {
    const [px] = anPx(V, u, 0),
      [, py] = anPx(V, 0, u);
    x.beginPath();
    x.moveTo(px, 0);
    x.lineTo(px, V.h);
    x.moveTo(0, py);
    x.lineTo(V.w, py);
    x.stroke();
  }
  x.strokeStyle = '#2a5566';
  x.beginPath();
  x.moveTo(0, V.cy);
  x.lineTo(V.w, V.cy);
  x.stroke();
  x.fillStyle = '#5d8795';
  x.font = '13px system-ui,sans-serif';
  x.fillText('head  \u2192', V.cx + V.k * 0.62, V.cy - 8);
  const ring = (n, i, col) => {
    const [px, py] = anPx(V, n.x, n.y),
      r = Math.max(3, n.v * V.k);
    x.beginPath();
    x.arc(px, py, r, 0, 6.2832);
    x.fillStyle = col + '33';
    x.fill();
    x.lineWidth = i === AN.sel ? 3 : 1.5;
    x.strokeStyle = i === AN.sel ? '#ffd48a' : col;
    x.stroke();
    x.beginPath();
    x.arc(px, py, 2, 0, 6.2832);
    x.fillStyle = col;
    x.fill();
  };
  if (AN.mode === 'look') {
    // the form it has now: every bone as a line between two rings; the trunk, the limbs and the inner swarms each in their own colour
    const col = (k) => (k === 0 ? '#7fe3d0' : k === 1 ? '#8fb8ff' : '#f2a7d0');
    for (let b = 0; b < SK.n; b++) {
      const o = b * 3,
        [ax, ay] = anPx(V, SK.a[o] * 1.5, SK.a[o + 1] * 1.5),
        [bx, by] = anPx(V, SK.b[o] * 1.5, SK.b[o + 1] * 1.5);
      x.strokeStyle = col(SK.kind[b]) + '99';
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(ax, ay);
      x.lineTo(bx, by);
      x.stroke();
      ring({ x: SK.a[o] * 1.5, y: SK.a[o + 1] * 1.5, v: SK.ra[b] * 1.5 }, -9, col(SK.kind[b]));
      ring({ x: SK.b[o] * 1.5, y: SK.b[o + 1] * 1.5, v: SK.rb[b] * 1.5 }, -9, col(SK.kind[b]));
    }
    return;
  }
  // the marks as they were made
  x.lineCap = x.lineJoin = 'round';
  for (const s of AN.cur ? [...AN.strokes, AN.cur] : AN.strokes) {
    const T = TOOLS[s.tool];
    x.strokeStyle =
      (s.tool === 'marker' ? '#f4e27a' : s.tool === 'wet' ? '#6fc3e8' : s.tool === 'pencil' ? '#b9c7cc' : '#e9f4f7') +
      Math.round(T.a * (AN.mode === 'edit' ? 90 : 200))
        .toString(16)
        .padStart(2, '0');
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, ay] = anPx(V, s.pts[i - 1].x, s.pts[i - 1].y),
        [bx, by] = anPx(V, s.pts[i].x, s.pts[i].y);
      x.lineWidth = Math.max(1, ((s.pts[i - 1].w + s.pts[i].w) / 2) * V.k);
      x.beginPath();
      x.moveTo(ax, ay);
      x.lineTo(bx, by);
      x.stroke();
    }
  }
  // the body made of them
  if (AN.A) {
    x.strokeStyle = '#7fe3d0';
    x.lineWidth = 2;
    for (const [a, b] of AN.A.lines) {
      const [ax, ay] = anPx(V, AN.A.nodes[a].x, AN.A.nodes[a].y),
        [bx, by] = anPx(V, AN.A.nodes[b].x, AN.A.nodes[b].y);
      x.beginPath();
      x.moveTo(ax, ay);
      x.lineTo(bx, by);
      x.stroke();
    }
    AN.A.nodes.forEach((n, i) => ring(n, i, '#7fe3d0'));
  }
}
function anShow(on) {
  $('anat').hidden = !on;
  if (on) {
    anSay();
    anDraw();
    $('anClose').focus();
  } else $('anatOpen').focus();
}
// the hand on the table
const anAt = (e) => {
  const b = anCv.getBoundingClientRect();
  return anUnit(anView(), e.clientX - b.left, e.clientY - b.top);
};
anCv.addEventListener('pointerdown', (e) => {
  if (AN.mode === 'look') return;
  anCv.setPointerCapture(e.pointerId);
  const [ux, uy] = anAt(e),
    V = anView();
  if (AN.mode === 'draw') {
    AN.cur = markStart(ux, uy, {
      tool: AN.tool,
      thick: AN.thick / V.k,
      pressure: e.pointerType === 'pen' ? e.pressure : null,
      t: e.timeStamp / 1000,
    });
    return;
  }
  if (!AN.A) AN.A = { format: 'vrg-sandpet-anatomy', version: 1, name: 'Mine', nodes: [], lines: [] };
  AN.drag = nodeAt(AN.A, ux, uy, 12 / V.k);
  AN.moved = 0;
  AN.down = [e.clientX, e.clientY];
});
anCv.addEventListener('pointermove', (e) => {
  const [ux, uy] = anAt(e),
    V = anView();
  if (AN.mode === 'draw' && AN.cur) {
    markStep(AN.cur, ux, uy, {
      smooth: AN.smooth,
      thick: AN.thick / V.k,
      min: 1.5 / V.k,
      pressure: e.pointerType === 'pen' ? e.pressure : null,
      t: e.timeStamp / 1000,
    });
  } else if (AN.mode === 'edit' && AN.drag >= 0 && AN.down) {
    AN.moved = Math.max(AN.moved, Math.hypot(e.clientX - AN.down[0], e.clientY - AN.down[1]));
    if (AN.moved > 5) {
      AN.A.nodes[AN.drag].x = onTable(ux);
      AN.A.nodes[AN.drag].y = onTable(uy);
    }
  }
});
// one tap selects (or joins, or adds), two grow, three shrink: the count is read once the taps have stopped
function anTap(i, ux, uy) {
  const T = AN.taps;
  clearTimeout(T.tm);
  if (T.i !== i) ((T.i = i), (T.n = 0));
  T.n++;
  T.at = [ux, uy];
  T.tm = setTimeout(() => {
    const n = T.n,
      at = T.i;
    T.i = -2;
    T.n = 0;
    AN.sel = applyTaps(AN.A, AN.sel, at, n, T.at);
    AN.traits = AN.strokes.length ? AN.traits : null;
    anSay();
  }, 330);
}
const anUp = (e) => {
  if (AN.mode === 'draw' && AN.cur) {
    if (AN.cur.pts.length > 1) AN.strokes.push({ tool: AN.cur.tool, pts: AN.cur.pts });
    AN.cur = null;
    anRebuild();
    anSay();
  } else if (AN.mode === 'edit' && AN.down) {
    if (AN.moved <= 5) {
      const [ux, uy] = anAt(e);
      anTap(AN.drag, ux, uy);
    }
    AN.drag = -1;
    AN.down = null;
  }
};
anCv.addEventListener('pointerup', anUp);
anCv.addEventListener('pointercancel', anUp);
for (const id in TOOLS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.tool = id;
  b.textContent = TOOLS[id].name;
  b.onclick = () => {
    AN.tool = id;
    anSay();
  };
  $('anatTools').append(b);
}
for (const b of document.querySelectorAll('[data-am]'))
  b.onclick = () => {
    AN.mode = b.dataset.am;
    AN.sel = -1;
    anSay();
  };
$('anThick').addEventListener('input', (e) => ((AN.thick = +e.target.value), anSay()));
$('anSmooth').addEventListener('input', (e) => ((AN.smooth = e.target.value / 100), anSay()));
$('anUndo').onclick = () => (AN.strokes.pop(), anRebuild(), anSay());
$('anClear').onclick = () => ((AN.strokes = []), (AN.A = null), (AN.traits = null), (AN.sel = -1), anSay());
$('anDel').onclick = () => {
  if (AN.A && AN.sel >= 0) (removeNode(AN.A, AN.sel), (AN.sel = -1), anSay());
};
$('anFrom').onclick = () => {
  AN.A = fromSkeleton(
    {
      n: SK.n,
      kind: SK.kind,
      a: SK.a.map((v) => v * 1.5),
      b: SK.b.map((v) => v * 1.5),
      ra: SK.ra.map((v) => v * 1.5),
      rb: SK.rb.map((v) => v * 1.5),
    },
    'Mine',
  );
  AN.strokes = [];
  AN.traits = null;
  AN.mode = 'edit';
  anSay();
};
$('anCopy').onclick = async () => {
  if (!AN.A) return;
  const t = JSON.stringify(packAnatomy(AN.A));
  try {
    await navigator.clipboard.writeText(t);
    $('anatHelp').textContent = 'Copied.';
  } catch (e) {
    $('anatHelp').textContent = t;
  }
};
$('anPaste').onclick = async () => {
  let t = '';
  try {
    t = await navigator.clipboard.readText();
  } catch (e) {
    t = prompt('Paste a body') || '';
  }
  let A = null;
  try {
    A = readAnatomy(JSON.parse(t));
  } catch (e) {}
  if (A) ((AN.A = A), (AN.strokes = []), (AN.traits = null), (AN.mode = 'edit'), anSay());
  else $('anatHelp').textContent = 'That is not a body this page knows.';
};
$('anUse').onclick = anUse;
$('anClose').onclick = () => anShow(false);
$('anatOpen').onclick = () => anShow(true);
$('anat').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') anShow(false);
});
$('mineB').onclick = () => {
  S.life = false;
  E.age = 99;
  setForm('mine');
  syncUI();
};
// a body made on an earlier visit
try {
  const o = JSON.parse(localStorage.getItem('sandpet.anatomy.v1') || 'null'),
    A = o && o.format === 'vrg-sandpet-body' && o.version === 1 ? readAnatomy(o.anatomy) : null;
  if (A) {
    AN.A = A;
    AN.used = true;
    AN.mode = 'edit';
    setAnatomy(A, S.limbs);
    if (o.feel) for (const k in FEEL.mine) if (typeof o.feel[k] === 'number') FEEL.mine[k] = o.feel[k];
    $('mineB').hidden = false;
  }
} catch (e) {}
