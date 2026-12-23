// lab/homokkocka.js - the Automata-labor's Homokkocka tab: a glass cube half filled with chroma sand that changes phase
// between grains and water by the sand sea's rules (src/creator/homokkocka.js). The grains run on the GPU (WebGL2 float
// render targets, the passes of src/creator/homokkocka-glsl.js, raw WebGL2 on three.js's own context) or, without
// float render targets, on the CPU with fewer grains (the same rules, the same drawing). three.js draws the floor, the
// glass and the objects and does the picking: click selects, hold and drag moves the ball, the cube or the paddle;
// dragging the glass tilts it, Shift+drag shakes it.
import * as THREE from 'three';
import * as K from '/src/creator/homokkocka.js';
import { sources, bitonicPasses } from '/src/creator/homokkocka-glsl.js';

const S = 12;                                             // world units per box unit
const BASE = new THREE.Vector3(0, S * K.HK.H + 0.6, 0);   // the glass stands on the floor
const OBJ = {                                             // in the cube's frame (box units)
  ball: { hu: 'Golyó', kind: 'ball', r: 0.26, home: [-0.5, 0.36, 0.3] },
  cube: { hu: 'Kocka', kind: 'box', half: [0.19, 0.19, 0.19], home: [0.5, 0.3, -0.3] },
  paddle: { hu: 'Keverőlapát', kind: 'box', half: [0.28, 0.25, 0.025], home: [0, 0.38, 0.5] },
};
const OBJ_SPEED = 5;                                      // box units / s: a dragged object follows the pointer no faster

// ================================================================ raw WebGL2
function program(gl, vs, fs, name) {
  const mk = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(name + ': ' + log); }
    return s;
  };
  const p = gl.createProgram(), v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' link: ' + gl.getProgramInfoLog(p));
  gl.deleteShader(v); gl.deleteShader(f);
  const loc = {};
  return { p, u: (n) => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n))) };
}
function unpackPlain(gl) {
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
}
function texture(gl, w, h, data = null) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); unpackPlain(gl);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { t, w, h };
}
function target(gl, ...texs) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  texs.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x.t, 0));
  gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('a float render target is incomplete (0x' + st.toString(16) + ')');
  return { f, w: texs[0].w, h: texs[0].h };
}
function plainState(gl, vao) {
  gl.bindVertexArray(vao);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST);
  gl.colorMask(true, true, true, true);
}
// the objects' uniforms, shared by the solve and the update
function objectUniforms(gl, pr, cols) {
  const [ball, cube, pad] = cols;
  gl.uniform4f(pr.u('uBall'), ball.c[0], ball.c[1], ball.c[2], ball.r); gl.uniform3fv(pr.u('uBall0'), ball.c0); gl.uniform1f(pr.u('uBallOn'), ball.on ? 1 : 0);
  gl.uniform3fv(pr.u('uBoxC'), [...cube.c, ...pad.c]); gl.uniform3fv(pr.u('uBoxC0'), [...cube.c0, ...pad.c0]); gl.uniform3fv(pr.u('uBoxH'), [...cube.half, ...pad.half]);
  gl.uniformMatrix3fv(pr.u('uBoxR'), false, [...cube.R, ...pad.R]); gl.uniformMatrix3fv(pr.u('uBoxR0'), false, [...cube.R0, ...pad.R0]);
  gl.uniform1fv(pr.u('uBoxOn'), [cube.on ? 1 : 0, pad.on ? 1 : 0]);
}
function frameUniforms(gl, pr, fr) {
  gl.uniform3fv(pr.u('uA'), fr.A); gl.uniform3fv(pr.u('uW'), fr.w); gl.uniform3fv(pr.u('uAl'), fr.al);
}

const ids = (m) => { const a = new Float32Array(m * 4); for (let i = 0; i < m; i++) a[i * 4] = i; return a; };

