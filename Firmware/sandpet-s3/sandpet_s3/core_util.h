// Small maths shared by the core. No Arduino, no heap in the loop.
#pragma once
#include <math.h>
#include <stdint.h>
#include <string.h>

static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float smf(float a, float b, float x) {  // util.js sm
  float t = clampf((x - a) / (b - a), 0.0f, 1.0f);
  return t * t * (3.0f - 2.0f * t);
}
// a parabolic sine, good to about 0.001: the body's grains need thousands a frame
static inline float fsin(float x) {
  x *= 0.15915494f;
  x -= floorf(x + 0.5f);
  float y = 8.0f * x * (1.0f - 2.0f * fabsf(x));
  return y * (0.775f + 0.225f * fabsf(y));
}
static inline float fcos(float x) { return fsin(x + 1.5707963f); }
struct Rng {
  uint32_t s = 99;
  float next() {
    s = s * 1664525u + 1013904223u;
    return (s >> 8) * (1.0f / 16777216.0f);
  }
  float range(float a, float b) { return a + next() * (b - a); }
};
