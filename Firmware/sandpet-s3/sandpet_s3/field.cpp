#include "field.h"

void Field::make(Grain *mem, int count_, uint32_t seed) {
  g = mem;
  n = count_;
  rnd.s = seed;
  for (int i = 0; i < n; i++) {
    Grain &q = g[i];
    memset(&q, 0, sizeof q);
    q.rho = (uint8_t)((0.3f + 0.7f * cbrtf(rnd.next())) * 255);
    q.u0 = (uint8_t)(rnd.next() * 255);
    float spin = (rnd.next() < 0.5f ? -1 : 1) * (0.6f + 0.8f * rnd.next());
    q.spin = (int8_t)(spin * 90);
    q.ph = (uint8_t)(rnd.next() * 255);
    float x, y, z, l;
    do {
      x = rnd.next() * 2 - 1;
      y = rnd.next() * 2 - 1;
      z = rnd.next() * 2 - 1;
      l = x * x + y * y + z * z;
    } while (l > 1 || l < 1e-4f);
    l = sqrtf(l);
    q.ax[0] = (int8_t)(x / l * 127);
    q.ax[1] = (int8_t)(y / l * 127);
    q.ax[2] = (int8_t)(z / l * 127);
    float a = rnd.next() * 6.283f, r = sqrtf(rnd.next()) * 0.9f;
    q.rest[0] = fcos(a) * r;
    q.rest[1] = fsin(a) * r;
    q.p[0] = q.rest[0];
    q.p[1] = -1;
    q.p[2] = q.rest[1];
    q.grey = 1;
    q.st = G_REST;
  }
}

static float d2(const Grain &q, const Bone &b) {
  float ex = b.b[0] - b.a[0], ey = b.b[1] - b.a[1], ez = b.b[2] - b.a[2];
  float px = q.p[0] - b.a[0], py = q.p[1] - b.a[1], pz = q.p[2] - b.a[2];
  float l2 = ex * ex + ey * ey + ez * ez;
  float u = l2 > 1e-9f ? clampf((px * ex + py * ey + pz * ez) / l2, 0, 1) : 0;
  float rx = px - ex * u, ry = py - ey * u, rz = pz - ez * u;
  return rx * rx + ry * ry + rz * rz;
}