// the GPU path: every pass on float textures, one texel per grain
function createGpu(gl, n, seed, vao) {
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('nincs EXT_color_buffer_float (lebegőpontos célpont)');
  const s = sources(n), { W, TH, CW, CH } = s;
  const pr = {};
  for (const name of ['predict', 'keys', 'sort', 'reorder', 'table', 'lambda', 'solve', 'friction', 'update', 'stats']) pr[name] = program(gl, s.quad, s[name], name);
  pr.draw = program(gl, s.drawVS, s.drawFS, 'draw');
  const P = [texture(gl, W, TH, K.bed(n, seed)), texture(gl, W, TH)], V = [texture(gl, W, TH, new Float32Array(W * TH * 4)), texture(gl, W, TH)];
  const I = [texture(gl, W, TH, ids(W * TH)), texture(gl, W, TH)];          // each grain's id (its colour), carried by reorder
  const Xa = texture(gl, W, TH), Xl = texture(gl, W, TH), Xb = texture(gl, W, TH), Ka = texture(gl, W, TH), Kb = texture(gl, W, TH), C = texture(gl, CW, CH);
  const SW = Math.ceil(W / 16), SH = Math.ceil(TH / 16), ST = texture(gl, SW, SH);
  const fPV = [target(gl, P[0], V[0]), target(gl, P[1], V[1])], fXa = target(gl, Xa), fXl = target(gl, Xl), fXb = target(gl, Xb), fKa = target(gl, Ka), fKb = target(gl, Kb), fC = target(gl, C), fST = target(gl, ST);
  const fR = new Map(), reorderTarget = (pt, it) => { const key = pt * 2 + it; if (!fR.has(key)) fR.set(key, target(gl, P[pt], V[pt], I[it], Xa)); return fR.get(key); };
  const passes = bitonicPasses(n), stBuf = new Float32Array(SW * SH * 4);
  let cur = 0, icur = 0, sorted = Ka;
  function run(p, out, texs, set) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.f); gl.viewport(0, 0, out.w, out.h); gl.useProgram(p.p);
    texs.forEach(([name, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(p.u(name), i); });
    if (set) set(p);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const api = {
    path: 'gpu', n, k: s.k, W, TH, draw: pr.draw,
    get tex() { return P[cur]; },
    get idTex() { return I[icur]; },
    step(ctrl) {
      plainState(gl, vao);
      const fr = ctrl.frame, dt = ctrl.dt;
      run(pr.predict, fXb, [['uP', P[cur]], ['uV', V[cur]]], (p) => { gl.uniform3fv(p.u('uG'), fr.gl); frameUniforms(gl, p, fr); gl.uniform1f(p.u('uDt'), dt); });
      run(pr.keys, fKa, [['uX', Xb]]);
      let a = Ka, b = Kb, fb = fKb, fa = fKa;
      for (const [kk, jj] of passes) {
        run(pr.sort, fb, [['uK', a]], (p) => { gl.uniform1i(p.u('uk'), kk); gl.uniform1i(p.u('uj'), jj); });
        [a, b] = [b, a]; [fa, fb] = [fb, fa];
      }
      sorted = a;
      // the grains move into cell order: from here on a sorted index is a grain index
      run(pr.reorder, reorderTarget(1 - cur, 1 - icur), [['uK', sorted], ['uP', P[cur]], ['uV', V[cur]], ['uI', I[icur]], ['uX', Xb]]);
      cur = 1 - cur; icur = 1 - icur;
      run(pr.table, fC, [['uK', sorted]]);
      for (let it = 0; it < K.HK.iters; it++) {
        run(pr.lambda, fXl, [['uX', Xa], ['uK', sorted], ['uC', C]]);
        run(pr.solve, fXb, [['uX', Xl], ['uP', P[cur]], ['uK', sorted], ['uC', C]], (p) => objectUniforms(gl, p, ctrl.colliders));
        run(pr.friction, fXa, [['uX', Xb], ['uP', P[cur]], ['uK', sorted], ['uC', C]]);
      }
      run(pr.update, fPV[1 - cur], [['uX', Xa], ['uP', P[cur]], ['uV', V[cur]]], (p) => {
        objectUniforms(gl, p, ctrl.colliders); frameUniforms(gl, p, fr);
        gl.uniform1f(p.u('uDt'), dt); gl.uniform1f(p.u('uLevel'), ctrl.level); gl.uniform3fv(p.u('uUp'), ctrl.up);
      });
      cur = 1 - cur;
    },
    stats() {
      plainState(gl, vao);
      run(pr.stats, fST, [['uP', P[cur]]]);
      gl.readPixels(0, 0, SW, SH, gl.RGBA, gl.FLOAT, stBuf);
      let inside = 0, liquid = 0, sum = 0, cnt = 0;
      for (let i = 0; i < SW * SH; i++) { inside += stBuf[i * 4]; liquid += stBuf[i * 4 + 1]; sum += stBuf[i * 4 + 2]; cnt += stBuf[i * 4 + 3]; }
      return { n, counted: cnt, inside, liquid, share: liquid / n, mean: sum / n };
    },
    reset(sd) {
      gl.bindTexture(gl.TEXTURE_2D, P[cur].t); unpackPlain(gl); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, TH, gl.RGBA, gl.FLOAT, K.bed(n, sd));
      gl.bindTexture(gl.TEXTURE_2D, V[cur].t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, TH, gl.RGBA, gl.FLOAT, new Float32Array(W * TH * 4));
      gl.bindTexture(gl.TEXTURE_2D, I[icur].t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, TH, gl.RGBA, gl.FLOAT, ids(W * TH));
    },
    upload() {},
    dispose() {
      for (const t of [...P, ...V, ...I, Xa, Xl, Xb, Ka, Kb, C, ST]) gl.deleteTexture(t.t);
      for (const f of [...fPV, ...fR.values(), fXa, fXl, fXb, fKa, fKb, fC, fST]) gl.deleteFramebuffer(f.f);
      for (const p of Object.values(pr)) gl.deleteProgram(p.p);
    },
  };
  return api;
}

