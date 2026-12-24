// ---------------------------------------------------------------- GL helpers
const sh = (t, s) => {
  const o = gl.createShader(t);
  gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s);
  gl.compileShader(o);
  if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
  return o;
};
const prog = (v, f) => {
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, v));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const a = gl.getActiveUniform(p, i);
    u[a.name] = gl.getUniformLocation(p, a.name);
  }
  return { p, u };
};
const vao = (p, arrs, idx) => {
  const v = gl.createVertexArray();
  gl.bindVertexArray(v);
  for (const [name, size, data] of arrs) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const l = gl.getAttribLocation(p.p, name);
    if (l >= 0) {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0);
    }
  }
  if (idx) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  return v;
};
// grains: each keeps its place in the bed (aS.xy), its depth in the column (aS.z) and a seed (aS.w); none is added or dropped
const pG = prog(...GLSL.bedGrains);
// real grains: one point per ball, at its true size, shaded as a ball (aP: place and radius, aV: speed)
const pP = prog(...GLSL.grains);
const vPt = gl.createVertexArray(),
  bPt = gl.createBuffer();
let nPt = 0;
function drawGrains(VP, M, px) {
  if (ENG.kind === 'gpu') {
    if (!ENG.core) return;
    const fine = Math.max(1, Math.min(64, Math.round(S.fine || 1), Math.floor(400000 / ENG.n)));
    gpuGrainsSetup(pGP, fine);
    gl.uniform1f(pGP.u.uSplat, 0);
    gl.uniform1f(pGP.u.uGrow, 0);
    gl.uniformMatrix4fv(pGP.u.uVP, false, VP);
    gl.uniformMatrix4fv(pGP.u.uM, false, M);
    gl.uniform1f(pGP.u.uPx, px);
    gl.uniform1f(pGP.u.uT, T);
    gl.uniform3fv(pGP.u.uColS, MQ.tint);
    gl.uniform3fv(pGP.u.uColF, MQ.tintF);
    gl.uniform2f(pGP.u.uMs, MQ.size, MQ.spread);
    gl.drawArraysInstanced(gl.POINTS, 0, fine, ENG.n);
    return;
  }
  const gr = ENG.grains && ENG.grains();
  if (!gr || !gr.data) return;
  const gD = gr.data,
    GS = gr;
  gl.useProgram(pP.p);
  gl.uniform1f(pP.u.uSplat, 0);
  gl.uniform1f(pP.u.uGrow, 0);
  gl.bindVertexArray(vPt);
  gl.bindBuffer(gl.ARRAY_BUFFER, bPt);
  if (nPt !== GS.n) {
    nPt = GS.n;
    gl.bufferData(gl.ARRAY_BUFFER, gD, gl.DYNAMIC_DRAW);
    const a = gl.getAttribLocation(pP.p, 'aP'),
      b = gl.getAttribLocation(pP.p, 'aV');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 20, 0);
    gl.vertexAttribDivisor(a, 1); // one ball per instance; the vertices of an instance are its fine grains
    if (b >= 0) {
      gl.enableVertexAttribArray(b);
      gl.vertexAttribPointer(b, 1, gl.FLOAT, false, 20, 16);
      gl.vertexAttribDivisor(b, 1);
    }
  } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, gD);
  gl.uniformMatrix4fv(pP.u.uVP, false, VP);
  gl.uniformMatrix4fv(pP.u.uM, false, M);
  gl.uniform1f(pP.u.uPx, px);
  gl.uniform1f(pP.u.uL, lqMean);
  gl.uniform1f(pP.u.uT, T);
  gl.uniform3fv(pP.u.uColS, MQ.tint);
  gl.uniform3fv(pP.u.uColF, MQ.tintF);
  gl.uniform2f(pP.u.uMs, MQ.size, MQ.spread);
  const fine = Math.max(1, Math.min(64, Math.round(S.fine || 1)));
  gl.uniform1f(pP.u.uSub, fine);
  gl.drawArraysInstanced(gl.POINTS, 0, fine, GS.n);
}
// the skin over the bed's grains: the grains are drawn once more as soft smudges into a hidden picture at half size, the picture is
// blurred, and only what is dense enough is kept and lit as one smooth surface. Grains that stand alone stay grains (or are hidden).
const pBl = prog(...GLSL.blur);
const pSk = prog(...GLSL.skin);
const SKN = { w: 0, h: 0, fb: [], tx: [], fmt: null, vao: gl.createVertexArray() };
function skinTargets(w, h) {
  if (SKN.w === w && SKN.h === h) return;
  SKN.w = w;
  SKN.h = h;
  if (SKN.fmt == null) SKN.fmt = gl.getExtension('EXT_color_buffer_float') ? 1 : 0;
  for (let i = 0; i < 2; i++) {
    if (!SKN.tx[i]) {
      SKN.tx[i] = gl.createTexture();
      SKN.fb[i] = gl.createFramebuffer();
    }
    gl.bindTexture(gl.TEXTURE_2D, SKN.tx[i]);
    if (SKN.fmt) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, SKN.fb[i]);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, SKN.tx[i], 0);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
