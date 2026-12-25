// Materia: the shared 3D view of a heightfield form (TECH.md part 2, "3D nézet").
//
// A grid mesh whose vertex shader reads the height from the form's textures (vertex texture fetch), faceted normals
// from the screen-space derivatives (the crystal look; right in the chart's own frame, so also across a mirror seam),
// low sunlight with the terrain's own shadow (a march toward the sun over the same height function: the GPU side of
// Map/lib/relief.js shadowed(), the Alapföld light), distance fog and a sky. Optionally instanced hexagonal prisms
// (columns standing on the peaks). The form hands over two GLSL functions:
//   float heightAt(vec2 uv)                   world height of the ground at uv in [0,1]^2
//   vec3  albedo(vec2 uv, float h, vec3 n)    its colour; may read the form's textures
// and the uniforms they use. Orbit camera: drag, wheel / pinch, arrow keys, +/-.
//
// UMD: window.MateriaView3D. Needs core/gl.js. Our own code.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MateriaView3D = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---- 4x4 matrices, column-major
  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  }
  function lookAt(e, c, up) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
      -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  }
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
    return o;
  }

  const COMMON = `
uniform vec2 uHalf;          // half extent of the ground in world units (x, z)
uniform vec3 uSun;           // direction toward the sun
uniform vec3 uEye;
vec3 worldOf(vec2 uv) { return vec3((uv.x - 0.5) * 2.0 * uHalf.x, heightAt(uv), (uv.y - 0.5) * 2.0 * uHalf.y); }
vec2 uvOf(vec3 p) { return vec2(p.x / (2.0 * uHalf.x) + 0.5, p.z / (2.0 * uHalf.y) + 0.5); }
float sunShadow(vec3 p) {
  // march toward the sun over the heightfield; 1 = lit, 0 = in shadow (soft by the closest miss)
  float lit = 1.0, t = 0.02;
  for (int k = 0; k < 40; k++) {
    vec3 q = p + uSun * t;
    vec2 uv = uvOf(q);
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 || q.y > 2.5) break;
    float d = q.y - heightAt(uv);
    lit = min(lit, clamp(10.0 * d / t + 0.5, 0.0, 1.0));
    if (lit <= 0.0) break;
    t += max(0.012, 0.35 * abs(d));
  }
  return lit;
}
vec3 skyCol(vec3 d) {
  float s = max(dot(d, uSun), 0.0);
  vec3 c = mix(vec3(0.05, 0.06, 0.10), vec3(0.20, 0.24, 0.34), clamp(d.y * 2.0 + 0.4, 0.0, 1.0));
  return c + vec3(1.0, 0.55, 0.28) * pow(s, 24.0) * 0.6 + vec3(0.9, 0.5, 0.3) * pow(s, 4.0) * 0.12;
}
vec3 shade(vec3 pos, vec3 n, vec3 alb, float shadow) {
  float diff = max(dot(n, uSun), 0.0) * shadow;
  vec3 amb = mix(vec3(0.10, 0.11, 0.16), vec3(0.22, 0.26, 0.36), n.y * 0.5 + 0.5);
  vec3 c = alb * (vec3(1.0, 0.82, 0.62) * 1.25 * diff + amb);
  vec3 v = normalize(uEye - pos), hlf = normalize(v + uSun);
  c += vec3(1.0, 0.8, 0.6) * pow(max(dot(n, hlf), 0.0), 40.0) * 0.25 * shadow;
  float fog = 1.0 - exp(-0.035 * dot(uEye - pos, uEye - pos));
  return mix(c, skyCol(-v), clamp(fog, 0.0, 0.85));
}`;

  const MESH_VS = `
in vec2 aUv;
uniform mat4 uVP;
out vec2 vUv;
out vec3 vPos;
void main() { vUv = aUv; vPos = worldOf(aUv); gl_Position = uVP * vec4(vPos, 1.0); }`;
  const MESH_FS = `
in vec2 vUv;
in vec3 vPos;
out vec4 o;
void main() {
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  if (n.y < 0.0) n = -n;
  vec3 alb = albedo(vUv, vPos.y, n);
  o = vec4(pow(shade(vPos, n, alb, sunShadow(vPos + n * 0.004)), vec3(1.0 / 2.2)), 1.0);
}`;
  // hexagonal prisms: a unit prism (radius 1, from y = 0 to 1), per instance (u, v, height, radius)
  const PRISM_VS = `
in vec3 aP;
in vec3 aN;
in vec4 aInst;
uniform mat4 uVP;
uniform float uFloor;
out vec3 vPos;
out vec3 vN;
out vec2 vUv;
void main() {
  vec3 base = worldOf(aInst.xy);
  float top = aInst.z, bottom = uFloor;
  vec3 p = vec3(base.x + aP.x * aInst.w, mix(bottom, top, aP.y), base.z + aP.z * aInst.w);
  vPos = p; vN = aN; vUv = aInst.xy;
  gl_Position = uVP * vec4(p, 1.0);
}`;
  const PRISM_FS = `
in vec3 vPos;
in vec3 vN;
in vec2 vUv;
out vec4 o;
void main() {
  vec3 n = normalize(vN);
  vec3 alb = albedo(vUv, vPos.y, n);
  o = vec4(pow(shade(vPos, n, alb, sunShadow(vPos + n * 0.01)), vec3(1.0 / 2.2)), 1.0);
}`;
  const SKY_FS = `
uniform mat4 uInvVP;
in vec2 vUv;
out vec4 o;
void main() {
  vec4 a = uInvVP * vec4(vUv * 2.0 - 1.0, -1.0, 1.0), b = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
  o = vec4(pow(skyCol(d), vec3(1.0 / 2.2)), 1.0);
}`;

  function invert(m) {
    const a = m, o = new Float32Array(16);
    const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5],
      b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6], b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12],
      b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * det; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * det;
    o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * det; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * det;
    o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * det; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * det;
    o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * det; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * det;
    o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * det; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * det;
    o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * det; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * det;
    o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * det; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * det;
    o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * det; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * det;
    return o;
  }

  // opts: { form: GLSL with heightAt + albedo and its uniforms, mesh: vertices per side (default 256), half: [x, z] }
  function create(E, opts) {
    const gl = E.gl, M = opts.mesh || 256, half = opts.half || [1, 1];
    const pre = opts.form + '\n' + COMMON + '\n';
    const mesh = E.program(pre + MESH_FS, { vert: (self.MateriaGrid ? self.MateriaGrid.GLSL : '') + '\n' + pre + MESH_VS });
    const prism = E.program(pre + PRISM_FS, { vert: (self.MateriaGrid ? self.MateriaGrid.GLSL : '') + '\n' + pre + PRISM_VS });
    const sky = E.program(pre + SKY_FS);

    // the mesh: M x M vertices at cell centres of an M-grid, two triangles per quad, 32-bit indices
    const uv = new Float32Array(M * M * 2);
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { uv[(y * M + x) * 2] = (x + 0.5) / M; uv[(y * M + x) * 2 + 1] = (y + 0.5) / M; }
    const idx = new Uint32Array((M - 1) * (M - 1) * 6);
    for (let y = 0, k = 0; y < M - 1; y++) for (let x = 0; x < M - 1; x++) {
      const a = y * M + x, b = a + 1, c = a + M, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    const vaoMesh = gl.createVertexArray();
    gl.bindVertexArray(vaoMesh);
    const bUv = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bUv); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    const locUv = gl.getAttribLocation(mesh.p, 'aUv'); gl.enableVertexAttribArray(locUv); gl.vertexAttribPointer(locUv, 2, gl.FLOAT, false, 0, 0);
    const bIdx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    // the prism: 6 side quads + a top hexagon, with flat normals
    const pv = [], pn = [];
    const corner = k => [Math.cos(Math.PI / 3 * k + Math.PI / 6), Math.sin(Math.PI / 3 * k + Math.PI / 6)];
    for (let k = 0; k < 6; k++) {
      const [ax, az] = corner(k), [bx, bz] = corner(k + 1), nx = Math.cos(Math.PI / 3 * k + Math.PI / 3), nz = Math.sin(Math.PI / 3 * k + Math.PI / 3);
      const quad = [[ax, 0, az], [bx, 0, bz], [ax, 1, az], [bx, 0, bz], [bx, 1, bz], [ax, 1, az]];
      for (const q of quad) { pv.push(...q); pn.push(nx, 0, nz); }
      pv.push(0, 1, 0, ax, 1, az, bx, 1, bz); pn.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
    const prismCount = pv.length / 3;
    const vaoPrism = gl.createVertexArray();
    gl.bindVertexArray(vaoPrism);
    const attr = (name, data, size, div) => {
      const loc = gl.getAttribLocation(prism.p, name); if (loc < 0) return null;
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); if (div) gl.vertexAttribDivisor(loc, 1);
      return b;
    };
    attr('aP', new Float32Array(pv), 3); attr('aN', new Float32Array(pn), 3);
    const bInst = attr('aInst', new Float32Array(4), 4, true);
    gl.bindVertexArray(null);
    let instCount = 0;

    // the camera
    const cam = { yaw: -0.7, pitch: 0.62, dist: 3.1, target: [0, 0.05, 0] };
    const sunDir = (() => { const v = [-0.62, 0.42, -0.55], l = Math.hypot(...v); return v.map(x => x / l); })();
    let last = null;

    function setPrisms(data) {   // Float32Array of (u, v, height, radius) per instance
      gl.bindBuffer(gl.ARRAY_BUFFER, bInst); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      instCount = data.length / 4;
    }

    function draw(u, o) {
      o = o || {};
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const eye = [cam.target[0] + cam.dist * Math.cos(cam.pitch) * Math.sin(cam.yaw), cam.target[1] + cam.dist * Math.sin(cam.pitch),
        cam.target[2] + cam.dist * Math.cos(cam.pitch) * Math.cos(cam.yaw)];
      const VP = mul(perspective(0.8, w / h, 0.02, 30), lookAt(eye, cam.target, [0, 1, 0]));
      const common = Object.assign({ uVP: VP, uHalf: half, uSun: sunDir, uEye: eye, uInvVP: invert(VP) }, u);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.DEPTH_TEST);
      E.show(sky, common);
      gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
      if (!o.prismsOnly) {
        gl.useProgram(mesh.p); E.bindUniforms(mesh, common);
        gl.bindVertexArray(vaoMesh);
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0);
      }
      if (o.prisms && instCount) {
        gl.useProgram(prism.p); E.bindUniforms(prism, Object.assign({ uFloor: o.floor == null ? -0.2 : o.floor }, common));
        gl.bindVertexArray(vaoPrism);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, prismCount, instCount);
      }
      gl.bindVertexArray(null);
      gl.disable(gl.DEPTH_TEST);
      last = { VP, eye };
    }

    // orbit controls on a canvas
    function attach(canvas, onChange) {
      let drag = null, pinch = null;
      const clampCam = () => { cam.pitch = Math.max(0.08, Math.min(1.45, cam.pitch)); cam.dist = Math.max(0.6, Math.min(8, cam.dist)); onChange && onChange(); };
      canvas.addEventListener('pointerdown', e => { if (!controls.enabled) return; drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', e => {
        if (!drag || !controls.enabled) return;
        cam.yaw -= (e.clientX - drag.x) * 0.008; cam.pitch += (e.clientY - drag.y) * 0.006;
        drag = { x: e.clientX, y: e.clientY }; clampCam();
      });
      canvas.addEventListener('pointerup', () => { drag = null; });
      canvas.addEventListener('wheel', e => { if (!controls.enabled) return; e.preventDefault(); cam.dist *= Math.exp(e.deltaY * 0.001); clampCam(); }, { passive: false });
      canvas.addEventListener('touchmove', e => {
        if (!controls.enabled || e.touches.length !== 2) { pinch = null; return; }
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        if (pinch) { cam.dist *= pinch / d; clampCam(); }
        pinch = d; e.preventDefault();
      }, { passive: false });
      return controls;
    }
    function key(k) {
      if (k === 'ArrowLeft') cam.yaw += 0.12; else if (k === 'ArrowRight') cam.yaw -= 0.12;
      else if (k === 'ArrowUp') cam.pitch += 0.08; else if (k === 'ArrowDown') cam.pitch -= 0.08;
      else if (k === '+' || k === '=') cam.dist *= 0.9; else if (k === '-') cam.dist *= 1.1;
      else return false;
      cam.pitch = Math.max(0.08, Math.min(1.45, cam.pitch)); cam.dist = Math.max(0.6, Math.min(8, cam.dist));
      return true;
    }
    const controls = { enabled: true };
    return { draw, attach, key, cam, setPrisms, controls, last: () => last };
  }

  return { create, perspective, lookAt, mul, invert };
});
