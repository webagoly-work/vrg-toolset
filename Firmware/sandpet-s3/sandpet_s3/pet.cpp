#include "pet.h"

#include <stdlib.h>

const int FORM_AT[F_COUNT] = {1, 2, 3, 4, 8, 10};  // growth.js
const char *const FORM_NAME[F_COUNT] = {"Ideoform", "Orb", "Amoeba", "Vapour", "Angelfish", "Medusa"};
static const float SPEED[F_COUNT] = {0.2f, 0.18f, 0.12f, 0.5f, 0.38f, 0.3f};  // forms.js
// forms.js FEEL: pull, noise, orbit, mist
struct Feel { float pull, noise, orbit, mist; };
static const Feel FEEL[F_COUNT] = {{1, 0, 1, 0}, {1, 0.1f, 2.6f, 0}, {0.75f, 0.25f, 0.5f, 0}, {1, 0.25f, 1, 0.5f}, {1, 0, 1, 0}, {1, 0, 1, 0}};
static const float WALL = 0.97f, CEIL = 2.7f;

void Pet::init(Grain *mem, int n, uint32_t seed) {
  rnd.s = seed;
  bed.rnd.s = seed + 1;
  bed.fresh(BED_START_ROWS);
  field.make(mem, n, seed + 2);
  poolActive = -1;
}

void Pet::load(const char *json) {
  Life l;
  l.born = l.attended = now;
  if (json && json[0]) {
    // the clock is life lived: carry it on from the record
    Life tmp;
    const char *s = strstr(json, "\"seen\":");
    double seen = s ? atof(s + 7) : 0;
    if (seen > now) now = seen;
    if (readLife(json, tmp, now)) l = tmp;
  }
  life = l;
}

void Pet::setForm(Form f) {
  if (f == form) return;
  form = f;
  since = 0;
  burst = 40;
}

void Pet::care(Care what) {
  if (!life.alive) {  // asleep, a touch only stirs it
    pres = fminf(1, pres + 0.34f);
    return;
  }
  bool fresh = joy < 0.3f;
  CareGain c = careNeeds(life.needs, what);
  if (fresh) life.xp = fmin(24.999, life.xp + c.xp);
  life.attended = now;
  life.skip = 0;
  joy = fmaxf(joy, (float)c.joy);
  if (what == CARE_FEED) fed = 1;
  if (what == CARE_PLAY) {
    play = 7;
    playT = 0;
    rest = false;
  }
  wantSave = true;
}

void Pet::needs(float dt, float energy) {
  bool resting = mood == MOOD_TIRED || rest;
  driftNeeds(life.needs, dt / 3600.0, !life.alive ? DOING_AWAY : resting ? DOING_RESTING : DOING_ACTIVE);
  mood = life.alive ? moodOf(life.needs, joy, mood) : MOOD_DEAD;
  if (mood == MOOD_TIRED) play = 0;
  if (rest && life.needs.rest > 0.98) rest = false;
  if (energy > 0.25f && life.alive) {
    swT += dt;
    if (swT > 2) {
      swT = 0;
      careNeeds(life.needs, CARE_SWIRL);
      joy = fmaxf(joy, 0.5f);
    }
  }
}

void Pet::fading(float dt, float energy) {
  float ft = (float)fadeOf(life, now);
  fade += fmaxf(-dt * 0.6f, fminf(dt * 0.35f, ft - fade));
  if (!life.alive) {
    pres = clampf(pres + dt * (energy * 0.3f - 0.02f), 0, 1);
    x = 0;
    y = bed.floorAt(0) + 0.05f;
    z = 0;
    if (pres >= 0.97f) {
      life.alive = true;
      life.born = now;
      mood = MOOD_CONTENT;
      care(CARE_STROKE);
      fade = 0;
      pres = 0;
      form = F_IDEOFORM;
      since = 0.9f;
      step_ = -1;
      vy = 0.3f;
    }
  } else if (fade >= 0.999f) {
    life.alive = false;
    wantSave = true;
  }
}

