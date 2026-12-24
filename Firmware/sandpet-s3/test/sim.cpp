// Runs the pet on a PC and writes screens as PPM files: ./sim <outdir>. The shots are what the firmware would send.
#include <stdio.h>

#include <chrono>

#include "../sandpet_s3/render.h"

static Grain mem[FIELD_MAX];
static Pet p;
static uint16_t fb[SCR_W * SCR_H];
static double simMs = 0, drawMs = 0;
static long frames = 0;

static void run(float sec, PetIn in = PetIn()) {
  using clk = std::chrono::steady_clock;
  for (int i = 0; i < sec * 30; i++, frames++) {
    auto a = clk::now();
    p.step(1.0f / 30, in);
    auto b = clk::now();
    renderFrame(p, fb);
    auto c = clk::now();
    simMs += std::chrono::duration<double, std::milli>(b - a).count();
    drawMs += std::chrono::duration<double, std::milli>(c - b).count();
  }
}
static void shot(const char *dir, const char *name) {
  char path[512];
  snprintf(path, sizeof path, "%s/%s.ppm", dir, name);
  FILE *f = fopen(path, "wb");
  if (!f) return;
  fprintf(f, "P6\n%d %d\n255\n", SCR_W, SCR_H);
  for (int i = 0; i < SCR_W * SCR_H; i++) {
    uint16_t c = fb[i];
    unsigned char rgb[3] = {(unsigned char)((c >> 11) << 3), (unsigned char)(((c >> 5) & 63) << 2), (unsigned char)((c & 31) << 3)};
    fwrite(rgb, 1, 3, f);
  }
  fclose(f);
  printf("%-10s level %d %-9s out %4d bed %d\n", name, p.level, FORM_NAME[p.form], p.field.out, p.bed.count);
}

int main(int argc, char **argv) {
  const char *dir = argc > 1 ? argv[1] : ".";
  p.init(mem, FIELD_MAX, 7);
  p.load("");
  run(1.2f);
  shot(dir, "1-ideoform");
  p.care(CARE_STROKE);
  for (int i = 0; i < 120 && !(p.form == F_FISH && p.since > 2); i++) run(0.25f);
  shot(dir, "2-fish");
  for (int i = 0; i < 160 && !(p.form == F_ORB && p.since > 2); i++) run(0.25f);
  shot(dir, "3-orb");
  PetIn tilt;
  tilt.gx = 0.75f;
  tilt.gy = 0.66f;
  run(3, tilt);
  shot(dir, "4-tilted");
  p.toggleWater();
  run(4);
  shot(dir, "5-water");
  printf("on this PC, ms a frame: sim %.2f, draw %.2f (the chip is many times slower)\n", simMs / frames, drawMs / frames);
}
