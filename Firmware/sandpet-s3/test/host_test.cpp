// The core on a PC: the same answers as the browser modules, and the facts the bed and the pet must keep.
#include <stdio.h>
#include <stdlib.h>

#include <vector>

#include "../sandpet_s3/pet.h"
#include "golden.h"

static int fails = 0, checks = 0;
#define OK(c, ...)                    \
  do {                                \
    checks++;                         \
    if (!(c)) {                       \
      if (++fails < 20) {             \
        printf("FAIL %s:%d ", __FILE__, __LINE__); \
        printf(__VA_ARGS__);          \
        printf("\n");                 \
      }                               \
    }                                 \
  } while (0)
static bool near(double a, double b, double e = 1e-6) { return fabs(a - b) <= e; }

static int cells(const Bed &b) {
  int n = 0;
  for (int i = 0; i < BED_W * BED_H; i++) n += b.g[i] != 0;
  return n;
}
static int colsSum(const Bed &b) {
  int n = 0;
  for (int c = 0; c < BED_W; c++) n += b.col[c];
  return n;
}
static Grain mem[FIELD_MAX];

static void parity() {
  for (auto &r : G_DRIFT) {
    Needs n{r[0], r[1], r[2]};
    driftNeeds(n, r[3], (Doing)(int)r[4]);
    OK(near(n.attention, r[5]) && near(n.rest, r[6]) && near(n.curiosity, r[7]), "drift %g %g", r[3], r[4]);
    OK(moodOf(n, 0, MOOD_CONTENT) == (Mood)(int)r[8], "mood %d %g", moodOf(n, 0, MOOD_CONTENT), r[8]);
    OK(near(growthRate(n), r[9]), "rate");
  }
  for (auto &r : G_AWAY) {
    Life l;
    l.born = l.attended = 1000;
    awayLife(l, 1000, 1000 + r[0] * 36e5);
    OK(near(l.xp, r[1]) && l.alive == (r[2] != 0), "away %g: xp %g %g", r[0], l.xp, r[1]);
    OK(near(l.needs.attention, r[3]) && near(l.needs.rest, r[4]) && near(l.needs.curiosity, r[5]), "away needs %g", r[0]);
  }
  for (auto &r : G_LEVEL) OK(levelOf(r[0]) == (int)r[1], "level %g", r[0]);
  for (auto &r : G_PHASE) {
    float t = phaseTarget(r[0], r[1], r[2]);
    OK(near(frontLevel(r[0], r[1]), r[5], 1e-5), "front");
    OK(near(t, r[6], 1e-5), "target %g %g", t, r[6]);
    OK(near(relaxPhase(r[3], t, r[4]), r[7], 1e-5), "relax");
    OK(near(agitationStep(r[2], 0.1f, r[4]), r[8], 1e-5), "agit");
  }
  Life l;
  OK(readLife(G_RECORD, l, 6000), "the browser's record is read");
  OK(near(l.xp, 11.25) && near(l.needs.rest, 0.5) && l.born == 5000, "its values");
  char out[320];
  Life back;
  OK(dumpLife(l, 7000, out, sizeof out) > 0 && readLife(out, back, 7000) && near(back.xp, l.xp), "round trip");
  OK(!readLife("{\"format\":\"other\",\"version\":2,\"born\":1}", back, 0), "another format is refused");
  OK(!readLife("{\"format\":\"vrg-sandpet-life\",\"version\":3,\"born\":1}", back, 0), "another version is refused");
  OK(!readLife("", back, 0), "empty is refused");
}

