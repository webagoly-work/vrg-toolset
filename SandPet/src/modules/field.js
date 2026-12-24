// field: the grains. None has a fixed place. A grain is at rest in the sand, falling, or bound to one bone of the skeleton.
// A bound grain is pulled to hover at its own distance from the bone, circles it, rides it when it moves, and now and
// then moves over to a neighbouring bone that has room. Moving sheds grains, which sink to the sand. To stay at its size
// the body condenses new ones out of what surrounds it: most of them close to its surface, fewer the farther out, never
// in a batch but in a tempo that follows its heartbeat and wanders. The number of grains never changes: a grain that
// condenses is one that lay in the sand.
export const REST = 0,
  FALL = 1,
  BOUND = 2;
export function makeField(n, seed) {
  let s = seed || 99;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const F = {
    n,
    p: new Float32Array(n * 3),
    v: new Float32Array(n * 3),
    st: new Uint8Array(n),
    bone: new Int16Array(n),
    rho: new Float32Array(n),
    spin: new Float32Array(n),
    ph: new Float32Array(n),
    ax: new Float32Array(n * 3),
    rest: new Float32Array(n * 2),
    grey: new Float32Array(n).fill(1),
    kind: new Uint8Array(n),
    here: new Uint8Array(n),
    count: new Int32Array(512),
    sig: '',
    bound: 0,
    cursor: 0,
    owed: 0,
    owedIn: 0,
    out: 0, // grains that are not in the bed now: on the body or falling (pool.js)
    landed: [], // where grains it shed came to rest since this was last emptied: [x, y, z] each

    tempo: 1,
    tT: 0,
    u0: new Float32Array(n),
    frame: 0,
    seed: 12345,
  };
  for (let i = 0; i < n; i++) {
    F.rho[i] = 0.3 + 0.7 * Math.cbrt(rnd());
    F.u0[i] = rnd();
    F.spin[i] = (rnd() < 0.5 ? -1 : 1) * (0.6 + 0.8 * rnd());
    F.ph[i] = rnd() * 6.283;
    let x, y, z, l;
    do {
      x = rnd() * 2 - 1;
      y = rnd() * 2 - 1;
      z = rnd() * 2 - 1;
      l = x * x + y * y + z * z;
    } while (l > 1 || l < 1e-4);
    l = Math.sqrt(l);
    F.ax[i * 3] = x / l;
    F.ax[i * 3 + 1] = y / l;
    F.ax[i * 3 + 2] = z / l;
    // a grain that is not on the body lies somewhere on the bed, anywhere on it: part of the sand, not a patch of its own
    F.rest[i * 2] = (rnd() * 2 - 1) * 0.93;
    F.rest[i * 2 + 1] = (rnd() * 2 - 1) * 0.93;
    F.p[i * 3] = F.rest[i * 2];
    F.p[i * 3 + 1] = -1;
    F.p[i * 3 + 2] = F.rest[i * 2 + 1];
  }
  return F;
}
const rnd = (F) => {
  F.seed = (Math.imul(F.seed, 1664525) + 1013904223) >>> 0;
  return F.seed / 4294967296;
};
// squared distance from grain i to the axis of bone b
function d2(F, K, i, b) {
  const k = i * 3,
    o = b * 3,
    ax = K.a[o],
    ay = K.a[o + 1],
    az = K.a[o + 2],
    ex = K.b[o] - ax,
    ey = K.b[o + 1] - ay,
    ez = K.b[o + 2] - az,
    px = F.p[k] - ax,
    py = F.p[k + 1] - ay,
    pz = F.p[k + 2] - az,
    l2 = ex * ex + ey * ey + ez * ez;
  let u = l2 > 1e-9 ? (px * ex + py * ey + pz * ez) / l2 : 0;
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  const rx = px - ex * u,
    ry = py - ey * u,
    rz = pz - ez * u;
  return rx * rx + ry * ry + rz * rz;
}
// one step. K: the skeleton in the world. o: k (pull), noise, orbit, target (grains the body should hold), shed (grains to lose this
// step, may be a fraction), rate (grains per second it may let go), intake (how fast it condenses new ones; 1 = usual), beat (its
// heartbeat, 0..1), aura (how far out a grain can condense), floor(x,z), wall (0 = none), ceil, surf (fluid level, or -9).
// Returns how many it shed and took.
export function stepField(F, K, dt, t, o) {
  const n = F.n,
    p = F.p,
    v = F.v,
    st = F.st,
    bn = F.bone,
    cnt = F.count,
    B = K.n;
  let bound = 0,
    shed = 0,
    took = 0;
  F.frame++;
  if (K.sig !== F.sig) {
    F.sig = K.sig;
    F.here.fill(0);
  } // another form: every grain travels to its bone, none is dropped
  cnt.fill(0, 0, B);
  for (let i = 0; i < n; i++)
    if (st[i] === BOUND) {
      if (B === 0) {
        st[i] = FALL;
        continue;
      }
      if (bn[i] >= B) bn[i] = bn[i] % B;
      cnt[bn[i]]++;
      bound++;
    }
  let wsum = 0;
  for (let b = 0; b < B; b++) wsum += K.w[b];
  const per = wsum > 0 ? o.target / wsum : 0; // grains a unit of weight should hold
  // let go: what is over its size, and what its movement sheds
  F.owed += o.shed;
  let extra = Math.floor(F.owed);
  F.owed -= extra;
  let rel = Math.min(bound, Math.max(0, bound - o.target) > 0 ? Math.min(bound - o.target, Math.ceil(o.rate * dt)) : 0) + Math.min(extra, bound);
  for (let r = 0, tries = 0; r < rel && tries < rel * 12; tries++) {
    const i = Math.floor(rnd(F) * n);
    if (st[i] === BOUND) {
      st[i] = FALL;
      cnt[bn[i]]--;
      bound--;
      r++;
      shed++;
      const k = i * 3;
      v[k] += (rnd(F) - 0.5) * 0.5;
      v[k + 1] += (rnd(F) - 0.5) * 0.3;
      v[k + 2] += (rnd(F) - 0.5) * 0.5;
    }
  }
  // take: grains condense in its aura. How many: more the more it lacks, on the beat, and in a tempo that wanders.
  const lack = B > 0 ? Math.max(0, o.target - bound) : 0;
  if (lack > 0) {
    F.tT -= dt;
    if (F.tT <= 0) {
      F.tT = 0.2 + 0.7 * rnd(F);
      F.tempo = 0.25 + 1.7 * rnd(F);
    }
    F.owedIn += (lack * 0.3 + 12) * dt * (o.intake == null ? 1 : o.intake) * (0.25 + 1.9 * (o.beat == null ? 0.4 : o.beat)) * F.tempo;
    let need = Math.min(lack, Math.floor(F.owedIn));
    F.owedIn -= need;
    const aura = o.aura == null ? 0.22 : o.aura;
    for (let s = 0; s < n && need > 0; s++) {
      const i = (F.cursor + s) % n;
      if (st[i] !== REST) continue;
      F.cursor = i + 1;
      let b = Math.floor(rnd(F) * B);
      const b2 = Math.floor(rnd(F) * B);
      if (K.w[b2] * per - cnt[b2] > K.w[b] * per - cnt[b]) b = b2;
      // where: at the bone's surface plus a distance that falls off, so the nearest shell gives the most and the far edge the least
      const o3 = b * 3,
        k = i * 3,
        u = F.u0[i],
        R = K.ra[b] + (K.rb[b] - K.ra[b]) * u,
        d = R + aura * 0.3 * -Math.log(1 - 0.98 * rnd(F));
      let x = K.a[o3] + (K.b[o3] - K.a[o3]) * u + F.ax[k] * d,
        y = K.a[o3 + 1] + (K.b[o3 + 1] - K.a[o3 + 1]) * u + F.ax[k + 1] * d,
        z = K.a[o3 + 2] + (K.b[o3 + 2] - K.a[o3 + 2]) * u + F.ax[k + 2] * d;
      if (o.wall) {
        const w = o.wall;
        x = x > w ? w : x < -w ? -w : x;
        z = z > w ? w : z < -w ? -w : z;
        if (y > o.ceil) y = o.ceil;
      }
      const fl = o.floor(x, z) + 0.03;
      if (y < fl) y = fl;
      p[k] = x;
      p[k + 1] = y;
      p[k + 2] = z;
      v[k] = K.va[o3];
      v[k + 1] = K.va[o3 + 1];
      v[k + 2] = K.va[o3 + 2];
      st[i] = BOUND;
      bn[i] = b;
      F.here[i] = 0;
      F.grey[i] = 1;
      cnt[b]++;
      bound++;
      need--;
      took++;
    }
  } else F.owedIn = 0;
  const k0 = o.k,
    damp = 5 + 0.12 * o.k,
    grav = 2.4,
    lim = o.wall,
    g4 = F.frame & 3;
  for (let i = 0; i < n; i++) {
    const k = i * 3;
    let x = p[k],
      y = p[k + 1],
      z = p[k + 2],
      vx = v[k],
      vy = v[k + 1],
      vz = v[k + 2];
    const s = st[i];
    if (s === BOUND) {
      let b = bn[i];
      // now and then look at a neighbour and at one other bone: move over when it is near and has more room
      if ((i & 3) === g4) {
        const c = rnd(F) < 0.5 ? (b + 1) % B : Math.floor(rnd(F) * B);
        if (c !== b) {
          const dc = d2(F, K, i, c),
            db = d2(F, K, i, b),
            rc = (K.ra[c] + K.rb[c]) * 0.5 + 0.06,
            room = K.w[c] * per - cnt[c] - (K.w[b] * per - cnt[b]);
          if (room > 1 && dc < rc * rc * 4 && dc < db + rc * rc * 2) {
            cnt[b]--;
            cnt[c]++;
            b = bn[i] = c;
          }
        }
      }
      const o3 = b * 3,
        ax = K.a[o3],
        ay = K.a[o3 + 1],
        az = K.a[o3 + 2],
        ex = K.b[o3] - ax,
        ey = K.b[o3 + 1] - ay,
        ez = K.b[o3 + 2] - az,
        l2 = ex * ex + ey * ey + ez * ez,
        px = x - ax,
        py = y - ay,
        pz = z - az;
      let u = l2 > 1e-9 ? (px * ex + py * ey + pz * ez) / l2 : 0;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      let rx = px - ex * u,
        ry = py - ey * u,
        rz = pz - ez * u;
      const d = Math.sqrt(rx * rx + ry * ry + rz * rz) + 1e-6,
        R = (K.ra[b] + (K.rb[b] - K.ra[b]) * u) * F.rho[i];
      rx /= d;
      ry /= d;
      rz /= d;
      // the bone's own axis, or the grain's own axis round a single point
      let hx, hy, hz;
      if (l2 > 1e-6) {
        const l = Math.sqrt(l2);
        hx = ex / l;
        hy = ey / l;
        hz = ez / l;
      } else {
        hx = F.ax[k];
        hy = F.ax[k + 1];
        hz = F.ax[k + 2];
      }
      const inb = 1 - 0.72 * F.grey[i],
        pull = k0 * inb * Math.max(-0.5, R - d),
        axk = l2 > 1e-6 ? k0 * 0.35 * (F.u0[i] - u) * Math.sqrt(l2) : 0,
        sp = o.orbit * F.spin[i],
        tx = hy * rz - hz * ry,
        ty = hz * rx - hx * rz,
        tz = hx * ry - hy * rx,
        q = F.ph[i],
        al = axk + 0.25 * Math.sin(t * 0.9 + q) * (l2 > 1e-6 ? 1 : 0),
        bx = K.va[o3] + (K.vb[o3] - K.va[o3]) * u,
        by = K.va[o3 + 1] + (K.vb[o3 + 1] - K.va[o3 + 1]) * u,
        bz = K.va[o3 + 2] + (K.vb[o3 + 2] - K.va[o3 + 2]) * u,
        nz = o.noise;
      vx += (rx * pull + tx * sp + hx * al - (vx - bx) * damp + nz * Math.sin(t * 2.1 + q + y * 7)) * dt;
      vy += (ry * pull + ty * sp + hy * al - (vy - by) * damp + nz * Math.sin(t * 1.7 + q * 1.3 + z * 7)) * dt;
      vz += (rz * pull + tz * sp + hz * al - (vz - bz) * damp + nz * Math.cos(t * 1.9 + q * 0.7 + x * 7)) * dt;
      F.kind[i] = K.kind[b];
      F.grey[i] += (0 - F.grey[i]) * Math.min(1, dt * 1.5);
      // a grain on its way in from the sand is not lost; one that had arrived and fell far behind is
      if (!F.here[i]) {
        if (d < R * 2 + 0.12) F.here[i] = 1;
      } else if (d > R * 3 + 0.45) {
        st[i] = FALL;
        shed++;
      }
    } else if (s === FALL) {
      const wet = y < o.surf,
        g = wet ? 0.5 : grav,
        dr = wet ? 2.6 : 0.5;
      vx += (-vx * dr + 0.3 * Math.sin(t * 1.3 + F.ph[i])) * dt;
      vy += (-g - vy * dr) * dt;
      vz += (-vz * dr + 0.3 * Math.cos(t * 1.1 + F.ph[i])) * dt;
      F.grey[i] += (1 - F.grey[i]) * Math.min(1, dt * 1.2);
      if (y <= o.floor(x, z) + 0.02) {
        st[i] = REST;
        F.rest[i * 2] = x;
        F.rest[i * 2 + 1] = z;
        if (F.landed.length < 256) F.landed.push([x, y, z]);
        vx = vy = vz = 0;
      }
    } else {
      const gx = F.rest[i * 2],
        gz = F.rest[i * 2 + 1],
        gy = o.floor(gx, gz) + 0.012,
        c = 4.2;
      vx += ((gx - x) * 9 - vx * c) * dt;
      vy += ((gy - y) * 9 - vy * c) * dt;
      vz += ((gz - z) * 9 - vz * c) * dt;
      F.grey[i] += (1 - F.grey[i]) * Math.min(1, dt * 2);
    }
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;
    if (lim) {
      if (x > lim) {
        x = lim;
        vx = 0;
      } else if (x < -lim) {
        x = -lim;
        vx = 0;
      }
      if (z > lim) {
        z = lim;
        vz = 0;
      } else if (z < -lim) {
        z = -lim;
        vz = 0;
      }
      if (y > o.ceil) {
        y = o.ceil;
        vy = 0;
      } else if (y < -0.99) {
        y = -0.99;
        vy = 0;
      }
    }
    p[k] = x;
    p[k + 1] = y;
    p[k + 2] = z;
    v[k] = vx;
    v[k + 1] = vy;
    v[k + 2] = vz;
  }
  F.bound = bound;
  let out = 0;
  for (let i = 0; i < n; i++) if (st[i] !== REST) out++;
  F.out = out;
  return { shed, took };
}