// the CPU path: the reference solver in JS, its positions uploaded to a texture for the same drawing
function createCpu(gl, n, seed) {
  const s = sources(n), { W, TH } = s, sim = K.createSim(n, { seed }), buf = new Float32Array(W * TH * 4), T = texture(gl, W, TH, buf), IT = texture(gl, W, TH, ids(W * TH));
  const draw = program(gl, s.drawVS, s.drawFS, 'draw');
  return {
    path: 'cpu', n, k: s.k, W, TH, draw, sim, tex: T, idTex: IT,
    step(ctrl) { sim.step(ctrl); },
    stats() { return sim.stats(); },
    reset(sd) { const b = K.bed(n, sd); for (let i = 0; i < n; i++) { sim.x[i * 3] = b[i * 4]; sim.x[i * 3 + 1] = b[i * 4 + 1]; sim.x[i * 3 + 2] = b[i * 4 + 2]; } sim.v.fill(0); sim.ph.fill(0); sim.ag.fill(0); },
    upload() {
      for (let i = 0; i < n; i++) { buf[i * 4] = sim.x[i * 3]; buf[i * 4 + 1] = sim.x[i * 3 + 1]; buf[i * 4 + 2] = sim.x[i * 3 + 2]; buf[i * 4 + 3] = sim.ph[i]; }
      gl.bindTexture(gl.TEXTURE_2D, T.t); unpackPlain(gl); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, TH, gl.RGBA, gl.FLOAT, buf);
    },
    dispose() { gl.deleteTexture(T.t); gl.deleteTexture(IT.t); gl.deleteProgram(draw.p); },
  };
}

