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
let vEnt, bEnt, bPl;
const pE = prog(
  `uniform mat4 uVP,uM;uniform float uPx,uSize,uT,uWhite,uDark,uBeat,uHalo,uK,uOrg,uMem,uShell,uFree,uGrowE;uniform float uFire[9];in vec4 aD,aR;in float aPl;out vec4 vC;
vec3 hue(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
void main(){float kind=floor(aD.w*.5+.001),shed=clamp(aD.w-2.*kind,0.,1.),cl=min(8.,max(0.,kind-2.));vec3 org=mix(vec3(.9,.97,1.),hue(.58+cl*.137),.6)*(1.+1.5*uFire[int(cl)]);
 vec3 c=kind>1.5?org:kind<.5?mix(vec3(.78,.95,1.),hue(.5+aR.z*.12),.3):mix(vec3(.85,.97,1.),vec3(.48,.74,1.)+.06*sin(uT*.5+aR.z*6.),.25+.6*aR.y);
 c=mix(c,vec3(.95,.98,1.),uWhite);c=mix(c,kind>1.5?c*.55:vec3(.17,.13,.27)+.05*sin(uT*.7+aR.z*40.),uDark);c*=1.+.3*uBeat;c=mix(c,vec3(.50,.54,.60),shed);
 gl_Position=uVP*uM*vec4(aD.xyz,1.);gl_PointSize=max(1.5,uPx*uSize*(uHalo>.5?3.4:1.)/gl_Position.w);vC=vec4(c,uHalo>.5?.03*(1.-shed):1.);
 // its shell (plates.js): a grain under a patch (aPl) is hidden as a grain, all but the share left free (uFree); for the shell's own picture (uShell 1) only those are drawn, as smudges
 float under=aPl*step(uFree,aR.w)*(1.-shed);if(uShell>.5){if(under<.02)gl_Position=vec4(2.,2.,2.,1.);gl_PointSize*=1.+uGrowE;vC=vec4(c*.8,under);}else if(under>.5&&uHalo<.5)gl_Position=vec4(2.,2.,2.,1.);}`,
  `uniform float uSplatE;in vec4 vC;out vec4 O;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;if(uSplatE>0.){float w=exp(-r*r*16.)*uSplatE*vC.a;O=vec4(vC.rgb*w,w);return;}O=vC.a<.99?vec4(vC.rgb*vC.a*(1.-2.*r),1.):vec4(vC.rgb*(1.05-.8*r),1.);}`,
);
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
    bedY: (x, z) => {
      const i = Math.round(((Math.max(-1, Math.min(1, x)) + 1) / 2) * (G - 1)),
        j = Math.round(((Math.max(-1, Math.min(1, z)) + 1) / 2) * (G - 1));
      return -1 + h[i + j * G];
    },
  });
  afterCreature();
  return mote;
}