static void bed() {
  static Bed b;
  b.fresh(BED_START_ROWS);
  OK(b.total == 6800 && cells(b) == b.total, "half full: %d", b.total);
  const float pull[][2] = {{0, 1}, {1, 0}, {-0.7f, 0.7f}, {0, -1}, {0.3f, 0.9f}, {0, 0}};
  for (auto &g : pull) {
    for (int i = 0; i < 200; i++) {
      b.step(g[0], g[1]);
      b.phases(i < 30 ? 1.0f : 0.0f, 1.0f / 30);
    }
    OK(cells(b) == b.total && colsSum(b) == b.total, "no grain made or lost: %d", cells(b));
  }
  // pull to the right: the heap goes right
  b.fresh(BED_START_ROWS);
  for (int i = 0; i < 300; i++) b.step(1, 0);
  long moment = 0;
  for (int c = 0; c < BED_W; c++) moment += (long)c * b.col[c];
  // the start is centred on column 42; a slope stays, as sand keeps one
  OK(moment / b.total > 55 && b.col[BED_W - 1] > 4 * b.col[0], "slides right: centre %ld, edges %d %d", moment / b.total, b.col[0], b.col[BED_W - 1]);
  // water lies flatter than sand
  auto rough = [&](float level) {
    b.fresh(BED_START_ROWS);
    b.level = level;
    for (int i = 0; i < 60; i++) b.phases(0, 1.0f / 30);
    for (int i = 0; i < 60; i++) b.step(1, 0);
    for (int i = 0; i < 1200; i++) b.step(0, 1), b.phases(0, 1.0f / 30);
    int lo = 999, hi = 0;
    for (int c = 0; c < BED_W; c++) lo = b.col[c] < lo ? b.col[c] : lo, hi = b.col[c] > hi ? b.col[c] : hi;
    return hi - lo;
  };
  int sand = rough(0), water = rough(1);
  OK(water < sand && water <= 6, "water %d flat, sand %d", water, sand);
  b.level = 0;
  b.fresh(BED_START_ROWS);
  OK(b.take() && cells(b) == b.total - 1 && b.give(0.2f) && cells(b) == b.total, "take and give");
}

static void run(Pet &p, int frames, PetIn in = PetIn()) {
  for (int i = 0; i < frames; i++) {
    p.step(1.0f / 30, in);
    bool finite = isfinite(p.x + p.y + p.z);
    OK(finite && fabsf(p.x) <= 0.81f && p.y >= -1 && p.y <= 2.51f, "stays on the screen %g %g %g", p.x, p.y, p.z);
    if (!finite) return;
  }
}
static void conserve(const Pet &p, const char *what) {
  int worth = (int)ceil(p.field.n / (0.25 * p.bed.total)), held = (int)lround((double)p.field.out / worth);
  OK(cells(p.bed) == p.bed.count && abs(p.bed.count - (p.bed.total - held)) <= 40, "%s: bed %d, body holds %d of %d", what, p.bed.count, held, p.bed.total);
  for (int i = 0; i < p.field.n; i++) {
    const Grain &g = p.field.g[i];
    if (!isfinite(g.p[0] + g.p[1] + g.p[2])) {
      OK(false, "%s: a grain flew off", what);
      return;
    }
  }
}

static void pet() {
  static Pet p;
  p.init(mem, FIELD_MAX, 7);
  p.load("");
  run(p, 600);
  OK(p.level == 8 && p.life.alive, "a new life starts at step 8: %d", p.level);
  OK(p.field.bound > p.active / 2, "its grains gathered: %d of %d", p.field.bound, p.active);
  conserve(p, "after 20 s");
  p.care(CARE_FEED);
  OK(p.joy > 0.5f && p.fed == 1, "feeding");
  p.care(CARE_PLAY);
  run(p, 300);
  conserve(p, "after play");
  p.toggleRest();
  run(p, 90);
  OK(p.rest || p.life.needs.rest > 0.98, "resting");
  p.toggleRest();
  p.toggleWater();
  PetIn shake;
  shake.shake = 1;
  run(p, 60, shake);
  PetIn tilt;
  tilt.gx = 0.8f;
  tilt.gy = 0.6f;
  run(p, 200, tilt);
  conserve(p, "shaken and tilted");
  // every level and form
  for (int l = 1; l <= 25; l++) {
    p.life.xp = l - 0.5;
    run(p, 60);
    OK(p.level == l && FORM_AT[p.form] <= l, "level %d form %s", p.level, FORM_NAME[p.form]);
  }
  // left alone for longer than the fade clock it falls asleep; touches wake it
  p.life.skip = 20;
  run(p, 300);
  OK(!p.life.alive, "asleep");
  run(p, 150);
  OK(p.field.out < FIELD_MAX / 4, "its grains went back: %d", p.field.out);
  conserve(p, "asleep");
  for (int i = 0; i < 4; i++) p.care(CARE_STROKE);
  run(p, 5);
  OK(p.life.alive && p.life.skip == 0, "woken");
  // the save carries on
  char json[320];
  dumpLife(p.life, p.now, json, sizeof json);
  static Pet q;
  q.init(mem, FIELD_MAX, 8);
  q.load(json);
  OK(near(q.life.xp, p.life.xp, 1e-6) && q.now == floor(p.now + 0.5), "loaded: %g %g", q.now, p.now);
}

int main() {
  parity();
  bed();
  pet();
  printf("%d checks, %d failed\n", checks, fails);
  return fails ? 1 : 0;
}