void Pet::grow(float dt) {
  int l = levelOf(life.xp);
  if (life.alive && fade < 0.2f) life.xp = fmin(24.999, life.xp + (dt / 86400.0) * growthRate(life.needs));
  if (l != level) {
    level = l;
    scale = 0.5f + 0.5f * fminf(1, (l - 1) / 11.0f);  // growth.js growthOf
    active = (int)roundf(field.n * (0.12f + 0.88f * powf((l - 1) / 24.0f, 0.8f)));
    if (l < FORM_AT[form] && fade < 0.2f) setForm(F_IDEOFORM);
    wantSave = true;
  }
}

// day.js, cut down to the forms here: fading, play, rest, loneliness, then the day's round
void Pet::day(float dt) {
  float lo = bed.floorAt(x) + 0.35f;
  auto anywhere = [&]() {
    goal[0] = rnd.range(-0.6f, 0.6f);
    goal[1] = rnd.range(lo, fmaxf(lo, 2.3f));
    goal[2] = rnd.range(-0.55f, 0.55f);
    age = 0;
  };
  float dist = sqrtf((goal[0] - x) * (goal[0] - x) + (goal[1] - y) * (goal[1] - y) + (goal[2] - z) * (goal[2] - z));
  if (fade > 0.43f) {
    setForm(F_VAPOUR);
    if (age > 5 || dist < 0.1f) anywhere();
  } else if (play > 0) {
    playT -= dt;
    if (playT <= 0) {
      Form ok[F_COUNT];
      int m = 0;
      for (int f = 0; f < F_COUNT; f++)
        if (level >= FORM_AT[f] && f != form && f != F_VAPOUR) ok[m++] = (Form)f;
      if (m) setForm(ok[(int)(rnd.next() * m)]);
      playT = 1.5f;
    }
    float an = t * 1.7f;
    goal[0] = fcos(an) * 0.45f;
    goal[1] = clampf(lo + 0.5f + 0.3f * fsin(t * 2.3f), lo, 2.3f);
    goal[2] = fsin(an) * 0.45f;
  } else if (mood == MOOD_TIRED || rest) {
    setForm(F_IDEOFORM);
    goal[1] = bed.floorAt(goal[0]) + 0.25f;
  } else if (mood == MOOD_LONELY) {
    if (level < FORM_AT[form]) setForm(F_IDEOFORM);
    goal[0] = 0;
    goal[1] = lo + 0.3f + 0.06f * fsin(t * 0.8f);
    goal[2] = 0.62f;  // the side nearest the viewer
  } else if (dist < 0.07f || age > 14 || step_ < 0) {
    if (dist < 0.07f && step_ >= 0) {
      dwell -= dt * (mood == MOOD_BORED ? 3 : 1);
      if (dwell > 0 || age < (mood == MOOD_BORED ? 0.9f : 2.4f)) return;
    }
    step_++;
    Form ok[F_COUNT];
    int m = 0;
    for (int f = 0; f < F_COUNT; f++)
      if (level >= FORM_AT[f] && f != F_VAPOUR && !(f == F_AMOEBA && level >= 8)) ok[m++] = (Form)f;
    Form f = m ? ok[step_ % m] : F_IDEOFORM;
    setForm(f);
    dwell = f == F_IDEOFORM ? 1.5f : f == F_FISH ? 0 : 3.0f;
    anywhere();
  }
}

