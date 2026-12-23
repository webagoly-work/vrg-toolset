// ---------------------------------------------------------------- the loop
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
  lastT = now;
  T += dt;
  const w = cv.clientWidth,
    hh = cv.clientHeight,
    dpr = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(hh * dpr);
  }
  if (!w || !hh) return;
  // state: a set change, or the slow change by itself (rest as sand, turn, rest as fluid, settle)
  if (anim) {
    anim.t += dt;
    const k = sm(0, 1, anim.t / anim.d);
    S.L = anim.from + (anim.to - anim.from) * k;
    if (anim.t >= anim.d) anim = null;
  } else if (S.auto) {
    autoT = (autoT + dt / (RM ? 48 : 30)) % 1;
    S.L = sm(0.15, 0.4, autoT) * (1 - sm(0.7, 0.95, autoT));
  }
  $('level').value = Math.round(S.L * 100);
  // the hand's set moves: a swirl walks the tilt round in a circle, a shake rattles the cube sideways
  swirlT += dt;
  shakeT += dt;
  const se = swirlT < 4.2 ? sm(0, 0.6, swirlT) * (1 - sm(3.4, 4.2, swirlT)) : 0,
    ph = swirlT * (RM ? 3 : 5.2);
  ovA = 0.2 * se * Math.cos(ph);
  ovB = 0.2 * se * Math.sin(ph);
  shakeE = shakeT < 1.6 ? sm(0, 0.15, shakeT) * (1 - sm(0.9, 1.6, shakeT)) : 0;
  const sx = shakeE * Math.sin(shakeT * 38) * (RM ? 0.5 : 1);
  const R = rot(),
    gx = -R[3],
    gd = Math.max(0.35, R[4]),
    gz = -R[5];
  // swirl: how fast the downhill direction turns sets the bed turning; sand stops it soon, fluid keeps it
  const l2 = gx * gx + gz * gz,
    wd = l2 > 1e-5 ? ((pgx * gz - pgz * gx) / dt / (l2 + 0.02)) * Math.min(1, Math.sqrt(l2) * 4) : 0;
  pgx = gx;
  pgz = gz;
  swirlW += (Math.max(-6, Math.min(6, wd)) * 0.5 * (0.15 + 0.85 * lqMean) - swirlW * (4 - 3.4 * lqMean)) * dt;
  swAcc += swirlW * dt;
  drift += dt * 0.05 * (1 + 3 * Math.abs(swirlW));
  if (S.engine === 'grains') stepSand(dt, gx + sx * 2.2, gz, gd);
  else for (let s = 0; s < SUB; s++) stepBed(gx + sx * 2.2, gz, gd);
  const energy = Math.min(1, Math.abs(swirlW) * 0.7 + shakeE);
  if (energy > 0.25 && E.alive && S.cube) ((life.attended = Date.now()), (life.skip = 0), ($('skip').value = 0));
  stepMorph(MO, dt, { mood: E.mood, slow: RM });
  const beat = MO.beat,
    hm = HMAX * (S.vs + (vf() - S.vs) * lqMean);
  const mote = stepEntity(dt, energy, beat, hm);
  lastMote = [mote[0], mote[1], mote[2], Math.max(0.05, EN.push * 0.6)];
  for (let c = 0; c < NC; c++) {
    tex[c * 4] = h[c];
    tex[c * 4 + 1] = act[c];
    tex[c * 4 + 2] = lq[c];
  }
  gl.bindTexture(gl.TEXTURE_2D, tx);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, G, G, 0, gl.RGBA, gl.FLOAT, tex);
  // draw
  const asp = w / hh,
    k = camera(),
    view = new Float32Array([
      k.r[0],
      k.u[0],
      -k.f[0],
      0,
      k.r[1],
      k.u[1],
      -k.f[1],
      0,
      k.r[2],
      k.u[2],
      -k.f[2],
      0,
      -(k.r[0] * k.C[0] + k.r[1] * k.C[1] + k.r[2] * k.C[2]),
      -(k.u[0] * k.C[0] + k.u[1] * k.C[1] + k.u[2] * k.C[2]),
      k.f[0] * k.C[0] + k.f[1] * k.C[1] + k.f[2] * k.C[2],
      1,
    ]);
  const fov = asp < 0.8 ? 0.6 * (0.8 / asp) ** 0.6 : 0.6,
    VP = mul(persp(Math.min(1.25, fov), asp, 0.5, 40), view),
    M = new Float32Array([R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, sx * 0.05, 0, 0, 1]),
    I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const px = cv.height / (2 * Math.tan(Math.min(1.25, fov) / 2));
  gl.viewport(0, 0, cv.width, cv.height);
  gl.disable(gl.BLEND);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.clearColor(0.012, 0.04, 0.055, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(pR.p);
  gl.depthMask(false);
  gl.bindVertexArray(vRoom);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.depthMask(true);
  gl.useProgram(pB.p);
  gl.uniformMatrix4fv(pB.u.uVP, false, VP);
  gl.uniformMatrix4fv(pB.u.uM, false, I);
  gl.uniform3fv(pB.u.uCam, k.C);
  gl.uniform1f(pB.u.uKind, 1);
  gl.bindVertexArray(vSlab);
  gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
  gl.useProgram(pG.p);
  gl.uniformMatrix4fv(pG.u.uVP, false, VP);
  gl.uniformMatrix4fv(pG.u.uM, false, M);
  gl.uniform1i(pG.u.uTex, 0);
  gl.uniform1f(pG.u.uG, G);
  gl.uniform1f(pG.u.uT, T);
  gl.uniform1f(pG.u.uSw, swAcc);
  gl.uniform1f(pG.u.uDrift, drift);
  gl.uniform4f(pG.u.uMs, MQ.size, MQ.spread, MQ.clump, MQ.terrace);
  gl.uniform1f(pG.u.uDust, MQ.dust);
  gl.uniform3fv(pG.u.uColS, MQ.tint);
  gl.uniform3fv(pG.u.uColF, MQ.tintF);
  gl.uniform1f(pG.u.uPres, EN.push);
  gl.uniform1f(pG.u.uPx, px);
  gl.uniform1f(pG.u.uSize, S.grains > 40000 ? 0.026 : S.grains > 20000 ? 0.032 : 0.04);
  gl.uniform3fv(pG.u.uMote, mote);
  // the bed's grains; under a full skin the loose ones can be hidden (they still take their place in depth)
  {
    const sk = S.skin,
      hide = sk.amt > 0.9 && sk.hide;
    gl.uniform1f(pG.u.uSplat, 0);
    gl.uniform1f(pG.u.uGrow, 0);
    if (hide) gl.colorMask(false, false, false, false);
    gl.bindVertexArray(vGr);
    if (S.cube && S.engine !== 'grains') gl.drawArrays(gl.POINTS, 0, nGr);
    if (S.cube && S.engine === 'grains') drawGrains(VP, M, px);
    if (hide) gl.colorMask(true, true, true, true);
    if (S.cube && sk.amt > 0.01) drawSkin(px, sk);
  }
  gl.useProgram(pE.p);
  gl.uniformMatrix4fv(pE.u.uVP, false, VP);
  gl.uniformMatrix4fv(pE.u.uM, false, M);
  gl.uniform1f(pE.u.uPx, px);
  gl.uniform1f(pE.u.uSize, S.body > 10000 ? 0.014 : S.body > 5000 ? 0.018 : 0.023);
  gl.uniform1f(pE.u.uT, T);
  gl.uniform1f(pE.u.uWhite, EN.white);
  gl.uniform1f(pE.u.uDark, EN.dark || 0);
  gl.uniform1f(pE.u.uBeat, beat * (E.alive ? 1 : 0));
  gl.uniform1f(pE.u.uHalo, 0);
  gl.uniform1f(pE.u.uK, GW.K);
  gl.uniform1f(pE.u.uOrg, GW.org ? 1 : 0);
  gl.uniform1f(pE.u.uMem, GW.mem);
  gl.uniform1fv(pE.u['uFire[0]'], GW.fire);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.bindVertexArray(vEnt);
  gl.bindBuffer(gl.ARRAY_BUFFER, bPl);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, eP);
  gl.bindBuffer(gl.ARRAY_BUFFER, bEnt);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, eD);
  gl.uniform1f(pE.u.uFree, S.shell.free);
  gl.uniform1f(pE.u.uShell, 0);
  gl.uniform1f(pE.u.uSplatE, 0);
  gl.uniform1f(pE.u.uGrowE, 0);
  // its shell first (the grains under each patch, smudged, blurred and kept where dense), then its grains over it
  if (PL.n > 0) {
    const sh = S.shell;
    drawSkin(
      px,
      { amt: 1, fuse: sh.fuse, smooth: sh.smooth, edge: sh.edge, gloss: sh.gloss, deep: 0.75, tint: [0.78, 0.97, 1.08] },
      (wt, grow) => {
        gl.useProgram(pE.p);
        gl.bindVertexArray(vEnt);
        gl.uniform1f(pE.u.uPx, px * 0.5);
        gl.uniform1f(pE.u.uShell, 1);
        gl.uniform1f(pE.u.uSplatE, wt);
        gl.uniform1f(pE.u.uGrowE, 1.2 + grow);
        gl.drawArrays(gl.POINTS, 0, eN);
      },
      [(EN.sx * cv.width) / w, cv.height - (EN.sy * cv.height) / hh, Math.min(cv.height * 0.6, (px * 1.7) / Math.max(2, dist - 1.2))],
    );
    gl.useProgram(pE.p);
    gl.bindVertexArray(vEnt);
    gl.uniform1f(pE.u.uPx, px);
    gl.uniform1f(pE.u.uShell, 0);
    gl.uniform1f(pE.u.uSplatE, 0);
    gl.uniform1f(pE.u.uGrowE, 0);
  }
  gl.drawArrays(gl.POINTS, 0, eN);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.depthMask(false);
  gl.uniform1f(pE.u.uHalo, 1);
  gl.drawArrays(gl.POINTS, 0, eN);
  {
    const MV = mul(VP, M),
      cx = MV[0] * mote[0] + MV[4] * mote[1] + MV[8] * mote[2] + MV[12],
      cy = MV[1] * mote[0] + MV[5] * mote[1] + MV[9] * mote[2] + MV[13],
      cw = MV[3] * mote[0] + MV[7] * mote[1] + MV[11] * mote[2] + MV[15];
    EN.sx = ((cx / cw) * 0.5 + 0.5) * w;
    EN.sy = (1 - ((cy / cw) * 0.5 + 0.5)) * hh;
  }
  gl.enable(gl.BLEND);
  gl.depthMask(false);
  {
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(pM.p);
    gl.uniformMatrix4fv(pM.u.uVP, false, VP);
    gl.uniformMatrix4fv(pM.u.uM, false, M);
    gl.uniform3fv(pM.u.uMote, mote);
    gl.uniform1f(pM.u.uPx, px);
    gl.uniform1f(pM.u.uR, 0.22 + 0.08 * beat * (E.alive ? 1 : 0) + 0.25 * E.pres);
    gl.uniform1f(pM.u.uI, EN.glow);
    gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.POINTS, 0, 1);
    gl.enable(gl.DEPTH_TEST);
  }
  if (S.cube) {
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pW.p);
    gl.uniformMatrix4fv(pW.u.uVP, false, VP);
    gl.uniformMatrix4fv(pW.u.uM, false, M);
    gl.uniform3fv(pW.u.uCam, k.C);
    gl.uniform1i(pW.u.uTex, 0);
    gl.uniform1f(pW.u.uG, G);
    gl.bindVertexArray(vWat);
    gl.drawElements(gl.TRIANGLES, wi.length, gl.UNSIGNED_SHORT, 0);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(pB.p);
    gl.uniformMatrix4fv(pB.u.uM, false, M);
    gl.uniform1f(pB.u.uKind, 0);
    gl.bindVertexArray(vCube);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
    gl.useProgram(pL.p);
    gl.uniformMatrix4fv(pL.u.uVP, false, VP);
    gl.uniformMatrix4fv(pL.u.uM, false, M);
    gl.uniform4f(pL.u.uC, 0.42, 0.62, 0.7, 1);
    gl.bindVertexArray(vEdge);
    gl.drawArrays(gl.LINES, 0, 24);
    gl.useProgram(pB.p);
    gl.bindVertexArray(vCube);
    gl.cullFace(gl.BACK);
    gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.CULL_FACE);
  }
  // readout
  if ((frame.n = (frame.n || 0) + 1) % 10 === 0) {
    const st =
      lqMean < 0.04
        ? 'Sand'
        : lqMean > 0.96
          ? 'Fluid'
          : (anim ? anim.to > S.L : S.auto ? autoT < 0.5 : S.L > 0.5)
            ? 'Turning to fluid'
            : 'Settling to sand';
    let v = 0;
    for (let c = 0; c < NC; c++) v += h[c];
    const f = E.fade,
      stg = f < 0.2 && (isIncorp(E.form) || E.ghost > 0.5) ? 'Incorporeal' : stageOf(f),
      q = E.st || {};
    const doing =
      (E.rollT > 0
        ? 'rolling right round'
        : E.arms && AR.busy && !MD.doing && E.since >= 1.4
          ? (AR.busy > 1 ? AR.busy + ' arms' : 'one arm') + ' reaching out by ' + (AR.busy > 1 ? 'themselves' : 'itself')
          : JS.doing && E.play <= 0 && E.since >= 1.4
            ? JS.doing
            : MD.doing && E.play <= 0 && E.since >= 1.4
            ? MD.doing
            : E.play > 0
              ? 'playing'
              : E.mood === 'tired' || S.rest
                ? 'resting'
                : E.mood === 'lonely'
                  ? 'waiting near you'
                  : E.since < 1.4
                    ? 'changing form'
                    : q.hang
                      ? E.dwell < 1.3 && E.age > 1
                        ? 'hanging, thinking'
                        : 'lowering itself on a strand'
                      : q.inv
                        ? 'crawling on the ceiling'
                        : q.float
                          ? 'resting on the surface'
                          : DOING[E.form]) + (E.ghost > 0.5 && E.since >= 1.4 ? ', as a blob of light' : '');
    $('read').innerHTML =
      (E.alive
        ? '<b>' +
          NAMES[E.form] +
          '</b>, ' +
          doing +
          ' (' +
          MOOD[E.mood || 'content'] +
          '). ' +
          tierOf(GW.lv) +
          ', step ' +
          GW.lv +
          '. ' +
          stg +
          ', ' +
          S.limbs +
          ' limbs' +
          ' as ' +
          (USES[E.form] || LIMB[S.limbMode][1]) +
          ', ' +
          GW.active.toLocaleString('en') +
          ' grains.'
        : '<b>Asleep' +
          (S.cube ? ' in the sand' : '') +
          '.</b> ' +
          (S.cube ? 'Swirl or shake the cube, or tap the light' : 'Tap the light') +
          ' to wake it' +
          (E.pres > 0.02 ? ': ' + Math.round(E.pres * 100) + '%.' : '.')) +
      (S.cube ? ' Cube: ' + st.toLowerCase() + ', ' + Math.round((v / NC / HMAX) * 100) + '% full.' : '');
    $('oLevel').textContent = S.L < 0.02 ? 'sand' : S.L > 0.98 ? 'fluid' : Math.round(S.L * 100) + '%';
    $('oSkip').textContent = Math.round(E.fade * 140) / 10 + ' d';
    syncNeeds();
    if (awayMsg) {
      $('away').hidden = T > 16;
      $('away').textContent = awayMsg;
    }
    if (frame.n % 300 === 0) saveLife();
  }
}
makeGrains(S.grains);
makeEntity(S.body);
freshBed();
syncUI();
window.__cube = {
      MO,
      AN,
      JS,
      HAND,
      // where each limb is rooted now, in the body's own units
      limbRootsNow: () => Array.from({ length: S.limbs }, (_, j) => [LA[j * 3], LA[j * 3 + 1], LA[j * 3 + 2]]),
  PL,
  SKN,
  get grains() {
    return GS;
  },
  get MAT() {
    return MAT;
  },
  get MQ() {
    return MQ;
  },
  setMatter,
  act,
  S,
  h,
  E,
  life,
  EN,
  GW,
  MD,
  get field() {
    return FLD;
  },
  get bones() {
    return WS;
  },
  doCare,
  get pres() {
    return pres;
  },
  set pres(v) {
    pres = v;
  },
  get lqMean() {
    return lqMean;
  },
  freshBed,
  go,
};
requestAnimationFrame(frame);
  }
}
