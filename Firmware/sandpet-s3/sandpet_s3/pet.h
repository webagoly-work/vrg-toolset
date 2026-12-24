// The creature and its frame: tend.js, the day, the movement and the bodies of a few forms, over the bed and the field.
#pragma once
#include "bed.h"
#include "field.h"
#include "life.h"

enum Form { F_IDEOFORM, F_ORB, F_AMOEBA, F_VAPOUR, F_FISH, F_MEDUSA, F_COUNT };
extern const int FORM_AT[F_COUNT];
extern const char *const FORM_NAME[F_COUNT];

struct PetIn {
  float gx = 0, gy = 1;  // the pull in the screen's plane, down = +y
  float shake = 0;       // 0..1
};

struct Pet {
  Life life;
  Bed bed;
  Field field;
  Skeleton sk;
  // state (creature.js E)
  float x = 0, y = 0.9f, z = 0, vx = 0, vy = 0, vz = 0, yaw = 0, pitch = 0;
  float goal[3] = {0, 0.9f, 0};
  float since = 0.9f, age = 0, dwell = 0, joy = 0, fed = 0, play = 0, playT = 0, swT = 0, fade = 0, fall = 0, pres = 0;
  float t = 0, beatPh = 0, beat = 0, burst = 0, scale = 0.5f;
  Form form = F_IDEOFORM;
  Mood mood = MOOD_CONTENT;
  int level = 0, active = 0, step_ = -1, poolActive = -1;
  bool rest = false, wantSave = false;
  double now = 1;  // ms of life lived; off time does not count (PLAN.md)
  Rng rnd;

  void init(Grain *mem, int n, uint32_t seed);
  void load(const char *json);
  void care(Care what);
  void toggleRest() { rest = !rest; }
  void toggleWater() { bed.level = bed.level > 0.5f ? 0.0f : 1.0f; }
  void step(float dt, const PetIn &in);

 private:
  void setForm(Form f);
  void grow(float dt);
  void needs(float dt, float energy);
  void fading(float dt, float energy);
  void day(float dt);
  void move(float dt);
  void body(float dt);
  void pool();
};
