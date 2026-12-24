// The developer view's 3D mode: the whole project as one scene, in the Hex suit. Plain WebGL2, no library.
//   the cube      a glass cube; its bed is a Gray-Scott field run on the graphics card (click it: a wound, which heals)
//   the body      grains gathered into a form that changes on a heartbeat: four beats, each stronger, then the snap
//   six slabs     the lab's experiments, each running the lab's own module on the processor, one or two a frame
//   the ring      one hex cell per feature: active, new, in work, planned
//   the helix     one bead per step of the history, newest on top
//   the sky       one point per term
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

const FLOOR_VS = `#version 300 es
uniform mat4 u_vp; uniform float u_y;
out vec3 v_w;
void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2))*2.0-1.0; v_w = vec3(p.x*40.0, u_y, p.y*40.0); gl_Position = u_vp*vec4(v_w, 1.0); }`;
const FLOOR_FS = `#version 300 es
precision highp float;
uniform float u_t; uniform vec3 u_eye;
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
  vec3 c = vec3(0.122, 0.122, 0.137)*line*1.6 + vec3(0.494, 0.827, 0.875)*line*scan*0.9;
  float pool = exp(-r*r*0.09)*0.05;
  o = vec4(c*fade + vec3(0.494, 0.827, 0.875)*pool*0.25, line*scan*fade);
}`;

// the bed: a grid of grains lifted by the field
const BED_VS = `#version 300 es
precision highp float;
uniform mat4 u_vp; uniform sampler2D u_rd; uniform float u_n; uniform float u_px; uniform float u_live;
out vec4 v_c;
${HASH}
void main(){
  float id = float(gl_VertexID); float gx = mod(id, u_n); float gz = floor(id/u_n);
  vec3 h = hash3(id);
  vec2 uv = (vec2(gx, gz) + h.xy)/u_n;
  float v = u_live > 0.5 ? texture(u_rd, uv).g : 0.18 + 0.12*sin(uv.x*19.0)*sin(uv.y*17.0);
  vec3 p = vec3((uv.x*2.0-1.0)*0.97, -0.97 + v*0.10 + h.z*0.014, (uv.y*2.0-1.0)*0.97);
  gl_Position = u_vp*vec4(p, 1.0);
  gl_PointSize = clamp(u_px*(0.7 + v*0.5)/gl_Position.w, 1.0, 5.0);
  float k = smoothstep(0.04, 0.34, v);
  v_c = vec4(mix(vec3(0.30, 0.31, 0.34), vec3(0.914, 0.906, 0.886), k), 0.42 + 0.50*k);
}`;
const DOT_FS = `#version 300 es
precision highp float;
in vec4 v_c; out vec4 o;
void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.18, length(d)); o = vec4(v_c.rgb*v_c.a*a, a); }`;

