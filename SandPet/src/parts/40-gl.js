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
const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
const persp = (fy, asp, n, f) => {
  const t = 1 / Math.tan(fy / 2);
  return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
};
const norm = (v) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const SMP = `uniform sampler2D uTex;uniform float uG;
vec4 smp(vec2 uv){vec2 f=clamp(uv,0.,1.)*(uG-1.);ivec2 i=min(ivec2(floor(f)),ivec2(int(uG)-2));vec2 t=f-vec2(i);
 vec4 a=texelFetch(uTex,i,0),b=texelFetch(uTex,i+ivec2(1,0),0),c=texelFetch(uTex,i+ivec2(0,1),0),d=texelFetch(uTex,i+ivec2(1,1),0);return mix(mix(a,b,t.x),mix(c,d,t.x),t.y);}
vec3 hue(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}`;
// grains: each keeps its place in the bed (aS.xy), its depth in the column (aS.z) and a seed (aS.w); none is added or dropped
const pG = prog(
  `uniform mat4 uVP,uM;uniform float uT,uSw,uDrift,uPres,uPx,uSize,uDust,uGrow;uniform vec3 uMote,uColS,uColF;uniform vec4 uMs;` +
    SMP +
    `
in vec4 aS;out vec3 vC;
void main(){
 vec2 p=aS.xy*2.-1.;float th=uSw*pow(max(0.,1.-dot(p,p)),2.),c=cos(th),s=sin(th);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
 vec2 uv=p*.5+.5;vec4 d=smp(uv);float lq=d.b,e=.02;
 // clods: dry grains are drawn in toward the middle of their clod (uMs: size, mixed sizes, clumps, terraces)
 vec2 cl=(floor(p*8.+.5)+.3*vec2(sin(floor(p.y*8.+.5)*3.1),cos(floor(p.x*8.+.5)*2.3)))/8.;p=mix(p,cl+(p-cl)*.4,uMs.z*(1.-lq));uv=p*.5+.5;d=smp(uv);
 float h=d.r,ac=d.g;h=mix(h,floor(h*14.+.5)/14.,uMs.w*(1.-lq));
 float hx=smp(uv+vec2(e,0.)).r-h,hz=smp(uv+vec2(0.,e)).r-h,sd=fract(aS.w*57.31);
 float ww=abs(fract((aS.z+uDrift*(sd-.5)*lq)*.5)*2.-1.);
 vec3 P=vec3(p.x,-1.+h*pow(ww,.8),p.y);P.y+=uDust*ac*(1.-lq)*sd*sd*.5*smoothstep(.6,1.,ww);
 P.xz+=lq*.035*vec2(sin(uT*.9+aS.w*40.+P.y*5.),cos(uT*.8+aS.w*31.+p.x*5.));P.y+=lq*.02*sin(uT*1.3+aS.w*77.);
 P.xz=clamp(P.xz,-.97,.97);P.y=clamp(P.y,-.975,.975);
 vec3 n=normalize(vec3(-hx/(2.*e),1.,-hz/(2.*e)));float top=smoothstep(.7,1.,ww);
 float lam=mix(.5,.3+.8*max(0.,dot(n,normalize(vec3(.4,.8,.45)))),top)*mix(.45,1.,ww);lam=mix(lam,.8,lq*.6);
 vec3 col=mix(uColS*(1.-.25*uMs.y*(sd-.5)),hue(fract(aS.w*.7+uT*.05))*1.2,min(1.,ac*1.4)*(1.-.5*lq));
 float film=sin(p.x*4.+uT*.5)*cos(p.y*3.6-uT*.4)+P.y*.8;
 col=mix(col,mix(uColF,hue(fract(film*.35+.55)),.55),lq)*lam;
 vec3 dd=P-uMote;float dl=length(dd);P+=dd/max(dl,.001)*max(0.,uPres-dl)*.9;
 vC=col;gl_Position=uVP*uM*vec4(P,1.);gl_PointSize=max(1.5,uPx*uSize*uMs.x*(1.+uMs.y*(sd*1.6-.8))*(1.-.45*lq)*(1.+uGrow)/gl_Position.w);}`,
  `uniform float uSplat;in vec3 vC;out vec4 O;void main(){vec2 q=gl_PointCoord-.5;float r=length(q);if(r>.5)discard;if(uSplat>0.){float w=exp(-r*r*16.)*uSplat;O=vec4(vC*w,w);return;}O=vec4(vC*(1.05-.9*r),1.);}`,
);
// real grains: one point per ball, at its true size, shaded as a ball (aP: place and radius, aV: speed)
const pP = prog(
  `uniform mat4 uVP,uM;uniform float uPx,uL,uT,uGrow;uniform vec3 uColS,uColF;uniform vec2 uMs;in vec4 aP;in float aV;out vec3 vC;
vec3 hueP(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
void main(){float sd=fract(float(gl_VertexID)*.61803),sp=min(1.,aV*.7);
 vec3 col=mix(uColS*(1.-.3*uMs.y*(sd-.5)-.12*(fract(sd*7.)-.5)),mix(uColF,vec3(.75,.92,1.),.25*fract(sd*13.)),uL);
 col=mix(col,hueP(fract(sd*.7+uT*.05))*1.15,sp*.55*(1.-.5*uL));vC=col;
 gl_Position=uVP*uM*vec4(aP.xyz,1.);gl_PointSize=max(1.5,uPx*aP.w*2.25*(1.+uGrow)/gl_Position.w);}`,
  `uniform float uSplat;in vec3 vC;out vec4 O;void main(){vec2 q=gl_PointCoord*2.-1.;float r2=dot(q,q);if(r2>1.)discard;if(uSplat>0.){float w=exp(-r2*4.)*uSplat;O=vec4(vC*.85*w,w);return;}vec3 n=vec3(q.x,-q.y,sqrt(1.-r2));float lam=.32+.68*max(0.,dot(n,normalize(vec3(.35,.75,.55))));O=vec4(vC*lam+.25*pow(max(0.,dot(n,normalize(vec3(.2,.6,.78)))),24.),1.);}`,
);
const vPt = gl.createVertexArray(),
  bPt = gl.createBuffer();
