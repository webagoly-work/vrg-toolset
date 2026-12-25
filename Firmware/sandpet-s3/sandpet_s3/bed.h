// The bed: a 2D cell rule in place of the 3D solver. A cell is empty or one grain with its own phase (0 sand .. 1 water).
// Grains only swap places, so none is ever made or lost, except by take() and give(), which move them to and from the
// creature (pool.js). The phase rules are Homokkocka's (frontLevel, phaseTarget, relaxPhase, agitationStep).
#pragma once
#include "core_util.h"

const int BED_W = 85, BED_H = 160;
const float BED_CELL = 2.0f / BED_W;  // world units; x is -1..1, y is -1 at the floor of the screen
const int BED_START_ROWS = 80;
const float BED_TOP = -1.0f + BED_H * BED_CELL;

float frontLevel(float level, float h01);
float phaseTarget(float level, float h01, float agit);
float relaxPhase(float ph, float target, float dt);
float agitationStep(float a, float input, float dt);

struct Bed {
  uint8_t g[BED_W * BED_H];  // 0 empty, else the grain's shade 1..255; row 0 is the top of the screen
  uint8_t ph[BED_W * BED_H];
  uint8_t moved[(BED_W * BED_H + 7) / 8];
  int col[BED_W];  // grains in each column
  int count = 0, total = 0;
  float agit = 0, level = 0;  // level: what is asked for, 0 sand .. 1 water
  Rng rnd;

  void fresh(int rows);
  // one step under the pull (gx right, gy down the screen), each -1..1. Lying flat (both small), nothing falls.
  void step(float gx, float gy);
  void phases(float shake, float dt);
  float floorAt(float x) const;  // the top of the heap in that column, world y
  bool take();                   // one grain off the top of a column
  bool give(float x);            // one grain back onto the column at x
};
