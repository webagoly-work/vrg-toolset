// look: how points become a picture (seam S6). A look is a record, so it can be saved, sent, patched and compared:
//   { format: 'vrg-look', version: 1, kind, params }
// A kind of look is { kind, params (a schema), glsl: { vs, fs } (WebGL2 programs as text), attributes (which column feeds
// which attribute), uniforms(params, env) -> { name: value } }. Nothing here touches a graphics card: the stage (KK-06)
// compiles the text and sets what uniforms() hands it. So a test can hold the text against what will be set, as the
// Sand pet's shaders are held (SandPet test/draw.test.js).
// env, from the stage: { vp (the camera's matrix, 16 numbers), px (pixels of one unit at distance 1), t (seconds),
// near, far (the cloud's distance range from the camera) }.
// Fork A "Sprites": every point a soft disc, sized with distance, optionally shimmering and adding up as light.
import { checkParams, fillParams } from './kk-util.js';

export const LOOK_FORMAT = 'vrg-look';
export const LOOK_VERSION = 1;

const SPRITES_VS = `#version 300 es
precision highp float;
uniform mat4 uVP;
uniform float uPx,uSize,uT,uShimmer,uNear,uFar,uFade;
uniform vec3 uTint;
in vec3 aP;
in vec3 aC;
in float aS;
out vec4 vC;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){
  float id=float(gl_VertexID);
  vec3 p=aP+uShimmer*aS*uSize*vec3(sin(uT*1.7+h(id)*6.283),sin(uT*1.3+h(id+.5)*6.283),sin(uT*1.9+h(id+.25)*6.283));
  gl_Position=uVP*vec4(p,1.);
  gl_PointSize=max(1.,uPx*uSize*aS/gl_Position.w);
  float d=clamp((gl_Position.w-uNear)/max(uFar-uNear,1e-6),0.,1.);
  vC=vec4(aC*uTint,1.-uFade*d);
}`;
const SPRITES_FS = `#version 300 es
precision highp float;
uniform float uSoft,uGlow;
in vec4 vC;
out vec4 O;
void main(){
  float r=length(gl_PointCoord-.5)*2.;
  if(r>1.)discard;
  float a=mix(1.,exp(-r*r*4.),uSoft)*vC.a;
  O=uGlow>.5?vec4(vC.rgb*a,a):vec4(vC.rgb*(1.-.35*uSoft*r),1.);
}`;

export const LOOKS = {
  sprites: {
    kind: 'sprites',
    params: {
      size: { type: 'number', default: 0.01, min: 0.0001, max: 1 }, // a point's width in the cloud's units, times its own `size`
      soft: { type: 'number', default: 0.6, min: 0, max: 1 }, // 0: a hard disc, 1: a soft dot
      shimmer: { type: 'number', default: 0, min: 0, max: 4 }, // how far a point wanders in place, in its own widths
      glow: { type: 'bool', default: false }, // points add up as light (the stage blends by adding) or cover each other
      fade: { type: 'number', default: 0.3, min: 0, max: 1 }, // how much the far side dims
      tint: { type: 'color', default: [1, 1, 1] },
      background: { type: 'color', default: [0.02, 0.03, 0.05] },
    },
    glsl: { vs: SPRITES_VS, fs: SPRITES_FS },
    attributes: { aP: 'P', aC: 'Cd', aS: 'size' },
    uniforms: (p, env) => ({ uVP: env.vp, uPx: env.px, uSize: p.size, uT: env.t, uShimmer: p.shimmer, uNear: env.near, uFar: env.far, uFade: p.fade, uTint: p.tint, uSoft: p.soft, uGlow: p.glow ? 1 : 0 }),
    blend: (p) => (p.glow ? 'add' : 'cover'),
  },
};

// the glass round the stage: plain lines, the same for every look
export const GLASS_GLSL = {
  vs: `#version 300 es
precision highp float;
uniform mat4 uVP;
in vec3 aP;
void main(){gl_Position=uVP*vec4(aP,1.);}`,
  fs: `#version 300 es
precision highp float;
uniform vec4 uC;
out vec4 O;
void main(){O=uC;}`,
  uniforms: (env, colour) => ({ uVP: env.vp, uC: colour }),
  attributes: { aP: 'P' },
};

export function newLook(kind = 'sprites', params = {}) {
  return { format: LOOK_FORMAT, version: LOOK_VERSION, kind, params };
}
// the look's settings with every default filled in
export const lookParams = (look, looks = LOOKS) => fillParams(looks[look.kind].params, look.params);
// is it a look that can be drawn? '' when it is, else what is wrong
export function checkLook(look, looks = LOOKS) {
  if (!look || look.format !== LOOK_FORMAT) return 'not a ' + LOOK_FORMAT;
  if (look.version !== LOOK_VERSION) return LOOK_FORMAT + ' version ' + look.version + ' is not known';
  if (!looks[look.kind]) return 'no look of kind ' + look.kind;
  return checkParams(looks[look.kind].params, look.params || {}, look.kind + ': ');
}
// does this program text declare the name, as a uniform or as an input?
export function glslDeclares(text, word, name) {
  for (const m of text.matchAll(new RegExp('\\b' + word + '\\s+\\w+\\s+([^;]+);', 'g'))) if (m[1].split(',').some((x) => x.trim().replace(/\[.*$/, '') === name)) return true;
  return false;
}
