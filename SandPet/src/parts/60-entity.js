// ---------------------------------------------------------------- the entity: its own grains, with or without the cube.
// What it is and does is creature.js; this part gives it the world each frame, and holds what draws it.
// the life record: read it, and work out what happened while the page was closed
const KEY = 'sandpet.life.v1';
let life = null;
try {
  life = readLife(JSON.parse(localStorage.getItem(KEY) || 'null'), Date.now());
} catch (e) {}
if (!life) life = newLife(Date.now());
const awayMsg = awayText(life.away);
const saveLife = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(dumpLife(life, Date.now())));
  } catch (e) {}
};
const C = newCreature({ S, life, grains: S.body, now: Date.now() }),
  { E, EN, JS, PL, MO, SK, WS, MD, AR, GW, level, setForm, floorY, bedY, camDir } = C;
poolField = () => C.FLD;
let vEnt, bEnt, bPl;
const pE = prog(...GLSL.entity);
// its grains on the graphics card
function makeEntity(n) {
  if (n !== C.n) C.resize(n);
  vEnt = gl.createVertexArray();
  gl.bindVertexArray(vEnt);
  bEnt = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bEnt);
  gl.bufferData(gl.ARRAY_BUFFER, C.eD, gl.DYNAMIC_DRAW);
  let l = gl.getAttribLocation(pE.p, 'aD');
  gl.enableVertexAttribArray(l);
  gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0);
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, C.eR, gl.STATIC_DRAW);
  l = gl.getAttribLocation(pE.p, 'aR');
  gl.enableVertexAttribArray(l);
  gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0);
  bPl = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bPl);
  gl.bufferData(gl.ARRAY_BUFFER, C.eP, gl.DYNAMIC_DRAW);
  l = gl.getAttribLocation(pE.p, 'aPl');
  if (l >= 0) {
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 1, gl.FLOAT, false, 0, 0);
  }
  gl.bindVertexArray(null);
}
// what the panel and the saved life need after the creature has acted
function afterCreature() {
  if (C.skipReset) {
    C.skipReset = false;
    $('skip').value = 0;
  }
  if (C.save) {
    C.save = false;
    saveLife();
  }
  if (C.dirty) {
    C.dirty = false;
    syncUI();
  }
}
function doCare(what) {
  C.doCare(what, Date.now());
  afterCreature();
}
const attend = () => doCare('stroke');
// one frame of it: the page gives it the world
function stepEntity(dt, energy, hm) {
  let hand = null;
  if (HAND.on && performance.now() / 1000 - HAND.t < 2.5) {
    const m = 0.3 * Math.min(cv.clientWidth, cv.clientHeight);
    hand = [(HAND.x - EN.sx) / m, -(HAND.y - EN.sy) / m];
  }
  const mote = C.step(dt, {
    t: T,
    now: Date.now(),
    energy,
    hm,
    lqMean,
    RM,
    cam: camera().C,
    hand,
    bedY: (x, z) => bedTopAt(BED, x, z),
  });
  // one pool: what it shed and has come to rest goes back to the bed there
  if (C.FLD.landed.length) {
    if (S.cube) for (const g of C.FLD.landed) if (poolGave.length < 512) poolGave.push(g);
    C.FLD.landed.length = 0;
  }
  afterCreature();
  return mote;
}