void Field::step(const Skeleton &K, float dt, float t, const FieldIn &o) {
  const int B = K.n;
  int nb = 0;
  frame++;
  if (K.sig != sig) {
    sig = K.sig;
    for (int i = 0; i < n; i++) g[i].here = 0;  // another form: every grain travels to its bone, none is dropped
  }
  for (int b = 0; b < B; b++) count[b] = 0;
  for (int i = 0; i < n; i++)
    if (g[i].st == G_BOUND) {
      if (B == 0) {
        g[i].st = G_FALL;
        continue;
      }
      if (g[i].bone >= B) g[i].bone %= B;
      count[g[i].bone]++;
      nb++;
    }
  float wsum = 0;
  for (int b = 0; b < B; b++) wsum += K.bone[b].w;
  const float per = wsum > 0 ? o.target / wsum : 0;
  // let go: what is over its size, and what its movement sheds
  owed += o.shed;
  int extra = (int)floorf(owed);
  owed -= extra;
  int over = nb - o.target;
  int rel = over > 0 ? (int)fminf((float)over, ceilf(o.rate * dt)) : 0;
  rel += extra < nb ? extra : nb;
  for (int r = 0, tries = 0; r < rel && tries < rel * 12; tries++) {
    int i = (int)(rnd.next() * n);
    Grain &q = g[i];
    if (q.st != G_BOUND) continue;
    q.st = G_FALL;
    count[q.bone]--;
    nb--;
    r++;
    q.v[0] += (rnd.next() - 0.5f) * 0.5f;
    q.v[1] += (rnd.next() - 0.5f) * 0.3f;
    q.v[2] += (rnd.next() - 0.5f) * 0.5f;
  }
  // take: grains condense in its aura
  int lack = B > 0 && o.target > nb ? o.target - nb : 0;
  if (lack > 0) {
    tT -= dt;
    if (tT <= 0) {
      tT = 0.2f + 0.7f * rnd.next();
      tempo = 0.25f + 1.7f * rnd.next();
    }
    owedIn += (lack * 0.3f + 12) * dt * o.intake * (0.25f + 1.9f * o.beat) * tempo;
    int need = (int)floorf(owedIn);
    if (need > lack) need = lack;
    owedIn -= need;
    for (int s = 0; s < n && need > 0; s++) {
      int i = (cursor + s) % n;
      Grain &q = g[i];
      if (q.st != G_REST) continue;
      cursor = i + 1;
      int b = (int)(rnd.next() * B), b2 = (int)(rnd.next() * B);
      if (K.bone[b2].w * per - count[b2] > K.bone[b].w * per - count[b]) b = b2;
      const Bone &bb = K.bone[b];
      float u = q.u0 / 255.0f, R = bb.ra + (bb.rb - bb.ra) * u;
      float d = R + o.aura * 0.3f * -logf(1 - 0.98f * rnd.next());
      for (int k = 0; k < 3; k++) q.p[k] = bb.a[k] + (bb.b[k] - bb.a[k]) * u + (q.ax[k] / 127.0f) * d;
      q.p[0] = clampf(q.p[0], -o.wall, o.wall);
      q.p[2] = clampf(q.p[2], -o.wall, o.wall);
      if (q.p[1] > o.ceil) q.p[1] = o.ceil;
      float fl = o.floorAt(o.floorCtx, q.p[0]) + 0.03f;
      if (q.p[1] < fl) q.p[1] = fl;
      for (int k = 0; k < 3; k++) q.v[k] = bb.va[k];
      q.st = G_BOUND;
      q.bone = (uint8_t)b;
      q.here = 0;
      q.grey = 1;
      count[b]++;
      nb++;
      need--;
    }
  } else
    owedIn = 0;

  const float k0 = o.k, damp = 5 + 0.12f * o.k, grav = 2.4f;
  const uint32_t g4 = frame & 3;
  int outn = 0;
  for (int i = 0; i < n; i++) {
    Grain &q = g[i];
    float x = q.p[0], y = q.p[1], z = q.p[2], vx = q.v[0], vy = q.v[1], vz = q.v[2];
    const float ph = q.ph * (6.283f / 255);
    if (q.st == G_BOUND) {
      int b = q.bone;
      if ((uint32_t)(i & 3) == g4) {  // now and then move over to a bone that is near and has more room
        int c = rnd.next() < 0.5f ? (b + 1) % B : (int)(rnd.next() * B);
        if (c != b) {
          float dc = d2(q, K.bone[c]), db = d2(q, K.bone[b]);
          float rc = (K.bone[c].ra + K.bone[c].rb) * 0.5f + 0.06f;
          float room = K.bone[c].w * per - count[c] - (K.bone[b].w * per - count[b]);
          if (room > 1 && dc < rc * rc * 4 && dc < db + rc * rc * 2) {
            count[b]--;
            count[c]++;
            b = c;
            q.bone = (uint8_t)c;
          }
        }
      }
      const Bone &bb = K.bone[b];
      float ex = bb.b[0] - bb.a[0], ey = bb.b[1] - bb.a[1], ez = bb.b[2] - bb.a[2];
      float l2 = ex * ex + ey * ey + ez * ez;
      float px = x - bb.a[0], py = y - bb.a[1], pz = z - bb.a[2];
      float u = l2 > 1e-9f ? clampf((px * ex + py * ey + pz * ez) / l2, 0, 1) : 0;
      float rx = px - ex * u, ry = py - ey * u, rz = pz - ez * u;
      float d = sqrtf(rx * rx + ry * ry + rz * rz) + 1e-6f;
      float R = (bb.ra + (bb.rb - bb.ra) * u) * (q.rho / 255.0f);
      float id = 1 / d;
      rx *= id;
      ry *= id;
      rz *= id;
      float hx, hy, hz, len = 0;
      if (l2 > 1e-6f) {
        len = sqrtf(l2);
        float il = 1 / len;
        hx = ex * il;
        hy = ey * il;
        hz = ez * il;
      } else {
        hx = q.ax[0] / 127.0f;
        hy = q.ax[1] / 127.0f;
        hz = q.ax[2] / 127.0f;
      }
      float inb = 1 - 0.72f * q.grey, pull = k0 * inb * fmaxf(-0.5f, R - d);
      float axk = l2 > 1e-6f ? k0 * 0.35f * (q.u0 / 255.0f - u) * len : 0;
      float sp = o.orbit * (q.spin / 90.0f);
      float tx = hy * rz - hz * ry, ty = hz * rx - hx * rz, tz = hx * ry - hy * rx;
      float al = axk + (l2 > 1e-6f ? 0.25f * fsin(t * 0.9f + ph) : 0);
      float bx = bb.va[0] + (bb.vb[0] - bb.va[0]) * u, by = bb.va[1] + (bb.vb[1] - bb.va[1]) * u,
            bz = bb.va[2] + (bb.vb[2] - bb.va[2]) * u;
      float nz = o.noise;
      vx += (rx * pull + tx * sp + hx * al - (vx - bx) * damp + nz * fsin(t * 2.1f + ph + y * 7)) * dt;
      vy += (ry * pull + ty * sp + hy * al - (vy - by) * damp + nz * fsin(t * 1.7f + ph * 1.3f + z * 7)) * dt;
      vz += (rz * pull + tz * sp + hz * al - (vz - bz) * damp + nz * fcos(t * 1.9f + ph * 0.7f + x * 7)) * dt;
      q.grey += (0 - q.grey) * fminf(1, dt * 1.5f);
      if (!q.here) {
        if (d < R * 2 + 0.12f) q.here = 1;
      } else if (d > R * 3 + 0.45f) {
        q.st = G_FALL;
      }
    } else if (q.st == G_FALL) {
      const float dr = 0.5f;
      vx += (-vx * dr + 0.3f * fsin(t * 1.3f + ph)) * dt;
      vy += (-grav - vy * dr) * dt;
      vz += (-vz * dr + 0.3f * fcos(t * 1.1f + ph)) * dt;
      q.grey += (1 - q.grey) * fminf(1, dt * 1.2f);
      if (y <= o.floorAt(o.floorCtx, x) + 0.02f) {
        q.st = G_REST;
        q.rest[0] = x;
        q.rest[1] = z;
        if (nLanded < LANDED_MAX) landed[nLanded++] = x;
        vx = vy = vz = 0;
      }
    } else {
      continue;  // at rest it is one of the bed's grains: the bed draws it
    }
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;
    if (x > o.wall) { x = o.wall; vx = 0; } else if (x < -o.wall) { x = -o.wall; vx = 0; }
    if (z > o.wall) { z = o.wall; vz = 0; } else if (z < -o.wall) { z = -o.wall; vz = 0; }
    if (y > o.ceil) { y = o.ceil; vy = 0; } else if (y < -0.99f) { y = -0.99f; vy = 0; }
    q.p[0] = x; q.p[1] = y; q.p[2] = z;
    q.v[0] = vx; q.v[1] = vy; q.v[2] = vz;
    if (q.st != G_REST) outn++;
  }
  bound = nb;
  out = outn;
}
