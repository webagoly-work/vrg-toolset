// field.js ported: the creature's grains. None has a fixed place; a grain is at rest in the bed, falling, or bound to
// one bone. Same states and forces; floats, and the per-grain constants packed in bytes to fit the chip.
#pragma once
#include "core_util.h"

const int FIELD_MAX = 2048, MAXB = 64, LANDED_MAX = 64;
enum { G_REST, G_FALL, G_BOUND };

struct Bone {
  float a[3], b[3], va[3], vb[3];
  float ra, rb, w;
};
struct Skeleton {
  int n = 0;
  uint32_t sig = 0;
  Bone bone[MAXB];
};
struct Grain {
  float p[3], v[3], rest[2], grey;
  int8_t ax[3], spin;
  uint8_t ph, rho, u0, st, here, bone;
};
struct FieldIn {
  float k, noise, orbit, shed, rate, beat, aura, wall, ceil, intake;
  int target;
  float (*floorAt)(void *, float x);
  void *floorCtx;
};
struct Field {
  int n = 0, bound = 0, out = 0, cursor = 0, nLanded = 0;
  uint32_t sig = 0, frame = 0;
  float owed = 0, owedIn = 0, tempo = 1, tT = 0;
  float landed[LANDED_MAX];  // x of the grains that came to rest since this was last emptied
  Grain *g = nullptr;        // n of them, given by the caller
  int count[MAXB];
  Rng rnd;

  void make(Grain *mem, int n, uint32_t seed);
  void step(const Skeleton &K, float dt, float t, const FieldIn &o);
};
