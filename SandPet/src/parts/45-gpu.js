// ---------------------------------------------------------------- Echo's solver on the graphics card, as an engine (engine.js)
// The passes are echo-glsl.js (ECHOGL), the rules echo.js (ECHO). gpuCore is Echo's createGpu from living-space3d
// public/lab/homokkocka.js (commit 10b91d2), moved from three.js's WebGL2 context to the page's own. Changed: the bed and the
// kernel take the fill; every pass is given uMat and uRoom; the density pass is given the phases (uP); the readout pass is
// replaced by the height pass (the bed from above, read back each frame as the height map); the grains are drawn by the page.
function gpuCore(n, fill) {
  const s = ECHOGL.sources(n, fill),
    { W, TH, CW, CH } = s;
  const program = (vs, fs, name) => {
    const mk = (type, src) => {
      const o = gl.createShader(type);
      gl.shaderSource(o, src);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(o);
        gl.deleteShader(o);
        throw new Error(name + ': ' + log);
      }
      return o;
    };
    const p = gl.createProgram(),
      v = mk(gl.VERTEX_SHADER, vs),
      f = mk(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' link: ' + gl.getProgramInfoLog(p));
    gl.deleteShader(v);
    gl.deleteShader(f);
    const loc = {};
    return { p, u: (nm) => (nm in loc ? loc[nm] : (loc[nm] = gl.getUniformLocation(p, nm))) };
  };
  const unpackPlain = () => {
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  };
  const texture = (w, h, data = null) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    unpackPlain();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { t, w, h };
  };
  const target = (...texs) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    texs.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x.t, 0));
    gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('a float render target is incomplete (0x' + st.toString(16) + ')');
    return { f, w: texs[0].w, h: texs[0].h };
  };
  const ids = (m) => {
    const a = new Float32Array(m * 4);
    for (let i = 0; i < m; i++) a[i * 4] = i;
    return a;
  };
  const vq = gl.createVertexArray(),
    pr = {};
  for (const name of ['predict', 'keys', 'sort', 'reorder', 'table', 'lambda', 'solve', 'friction', 'update'])
    pr[name] = program(s.quad, s[name], name);
  pr.height = program(s.heightVS, s.heightFS, 'height');
  const start = ECHO.bed(n, 7, ECHO.HK.H, fill),
    giveBuf = new Float32Array(64);
  const P = [texture(W, TH, start), texture(W, TH)],
    V = [texture(W, TH, new Float32Array(W * TH * 4)), texture(W, TH)],
    I = [texture(W, TH, ids(W * TH)), texture(W, TH)]; // each grain's own number (its colour), carried along by the reorder
  const Xa = texture(W, TH),
    Xl = texture(W, TH),
    Xb = texture(W, TH),
    Ka = texture(W, TH),
    Kb = texture(W, TH),
    Ct = texture(CW, CH);
  const fPV = [target(P[0], V[0]), target(P[1], V[1])],
    fXa = target(Xa),
    fXl = target(Xl),
    fXb = target(Xb),
    fKa = target(Ka),
    fKb = target(Kb),
    fC = target(Ct);
  const fR = new Map(),
    reorderTarget = (pt, it) => {
      const key = pt * 2 + it;
      if (!fR.has(key)) fR.set(key, target(P[pt], V[pt], I[it], Xa));
      return fR.get(key);
    };
  // the height pass's own target: the map's size, with a depth buffer (the highest grain of a cell wins)
  const HT = texture(G, G),
    hDepth = gl.createRenderbuffer(),
    fH = gl.createFramebuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, hDepth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, G, G);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fH);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, HT.t, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, hDepth);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('the height target is incomplete');
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const passes = ECHOGL.bitonicPasses(n);
  let cur = 0,
    icur = 0,
    sorted = Ka,
    mat = [0.85, 0.55, 0.03, 0.004],
    room = 1;
  const plain = () => {
    gl.bindVertexArray(vq);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
    gl.colorMask(true, true, true, true);
  };
  const bind = (p, texs) =>
    texs.forEach(([name, t], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t.t);
      gl.uniform1i(p.u(name), i);
    });
  function run(p, out, texs, set) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.f);
    gl.viewport(0, 0, out.w, out.h);
    gl.useProgram(p.p);
    bind(p, texs);
    gl.uniform4fv(p.u('uMat'), mat);
    gl.uniform1f(p.u('uRoom'), room);
    if (set) set(p);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const objects = (p, cols) => {
    const [ball, cube, pad] = cols;
    gl.uniform4f(p.u('uBall'), ball.c[0], ball.c[1], ball.c[2], ball.r);
    gl.uniform3fv(p.u('uBall0'), ball.c0);
    gl.uniform1f(p.u('uBallOn'), ball.on ? 1 : 0);
    gl.uniform3fv(p.u('uBoxC'), [...cube.c, ...pad.c]);
    gl.uniform3fv(p.u('uBoxC0'), [...cube.c0, ...pad.c0]);
    gl.uniform3fv(p.u('uBoxH'), [...cube.half, ...pad.half]);
    gl.uniformMatrix3fv(p.u('uBoxR'), false, [...cube.R, ...pad.R]);
    gl.uniformMatrix3fv(p.u('uBoxR0'), false, [...cube.R0, ...pad.R0]);
    gl.uniform1fv(p.u('uBoxOn'), [cube.on ? 1 : 0, pad.on ? 1 : 0]);
  };
  const frameU = (p, fr) => {
    gl.uniform3fv(p.u('uA'), fr.A);
    gl.uniform3fv(p.u('uW'), fr.w);
    gl.uniform3fv(p.u('uAl'), fr.al);
  };
  const done = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
  };
  return {
    n,
    fill,
    k: s.k,
    W,
    get tex() {
      return P[cur];
    },
    get vel() {
      return V[cur];
    },
    get idTex() {
      return I[icur];
    },
    step(ctrl) {
      plain();
      const fr = ctrl.frame,
        dt = ctrl.dt;
      mat = [ctrl.mat.muS, ctrl.mat.muK, ctrl.mat.dampSand, ctrl.mat.dampFluid];
      room = ctrl.room;
      run(
        pr.predict,
        fXb,
        [
          ['uP', P[cur]],
          ['uV', V[cur]],
        ],
        (p) => {
          gl.uniform3fv(p.u('uG'), fr.gl);
          frameU(p, fr);
          gl.uniform1f(p.u('uDt'), dt);
        },
      );
      run(pr.keys, fKa, [['uX', Xb]]);
      let a = Ka,
        b = Kb,
        fb = fKb,
        fa = fKa;
      for (const [kk, jj] of passes) {
        run(pr.sort, fb, [['uK', a]], (p) => {
          gl.uniform1i(p.u('uk'), kk);
          gl.uniform1i(p.u('uj'), jj);
        });
        [a, b] = [b, a];
        [fa, fb] = [fb, fa];
      }
      sorted = a;
      // the grains move into cell order: from here on a sorted index is a grain index
      run(pr.reorder, reorderTarget(1 - cur, 1 - icur), [
        ['uK', sorted],
        ['uP', P[cur]],
        ['uV', V[cur]],
        ['uI', I[icur]],
        ['uX', Xb],
      ]);
      cur = 1 - cur;
      icur = 1 - icur;
      run(pr.table, fC, [['uK', sorted]]);
      for (let it = 0; it < ECHO.HK.iters; it++) {
        run(pr.lambda, fXl, [
          ['uX', Xa],
          ['uK', sorted],
          ['uC', Ct],
          ['uP', P[cur]],
        ]);
        run(
          pr.solve,
          fXb,
          [
            ['uX', Xl],
            ['uP', P[cur]],
            ['uK', sorted],
            ['uC', Ct],
          ],
          (p) => objects(p, ctrl.colliders),
        );
        run(pr.friction, fXa, [
          ['uX', Xb],
          ['uP', P[cur]],
          ['uK', sorted],
          ['uC', Ct],
        ]);
      }
      // one pool (pool.js): how many grains the bed has, and where the ones that come back are set down
      const pl = ctrl.pool || { active: n, active0: n, give: [] };
      giveBuf.fill(0);
      pl.give.forEach((g, i) => {
        if (i < 16) for (let k = 0; k < 3; k++) giveBuf[i * 4 + k] = Math.max(-0.95, Math.min(0.95, g[k]));
      });
      run(
        pr.update,
        fPV[1 - cur],
        [
          ['uX', Xa],
          ['uP', P[cur]],
          ['uV', V[cur]],
          ['uI', I[icur]],
        ],
        (p) => {
          gl.uniform1f(p.u('uActive'), pl.active);
          gl.uniform1f(p.u('uActive0'), pl.active0);
          gl.uniform4fv(p.u('uGive[0]'), giveBuf);
          objects(p, ctrl.colliders);
          frameU(p, fr);
          gl.uniform1f(p.u('uDt'), dt);
          gl.uniform1f(p.u('uLevel'), ctrl.level);
          gl.uniform3fv(p.u('uUp'), ctrl.up);
        },
      );
      cur = 1 - cur;
      done();
    },
    // the bed from above into `top` (four numbers a cell: height of the top grain, its phase, its agitation, seen)
    readTop(top) {
      plain();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fH);
      gl.viewport(0, 0, G, G);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clearDepth(1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const p = pr.height;
      gl.useProgram(p.p);
      bind(p, [
        ['uP', P[cur]],
        ['uV', V[cur]],
      ]);
      gl.uniform1f(p.u('uSc'), (G - 1) / G);
      gl.uniform1f(p.u('uPt'), Math.max(1, Math.ceil(s.k.d * 0.6 * (G - 1)) + 1));
      gl.drawArrays(gl.POINTS, 0, n);
      gl.readPixels(0, 0, G, G, gl.RGBA, gl.FLOAT, top);
      gl.disable(gl.DEPTH_TEST);
      done();
    },
    reset() {
      cur = 0;
      icur = 0;
      gl.bindTexture(gl.TEXTURE_2D, P[0].t);
      unpackPlain();
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, TH, gl.RGBA, gl.FLOAT, ECHO.bed(n, 7, ECHO.HK.H, fill));
      gl.bindTexture(gl.TEXTURE_2D, V[0].t);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, TH, gl.RGBA, gl.FLOAT, new Float32Array(W * TH * 4));
      gl.bindTexture(gl.TEXTURE_2D, I[0].t);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, TH, gl.RGBA, gl.FLOAT, ids(W * TH));
      gl.bindTexture(gl.TEXTURE_2D, null);
    },
    dispose() {
      for (const t of [...P, ...V, ...I, Xa, Xl, Xb, Ka, Kb, Ct, HT]) gl.deleteTexture(t.t);
      for (const f of [...fPV, ...fR.values(), fXa, fXl, fXb, fKa, fKb, fC]) gl.deleteFramebuffer(f.f);
      gl.deleteFramebuffer(fH);
      gl.deleteRenderbuffer(hDepth);
      for (const p of Object.values(pr)) gl.deleteProgram(p.p);
      gl.deleteVertexArray(vq);
    },
  };
}
// the engine: Echo's solver told the world in the contract's words (echoCtrl), its bed read back into the height map (topToBed)
function gpuEngine(BED) {
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float render targets');
  const fillOf = (w) => Math.max(0.05, Math.min(0.95, w.vs));
  const e = {
    kind: 'gpu',
    n: 0,
    core: null,
    st: echoState(),
    pool: newPool(),
    top: new Float32Array(G * G * 4),
    slow: 0,
    note: '',
    waited: 0,
    fresh(w) {
      const n = echoCount(w.count),
        fill = fillOf(w);
      if (e.core && e.core.n === n && e.core.fill === fill) e.core.reset();
      else {
        if (e.core) e.core.dispose();
        e.core = gpuCore(n, fill);
      }
      e.n = n;
      e.st = echoState();
      e.pool = newPool();
      e.waited = 0;
    },
    step(dt, w) {
      // the room the sand takes is built into the passes: after a change of it the bed is poured anew, once the slider rests
      if (!e.core || e.core.n !== echoCount(w.count)) e.fresh(w);
      else if (e.core.fill !== fillOf(w) && (e.waited += dt) > 0.35) e.fresh(w);
      else if (e.core.fill === fillOf(w)) e.waited = 0;
      // one pool: the plan is made once a frame; a second step in the frame changes nothing more
      let plan = echoPlan(e.pool, e.n, w, BED);
      for (let s = echoSteps(dt); s > 0; s--) {
        e.core.step(echoCtrl(w, e.st, 1 / 60, plan));
        plan = { active0: plan.active, active: plan.active, give: [] };
      }
      e.core.readTop(e.top);
      // a device that cannot keep up gets fewer grains, down to the fewest, and is told
      e.slow = dt > 0.045 ? e.slow + dt : Math.max(0, e.slow - dt);
      if (e.slow > 3 && e.n > ECHO_COUNTS[0]) {
        S.grains = ECHO_COUNTS[ECHO_COUNTS.indexOf(e.n) - 1];
        e.slow = 0;
        e.note = ' Lowered to ' + S.grains.toLocaleString('en') + ' grains to keep up.';
        w.count = S.grains;
        e.fresh(w);
      }
      return topToBed(e.top, BED);
    },
    stir(x, y, z) {
      echoStir(e.st, x, y, z);
    },
    dispose() {
      if (e.core) e.core.dispose();
      e.core = null;
    },
  };
  return e;
}
// its grains drawn the page's way (the same shading, fine grains and skin as the processor's grains), read from its textures
const pGP = prog(...GLSL.gpuGrains),
  vNone = gl.createVertexArray();
function gpuGrainsSetup(P, sub) {
  const c = ENG.core;
  gl.useProgram(P.p);
  gl.bindVertexArray(vNone);
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, c.tex.t);
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, c.vel.t);
  gl.activeTexture(gl.TEXTURE4);
  gl.bindTexture(gl.TEXTURE_2D, c.idTex.t);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(P.u.uPT, 2);
  gl.uniform1i(P.u.uVT, 3);
  gl.uniform1i(P.u.uIT, 4);
  gl.uniform1i(P.u.uTW, c.W);
  gl.uniform1f(P.u.uRad, c.k.r * 1.25);
  gl.uniform1f(P.u.uSwell, Math.cbrt(Math.max(1, vf() / Math.max(0.02, S.vs))) - 1);
  gl.uniform1f(P.u.uSub, sub);
}
