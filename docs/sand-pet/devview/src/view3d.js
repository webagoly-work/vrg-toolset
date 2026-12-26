// The developer view's 3D mode: the whole project as one scene, in the Hex suit. Plain WebGL2, no library.
//   the office    a glass room on a grey floor. Its plexi walls are there all the time and seen only where the animal
//                 (or a hand) comes close; then the animal's mirror image stands behind the sheet
//   the body      an arctic fox: grains that whirl in, then become flesh (a ray-marched body with fur, shadow and eyes).
//                 It walks a round of the room, stops, looks, hops. After a while its heart beats four times and it
//                 bursts into forms of its own (spiral, hex, bloom, knot, helix), then gathers into the fox again
//   the tablet    a sheet of tinted glass, swiped up from the bottom edge (or T): two attribute wheels (wheels.js),
//                 character and behaviour on the left, movement and animation on the right
//   the hand      a camera of the device, one hand tracked (hand.js, our Kézjel pipeline), stood in the room:
//                 open, the fox comes to it; a grip beside it takes it up; a finger going round turns it
//   learning      movement patterns: hand movements recorded, kept sealed, and played on the fox (learn.js, patterns.js)
//   the host      the fox runs on a compiled model (host.js): drives, behaviours, traits it re-sets by itself
//   Kéz           the hand's own view (kez.js): its node map in the middle of the screen, effects round it, the scan's skin
//   (with ?scene=full only: the sky, the snow, and the three below; the default is the room alone in a black void)
//   six tiles     the lab's experiments, each running the lab's own module on the processor, one or two a frame
//   the ring      one hex cell per feature: active, new, in work, planned
//   the helix     one bead per step of the history, newest on top
//   the sky       one point per term; an aurora; snow, which does not fall indoors
// This file holds no project data: everything shown comes from the vault, handed in by the page after the lock.

const TAU = Math.PI * 2;
const COL = { bg: [0.0157, 0.0157, 0.0196], ink: [0.914, 0.906, 0.886], dim: [0.604, 0.596, 0.576], trace: [0.353, 0.353, 0.376], line: [0.173, 0.173, 0.196], acc: [0.494, 0.827, 0.875], ask: [0.941, 0.761, 0.294], pass: [0.561, 0.831, 0.604], sheen: [0.553, 0.573, 0.592], ivory: [0.847, 0.824, 0.769] };

// ---------- small matrix kit (column-major) ----------
const M = {
  persp(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    const o = new Float32Array(16);
    o[0] = f / aspect;
    o[5] = f;
    o[10] = (far + near) / (near - far);
    o[11] = -1;
    o[14] = (2 * far * near) / (near - far);
    return o;
  },
  look(eye, at, up = [0, 1, 0]) {
    const z = norm(sub(eye, at));
    const x = norm(cross(up, z));
    const y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
  },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  apply(m, p) {
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
    const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
    const z = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14];
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [x / w, y / w, z / w, w];
  },
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => scale(a, 1 / Math.hypot(a[0], a[1], a[2]));
const mix = (a, b, t) => a + (b - a) * t;

// ---------- shaders ----------
import { wheel, CHARACTER, MOVEMENT, MADE } from './wheels.js';
import { read as readHand, swirl as swirlMeter, watch as watchHand, track as trackFilm, BONES } from './hand.js';
import { learnPanel, sealed } from './learn.js';
import { widths as scanWidths } from './scan.js';
import { compile as compileHost, host as runHost } from './host.js';
import { kezView } from './kez.js';
import { join as joinLive, newCode, newBond, shown as shownCode, tidy as tidyCode } from './live.js';

const HASH = `
float hash1(float n){ return fract(sin(n*12.9898)*43758.5453); }
vec3 hash3(float n){ return fract(sin(vec3(n*12.9898, n*78.233, n*37.719))*vec3(43758.5453, 28001.8384, 15731.7431)); }
`;
const FULL_VS = `#version 300 es
out vec2 v_uv;
void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); v_uv = p; gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;

// Gray-Scott:  u' = Du lap(u) - u v^2 + F (1 - u),  v' = Dv lap(v) + u v^2 - (F + k) v   (the lab's numbers)
const RD_FS = `#version 300 es
precision highp float;
uniform sampler2D u_s; uniform vec2 u_px; uniform vec4 u_wound; uniform float u_seed;
in vec2 v_uv; out vec4 o;
${HASH}
void main(){
  if (u_seed > 0.0) {
    vec2 c = floor(v_uv*9.0); float h = hash1(dot(c, vec2(1.0, 57.0)) + u_seed);
    vec2 f = fract(v_uv*9.0) - 0.5;
    float on = step(0.55, h) * step(length(f), 0.24);
    o = vec4(1.0 - 0.5*on, 0.25*on, 0.0, 1.0); return;
  }
  vec2 s = texture(u_s, v_uv).rg;
  vec2 lap = texture(u_s, v_uv + vec2(u_px.x, 0.0)).rg + texture(u_s, v_uv - vec2(u_px.x, 0.0)).rg
           + texture(u_s, v_uv + vec2(0.0, u_px.y)).rg + texture(u_s, v_uv - vec2(0.0, u_px.y)).rg - 4.0*s;
  float r = s.r*s.g*s.g;
  vec2 n = s + vec2(0.16*lap.r - r + 0.035*(1.0 - s.r), 0.08*lap.g + r - 0.1*s.g);
  if (u_wound.z > 0.0) { vec2 d = v_uv - u_wound.xy; d -= round(d); if (length(d) < u_wound.z) n = vec2(1.0, 0.0); }
  o = vec4(clamp(n, 0.0, 1.0), 0.0, 1.0);
}`;

// the sky: a slow aurora over the horizon (the fox is an arctic one). Layers of soft noise drawn as curtains with rays.
const SKY_FS = `#version 300 es
precision highp float;
uniform vec3 u_f; uniform vec3 u_r; uniform vec3 u_u; uniform vec2 u_tan; uniform float u_t;
in vec2 v_uv; out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  vec2 ndc = v_uv*2.0 - 1.0;
  vec3 d = normalize(u_f + u_r*ndc.x*u_tan.x + u_u*ndc.y*u_tan.y);
  vec3 c = vec3(0.0157, 0.0157, 0.0196);
  float up = d.y; float light = 0.0;
  if (up > 0.02) {
    vec2 p = d.xz/(up + 0.35);
    vec3 col = vec3(0.0);
    for (int i = 0; i < 3; i++) { float fi = float(i);
      float x = p.x*(1.3 + fi*0.6) + p.y*(0.5 - fi*0.35) + fi*13.7;
      float band = smoothstep(0.50, 0.92, n2(vec2(x*0.9 + u_t*0.03*(1.0 + fi), fi*5.0 + u_t*0.011)));
      float rays = 0.5 + 0.5*n2(vec2(x*14.0, u_t*0.35 + fi));
      float fall = smoothstep(0.02, 0.22, up)*smoothstep(0.95, 0.35, up);
      vec3 hue = mix(vec3(0.561, 0.831, 0.604), vec3(0.494, 0.827, 0.875), n2(vec2(x*0.4, fi + u_t*0.02)));
      hue = mix(hue, vec3(0.55, 0.45, 0.85), smoothstep(0.40, 0.9, up)*0.55);
      col += hue*band*rays*fall; }
    c += col*0.17; light = dot(col, vec3(0.2));
  }
  c += vec3(0.494, 0.827, 0.875)*0.03*exp(-abs(up)*9.0);
  o = vec4(c, light*0.35);
}`;

const FLOOR_VS = `#version 300 es
uniform mat4 u_vp; uniform float u_y;
out vec3 v_w;
void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2))*2.0-1.0; v_w = vec3(p.x*40.0, u_y, p.y*40.0); gl_Position = u_vp*vec4(v_w, 1.0); }`;
const FLOOR_FS = `#version 300 es
precision highp float;
uniform float u_t; uniform vec3 u_eye; uniform float u_ripple; uniform float u_beat;
in vec3 v_w; out vec4 o;
float hexEdge(vec2 p){ p = p.yx; vec2 r = vec2(1.0, 1.7320508); vec2 h = r*0.5; vec2 a = mod(p, r) - h; vec2 b = mod(p - h, r) - h;
  vec2 g = dot(a,a) < dot(b,b) ? a : b; g = abs(g); return 0.5 - max(dot(g, vec2(0.5, 0.8660254)), g.x); }
void main(){
  vec2 p = v_w.xz;
  float d = hexEdge(p*0.9);
  float w = fwidth(d)*1.2;
  float line = 1.0 - smoothstep(0.0, w + 0.004, d);
  float r = length(p);
  float fade = exp(-r*0.11) * smoothstep(40.0, 10.0, r);
  float wave = mod(u_t, 8.0)/8.0*26.0;
  float scan = exp(-pow((r - wave)*0.9, 2.0)) * (1.0 - wave/26.0);
  // a ring runs out over the floor when it lands; the floor under the cube swells with its heart
  float ring = exp(-pow((r - 1.3 - u_ripple*5.5)*2.2, 2.0))*exp(-u_ripple*1.1);
  vec3 live = vec3(0.494, 0.827, 0.875);
  vec3 c = vec3(0.122, 0.122, 0.137)*line*1.6 + live*line*(scan*0.9 + ring*0.7) + live*ring*0.03;
  float pool = exp(-r*r*0.09)*(0.05 + 0.10*u_beat);
  o = vec4(c*fade + live*pool*0.25, line*(scan + ring)*fade);
}`;

// the bed: a grid of grains lifted by the field
const BED_VS = `#version 300 es
precision highp float;
uniform mat4 u_vp; uniform sampler2D u_rd; uniform float u_n; uniform float u_px; uniform float u_live;
uniform float u_t; uniform float u_fox; uniform float u_ripple;
out vec4 v_c;
${HASH}
void main(){
  float id = float(gl_VertexID); float gx = mod(id, u_n); float gz = floor(id/u_n);
  vec3 h = hash3(id);
  vec2 uv = (vec2(gx, gz) + h.xy)/u_n;
  float v = u_live > 0.5 ? texture(u_rd, uv).g : 0.18 + 0.12*sin(uv.x*19.0)*sin(uv.y*17.0);
  vec3 p = vec3((uv.x*2.0-1.0)*0.97, -0.97 + v*0.10 + h.z*0.014, (uv.y*2.0-1.0)*0.97);
  // where it lands, the bed answers with a ring
  float d = length(p.xz - vec2(0.10, 0.0));
  p.y += sin(d*26.0 - u_ripple*14.0)*exp(-d*2.2)*exp(-u_ripple*2.4)*0.035;
  gl_Position = u_vp*vec4(p, 1.0);
  gl_PointSize = clamp(u_px*(0.7 + v*0.5)/gl_Position.w, 1.0, 5.0);
  float k = smoothstep(0.04, 0.34, v);
  float shadow = 1.0 - 0.78*u_fox*exp(-(pow((p.x - 0.10)/0.52, 2.0) + pow(p.z/0.20, 2.0)));   // its shadow
  float shimmer = 1.0 + 0.22*sin(uv.x*41.0 + u_t*1.3)*sin(uv.y*37.0 - u_t*1.1);            // light through the glass
  v_c = vec4(mix(vec3(0.30, 0.31, 0.34), vec3(0.914, 0.906, 0.886), k)*shadow*shimmer, 0.42 + 0.50*k);
}`;
const DOT_FS = `#version 300 es
precision highp float;
in vec4 v_c; out vec4 o;
void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.18, length(d)); o = vec4(v_c.rgb*v_c.a*a, a); }`;

// the body: grains gathered into a form. Its first form is an arctic fox (a cloud of points made once, on the
// processor, from soft volumes: see foxCloud); then it changes, on a heartbeat, into forms of pure mathematics.
const BODY_VS = `#version 300 es
precision highp float;
uniform mat4 u_vp; uniform float u_t; uniform float u_count; uniform float u_px;
uniform float u_a; uniform float u_b; uniform float u_ph;   // the form it has, the form it is going to, how far along
uniform vec2 u_look; uniform float u_blink; uniform vec2 u_hop; // where its head turns; eyes shut 0..1; hop: height, stretch
uniform float u_corp;                                       // how far it has become flesh: its grains go into the solid
uniform vec3 u_pos; uniform float u_heading; uniform float u_gait; uniform float u_move;   // where it stands, which way it faces, its step, how much it is walking
uniform vec4 u_gp;                                           // the movement wheel: leg swing, foot lift, body bounce, tail sway (1 = as made)
in vec3 a_fox; in vec3 a_nrm; in vec2 a_tag;                // a_tag: x = 0 fur, 1 eye, 2 nose, 3 inside of the ear, 4 light in the eye; y = 0 body, 1 head, 2 tail, 3 to 6 the legs
out vec4 v_c; out vec3 v_n; out float v_lit; out float v_ao; out vec3 v_w; out float v_id; out float v_glow;
${HASH}
const float TAU = 6.2831853;
mat2 rot(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
// the walk: each leg swings about its joint, a quarter of a step after the one before; a foot lifts as it comes forward
const vec2 SHOULDER = vec2(0.335, 0.52); const vec2 HIP = vec2(-0.345, 0.55);
float legTurn(float part){ float f = part < 3.5 ? 0.25 : part < 4.5 ? 0.75 : part < 5.5 ? 0.0 : 0.5; return u_gait + f*6.2831853; }
// the fox, alive: it breathes, its brush sways, its head follows what it watches, it blinks, its ears flick, it hops
vec3 fox(out vec3 n){
  vec3 p = a_fox; n = a_nrm;
  float breath = sin(u_t*1.7)*0.5 + 0.5;
  if (a_tag.y < 0.5) { float w = smoothstep(0.55, 0.0, abs(p.x - 0.05)); p.y += (p.y - 0.5)*0.035*breath*w; p.z *= 1.0 + 0.03*breath*w; }
  if (a_tag.y > 0.5 && a_tag.y < 1.5) {
    if (a_tag.x > 0.5 && (a_tag.x < 1.5 || a_tag.x > 3.5)) p.y = mix(p.y, 0.943, u_blink);      // the lids close
    if (p.y > 1.0) { float side = sign(p.z); float flick = pow(max(sin(u_t*0.83 + side*1.9), 0.0), 26.0);
      p.x -= (p.y - 1.0)*flick*0.5; p.z += side*(p.y - 1.0)*flick*0.25; }                        // an ear flicks
    vec3 piv = vec3(0.46, 0.72, 0.0); vec3 q = p - piv;
    float yaw = u_look.x + 0.05*sin(u_t*1.31); float nod = u_look.y + 0.04*sin(u_t*0.61 + 1.0);
    q.xz = rot(yaw)*q.xz; n.xz = rot(yaw)*n.xz; q.xy = rot(nod)*q.xy; n.xy = rot(nod)*n.xy; p = piv + q;
  }
  if (a_tag.y > 1.5 && a_tag.y < 2.5) {
    vec3 piv = vec3(-0.50, 0.53, 0.0); vec3 q = p - piv; float w = clamp(length(q)/0.72, 0.0, 1.0);
    float sway = (0.30*sin(u_t*0.9) + 0.10*sin(u_t*2.3))*u_gp.w*w*w; q.xz = rot(sway)*q.xz; n.xz = rot(sway)*n.xz;
    q.y += (0.04*sin(u_t*1.1 + 0.6) + u_hop.x*0.5)*w; p = piv + q;
  }
  if (a_tag.y > 2.5) {                                       // a leg, walking
    vec2 piv = a_tag.y < 4.5 ? SHOULDER : HIP; float w = legTurn(a_tag.y);
    vec2 q = p.xy - piv; float ang = 0.34*u_gp.x*sin(w)*u_move; q = rot(ang)*q; n.xy = rot(ang)*n.xy; p.xy = piv + q;
    p.y += 0.07*u_gp.y*max(cos(w), 0.0)*u_move*smoothstep(piv.y, 0.0, a_fox.y);
  } else p.y += 0.014*u_gp.z*sin(2.0*u_gait)*u_move;                // the body rides up and down a little on its steps
  // squash and stretch about the ground, then the hop itself
  p.y *= 1.0 + u_hop.y; p.xz *= 1.0 - u_hop.y*0.45; p.y += u_hop.x;
  if (a_tag.y > 2.5) p.y = max(p.y - u_hop.x*0.35*smoothstep(0.35, 0.0, a_fox.y), 0.0);   // legs hang a little in the air
  p *= 0.80; p.xz = rot(u_heading)*p.xz; n.xz = rot(u_heading)*n.xz;
  return p + u_pos;                                           // into the room, paws on the floor
}
// a spiral of grains, the inside turning faster than the rim
vec3 galaxy(float i, vec3 h){ float r = 0.05 + 0.50*pow(h.y, 0.75); float arm = floor(h.x*3.0)/3.0*TAU;
  float ang = arm + r*7.5 + (h.z - 0.5)*0.9*(0.25 + r) + u_t*0.22/(r + 0.25);
  return vec3(cos(ang)*r, (hash1(i*311.0) - 0.5)*0.10*(1.0 - r*1.6), sin(ang)*r); }
vec3 prism(float i, vec3 h){ float e = floor(h.x*18.0); float t = h.y; vec3 p;
  if (e < 12.0) { float k = mod(e, 6.0); float a0 = k/6.0*TAU; float a1 = (k + 1.0)/6.0*TAU;
    p = vec3(mix(cos(a0), cos(a1), t), e < 6.0 ? 0.5 : -0.5, mix(sin(a0), sin(a1), t)); }
  else { float a = (e - 12.0)/6.0*TAU; p = vec3(cos(a), t - 0.5, sin(a)); }
  return p*vec3(0.46, 0.62, 0.46) + (hash3(i*917.0) - 0.5)*0.022; }
// the superformula, sixfold, breathing: a flower of pure arithmetic
float superf(float a, float m, float n1, float n2){ return pow(pow(abs(cos(m*a*0.25)), n2) + pow(abs(sin(m*a*0.25)), n2), -1.0/n1); }
vec3 bloom(float i, vec3 h){ float th = (h.x*2.0 - 1.0)*3.14159265; float ph = asin(h.y*2.0 - 1.0);
  float n1 = 0.75 + 0.35*sin(u_t*0.5); float r1 = superf(th, 6.0, n1, 1.7); float r2 = superf(ph, 3.0, 1.0 + 0.3*cos(u_t*0.37), 1.7);
  vec3 p = vec3(r1*cos(th)*r2*cos(ph), r2*sin(ph), r1*sin(th)*r2*cos(ph)); return p*0.30*(0.97 + 0.06*h.z); }
vec3 knot(float i, vec3 h){ float t = i*TAU; float r = 0.30 + 0.12*cos(3.0*t);
  vec3 c = vec3(r*cos(2.0*t), 0.16*sin(3.0*t), r*sin(2.0*t)); return c*1.05 + (h - 0.5)*0.075*(0.4 + h.z); }
// two strands and their rungs
vec3 helix(float i, vec3 h){ float t = h.y; float a = t*TAU*2.4 + u_t*0.6; float y = (t - 0.5)*1.15;
  if (h.x < 0.74) { float s = h.x < 0.37 ? 0.0 : 3.14159265; return vec3(cos(a + s)*0.24, y, sin(a + s)*0.24) + (hash3(i*71.0) - 0.5)*0.03; }
  float tr = (floor(t*22.0) + 0.5)/22.0; float ar = tr*TAU*2.4 + u_t*0.6; float u = h.z*2.0 - 1.0;
  return vec3(cos(ar)*0.24*u, (tr - 0.5)*1.15, sin(ar)*0.24*u) + (hash3(i*71.0) - 0.5)*0.012; }
// forms of its own float in the middle of the cube and turn slowly
vec3 own(float k, float i, vec3 h, float id){
  vec3 p = k < 1.5 ? galaxy(i, h) : k < 2.5 ? prism(i, h) : k < 3.5 ? bloom(i, h) : k < 4.5 ? knot(i, h) : helix(i, h);
  float w = u_t*(0.25 + 0.5*h.z) + h.x*TAU; p += vec3(cos(w), sin(w*1.3), sin(w))*0.008*(1.0 + 3.0*h.y);
  float tilt = k < 1.5 ? 0.45 : 0.0; p.yz = rot(tilt)*p.yz;
  float ry = u_t*0.21; p = vec3(p.x*cos(ry) + p.z*sin(ry), p.y, -p.x*sin(ry) + p.z*cos(ry));
  p.y += 0.22 + 0.03*sin(u_t*0.7); return p*1.25;
}
void main(){
  float id = float(gl_VertexID); float i = (id + 0.5)/u_count; vec3 h = hash3(id + 3.0);
  vec3 nf; vec3 pf = fox(nf);
  vec3 a = u_a < 0.5 ? pf : own(u_a, i, h, id);
  vec3 b = u_b < 0.5 ? pf : own(u_b, i, h, id);
  // four beats, each stronger, from 0.56 to 0.86 of the way; then every grain leaves in its own moment, is caught in
  // a vortex, and lands in its new place
  float ph = u_ph;
  float bt = clamp((ph - 0.56)/0.30, 0.0, 1.0); float beat = pow(abs(sin(bt*4.0*3.14159265)), 6.0)*(0.25 + 0.75*bt)*step(0.0001, bt)*step(bt, 0.9999);
  float d0 = 0.865 + 0.05*h.z;
  float snap = smoothstep(d0 + 0.02, d0 + 0.085, ph); snap = snap*snap*(3.0 - 2.0*snap);
  float fly = smoothstep(d0 - 0.015, d0 + 0.03, ph)*(1.0 - smoothstep(d0 + 0.045, d0 + 0.085, ph));
  vec3 p = mix(a, b, snap);
  vec3 heart = u_pos + vec3(0.0, 0.42, 0.0); vec3 centre = vec3(0.0, 0.22, 0.0);   // the middle of the fox; the middle of the room
  vec3 mid = mix(u_a < 0.5 ? heart : centre, u_b < 0.5 ? heart : centre, smoothstep(0.86, 1.0, ph));
  vec3 q = (p - mid)*(1.0 + beat*0.07);
  q.xz = rot(fly*(2.4 + 3.2*h.x))*q.xz;
  q *= 1.0 + fly*(0.20 + 0.65*h.y);
  q.y += fly*0.22*sin(h.x*TAU + u_t*2.0);
  p = mid + q;
  float foxness = ((u_a < 0.5 ? 1.0 - snap : 0.0) + (u_b < 0.5 ? snap : 0.0))*(1.0 - fly);
  gl_Position = u_vp*vec4(p, 1.0);
  if (hash1(id*1.37 + 5.0) < u_corp*foxness*1.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);   // this grain has gone into the body
  float big = a_tag.x > 3.5 ? 0.8 : a_tag.x > 0.5 && a_tag.x < 2.5 ? 1.15 : 1.0;
  gl_PointSize = clamp(u_px*mix(0.85 + 1.2*h.y, 1.55*big, foxness)*(1.0 + beat*0.5 + fly*0.6)/gl_Position.w, 1.0, 9.0);
  // colour: a winter coat; dark eyes and nose; the one live colour is the light in its eye
  vec3 fur = mix(vec3(0.97, 0.975, 0.985), vec3(0.84, 0.89, 0.95), 0.5*h.x*h.x)*(0.88 + 0.12*h.z);
  if (a_tag.x > 2.5 && a_tag.x < 3.5) fur = vec3(0.30, 0.27, 0.28);
  if (a_tag.x > 1.5 && a_tag.x < 2.5) fur = vec3(0.035, 0.035, 0.04);
  if (a_tag.x > 0.5 && a_tag.x < 1.5) fur = vec3(0.05, 0.04, 0.035);
  if (a_tag.x > 3.5) fur = vec3(0.60, 0.95, 1.0);
  float core = smoothstep(0.30, 0.0, length(p - mid));
  vec3 abstract = mix(vec3(0.914, 0.906, 0.886), vec3(0.494, 0.827, 0.875), clamp(core*1.2 + 0.25*sin(h.x*TAU + u_t), 0.0, 1.0))*(0.50 + 0.50*h.x);
  vec3 c = mix(abstract, fur, foxness);
  c = mix(c, vec3(0.55, 0.90, 0.98)*1.25, clamp(beat*0.45 + fly*0.8, 0.0, 1.0));
  v_c = vec4(c, 1.0);
  v_n = mix(normalize(p - mid + 0.0001), nf, foxness);
  // shade from its own body: darker low down and underneath, where light does not reach
  v_ao = mix(1.0, mix(0.50, 1.0, smoothstep(0.02, 0.60, a_fox.y))*mix(0.55, 1.0, smoothstep(-0.95, 0.25, nf.y)), foxness);
  v_lit = a_tag.x > 3.5 ? 0.0 : foxness;                     // the light in the eye is its own
  v_w = p; v_id = id; v_glow = clamp(fly + beat*0.5, 0.0, 1.0);
}`;
const BODY_FS = `#version 300 es
precision highp float;
uniform vec3 u_eye; uniform float u_t;
in vec4 v_c; in vec3 v_n; in float v_lit; in float v_ao; in vec3 v_w; in float v_id; in float v_glow; out vec4 o;
void main(){
  vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d); if (r2 > 0.25) discard;
  float z = sqrt(1.0 - r2*4.0);                                              // each grain is a little ball
  vec3 n = normalize(v_n);
  vec3 v = normalize(u_eye - v_w);
  vec3 L = normalize(vec3(0.50, 0.78, 0.38));
  float key = clamp(dot(n, L)*0.75 + 0.25, 0.0, 1.0);                        // a high light from its front left, wrapped a little
  float fill = max(dot(n, normalize(vec3(-0.65, 0.10, -0.60))), 0.0);       // a cold light from behind
  float sky = n.y*0.5 + 0.5;
  // fur: the hairs lie back along the body and down, and light glances along them
  vec3 lay = vec3(-0.8, -0.5, 0.0); vec3 t = normalize(lay - n*dot(n, lay));
  float th = dot(t, normalize(L + v)); float sheen = pow(sqrt(max(0.0, 1.0 - th*th)), 48.0)*key;
  float coat = smoothstep(0.10, 0.50, v_c.g);                                // not on the eyes or the nose
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.6)*coat;
  float glint = pow(max(sin(u_t*2.3 + v_id*12.9898), 0.0), 40.0)*coat;       // now and then a grain catches the light
  vec3 lit = v_c.rgb*(0.07 + 1.0*key*key + 0.14*sky)*v_ao*(0.82 + 0.18*z)
           + v_c.rgb*vec3(0.30, 0.52, 0.78)*fill*0.5
           + vec3(1.0)*sheen*0.32*v_ao*coat
           + vec3(0.62, 0.90, 1.0)*rim*(0.20 + 0.55*fill)
           + vec3(1.0)*glint*0.5*key;
  vec3 own = v_c.rgb*(0.70 + 0.30*z) + vec3(0.494, 0.827, 0.875)*v_glow*0.5;
  o = vec4(mix(own, lit, v_lit), mix(0.50, 0.04 + rim*0.45 + glint, v_lit) + v_glow*0.5);   // alpha: how much of it glows
}`;

// The fox made flesh: the same melted volumes, this time found by a ray through every pixel, so the body is one
// continuous surface with its own shadows. Fur is the coat's fine grain (stretched noise bends the surface light) and
// a soft edge of loose hairs; the eyes are wet and dark with a catch-light; the nose is wet. It writes real depth, so
// grains, snow and glass pass in front of and behind it correctly. NV, STEPS, SHADOW and AO are set when it is built.
const solidFS = (nv, steps, shadow, ao) => `#version 300 es
precision highp float;
#define NV ${nv}
#define STEPS ${steps}
#define SHADOW ${shadow}
#define AO ${ao}
uniform mat4 u_vp; uniform vec3 u_eye; uniform vec3 u_f; uniform vec3 u_r; uniform vec3 u_u; uniform vec2 u_tan;
uniform vec4 u_vc[NV]; uniform vec4 u_vr[NV]; uniform vec4 u_vt[NV];
uniform vec2 u_look; uniform float u_blink; uniform vec2 u_hop; uniform float u_t; uniform float u_corp;
uniform vec3 u_pos; uniform float u_heading; uniform float u_gait; uniform float u_move; uniform vec4 u_gp;
uniform vec4 u_mir; uniform vec4 u_room;   // drawn as its image in a sheet of plexi: the sheet's normal (x, z), where it stands, how strongly; the room
in vec2 v_uv; out vec4 o;
mat2 rot(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
float hash3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)))*43758.5453); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
const vec3 PIVH = vec3(0.46, 0.72, 0.0); const vec3 PIVT = vec3(-0.50, 0.53, 0.0);
// the walk: each leg swings about its joint, a quarter of a step after the one before; a foot lifts as it comes forward
const vec2 SHOULDER = vec2(0.335, 0.52); const vec2 HIP = vec2(-0.345, 0.55);
float legTurn(float part){ float f = part < 3.5 ? 0.25 : part < 4.5 ? 0.75 : part < 5.5 ? 0.0 : 0.5; return u_gait + f*6.2831853; }
vec3 legSpace(vec3 p, float part){ vec2 piv = part < 4.5 ? SHOULDER : HIP; float w = legTurn(part);
  p.y -= 0.07*u_gp.y*max(cos(w), 0.0)*u_move*smoothstep(piv.y, 0.0, p.y);
  vec2 q = p.xy - piv; q = rot(-0.34*u_gp.x*sin(w)*u_move)*q; return vec3(piv + q, p.z); }