// the body: grains gathered into a form. Its first form is an arctic fox (a cloud of points made once, on the
// processor, from soft volumes: see foxCloud); then it changes, on a heartbeat, into forms of its own.
const BODY_VS = `#version 300 es
precision highp float;
uniform mat4 u_vp; uniform float u_t; uniform float u_count; uniform float u_px;
uniform float u_a; uniform float u_b; uniform float u_ph;   // the form it has, the form it is going to, how far along
in vec3 a_fox; in vec3 a_nrm; in vec2 a_tag;                // a_tag: x = 0 fur, 1 eye, 2 nose, 3 inside of the ear; y = 0 body, 1 head, 2 tail, 3 leg
out vec4 v_c; out vec3 v_n; out float v_lit; out float v_ao;
${HASH}
const float TAU = 6.2831853;
mat2 rot(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
// the fox, alive: it breathes, its tail sways, its head turns a little and nods
vec3 fox(out vec3 n){
  vec3 p = a_fox; n = a_nrm;
  float breath = sin(u_t*1.7)*0.5 + 0.5;
  if (a_tag.y < 0.5) { float w = smoothstep(0.55, 0.0, abs(p.x - 0.05)); p.y += (p.y - 0.5)*0.035*breath*w; p.z *= 1.0 + 0.03*breath*w; }
  if (a_tag.y > 0.5 && a_tag.y < 1.5) {                      // head, about the neck
    vec3 piv = vec3(0.46, 0.72, 0.0); vec3 q = p - piv;
    float yaw = 0.22*sin(u_t*0.43) + 0.07*sin(u_t*1.31); float nod = 0.07*sin(u_t*0.61 + 1.0);
    q.xz = rot(yaw)*q.xz; n.xz = rot(yaw)*n.xz; q.xy = rot(nod)*q.xy; n.xy = rot(nod)*n.xy; p = piv + q;
  }
  if (a_tag.y > 1.5 && a_tag.y < 2.5) {                      // tail, about its root, more toward the tip
    vec3 piv = vec3(-0.50, 0.53, 0.0); vec3 q = p - piv; float w = clamp(length(q)/0.72, 0.0, 1.0);
    float sway = (0.26*sin(u_t*0.9) + 0.08*sin(u_t*2.3))*w*w; q.xz = rot(sway)*q.xz; n.xz = rot(sway)*n.xz;
    q.y += 0.03*sin(u_t*1.1 + 0.6)*w; p = piv + q;
  }
  p = p*0.80 + vec3(0.10, -0.80, 0.0);                       // into the cube, paws on the bed
  return p;
}
vec3 orb(float i, vec3 h){ float y = 1.0 - 2.0*i; float r = sqrt(max(0.0, 1.0 - y*y)); float a = i*u_count*2.3999632;
  float rad = h.x < 0.16 ? 0.16*sqrt(h.y) : 0.40 + 0.05*h.z; return vec3(cos(a)*r, y, sin(a)*r)*rad; }
vec3 prism(float i, vec3 h){ float e = floor(h.x*18.0); float t = h.y; vec3 p;
  if (e < 12.0) { float k = mod(e, 6.0); float a0 = k/6.0*TAU; float a1 = (k + 1.0)/6.0*TAU;
    p = vec3(mix(cos(a0), cos(a1), t), e < 6.0 ? 0.5 : -0.5, mix(sin(a0), sin(a1), t)); }
  else { float a = (e - 12.0)/6.0*TAU; p = vec3(cos(a), t - 0.5, sin(a)); }
  return p*vec3(0.46, 0.62, 0.46) + (hash3(i*917.0) - 0.5)*0.022; }
vec3 knot(float i, vec3 h){ float t = i*TAU; float r = 0.30 + 0.12*cos(3.0*t);
  vec3 c = vec3(r*cos(2.0*t), 0.16*sin(3.0*t), r*sin(2.0*t)); return c*1.05 + (h - 0.5)*0.075*(0.4 + h.z); }
vec3 veil(float i, vec3 h){ float a = h.x*TAU; float r = 0.10 + 0.42*sqrt(h.y); float y = 0.34*sin(r*9.0 - 1.5) - 0.05;
  return vec3(cos(a)*r, y + (h.z - 0.5)*0.03, sin(a)*r); }
// forms of its own float in the middle of the cube and turn slowly
vec3 own(float k, float i, vec3 h, float id){
  vec3 p = k < 1.5 ? orb(i, h) : k < 2.5 ? prism(i, h) : k < 3.5 ? knot(i, h) : veil(i, h);
  float w = u_t*(0.25 + 0.5*h.z) + h.x*TAU; p += vec3(cos(w), sin(w*1.3), sin(w))*0.008*(1.0 + 3.0*h.y);
  float ry = u_t*0.21; p = vec3(p.x*cos(ry) + p.z*sin(ry), p.y, -p.x*sin(ry) + p.z*cos(ry));
  p.y += 0.24 + 0.03*sin(u_t*0.7); return p;
}
void main(){
  float id = float(gl_VertexID); float i = (id + 0.5)/u_count; vec3 h = hash3(id + 3.0);
  vec3 nf; vec3 pf = fox(nf);
  vec3 a = u_a < 0.5 ? pf : own(u_a, i, h, id);
  vec3 b = u_b < 0.5 ? pf : own(u_b, i, h, id);
  // four beats, each stronger, from 0.56 to 0.86 of the way; then the burst and the snap
  float ph = u_ph;
  float bt = clamp((ph - 0.56)/0.30, 0.0, 1.0); float beat = pow(abs(sin(bt*4.0*3.14159265)), 6.0)*(0.25 + 0.75*bt)*step(0.0001, bt)*step(bt, 0.9999);
  float burst = smoothstep(0.86, 0.92, ph)*(1.0 - smoothstep(0.92, 1.0, ph));
  float snap = smoothstep(0.90, 1.0, ph); snap = snap*snap*(3.0 - 2.0*snap);
  vec3 p = mix(a, b, snap);
  vec3 mid = vec3(0.0, mix(u_a < 0.5 ? -0.32 : 0.24, u_b < 0.5 ? -0.32 : 0.24, snap), 0.0);
  p = mid + (p - mid)*(1.0 + beat*0.07);
  vec3 dir = normalize(p - mid + (h - 0.5)*0.6 + 0.0001);
  p += dir*burst*(0.20 + 0.50*h.y) + vec3(sin(u_t*3.0 + id), cos(u_t*2.3 + id*1.7), sin(u_t*2.7 + id*0.3))*burst*0.05;
  float foxness = (u_a < 0.5 ? 1.0 - snap : 0.0) + (u_b < 0.5 ? snap : 0.0);
  foxness *= 1.0 - burst;
  gl_Position = u_vp*vec4(p, 1.0);
  float big = a_tag.x > 3.5 ? 0.8 : a_tag.x > 0.5 && a_tag.x < 2.5 ? 1.15 : 1.0;
  gl_PointSize = clamp(u_px*mix(0.9 + 1.4*h.y, 1.55*big, foxness)*(1.0 + beat*0.5)/gl_Position.w, 1.0, 9.0);
  // colour: a winter coat; dark eyes and nose; the one live colour is the light in its eye
  vec3 fur = mix(vec3(0.93, 0.935, 0.95), vec3(0.80, 0.85, 0.92), 0.5*h.x*h.x)*(0.86 + 0.14*h.z);
  if (a_tag.x > 2.5 && a_tag.x < 3.5) fur = vec3(0.30, 0.27, 0.28);
  if (a_tag.x > 1.5 && a_tag.x < 2.5) fur = vec3(0.035, 0.035, 0.04);
  if (a_tag.x > 0.5 && a_tag.x < 1.5) fur = vec3(0.05, 0.04, 0.035);
  if (a_tag.x > 3.5) fur = vec3(0.60, 0.95, 1.0);
  float core = smoothstep(0.24, 0.0, length(p - mid));
  vec3 abstract = mix(vec3(0.914, 0.906, 0.886), vec3(0.494, 0.827, 0.875), clamp(core*1.4, 0.0, 1.0))*(0.55 + 0.45*h.x);
  vec3 c = mix(abstract, fur, foxness);
  c = mix(c, vec3(0.494, 0.827, 0.875)*1.2, clamp(beat*0.45 + burst*0.6, 0.0, 1.0));
  v_c = vec4(c, 1.0);
  v_n = mix(normalize(p - mid + 0.0001), nf, foxness);
  // shade from its own body: darker low down and underneath, where light does not reach
  v_ao = mix(1.0, mix(0.50, 1.0, smoothstep(0.02, 0.60, a_fox.y))*mix(0.55, 1.0, smoothstep(-0.95, 0.25, nf.y)), foxness);
  v_lit = a_tag.x > 3.5 ? 0.0 : foxness;                     // the light in the eye is its own
}`;
const BODY_FS = `#version 300 es
precision highp float;
uniform vec3 u_eye;
in vec4 v_c; in vec3 v_n; in float v_lit; in float v_ao; out vec4 o;
void main(){
  vec2 d = gl_PointCoord - 0.5; if (dot(d, d) > 0.25) discard;
  vec3 n = normalize(v_n);
  float key = clamp(dot(n, normalize(vec3(0.50, 0.78, 0.38)))*0.75 + 0.25, 0.0, 1.0);   // a high light from its front left, wrapped a little
  float fill = max(dot(n, normalize(vec3(-0.65, 0.10, -0.60))), 0.0);                  // a cold light from behind
  float sky = n.y*0.5 + 0.5;
  vec3 lit = v_c.rgb*(0.06 + 0.92*key*key + 0.12*sky)*v_ao + v_c.rgb*vec3(0.30, 0.50, 0.72)*fill*0.42 + vec3(0.494, 0.827, 0.875)*pow(fill, 4.0)*0.07;
  o = vec4(mix(v_c.rgb, lit, v_lit), 0.0);    // alpha 0: solid things do not glow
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
uniform sampler2D u_s; uniform float u_top; uniform float u_mode; uniform vec3 u_tint;
in vec2 v_p; out vec4 o;
void main(){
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
out float v_f;
void main(){ gl_Position = u_vp*vec4(a_pos, 1.0); vec3 v = normalize(u_eye - a_pos); v_f = pow(1.0 - abs(dot(v, a_nrm)), 3.0); }`;
const FACE_FS = `#version 300 es
precision highp float;
in float v_f; out vec4 o;
void main(){ o = vec4(vec3(0.553, 0.573, 0.592)*(0.012 + 0.10*v_f), 0.0); }`; // the glass does not glow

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
uniform sampler2D u_s; uniform sampler2D u_b; uniform float u_t; uniform vec2 u_res; uniform float u_bloom;
in vec2 v_uv; out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
void main(){
  vec3 c = texture(u_s, v_uv).rgb + texture(u_b, v_uv).rgb*u_bloom;
  c = c/(1.0 + 0.35*c);                       // a soft shoulder, so the core never clips to flat white
  vec2 d = v_uv - 0.5; c *= 1.0 - dot(d, d)*0.9; // the suit darkens toward the edge
  c += (hash(gl_FragCoord.xy + fract(u_t)*91.0) - 0.5)*0.012;
  o = vec4(pow(max(c, 0.0), vec3(0.92)), 1.0);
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
    C([0.335, 0.27, z * 0.108], [0.056, 0.285, 0.06], { fur: 0.014, part: 3, k: 0.055 });
    C([0.37, 0.034, z * 0.108], [0.074, 0.038, 0.058], { fur: 0.008, part: 3, k: 0.03 });
    C([-0.345, 0.4, z * 0.138], [0.15, 0.2, 0.092], { rz: 0.25, fur: 0.026, part: 3, k: 0.07 });
    C([-0.405, 0.18, z * 0.128], [0.05, 0.185, 0.05], { rz: -0.2, fur: 0.012, part: 3, k: 0.05 });
    C([-0.34, 0.034, z * 0.128], [0.074, 0.038, 0.058], { fur: 0.008, part: 3, k: 0.03 });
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
const QUALITY = { low: { body: 26000, bed: 120, scale: 0.75, bloom: false, sims: 1 }, mid: { body: 70000, bed: 190, scale: 1, bloom: true, sims: 2 }, high: { body: 150000, bed: 256, scale: 1, bloom: true, sims: 3 } };

export async function open3d({ data, lab, onClose, quality }) {
  const root = document.createElement('div');
  root.id = 'view3d';
  root.innerHTML = '<canvas></canvas><div class="labels"></div><div class="hud tl"><b>Sand pet</b><span>3D view</span></div><div class="hud bl"><span class="data" id="v3-read"></span></div><div class="hud br"><button id="v3-q">Quality</button><button id="v3-close">Close</button></div><div class="callout" hidden><b></b><span></span></div>';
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
    rd: program(FULL_VS, RD_FS), floor: program(FLOOR_VS, FLOOR_FS), bed: program(BED_VS, DOT_FS), body: program(BODY_VS, BODY_FS),
    pts: program(PTS_VS, PTS_FS), line: program(LINE_VS, LINE_FS), slab: program(SLAB_VS, SLAB_FS), face: program(FACE_VS, FACE_FS),
    blur: program(FULL_VS, BLUR_FS), final: program(FULL_VS, FINAL_FS),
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
  const FLOOR_Y = -1.42;
  const slabs = SLABS.map((s, i) => {
    const a = (i / 6) * TAU + TAU / 12;
    const pos = [Math.cos(a) * 2.72, FLOOR_Y + 0.16, Math.sin(a) * 2.72];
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
    const c = [-1, 1];
    for (const y of c) for (const z of c) seg([-1, y, z], [1, y, z], y > 0 ? COL.sheen : COL.trace, y > 0 ? 0.9 : 0.55);
    for (const x of c) for (const z of c) seg([x, -1, z], [x, 1, z], COL.trace, 0.55);
    for (const x of c) for (const y of c) seg([x, y, -1], [x, y, 1], y > 0 ? COL.sheen : COL.trace, y > 0 ? 0.9 : 0.55);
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
      const p0 = [dir[0] * 1.15 + side[0] * 0.35, y, dir[2] * 1.15 + side[2] * 0.35];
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
      const p = [Math.cos(a) * 1.72, 1.36, Math.sin(a) * 1.72];
      const st = f.state;
      pt(p, st === 'active' ? COL.ink : st === 'work' ? COL.ask : COL.trace, st === 'planned' ? 0.45 : 0.6, 0.058, st === 'planned' ? 2 : 1);
      pick.push({ p, title: f.label, text: f.text, ring: true });
    });
    const h = data.history;
    let prev = null;
    h.forEach((c, i) => {
      const t = i / Math.max(1, h.length - 1); // 0 = newest
      const a = t * TAU * 2.25;
      const p = [Math.cos(a) * 1.48, 1.12 - t * 2.4, Math.sin(a) * 1.48];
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
  const B = { lines: buffer(P.line, LN, gl.STATIC_DRAW), pts: buffer(P.pts, PT, gl.STATIC_DRAW), slabPts: buffer(P.pts, PT), faces: buffer(P.face, [['a_pos', 3], ['a_nrm', 3]], gl.STATIC_DRAW), hex: buffer(P.slab, [['a_p', 2]], gl.STATIC_DRAW) };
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
    quad([0, 0, 1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]);
    quad([0, 0, -1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]);
    quad([1, 0, 0], [1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]);
    quad([-1, 0, 0], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]);
    quad([0, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]);
    B.faces.set(new Float32Array(f));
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
  const HOME = { yaw: 0.92, pitch: 0.40, dist: 5.3, target: [0, -0.3, 0] };
  const cam = { ...HOME, target: [...HOME.target], dist: 3.6, to: { ...HOME, target: [...HOME.target] } };
  let hand = 0; // last time a hand moved the camera
  let pointer = [-1, -1];
  const downs = new Map();
  let moved = 0;
  let pinch = 0;
  let wound = null;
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
  const onKey = (e) => {
    if (e.key === 'Escape') close();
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
    const tb = (-0.78 - eye[1]) / d[1];
    if (tb > 0) {
      const hit = add(eye, scale(d, tb));
      if (Math.abs(hit[0]) < 0.97 && Math.abs(hit[2]) < 0.97) {
        wound = [(hit[0] / 0.97) * 0.5 + 0.5, (hit[2] / 0.97) * 0.5 + 0.5, 0.11];
        hand = performance.now();
        return;
      }
    }
    cam.to.target = [...HOME.target];
    cam.to.dist = HOME.dist;
    cam.to.pitch = HOME.pitch;
    hand = performance.now();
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

  // The forms in turn: the fox first and longest, then four of its own, then the fox again.
  const FORMS = [{ k: 0, name: 'Arctic fox', hold: 26 }, { k: 1, name: 'Orb', hold: 9 }, { k: 2, name: 'Hex', hold: 9 }, { k: 3, name: 'Knot', hold: 9 }, { k: 4, name: 'Veil', hold: 9 }];
  const CYCLE = FORMS.reduce((a, f) => a + f.hold, 0);
  function formAt(time) {
    let t = ((time % CYCLE) + CYCLE) % CYCLE;
    for (let i = 0; i < FORMS.length; i++) {
      if (t < FORMS[i].hold) return { a: FORMS[i], b: FORMS[(i + 1) % FORMS.length], ph: t / FORMS[i].hold };
      t -= FORMS[i].hold;
    }
    return { a: FORMS[0], b: FORMS[1], ph: 0 };
  }
  // the fox holds still for most of its time: its beats and its change fill only the end
  const phaseOf = (f) => (f.a.k === 0 ? Math.max(0, 1 - (1 - f.ph) * (f.a.hold / 9)) : f.ph);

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
    if (document.hidden) return;
    resize();
    const time = still ? 4.2 : (now - t0) / 1000;
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // a first frame can carry a time from before the scene was made
    last = now;

    // camera
    if (!still && now - hand > 4000) cam.to.yaw += dt * 0.07;
    const k = 1 - Math.exp(-dt * 4);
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
    if (!still) {
      for (let i = 0; i < Q.sims; i++) {
        const key = simOrder[simAt++ % simOrder.length];
        sims[key].step();
        if (sims[key].tex) put(sims[key].tex, sims[key].frame());
      }
    }
    slabParticles();
    simulateField(time);

    // ---- draw the scene ----
    const form = formAt(time);
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb);
    gl.viewport(0, 0, Wd, Hd);
    gl.clearColor(...COL.bg, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    gl.useProgram(P.floor.p);
    gl.bindVertexArray(empty);
    gl.uniformMatrix4fv(P.floor.u.u_vp, false, vp);
    gl.uniform1f(P.floor.u.u_y, FLOOR_Y);
    gl.uniform1f(P.floor.u.u_t, time);
    if (eye[1] > FLOOR_Y) gl.drawArrays(gl.TRIANGLES, 0, 3);

    // solid things, with depth: the slabs' plates, then the body
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(P.slab.p);
    gl.bindVertexArray(B.hex.vao);
    gl.uniformMatrix4fv(P.slab.u.u_vp, false, vp);
    gl.uniform1i(P.slab.u.u_s, 0);
    gl.activeTexture(gl.TEXTURE0);
    for (const s of slabs) {
      gl.uniformMatrix4fv(P.slab.u.u_m, false, s.m);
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
    gl.uniform1f(P.body.u.u_ph, phaseOf(form));
    gl.drawArrays(gl.POINTS, 0, B.body.n);

    // everything of light: added on, hidden by what is solid, hiding nothing itself
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(P.face.p);
    gl.bindVertexArray(B.faces.vao);
    gl.uniformMatrix4fv(P.face.u.u_vp, false, vp);
    gl.uniform3f(P.face.u.u_eye, ...eye);
    gl.drawArrays(gl.TRIANGLES, 0, B.faces.n);

    gl.useProgram(P.bed.p);
    gl.bindVertexArray(empty);
    gl.uniformMatrix4fv(P.bed.u.u_vp, false, vp);
    gl.uniform1f(P.bed.u.u_n, Q.bed);
    gl.uniform1f(P.bed.u.u_px, px * 0.011);
    gl.uniform1f(P.bed.u.u_live, rd ? 1 : 0);
    gl.uniform1i(P.bed.u.u_rd, 0);
    gl.bindTexture(gl.TEXTURE_2D, rd ? rd[0].t : sims.x1.tex.t);
    gl.drawArrays(gl.POINTS, 0, Q.bed * Q.bed);

    gl.useProgram(P.line.p);
    gl.bindVertexArray(B.lines.vao);
    gl.uniformMatrix4fv(P.line.u.u_vp, false, vp);
    gl.uniform1f(P.line.u.u_t, time);
    gl.drawArrays(gl.LINES, 0, B.lines.n);

    gl.useProgram(P.pts.p);
    gl.uniformMatrix4fv(P.pts.u.u_vp, false, vp);
    gl.uniform1f(P.pts.u.u_px, px);
    gl.bindVertexArray(B.pts.vao);
    gl.drawArrays(gl.POINTS, 0, B.pts.n);
    gl.bindVertexArray(B.slabPts.vao);
    gl.drawArrays(gl.POINTS, 0, B.slabPts.n);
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
    gl.uniform1f(P.final.u.u_bloom, Q.bloom ? 0.9 : 0);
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
      read.textContent = `${formAt(time).a.name} · ${fps} fps · ${Math.round((Q.body + Q.bed * Q.bed) / 1000)}k grains · ${q}${rd ? '' : ' · still bed'} · ${data.built.v}`;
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
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    root.remove();
    if (onClose) onClose();
  }
  root.querySelector('#v3-close').addEventListener('click', close);
  raf = requestAnimationFrame(frame);
  return { close, stats, setQuality, get quality() { return q; }, get form() { return formAt(still ? 4.2 : (performance.now() - t0) / 1000).a.name; }, liveBed: !!rd, seek(sec) { t0 = performance.now() - sec * 1000; } };
}
