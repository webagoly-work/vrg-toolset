// ---- the stage (seam S7', fork A "Own page"): it compiles a look's program text, holds a cloud's columns in buffers,
// and draws them inside the glass. Everything it decides by arithmetic is in camera.js; this is the WebGL only.
const GLASS = { lo: [-1.3, -1.3, -1.3], hi: [1.3, 1.3, 1.3] };
function stageProgram(vs, fs) {
  const sh = (type, text) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('program: ' + gl.getProgramInfoLog(p));
  return p;
}
// a value from a look's uniforms(): a matrix, three or four numbers, or one
function stageSet(prog, name, v) {
  const at = gl.getUniformLocation(prog, name);
  if (at === null) return;
  if (typeof v === 'number') gl.uniform1f(at, v);
  else if (v.length === 16) gl.uniformMatrix4fv(at, false, v);
  else if (v.length === 3) gl.uniform3fv(at, v);
  else gl.uniform4fv(at, v);
}
function newPageStage() {
  const glassProg = stageProgram(GLASS_GLSL.vs, GLASS_GLSL.fs),
    glassVao = gl.createVertexArray(),
    glassBuf = gl.createBuffer();
  gl.bindVertexArray(glassVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, glassBuf);
  gl.bufferData(gl.ARRAY_BUFFER, glassLines(GLASS.lo, GLASS.hi), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(gl.getAttribLocation(glassProg, 'aP'));
  gl.vertexAttribPointer(gl.getAttribLocation(glassProg, 'aP'), 3, gl.FLOAT, false, 0, 0);
  const st = {
    kind: 'page',
    cam: { yaw: 0.6, pitch: 0.25, dist: 6 },
    look: newLook('sprites'),
    cloud: null,
    w: 1,
    h: 1,
    progs: {},
    vao: gl.createVertexArray(),
    bufs: {},
    cap: 0,
    env: null,
    mount() {
      st.resize();
      return st;
    },
    resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1),
        w = Math.max(1, Math.round(canvas.clientWidth * dpr)),
        h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      st.w = w;
      st.h = h;
      st.cam.dist = Math.max(st.cam.dist, 0.5);
    },
    setCamera(cam) {
      st.cam = { ...st.cam, ...cam };
    },
    setLook(look) {
      const bad = checkLook(look);
      if (bad) throw new Error('look: ' + bad);
      st.look = look;
    },
    // a cloud to draw. The columns the look feeds are copied to the card; a cloud of the same count only refills them.
    setCloud(cloud) {
      const kind = LOOKS[st.look.kind],
        prog = (st.progs[kind.kind] = st.progs[kind.kind] || stageProgram(kind.glsl.vs, kind.glsl.fs)),
        grow = cloud.n > st.cap;
      gl.bindVertexArray(st.vao);
      for (const [attr, name] of Object.entries(kind.attributes)) {
        const col = columnOf(cloud, name);
        if (!st.bufs[attr]) st.bufs[attr] = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, st.bufs[attr]);
        if (grow) gl.bufferData(gl.ARRAY_BUFFER, col.data, gl.DYNAMIC_DRAW);
        else gl.bufferSubData(gl.ARRAY_BUFFER, 0, col.data);
        const at = gl.getAttribLocation(prog, attr);
        if (at >= 0) {
          gl.enableVertexAttribArray(at);
          gl.vertexAttribPointer(at, col.size, gl.FLOAT, false, 0, 0);
        }
      }
      if (grow) st.cap = cloud.n;
      st.cloud = cloud;
    },
    envOf(t) {
      const { vp, near, far } = cameraVP(st.cam, st.w / st.h, 2.6);
      return (st.env = { vp, px: pixelScale(st.h), t, near, far });
    },
    draw(t) {
      const kind = LOOKS[st.look.kind],
        p = lookParams(st.look),
        env = st.envOf(t),
        glow = kind.blend(p) === 'add';
      gl.viewport(0, 0, st.w, st.h);
      gl.clearColor(p.background[0], p.background[1], p.background[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (st.cloud && st.cloud.n) {
        const prog = st.progs[kind.kind];
        gl.useProgram(prog);
        for (const [name, v] of Object.entries(kind.uniforms(p, env))) stageSet(prog, name, v);
        gl.bindVertexArray(st.vao);
        if (glow) {
          gl.disable(gl.DEPTH_TEST);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE);
        } else {
          gl.enable(gl.DEPTH_TEST);
          gl.disable(gl.BLEND);
        }
        gl.drawArrays(gl.POINTS, 0, st.cloud.n);
      }
      gl.useProgram(glassProg);
      for (const [name, v] of Object.entries(GLASS_GLSL.uniforms(env, [0.12, 0.2, 0.27, 1]))) stageSet(glassProg, name, v);
      gl.bindVertexArray(glassVao);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArrays(gl.LINES, 0, 24);
      gl.disable(gl.BLEND);
    },
    // the point under a place on the page (CSS pixels from the canvas's top left), or -1
    pick(x, y) {
      if (!st.cloud) return -1;
      const k = st.w / canvas.clientWidth,
        env = st.env || st.envOf(0);
      return pickPoint(st.cloud, env.vp, st.w, st.h, x * k, y * k, { px: env.px, size: lookParams(st.look).size, slack: 4 * k });
    },
    dispose() {
      for (const b of Object.values(st.bufs)) gl.deleteBuffer(b);
      for (const p of Object.values(st.progs)) gl.deleteProgram(p);
      gl.deleteBuffer(glassBuf);
      gl.deleteProgram(glassProg);
      st.bufs = {};
      st.progs = {};
      st.cloud = null;
      st.cap = 0;
    },
  };
  return st;
}
