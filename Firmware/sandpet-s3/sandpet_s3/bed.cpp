#include "bed.h"

float frontLevel(float level, float h01) {
  float t = clampf(level * 1.6f - 0.6f * (1 - clampf(h01, 0, 1)), 0, 1);
  return t * t * (3 - 2 * t);
}
float phaseTarget(float level, float h01, float agit) {
  float a = frontLevel(level, h01), b = smf(0.25f, 1.0f, agit);
  return a > b ? a : b;
}
float relaxPhase(float ph, float target, float dt) {
  float tau = target > ph ? 0.35f : 0.9f;
  return ph + (target - ph) * (1 - expf(-dt / tau));
}
float agitationStep(float a, float input, float dt) {
  float d = a * expf(-dt / 0.6f);
  return d > input ? d : input;
}

void Bed::fresh(int rows) {
  memset(g, 0, sizeof g);
  memset(ph, 0, sizeof ph);
  memset(col, 0, sizeof col);
  count = 0;
  for (int r = BED_H - rows; r < BED_H; r++)
    for (int c = 0; c < BED_W; c++) {
      g[r * BED_W + c] = (uint8_t)(1 + rnd.next() * 254);
      col[c]++;
      count++;
    }
  total = count;
}

void Bed::step(float gx, float gy) {
  float m = sqrtf(gx * gx + gy * gy);
  if (m < 0.25f) return;
  // the two of the eight directions either side of the pull, one picked by how near it is
  static const int8_t DX[8] = {0, 1, 1, 1, 0, -1, -1, -1}, DY[8] = {1, 1, 0, -1, -1, -1, 0, 1};
  float a = atan2f(gx, gy) * (4.0f / 3.14159265f);
  if (a < 0) a += 8;
  int lo = (int)a;
  int d = (lo + (rnd.next() < a - lo ? 1 : 0)) & 7;
  memset(moved, 0, sizeof moved);
  // walk from the downhill side, so a heap moves as one
  bool bottomUp = DY[d] >= 0, rightLeft = DX[d] > 0 || (DX[d] == 0 && rnd.next() < 0.5f);
  for (int rr = 0; rr < BED_H; rr++) {
    int r = bottomUp ? BED_H - 1 - rr : rr;
    for (int cc = 0; cc < BED_W; cc++) {
      int c = rightLeft ? BED_W - 1 - cc : cc;
      int i = r * BED_W + c;
      if (!g[i] || (moved[i >> 3] & (1 << (i & 7)))) continue;
      bool wet = ph[i] > 127;
      int side = rnd.next() < 0.5f ? 1 : 7;
      int tries[5] = {d, (d + side) & 7, (d + 8 - side) & 7, (d + 2 * side) & 7, (d + 16 - 2 * side) & 7};
      int nt = wet ? 5 : 3;
      for (int k = 0; k < nt; k++) {
        int c2 = c + DX[tries[k]], r2 = r + DY[tries[k]];
        if (c2 < 0 || c2 >= BED_W || r2 < 0 || r2 >= BED_H) continue;
        int j = r2 * BED_W + c2;
        if (g[j]) continue;
        g[j] = g[i];
        ph[j] = ph[i];
        g[i] = 0;
        ph[i] = 0;
        moved[j >> 3] |= 1 << (j & 7);
        col[c]--;
        col[c2]++;
        break;
      }
    }
  }
}

void Bed::phases(float shake, float dt) {
  float in = 0.6f * shake;  // agitationInput with only the shake: ks = 0.6
  agit = agitationStep(agit, in, dt);
  float melt = 1 - expf(-dt / 0.35f), settle = 1 - expf(-dt / 0.9f);
  float deep = BED_START_ROWS;
  for (int r = 0; r < BED_H; r++) {
    float h01 = clampf((BED_H - r - 0.5f) / deep, 0, 1);
    float t = phaseTarget(level, h01, agit) * 255.0f;
    for (int c = 0; c < BED_W; c++) {
      int i = r * BED_W + c;
      if (!g[i]) continue;
      float d = t - ph[i];
      float s = d * (d > 0 ? melt : settle);
      // round away from zero, so a byte still gets there
      int v = ph[i] + (int)(s > 0 ? ceilf(s) : floorf(s));
      ph[i] = (uint8_t)(v < 0 ? 0 : v > 255 ? 255 : v);
    }
  }
}

float Bed::floorAt(float x) const {
  int c = (int)((x + 1) / BED_CELL);
  c = c < 0 ? 0 : c >= BED_W ? BED_W - 1 : c;
  return -1.0f + col[c] * BED_CELL;
}

bool Bed::take() {
  int start = (int)(rnd.next() * BED_W);
  for (int k = 0; k < BED_W; k++) {
    int c = (start + k) % BED_W;
    for (int r = 0; r < BED_H; r++) {
      int i = r * BED_W + c;
      if (!g[i]) continue;
      g[i] = 0;
      ph[i] = 0;
      col[c]--;
      count--;
      return true;
    }
  }
  return false;
}

bool Bed::give(float x) {
  int at = (int)((x + 1) / BED_CELL);
  at = at < 0 ? 0 : at >= BED_W ? BED_W - 1 : at;
  for (int k = 0; k < BED_W; k++) {  // the column, then its neighbours outward
    int c = at + ((k & 1) ? (k + 1) / 2 : -(k / 2));
    if (c < 0 || c >= BED_W) c = (at + k) % BED_W;
    int r = BED_H - 1 - col[c];
    while (r >= 0 && g[r * BED_W + c]) r--;
    if (r < 0) continue;
    g[r * BED_W + c] = (uint8_t)(1 + rnd.next() * 254);
    ph[r * BED_W + c] = 0;
    col[c]++;
    count++;
    return true;
  }
  return false;
}