void Pet::move(float dt) {  // move.js
  float dx = goal[0] - x, dy = goal[1] - y, dz = goal[2] - z;
  float d = sqrtf(dx * dx + dy * dy + dz * dz);
  if (d <= 0) d = 1;
  float m = since, sp = SPEED[form] * fminf(1, d * 6) * (m < 0.3f ? 2.4f : m < 1.3f ? 0.35f : 1);
  float ph = fmodf(t * 0.9f, 1.0f), medC = smf(0, 0.15f, ph) * (1 - smf(0.15f, 0.65f, ph));
  if (form == F_MEDUSA) sp *= 0.3f + 2.3f * medC;
  if (mood == MOOD_BORED) sp *= 1.5f;
  float a = fminf(1, dt * 3);
  vx += (dx / d * sp - vx) * a;
  vy += (dy / d * sp - vy) * a;
  vz += (dz / d * sp - vz) * a;
  x += vx * dt;
  y += vy * dt;
  z += vz * dt;
  float v = sqrtf(vx * vx + vz * vz);
  // unlike move.js the heading keeps little of the depth: on a flat screen a fish seen nose-on is a blob
  if (fabsf(vx) > 0.03f) {
    float t2 = atan2f(vz * 0.3f, vx) - yaw;
    t2 = atan2f(sinf(t2), cosf(t2));
    yaw += t2 * fminf(1, dt * 4);
  }
  float pt = form == F_FISH || form == F_VAPOUR ? clampf(atan2f(vy, v + 0.05f) * 0.7f, -0.7f, 0.7f) : 0;
  pitch += (pt - pitch) * fminf(1, dt * 3);
  x = clampf(x, -0.8f, 0.8f);
  z = clampf(z, -0.8f, 0.8f);
  y = clampf(y, -0.9f, 2.5f);
}

