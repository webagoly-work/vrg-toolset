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
  {
    const o = turnStep({ L: S.L, anim, auto: S.auto, autoT }, dt, RM);
    S.L = o.L;
    anim = o.anim;
    autoT = o.autoT;
  }
  $('level').value = Math.round(S.L * 100);
  // the hand's set moves: a swirl walks the tilt round in a circle, a shake rattles the cube sideways
  swirlT += dt;
  shakeT += dt;
  const mv = setMoves(swirlT, shakeT, RM),
    sx = mv.sx;
  ovA = mv.ovA;
  ovB = mv.ovB;
  shakeE = mv.shakeE;
  const R = rot(),
    [gx, gd, gz] = pullOf(R);
  // swirl: how fast the downhill direction turns sets the bed turning; sand stops it soon, fluid keeps it
  swirlW = swirlStep(swirlW, pgx, pgz, gx, gz, dt, lqMean);
  pgx = gx;
  pgz = gz;
  swAcc += swirlW * dt;
  drift += dt * 0.05 * (1 + 3 * Math.abs(swirlW));
  // the cube's side and the creature's side: each is stepped only in a view that shows it
  if (S.cube) stepWorld(dt, gx, gd, gz, sx);
  const energy = energyOf(swirlW, shakeE);
  if (energy > 0.25 && E.alive && S.cube) ((life.attended = Date.now()), (life.skip = 0), ($('skip').value = 0));
  const hm = bedTop(S.vs, vf(), lqMean);
  let mote = frame.mote || [0, 9, 0];
  if (S.pet) {
    mote = frame.mote = stepEntity(dt, energy, hm);
    lastMote = [mote[0], mote[1], mote[2], Math.max(0.05, EN.push * 0.6)];
  } else {
    lastMote = null;
    EN.push = 0;
    mote = [0, 9, 0];
  }
  const beat = MO.beat;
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
    view = viewOf(k);
  const fov = fovOf(asp),
    VP = mul(persp(fov, asp, 0.5, 40), view),
    M = new Float32Array([R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, sx * 0.05, 0, 0, 1]),
    I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const px = cv.height / (2 * Math.tan(fov / 2));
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
    if (S.cube && ENG.kind === 'bed') gl.drawArrays(gl.POINTS, 0, nGr);
    if (S.cube && ENG.kind !== 'bed') drawGrains(VP, M, px);
    if (hide) gl.colorMask(true, true, true, true);
    if (S.cube && sk.amt > 0.01) drawSkin(px, sk);
  }
  if (S.pet) {
  gl.useProgram(pE.p);
  gl.uniformMatrix4fv(pE.u.uVP, false, VP);
  gl.uniformMatrix4fv(pE.u.uM, false, M);
  gl.uniform1f(pE.u.uPx, px);
  gl.uniform1f(pE.u.uSize, S.body > 10000 ? 0.014 : S.body > 5000 ? 0.018 : 0.023);
  gl.uniform1f(pE.u.uT, T);
  // a grain off the body is sand again: it takes the bed's colour as it is now
  gl.uniform3f(
    pE.u.uSand,
    MQ.tint[0] + (MQ.tintF[0] - MQ.tint[0]) * lqMean,
    MQ.tint[1] + (MQ.tintF[1] - MQ.tint[1]) * lqMean,
    MQ.tint[2] + (MQ.tintF[2] - MQ.tint[2]) * lqMean,
  );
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
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, C.eP);
  gl.bindBuffer(gl.ARRAY_BUFFER, bEnt);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, C.eD);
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
        gl.drawArrays(gl.POINTS, 0, C.n);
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
  gl.drawArrays(gl.POINTS, 0, C.n);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.depthMask(false);
  gl.uniform1f(pE.u.uHalo, 1);
  gl.drawArrays(gl.POINTS, 0, C.n);
  {
    const at = project(mul(VP, M), mote, w, hh);
    EN.sx = at[0];
    EN.sy = at[1];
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
  } else {
    gl.enable(gl.BLEND);
    gl.depthMask(false);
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
    const st = cubeState(lqMean, anim ? anim.to > S.L : S.auto ? autoT < 0.5 : S.L > 0.5);
    let v = 0;
    for (let c = 0; c < NC; c++) v += h[c];
    $('read').innerHTML = S.pet ? readout({ E, AR, MD, JS, S, GW, state: st, full: v / NC / HMAX }) : cubeOnlyText(st, v / NC / HMAX);
    if (engNote && !$('engSays').textContent.includes(engNote)) syncEngine();
    $('poolSays').textContent = poolText(poolNow(), S.view);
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
  get PF() {
    return C.PF;
  },
  SKN,
  get grains() {
    return ENG && ENG.Gs;
  },
  get ENG() {
    return ENG;
  },
  get lqMean() {
    return lqMean;
  },
  get pool() {
    return poolNow();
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
    return C.FLD;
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