// ================================================================ the tab
export function createHomokkocka({ renderer, camera, controls, $, describe, environment }) {
  const gl = renderer.getContext();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canGpu = !!gl.getExtension('EXT_color_buffer_float');
  const st = {
    active: false, built: false, path: canGpu ? 'gpu' : 'cpu', n: 0, level: 0, paused: false, seed: 7, sel: null, fps: 0, gpuError: '',
    swing: K.createSwing({ on: !reduced, period: reduced ? 40 : K.HK.swing.period }), acc: 0, t: 0, trend: 0, stats: null, statsAt: 0, readAt: 0, shakeT: 0, reduced,
  };
  st.n = st.path === 'gpu' ? (reduced ? K.HK.counts.reduced : K.HK.counts.gpuDefault) : (reduced ? K.HK.counts.cpuReduced : K.HK.counts.cpu);
  let sim = null, vao = null;

  // ---------------------------------------------------------------- the scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06080c); scene.fog = new THREE.Fog(0x06080c, 120, 280);
  if (environment) scene.environment = environment;
  scene.add(new THREE.HemisphereLight(0xbfd0ff, 0x16110a, 0.8));
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.7); sun.position.set(-30, 60, 40); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: 0.5, metalness: 0.15 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(S * 3.2, S * 3.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; scene.add(shadow);
  }
  const box = new THREE.Group(); box.scale.setScalar(S); box.position.copy(BASE); scene.add(box);
  const mats = {
    ball: new THREE.MeshStandardMaterial({ color: 0xc9d2de, metalness: 0.9, roughness: 0.18 }),
    cube: new THREE.MeshStandardMaterial({ color: 0xc0392b, metalness: 0.1, roughness: 0.45 }),
    paddle: new THREE.MeshStandardMaterial({ color: 0x8a6a45, metalness: 0.05, roughness: 0.7 }),
  };
  const objs = {};
  for (const [id, o] of Object.entries(OBJ)) {
    const g = new THREE.Group(); const parts = [];
    if (id === 'ball') parts.push(new THREE.Mesh(new THREE.SphereGeometry(o.r, 40, 20), mats.ball));
    if (id === 'cube') parts.push(new THREE.Mesh(new THREE.BoxGeometry(o.half[0] * 2, o.half[1] * 2, o.half[2] * 2), mats.cube));
    if (id === 'paddle') {
      parts.push(new THREE.Mesh(new THREE.BoxGeometry(o.half[0] * 2, o.half[1] * 2, o.half[2] * 2), mats.paddle));
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.34, 12), mats.paddle); h.position.y = o.half[1] + 0.17; parts.push(h);
    }
    for (const p of parts) { p.userData.hk = id; g.add(p); }
    box.add(g);
    objs[id] = { id, ...o, on: true, g, parts, pos: new THREE.Vector3(...o.home), target: new THREE.Vector3(...o.home), prev: new THREE.Vector3(...o.home), q: new THREE.Quaternion(), qPrev: new THREE.Quaternion(), yaw: 0, yawT: 0 };
  }
  // the glass: drawn after the grains (its own scene), a fresnel tint and its edges
  const glassScene = new THREE.Scene(), glass = new THREE.Group(); glass.scale.setScalar(S); glassScene.add(glass);
  const glassMat = (side) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float c = abs(dot(normalize(vN), normalize(vV))); float f = pow(1. - c, 3.); gl_FragColor = vec4(vec3(.72, .88, 1.) * (.35 + .9 * f), .04 + .42 * f); }',
  });
  const gb = 2 * K.HK.H + 0.03;
  const glassBack = new THREE.Mesh(new THREE.BoxGeometry(gb, gb, gb), glassMat(THREE.BackSide)); glassBack.renderOrder = 1;
  const glassFront = new THREE.Mesh(new THREE.BoxGeometry(gb, gb, gb), glassMat(THREE.FrontSide)); glassFront.renderOrder = 2;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(gb, gb, gb)), new THREE.LineBasicMaterial({ color: 0xd8f2ff, transparent: true, opacity: 0.6 }));
  edges.renderOrder = 3; glass.add(glassBack, glassFront, edges);
  // the glass's motion: turned toward qT (tilting), moved by a spring toward offT (shaking)
  const gs = { q: new THREE.Quaternion(), qT: new THREE.Quaternion(), qPrev: new THREE.Quaternion(), off: new THREE.Vector3(), offT: new THREE.Vector3(), offV: new THREE.Vector3(), w: [0, 0, 0], al: [0, 0, 0], A: [0, 0, 0] };

  // ---------------------------------------------------------------- one step of the world (h seconds)
  const _q = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _v = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _m3 = new THREE.Matrix3();
  const rotOf = (q) => Array.from(_m3.setFromMatrix4(_m4.makeRotationFromQuaternion(q)).elements);
  function moveGlass(h) {
    if (st.shakeT > 0) {
      st.shakeT -= h; const t = st.shakeT, a = (st.reduced ? 1.2 : 2.6) * Math.min(1, t * 2);
      gs.offT.set(Math.sin(t * 2 * Math.PI * 3.1) * a, Math.abs(Math.sin(t * 2 * Math.PI * 2.2)) * a * 0.35, Math.cos(t * 2 * Math.PI * 2.4) * a * 0.6);
      if (st.shakeT <= 0) gs.offT.set(0, 0, 0);
    }
    const kS = 220, cS = 2 * Math.sqrt(kS) * 0.55;
    const acc = _v.copy(gs.offT).sub(gs.off).multiplyScalar(kS).addScaledVector(gs.offV, -cS);
    gs.offV.addScaledVector(acc, h); gs.off.addScaledVector(gs.offV, h);
    gs.qPrev.copy(gs.q); gs.q.slerp(gs.qT, 1 - Math.exp(-h * 7)); gs.q.normalize();
    const q = gs.q.toArray();
    // the cube's frame: linear acceleration (box units), angular velocity and acceleration, in its own axes
    const Aw = [acc.x / S, acc.y / S, acc.z / S], cl = (v, m) => { const l = Math.hypot(...v); return l > m ? v.map((x) => x * m / l) : v; };
    gs.A = cl(K.rotateInv(q, Aw), 80);
    _q.copy(gs.q).multiply(_qi.copy(gs.qPrev).invert());
    const ang = 2 * Math.acos(Math.min(1, Math.abs(_q.w))), sgn = _q.w < 0 ? -1 : 1, sn = Math.sqrt(Math.max(1e-12, 1 - _q.w * _q.w));
    const ww = ang > 1e-7 ? [sgn * _q.x / sn * ang / h, sgn * _q.y / sn * ang / h, sgn * _q.z / sn * ang / h] : [0, 0, 0];
    const wl = K.rotateInv(q, ww), al = cl([(wl[0] - gs.w[0]) / h, (wl[1] - gs.w[1]) / h, (wl[2] - gs.w[2]) / h], 60);
    gs.al = gs.al.map((x, i) => x + (al[i] - x) * 0.5); gs.w = wl;
    box.position.copy(BASE).add(gs.off); box.quaternion.copy(gs.q);
    glass.position.copy(box.position); glass.quaternion.copy(gs.q);
  }
  function moveObjects(h) {
    for (const o of Object.values(objs)) {
      o.prev.copy(o.pos); o.qPrev.copy(o.q);
      const d = _v.copy(o.target).sub(o.pos), L = d.length(), m = OBJ_SPEED * h;
      if (L > m) d.multiplyScalar(m / L);
      o.pos.add(d);
      if (o.id === 'paddle') {
        if (L > 1e-3 && Math.hypot(d.x, d.z) > 0.2 * m) o.yawT = Math.atan2(d.x, d.z);
        let dy = o.yawT - o.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); o.yaw += dy * (1 - Math.exp(-h * 6));
        o.q.setFromAxisAngle(_v.set(0, 1, 0), o.yaw);
      }
      o.g.position.copy(o.pos); o.g.quaternion.copy(o.q); o.g.visible = o.on;
    }
  }
  function colliders() {
    const out = [];
    for (const id of ['ball', 'cube', 'paddle']) {
      const o = objs[id];
      if (o.kind === 'ball') out.push({ kind: 'ball', on: o.on, c: o.pos.toArray(), c0: o.prev.toArray(), r: o.r });
      else out.push({ kind: 'box', on: o.on, c: o.pos.toArray(), c0: o.prev.toArray(), half: o.half, R: rotOf(o.q), R0: rotOf(o.qPrev) });
    }
    return out;
  }
  function tick(h) {
    moveGlass(h); moveObjects(h);
    if (st.swing.on) { st.level = st.swing.step(h); syncSlider(); }
    const gl0 = K.localGravity(gs.q.toArray()), gm = Math.hypot(...gl0);
    const ctrl = { dt: h, level: st.level, frame: { gl: gl0, A: gs.A, w: gs.w, al: gs.al }, up: gl0.map((x) => -x / gm), colliders: colliders() };
    if (sim && !st.paused) sim.step(ctrl);
  }

  // ---------------------------------------------------------------- build / rebuild the grains
  function build() {
    if (sim) { sim.dispose(); sim = null; }
    if (!vao) vao = gl.createVertexArray();
    st.gpuError = st.path === 'gpu' ? st.gpuError : '';
    try {
      sim = st.path === 'gpu' ? createGpu(gl, st.n, st.seed, vao) : createCpu(gl, st.n, st.seed);
    } catch (e) {
      console.warn('Homokkocka: a GPU út nem indult, CPU-ra váltok:', e.message);
      st.gpuError = e.message; st.path = 'cpu'; st.n = st.reduced ? K.HK.counts.cpuReduced : K.HK.counts.cpu;
      sim = createCpu(gl, st.n, st.seed);
    }
    renderer.resetState();
    st.stats = null; st.statsAt = 0; st.built = true;
    fillCounts();
  }

  // ---------------------------------------------------------------- picking and dragging
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3();
  let drag = null;
  const dom = renderer.domElement;
  function aim(e) { const r = dom.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); }
  function pick(e) {
    aim(e); box.updateMatrixWorld(true); glass.updateMatrixWorld(true);
    const list = []; for (const o of Object.values(objs)) if (o.on) list.push(...o.parts);
    const h1 = ray.intersectObjects(list, false); if (h1.length) return { kind: 'obj', id: h1[0].object.userData.hk, point: h1[0].point.clone() };
    const h2 = ray.intersectObject(glassFront, false); if (h2.length) return { kind: 'glass', point: h2[0].point.clone() };
    return null;
  }
  function select(id) {
    st.sel = id;
    for (const [k, m] of Object.entries(mats)) m.emissive.setHex(k === id ? 0x3a2a08 : 0x000000);
    for (const b of document.querySelectorAll('[data-hk-obj]')) b.classList.toggle('sel', b.dataset.hkObj === id);
  }
  dom.addEventListener('pointerdown', (e) => {
    if (!st.active || e.button !== 0) return;
    const p = pick(e); if (!p) return;
    controls.enabled = false;
    const n = camera.getWorldDirection(new THREE.Vector3());
    if (p.kind === 'obj') {
      select(p.id); const o = objs[p.id], wp = o.g.getWorldPosition(new THREE.Vector3());
      plane.setFromNormalAndCoplanarPoint(n, wp);
      drag = { kind: 'obj', id: p.id, offset: wp.sub(p.point) };
    } else {
      select(null);
      plane.setFromNormalAndCoplanarPoint(n, box.position);
      drag = { kind: 'glass', shift: e.shiftKey, x: e.clientX, y: e.clientY, grab: ray.ray.intersectPlane(plane, new THREE.Vector3()) || box.position.clone() };
    }
    try { dom.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
  }, { capture: true });
  dom.addEventListener('pointermove', (e) => {
    if (!drag) return;
    aim(e);
    if (drag.kind === 'obj') {
      if (!ray.ray.intersectPlane(plane, hit)) return;
      const o = objs[drag.id], lp = box.worldToLocal(hit.add(drag.offset));
      const ext = o.kind === 'ball' ? o.r : Math.hypot(...o.half) * (o.id === 'paddle' ? 0.8 : 1), m = K.HK.H - ext - 0.01;
      o.target.set(Math.max(-m, Math.min(m, lp.x)), Math.max(-m, Math.min(m, lp.y)), Math.max(-m, Math.min(m, lp.z)));
    } else if (drag.shift) {
      if (!ray.ray.intersectPlane(plane, hit)) return;
      gs.offT.copy(hit).sub(drag.grab); if (gs.offT.length() > S * 0.6) gs.offT.setLength(S * 0.6);
    } else {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), back = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2);
      const k = st.reduced ? 0.004 : 0.007;
      gs.qT.premultiply(new THREE.Quaternion().setFromAxisAngle(back, -dx * k)).premultiply(new THREE.Quaternion().setFromAxisAngle(right, dy * k)).normalize();
    }
  });
  const release = () => { if (!drag) return; if (drag.kind === 'glass' && drag.shift) gs.offT.set(0, 0, 0); drag = null; controls.enabled = true; };
  dom.addEventListener('pointerup', release); dom.addEventListener('pointercancel', release);

  // ---------------------------------------------------------------- the panel
  const hu = (v, d = 2) => v.toFixed(d).replace('.', ',');
  const big = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  function syncSlider() { const s = $('hk-phase'); if (s && document.activeElement !== s) s.value = st.level; const b = $('hk-phase-v'); if (b) b.textContent = hu(st.level); }
  function fillCounts() {
    const sel = $('hk-count'); if (!sel) return;
    const list = st.path === 'gpu' ? K.HK.counts.gpu : [K.HK.counts.cpuReduced, K.HK.counts.cpu];
    sel.innerHTML = list.map((n) => '<option value="' + n + '"' + (n === st.n ? ' selected' : '') + '>' + big(n) + ' szemcse</option>').join('');
    const ps = $('hk-path'); if (ps) { ps.value = st.path; ps.querySelector('option[value=gpu]').disabled = !canGpu; }
  }
  function bind() {
    $('hk-phase').addEventListener('input', (e) => { st.level = +e.target.value; st.swing.pause(); $('hk-swing').checked = false; syncSlider(); });
    $('hk-swing').addEventListener('change', (e) => { if (e.target.checked) { st.swing.seek(st.level); st.swing.resume(); } else st.swing.pause(); });
    $('hk-period').addEventListener('input', (e) => { st.swing.setPeriod(+e.target.value); $('hk-period-v').textContent = st.swing.period + ' s'; });
    for (const b of document.querySelectorAll('[data-hk-obj]')) b.addEventListener('click', () => {
      const o = objs[b.dataset.hkObj]; o.on = !o.on;
      if (o.on) { o.pos.set(...o.home); o.prev.copy(o.pos); o.target.copy(o.pos); }
      b.classList.toggle('on', o.on); if (!o.on && st.sel === o.id) select(null); else if (o.on) select(o.id);
    });
    $('hk-shake').onclick = () => { st.shakeT = st.reduced ? 0.8 : 1.4; };
    $('hk-upright').onclick = () => { gs.qT.identity(); };
    $('hk-reset').onclick = () => { st.seed = 1 + Math.floor(Math.random() * 1e6); sim.reset(st.seed); renderer.resetState(); gs.qT.identity(); for (const o of Object.values(objs)) { o.pos.set(...o.home); o.prev.copy(o.pos); o.target.copy(o.pos); } };
    $('hk-count').onchange = (e) => { st.n = +e.target.value; build(); };
    $('hk-path').onchange = (e) => { st.path = e.target.value; st.n = st.path === 'gpu' ? (st.reduced ? K.HK.counts.reduced : K.HK.counts.gpuDefault) : (st.reduced ? K.HK.counts.cpuReduced : K.HK.counts.cpu); build(); };
    $('hk-pause').onchange = (e) => { st.paused = e.target.checked; };
    $('hk-swing').checked = st.swing.on; $('hk-period').value = st.swing.period; $('hk-period-v').textContent = st.swing.period + ' s';
    for (const b of document.querySelectorAll('[data-hk-obj]')) b.classList.add('on');
  }
  bind();
  function words() {
    const s = st.stats; if (!s) return 'homok';
    if (s.mean < 0.03) return 'homok'; if (s.mean > 0.97) return 'folyadék';
    return st.trend >= 0 ? 'olvad' : 'ülepedik';
  }
  function readout() {
    const s = st.stats, n = st.n;
    const lines = [
      'út: ' + (sim?.path === 'gpu' ? 'GPU (WebGL2, lebegőpontos célpontok)' : 'CPU (tartalék, kevesebb szemcse)') + (st.gpuError ? '\n  (a GPU út nem indult: ' + st.gpuError.slice(0, 80) + ')' : ''),
      'szemcse: ' + big(n) + '   rács ' + sim.k.G + '³   h = ' + hu(sim.k.h, 3),
      s ? 'tömeg: ' + big(Math.round(s.inside)) + ' / ' + big(n) + ' az üvegben (állandó)' : 'tömeg: …',
      s ? 'folyadék-fázis: ' + Math.round(s.share * 100) + ' %   átlagos fázis ' + hu(s.mean) : '',
      'szint: ' + hu(st.level) + (st.swing.on ? '   lengetés ' + st.swing.period + ' s' : '') + (st.paused ? '   (szünet)' : ''),
      'fps ' + Math.round(st.fps) + (st.sel ? '   kijelölve: ' + OBJ[st.sel].hu : ''),
    ];
    $('readout').textContent = lines.filter(Boolean).join('\n');
    $('hud').innerHTML = 'Homokkocka · <b>' + words() + '</b> · szint ' + hu(st.level) + ' · ' + (sim?.path === 'gpu' ? 'GPU' : 'CPU') + ' · ' + big(n) + ' szemcse · húzd az üveget: billentés, Shift: rázás';
  }

  // ---------------------------------------------------------------- the grains' drawing
  const mv = new THREE.Matrix4(), ldir = new THREE.Vector3();
  function drawGrains() {
    sim.upload();
    plainState(gl, vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    const p = sim.draw; gl.useProgram(p.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sim.tex.t); gl.uniform1i(p.u('uP'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sim.idTex.t); gl.uniform1i(p.u('uI'), 1);
    mv.multiplyMatrices(camera.matrixWorldInverse, box.matrixWorld);
    gl.uniformMatrix4fv(p.u('uMV'), false, mv.elements); gl.uniformMatrix4fv(p.u('uPr'), false, camera.projectionMatrix.elements);
    gl.uniform1f(p.u('uSize'), sim.k.d * S * 1.25); gl.uniform1f(p.u('uPS'), camera.projectionMatrix.elements[5] * gl.drawingBufferHeight / 2);
    gl.uniform1f(p.u('uT'), st.t); gl.uniform1i(p.u('uN'), st.n);
    ldir.set(-0.45, 0.75, 0.5).normalize().transformDirection(camera.matrixWorldInverse); gl.uniform3f(p.u('uL'), ldir.x, ldir.y, ldir.z);
    gl.drawArrays(gl.POINTS, 0, st.n);
  }

  const saved = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  const api = {
    state: st, objs, glass: gs, camera, box,
    get sim() { return sim; },
    // where a point of the cube's frame (box units) is on the page, in CSS pixels (for checks and a future tour)
    screenOf(p) { box.updateMatrixWorld(true); const v = box.localToWorld(new THREE.Vector3(...p)).project(camera), r = dom.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
    enter(level) {
      st.active = true;
      if (!st.built) build();
      if (level != null) { st.level = level; st.swing.pause(); $('hk-swing').checked = false; syncSlider(); }
      saved.pos.copy(camera.position); saved.target.copy(controls.target);
      camera.position.set(30, 34, 50); controls.target.set(0, BASE.y - 1, 0); controls.autoRotate = false;
      describe('Homokkocka', [
        ['mi ez', 'Egy félig homokkal töltött üvegkocka. A homok a homoktenger (Nooro krómavize) szabályai szerint vált homok és folyadék között: szint a csúszkáról, front felülről lefelé, a mozgás helyben folyósít, a tömeg állandó.'],
        ['fizika', 'Pozíció-alapú szemcsék (Macklin–Müller 2013, Macklin és mtsai 2014): folyadéknál sűrűség-kényszer, homoknál érintkezés tapadó és csúszó súrlódással (ettől áll meg a rézsű). Szemcsénként egy fázisérték keveri a kettőt.'],
        ['kezelés', 'Kattints egy tárgyra: kijelöl; tartsd és húzd: mozgatja. Az üveget húzva billented (a gravitáció fordul), Shift+húzással rázod. A forgatás az üvegen kívül húzva.'],
        ['automatikus lengetés', 'Egy homoktenger-esemény élete a periódus 75%-án (jelek .04 .16 .80 .94), aztán homok a maradékban.'],
      ]);
      history.replaceState(null, '', '#homokkocka' + (level != null ? '=' + level : ''));
    },
    leave() {
      if (!st.active) return;
      st.active = false; drag = null; controls.enabled = true;
      camera.position.copy(saved.pos); controls.target.copy(saved.target);
    },
    frame(dt) {
      st.t += dt;
      const tn = performance.now(); st.frames = (st.frames || 0) + 1;
      if (!st.fpsAt) st.fpsAt = tn; else if (tn - st.fpsAt >= 1000) { st.fps = st.frames * 1000 / (tn - st.fpsAt); st.frames = 0; st.fpsAt = tn; }
      // one fixed step a frame at most: a slow machine sees slow motion, never a falling frame rate from catching up
      st.acc = Math.min(st.acc + dt, K.HK.dt); let k = 0;
      if (st.acc >= K.HK.dt * 0.999) { tick(K.HK.dt); st.acc -= K.HK.dt; k++; }
      if (k > 0) renderer.resetState();
      const now = performance.now();
      if (now - st.statsAt > 500) {
        st.statsAt = now; const prev = st.stats?.mean ?? 0; st.stats = sim.stats(); st.trend = st.stats.mean - prev; renderer.resetState();
      }
      if (now - st.readAt > 250) { st.readAt = now; readout(); }
    },
    render() {
      renderer.render(scene, camera);
      drawGrains();
      renderer.resetState();
      const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(glassScene, camera); renderer.autoClear = ac;
    },
    statsNow() { st.stats = sim.stats(); renderer.resetState(); return st.stats; },
    setLevel(L) { st.level = Math.min(1, Math.max(0, L)); st.swing.pause(); $('hk-swing').checked = false; syncSlider(); },
  };
  return api;
}
