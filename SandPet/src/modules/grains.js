// grains: the bed as real particles. Every grain is a ball that falls, meets its neighbours and the glass, and rolls, slides or
// sticks on them by the matter's friction and cling; with no friction the same balls pour and slosh as a fluid, and thickness
// makes neighbours share their speed. Position-based dynamics (Mueller et al. 2007; friction after Macklin et al. 2014):
// move, push overlapping pairs apart, take the speed from where each grain ended. Stable at slow frames.
// The cube is -1..1 on every axis. Nothing here knows about the page.
export const PHI = 0.64; // how much of a heap is grain and how much the gaps between
export function newGrains(n) {
  return {
    n,
    p: new Float32Array(n * 3),
    q: new Float32Array(n * 3),
    v: new Float32Array(n * 3),
    rb: new Float32Array(n),
    r: new Float32Array(n),
    pi: new Int32Array(n * 16),
    pj: new Int32Array(n * 16),
    np: 0,
    cs: new Int32Array(2),
    ord: new Int32Array(n),
    cell: new Int32Array(n),
    dim: 0,
    vol: 0,
    rmax: 0,
    rs: 1,
    moving: 0,
    // rest: a grain that has lain still for a while is asleep. It is not moved and not solved, it only holds up the others, and it
    // wakes when something moves beside it, pushes into it, or the pull on the bed changes. A bed at rest costs almost nothing.
    aw: new Uint8Array(n).fill(1),
    still: new Uint8Array(n),
    an: new Float32Array(n * 3), // where each grain was when it was last seen to move: it sleeps when it has not left that spot
    mv: new Uint8Array(n), // which grains left their spot in the last frame: they wake the sleepers they touch
    awake: n,
    gsig: [0, 0, 0, 1, 0],
  };
}
// lay n grains down as a bed that takes `vol` of the cube (0..1); spread: 0 = all one size, 1 = fine and coarse together
export function fillGrains(Gs, vol, spread, rnd = Math.random) {
  const n = Gs.n,
    rb = Gs.rb;
  let s3 = 0;
  for (let i = 0; i < n; i++) {
    const f = 1 + spread * 0.4 * (2 * rnd() - 1);
    rb[i] = f;
    s3 += f * f * f;
  }
  const r0 = Math.cbrt((vol * 8 * PHI) / (4.18879 * s3));
  let rmax = 0;
  for (let i = 0; i < n; i++) {
    rb[i] *= r0;
    Gs.r[i] = rb[i];
    if (rb[i] > rmax) rmax = rb[i];
  }
  const step = 2.04 * rmax,
    m = Math.max(1, Math.floor((2 - 2 * rmax) / step)),
    off = (2 - m * step) / 2;
  for (let i = 0; i < n; i++) {
    const ix = i % m,
      iz = Math.floor(i / m) % m,
      iy = Math.floor(i / (m * m)),
      o = i * 3;
    Gs.p[o] = -1 + off + step * (ix + 0.5) + (rnd() - 0.5) * rmax * 0.1;
    Gs.p[o + 2] = -1 + off + step * (iz + 0.5) + (rnd() - 0.5) * rmax * 0.1;
    Gs.p[o + 1] = Math.min(1 - rmax, -1 + rmax + iy * step * 0.92);
    Gs.v[o] = Gs.v[o + 1] = Gs.v[o + 2] = 0;
  }
  Gs.vol = vol;
  Gs.rmax = rmax;
  Gs.rs = 1;
  return Gs;
}
function pairs(Gs, reach) {
  const n = Gs.n,
    aw = Gs.aw,
    q = Gs.q,
    r = Gs.r;
  let rm = 0;
  for (let i = 0; i < n; i++) if (r[i] > rm) rm = r[i];
  const dim = Math.max(1, Math.min(48, Math.floor(2 / (2 * rm * reach)))),
    inv = dim / 2,
    nc = dim * dim * dim;
  if (Gs.cs.length !== nc + 1) Gs.cs = new Int32Array(nc + 1);
  const cs = Gs.cs,
    cell = Gs.cell,
    ord = Gs.ord;
  cs.fill(0);
  for (let i = 0; i < n; i++) {
    const o = i * 3;
    let cx = Math.floor((q[o] + 1) * inv),
      cy = Math.floor((q[o + 1] + 1) * inv),
      cz = Math.floor((q[o + 2] + 1) * inv);
    cx = cx < 0 ? 0 : cx >= dim ? dim - 1 : cx;
    cy = cy < 0 ? 0 : cy >= dim ? dim - 1 : cy;
    cz = cz < 0 ? 0 : cz >= dim ? dim - 1 : cz;
    const c = cx + dim * (cy + dim * cz);
    cell[i] = c;
    cs[c + 1]++;
  }
  for (let c = 0; c < nc; c++) cs[c + 1] += cs[c];
  const at = Gs._at && Gs._at.length === nc ? Gs._at : (Gs._at = new Int32Array(nc));
  at.set(cs.subarray(0, nc));
  for (let i = 0; i < n; i++) ord[at[cell[i]]++] = i;
  const pi = Gs.pi,
    pj = Gs.pj,
    cap = pi.length;
  let np = 0;
  for (let i = 0; i < n; i++) {
    if (!aw[i]) continue; // a pair of two sleepers is left out: nothing happens between them
    const o = i * 3,
      c = cell[i],
      cx = c % dim,
      cy = Math.floor(c / dim) % dim,
      cz = Math.floor(c / (dim * dim)),
      x = q[o],
      y = q[o + 1],
      z = q[o + 2],
      ri = r[i];
    for (let dz = -1; dz <= 1; dz++) {
      const z2 = cz + dz;
      if (z2 < 0 || z2 >= dim) continue;
      for (let dy = -1; dy <= 1; dy++) {
        const y2 = cy + dy;
        if (y2 < 0 || y2 >= dim) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const x2 = cx + dx;
          if (x2 < 0 || x2 >= dim) continue;
          const c2 = x2 + dim * (y2 + dim * z2);
          for (let k = cs[c2]; k < cs[c2 + 1]; k++) {
            const j = ord[k];
            if (j === i || (j < i && aw[j])) continue; // an awake pair is listed once; an awake grain lists every sleeper beside it
            const p = j * 3,
              ex = x - q[p],
              ey = y - q[p + 1],
              ez = z - q[p + 2],
              R = (ri + r[j]) * reach;
            if (ex * ex + ey * ey + ez * ez < R * R && np < cap) {
              pi[np] = i;
              pj[np++] = j;
            }
          }
        }
      }
    }
  }
  Gs.np = np;
  Gs.dim = dim;
}
// one frame. c: g [x,y,z] (pull, in the cube's own frame), mu (friction), coh (cling, 0..~.5), visc (0..1), keep (speed kept per second, 0..1),
// rs (how much every grain is swollen: the fluid state takes more room), swirl (turning about the upright axis), push [x,y,z,R] (something in the bed)
// the fluid's rest crowding and its two pressures (found by trial: a settled pool then fills the room the same grains take as sand)
export const F_RHO0 = 0.4,
  F_K = 0.08,
  F_KN = 0.25,
  F_C = 0.02; // the pull that holds a drop together