let nPt = 0;
function drawGrains(VP, M, px) {
  if (!GS) return;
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
    if (b >= 0) {
      gl.enableVertexAttribArray(b);
      gl.vertexAttribPointer(b, 1, gl.FLOAT, false, 20, 16);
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
  gl.drawArrays(gl.POINTS, 0, GS.n);
}
// the skin over the bed's grains: the grains are drawn once more as soft smudges into a hidden picture at half size, the picture is
// blurred, and only what is dense enough is kept and lit as one smooth surface. Grains that stand alone stay grains (or are hidden).
const FSQ = `out vec2 vU;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vU=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const pBl = prog(
  FSQ,
  `uniform sampler2D uS;uniform vec2 uD;in vec2 vU;out vec4 O;void main(){O=texture(uS,vU)*.227+(texture(uS,vU+uD*1.385)+texture(uS,vU-uD*1.385))*.316+(texture(uS,vU+uD*3.231)+texture(uS,vU-uD*3.231))*.0703;}`,
);
const pSk = prog(
  FSQ,
  `uniform sampler2D uS;uniform vec2 uTx;uniform vec3 uTint;uniform float uThr,uSoft,uGloss,uAmt,uDeep;in vec2 vU;out vec4 O;
float f(vec2 u){return 1.-exp(-texture(uS,u).a*.9);}
void main(){vec4 t=texture(uS,vU);float a=1.-exp(-t.a*.9),e=smoothstep(uThr-uSoft,uThr+uSoft,a);if(e<.004)discard;vec3 col=t.rgb/max(t.a,.001)*uTint;
 float gx=f(vU+vec2(uTx.x*2.,0.))-f(vU-vec2(uTx.x*2.,0.)),gy=f(vU+vec2(0.,uTx.y*2.))-f(vU-vec2(0.,uTx.y*2.));vec3 n=normalize(vec3(-gx*5.,-gy*5.,.6));
 float lam=.5+.5*max(0.,dot(n,normalize(vec3(.35,.7,.6)))),body=smoothstep(uThr,min(1.,uThr+.4),a);
 col*=mix(1.,.72,uDeep*body)*mix(.78,1.,body)*(.55+.6*lam);col+=uGloss*(pow(max(0.,dot(n,normalize(vec3(.25,.55,.8)))),32.)*.9+.18*(1.-body));O=vec4(col,e*uAmt);}`,
);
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
  const real = S.engine === 'grains',
    P = real ? pP : pG;
  if (real && !GS) return;
  gl.useProgram(P.p);
  gl.uniform1f(P.u.uPx, px);
  gl.uniform1f(P.u.uSplat, splat);
  gl.uniform1f(P.u.uGrow, grow);
  if (real) {
    gl.bindVertexArray(vPt);
    gl.drawArrays(gl.POINTS, 0, GS.n);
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
const pW = prog(
  `uniform mat4 uVP,uM;uniform vec3 uCam;` +
    SMP +
    `
in vec2 aP;out float vA;out vec3 vN,vV;
void main(){vec2 uv=aP;vec4 d=smp(uv);float e=1./(uG-1.),hx=smp(uv+vec2(e,0.)).r-smp(uv-vec2(e,0.)).r,hz=smp(uv+vec2(0.,e)).r-smp(uv-vec2(0.,e)).r;
 vec4 w=uM*vec4(uv.x*2.-1.,-1.+d.r,uv.y*2.-1.,1.);vN=mat3(uM)*normalize(vec3(-hx/(4.*e),1.,-hz/(4.*e)));vV=uCam-w.xyz;
 vA=d.b*(1.-smoothstep(1.97,2.,d.r))*smoothstep(.0,.05,d.r);gl_Position=uVP*w;}`,
  `in float vA;in vec3 vN,vV;out vec4 O;void main(){vec3 n=normalize(vN),v=normalize(vV);if(!gl_FrontFacing)n=-n;float f=pow(1.-max(0.,dot(n,v)),3.);
 float sp=pow(max(0.,dot(reflect(-normalize(vec3(.4,.8,.45)),n),v)),40.);O=vec4(mix(vec3(.10,.42,.50),vec3(.65,.92,1.),f)+sp*.8,vA*(.22+.5*f)+sp*vA);}`,
);
// glass, plinth, edges, the ideoform's light, the room
const pB = prog(
  `uniform mat4 uVP,uM;in vec3 aP,aN;out vec3 vN,vW,vL;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vL=aP;vN=mat3(uM)*aN;gl_Position=uVP*w;}`,
  `uniform vec3 uCam;uniform float uKind;in vec3 vN,vW,vL;out vec4 O;
 void main(){vec3 n=normalize(vN),v=normalize(uCam-vW);
  if(uKind<.5){float f=pow(1.-abs(dot(n,v)),3.),st=smoothstep(.06,0.,abs(fract((vL.x+vL.y*.6+vL.z*.3)*.35)-.5)-.05);O=vec4(vec3(.55,.82,1.)*(.035+.42*f+.03*st),1.);}
  else{float r=length(vW.xz),top=step(.5,n.y);vec3 c=vec3(.035,.085,.105)*(.55+.45*max(0.,dot(n,normalize(vec3(.4,.8,.45)))));
   c+=top*vec3(.20,.62,.58)*exp(-r*r*.9)*.55;O=vec4(c,1.);}}`,
);
const pL = prog(`uniform mat4 uVP,uM;in vec3 aP;void main(){gl_Position=uVP*uM*vec4(aP,1.);}`, `uniform vec4 uC;out vec4 O;void main(){O=uC;}`);
const pM = prog(
  `uniform mat4 uVP,uM;uniform vec3 uMote;uniform float uPx,uR;void main(){gl_Position=uVP*uM*vec4(uMote,1.);gl_PointSize=uPx*uR/gl_Position.w;}`,
  `uniform float uI;out vec4 O;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*7.)+.35*exp(-r*r*1.8);a*=1.-smoothstep(.8,1.,r);O=vec4(vec3(.8,.97,1.)*a*uI,1.);}`,
);
const pR = prog(
  `in vec2 aP;out vec2 v;void main(){v=aP;gl_Position=vec4(aP,.999,1.);}`,
  `in vec2 v;out vec4 O;void main(){float r=length(v*vec2(.9,1.)-vec2(0.,-.15));O=vec4(mix(vec3(.035,.115,.14),vec3(.012,.04,.055),smoothstep(0.,1.2,r)),1.);}`,
);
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