// draw the bed's grains with whichever engine is on; splat>0 = as smudges for the skin
function bedGrains(px, splat, grow) {
  if (ENG.kind === 'gpu') {
    if (!ENG.core) return;
    gpuGrainsSetup(pGP, 1); // the skin is made from the grains themselves
    gl.uniform1f(pGP.u.uPx, px);
    gl.uniform1f(pGP.u.uSplat, splat);
    gl.uniform1f(pGP.u.uGrow, grow);
    gl.drawArraysInstanced(gl.POINTS, 0, 1, ENG.n);
    return;
  }
  const GS = ENG.grains && ENG.grains(),
    real = !!(GS && GS.data),
    P = real ? pP : pG;
  gl.useProgram(P.p);
  gl.uniform1f(P.u.uPx, px);
  gl.uniform1f(P.u.uSplat, splat);
  gl.uniform1f(P.u.uGrow, grow);
  if (real) {
    gl.bindVertexArray(vPt);
    gl.uniform1f(pP.u.uSub, 1); // the skin is made from the balls themselves
    gl.drawArraysInstanced(gl.POINTS, 0, 1, GS.n);
  } else {
    gl.bindVertexArray(vGr);
    gl.drawArrays(gl.POINTS, 0, nGr);
  }
}
function drawSkin(px, k, ent, box) {
  const w = Math.max(2, cv.width >> 1),
    h = Math.max(2, cv.height >> 1);
  skinTargets(w, h);
  // box [x,y,r] (canvas pixels, y up): only that part of the picture is worked on, which is most of the cost saved for something small
  if (box) {
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.floor((box[0] - box[2]) / 2), Math.floor((box[1] - box[2]) / 2), Math.ceil(box[2]), Math.ceil(box[2]));
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, SKN.fb[0]);
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);
  gl.depthMask(false);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  if (ent) ent(SKN.fmt ? 0.7 : 0.4, 0.6 + 2.4 * k.smooth);
  else bedGrains(px * 0.5, SKN.fmt ? 0.55 : 0.3, 0.4 + 1.6 * k.smooth);
  gl.disable(gl.BLEND);
  gl.useProgram(pBl.p);
  gl.bindVertexArray(SKN.vao);
  gl.activeTexture(gl.TEXTURE1);
  gl.uniform1i(pBl.u.uS, 1);
  const rad = 0.4 + 2.2 * k.smooth;
  for (let pass = 0; pass < 2; pass++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, SKN.fb[1]);
    gl.bindTexture(gl.TEXTURE_2D, SKN.tx[0]);
    gl.uniform2f(pBl.u.uD, rad / w, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, SKN.fb[0]);
    gl.bindTexture(gl.TEXTURE_2D, SKN.tx[1]);
    gl.uniform2f(pBl.u.uD, 0, rad / h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, cv.width, cv.height);
  if (box) gl.scissor(Math.floor(box[0] - box[2]), Math.floor(box[1] - box[2]), Math.ceil(box[2] * 2), Math.ceil(box[2] * 2));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(pSk.p);
  gl.bindTexture(gl.TEXTURE_2D, SKN.tx[0]);
  gl.uniform1i(pSk.u.uS, 1);
  gl.uniform2f(pSk.u.uTx, 1 / w, 1 / h);
  gl.uniform1f(pSk.u.uThr, 0.2 + 0.65 * k.fuse);
  gl.uniform1f(pSk.u.uSoft, 0.01 + 0.2 * k.edge);
  gl.uniform1f(pSk.u.uGloss, k.gloss);
  gl.uniform1f(pSk.u.uDeep, k.deep);
  gl.uniform1f(pSk.u.uAmt, k.amt);
  gl.uniform3fv(pSk.u.uTint, k.tint || [1, 1, 1]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE0);
  gl.disable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.clearColor(0.012, 0.04, 0.055, 1);
  if (box) gl.disable(gl.SCISSOR_TEST);
  if (!ent) bedGrains(px, 0, 0);
  gl.useProgram(null);
}
// the fluid's skin
const pW = prog(...GLSL.fluid);
// glass, plinth, edges, the ideoform's light, the room
const pB = prog(...GLSL.box);
const pL = prog(...GLSL.lines);
const pM = prog(...GLSL.mote);
const pR = prog(...GLSL.ring);
const box = (hx, hy, hz, cy) => {
  const P = [],
    N = [],
    I = [];
  const F = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  F.forEach((n, k) => {
    const u = [n[1], n[2], n[0]],
      w = cross(n, u);
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].forEach(([a, b]) => {
      P.push((n[0] + u[0] * a + w[0] * b) * hx, (n[1] + u[1] * a + w[1] * b) * hy + cy, (n[2] + u[2] * a + w[2] * b) * hz);
      N.push(...n);
    });
    I.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
  });
  return [new Float32Array(P), new Float32Array(N), new Uint16Array(I)];
};
const cube = box(1, 1, 1, 0),
  slab = box(1.55, 0.1, 1.55, -1.72);
const vCube = vao(
    pB,
    [
      ['aP', 3, cube[0]],
      ['aN', 3, cube[1]],
    ],
    cube[2],
  ),
  vSlab = vao(
    pB,
    [
      ['aP', 3, slab[0]],
      ['aN', 3, slab[1]],
    ],
    slab[2],
  );
const EDG = [];
for (const a of [-1, 1])
  for (const b of [-1, 1]) {
    EDG.push(-1, a, b, 1, a, b, a, -1, b, a, 1, b, a, b, -1, a, b, 1);
  }
const vEdge = vao(pL, [['aP', 3, new Float32Array(EDG)]]),
  vRoom = vao(pR, [['aP', 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])]]);
const wp = [],
  wi = [];
for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) wp.push(i / (G - 1), j / (G - 1));
for (let j = 0; j < G - 1; j++)
  for (let i = 0; i < G - 1; i++) {
    const a = i + j * G;
    wi.push(a, a + 1, a + G, a + 1, a + G + 1, a + G);
  }
const vWat = vao(pW, [['aP', 2, new Float32Array(wp)]], new Uint16Array(wi));
let vGr = null,
  nGr = 0;
function makeGrains(n) {
  let s = 7;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) a[i] = rnd();
  vGr = vao(pG, [['aS', 4, a]]);
  nGr = n;
}
const tx = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, tx);
for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