// skeleton.js: the bones of a form in its own frame (forward +x, up +y), then turned and placed
void Pet::body(float dt) {
  struct L { float a[3], b[3], ra, rb; };
  L l[MAXB];
  int n = 0;
  auto A = [&](float ax, float ay, float az, float bx, float by, float bz, float ra, float rb) {
    if (n < MAXB) l[n++] = {{ax, ay, az}, {bx, by, bz}, ra, rb};
  };
  // a limb as a waving chain (limbs.js, reduced to length, thickness, taper, wave size, count and speed)
  auto limb = [&](float rx, float ry, float rz, float dx, float dy, float dz, float len, float th, float taper, float amp,
                  float cnt, float speed, int j) {
    float px = rx, py = ry, pz = rz;
    for (int i = 1; i <= 4; i++) {
      float s = i / 4.0f, w = amp * s * fsin(t * speed + j * 1.9f - s * cnt);
      float qx = rx + dx * len * s - dy * w, qy = ry + dy * len * s + dx * w, qz = rz + dz * len * s + w * 0.5f;
      float r0 = fmaxf(0.007f, th * (1 - taper * (i - 1) / 4.0f) * 1.5f), r1 = fmaxf(0.007f, th * (1 - taper * s) * 1.5f);
      A(px, py, pz, qx, qy, qz, r0, r1);
      px = qx;
      py = qy;
      pz = qz;
    }
  };
  float ph = fmodf(t * 0.9f, 1.0f), medC = smf(0, 0.15f, ph) * (1 - smf(0.15f, 0.65f, ph));
  int limbs = 3 + (level - 1) / 4;
  if (limbs > 9) limbs = 9;
  switch (form) {
    case F_FISH: {
      auto sw = [&](float q) { return fsin(t * 5.5f - q * 9) * 0.035f * (0.25f - q) / 0.45f; };
      A(0.17f, 0, sw(0.17f), 0.02f, 0, sw(0.02f), 0.035f, 0.045f);
      A(0.02f, 0, sw(0.02f), -0.15f, 0, sw(-0.15f), 0.045f, 0.03f);
      static const float F[3][2] = {{0.1f, 0.11f}, {0.01f, 0.17f}, {-0.08f, 0.12f}};
      for (auto &f : F) {
        A(f[0], -f[1], sw(f[0]), f[0], 0, sw(f[0]), 0.03f, 0.042f);
        A(f[0], 0, sw(f[0]), f[0], f[1], sw(f[0]), 0.042f, 0.03f);
      }
      break;
    }
    case F_MEDUSA: {
      float R = 0.2f * (1 - 0.25f * medC), H = 0.15f * (1 + 0.25f * medC);
      for (int i = 0; i < 8; i++) {
        float a = i * 0.7854f, c = fcos(a), s = fsin(a), c2 = fcos(a + 0.7854f), s2 = fsin(a + 0.7854f);
        A(0, H - 0.02f, 0, c * R * 0.72f, H * 0.74f - 0.02f, s * R * 0.72f, 0.04f, 0.032f);
        A(c * R * 0.72f, H * 0.74f - 0.02f, s * R * 0.72f, c * R, -0.02f, s * R, 0.032f, 0.024f);
        A(c * R, -0.02f, s * R, c2 * R, -0.02f, s2 * R, 0.024f, 0.024f);
      }
      for (int j = 0; j < limbs && j < 6; j++) {
        float a = j * 6.283f / 6;
        limb(fcos(a) * R * 0.7f, -0.02f, fsin(a) * R * 0.7f, 0, -1, 0, 0.3f, 0.012f, 0.6f, 0.07f, 5, 2, j);
      }
      break;
    }
    case F_ORB: {
      float R = 0.13f * (1 + 0.07f * fsin(t * 1.3f));
      A(0, 0, 0, 0, 0, 0, R, R);
      A(0, 0, 0, 0, 0, 0, 0.04f, 0.04f);
      for (int i = 0; i < 6; i++) {
        float a = i * 1.0472f + t * 0.4f;
        A(fcos(a) * R, 0, fsin(a) * R, fcos(a + 1.0472f) * R, 0, fsin(a + 1.0472f) * R, 0.022f, 0.022f);
      }
      break;
    }
    case F_AMOEBA: {
      A(0, 0, 0, 0, 0, 0, 0.095f, 0.095f);
      for (int i = 0; i < 5; i++) {
        float a = i * 1.2566f + 0.3f * fsin(t * 0.3f + i), q = 0.5f + 0.5f * fsin(t * 0.55f + i * 2.1f);
        float r = 0.05f + 0.13f * q * q;
        A(0, 0, 0, fcos(a) * r, 0.03f * fsin(t * 0.4f + i * 1.7f), fsin(a) * r, 0.08f, 0.05f);
      }
      break;
    }
    case F_VAPOUR:
      for (int i = 0; i < 9; i++) {
        float y0 = 0.03f * fsin(t * 3 - i * 0.7f), y1 = 0.03f * fsin(t * 3 - (i + 1) * 0.7f);
        A(-0.07f * i, y0, 0, -0.07f * (i + 1), y1, 0, 0.058f - 0.005f * i, 0.058f - 0.005f * (i + 1));
      }
      break;
    default: {
      A(0, 0, 0, 0, 0, 0, 0.07f, 0.07f);
      for (int i = 0; i < 3; i++) {
        float a = i * 2.094f + t * 0.5f, c = fcos(a) * 0.06f, s = fsin(a) * 0.06f, h = (i - 1) * 0.05f;
        A(c, h, s, c, h, s, 0.045f, 0.045f);
      }
      for (int j = 0; j < limbs; j++) {
        float a = j * 6.283f / limbs;
        limb(fcos(a) * 0.05f, fsin(a) * 0.05f, 0, fcos(a), fsin(a), 0, 0.22f, 0.008f, 0.3f, 0.06f, 4, 2, j);
      }
    }
  }
  // turn, scale (1.5 * growth scale, as creature.js) and place; bone speeds from the last frame when the layout holds
  uint32_t sig = (uint32_t)form * 1000 + n;
  bool same = sk.sig == sig && dt > 0;
  float s = 1.5f * scale, hb = (0.05f + 0.14f * joy + 0.25f * fed) * beat * (mood == MOOD_TIRED ? 0.4f : 1);
  float cy = fcos(yaw), sy = fsin(yaw), cp = fcos(pitch), sp = fsin(pitch);
  float ey = y;
  for (int i = 0; i < n; i++) {
    Bone &b = sk.bone[i];
    for (int e = 0; e < 2; e++) {
      const float *src = e ? l[i].b : l[i].a;
      float *dst = e ? b.b : b.a, *vel = e ? b.vb : b.va;
      float lx = src[0] * s, ly = src[1] * s, lz = src[2] * s;
      float x1 = lx * cp - ly * sp, y1 = lx * sp + ly * cp;
      float w[3] = {x + x1 * cy - lz * sy, ey + y1, z + x1 * sy + lz * cy};
      for (int k = 0; k < 3; k++) {
        vel[k] = same ? (w[k] - dst[k]) / dt : 0;
        dst[k] = w[k];
      }
    }
    b.ra = l[i].ra * s * (1 + hb);
    b.rb = l[i].rb * s * (1 + hb);
    float dx = l[i].b[0] - l[i].a[0], dy = l[i].b[1] - l[i].a[1], dz = l[i].b[2] - l[i].a[2];
    float g = (l[i].ra + l[i].rb) / 2 + 0.012f;
    b.w = (sqrtf(dx * dx + dy * dy + dz * dz) + l[i].ra + l[i].rb) * g * g;
  }
  sk.n = n;
  sk.sig = sig;

  float f = fade, fallT = life.alive ? smf(0.75f, 1, f) : 1;
  fall += fmaxf(-dt * 0.45f, fminf(dt * 0.45f, fallT - fall));
  const Feel &fl = FEEL[form];
  float sp3 = sqrtf(vx * vx + vy * vy + vz * vz);
  float pull = since < 1.6f ? 0.15f + 0.85f * smf(0, 1.6f, since) : 1;  // morph.js in short: loose, then together
  FieldIn o;
  o.k = 70 * pull * (1 - 0.85f * smf(0.5f, 0.95f, f)) * fl.pull;
  o.noise = 1.6f * smf(0.2f, 0.8f, f) + fl.noise;
  o.orbit = 1.5f * fl.orbit * (mood == MOOD_TIRED ? 0.5f : 1) + 1.2f * joy;
  o.target = life.alive ? (int)roundf(active * (1 - fall)) : 0;
  o.beat = beat;
  o.aura = 0.24f * scale;
  o.shed = life.alive ? (60 * sp3 + 25 * fl.mist) * dt + burst : 0;
  o.rate = fmaxf(700, active * 0.6f);
  o.wall = WALL;
  o.ceil = CEIL;
  o.intake = 1;
  o.floorAt = [](void *c, float px) { return ((Bed *)c)->floorAt(px); };
  o.floorCtx = &bed;
  field.step(sk, dt, t, o);
  burst = 0;
}