// a point of the room, as the fox's own body sees it (its squash, its hop and its bobbing taken out)
vec3 toFox(vec3 pl){ vec3 p = pl/0.80; p.y -= u_hop.x; p.y /= 1.0 + u_hop.y; p.xz /= 1.0 - u_hop.y*0.45; return p; }
vec3 headSpace(vec3 p){ vec3 q = p - PIVH; q.xy = rot(-(u_look.y + 0.04*sin(u_t*0.61 + 1.0)))*q.xy; q.xz = rot(-(u_look.x + 0.05*sin(u_t*1.31)))*q.xz; return q + PIVH; }
vec3 tailSpace(vec3 p){ vec3 q = p - PIVT; float w = clamp(length(q)/0.72, 0.0, 1.0); q.xz = rot(-(0.30*sin(u_t*0.9) + 0.10*sin(u_t*2.3))*u_gp.w*w*w)*q.xz; q.y -= (0.04*sin(u_t*1.1 + 0.6) + u_hop.x*0.5)*w; return q + PIVT; }
float ell(vec3 q, vec3 r){ float k0 = length(q/r); float k1 = length(q/(r*r)); return k0*(k0 - 1.0)/max(k1, 1e-6); }
vec3 toLocal(vec3 p, vec4 t){ float x1 = p.x*t.x + p.y*t.y; float y1 = -p.x*t.y + p.y*t.x; return vec3(x1, y1*t.z + p.z*t.w, -y1*t.w + p.z*t.z); }
// the coat (fox space)
float coat(vec3 p, vec3 ph, vec3 pt, vec3 l3, vec3 l4, vec3 l5, vec3 l6){
  float d = 1e9;
  for (int i = 0; i < NV; i++) { float g = u_vr[i].w;
    vec3 q = g < 0.5 ? p : g < 1.5 ? ph : g < 2.5 ? pt : g < 3.5 ? l3 : g < 4.5 ? l4 : g < 5.5 ? l5 : l6;
    float b = ell(toLocal(q - u_vc[i].xyz, u_vt[i]), u_vr[i].xyz); float k = u_vc[i].w; float h = max(k - abs(d - b), 0.0)/k; d = min(d, b) - h*h*k*0.25; }
  return d;
}
// the whole animal, at a point given in its own standing frame. m: what was hit, 0 coat, 1 eye, 2 nose
float fox(vec3 pl, out float m){
  vec3 legs = toFox(pl);
  vec3 p = legs - vec3(0.0, 0.014*u_gp.z*sin(2.0*u_gait)*u_move, 0.0);
  vec3 ph = headSpace(p); vec3 pt = tailSpace(p);
  float d = coat(p, ph, pt, legSpace(legs, 3.0), legSpace(legs, 4.0), legSpace(legs, 5.0), legSpace(legs, 6.0)); m = 0.0;
  float lid = 1.0 - u_blink;
  float e = min(length((ph - vec3(0.772, 0.943, 0.086))/vec3(1.0, lid + 0.02, 1.0)), length((ph - vec3(0.772, 0.943, -0.086))/vec3(1.0, lid + 0.02, 1.0))) - 0.0215;
  if (e < d) { d = e; m = 1.0; }
  float nz = ell(ph - vec3(0.992, 0.858, 0.0), vec3(0.025, 0.022, 0.028));
  if (nz < d) { d = nz; m = 2.0; }
  return d*0.80;
}
float foxOnly(vec3 pw){ float m; return fox(pw, m); }
vec3 gradient(vec3 p){ vec2 e = vec2(0.0018, 0.0); return normalize(vec3(foxOnly(p + e.xyy) - foxOnly(p - e.xyy), foxOnly(p + e.yxy) - foxOnly(p - e.yxy), foxOnly(p + e.yyx) - foxOnly(p - e.yyx))); }
// hairs: noise drawn out along the way the coat lies
float hairs(vec3 p){ vec3 lay = normalize(vec3(-0.8, -0.5, 0.0)); vec3 q = p*150.0 - lay*dot(p*150.0, lay)*0.86; return n3(q); }
void main(){
  vec2 ndc = v_uv*2.0 - 1.0;
  vec3 rdw = normalize(u_f + u_r*ndc.x*u_tan.x + u_u*ndc.y*u_tan.y);
  if (u_mir.w > 0.0) {                                       // an image is seen only through its own sheet
    float tp = (u_mir.z - dot(u_eye.xz, u_mir.xy))/dot(rdw.xz, u_mir.xy); vec3 hit = u_eye + rdw*tp;
    if (tp < 0.0 || abs(hit.x) > u_room.x + 0.001 || abs(hit.z) > u_room.y + 0.001 || hit.y < u_room.z || hit.y > u_room.w) discard;
  }
  // everything below happens in the fox's own standing frame: the ray is turned into it
  vec3 ro = u_eye - u_pos; ro.xz = rot(-u_heading)*ro.xz;
  vec3 rd = rdw; rd.xz = rot(-u_heading)*rd.xz;
  // only where the ray can meet the animal: a box round it
  vec3 lo = vec3(-1.06, -0.02, -0.32), hi = vec3(0.86, 1.00 + u_hop.x, 0.32);
  vec3 t0 = (lo - ro)/rd, t1 = (hi - ro)/rd; vec3 tn = min(t0, t1), tf = max(t0, t1);
  float tN = max(max(tn.x, tn.y), max(tn.z, 0.0)), tF = min(tf.x, min(tf.y, tf.z));
  if (tN >= tF) discard;
  float t = tN; float m = 0.0; float d = 1.0; float near = 1e9; float tNear = tN; bool hit = false;
  for (int i = 0; i < STEPS; i++) {
    d = fox(ro + rd*t, m);
    if (d < near) { near = d; tNear = t; }
    if (d < 0.0012) { hit = true; break; }
    t += max(d*0.9, 0.003);
    if (t > tF) break;
  }
  vec3 p; float soft = 1.0;
  if (!hit) {
    // a ray that only brushes past: loose hairs at the edge of the coat
    if (near > 0.022) discard;
    p = ro + rd*tNear;
    float edge = 1.0 - near/0.022;
    if (hairs(p)*edge < 0.42 + 0.3*hash(gl_FragCoord.xy)) discard;
    soft = 0.75; m = 0.0;
  } else p = ro + rd*t;
  if (hash(gl_FragCoord.xy + 7.0) > u_corp) discard;                  // it comes together grain by grain
  vec3 n = gradient(p);
  vec3 v = -rd;
  vec3 L = normalize(vec3(0.50, 0.78, 0.38)); L.xz = rot(-u_heading)*L.xz;
  vec3 Lb = normalize(vec3(-0.65, 0.10, -0.60)); Lb.xz = rot(-u_heading)*Lb.xz;
  // its own shadow, soft
  float sh = 1.0;
#if SHADOW > 0
  { float ts = 0.02; for (int i = 0; i < SHADOW; i++) { float ds = foxOnly(p + n*0.004 + L*ts); sh = min(sh, 10.0*ds/ts); ts += clamp(ds, 0.012, 0.08); if (sh < 0.02 || ts > 0.7) break; } sh = clamp(sh, 0.0, 1.0); }
#endif
  float occ = 1.0;
#if AO > 0
  { float a = 0.0; float w = 1.0; for (int i = 1; i <= 4; i++) { float h = 0.018*float(i); a += w*(h - foxOnly(p + n*h)); w *= 0.6; } occ = clamp(1.0 - 9.0*a, 0.0, 1.0); }
#endif
  float ground = smoothstep(0.0, 0.38, p.y);                        // darker by its feet, where the bed takes the light
  vec3 col;
  float glow = 0.0;
  if (m < 0.5) {
    // the coat: fine hairs break up the light; they glance along their length; light comes through at the edges
    float hz = hairs(p); float hz2 = hairs(p + 0.013);
    vec3 lay = vec3(-0.8, -0.5, 0.0); vec3 tng = normalize(lay - n*dot(n, lay));
    vec3 nf = normalize(n + tng*(hz - 0.5)*0.8 + cross(n, tng)*(hz2 - 0.5)*0.8);
    float key = clamp(dot(nf, L)*0.72 + 0.28, 0.0, 1.0);
    float skyl = nf.y*0.5 + 0.5;
    float th = dot(tng, normalize(L + v)); float sheen = pow(sqrt(max(0.0, 1.0 - th*th)), 36.0);
    float rim = pow(1.0 - max(dot(n, v), 0.0), 2.4);
    float back = max(dot(n, Lb), 0.0);
    vec3 fur = mix(vec3(0.955, 0.955, 0.965), vec3(0.82, 0.87, 0.93), 0.6*n3(p*9.0))*(0.80 + 0.20*hz);
    // the insides of the ears, and a shade round the muzzle
    vec3 ph = headSpace(toFox(p));
    float ear = smoothstep(1.0, 1.05, ph.y)*smoothstep(0.585, 0.615, ph.x)*smoothstep(0.075, 0.0, abs(abs(ph.z) - 0.118));
    fur = mix(fur, vec3(0.36, 0.30, 0.31), ear*0.85);
    vec3 direct = vec3(1.0, 0.975, 0.93)*key*key*mix(0.30, 1.0, sh);
    vec3 ambient = vec3(0.42, 0.56, 0.74)*0.27*skyl + vec3(0.494, 0.827, 0.875)*0.05 + vec3(0.30, 0.30, 0.33)*0.16*(1.0 - skyl);
    col = fur*(direct + ambient*occ)*mix(0.70, 1.0, ground)*occ*0.84;
    col += vec3(1.0)*sheen*0.22*sh*key;
    col += vec3(0.60, 0.86, 1.0)*rim*(0.16 + 0.50*back)*occ;            // light coming through the edge of the coat
    col += fur*vec3(0.30, 0.50, 0.78)*back*0.30;
    glow = rim*0.35*back;
  } else {
    vec3 h = normalize(L + v);
    float spec = pow(max(dot(n, h), 0.0), m < 1.5 ? 180.0 : 60.0);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 base = m < 1.5 ? mix(vec3(0.020, 0.014, 0.010), vec3(0.20, 0.11, 0.04), smoothstep(0.55, 0.95, dot(n, normalize(v + vec3(0.0, 0.15, 0.0))))*0.0 + 0.12) : vec3(0.022, 0.022, 0.026);
    col = base*(0.35 + 0.65*max(dot(n, L), 0.0)) + vec3(1.0)*spec*(m < 1.5 ? 1.6 : 0.55) + vec3(0.494, 0.827, 0.875)*fres*(m < 1.5 ? 0.38 : 0.10) + vec3(0.35, 0.5, 0.7)*fres*0.12;
    glow = m < 1.5 ? spec*1.2 + fres*0.25 : spec*0.2;                  // the one live colour: the light in its eye
  }
  col *= soft;
  vec3 pw = p; pw.xz = rot(u_heading)*pw.xz; pw += u_pos;
  vec4 clip = u_vp*vec4(pw, 1.0);
  gl_FragDepth = clamp(clip.z/clip.w*0.5 + 0.5, 0.0, 1.0);
  o = u_mir.w > 0.0 ? vec4(col*u_mir.w*vec3(0.80, 0.92, 1.0), 0.0) : vec4(col, glow);
}`;

// The office: a quiet glass room. Its floor is poured grey, polished enough to hold a pale likeness of what stands
// on it. Its walls are sheets of plexi that cannot be seen, except where the animal comes close to one.
const ROOM_VS = `#version 300 es
precision highp float;
uniform mat4 u_vp;
in vec3 a_pos; in vec3 a_nrm;
out vec3 v_p; out vec3 v_n;
void main(){ v_p = a_pos; v_n = a_nrm; gl_Position = u_vp*vec4(a_pos, 1.0); }`;
const ROOMFLOOR_FS = `#version 300 es
precision highp float;
uniform vec3 u_eye; uniform vec3 u_pos; uniform float u_heading; uniform float u_fox; uniform float u_ripple; uniform vec4 u_hand;
in vec3 v_p; in vec3 v_n; out vec4 o;
mat2 rot(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  vec2 p = v_p.xz;
  float n = n2(p*6.0)*0.6 + n2(p*27.0)*0.4;
  vec3 c = vec3(0.150, 0.152, 0.158)*(0.84 + 0.24*n);                       // poured grey
  vec2 g = abs(fract(p/1.2 + 0.5) - 0.5)*1.2;
  c *= 1.0 - 0.40*(1.0 - smoothstep(0.0, 0.010, min(g.x, g.y)));             // the joints between slabs
  vec3 v = normalize(u_eye - v_p);
  float spec = pow(max(dot(reflect(-v, vec3(0.0, 1.0, 0.0)), normalize(vec3(0.50, 0.78, 0.38))), 0.0), 20.0);
  float graze = pow(1.0 - max(v.y, 0.0), 4.0);
  c += vec3(0.75, 0.85, 1.0)*spec*0.16*(0.7 + 0.3*n) + vec3(0.494, 0.827, 0.875)*graze*0.045;   // the polish
  vec2 d = rot(-u_heading)*(p - u_pos.xz);                                   // along and across the animal
  c *= 1.0 - 0.66*u_fox*exp(-(pow((d.x + 0.08)/0.60, 2.0) + pow(d.y/0.23, 2.0)));               // its shadow
  c += vec3(0.92)*u_fox*exp(-(pow((d.x + 0.08)/0.78, 2.0) + pow(d.y/0.36, 2.0)))*(0.05 + 0.30*graze);   // its likeness in the polish
  float r = length(p - u_pos.xz);
  c += vec3(0.494, 0.827, 0.875)*exp(-pow((r - 0.25 - u_ripple*2.4)*6.0, 2.0))*exp(-u_ripple*2.0)*0.35;   // where it lands
  float hh = max(u_hand.y - v_p.y, 0.0);                                    // a hand over the floor lights it, the more the lower it is
  c += vec3(0.494, 0.827, 0.875)*u_hand.w*exp(-dot(p - u_hand.xz, p - u_hand.xz)/(0.05 + 0.20*hh))*0.22/(1.0 + 3.0*hh);
  o = vec4(c, 0.0);
}`;
const WALL_FS = `#version 300 es
precision highp float;
uniform vec3 u_eye; uniform vec3 u_pos; uniform float u_fox; uniform vec2 u_y; uniform vec4 u_hand;
in vec3 v_p; in vec3 v_n; out vec4 o;
void main(){
  float d = length(v_p - (u_pos + vec3(0.0, 0.40, 0.0)));
  float show = smoothstep(1.55, 0.30, d)*u_fox;                              // only where the animal is close
  show = max(show, smoothstep(1.05, 0.15, length(v_p - u_hand.xyz))*u_hand.w*0.85);   // or a hand
  if (show < 0.004) discard;
  vec3 v = normalize(u_eye - v_p);
  float fres = pow(1.0 - abs(dot(v, v_n)), 2.5);
  float u = abs(v_n.x) > 0.5 ? v_p.z : v_p.x;
  float seam = 1.0 - smoothstep(0.0, 0.010, abs(fract(u/1.2 + 0.5) - 0.5)*1.2);          // where two sheets meet
  float rail = 1.0 - smoothstep(0.0, 0.012, min(abs(v_p.y - u_y.x), abs(v_p.y - u_y.y))); // the floor and the top rail
  float streak = pow(0.5 + 0.5*sin((u + v_p.y*0.7)*4.6), 7.0);                            // a light lying across the sheet
  vec3 col = vec3(0.62, 0.80, 0.90)*(0.055 + 0.26*fres + 0.13*streak)*show + vec3(0.90, 0.95, 1.0)*(seam*0.20 + rail*0.42)*show*show;
  col += vec3(0.95)*smoothstep(0.75, 0.15, d)*0.04*u_fox;                    // its own pale likeness in the sheet
  o = vec4(col, (seam + rail)*show*0.35);
}`;

// snow: it falls everywhere, slowly, each flake on its own small wander
const SNOW_VS = `#version 300 es
precision highp float;
uniform mat4 u_vp; uniform float u_t; uniform float u_px; uniform vec3 u_room;
out vec4 v_c;
${HASH}
void main(){
  float id = float(gl_VertexID); vec3 h = hash3(id + 0.5); vec3 g = hash3(id + 91.0);
  float y = 5.5 - mod(h.y*7.0 + u_t*(0.16 + 0.24*g.x), 7.0);
  vec3 p = vec3((h.x - 0.5)*14.0 + 0.35*sin(y*0.7 + id*0.3 + u_t*0.3), y, (h.z - 0.5)*14.0 + 0.30*cos(y*0.6 + id*0.7));
  gl_Position = u_vp*vec4(p, 1.0);
  if (abs(p.x) < u_room.x && abs(p.z) < u_room.y && p.y < u_room.z) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);   // it does not snow indoors
  gl_PointSize = clamp(u_px*(0.012 + 0.022*g.y)/gl_Position.w, 1.0, 5.0);
  float a = smoothstep(-0.83, -0.4, y)*(0.6 + 0.4*sin(u_t*3.0 + id));
  v_c = vec4(vec3(0.914, 0.906, 0.886), (0.22 + 0.5*g.z)*a);
}`;

// points from a buffer: cells of the ring, beads of the helix, stars, the particles of the slabs
const PTS_VS = `#version 300 es
precision highp float;
uniform mat4 u_vp; uniform float u_px;
in vec3 a_pos; in vec4 a_col; in vec2 a_kind;
out vec4 v_c; out float v_shape;
void main(){ gl_Position = u_vp*vec4(a_pos, 1.0); gl_PointSize = clamp(u_px*a_kind.x/gl_Position.w, 1.0, 48.0); v_c = a_col; v_shape = a_kind.y; }`;
const PTS_FS = `#version 300 es
precision highp float;
in vec4 v_c; in float v_shape; out vec4 o;
void main(){
  vec2 d = gl_PointCoord - 0.5; float a;
  if (v_shape < 0.5) a = smoothstep(0.5, 0.2, length(d));
  else { vec2 q = abs(d); float h = max(q.x*0.5 + q.y*0.8660254, q.x); // flat-top hex
    a = v_shape < 1.5 ? 1.0 - smoothstep(0.40, 0.44, h) : (1.0 - smoothstep(0.40, 0.44, h))*smoothstep(0.30, 0.34, h); }
  o = vec4(v_c.rgb*v_c.a*a, a);
}`;

const LINE_VS = `#version 300 es
precision highp float;
uniform mat4 u_vp;
in vec3 a_pos; in vec4 a_col; in float a_len;
out vec4 v_c; out float v_len;
void main(){ gl_Position = u_vp*vec4(a_pos, 1.0); v_c = a_col; v_len = a_len; }`;
const LINE_FS = `#version 300 es
precision highp float;
uniform float u_t;
in vec4 v_c; in float v_len; out vec4 o;
void main(){ float a = 1.0; if (v_len >= 0.0) { float f = fract(v_len*2.6 - u_t/1.2); a = 0.30 + 0.70*step(f, 0.25); } o = vec4(v_c.rgb*v_c.a*a, 1.0); }`;

// a slab's face: one of the lab's fields as a texture inside a hex
const SLAB_VS = `#version 300 es
precision highp float;
uniform mat4 u_vp; uniform mat4 u_m;
in vec2 a_p;
out vec2 v_p;
void main(){ v_p = a_p; gl_Position = u_vp*u_m*vec4(a_p, 0.0, 1.0); }`;
const SLAB_FS = `#version 300 es
precision highp float;
uniform sampler2D u_s; uniform float u_top; uniform float u_mode; uniform vec3 u_tint; uniform float u_fade;
in vec2 v_p; out vec4 o;
void main(){
  if (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453) > u_fade) discard;   // dissolves as the eye comes near
  vec2 uv = v_p*0.5 + 0.5;
  float v = texture(u_s, uv).r/u_top;
  if (u_mode > 0.5) v = texture(u_s, uv).g/u_top;
  v = clamp(v, 0.0, 1.0);
  vec2 q = abs(v_p); float h = max(q.x*0.5 + q.y*0.8660254, q.x);
  if (h > 0.84) discard;
  vec3 c = mix(vec3(0.031, 0.031, 0.039), u_tint, pow(v, 0.8));
  o = vec4(c, 0.0);
}`;

const FACE_VS = `#version 300 es
precision highp float;
uniform mat4 u_vp; uniform vec3 u_eye;
in vec3 a_pos; in vec3 a_nrm;
out float v_f; out vec3 v_p;
void main(){ gl_Position = u_vp*vec4(a_pos, 1.0); vec3 v = normalize(u_eye - a_pos); v_f = pow(1.0 - abs(dot(v, a_nrm)), 3.0); v_p = a_pos; }`;
const FACE_FS = `#version 300 es
precision highp float;
uniform float u_t;
in float v_f; in vec3 v_p; out vec4 o;
void main(){
  float sweep = mod(u_t*0.33, 5.0) - 2.5;                                  // a streak of light crosses the glass
  float band = exp(-pow((dot(v_p, normalize(vec3(1.0, 0.6, 0.3))) - sweep)*4.5, 2.0));
  o = vec4(vec3(0.553, 0.573, 0.592)*(0.012 + 0.10*v_f) + vec3(0.62, 0.90, 1.0)*band*(0.025 + 0.11*v_f), band*0.25);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
uniform sampler2D u_s; uniform vec2 u_dir; uniform float u_cut;
in vec2 v_uv; out vec4 o;
void main(){
  vec3 c = vec3(0.0); float w[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  for (int i = -4; i <= 4; i++) { vec4 t = texture(u_s, v_uv + u_dir*float(i)); vec3 s = u_cut > 0.5 ? t.rgb*min(t.a, 1.0) : t.rgb; c += s*w[abs(i)]; }
  o = vec4(c, 1.0);
}`;
const FINAL_FS = `#version 300 es
precision highp float;
uniform sampler2D u_s; uniform sampler2D u_b; uniform float u_t; uniform vec2 u_res; uniform float u_bloom; uniform float u_lens;
in vec2 v_uv; out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
void main(){
  vec2 d = v_uv - 0.5; float r2 = dot(d, d);
  vec2 off = d*r2*0.010*u_lens;                                                    // the lens parts the colours a little, toward the edge
  vec3 c = vec3(texture(u_s, v_uv + off).r, texture(u_s, v_uv).g, texture(u_s, v_uv - off).b);
  vec3 glow = texture(u_b, v_uv).rgb;
  c += glow*u_bloom;
  c *= 1.12;
  c = (c*(2.51*c + 0.03))/(c*(2.43*c + 0.59) + 0.14);                       // a film-like shoulder
  c *= 1.0 - r2*0.95*u_lens;                                                       // the suit darkens toward the edge
  c += (hash(gl_FragCoord.xy + fract(u_t)*91.0) - 0.5)*0.012*u_lens;
  o = vec4(max(c, 0.0), 1.0);
}`;

// ---------- the arctic fox ----------
// A standing arctic fox in its winter coat: a compact, deep-furred body, short legs, a thick neck, a round ruffed head
// with a short muzzle, small rounded ears set well apart, and a long, low, very bushy tail.
// It is modelled as soft volumes (stretched balls) melted into ONE smooth surface (a smooth union of their distance
// fields). Points are thrown onto that surface and each keeps the direction the surface faces there, so it can be lit.
// Eyes, nose and the insides of the ears are small volumes set onto the finished coat.
// Fox space: x toward the nose, y up, z to its left; it stands on y = 0.
const FOX = (() => {
  const coat = [];
  const detail = [];
  const vol = (list, c, r, o = {}) => {
    const e = { c, r, rz: o.rz || 0, rx: o.rx || 0, k: o.k ?? 0.085, fur: o.fur ?? 0.02, tag: o.tag || 0, part: o.part || 0 };
    const [cz, sz, cx, sx] = [Math.cos(e.rz), Math.sin(e.rz), Math.cos(e.rx), Math.sin(e.rx)];
    e.out = (p) => {
      const y1 = p[1] * cx - p[2] * sx;
      return [p[0] * cz - y1 * sz, p[0] * sz + y1 * cz, p[1] * sx + p[2] * cx];
    };
    e.in = (p) => {
      const y1 = -p[0] * sz + p[1] * cz;
      return [p[0] * cz + p[1] * sz, y1 * cx + p[2] * sx, -y1 * sx + p[2] * cx];
    };
    // distance to the stretched ball (a close estimate, exact on the surface)
    e.d = (p) => {
      const q = e.in([p[0] - e.c[0], p[1] - e.c[1], p[2] - e.c[2]]);
      const k0 = Math.hypot(q[0] / e.r[0], q[1] / e.r[1], q[2] / e.r[2]);
      const k1 = Math.hypot(q[0] / (e.r[0] * e.r[0]), q[1] / (e.r[1] * e.r[1]), q[2] / (e.r[2] * e.r[2]));
      return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(...e.r);
    };
    e.area = 4 * Math.PI * Math.pow((Math.pow(r[0] * r[1], 1.6) + Math.pow(r[0] * r[2], 1.6) + Math.pow(r[1] * r[2], 1.6)) / 3, 1 / 1.6);
    list.push(e);
  };
  const C = (c, r, o) => vol(coat, c, r, o);
  // trunk: deep in the chest, lighter behind, a soft underline
  C([0.0, 0.55, 0], [0.5, 0.232, 0.212], { fur: 0.03 });
  C([0.29, 0.57, 0], [0.235, 0.262, 0.214], { fur: 0.038 });
  C([-0.34, 0.555, 0], [0.24, 0.245, 0.212], { fur: 0.032 });
  C([0.0, 0.455, 0], [0.38, 0.16, 0.175], { fur: 0.04 });
  // neck and head: a wedge-shaped head, the muzzle long and tapering to a small nose
  C([0.47, 0.735, 0], [0.175, 0.215, 0.165], { rz: -0.55, fur: 0.04, part: 1 });
  C([0.65, 0.905, 0], [0.152, 0.14, 0.15], { fur: 0.016, part: 1 });
  C([0.69, 0.945, 0], [0.1, 0.075, 0.108], { fur: 0.012, part: 1, k: 0.05 });
  for (const z of [-1, 1]) C([0.615, 0.845, z * 0.104], [0.1, 0.092, 0.07], { fur: 0.04, part: 1 });
  C([0.795, 0.872, 0], [0.12, 0.058, 0.062], { rz: -0.14, fur: 0.006, part: 1, k: 0.05 });
  C([0.895, 0.858, 0], [0.085, 0.041, 0.044], { rz: -0.1, fur: 0.004, part: 1, k: 0.04 });
  C([0.962, 0.85, 0], [0.036, 0.03, 0.032], { fur: 0.002, part: 1, k: 0.025 });
  // ears: upright, wide at the base, coming to a point
  for (const z of [-1, 1]) {
    C([0.585, 1.045, z * 0.112], [0.046, 0.082, 0.07], { rx: z * 0.22, rz: 0.12, fur: 0.01, part: 1, k: 0.035 });
    C([0.575, 1.135, z * 0.128], [0.024, 0.07, 0.036], { rx: z * 0.22, rz: 0.12, fur: 0.006, part: 1, k: 0.035 });
  }
  // legs: slender under the coat; small round paws
  for (const z of [-1, 1]) {
    const fore = z > 0 ? 3 : 4; // parts 3 to 6: left fore, right fore, left hind, right hind (each walks by itself)
    const hind = z > 0 ? 5 : 6;
    C([0.335, 0.27, z * 0.108], [0.056, 0.285, 0.06], { fur: 0.014, part: fore, k: 0.055 });
    C([0.37, 0.034, z * 0.108], [0.074, 0.038, 0.058], { fur: 0.008, part: fore, k: 0.03 });
    C([-0.345, 0.4, z * 0.138], [0.15, 0.2, 0.092], { rz: 0.25, fur: 0.026, part: hind, k: 0.07 });
    C([-0.405, 0.18, z * 0.128], [0.05, 0.185, 0.05], { rz: -0.2, fur: 0.012, part: hind, k: 0.05 });
    C([-0.34, 0.034, z * 0.128], [0.074, 0.038, 0.058], { fur: 0.008, part: hind, k: 0.03 });
  }
  // the tail: a long, full brush, held low, rounded at the tip
  C([-0.56, 0.5, 0], [0.14, 0.108, 0.108], { rz: 0.4, fur: 0.045, part: 2 });
  C([-0.84, 0.4, 0], [0.4, 0.158, 0.158], { rz: 0.36, fur: 0.07, part: 2 });
  C([-1.16, 0.275, 0], [0.12, 0.1, 0.1], { rz: 0.34, fur: 0.055, part: 2, k: 0.07 });
  // details: tag 1 eye, 2 nose, 3 inside of the ear, 4 the light in the eye
  const D = (c, r, o) => vol(detail, c, r, o);
  for (const z of [-1, 1]) {
    D([0.772, 0.943, z * 0.086], [0.021, 0.019, 0.018], { tag: 1, part: 1 });
    D([0.786, 0.952, z * 0.091], [0.0065, 0.0065, 0.0065], { tag: 4, part: 1 });
    D([0.612, 1.06, z * 0.116], [0.014, 0.075, 0.04], { rx: z * 0.22, rz: 0.12, tag: 3, part: 1 });
  }
  D([0.992, 0.858, 0], [0.024, 0.022, 0.027], { tag: 2, part: 1 });
  // the whole coat: a smooth union
  const surface = (p) => {
    let d = 1e9;
    for (const e of coat) {
      const b = e.d(p);
      const h = Math.max(e.k - Math.abs(d - b), 0) / e.k;
      d = Math.min(d, b) - h * h * e.k * 0.25;
    }
    return d;
  };
  const facing = (p) => {
    const h = 0.002;
    const f = surface(p);
    const g = [surface([p[0] + h, p[1], p[2]]) - f, surface([p[0], p[1] + h, p[2]]) - f, surface([p[0], p[1], p[2] + h]) - f];
    const l = Math.hypot(g[0], g[1], g[2]) || 1;
    return { f, n: [g[0] / l, g[1] / l, g[2] / l], slope: l / h };
  };
  return { coat, detail, surface, facing };
})();
function foxCloud(count, seed = 7) {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const onBall = (e) => {
    const u = rand() * 2 - 1;
    const th = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const w = e.out([s * Math.cos(th) * e.r[0], u * e.r[1], s * Math.sin(th) * e.r[2]]);
    return [e.c[0] + w[0], e.c[1] + w[1], e.c[2] + w[2]];
  };
  const out = new Float32Array(count * 8);
  let n = 0;
  // the details first: about one grain in sixteen, enough for an eye to read
  const nDetail = Math.round(count * 0.06);
  const dArea = FOX.detail.reduce((s, e) => s + e.area * (e.tag === 4 ? 6 : e.tag === 1 ? 3 : 1), 0);
  for (const e of FOX.detail) {
    const want = Math.round((nDetail * e.area * (e.tag === 4 ? 6 : e.tag === 1 ? 3 : 1)) / dArea);
    for (let i = 0, tries = 0; i < want && tries < want * 30; tries++) {
      const p = onBall(e);
      if (FOX.surface(p) < -0.004) continue; // sunk in the coat
      if (e.tag === 3 && p[0] < e.c[0] + 0.004) continue; // the inside of an ear shows only from the front
      const q = e.in([p[0] - e.c[0], p[1] - e.c[1], p[2] - e.c[2]]);
      let nl = [q[0] / (e.r[0] * e.r[0]), q[1] / (e.r[1] * e.r[1]), q[2] / (e.r[2] * e.r[2])];
      const l = Math.hypot(...nl);
      nl = e.out([nl[0] / l, nl[1] / l, nl[2] / l]);
      out.set([p[0], p[1], p[2], nl[0], nl[1], nl[2], e.tag, e.part], n++ * 8);
      i++;
    }
  }
  // the coat: start on one of the volumes, slide onto the melted surface
  const total = FOX.coat.reduce((s, e) => s + e.area, 0);
  let tries = 0;
  while (n < count && tries++ < count * 6) {
    let pick = rand() * total;
    let e = FOX.coat[0];
    for (const f of FOX.coat) {
      if ((pick -= f.area) <= 0) {
        e = f;
        break;
      }
    }
    let p = onBall(e);
    let g = FOX.facing(p);
    for (let it = 0; it < 3 && Math.abs(g.f) > 0.0015; it++) {
      const step = g.f / Math.max(0.5, g.slope);
      p = [p[0] - g.n[0] * step, p[1] - g.n[1] * step, p[2] - g.n[2] * step];
      g = FOX.facing(p);
    }
    if (Math.abs(g.f) > 0.004 || p[1] < 0) continue;
    // whose fur is it: the volume it lies nearest
    let near = e;
    let nd = 1e9;
    for (const f of FOX.coat) {
      const d = f.d(p);
      if (d < nd) ((nd = d), (near = f));
    }
    const fur = near.fur * rand() * rand();
    out.set([p[0] + g.n[0] * fur, p[1] + g.n[1] * fur, p[2] + g.n[2] * fur, g.n[0], g.n[1], g.n[2], 0, near.part], n++ * 8);
  }
  return out.subarray(0, n * 8);
}

// ---------- the scene ----------
const SLABS = [
  { key: 'x0', name: 'Instruments', note: 'the field, read as bodies' },
  { key: 'x1', name: 'Update order', note: 'waves, one cell at a time' },
  { key: 'x2', name: 'Conservation', note: 'matter only moved' },
  { key: 'x3', name: 'Bodies', note: 'the turning law' },
  { key: 'cost', name: 'Existence cost', note: 'limp grains are dim' },
  { key: 'x4', name: 'Healing', note: 'a wound, bridged' },
];
// solid: how the fox made flesh is drawn. 0 = not at all (it stays grains: phones), else [steps, shadow steps, hollows]
const QUALITY = {
  low: { body: 26000, bed: 120, scale: 0.75, bloom: false, sims: 1, snow: 1500, solid: null },
  mid: { body: 70000, bed: 190, scale: 1, bloom: true, sims: 2, snow: 4000, solid: [56, 10, 1] },
  high: { body: 150000, bed: 256, scale: 1, bloom: true, sims: 3, snow: 8000, solid: [80, 18, 1] },
};

export async function open3d({ data, lab, keep, onClose, quality, scene: sceneWanted }) {
  // plain (the default): the room and nothing else, in a black void. full: the sky, the lab's tiles, the ring, the helix too.
  const plain = sceneWanted !== 'full';
  const root = document.createElement('div');
  root.id = 'view3d';
  root.classList.toggle('plain', plain);
  root.innerHTML = '<canvas></canvas><div class="labels"></div><div class="hud tl"><b>Sand pet</b><span>3D view</span></div><div class="hud bl"><span class="data" id="v3-read"></span></div><div class="tablet" id="v3-tab"><button type="button" class="grip" id="v3-grip" aria-expanded="false" aria-controls="v3-pane"><i></i><span>Traits</span></button><div class="pane" id="v3-pane" inert><section><h3>Character <em>behaviour</em></h3><svg id="v3-w1"></svg></section><section><h3>Movement <em>animation</em></h3><svg id="v3-w2"></svg></section><div class="hoststrip" id="v3-host" aria-live="off"><b id="v3-does"></b><span id="v3-drives"></span><button type="button" id="v3-hostfile">Host file</button></div><footer><span class="data" id="v3-trait">Drag a point, or anywhere on a wheel. 10 is the animal as it was made.</span><button type="button" id="v3-made">As made</button></footer></div></div><aside class="moves" id="v3-moves" hidden></aside><aside class="livebox" id="v3-livebox" hidden><h3>Live</h3><p>One device shows its hand; others with this page open watch it. Only the hand’s points are sent, sealed with the pairing code. The camera’s picture is never sent.</p><div class="lv-part"><button type="button" id="lv-share" aria-pressed="false">Share this hand</button><output id="lv-code" aria-label="Pairing code"></output></div><div class="lv-part"><label for="lv-in">Pairing code</label><input id="lv-in" inputmode="latin" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="XXXX-XXXX"><button type="button" id="lv-watch" aria-pressed="false">Watch</button></div><div class="lv-part lv-me"><label for="lv-name">This device is called</label><input id="lv-name" maxlength="40" autocomplete="off" spellcheck="false"></div><div class="lv-part" id="lv-keep" hidden><button type="button" id="lv-remember">Remember this pairing</button></div><ul class="lv-known" id="lv-known" aria-label="Remembered devices"></ul><p class="lv-said" role="status"></p></aside><div class="hud livechip" id="v3-livechip" hidden></div><div class="hud cam" id="v3-cam" hidden><div class="eye"></div><span class="data" id="v3-camsaid"></span><button type="button" id="v3-flip">Other camera</button></div><div class="hud br"><button type="button" id="v3-live" aria-pressed="false" aria-controls="v3-livebox" title="Show this hand on another device, or watch one">Live</button><button type="button" id="v3-kez" aria-pressed="false" title="The hand’s own view">Kéz</button><button type="button" id="v3-palm" aria-pressed="false" title="The hand turned as you see your own">Palm away</button><button type="button" id="v3-learn" aria-pressed="false" aria-controls="v3-moves">Learn</button><button type="button" id="v3-away" aria-pressed="false">Away</button><button type="button" id="v3-hand" aria-pressed="false">Hand</button><button id="v3-q">Quality</button><button id="v3-close">Close</button></div><div class="callout" hidden><b></b><span></span></div>';
  document.body.append(root);
  const canvas = root.querySelector('canvas');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) {
    root.remove();
    throw new Error('this browser has no WebGL2');
  }
  const floatOK = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('OES_texture_float_linear');
  const halfLinear = true; // half floats filter linearly in WebGL2

  let q = quality && QUALITY[quality] ? quality : matchMedia('(pointer: coarse)').matches ? 'low' : 'mid';
  let Q = QUALITY[q];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- programs ----
  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('program: ' + gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
      u[n] = gl.getUniformLocation(p, n);
    }
    return { p, u };
  }
  const P = {
    rd: program(FULL_VS, RD_FS), floor: program(FLOOR_VS, FLOOR_FS), body: program(BODY_VS, BODY_FS),
    pts: program(PTS_VS, PTS_FS), line: program(LINE_VS, LINE_FS), slab: program(SLAB_VS, SLAB_FS), roomFloor: program(ROOM_VS, ROOMFLOOR_FS), wall: program(ROOM_VS, WALL_FS),
    blur: program(FULL_VS, BLUR_FS), final: program(FULL_VS, FINAL_FS), sky: program(FULL_VS, SKY_FS), snow: program(SNOW_VS, DOT_FS),
  };
  // the solid fox is built for the quality in use (its step counts are part of the shader)
  const solids = {};
  // Its shader is long, and a graphics driver can take seconds to build it. So it is built in the background where the
  // browser can (KHR_parallel_shader_compile), and until it is ready the fox stays grains: the page never stands still for it.
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const solidFor = (cfg) => {
    if (!cfg) return null;
    const key = cfg.join('-');
    let e = solids[key];
    if (!e) {
      e = solids[key] = { p: gl.createProgram(), u: null, ready: false, failed: false, since: 0, parts: [] };
      for (const [type, src] of [[gl.VERTEX_SHADER, FULL_VS], [gl.FRAGMENT_SHADER, solidFS(FOX.coat.length, cfg[0], cfg[1], cfg[2])]]) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        gl.attachShader(e.p, sh);
        e.parts.push(sh);
      }
      gl.linkProgram(e.p);
    }
    if (e.failed) return null;
    if (!e.ready) {
      if (parallel && !gl.getProgramParameter(e.p, parallel.COMPLETION_STATUS_KHR)) return null; // still being built
      if (!gl.getProgramParameter(e.p, gl.LINK_STATUS)) {
        e.failed = true; // this device cannot build it: the fox stays grains, and the view goes on
        console.warn('3D: the solid fox could not be built: ' + (gl.getProgramInfoLog(e.p) || e.parts.map((sh) => gl.getShaderInfoLog(sh)).join(' ')).slice(0, 300));
        return null;
      }
      e.u = {};
      for (let i = 0; i < gl.getProgramParameter(e.p, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(e.p, i).name.replace(/\[0\]$/, '');
        e.u[n] = gl.getUniformLocation(e.p, n);
      }
      gl.useProgram(e.p);
      gl.uniform4fv(e.u.u_vc, new Float32Array(FOX.coat.flatMap((c) => [...c.c, c.k])));
      gl.uniform4fv(e.u.u_vr, new Float32Array(FOX.coat.flatMap((c) => [...c.r, c.part])));
      gl.uniform4fv(e.u.u_vt, new Float32Array(FOX.coat.flatMap((c) => [Math.cos(c.rz), Math.sin(c.rz), Math.cos(c.rx), Math.sin(c.rx)])));
      e.ready = true;
      e.since = performance.now();
    }
    return e;
  };

  // ---- textures and targets ----
  function target(w, h, float, linear, depth = false) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    let depthBuf = null;
    if (depth) {
      depthBuf = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuf);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthBuf);
    }
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, fb, w, h, ok, depthBuf };
  }
  const RDN = 192;
  let rd = floatOK ? [target(RDN, RDN, true, halfLinear), target(RDN, RDN, true, halfLinear)] : null;
  if (rd && !(rd[0].ok && rd[1].ok)) rd = null; // no float targets here: the bed falls back to still dunes
  let scene = null;
  let blurA = null;
  let blurB = null;
  const empty = gl.createVertexArray();

  // one-channel float textures for the slabs' fields (uploaded from the processor)
  function fieldTex(n) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, n, n, 0, gl.RED, gl.FLOAT, new Float32Array(n * n));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    return { t, n };
  }
  const put = (ft, frame) => {
    gl.bindTexture(gl.TEXTURE_2D, ft.t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ft.n, ft.n, gl.RED, gl.FLOAT, frame);
  };

  // ---- buffers ----
  function buffer(prog, spec, usage = gl.DYNAMIC_DRAW) {
    const vao = gl.createVertexArray();
    const buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const stride = spec.reduce((s, a) => s + a[1], 0) * 4;
    let off = 0;
    for (const [name, size] of spec) {
      const loc = gl.getAttribLocation(prog.p, name);
      if (loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off);
      }
      off += size * 4;
    }
    gl.bindVertexArray(null);
    return { vao, buf, n: 0, set(arr) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, arr, usage);
      this.n = arr.length / (stride / 4);
    } };
  }
  const BODY = [['a_fox', 3], ['a_nrm', 3], ['a_tag', 2]];
  const PT = [['a_pos', 3], ['a_col', 4], ['a_kind', 2]];
  const LN = [['a_pos', 3], ['a_col', 4], ['a_len', 1]];

  // ---- layout ----
  const ROOM = { hx: 2.45, hz: 1.5, y0: -0.8, y1: 1.25 }; // the office: half its length, half its width, its floor, its top rail
  const FLOOR_Y = -0.83; // the ground outside, just under the office floor
  const slabs = SLABS.map((s, i) => {
    const a = (i / 6) * TAU + TAU / 12;
    const pos = [Math.cos(a) * 4.1, FLOOR_Y + 0.16, Math.sin(a) * 3.3];
    const out = norm([pos[0], 0, pos[2]]);
    const zf = norm([-out[0] * 0.3, 1, -out[2] * 0.3]); // a tile of the floor, lifted and tipped a little toward the cube
    const xf = norm(cross([0, 1, 0], out));
    const yf = cross(zf, xf);
    const R = 0.78;
    const m = new Float32Array([xf[0] * R, xf[1] * R, xf[2] * R, 0, yf[0] * R, yf[1] * R, yf[2] * R, 0, zf[0], zf[1], zf[2], 0, pos[0], pos[1], pos[2], 1]);
    return { ...s, pos, m, R, xf, yf, zf, a };
  });
  const local = (s, x, y) => add(s.pos, add(scale(s.xf, x * s.R), scale(s.yf, y * s.R)));

  // static lines: the cube, the slab frames, the traces, the helix's thread
  const lines = [];
  const seg = (a, b, col, alpha, len = -1, len2 = -1) => lines.push(...a, ...col, alpha, len, ...b, ...col, alpha, len2);
  {
    for (const s of slabs) {
      for (let k = 0; k < 6; k++) {
        const a0 = (k / 6) * TAU;
        const a1 = ((k + 1) / 6) * TAU;
        const top = k >= 3 && k <= 4; // not the flat top itself: a hair brighter on the upper edge
        seg(local(s, Math.cos(a0), Math.sin(a0)), local(s, Math.cos(a1), Math.sin(a1)), k === 1 ? COL.sheen : COL.trace, k === 1 ? 0.95 : top ? 0.5 : 0.7);
      }
      // the trace on the floor: out from the cube's foot, one 120-degree turn, in under the table; data flows along it
      const y = FLOOR_Y + 0.012;
      const dir = [Math.cos(s.a), 0, Math.sin(s.a)];
      const side = [Math.cos(s.a + TAU / 6), 0, Math.sin(s.a + TAU / 6)];
      const reach = Math.min(ROOM.hx / Math.max(1e-6, Math.abs(dir[0])), ROOM.hz / Math.max(1e-6, Math.abs(dir[2]))) + 0.12;
      const p0 = [dir[0] * reach, y, dir[2] * reach];
      const p1 = [p0[0] + side[0] * 0.55, y, p0[2] + side[2] * 0.55];
      const foot = [s.pos[0], y, s.pos[2]];
      let L = 0;
      const path = [p0, p1, foot];
      for (let k = 0; k < 2; k++) {
        const d = Math.hypot(...sub(path[k + 1], path[k]));
        seg(path[k], path[k + 1], COL.acc, 0.5, L, L + d);
        L += d;
      }
      seg(foot, [s.pos[0], s.pos[1], s.pos[2]], COL.trace, 0.6);
    }
  }

  // the ring of features, the helix of the history, the sky of terms
  const pick = []; // { p: [x,y,z], title, text } for the callout
  const pts = [];
  const pt = (p, col, alpha, size, shape) => pts.push(...p, ...col, alpha, size, shape);
  {
    const fs = [...data.features].sort((a, b) => a.creation.localeCompare(b.creation) || (a.state === b.state ? 0 : a.state === 'active' ? -1 : 1));
    fs.forEach((f, i) => {
      const a = (i / fs.length) * TAU;
      const p = [Math.cos(a) * 2.9, 1.75, Math.sin(a) * 2.0];
      const st = f.state;
      pt(p, st === 'active' ? COL.ink : st === 'work' ? COL.ask : COL.trace, st === 'planned' ? 0.45 : 0.6, 0.058, st === 'planned' ? 2 : 1);
      pick.push({ p, title: f.label, text: f.text, ring: true });
    });
    const h = data.history;
    let prev = null;
    h.forEach((c, i) => {
      const t = i / Math.max(1, h.length - 1); // 0 = newest
      const a = t * TAU * 2.25;
      const p = [Math.cos(a) * 3.0, 1.55 - t * 2.2, Math.sin(a) * 2.05];
      pt(p, i === 0 ? COL.acc : COL.dim, i === 0 ? 1 : 0.75, i === 0 ? 0.075 : 0.045, 0);
      if (prev) seg(prev, p, COL.line, 0.9);
      prev = p;
      pick.push({ p, title: c.date, text: c.subject });
    });
    const ts = data.terms.list;
    ts.forEach((x, i) => {
      const y = 0.12 + 0.86 * ((i + 0.5) / ts.length);
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.3999632;
      const p = scale([Math.cos(a) * r, y, Math.sin(a) * r], 8.5);
      const n = x.pet + x.lab + x.notes;
      pt(p, COL.ivory, 0.35 + Math.min(0.5, n * 0.03), 0.06 + Math.min(0.08, n * 0.006), 0);
      pick.push({ p, title: x.term, text: x.meaning });
    });
  }
  const B = { lines: buffer(P.line, LN, gl.STATIC_DRAW), pts: buffer(P.pts, PT, gl.STATIC_DRAW), slabPts: buffer(P.pts, PT), handPts: buffer(P.pts, PT), handLines: buffer(P.line, LN), walls: buffer(P.wall, [['a_pos', 3], ['a_nrm', 3]], gl.STATIC_DRAW), roomFloor: buffer(P.roomFloor, [['a_pos', 3], ['a_nrm', 3]], gl.STATIC_DRAW), hex: buffer(P.slab, [['a_p', 2]], gl.STATIC_DRAW) };
  B.body = buffer(P.body, BODY, gl.STATIC_DRAW);
  const makeBody = () => B.body.set(foxCloud(Q.body));
  makeBody();
  B.lines.set(new Float32Array(lines));
  B.pts.set(new Float32Array(pts));
  {
    const f = [];
    const quad = (n, a, b, c, d) => {
      for (const v of [a, b, c, a, c, d]) f.push(...v, ...n);
    };
    const { hx: X, hz: Z, y0, y1 } = ROOM;
    quad([0, 0, 1], [-X, y0, Z], [X, y0, Z], [X, y1, Z], [-X, y1, Z]);
    quad([0, 0, -1], [X, y0, -Z], [-X, y0, -Z], [-X, y1, -Z], [X, y1, -Z]);
    quad([1, 0, 0], [X, y0, Z], [X, y0, -Z], [X, y1, -Z], [X, y1, Z]);
    quad([-1, 0, 0], [-X, y0, -Z], [-X, y0, Z], [-X, y1, Z], [-X, y1, -Z]);
    B.walls.set(new Float32Array(f));
    f.length = 0;
    quad([0, 1, 0], [-X, y0, Z], [X, y0, Z], [X, y0, -Z], [-X, y0, -Z]);
    B.roomFloor.set(new Float32Array(f));
    const hx = [];
    for (let k = 0; k < 6; k++) hx.push(0, 0, Math.cos((k / 6) * TAU), Math.sin((k / 6) * TAU), Math.cos(((k + 1) / 6) * TAU), Math.sin(((k + 1) / 6) * TAU));
    B.hex.set(new Float32Array(hx));
  }

  // ---- the lab's own worlds, for the slabs ----
  const W = lab['x0/worlds.mjs'];
  const TAX = { perParticle: 0.6, base: 0.001, crowd: 0.0001, draw: 0.01, wake: 0.2 };
  const sims = {};
  const middle = (side) => (x, y) => x >= side / 4 && x < (3 * side) / 4 && y >= side / 4 && y < (3 * side) / 4;
  {
    const cyc = lab['x1/rules.mjs'].world(lab['x1/rules.mjs'].cyclic, 64, 3, 'half');
    cyc.step(120);
    sims.x1 = { tex: fieldTex(64), top: 0.75, step: () => cyc.step(1), frame: () => cyc.frame() };
    const flow = lab['x2/rules.mjs'].field('flow', 64, 12);
    flow.step(120);
    sims.x2 = { tex: fieldTex(64), top: 0.9, step: () => flow.step(1), frame: () => flow.frame() };
    const turn = lab['x3-cost/cost.mjs'].taxedTurning(1150, 107, 5, null);
    turn.step(900);
    sims.x3 = { L: 107, w: turn, step: () => turn.step(2) };
    const taxed = lab['x3-cost/cost.mjs'].taxedTurning(1150, 107, 6, TAX);
    taxed.step(900);
    sims.cost = { L: 107, w: taxed, step: () => taxed.step(2) };
    const trail = lab['x4/trail.mjs'].trailNetwork(128, 2300, 2);
    trail.step(400);
    let since = 0;
    sims.x4 = { tex: fieldTex(64), top: 55, step: () => {
      trail.step(2);
      if (++since > 260) ((since = 0), trail.scatter(middle(128))); // a wound every so often, to watch it bridge
    }, frame: () => trail.frame() };
    for (const k of ['x1', 'x2', 'x4']) put(sims[k].tex, sims[k].frame());
  }
  const simOrder = ['x3', 'x1', 'cost', 'x2', 'x4'];
  let simAt = 0;

  // ---- camera, hand ----
  const HOME = { yaw: 0.62, pitch: 0.33, dist: 7.0, target: [0, -0.15, 0] };
  const cam = { ...HOME, target: [...HOME.target], dist: 3.0, yaw: 0.35, pitch: 0.18, target: [1.2, -0.25, 0.3], to: { ...HOME, target: [...HOME.target] } };
  let hand = 0; // last time a hand moved the camera
  let pointer = [-1, -1];
  const downs = new Map();
  let moved = 0;
  let pinch = 0;
  let wound = null; // the field's wound: nothing sets it now that the office has a floor; kept for the field's shader
  const onDown = (e) => {
    downs.set(e.pointerId, [e.clientX, e.clientY]);
    moved = 0;
    canvas.setPointerCapture(e.pointerId);
    if (downs.size === 2) {
      const [a, b] = [...downs.values()];
      pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
  };
  const onMove = (e) => {
    pointer = [e.clientX, e.clientY];
    const d = downs.get(e.pointerId);
    if (!d) return;
    if (downs.size === 2) {
      downs.set(e.pointerId, [e.clientX, e.clientY]);
      const [a, b] = [...downs.values()];
      const now = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) cam.to.dist = Math.max(2.2, Math.min(16, cam.to.dist * (pinch / now)));
      pinch = now;
      hand = performance.now();
      return;
    }
    const dx = e.clientX - d[0];
    const dy = e.clientY - d[1];
    moved += Math.abs(dx) + Math.abs(dy);
    cam.to.yaw -= dx * 0.006;
    cam.to.pitch = Math.max(-0.12, Math.min(1.25, cam.to.pitch + dy * 0.005));
    downs.set(e.pointerId, [e.clientX, e.clientY]);
    hand = performance.now();
  };
  const onUp = (e) => {
    if (downs.delete(e.pointerId) && moved < 6) click(e.clientX, e.clientY);
    pinch = 0;
  };
  const onWheel = (e) => {
    e.preventDefault();
    cam.to.dist = Math.max(2.2, Math.min(16, cam.to.dist * Math.exp(e.deltaY * 0.001)));
    hand = performance.now();
  };
  // the two wheels: every trait 0 to 20, 10 as the animal was made. tr(key) is its factor, 0 to 2.
  const traits = { ...MADE };
  // The host: the animal's compiled model, run (host.js). Its drives re-set its traits from moment to moment, so a
  // trait as it acts is the wheel's value as the host has set it for now. With the host off, the wheels alone decide.
  const theHost = runHost(compileHost({ volumes: FOX.coat.length, room: [ROOM.hx * 2, ROOM.hz * 2] }));
  let hostOn = true, does = theHost.state;
  const tr = (key) => (hostOn ? theHost.trait(key, traits[key]) : traits[key]) / 10;
  let reach = 1; // how far out its round lies (boldness), eased so that it never jumps
  // the tablet: a sheet of tinted glass that comes up from the bottom edge, carrying the two wheels
  const tab = root.querySelector('#v3-tab'), grip = root.querySelector('#v3-grip'), pane = root.querySelector('#v3-pane');
  const said = root.querySelector('#v3-trait');
  const notes = Object.fromEntries([...CHARACTER, ...MOVEMENT].map((a) => [a.key, `${a.name}: ${a.note}`]));
  const onTrait = (key, v) => ((traits[key] = v), (said.textContent = `${notes[key]} · ${v} of 20`), (hand = performance.now()));
  const wheels = [
    wheel(root.querySelector('#v3-w1'), { title: 'Character and behaviour', axes: CHARACTER, values: traits, base: MADE, onChange: onTrait }),
    wheel(root.querySelector('#v3-w2'), { title: 'Movement and animation', axes: MOVEMENT, values: traits, base: MADE, onChange: onTrait }),
  ];
  const setTraits = (v) => {
    for (const k in MADE) if (Number.isFinite(v[k])) traits[k] = Math.max(0, Math.min(20, Math.round(v[k])));
    wheels.forEach((w) => w.set(traits));
  };
  root.querySelector('#v3-made').addEventListener('click', () => (setTraits(MADE), (said.textContent = 'The animal as it was made.')));
  let tabOpen = false;
  const doesBox = root.querySelector('#v3-does'), drivesBox = root.querySelector('#v3-drives');
  for (const k of Object.keys(theHost.model.drives)) drivesBox.insertAdjacentHTML('beforeend', `<span class="drive" data-k="${k}" title="${theHost.model.drives[k].note}"><i></i>${k}</span>`);
  const showHost = () => {
    const b = theHost.model.behaviours.find((x) => x.key === does.behaviour);
    doesBox.textContent = hostOn ? `${does.behaviour}: ${b.note}` : 'host off: the wheels alone';
    for (const e of drivesBox.children) e.firstChild.style.setProperty('--v', does.drives[e.dataset.k].toFixed(3));
  };
  root.querySelector('#v3-hostfile').addEventListener('click', () => { // the compiled model, as a file
    const a = document.createElement('a');
    a.download = `${theHost.model.id}.host.json`;
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...theHost.model, traits: { ...traits } }, null, 1)], { type: 'application/json' }));
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  const setTab = (open) => {
    tabOpen = open;
    tab.classList.toggle('open', open);
    root.classList.toggle('tab-open', open);
    tab.style.transform = '';
    grip.setAttribute('aria-expanded', String(open));
    pane.inert = !open;
    if (!open && pane.contains(document.activeElement)) grip.focus();
  };
  { // the swipe: the sheet follows the finger, and on release goes whichever way it was moved
    let from = null, moved = 0;
    grip.addEventListener('pointerdown', (e) => {
      from = { y: e.clientY, h: pane.offsetHeight };
      moved = 0;
      grip.setPointerCapture(e.pointerId);
      tab.classList.add('held');
    });
    grip.addEventListener('pointermove', (e) => {
      if (!from) return;
      moved = e.clientY - from.y;
      const shut = tabOpen ? Math.max(0, Math.min(from.h, moved)) : Math.max(0, Math.min(from.h, from.h + moved)); // how much of the pane is below the edge
      tab.style.transform = `translate(-50%, ${shut}px)`;
    });
    const let_go = () => {
      if (!from) return;
      tab.classList.remove('held');
      const far = Math.abs(moved) > 36;
      setTab(far ? moved < 0 : Math.abs(moved) < 6 ? !tabOpen : tabOpen); // a tap turns it over; a short, unsure drag changes nothing
      from = null;
    };
    grip.addEventListener('pointerup', let_go);
    grip.addEventListener('pointercancel', let_go);
    grip.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setTab(!tabOpen)));
  }
  // the hand: a camera of this device, watched for one hand, which then stands in the room
  const camBox = root.querySelector('#v3-cam'), camSaid = root.querySelector('#v3-camsaid'), handBtn = root.querySelector('#v3-hand');
  let cam3 = null, camWant = 0, facing = 'user';
  const camOff = (why) => {
    camWant += 1;
    if (cam3) cam3.stop();
    cam3 = null;
    setHand(null);
    camBox.querySelector('.eye').replaceChildren();
    handBtn.setAttribute('aria-pressed', 'false');
    camSaid.textContent = why || '';
    camBox.hidden = !why;
  };
  const camOn = async () => {
    const mine = ++camWant;
    handBtn.setAttribute('aria-pressed', 'true');
    camBox.hidden = false;
    try {
      const c = await watchHand({ facing, onHand: (h) => mine === camWant && liveRole !== 'watch' && (setHand(h), learning.frame(h, performance.now()), liveRole === 'send' && liveLink && liveLink.send(h)), onState: (t) => mine === camWant && (camSaid.textContent = t) });
      if (mine !== camWant || closed || !c) return c && c.stop();
      cam3 = c;
      c.video.classList.toggle('mirror', c.facing !== 'environment');
      camBox.querySelector('.eye').replaceChildren(c.video);
      camSaid.textContent = `Hold a hand up to the camera. Open: it comes. Grip near it: it is held. One finger round: it turns.${c.own ? '' : ' (Tracker files from their public addresses.)'}`;
    } catch (e) {
      if (mine === camWant) camOff(e && e.name === 'NotAllowedError' ? 'The camera was not allowed.' : e && e.name === 'NotFoundError' ? 'No camera was found.' : `No hand tracking: ${(e && e.message) || e}`);
    }
  };
  handBtn.addEventListener('click', () => (cam3 || handBtn.getAttribute('aria-pressed') === 'true' ? camOff() : camOn()));
  root.querySelector('#v3-flip').addEventListener('click', () => {
    facing = facing === 'user' ? 'environment' : 'user';
    camOff();
    camOn();
  });
  // the away view: the room seen in the first person, from just outside the glass at the animal's height, with the
  // hand in front of the eye as in a first-person game. Dragging still looks round; it does not drift by itself.
  const awayBtn = root.querySelector('#v3-away');
  const setAway = (on) => {
    away = !!on;
    awayBtn.setAttribute('aria-pressed', String(away));
    root.classList.toggle('away', away);
    if (away) ((cam.to.dist = 3.3), (cam.to.pitch = 0.07), (cam.to.target = [0, ROOM.y0 + 0.62, 0]));
    else ((cam.to.dist = HOME.dist), (cam.to.pitch = HOME.pitch), (cam.to.target = [...HOME.target]));
    hand = performance.now();
  };
  awayBtn.addEventListener('click', () => setAway(!away));
  // Kéz: the hand's own view (kez.js), in place of the pet's room while it is on; and the hand turned palm away
  const kez = kezView(root);
  const kezBtn = root.querySelector('#v3-kez'), palmBtn = root.querySelector('#v3-palm');
  const setKez = (on) => {
    kez.show(on);
    kezBtn.setAttribute('aria-pressed', String(!!on));
    root.classList.toggle('kez-on', !!on);
  };
  const setPalmAway = (on) => {
    palmAway = kez.palmAway = !!on;
    palmBtn.setAttribute('aria-pressed', String(palmAway));
  };
  // the scan is made from the camera's picture as it is now; it is kept sealed like the movements, and read back at the start
  const shot = document.createElement('canvas');
  kez.grab = () => {
    const v = cam3 && cam3.video;
    if (!v || !v.videoWidth) return null;
    const k = Math.min(1, 480 / v.videoWidth); // a picture 480 across is enough to measure a hand
    shot.width = Math.round(v.videoWidth * k);
    shot.height = Math.round(v.videoHeight * k);
    const g2 = shot.getContext('2d', { willReadFrequently: true });
    g2.drawImage(v, 0, 0, shot.width, shot.height);
    return g2.getImageData(0, 0, shot.width, shot.height);
  };
  kez.onScan = (doc) => keep && keep().then((key) => (doc ? sealed.put(key, 'scan-hand', doc) : sealed.drop('scan-hand'))).catch(() => {});
  if (keep) keep().then((key) => sealed.get(key, 'scan-hand')).then((doc) => doc && !kez.scan && kez.setScan(doc, false)).catch(() => {});
  kezBtn.addEventListener('click', () => setKez(!kez.on));
  palmBtn.addEventListener('click', () => setPalmAway(!palmAway));
  // Live (live.js): this hand shown on other devices, or another device's hand shown here, through the relay
  const liveBox = root.querySelector('#v3-livebox'), liveBtn = root.querySelector('#v3-live'), liveSaid = root.querySelector('#v3-livebox .lv-said');
  const liveChip = root.querySelector('#v3-livechip'), shareBtn = root.querySelector('#lv-share'), watchBtn = root.querySelector('#lv-watch'), codeOut = root.querySelector('#lv-code'), codeIn = root.querySelector('#lv-in');
  let liveLink = null, liveRole = null, relayAt = null, remoteSeen = 0;
  const relayOf = async () => { // the relay's address, from the site's own live.json
    if (relayAt) return relayAt;
    const doc = await (await fetch(new URL('./live.json', import.meta.url), { cache: 'no-cache' })).json();
    if (doc.format !== 'vrg-devview-live' || doc.version !== 1 || !/^wss?:\/\//.test(doc.relay || '')) throw new Error('this site names no relay');
    return (relayAt = doc.relay);
  };
  // Remembered devices: after a pairing by code, each side can keep the other. What is kept is a long secret the sender
  // handed over inside the sealed channel, and a name; with it the two pair again at one press, either way round.
  const nameIn = root.querySelector('#lv-name'), keepBox = root.querySelector('#lv-keep'), knownBox = root.querySelector('#lv-known');
  let known = [], bondNow = null, peerName = '', usedBond = false; // known: [{ id, name, bond, at }]
  const guess = () => { const u = navigator.userAgent; return /Android/.test(u) ? 'Android phone' : /iPhone|iPad/.test(u) ? 'iPhone' : /Windows/.test(u) ? 'Windows PC' : /Mac/.test(u) ? 'Mac' : 'This device'; };
  nameIn.value = guess();
  const store = async (id, value) => { try { if (keep) await sealed.put(await keep(), id, value); } catch (e) { /* kept for this visit only */ } };
  if (keep) keep().then(async (key) => { const me = await sealed.get(key, 'live-self'), list = await sealed.get(key, 'live-known'); if (me && me.name) nameIn.value = me.name; if (Array.isArray(list)) known = list.filter((d) => d && d.bond && d.name); drawKnown(); }).catch(() => {});
  nameIn.addEventListener('keydown', (e) => e.stopPropagation());
  nameIn.addEventListener('change', () => { nameIn.value = nameIn.value.replace(/[^\p{L}\p{N} ._()'-]/gu, '').trim().slice(0, 40) || guess(); store('live-self', { name: nameIn.value });
    if (liveRole === 'send' && liveLink && bondNow && !usedBond) liveLink.offer(bondNow, nameIn.value); }); // a watcher that has not kept it yet hears the new name
  function drawKnown() {
    knownBox.replaceChildren(...known.map((d) => {
      const li = document.createElement('li'), b = document.createElement('b'), mk = (text, fn) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = text; x.addEventListener('click', fn); return x; };
      b.textContent = d.name;
      li.dataset.id = d.id;
      li.append(b, mk('Share to', () => liveStart('send', d.bond, d)), mk('Watch', () => liveStart('watch', d.bond, d)), mk('Forget', () => { known = known.filter((k) => k.id !== d.id); store('live-known', known); drawKnown(); }));
      return li;
    }));
  }
  const remember = () => {
    if (!bondNow) return;
    const name = (liveRole === 'watch' ? peerName : '') || `Device paired ${new Date().toISOString().slice(0, 10)}`;
    known = [...known.filter((k) => k.bond !== bondNow), { id: 'dev-' + Date.now().toString(36), name, bond: bondNow, at: new Date().toISOString() }];
    store('live-known', known);
    drawKnown();
    keepBox.hidden = true;
    liveSaid.textContent = `Remembered as "${name}". Next time, one press pairs you.`;
  };
  root.querySelector('#lv-remember').addEventListener('click', remember);
  const liveShow = (st) => {
    // a pairing made by code can be remembered once both are there: the sender offers a bond, the watcher receives it
    if (liveRole === 'send' && !usedBond && liveLink && st && st.open && st.watchers > 0) { bondNow = bondNow || newBond(); liveLink.offer(bondNow, nameIn.value); }
    keepBox.hidden = usedBond || !bondNow || !liveRole || known.some((k) => k.bond === bondNow) || (liveRole === 'send' && !(st && st.watchers > 0));
    const sharing = liveRole === 'send', watching = liveRole === 'watch';
    shareBtn.setAttribute('aria-pressed', String(sharing));
    shareBtn.textContent = sharing ? 'Stop sharing' : 'Share this hand';
    watchBtn.setAttribute('aria-pressed', String(watching));
    watchBtn.textContent = watching ? 'Stop watching' : 'Watch';
    liveChip.hidden = !liveRole;
    liveChip.textContent = sharing ? `Live: sharing this hand · ${st && st.open ? `${st.watchers} watching` : 'connecting'}` : watching ? `Live: watching · ${st && st.open ? (st.sender ? 'a hand is being shown' : 'waiting for the other device') : 'connecting'}` : '';
    if (st && st.error) liveSaid.textContent = st.error;
    else if (sharing) liveSaid.textContent = cam3 ? 'Type this code on the other device.' : 'Type this code on the other device, and turn Hand on here.';
    else if (watching) liveSaid.textContent = st && st.open && !st.sender ? 'Connected. Nothing is being shown yet.' : '';
  };
  const liveStop = () => { if (liveLink) liveLink.stop(); if (liveRole === 'watch') setHand(null); liveLink = null; liveRole = null; bondNow = null; peerName = ''; usedBond = false; codeOut.textContent = ''; liveSaid.textContent = ''; liveShow(null); };
  const liveStart = async (role, code, device = null) => {
    liveStop();
    liveRole = role;
    usedBond = !!device; // paired through a remembered device: nothing new to remember
    liveShow(null);
    try {
      const link = await joinLive({ relay: await relayOf(), code, role, onState: (st) => liveRole === role && liveShow(st),
        onBond: (b) => { if (liveRole !== 'watch' || usedBond) return; bondNow = b.bond; peerName = b.name; liveShow(liveLink ? liveLink.state : null); },
        onHand: (h) => { if (liveRole !== 'watch') return; remoteSeen = performance.now(); setHand(h); learning.frame(h, remoteSeen); } });
      if (liveRole !== role || closed) return link.stop();
      liveLink = link;
      if (role === 'send' && !device) codeOut.textContent = shownCode(code);
      if (device) liveSaid.textContent = role === 'send' ? `Sharing to ${device.name}. Press Watch on it.` : `Watching ${device.name}. Press Share to on it.`;
    } catch (e) { liveRole = null; liveShow(null); liveSaid.textContent = `Live could not start: ${e.message || e}.`; }
  };
  shareBtn.addEventListener('click', () => (liveRole === 'send' ? liveStop() : liveStart('send', newCode())));
  watchBtn.addEventListener('click', () => (liveRole === 'watch' ? liveStop() : liveStart('watch', codeIn.value)));
  codeIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') watchBtn.click(); });
  codeIn.addEventListener('input', () => { const t = tidyCode(codeIn.value).slice(0, 8); codeIn.value = shownCode(t); });
  const setLive = (on) => { liveBox.hidden = !on; liveBtn.setAttribute('aria-pressed', String(!!on)); };
  liveBtn.addEventListener('click', () => setLive(liveBox.hidden));
  // the learning mode: movement patterns, kept and played (learn.js)
  let learned = null; // what the kept movements teach (learn()): { rise, fall, … } in seconds, or null: its own timing
  const movesBox = root.querySelector('#v3-moves'), learnBtn = root.querySelector('#v3-learn');
  const learning = learnPanel(movesBox, {
    keep: keep || (async () => { throw new Error('no key'); }),
    handOn: () => !!cam3,
    track: (file, onHand) => trackFilm(file, onHand),
    onLike: (p) => moveLike(p),
    onLearned: (l) => (learned = l),
  });
  const setLearn = (on) => {
    movesBox.hidden = !on;
    learnBtn.setAttribute('aria-pressed', String(!!on));
  };
  learnBtn.addEventListener('click', () => setLearn(movesBox.hidden));
  const onKey = (e) => {
    if (/^(INPUT|TEXTAREA)$/.test((e.target && e.target.tagName) || '')) return;
    if ((e.key === 'l' || e.key === 'L') && !e.ctrlKey && !e.metaKey && !e.altKey) return setLearn(movesBox.hidden);
    if ((e.key === 'k' || e.key === 'K') && !e.ctrlKey && !e.metaKey && !e.altKey) return setKez(!kez.on);
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) return setAway(!away);
    if (e.key === 'Escape') tabOpen ? setTab(false) : close(); // the sheet goes down first
    else if ((e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey) setTab(!tabOpen);
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKey);

  let vp = null;
  let eye = [0, 0, 1];
  let inv = null; // for rays: eye and three basis vectors
  function ray(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const nx = ((cx - r.left) / r.width) * 2 - 1;
    const ny = 1 - ((cy - r.top) / r.height) * 2;
    return norm(add(inv.f, add(scale(inv.r, nx * inv.tx), scale(inv.u, ny * inv.ty))));
  }
  function click(cx, cy) {
    if (plain) return setAway(away); // nothing to pick outside the room
    // a slab: go and look at it. The bed: a wound. Anything else: back to the whole.
    const d = ray(cx, cy);
    let best = null;
    for (const s of slabs) {
      const zf = s.zf;
      const t = dot(sub(s.pos, eye), zf) / dot(d, zf);
      if (t <= 0) continue;
      const hit = add(eye, scale(d, t));
      if (Math.hypot(...sub(hit, s.pos)) < s.R * 0.9 && (!best || t < best.t)) best = { s, t };
    }
    if (best) {
      const s = best.s;
      cam.to.target = [...s.pos];
      cam.to.dist = 2.4;
      cam.to.yaw = Math.atan2(-s.pos[0], -s.pos[2]);
      cam.to.pitch = 1.05;
      hand = performance.now() + 20000;
      return;
    }
    setAway(away); // back to the whole, as this view shows it
  }

  // ---- labels ----
  const labelBox = root.querySelector('.labels');
  const labels = slabs.map((s) => {
    const n = document.createElement('div');
    n.className = 'lab';
    n.innerHTML = '<b></b><span></span>';
    n.firstChild.textContent = s.name;
    n.lastChild.textContent = s.note;
    labelBox.append(n);
    return n;
  });
  const callout = root.querySelector('.callout');
  const read = root.querySelector('#v3-read');

  // ---- size ----
  let Wd = 0;
  let Hd = 0;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1) * Q.scale;
    const w = Math.max(2, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (w === Wd && h === Hd && scene) return;
    Wd = canvas.width = w;
    Hd = canvas.height = h;
    for (const t of [scene, blurA, blurB]) if (t) (gl.deleteTexture(t.t), gl.deleteFramebuffer(t.fb), t.depthBuf && gl.deleteRenderbuffer(t.depthBuf));
    scene = target(w, h, floatOK, true, true);
    if (!scene.ok) scene = target(w, h, false, true, true);
    blurA = target(w >> 2 || 1, h >> 2 || 1, scene && floatOK, true);
    blurB = target(w >> 2 || 1, h >> 2 || 1, scene && floatOK, true);
    for (const t of [scene, blurA, blurB]) {
      gl.bindTexture(gl.TEXTURE_2D, t.t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
  }

  // ---- the frame ----
  let raf = 0;
  let t0 = performance.now();
  let last = t0;
  let frames = 0;
  let fpsAt = t0;
  let fps = 0;
  let seeded = false;
  let closed = false;
  const stats = { frames: 0, bodies: 0 };

  // The forms in turn: the fox first and longest, then five of pure mathematics, then the fox again.
  const FORMS = [{ k: 0, name: 'Arctic fox', hold: 34 }, { k: 1, name: 'Spiral', hold: 9 }, { k: 2, name: 'Hex', hold: 9 }, { k: 3, name: 'Bloom', hold: 9 }, { k: 4, name: 'Knot', hold: 9 }, { k: 5, name: 'Helix', hold: 9 }];
  const CYCLE = FORMS.reduce((a, f) => a + f.hold, 0);
  function formAt(time) {
    let t = ((time % CYCLE) + CYCLE) % CYCLE;
    for (let i = 0; i < FORMS.length; i++) {
      if (t < FORMS[i].hold) return { a: FORMS[i], b: FORMS[(i + 1) % FORMS.length], ph: t / FORMS[i].hold, sec: t };
      t -= FORMS[i].hold;
    }
    return { a: FORMS[0], b: FORMS[1], ph: 0, sec: 0 };
  }
  // the fox holds still for most of its time: its beats and its change fill only the end
  const phaseOf = (f) => (f.a.k === 0 ? Math.max(0, 1 - (1 - f.ph) * (f.a.hold / 9)) : f.ph);
  const smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  // how far it is flesh: it comes together in its first seconds as a fox, and lets go before its heart starts
  const corpOf = (f) => (f.a.k === 0 && Q.solid ? smooth(0.8, 4.2, f.sec) * (1 - smooth(0.40, 0.54, phaseOf(f))) : 0);
  const foxShare = (f) => (f.a.k === 0 ? 1 - smooth(0.88, 0.95, phaseOf(f)) : f.b.k === 0 ? smooth(0.93, 1, phaseOf(f)) : 0);
  const beatOf = (f) => {
    const bt = Math.max(0, Math.min(1, (phaseOf(f) - 0.56) / 0.3));
    return bt > 0 && bt < 1 ? Math.pow(Math.abs(Math.sin(bt * 4 * Math.PI)), 6) * (0.25 + 0.75 * bt) : 0;
  };
  // its small life: where it looks, when it blinks, when it hops
  let held = null; // the form's clock, when it is stopped for a look
  let strolled = 0; // how far stroll() has run the walk's clock on
  let lastTime = 0; // the form's clock at the last frame
  const life = { look: [0, 0], blink: 0, nextBlink: 2.5, hopAt: -99, nextHop: 9, hop: [0, 0], ripple: 99,
    pos: [1.1, ROOM.y0, 0.15], heading: -0.6, gait: 0, move: 0, s: 0, rest: 0, nextStop: 1, lift: 0, fall: 0, held: false, spin: 0, like: null };
  // its round of the office: a closed, smooth path that passes close to each wall and through the middle
  const PATH = (() => {
    const way = [[1.1, 0.15], [1.8, 0.62], [1.2, 1.0], [0.0, 1.02], [-1.25, 0.98], [-1.86, 0.4], [-1.78, -0.5], [-1.0, -1.0],
      [-0.2, -0.45], [0.5, -0.98], [1.45, -0.95], [1.9, -0.35]];
    const pts = [], len = [0], N = way.length;
    for (let i = 0; i < N; i++) {
      const [a, b, c, d] = [way[(i + N - 1) % N], way[i], way[(i + 1) % N], way[(i + 2) % N]];
      for (let j = 0; j < 24; j++) {
        const t = j / 24, t2 = t * t, t3 = t2 * t; // Catmull-Rom between b and c
        pts.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
      }
    }
    for (let i = 1; i <= pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i % pts.length][0] - pts[i - 1][0], pts[i % pts.length][1] - pts[i - 1][1]));
    const total = len[pts.length];
    const at = (dist) => {
      const d = ((dist % total) + total) % total;
      let lo = 0, hi = pts.length;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= d) lo = m; else hi = m; }
      const f = (d - len[lo]) / Math.max(1e-6, len[lo + 1] - len[lo]), a = pts[lo], b = pts[(lo + 1) % pts.length];
      return [mix(a[0], b[0], f), mix(a[1], b[1], f)];
    };
    return { at, total, stops: [3, 4, 6, 8, 10].map((i) => len[i * 24]).concat(total) }; // where it stands a while
  })();
  const SPEED = 0.36, STRIDE = 0.50; // floor covered in a second; floor covered by one full turn of the legs
  // The hand in the room: 21 points, its palm, what it is doing. Set from the camera, or by setHand().
  const hand3 = { on: 0, pts: new Float32Array(63), palm: [0, 0, 0], hold: false, open: false, point: false, spin: 0, seen: -9, fresh: false };
  const fingertip = swirlMeter();
  // "Move like this": the pattern's path laid on the floor round the place the fox stands, walked in the pattern's own time
  function moveLike(p) {
    const R = inv ? norm([inv.r[0], 0, inv.r[2]]) : [1, 0, 0], V = norm([eye[0] || 0, 0, eye[2] || 1]);
    const span = 0.95, mid = [Math.max(-LIMIT[0] + span, Math.min(LIMIT[0] - span, life.pos[0])), Math.max(-LIMIT[1] + span * 0.6, Math.min(LIMIT[1] - span * 0.6, life.pos[2]))];
    // across the picture is across the screen; up in the picture is away from the viewer, as if drawn on the floor
    const floor = p.path.map((q) => [mid[0] + (R[0] * q[0] - V[0] * q[1]) * span, mid[1] + (R[2] * q[0] - V[2] * q[1]) * span]);
    const rounds = p.kind === 'hold' ? 1 : Math.max(1, Math.round(6 / Math.max(1.5, p.seconds * 2.2)));
    life.like = { floor, seconds: Math.max(1.5, p.seconds * 2.2), rounds, t: -1.2, kind: p.kind }; // it walks slower than a hand moves; first it goes to the start
    life.rest = 0;
  }
  let palmAway = false; // the hand turned as its owner sees it: what is nearer its camera is farther from the viewer
  let away = false; // the away view: first person, the hand reaching from the eye into the room
  const LIMIT = [ROOM.hx - 0.42, ROOM.hz - 0.40]; // as far as its middle may go
  // A tracked hand (21 picture points, perhaps their 3D shape) put into the room: across the picture is across the
  // screen, up is up, and a hand nearer its camera comes nearer the one who looks. null: no hand seen.
  function setHand(h, time = lastTime) {
    const r = h && readHand(h.pts, h.aspect || 4 / 3, h.world || null);
    kez.feed(r ? h : null, time * 1000, hand3.spin);
    if (!r || !inv) return ((hand3.fresh = false), fingertip.reset(), (hand3.spin = 0));
    const flip = h.mirrored ? -1 : 1, asp = h.aspect || 4 / 3;
    const near = Math.max(0, Math.min(1, (r.size - 0.14) / 0.30)); // 0 far from its camera … 1 close to it
    const k = hand3.fresh && hand3.away === away ? 0.45 : 1, unit = 0.46 / r.size; // drawn one size, whatever its distance: 0.46 along the palm
    hand3.away = away;
    let place; // from a point's offsets across, up and toward the camera (in room units) to its place in the room
    if (away) {
      // away: the hand is the viewer's own, reaching from the eye into the room. Where it is in the picture is where
      // it is on the screen; a hand pushed toward its camera goes deeper in.
      const deep = 0.8 + near * 3.8;
      const palm = add(eye, add(scale(inv.f, deep), add(scale(inv.r, (r.palm[0] - 0.5) * 2 * flip * 0.9 * deep * inv.tx), scale(inv.u, (0.5 - r.palm[1]) * 2 * 0.9 * deep * inv.ty))));
      palm[1] = Math.max(ROOM.y0 + 0.04, palm[1]);
      hand3.palm = hand3.palm.map((v, i) => mix(v, palm[i], k));
      place = (dx, dy, dz) => { const q = add(hand3.palm, add(scale(inv.r, dx), add(scale(inv.u, dy), scale(inv.f, dz)))); q[1] = Math.max(ROOM.y0 + 0.02, q[1]); return q; };
    } else {
      // seen from outside: across the picture is across the screen, up is up, nearer its camera is nearer the viewer
      const R = norm([inv.r[0], 0, inv.r[2]]), V = norm([eye[0], 0, eye[2]]); // the screen's right and the viewer's side, on the floor
      const across = (r.palm[0] - 0.5) * flip * 2 * ROOM.hx * 0.95, deep = (near * 2 - 1) * ROOM.hz * 0.9 * (palmAway ? -1 : 1); // palm away: pushed toward its camera, it goes away from the viewer
      const inRoom = (x, y, z) => [Math.max(-ROOM.hx + 0.08, Math.min(ROOM.hx - 0.08, x)), Math.max(ROOM.y0 + 0.04, Math.min(ROOM.y1 - 0.04, y)), Math.max(-ROOM.hz + 0.08, Math.min(ROOM.hz - 0.08, z))];
      const palm = inRoom(R[0] * across + V[0] * deep, ROOM.y0 + 0.1 + (1 - r.palm[1]) * (ROOM.y1 - ROOM.y0 - 0.2), R[2] * across + V[2] * deep);
      hand3.palm = hand3.palm.map((v, i) => mix(v, palm[i], k));
      place = (dx, dy, dz) => inRoom(hand3.palm[0] + R[0] * dx - V[0] * dz, hand3.palm[1] + dy, hand3.palm[2] + R[2] * dx - V[2] * dz);
    }
    for (let i = 0; i < 21; i++) {
      // toward its camera is toward the viewer from outside, and away from the viewer in the away view (dz: deeper in)
      const q = place((h.pts[i][0] - r.palm[0]) * asp * flip * unit, (r.palm[1] - h.pts[i][1]) * unit, (h.pts[i][2] || 0) * asp * unit * (away || palmAway ? -1 : 1));
      for (let j = 0; j < 3; j++) hand3.pts[i * 3 + j] = mix(hand3.pts[i * 3 + j], q[j], k);
    }
    hand3.hold = r.hold;
    hand3.open = r.open;
    hand3.point = r.point;
    hand3.spin = r.hold ? (fingertip.reset(), 0) : fingertip.add(time, r.tip[0] * asp * flip, r.tip[1]);
    const was = hand3.at || [...hand3.palm], gone = Math.max(1e-3, time - (hand3.seen || 0));
    hand3.speed = hand3.fresh && gone < 0.5 ? mix(hand3.speed || 0, Math.hypot(hand3.palm[0] - was[0], hand3.palm[1] - was[1], hand3.palm[2] - was[2]) / gone, 0.4) : 0; // room units a second
    hand3.at = [...hand3.palm];
    hand3.seen = time;
    hand3.fresh = true;
  }
  function walk(time, dt, form) {
    const fox = form.a.k === 0 && phaseOf(form) < 0.42 && form.sec > 1.2; // it stands still for its change, and just after it
    const there = fox && hand3.on > 0.5;
    const body = [life.pos[0], ROOM.y0 + 0.42 + life.lift, life.pos[2]];
    const toHand = Math.hypot(hand3.palm[0] - body[0], hand3.palm[2] - body[2]);
    // held: a gripping hand close to it takes it up; it stays held until the hand lets go or is lost
    if (!there || !hand3.hold) life.held = false;
    else if (!life.held && Math.hypot(toHand, hand3.palm[1] - body[1]) < 0.85) life.held = true;
    // spun: a fingertip going round near it turns it round on the spot, the same way
    const spin = there && !life.held && toHand < 1.6 ? hand3.spin : 0;
    life.spin = mix(life.spin, Math.max(-3.6, Math.min(3.6, spin * 0.55)), 1 - Math.exp(-dt * 3));
    // called: an open hand draws it over, sooner the more curious it is; a shy one keeps its round
    // the host: what it senses now, and what it does about it
    if (hostOn) {
      does = theHost.step(dt, {
        hand: there ? 1 : 0, near: there ? Math.max(0, 1 - toHand / 3) : 0, open: hand3.open ? 1 : 0, grip: hand3.hold ? 1 : 0,
        fast: there ? Math.min(1, (hand3.speed || 0) / 3) : 0, circling: there && Math.abs(hand3.spin) > 0.5 ? 1 : 0, held: life.held ? 1 : 0,
        walking: life.move, watched: performance.now() - hand < 1500 ? 1 : 0,
      });
    }
    const doing = hostOn && fox ? does.behaviour : null; // null: the plain animal, as before the host
    const free = there && !life.held && Math.abs(life.spin) < 0.4;
    const called = free && (doing ? doing === 'come' : !hand3.hold && tr('curiosity') > 0.35);
    const facing = free && doing === 'watch', fleeing = free && doing === 'away';
    if (doing === 'sleep' || doing === 'steady' || doing === 'rest') life.rest = Math.max(life.rest, 0.4);
    if (doing === 'play') life.rest = 0;
    if (doing === 'steady') life.heading += Math.sin(time * 5.2) * 0.9 * does.drives.dizzy * dt; // it sways, finding its feet
    if (life.rest > 0) life.rest -= dt;

    let goal, arrive = 0, hurry = 1;
    if (life.like && (!fox || life.held)) life.like = null;
    if (life.like && !called && !fleeing) {
      const m = life.like;
      m.t += dt;
      if (m.t > m.seconds * m.rounds + 0.6) life.like = null;
    }
    if (life.held) goal = null;
    else if (life.like && !called && !fleeing) {
      const m = life.like, u = Math.max(0, Math.min(0.9999, (m.t / m.seconds) % 1 || (m.t >= m.seconds * m.rounds ? 0.9999 : 0))) * (m.floor.length - 1);
      const a = m.floor[Math.floor(u)], b = m.floor[Math.min(m.floor.length - 1, Math.floor(u) + 1)], k = u - Math.floor(u);
      goal = m.t < 0 ? m.floor[0] : [mix(a[0], b[0], k), mix(a[1], b[1], k)];
      arrive = 0.06;
      hurry = 2.4; // it keeps up with the point it follows: nearer, slower; left behind, faster
    }
    else if (called) ((goal = [hand3.palm[0], hand3.palm[2]]), (arrive = 0.62));
    else if (facing) ((goal = [hand3.palm[0], hand3.palm[2]]), (arrive = 99)); // it only turns to it
    else if (fleeing) ((goal = [-Math.sign(hand3.palm[0] || 1) * LIMIT[0] * 0.92, -Math.sign(hand3.palm[2] || 1) * LIMIT[1] * 0.9]), (arrive = 0.3), (hurry = 1.5)); // the far corner from the hand
    else {
      const bold = tr('boldness');
      reach = mix(reach, 0.45 + 0.55 * Math.min(bold, 1) + 0.07 * Math.max(bold - 1, 0), 1 - Math.exp(-dt * 0.8));
      const ahead = () => PATH.at(life.s).map((v) => v * reach);
      goal = ahead(); // a point of its round, kept a little in front of it
      for (let i = 0; i < 40 && Math.hypot(goal[0] - life.pos[0], goal[1] - life.pos[2]) < 0.34; i++) {
        const stop = PATH.stops[life.nextStop % PATH.stops.length], before = life.s % PATH.total;
        life.s += 0.03;
        if (before <= stop && before + 0.03 > stop) {
          const passes = ((life.nextStop * 0.618) % 1) < (tr('wanderlust') - 0.5) / 1.5; // the more wanderlust, the more stops it walks past
          if (!passes) life.rest = (4.5 + ((time * 1.7) % 3)) * tr('calm');
          life.nextStop += 1;
        }
        goal = ahead();
      }
    }
    let want = 0;
    if (goal) {
      goal = [Math.max(-LIMIT[0], Math.min(LIMIT[0], goal[0])), Math.max(-LIMIT[1], Math.min(LIMIT[1], goal[1]))];
      const dx = goal[0] - life.pos[0], dz = goal[1] - life.pos[2], far = Math.hypot(dx, dz);
      let turn = Math.atan2(dz, dx) - life.heading;
      turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
      const resting = !called && !fleeing && !life.like && life.rest > 0;
      if (doing === 'play' && !life.like) hurry = Math.max(hurry, 2.1);
      if (far > arrive && !resting && Math.abs(life.spin) < 0.4) {
        life.heading += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn * (1 - Math.exp(-dt * 5)) * 1.0 + Math.sign(turn) * Math.min(Math.abs(turn), 0.6 * dt)));
        want = fox && time - life.hopAt > 1.6 ? Math.max(0.25, Math.cos(Math.min(Math.abs(turn), Math.PI / 2))) : 0; // it slows to turn
        if (called) want *= Math.min(1, 0.4 + (far - arrive) * 1.6); // and as it comes up to the hand
        if (hurry > 1) want *= Math.min(1, (far - arrive) * 3.2);
      } else if ((called || facing) && Math.abs(life.spin) < 0.4) { // standing by the hand, it faces it
        life.heading += turn * (1 - Math.exp(-dt * 2.5));
      }
    }
    life.heading += life.spin * dt;
    // how fast it gets going and comes to a stand: its own way, or the way the kept movements do (nearly there in that time)
    const quick = want ? (learned ? 2.6 / Math.max(0.12, Math.min(3, learned.rise)) : 2.2) : learned ? 2.6 / Math.max(0.12, Math.min(3, learned.fall)) : 4.5;
    life.move = mix(life.move, Math.max(want, Math.min(0.45, Math.abs(life.spin) * 0.2)), 1 - Math.exp(-dt * quick));
    const step = SPEED * tr('pace') * hurry * life.move * dt * (want ? 1 : 0);
    life.pos[0] = Math.max(-LIMIT[0], Math.min(LIMIT[0], life.pos[0] + Math.cos(life.heading) * step));
    life.pos[2] = Math.max(-LIMIT[1], Math.min(LIMIT[1], life.pos[2] + Math.sin(life.heading) * step));
    life.gait += ((step + Math.abs(life.spin) * dt * 0.09) / (STRIDE * Math.max(0.35, tr('stride')))) * 2 * Math.PI; // turning on the spot, it steps too
    if (life.move < 0.02) life.gait = mix(life.gait, Math.round(life.gait / Math.PI) * Math.PI + Math.PI / 2, 1 - Math.exp(-dt * 6)); // it comes to stand square

    // in the hand: it goes where the hand goes and as high, within the room; let go, it comes down and lands
    if (life.held) {
      const k = 1 - Math.exp(-dt * 7);
      life.pos[0] = mix(life.pos[0], Math.max(-LIMIT[0], Math.min(LIMIT[0], hand3.palm[0])), k);
      life.pos[2] = mix(life.pos[2], Math.max(-LIMIT[1], Math.min(LIMIT[1], hand3.palm[2])), k);
      life.lift = mix(life.lift, Math.max(0, Math.min(ROOM.y1 - ROOM.y0 - 1.0, hand3.palm[1] - ROOM.y0 - 0.5)), k);
      life.fall = 0;
    } else if (life.lift > 0) {
      life.fall += 5.5 * dt;
      life.lift -= life.fall * dt;
      if (life.lift <= 0) ((life.lift = 0), (life.hopAt = time - 0.8), (life.fall = 0)); // the landing: the squash and the ring on the floor
    }
    life.pos[1] = ROOM.y0 + life.lift;
    hand3.on = mix(hand3.on, time - hand3.seen < 0.6 ? 1 : 0, 1 - Math.exp(-dt * 8)); // a lost hand fades out
  }
  function live(time, dt, form) {
    walk(time, dt, form);
    // it watches the pointer; with none, the one who is looking at it
    const ch = Math.cos(life.heading), sh = Math.sin(life.heading);
    const head = [life.pos[0] + ch * 0.5, life.pos[1] + 0.72, life.pos[2] + sh * 0.5];
    const target = hand3.on > 0.5 ? hand3.palm : pointer[0] >= 0 && !downs.size ? add(eye, scale(ray(pointer[0], pointer[1]), Math.hypot(...sub(head, eye)))) : eye;
    const w = sub(target, head);
    const d = [ch * w[0] + sh * w[2], w[1], -sh * w[0] + ch * w[2]]; // as the fox itself sees it
    const turn = Math.min(1.25, tr('curiosity'));
    const yaw = Math.max(-1.0, Math.min(1.0, Math.atan2(d[2], d[0]))) * turn;
    const pitch = Math.max(-0.28, Math.min(0.42, Math.atan2(d[1], Math.hypot(d[0], d[2])))) * turn;
    const k = 1 - Math.exp(-dt * 3.2 * Math.max(0.15, tr('alertness')));
    life.look[0] = mix(life.look[0], yaw, k);
    const low = hostOn && (does.behaviour === 'sleep' || does.behaviour === 'steady') && form.a.k === 0;
    life.look[1] = mix(life.look[1], low ? -0.26 : pitch, k);
    if (low) life.look[0] = mix(life.look[0], 0, k);
    if (time > life.nextBlink) life.nextBlink = time + (2.2 + ((time * 7.31) % 3.4)) / Math.max(0.25, tr('alertness'));
    const toBlink = life.nextBlink - time; // its lids close and open in the last sixth of a second before the next one is set
    life.blink = toBlink < 0.16 ? 1 - Math.abs(toBlink - 0.08) / 0.08 : 0;
    if (hostOn && does.behaviour === 'sleep' && form.a.k === 0) life.blink = life.lids = Math.min(1, (life.lids || 0) + dt * 2.5); // its eyes close
    else life.lids = 0;
    // a hop: it gathers itself, leaves the ground, lands and settles
    const calm = form.a.k === 0 && phaseOf(form) < 0.4 && form.sec > 6 && life.move < 0.03 && life.rest > 1.6 && hand3.on < 0.5 && life.lift === 0; // it hops only from a stand, and not with a hand in the room
    const play = tr('playfulness'); // at nothing it never hops; at the top it hops at nearly every stand
    const romp = hostOn && does.behaviour === 'play' && form.a.k === 0 && phaseOf(form) < 0.4 && form.sec > 6 && life.lift === 0 && time - life.hopAt > 2.6;
    if (romp && time > life.nextHop) ((life.hopAt = time), (life.nextHop = time + 2.6 + ((time * 3.7) % 1.5))); // at play it hops in its run
    if (calm && play > 0.05 && time > life.nextHop) ((life.hopAt = time), (life.nextHop = time + (9 + ((time * 3.7) % 6)) / (play * play)));
    const h = time - life.hopAt;
    if (h >= 0 && h < 1.3) {
      if (h < 0.28) life.hop = [0, -0.16 * smooth(0, 0.28, h)];
      else if (h < 0.80) {
        const u = (h - 0.28) / 0.52;
        life.hop = [0.30 * 4 * u * (1 - u), 0.10 * Math.sin(u * Math.PI) - 0.16 * (1 - smooth(0, 0.2, u))];
      } else life.hop = [0, -0.14 * Math.exp(-(h - 0.8) * 9) * Math.cos((h - 0.8) * 22)];
      life.ripple = h >= 0.8 ? h - 0.8 : 99;
    } else {
      life.hop = [0, 0];
      life.ripple = h >= 1.3 && h < 6 ? h - 0.8 : 99;
    }
  }

  function simulateField(time) {
    if (!rd) return;
    gl.useProgram(P.rd.p);
    gl.bindVertexArray(empty);
    gl.viewport(0, 0, RDN, RDN);
    gl.disable(gl.BLEND);
    gl.uniform2f(P.rd.u.u_px, 1 / RDN, 1 / RDN);
    gl.uniform1i(P.rd.u.u_s, 0);
    const steps = seeded ? (still ? 2 : 10) : 1;
    for (let i = 0; i < steps; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, rd[1].fb);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, rd[0].t);
      gl.uniform1f(P.rd.u.u_seed, seeded ? 0 : 7);
      gl.uniform4f(P.rd.u.u_wound, wound ? wound[0] : 0, wound ? wound[1] : 0, wound ? wound[2] : 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      rd.reverse();
      seeded = true;
      wound = null;
    }
  }

  function slabParticles() {
    const out = [];
    for (const key of ['x3', 'cost']) {
      const s = slabs.find((x) => x.key === key);
      const sim = sims[key];
      if (Math.hypot(...sub(s.pos, eye)) < 2.3) continue;
      const st = sim.w.state();
      for (let i = 0; i < st.X.length; i++) {
        const x = (st.X[i] / sim.L) * 2 - 1;
        const y = (st.Y[i] / sim.L) * 2 - 1;
        const q = [Math.abs(x), Math.abs(y)];
        if (Math.max(q[0] * 0.5 + q[1] * 0.8660254, q[0]) > 0.8) continue; // inside the hex only
        const p = add(local(s, x, y), [s.m[8] * 0.012, s.m[9] * 0.012, s.m[10] * 0.012]);
        const limp = st.limp[i];
        out.push(p[0], p[1], p[2], ...(limp ? COL.trace : COL.ink), limp ? 0.7 : 0.85, 0.022, 0);
      }
    }
    B.slabPts.set(new Float32Array(out));
  }

  function frame(now) {
    if (closed) return;
    raf = requestAnimationFrame(frame);
    if (kez.on) return ((last = now), undefined); // the hand's own view is up: the room waits, and costs nothing
    if (document.hidden) return;
    resize();
    const time = still ? 12 : held !== null ? held : (now - t0) / 1000 + CYCLE - 1.9; // it opens as the grains whirl in and become the fox
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // a first frame can carry a time from before the scene was made
    last = now;

    // camera
    if (!still && !away && now - hand > 4000) cam.to.yaw += dt * 0.07;
    const k = 1 - Math.exp(-dt * (now - t0 < 9000 && !hand ? 0.55 : 4)); // the first seconds: a slow pull back
    cam.yaw = mix(cam.yaw, cam.to.yaw, k);
    cam.pitch = mix(cam.pitch, cam.to.pitch, k);
    cam.dist = mix(cam.dist, cam.to.dist, k);
    cam.target = cam.target.map((v, i) => mix(v, cam.to.target[i], k));
    eye = add(cam.target, [Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist, Math.sin(cam.pitch) * cam.dist, Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist]);
    const aspect = Wd / Hd;
    const fov = aspect < 1 ? 1.05 : 0.72;
    const view = M.look(eye, cam.target);
    vp = M.mul(M.persp(fov, aspect, 0.1, 80), view);
    const f = norm(sub(cam.target, eye));
    const r = norm(cross(f, [0, 1, 0]));
    inv = { f, r, u: cross(r, f), ty: Math.tan(fov / 2), tx: Math.tan(fov / 2) * aspect };
    const px = Hd / (2 * Math.tan(fov / 2)); // pixels per world unit at distance 1

    // the lab's worlds: a few each frame, in turn
    if (!still && !plain) {
      for (let i = 0; i < Q.sims; i++) {
        const key = simOrder[simAt++ % simOrder.length];
        sims[key].step();
        if (sims[key].tex) put(sims[key].tex, sims[key].frame());
      }
    }
    if (!plain) (slabParticles(), simulateField(time));

    lastTime = time;
    if (tabOpen && stats.frames % 6 === 0) showHost();
    // ---- draw the scene ----
    const form = formAt(time);
    const phase = phaseOf(form);
    if (!still) live(time, dt, form);
    const solid = solidFor(Q.solid); // null while its shader is still being built: the fox is grains until then
    const corp = solid ? corpOf(form) * smooth(0, 2200, now - solid.since) : 0; // flesh comes in grain by grain, also when it is ready late
    const fox = foxShare(form);
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb);
    gl.viewport(0, 0, Wd, Hd);
    gl.clearColor(...(plain ? [0, 0, 0] : COL.bg), 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(empty);
    const rays = (pr) => {
      gl.uniform3f(pr.u.u_f, ...inv.f);
      gl.uniform3f(pr.u.u_r, ...inv.r);
      gl.uniform3f(pr.u.u_u, ...inv.u);
      gl.uniform2f(pr.u.u_tan, inv.tx, inv.ty);
    };

    gl.useProgram(P.sky.p);
    rays(P.sky);
    gl.uniform1f(P.sky.u.u_t, time);
    if (!plain) gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(P.floor.p);
    gl.uniformMatrix4fv(P.floor.u.u_vp, false, vp);
    gl.uniform1f(P.floor.u.u_y, FLOOR_Y);
    gl.uniform1f(P.floor.u.u_t, time);
    gl.uniform1f(P.floor.u.u_ripple, life.ripple);
    gl.uniform1f(P.floor.u.u_beat, beatOf(form));
    if (eye[1] > FLOOR_Y && !plain) gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);

    // solid things, with depth: the office floor, the tiles, the body's grains, the body made flesh
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(P.roomFloor.p);
    gl.bindVertexArray(B.roomFloor.vao);
    gl.uniformMatrix4fv(P.roomFloor.u.u_vp, false, vp);
    gl.uniform3f(P.roomFloor.u.u_eye, ...eye);
    gl.uniform3f(P.roomFloor.u.u_pos, ...life.pos);
    gl.uniform1f(P.roomFloor.u.u_heading, life.heading);
    gl.uniform1f(P.roomFloor.u.u_fox, fox * (1 - 0.7 * Math.min(1, life.lift / 0.8)));
    gl.uniform4f(P.roomFloor.u.u_hand, ...hand3.palm, hand3.on);
    gl.uniform1f(P.roomFloor.u.u_ripple, life.ripple);
    gl.drawArrays(gl.TRIANGLES, 0, B.roomFloor.n);
    gl.useProgram(P.slab.p);
    gl.bindVertexArray(B.hex.vao);
    gl.uniformMatrix4fv(P.slab.u.u_vp, false, vp);
    gl.uniform1i(P.slab.u.u_s, 0);
    gl.activeTexture(gl.TEXTURE0);
    for (const s of plain ? [] : slabs) {
      gl.uniformMatrix4fv(P.slab.u.u_m, false, s.m);
      gl.uniform1f(P.slab.u.u_fade, smooth(1.7, 3.0, Math.hypot(...sub(s.pos, eye))));
      const sim = sims[s.key];
      if (s.key === 'x0' && rd) {
        gl.bindTexture(gl.TEXTURE_2D, rd[0].t);
        gl.uniform1f(P.slab.u.u_mode, 1);
        gl.uniform1f(P.slab.u.u_top, 0.36);
        gl.uniform3f(P.slab.u.u_tint, ...COL.ink);
      } else if (sim && sim.tex) {
        gl.bindTexture(gl.TEXTURE_2D, sim.tex.t);
        gl.uniform1f(P.slab.u.u_mode, 0);
        gl.uniform1f(P.slab.u.u_top, sim.top);
        gl.uniform3f(P.slab.u.u_tint, ...(s.key === 'x4' ? COL.acc : COL.ink));
      } else {
        gl.bindTexture(gl.TEXTURE_2D, sims.x1.tex.t);
        gl.uniform1f(P.slab.u.u_mode, 0);
        gl.uniform1f(P.slab.u.u_top, 1e9); // an empty dark plate behind the particles
        gl.uniform3f(P.slab.u.u_tint, ...COL.ink);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 18);
    }

    gl.useProgram(P.body.p);
    gl.bindVertexArray(B.body.vao);
    gl.uniformMatrix4fv(P.body.u.u_vp, false, vp);
    gl.uniform3f(P.body.u.u_eye, ...eye);
    gl.uniform1f(P.body.u.u_t, time);
    gl.uniform1f(P.body.u.u_count, B.body.n);
    gl.uniform1f(P.body.u.u_px, px * 0.0095);
    gl.uniform1f(P.body.u.u_a, form.a.k);
    gl.uniform1f(P.body.u.u_b, form.b.k);
    gl.uniform1f(P.body.u.u_ph, phase);
    gl.uniform2f(P.body.u.u_look, life.look[0], life.look[1]);
    gl.uniform1f(P.body.u.u_blink, life.blink);
    gl.uniform2f(P.body.u.u_hop, life.hop[0], life.hop[1]);
    gl.uniform1f(P.body.u.u_corp, corp);
    gl.uniform3f(P.body.u.u_pos, ...life.pos);
    gl.uniform1f(P.body.u.u_heading, life.heading);
    gl.uniform1f(P.body.u.u_gait, life.gait);
    gl.uniform1f(P.body.u.u_move, life.move);
    gl.uniform4f(P.body.u.u_gp, tr('swing'), tr('lift'), tr('bounce'), tr('tail'));
    gl.drawArrays(gl.POINTS, 0, B.body.n);

    const drawSolid = (pos, heading, yaw, gait, mir) => {
      gl.uniformMatrix4fv(solid.u.u_vp, false, vp);
      gl.uniform3f(solid.u.u_eye, ...eye);
      rays(solid);
      gl.uniform2f(solid.u.u_look, yaw, life.look[1]);
      gl.uniform1f(solid.u.u_blink, life.blink);
      gl.uniform2f(solid.u.u_hop, life.hop[0], life.hop[1]);
      gl.uniform1f(solid.u.u_t, time);
      gl.uniform1f(solid.u.u_corp, corp);
      gl.uniform3f(solid.u.u_pos, ...pos);
      gl.uniform1f(solid.u.u_heading, heading);
      gl.uniform1f(solid.u.u_gait, gait);
      gl.uniform1f(solid.u.u_move, life.move);
      gl.uniform4f(solid.u.u_gp, tr('swing'), tr('lift'), tr('bounce'), tr('tail'));
      gl.uniform4f(solid.u.u_mir, ...mir);
      gl.uniform4f(solid.u.u_room, ROOM.hx, ROOM.hz, ROOM.y0, ROOM.y1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    if (solid && corp > 0.002) {
      gl.useProgram(solid.p);
      gl.bindVertexArray(empty);
      drawSolid(life.pos, life.heading, life.look[0], life.gait, [0, 0, 0, 0]);
    }

    // everything of light: added on, hidden by what is solid, hiding nothing itself
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    // its image in the plexi: the animal again, behind each sheet it stands near (only sheets seen from their inner side)
    if (solid && corp > 0.002) {
      gl.useProgram(solid.p);
      gl.bindVertexArray(empty);
      const [x, y, z] = life.pos, h = life.heading;
      for (const m of [
        { near: ROOM.hz - z, seen: eye[2] < ROOM.hz, pos: [x, y, 2 * ROOM.hz - z], heading: -h, plane: [0, 1, ROOM.hz] },
        { near: ROOM.hz + z, seen: eye[2] > -ROOM.hz, pos: [x, y, -2 * ROOM.hz - z], heading: -h, plane: [0, 1, -ROOM.hz] },
        { near: ROOM.hx - x, seen: eye[0] < ROOM.hx, pos: [2 * ROOM.hx - x, y, z], heading: Math.PI - h, plane: [1, 0, ROOM.hx] },
        { near: ROOM.hx + x, seen: eye[0] > -ROOM.hx, pos: [-2 * ROOM.hx - x, y, z], heading: Math.PI - h, plane: [1, 0, -ROOM.hx] },
      ]) {
        const strength = (1 - smooth(0.35, 1.5, m.near)) * 0.42 * fox * corp;
        if (m.seen && strength > 0.01) drawSolid(m.pos, m.heading, -life.look[0], life.gait + Math.PI, [...m.plane, strength]);
      }
    }
    // the plexi: there all the time, seen only where the animal is near it
    gl.useProgram(P.wall.p);
    gl.bindVertexArray(B.walls.vao);
    gl.uniformMatrix4fv(P.wall.u.u_vp, false, vp);
    gl.uniform3f(P.wall.u.u_eye, ...eye);
    gl.uniform3f(P.wall.u.u_pos, ...life.pos);
    gl.uniform1f(P.wall.u.u_fox, fox);
    gl.uniform2f(P.wall.u.u_y, ROOM.y0, ROOM.y1);
    gl.uniform4f(P.wall.u.u_hand, ...hand3.palm, hand3.on);
    gl.drawArrays(gl.TRIANGLES, 0, B.walls.n);

    gl.bindVertexArray(empty);
    gl.useProgram(P.snow.p);
    gl.uniformMatrix4fv(P.snow.u.u_vp, false, vp);
    gl.uniform1f(P.snow.u.u_t, time);
    gl.uniform1f(P.snow.u.u_px, px);
    gl.uniform3f(P.snow.u.u_room, ROOM.hx, ROOM.hz, ROOM.y1);
    if (!plain) gl.drawArrays(gl.POINTS, 0, Q.snow);

    gl.useProgram(P.line.p);
    gl.bindVertexArray(B.lines.vao);
    gl.uniformMatrix4fv(P.line.u.u_vp, false, vp);
    gl.uniform1f(P.line.u.u_t, time);
    if (!plain) gl.drawArrays(gl.LINES, 0, B.lines.n);
    if (hand3.on > 0.02) { // the hand: its bones as lines of light, its joints as points; brighter when it grips
      const a = hand3.on * (hand3.hold ? 1 : 0.62), c = hand3.hold ? COL.ink : COL.acc, at = (i) => [hand3.pts[i * 3], hand3.pts[i * 3 + 1], hand3.pts[i * 3 + 2]];
      gl.disable(gl.DEPTH_TEST); // seen through the animal and the glass, as a thing of light
      B.handLines.set(new Float32Array(BONES.flatMap(([i, j]) => [...at(i), ...c, a, -1, ...at(j), ...c, a, -1])));
      gl.bindVertexArray(B.handLines.vao);
      gl.drawArrays(gl.LINES, 0, B.handLines.n);
      gl.enable(gl.DEPTH_TEST);
    }

    gl.useProgram(P.pts.p);
    gl.uniformMatrix4fv(P.pts.u.u_vp, false, vp);
    gl.uniform1f(P.pts.u.u_px, px);
    if (!plain) {
      gl.bindVertexArray(B.pts.vao);
      gl.drawArrays(gl.POINTS, 0, B.pts.n);
      gl.bindVertexArray(B.slabPts.vao);
      gl.drawArrays(gl.POINTS, 0, B.slabPts.n);
    }
    if (hand3.on > 0.02) {
      const a = hand3.on * (hand3.hold ? 1 : 0.8), c = hand3.hold ? COL.ink : COL.acc, tips = new Set([4, 8, 12, 16, 20]);
      const pts = [];
      const at = (i) => [hand3.pts[i * 3], hand3.pts[i * 3 + 1], hand3.pts[i * 3 + 2]];
      for (let i = 0; i < 21; i++) pts.push(...at(i), ...c, a, tips.has(i) ? 0.085 : 0.06, 0);
      const thick = kez.scan ? scanWidths(kez.scan, 0.46) : null; // scanned: each bone as thick as that hand's own
      BONES.forEach(([i, j], b) => { for (let t = 1; t < 5; t++) pts.push(...at(i).map((v, n) => mix(v, at(j)[n], t / 5)), ...c, a * 0.42, thick ? Math.max(0.03, thick[b]) : 0.058, 0); }); // a finger has thickness
      for (const [i, j] of [[5, 9], [9, 13], [13, 17], [1, 5]]) for (let t = 1; t < 4; t++) { // and the palm is not hollow
        const m = at(i).map((v, n) => (v + at(j)[n]) / 2);
        pts.push(...m.map((v, n) => mix(v, at(0)[n], t / 4)), ...c, a * 0.3, 0.075, 0);
      }
      if (hand3.away && inv) { // away: a forearm, from the wrist back to below the eye, so that the hand is one's own
        const side = dot(sub(hand3.palm, eye), inv.r) >= 0 ? 1 : -1;
        const elbow = add(eye, add(scale(inv.f, 0.42), add(scale(inv.u, -0.46), scale(inv.r, 0.26 * side))));
        for (let t = 1; t <= 16; t++) for (const off of [-1, 1]) { // two rows, a little apart: the two bones of the arm
          const q = at(0).map((v, n) => mix(v, elbow[n], t / 16)), w = 0.035 + 0.02 * (t / 16);
          pts.push(q[0] + inv.r[0] * off * w, q[1] + inv.r[1] * off * w, q[2] + inv.r[2] * off * w, ...c, a * 0.34 * (1 - 0.6 * (t / 16)), 0.07, 0);
        }
      }
      pts.push(...hand3.palm, ...c, a * 0.5, hand3.hold ? 0.30 : 0.42, 2); // the palm: a hex ring, drawn in when it grips
      gl.disable(gl.DEPTH_TEST);
      B.handPts.set(new Float32Array(pts));
      gl.bindVertexArray(B.handPts.vao);
      gl.drawArrays(gl.POINTS, 0, B.handPts.n);
      gl.enable(gl.DEPTH_TEST);
    }
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);

    // ---- glow, then the finished picture ----
    gl.disable(gl.BLEND);
    gl.bindVertexArray(empty);
    if (Q.bloom) {
      gl.useProgram(P.blur.p);
      gl.uniform1i(P.blur.u.u_s, 0);
      gl.viewport(0, 0, blurA.w, blurA.h);
      const pass = (src, dst, dx, dy, cut) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
        gl.bindTexture(gl.TEXTURE_2D, src.t);
        gl.uniform2f(P.blur.u.u_dir, dx, dy);
        gl.uniform1f(P.blur.u.u_cut, cut);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      pass(scene, blurA, 1.6 / blurA.w, 0, 1); // 1: take only what marked itself as light
      pass(blurA, blurB, 0, 1.6 / blurA.h, 0);
      pass(blurB, blurA, 3.0 / blurA.w, 0, 0);
      pass(blurA, blurB, 0, 3.0 / blurA.h, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, Wd, Hd);
    gl.useProgram(P.final.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, scene.t);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, blurB.t);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(P.final.u.u_s, 0);
    gl.uniform1i(P.final.u.u_b, 1);
    gl.uniform1f(P.final.u.u_t, time);
    gl.uniform1f(P.final.u.u_bloom, Q.bloom ? (plain ? 0.6 : 1.05) : 0);
    gl.uniform1f(P.final.u.u_lens, plain ? 0 : 1); // plain: no parted colours, no darkened edge, no film grain
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // ---- words: the slabs' names, and the thing under the pointer ----
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    const toScreen = (p) => {
      const c = M.apply(vp, p);
      return c[3] > 0 ? [(c[0] * 0.5 + 0.5) * cw, (1 - (c[1] * 0.5 + 0.5)) * ch, c[3]] : null;
    };
    const corners = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) corners.push(toScreen([x, y, z]));
    const box = corners.every(Boolean) ? [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1]))] : null;
    const centreDist = Math.hypot(...eye);
    slabs.forEach((s, i) => {
      const sc = toScreen(add(s.pos, scale(norm([s.pos[0], 0, s.pos[2]]), s.R * 1.2)));
      const behind = sc && box && sc[2] > centreDist && sc[0] > box[0] && sc[0] < box[2] && sc[1] > box[1] && sc[1] < box[3];
      labels[i].style.display = sc && !behind ? '' : 'none';
      if (sc) labels[i].style.transform = `translate(${sc[0].toFixed(1)}px, ${sc[1].toFixed(1)}px) translate(-50%, 0)`;
    });
    let near = null;
    if (pointer[0] >= 0 && !downs.size) {
      const rect = canvas.getBoundingClientRect();
      for (const it of pick) {
        const sc = toScreen(it.p);
        if (!sc) continue;
        const d = Math.hypot(sc[0] - (pointer[0] - rect.left), sc[1] - (pointer[1] - rect.top));
        if (d < 16 && (!near || d < near.d)) near = { d, it, sc };
      }
    }
    callout.hidden = !near;
    if (near) {
      callout.firstChild.textContent = near.it.title;
      callout.lastChild.textContent = near.it.text;
      callout.style.transform = `translate(${Math.min(cw - 300, near.sc[0] + 18).toFixed(0)}px, ${Math.max(8, near.sc[1] - 46).toFixed(0)}px)`;
    }

    frames++;
    stats.frames++;
    if (now - fpsAt > 1000) {
      fps = Math.round((frames * 1000) / (now - fpsAt));
      frames = 0;
      fpsAt = now;
      read.textContent = `${phaseOf(form) > 0.93 ? form.b.name : form.a.name}${corp > 0.5 ? ' · flesh' : ''} · ${fps} fps · ${Math.round(Q.body / 1000)}k grains · ${q} · ${data.built.v}`;
    }
  }

  function setQuality(name) {
    q = name;
    Q = QUALITY[q];
    makeBody();
    Wd = 0;
  }
  root.querySelector('#v3-q').addEventListener('click', () => setQuality(q === 'low' ? 'mid' : q === 'mid' ? 'high' : 'low'));
  function close() {
    if (closed) return;
    closed = true;
    liveStop(); // nothing goes on being sent or shown once the view is shut
    kez.stop();
    camOff(); // the camera goes dark with the view
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    root.remove();
    if (onClose) onClose();
  }
  root.querySelector('#v3-close').addEventListener('click', close);
  raf = requestAnimationFrame(frame);
  return { close, stats, setQuality, get quality() { return q; }, get form() { const f = formAt(still ? 12 : (performance.now() - t0) / 1000 + CYCLE - 1.9); return phaseOf(f) > 0.93 ? f.b.name : f.a.name; }, liveBed: !!rd, setTraits, get traits() { return { ...traits }; }, get tablet() { return tabOpen; },
    // a hand given by hand (for a look without a camera): { pts, world, aspect, mirrored } or null
    // the host: its state now; its drives set by hand (for a look); off, the wheels alone decide
    get host() { return { on: hostOn, ...does, model: theHost.model, traits: Object.fromEntries(Object.keys(traits).map((k) => [k, tr(k) * 10])) }; },
    setDrives(d) { theHost.set(d); does = theHost.state; }, setHost(on) { hostOn = !!on; },
    learning, setLearn, moveLike, get learned() { return learned; }, get like() { return life.like ? { t: life.like.t, seconds: life.like.seconds, rounds: life.like.rounds, floor: life.like.floor } : null; },
    // Live: start as sender (a new code unless one is given) or as watcher; what it is doing now
    live: { share: (code) => liveStart('send', code || newCode()), watch: (code) => liveStart('watch', code), stop: liveStop, send: (h) => (liveRole === 'send' && liveLink ? liveLink.send(h) : Promise.resolve(false)),
      remember, get known() { return known.map((d) => ({ id: d.id, name: d.name })); }, pair: (id, role) => { const d = known.find((k) => k.id === id); return d ? liveStart(role, d.bond, d) : Promise.reject(new Error('no such device')); },
      get state() { return { role: liveRole, code: codeOut.textContent, canRemember: !keepBox.hidden, peer: peerName, name: nameIn.value, link: liveLink ? liveLink.state : null, chip: liveChip.textContent, said: liveSaid.textContent }; } }, setLive,
    plain, kez, setKez, setPalmAway, get palmAway() { return palmAway; },
    setAway, get away() { return away; }, get eye() { return [...eye]; },
    setHand, get hand() { return { on: hand3.on, palm: [...hand3.palm], pts: Array.from(hand3.pts), hold: hand3.hold, open: hand3.open, spin: hand3.spin, camera: !!cam3 }; }, setTablet: setTab, get fox() { return { pos: [...life.pos], heading: life.heading, move: life.move, resting: life.rest > 0, held: life.held, lift: life.lift, spin: life.spin }; },
    // for a look at a later moment of its round: the walk run forward by so many seconds, with its rests skipped when asked
    stroll(sec, rests = true, again = null) { const f = formAt(12), from = Math.max(lastTime, strolled); for (let i = 0; i < sec / 0.05; i++) { const t = from + i * 0.05; if (!rests) life.rest = 0; if (again) again(t); else if (hand3.fresh) hand3.seen = t; walk(t, 0.05, f); } strolled = from + sec; }, // its own clock runs on from call to call
    // hold(sec): the form's clock stopped at that second, for a steady look (the walk goes on); hold(null) lets it run
    hold(sec) { held = sec; },
    seek(sec) { t0 = performance.now() - (sec - CYCLE + 1.9) * 1000; } };
}
