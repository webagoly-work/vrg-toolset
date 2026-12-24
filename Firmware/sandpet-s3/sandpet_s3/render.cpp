#include "render.h"

static inline uint16_t rgb(int r, int g, int b) { return (uint16_t)(((r & 0xf8) << 8) | ((g & 0xfc) << 3) | (b >> 3)); }
static inline int mix(int a, int b, int t) { return a + ((b - a) * t >> 8); }

static void box(uint16_t *fb, int x, int y, int w, int h, uint16_t c) {
  for (int j = y; j < y + h; j++) {
    if (j < 0 || j >= SCR_H) continue;
    for (int i = x; i < x + w; i++)
      if (i >= 0 && i < SCR_W) fb[j * SCR_W + i] = c;
  }
}

void renderFrame(const Pet &p, uint16_t *fb) {
  const uint16_t back = rgb(3, 10, 14);
  for (int i = 0; i < SCR_W * SCR_H; i++) fb[i] = back;
  // the creature's glow
  int cx = (int)((p.x + 1) * 85), cy = SCR_H - (int)((p.y + 1) * 85);
  float glow = p.life.alive ? (0.22f + 0.2f * p.beat + 0.5f * p.joy + 0.6f * p.fed) * (p.mood == MOOD_TIRED ? 0.45f : 1) : 0.3f + 0.7f * p.pres;
  const int R = 26;
  for (int j = -R; j <= R; j++)
    for (int i = -R; i <= R; i++) {
      int x = cx + i, y = cy + j, d2 = i * i + j * j;
      if (x < 0 || x >= SCR_W || y < 0 || y >= SCR_H || d2 >= R * R) continue;
      float a = 1 - d2 / (float)(R * R);
      int k = (int)(90 * glow * a * a);
      fb[y * SCR_W + x] = rgb(3 + k / 2, 10 + k, 14 + k);
    }
  // the bed: each cell 2x2, ochre as sand, blue as water
  for (int r = 0; r < BED_H; r++)
    for (int c = 0; c < BED_W; c++) {
      int i = r * BED_W + c;
      uint8_t s = p.bed.g[i];
      if (!s) continue;
      int ph = p.bed.ph[i], v = (s % 48) - 24;
      uint16_t col = rgb(mix(178 + v, 30 + v / 2, ph), mix(132 + v, 120 + v, ph), mix(70 + v / 2, 190 + v, ph));
      uint16_t *q = fb + (r * 2) * SCR_W + c * 2;
      q[0] = q[1] = q[SCR_W] = q[SCR_W + 1] = col;
    }
  // the body's grains: nearer ones brighter; the far side drawn smaller
  for (int i = 0; i < p.field.n; i++) {
    const Grain &q = p.field.g[i];
    if (q.st == G_REST) continue;
    int x = (int)((q.p[0] + 1) * 85), y = SCR_H - 1 - (int)((q.p[1] + 1) * 85);
    int lum = 190 + (int)(60 * clampf(q.p[2], -1, 1)), grey = (int)(q.grey * 255);
    int fadeW = (int)(255 * smf(0.36f, 0.5f, p.fade));
    int rr = mix(mix(lum / 2, 150, grey), lum, fadeW), gg = mix(mix(lum, 140, grey), lum, fadeW), bb = mix(mix(lum, 120, grey), lum, fadeW);
    box(fb, x, y, q.p[2] > -0.1f ? 2 : 1, q.p[2] > -0.1f ? 2 : 1, rgb(rr, gg, bb));
  }
  // three needs, as short bars at the top: attention, rest, curiosity
  const double n[3] = {p.life.needs.attention, p.life.needs.rest, p.life.needs.curiosity};
  const uint16_t col[3] = {rgb(230, 110, 120), rgb(110, 150, 240), rgb(230, 200, 90)};
  for (int k = 0; k < 3; k++) {
    box(fb, 6 + k * 55, 4, 48, 3, rgb(30, 40, 46));
    box(fb, 6 + k * 55, 4, (int)(48 * n[k]), 3, col[k]);
  }
  if (p.rest) box(fb, SCR_W / 2 - 3, 11, 6, 6, rgb(110, 150, 240));
}
