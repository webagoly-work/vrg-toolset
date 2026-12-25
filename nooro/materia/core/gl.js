// Materia: the small WebGL2 engine every form's GPU side runs on (nooro/materia/TECH.md, part 2).
//
// The GPGPU pattern of the Nooro land, for float fields: a field is two RGBA32F textures (ping-pong); a pass is one
// fragment shader drawn over a full-screen triangle into the field's other texture, which then becomes current. The
// grid's neighbour table is one RGBA32I texture (core/grid.js), so a pass reads its neighbours exactly as the CPU
// reference does, on any gluing. Needs WebGL2 + EXT_color_buffer_float (Baseline, widely available since 2021).
//
//   const E = MateriaGL.create(canvas);                // { gl } or throws with a readable reason
//   const g = MateriaGrid.create(256, 256, 'klein');
//   const nb = E.nbTexture(g);
//   const u = E.field(g.w, g.h, rgbaFloat32);          // ping-pong pair
//   const P = E.program(`...GLSL body with main()...`); // grid.GLSL is prepended
//   E.pass(P, u, { uSrc: u, uNb: nb, uSize: [g.w, g.h], uDt: 0.1 });  // a field as a uniform = its current texture
//   const data = E.read(u);                            // Float32Array, RGBA per cell
//
// UMD: window.MateriaGL. Browser only (Node runs the CPU references). Our own code; the shape of the loop follows
// gpu-io (A. Ghassaei, MIT), as the land does; no code taken.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MateriaGL = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const HEADER = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp isampler2D;\nprecision highp sampler2D;\n';
  const VERT = HEADER + 'out vec2 vUv;\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }';

  function create(canvas, opts) {
    const gl = canvas.getContext('webgl2', Object.assign({ antialias: false, preserveDrawingBuffer: true }, opts || {}));
    if (!gl) throw new Error('Ez a böngésző nem ad WebGL2-t. (This browser has no WebGL2.)');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Nincs EXT_color_buffer_float: a lebegőpontos mezők nem írhatók. (No float render targets.)');
    gl.getExtension('OES_texture_float_linear');
    const vao = gl.createVertexArray();
    const grid = (typeof self !== 'undefined' && self.MateriaGrid) ? self.MateriaGrid.GLSL : '';

    function shader(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        const lines = src.split('\n').map((l, k) => (k + 1) + ': ' + l).join('\n');
        throw new Error('shader: ' + log + '\n' + lines);
      }
      return s;
    }
    // a program from a fragment body. opts.grid = false leaves the grid helpers out; opts.vert = a custom vertex shader.
    function program(frag, o) {
      o = o || {};
      const fs = HEADER + (o.grid === false ? '' : grid + '\n') + frag;
      const p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, o.vert ? HEADER + o.vert : VERT));
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
      const uniforms = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let k = 0; k < n; k++) {
        const a = gl.getActiveUniform(p, k), name = a.name.replace(/\[0\]$/, '');
        uniforms[name] = { loc: gl.getUniformLocation(p, a.name), type: a.type, size: a.size };
      }
      return { p, uniforms };
    }

    function tex(w, h, internal, format, type, data, filter) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data || null);
      const f = filter || gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    function fbo(t) {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer incomplete: 0x' + st.toString(16));
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return f;
    }

    // a float field: two RGBA32F textures, data = Float32Array(w*h*4) or null
    function field(w, h, data) {
      const t = [tex(w, h, gl.RGBA32F, gl.RGBA, gl.FLOAT, data), tex(w, h, gl.RGBA32F, gl.RGBA, gl.FLOAT, data)];
      return { kind: 'field', w, h, tex: t, fb: [fbo(t[0]), fbo(t[1])], cur: 0 };
    }
    // new data into a field (both textures) or a still texture
    function upload(f, data) {
      for (const t of (f.kind === 'field' ? f.tex : [f.tex])) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, f.w, f.h, gl.RGBA, gl.FLOAT, data); }
    }
    // the neighbour table as an RGBA32I texture
    function nbTexture(g) {
      return { kind: 'itex', w: g.w, h: g.h, tex: tex(g.w, g.h, gl.RGBA32I, gl.RGBA_INTEGER, gl.INT, g.nb) };
    }
    // a still texture (e.g. a magnet map): RGBA32F, optionally linear-filtered
    function still(w, h, data, linear) {
      return { kind: 'still', w, h, tex: tex(w, h, gl.RGBA32F, gl.RGBA, gl.FLOAT, data, linear ? gl.LINEAR : gl.NEAREST) };
    }

    function bindUniforms(P, u) {
      let unit = 0;
      for (const name in u) {
        const d = P.uniforms[name];
        if (!d) continue;                                     // unused uniforms are optimised away; ignore them
        const v = u[name];
        if (v && typeof v === 'object' && v.kind) {           // a field / table / still texture
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, v.kind === 'field' ? v.tex[v.cur] : v.tex);
          gl.uniform1i(d.loc, unit++);
          continue;
        }
        switch (d.type) {
          case gl.FLOAT: d.size > 1 ? gl.uniform1fv(d.loc, v) : gl.uniform1f(d.loc, v); break;
          case gl.FLOAT_VEC2: gl.uniform2fv(d.loc, v); break;
          case gl.FLOAT_VEC3: gl.uniform3fv(d.loc, v); break;
          case gl.FLOAT_VEC4: gl.uniform4fv(d.loc, v); break;
          case gl.INT: case gl.BOOL: d.size > 1 ? gl.uniform1iv(d.loc, v) : gl.uniform1i(d.loc, v); break;
          case gl.INT_VEC2: gl.uniform2iv(d.loc, v); break;
          case gl.INT_VEC4: gl.uniform4iv(d.loc, v); break;
          case gl.FLOAT_MAT4: gl.uniformMatrix4fv(d.loc, false, v); break;
          case gl.FLOAT_MAT3: gl.uniformMatrix3fv(d.loc, false, v); break;
          default: throw new Error('uniform ' + name + ': unsupported type 0x' + d.type.toString(16));
        }
      }
    }

    // one pass: draw P into the other texture of `out`, then swap. A field that is both read and written is read at
    // its current texture (bound before the swap), so in-place updates are safe.
    function pass(P, out, u) {
      gl.useProgram(P.p);
      bindUniforms(P, u || {});
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb[1 - out.cur]);
      gl.viewport(0, 0, out.w, out.h);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      out.cur = 1 - out.cur;
    }
    // draw P full-screen on the canvas (a 2D view); vp = [x, y, w, h] limits it to a viewport
    function show(P, u, vp) {
      gl.useProgram(P.p);
      bindUniforms(P, u || {});
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (vp) gl.viewport(vp[0], vp[1], vp[2], vp[3]);
      else gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // the field's current texture back to the CPU: Float32Array(w*h*4)
    function read(f) {
      const out = new Float32Array(f.w * f.h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb[f.cur]);
      gl.readPixels(0, 0, f.w, f.h, gl.RGBA, gl.FLOAT, out);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return out;
    }
    function resize(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }

    return { gl, canvas, program, field, upload, nbTexture, still, pass, show, read, resize, bindUniforms, HEADER, VERT };
  }

  // RGBA packing helpers for the CPU side
  function packR(src, n) { const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) o[i * 4] = src[i]; return o; }
  function unpackR(rgba, n, ch) { ch = ch || 0; const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = rgba[i * 4 + ch]; return o; }

  return { create, packR, unpackR };
});
