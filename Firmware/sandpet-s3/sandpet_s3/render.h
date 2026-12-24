// One full frame into a 170x320 RGB565 buffer (native byte order).
#pragma once
#include "pet.h"

const int SCR_W = 170, SCR_H = 320;
void renderFrame(const Pet &p, uint16_t *fb);