// pool.js: what the body holds came out of the bed, and what it sheds goes back where it lands
void Pet::pool() {
  int bodyN = field.n, bedN = bed.total;
  int worth = (int)ceilf(bodyN / (0.25f * bedN));
  if (worth < 1) worth = 1;
  int held = (int)roundf((float)field.out / worth);
  if (held > bedN / 2) held = bedN / 2;
  int target = bedN - held;
  for (int k = 0; k < 16 && bed.count > target; k++)
    if (!bed.take()) break;
  for (int k = 0; k < 16 && bed.count < target; k++) {
    float at = field.nLanded ? field.landed[--field.nLanded] : rnd.range(-0.9f, 0.9f);
    if (!bed.give(at)) break;
  }
  if (bed.count >= target && field.nLanded > 48) field.nLanded = 0;
}

void Pet::step(float dt, const PetIn &in) {
  t += dt;
  now += dt * 1000.0;
  float bpm = mood == MOOD_TIRED ? 0.8f : mood == MOOD_JOYFUL ? 1.4f : mood == MOOD_BORED ? 1.25f : 1.1f;  // morph.js HEART
  beatPh = fmodf(beatPh + dt * bpm, 1.0f);
  beat = smf(0, 0.08f, beatPh) * (1 - smf(0.08f, 0.4f, beatPh));
  since += dt;
  age += dt;
  joy = fmaxf(0, joy - dt * 0.5f);
  fed = fmaxf(0, fed - dt * 0.8f);
  play = fmaxf(0, play - dt);
  float energy = in.shake;

  bed.step(in.gx, in.gy);
  bed.step(in.gx, in.gy);
  bed.phases(in.shake, dt);

  needs(dt, energy);
  grow(dt);
  fading(dt, energy);
  if (life.alive) {
    day(dt);
    move(dt);
    // the sand is solid to it: it stays above the heap
    y = fmaxf(y, bed.floorAt(x) + 0.12f);
  }
  body(dt);
  pool();
}