// Sleep: a packed bed never comes quite to rest in this solver, it creeps (measured: a grain wanders about a fifth of its radius a second,
// more in slow frames). A grain that has stayed within SLEEP_REACH radii of one spot for SLEEP_AFTER seconds is at rest for the eye: it sleeps.
const SLEEP_REACH = 0.3,
  SLEEP_AFTER = 0.8,
  PACKED = 0.006; // the bed's mean height changes by less than this a second (the cube is 2 high)
export function stepGrains(Gs, dt, c) {
  const n = Gs.n,
    p = Gs.p,
    q = Gs.q,
    v = Gs.v,
    r = Gs.r,
    rb = Gs.rb,
    sub = Math.max(2, Math.min(5, Math.ceil(dt / 0.0105))), // slow frames get more, shorter steps: long ones leave the bed trembling and it never rests
    h = dt / sub,
    g = c.g,
    mu = c.mu || 0,
    coh = c.coh || 0,
    visc = c.visc || 0,
    keep = Math.pow(c.keep == null ? 0.6 : c.keep, h),
    rs = c.rs || 1,
    sw = c.swirl || 0,
    P = c.push,
    iters = c.iters || 3,
    fl = c.fluid || 0,
    HK = 1.5, // a fluid grain feels its neighbours out to this many contact distances
    soft = 1 - 0.3 * fl; // and its hard core is smaller: pressure carries it, not contact
  if (fl > 0 && (!Gs.rho || Gs.rho.length < n)) {
    Gs.rho = new Float32Array(n);
    Gs.rhn = new Float32Array(n);
  }
  if (rs !== Gs.rs) {
    Gs.rs = rs;
  }
  for (let i = 0; i < n; i++) r[i] = rb[i] * rs;
  let moving = 0;
  // rest and waking. Only dry matter sleeps grain by grain (a fluid's grains all weigh on each other); when the pull on the bed, the
  // room it takes or its state changes, every grain wakes.
  const aw = Gs.aw,
    still = Gs.still,
    canSleep = c.sleep !== false && fl === 0 && mu > 0,
    gs = Gs.gsig;
  if (
    !canSleep ||
    Math.hypot(g[0] - gs[0], g[1] - gs[1], g[2] - gs[2]) > 0.05 ||
    Math.abs(rs - gs[3]) > 1e-4 ||
    Math.abs(sw) > 0.02 ||
    Math.abs(mu - gs[4]) > 0.02
  ) {
    aw.fill(1);
    still.fill(0);
    gs[0] = g[0];
    gs[1] = g[1];
    gs[2] = g[2];
    gs[3] = rs;
    gs[4] = mu;
  }
  const mv = Gs.mv,
    an = Gs.an;
  for (let s = 0; s < sub; s++) {
    for (let i = 0; i < n; i++) {
      const o = i * 3,
        cap = (0.6 * r[i]) / h;
      if (!aw[i]) {
        q[o] = p[o];
        q[o + 1] = p[o + 1];
        q[o + 2] = p[o + 2];
        continue;
      }
      let vx = (v[o] + (g[0] - sw * p[o + 2] * 2) * h) * keep,
        vy = (v[o + 1] + g[1] * h) * keep,
        vz = (v[o + 2] + (g[2] + sw * p[o] * 2) * h) * keep;
      const sp = Math.hypot(vx, vy, vz);
      if (sp > cap) {
        const k = cap / sp;
        vx *= k;
        vy *= k;
        vz *= k;
      }
      q[o] = p[o] + vx * h;
      q[o + 1] = p[o + 1] + vy * h;
      q[o + 2] = p[o + 2] + vz * h;
    }
    pairs(Gs, fl > 0 ? HK : coh > 0 ? 1.12 : 1.02);
    const pi = Gs.pi,
      pj = Gs.pj,
      np = Gs.np;
    // a true fluid (double density relaxation, after Clavet, Beaudoin and Poulin 2005): every grain weighs how crowded it is.
    // Where it is too crowded the grains press apart, where it is too thin they draw together (which makes a surface, drops and
    // a splash that holds), and a second, short-range pressure keeps any two from sitting on each other.
    if (fl > 0) {
      const rho = Gs.rho,
        rhn = Gs.rhn,
        frho = c.frho == null ? F_RHO0 : c.frho,
        fk = c.fk == null ? F_K : c.fk,
        fkn = c.fkn == null ? F_KN : c.fkn,
        fc = c.fc == null ? F_C : c.fc;
      rho.fill(0, 0, n);
      rhn.fill(0, 0, n);
      for (let k = 0; k < np; k++) {
        const i = pi[k],
          j = pj[k],
          a = i * 3,
          b = j * 3,
          ex = q[a] - q[b],
          ey = q[a + 1] - q[b + 1],
          ez = q[a + 2] - q[b + 2],
          H = (r[i] + r[j]) * HK,
          d2 = ex * ex + ey * ey + ez * ez;
        if (d2 >= H * H) continue;
        const u = 1 - Math.sqrt(d2) / H,
          u2 = u * u;
        rho[i] += u2;
        rho[j] += u2;
        rhn[i] += u2 * u;
        rhn[j] += u2 * u;
      }
      for (let k = 0; k < np; k++) {
        const i = pi[k],
          j = pj[k],
          a = i * 3,
          b = j * 3,
          ex = q[a] - q[b],
          ey = q[a + 1] - q[b + 1],
          ez = q[a + 2] - q[b + 2],
          H = (r[i] + r[j]) * HK,
          d2 = ex * ex + ey * ey + ez * ez;
        if (d2 >= H * H || d2 < 1e-12) continue;
        const d = Math.sqrt(d2),
          u = 1 - d / H;
        // pressure, less a pull between grains a little apart: the pull is what makes a skin on the fluid and keeps a drop whole
        let D = fl * H * ((fk * (rho[i] + rho[j] - 2 * frho) * u + fkn * (rhn[i] + rhn[j]) * u * u) * 0.5 - fc * 4 * u * (1 - u));
        D = D > 0.2 * H ? 0.2 * H : D < -0.05 * H ? -0.05 * H : D;
        const f = (D * 0.5) / d;
        q[a] += ex * f;
        q[a + 1] += ey * f;
        q[a + 2] += ez * f;
        q[b] -= ex * f;
        q[b + 1] -= ey * f;
        q[b + 2] -= ez * f;
      }
    }
    for (let it = 0; it < iters; it++) {
      for (let k = 0; k < np; k++) {
        const i = pi[k],
          j = pj[k],
          a = i * 3,
          b = j * 3;
        let ex = q[a] - q[b],
          ey = q[a + 1] - q[b + 1],
          ez = q[a + 2] - q[b + 2];
        const d2 = ex * ex + ey * ey + ez * ez,
          R = (r[i] + r[j]) * soft;
        if (d2 >= R * R) {
          if (coh > 0 && d2 < R * R * 1.2544) {
            const d = Math.sqrt(d2),
              f = ((d - R) / d) * 0.5 * coh;
            if (!aw[i] || !aw[j]) {
              const m = aw[i] ? a : b,
                sg = aw[i] ? 2 : -2;
              q[m] -= ex * f * sg;
              q[m + 1] -= ey * f * sg;
              q[m + 2] -= ez * f * sg;
              continue;
            }
            q[a] -= ex * f;
            q[a + 1] -= ey * f;
            q[a + 2] -= ez * f;
            q[b] += ex * f;
            q[b + 1] += ey * f;
            q[b + 2] += ez * f;
          }
          continue;
        }
        let d = Math.sqrt(d2);
        if (d < 1e-6) {
          ex = 1e-4 * (((i * 7 + j) % 5) - 2);
          ey = 1e-4;
          ez = 1e-4 * (((i + j * 3) % 5) - 2);
          d = Math.hypot(ex, ey, ez);
        }
        const C = Math.min(R - d, 0.5 * R),
          nx = ex / d,
          ny = ey / d,
          nz = ez / d;
        if (!aw[j] || !aw[i]) {
          // one of them is asleep: it stands like the glass and the other takes the whole of the push and the friction. Pushed
          // into hard, or touched by one that is moving, the sleeper wakes.
          const m = aw[i] ? a : b,
            sl = aw[i] ? j : i,
            sg = aw[i] ? 1 : -1;
          q[m] += nx * C * sg;
          q[m + 1] += ny * C * sg;
          q[m + 2] += nz * C * sg;
          if (C > 0.25 * r[sl] || mv[aw[i] ? i : j]) ((aw[sl] = 2), (still[sl] = 0));
          if (mu > 0) {
            let tx = q[m] - p[m],
              ty = q[m + 1] - p[m + 1],
              tz = q[m + 2] - p[m + 2];
            const tn = tx * nx + ty * ny + tz * nz;
            tx -= tn * nx;
            ty -= tn * ny;
            tz -= tn * nz;
            const tl = Math.hypot(tx, ty, tz);
            if (tl > 1e-9) {
              const w = tl < mu * C ? 1 : (mu * C) / tl;
              q[m] -= tx * w;
              q[m + 1] -= ty * w;
              q[m + 2] -= tz * w;
            }
          }
          continue;
        }
        const f = C * 0.5;
        q[a] += nx * f;
        q[a + 1] += ny * f;
        q[a + 2] += nz * f;
        q[b] -= nx * f;
        q[b + 1] -= ny * f;
        q[b + 2] -= nz * f;
        if (mu > 0) {
          let tx = q[a] - p[a] - (q[b] - p[b]),
            ty = q[a + 1] - p[a + 1] - (q[b + 1] - p[b + 1]),
            tz = q[a + 2] - p[a + 2] - (q[b + 2] - p[b + 2]);
          const tn = tx * nx + ty * ny + tz * nz;
          tx -= tn * nx;
          ty -= tn * ny;
          tz -= tn * nz;
          const tl = Math.hypot(tx, ty, tz);
          if (tl > 1e-9) {
            const w = (tl < mu * C ? 1 : (mu * C) / tl) * 0.5;
            q[a] -= tx * w;
            q[a + 1] -= ty * w;
            q[a + 2] -= tz * w;
            q[b] += tx * w;
            q[b + 1] += ty * w;
            q[b + 2] += tz * w;
          }
        }
      }
      // something moving in the bed parts the grains
      if (P)
        for (let i = 0; i < n; i++) {
          const o = i * 3,
            ex = q[o] - P[0],
            ey = q[o + 1] - P[1],
            ez = q[o + 2] - P[2],
            R = P[3] + r[i],
            d2 = ex * ex + ey * ey + ez * ez;
          if (d2 < R * R && d2 > 1e-8) {
            if (!aw[i]) {
              aw[i] = 2; // woken: it moves from the next step on
              still[i] = 0;
              continue;
            }
            const d = Math.sqrt(d2),
              f = ((R - d) / d) * 0.5;
            q[o] += ex * f;
            q[o + 1] += ey * f;
            q[o + 2] += ez * f;
          }
        }
      // the glass: nothing passes it; on the floor and walls a grain is held back by friction as on another grain
      for (let i = 0; i < n; i++) {
        if (aw[i] !== 1) continue;
        const o = i * 3,
          lim = 1 - r[i];
        for (let k = 0; k < 3; k++) {
          const x = q[o + k];
          if (x < -lim || x > lim) {
            const pen = x < -lim ? -lim - x : x - lim;
            q[o + k] = x < -lim ? -lim : lim;
            if (mu > 0) {
              const k1 = (k + 1) % 3,
                k2 = (k + 2) % 3,
                tx = q[o + k1] - p[o + k1],
                tz = q[o + k2] - p[o + k2],
                tl = Math.hypot(tx, tz);
              if (tl > 1e-9) {
                const w = tl < mu * pen ? 1 : (mu * pen) / tl;
                q[o + k1] -= tx * w;
                q[o + k2] -= tz * w;
              }
            }
          }
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      if (aw[i] !== 1) {
        // asleep, or woken in this step: it has not moved yet
        v[o] = v[o + 1] = v[o + 2] = 0;
        if (aw[i] === 2) aw[i] = 1;
        continue;
      }
      v[o] = (q[o] - p[o]) / h;
      v[o + 1] = (q[o + 1] - p[o + 1]) / h;
      v[o + 2] = (q[o + 2] - p[o + 2]) / h;
      p[o] = q[o];
      p[o + 1] = q[o + 1];
      p[o + 2] = q[o + 2];
    }
    // thickness: neighbours share their speed
    if (visc > 0) {
      const w = 0.5 * Math.min(1, visc) * Math.min(1, h * 60);
      for (let k = 0; k < np; k++) {
        if (!aw[pi[k]] || !aw[pj[k]]) continue;
        const a = pi[k] * 3,
          b = pj[k] * 3;
        for (let t = 0; t < 3; t++) {
          const dv = (v[b + t] - v[a + t]) * w * 0.5;
          v[a + t] += dv;
          v[b + t] -= dv;
        }
      }
    }
    // a grain held by friction comes to rest and does not creep
    if (mu > 0) {
      const rest = 0.012 + 0.03 * mu;
      for (let i = 0; i < n; i++) {
        const o = i * 3,
          sp = Math.hypot(v[o], v[o + 1], v[o + 2]);
        if (sp < rest) {
          const k = sp / rest;
          v[o] *= k;
          v[o + 1] *= k;
          v[o + 2] *= k;
        }
      }
    }
  }
  // while the bed as a whole is still sinking (packing down after a pour or a slide) nobody goes to sleep: a bed that slept at once
  // would stand loose, a fifth taller than it packs (measured). Its mean height is watched; sleepers already asleep stay so.
  let sy = 0;
  for (let i = 0; i < n; i++) sy += p[i * 3 + 1];
  sy /= n;
  const rate = Gs.comY === undefined ? 1 : (sy - Gs.comY) / dt;
  Gs.comV = Gs.comV === undefined ? 1 : Gs.comV + (rate - Gs.comV) * Math.min(1, dt * 3);
  Gs.comY = sy;
  const packed = Math.abs(Gs.comV) < PACKED;
  let awake = 0;
  const need = Math.max(10, Math.min(120, Math.ceil(SLEEP_AFTER / dt))); // the same wait whatever the frame rate
  for (let i = 0; i < n; i++) {
    const o = i * 3,
      v2 = v[o] * v[o] + v[o + 1] * v[o + 1] + v[o + 2] * v[o + 2];
    if (v2 > 0.01) moving++;
    // a grain that has not left its spot for a second goes to sleep (a faint tremble in place does not count as moving)
    mv[i] = 0;
    if (aw[i]) {
      const ex = p[o] - an[o],
        ey = p[o + 1] - an[o + 1],
        ez = p[o + 2] - an[o + 2],
        lim = SLEEP_REACH * r[i];
      if (ex * ex + ey * ey + ez * ez > lim * lim) {
        an[o] = p[o];
        an[o + 1] = p[o + 1];
        an[o + 2] = p[o + 2];
        still[i] = 0;
        mv[i] = 1;
      } else if (canSleep && packed) {
        if (still[i] < 255) still[i]++;
        if (still[i] > need) {
          aw[i] = 0;
          v[o] = v[o + 1] = v[o + 2] = 0;
        }
      }
    }
    if (aw[i]) awake++;
  }
  Gs.awake = awake;
  Gs.moving = moving / n;
  return Gs;
}
// a stir or a knock: grains near a point are thrown outward and up
export function kickGrains(Gs, x, y, z, rad, str, rnd = Math.random) {
  Gs.aw.fill(1); // a knock is felt through the whole bed
  Gs.still.fill(0);
  for (let i = 0; i < Gs.n; i++) {
    const o = i * 3,
      ex = Gs.p[o] - x,
      ey = Gs.p[o + 1] - y,
      ez = Gs.p[o + 2] - z,
      d = Math.hypot(ex, ey, ez);
    if (d < rad) {
      const w = (1 - d / rad) * str;
      Gs.v[o] += ((ex / (d + 0.02)) * 0.6 + (rnd() - 0.5)) * w;
      Gs.v[o + 1] += (0.8 + rnd() * 0.6) * w;
      Gs.v[o + 2] += ((ez / (d + 0.02)) * 0.6 + (rnd() - 0.5)) * w;
    }
  }
}
// the bed's surface as one height per cell (0 = the floor), for everything that asks how high the bed stands; act: how much it moves there
export function toHeight(Gs, h, act, G, smooth = 0) {
  h.fill(0);
  const k = (G - 1) / 2,
    cw = 2 / (G - 1);
  for (let c = 0; c < act.length; c++) act[c] *= 0.9;
  for (let i = 0; i < Gs.n; i++) {
    const o = i * 3,
      r = Gs.r[i],
      x = Gs.p[o],
      z = Gs.p[o + 2],
      top = Gs.p[o + 1] + 1,
      sp = Math.min(1, Math.hypot(Gs.v[o], Gs.v[o + 1], Gs.v[o + 2]) * 0.8),
      i0 = Math.max(0, Math.ceil((x - r + 1) * k)),
      i1 = Math.min(G - 1, Math.floor((x + r + 1) * k)),
      j0 = Math.max(0, Math.ceil((z - r + 1) * k)),
      j1 = Math.min(G - 1, Math.floor((z + r + 1) * k));
    for (let j = j0; j <= j1; j++)
      for (let ii = i0; ii <= i1; ii++) {
        const dx = ii * cw - 1 - x,
          dz = j * cw - 1 - z,
          d2 = r * r - dx * dx - dz * dz;
        if (d2 < 0) continue;
        const y = top + Math.sqrt(d2),
          c = ii + j * G;
        if (y > h[c]) h[c] = y;
        if (sp > act[c]) act[c] = sp;
      }
  }
  // a cell no grain stands over (by the glass, or a gap between two) takes the height beside it
  for (let pass = 0; pass < 2; pass++)
    for (let j = 0; j < G; j++)
      for (let i = 0; i < G; i++) {
        const c = i + j * G;
        if (h[c] > 0) continue;
        let m = 0;
        if (i > 0 && h[c - 1] > m) m = h[c - 1];
        if (i < G - 1 && h[c + 1] > m) m = h[c + 1];
        if (j > 0 && h[c - G] > m) m = h[c - G];
        if (j < G - 1 && h[c + G] > m) m = h[c + G];
        h[c] = m > 0 ? m : 0;
      }
  // smoothed, it is the surface a skin can be laid over (the balls' tops are bumpy)
  const t = smooth > 0 ? (Gs._t && Gs._t.length === h.length ? Gs._t : (Gs._t = new Float32Array(h.length))) : null;
  for (let pass = 0; pass < smooth; pass++) {
    t.set(h);
    for (let j = 0; j < G; j++)
      for (let i = 0; i < G; i++) {
        const a = i > 0 ? i - 1 : i,
          b = i < G - 1 ? i + 1 : i,
          u = j > 0 ? j - 1 : j,
          d = j < G - 1 ? j + 1 : j;
        h[i + j * G] = (t[i + j * G] * 2 + t[a + j * G] + t[b + j * G] + t[i + u * G] + t[i + d * G]) / 6;
      }
  }
  return h;
}
// how much the grains overlap, as a share of their size (0 = none): a check that the bed is sound
export function overlap(Gs) {
  pairs(Object.assign(Gs, { q: Gs.p }), 1);
  let worst = 0;
  for (let k = 0; k < Gs.np; k++) {
    const a = Gs.pi[k] * 3,
      b = Gs.pj[k] * 3,
      R = Gs.r[Gs.pi[k]] + Gs.r[Gs.pj[k]],
      d = Math.hypot(Gs.p[a] - Gs.p[b], Gs.p[a + 1] - Gs.p[b + 1], Gs.p[a + 2] - Gs.p[b + 2]);
    if ((R - d) / R > worst) worst = (R - d) / R;
  }
  return worst;
}
