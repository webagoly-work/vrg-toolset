// needs.js, growth.js (levels) and life.js of the browser pet, ported. Doubles on purpose: a frame adds less than
// a float can hold (xp grows by about 4e-7 a frame). Times are milliseconds.
#pragma once
#include <stddef.h>

enum Care { CARE_STROKE, CARE_FEED, CARE_PLAY, CARE_SWIRL };
enum Mood { MOOD_DEAD, MOOD_TIRED, MOOD_LONELY, MOOD_BORED, MOOD_JOYFUL, MOOD_CONTENT };
enum Doing { DOING_ACTIVE, DOING_RESTING, DOING_AWAY };

struct Needs { double attention = 0.8, rest = 0.9, curiosity = 0.7; };
struct CareGain { double attention, rest, curiosity, xp, joy; };

void driftNeeds(Needs &n, double hours, Doing doing);
CareGain careNeeds(Needs &n, Care what);
double meanNeed(const Needs &n);
Mood moodOf(const Needs &n, double joy, Mood last);
double growthRate(const Needs &n);
int levelOf(double xp);

const double DAY_MS = 864e5;
const double FADE_DAYS = 14;
const int MAXLV = 25;

struct Life {
  double born = 1, attended = 1, xp = 7, skip = 0;
  bool alive = true;
  Needs needs;
};
double fadeOf(const Life &l, double now);
void awayLife(Life &l, double seen, double now);
// The record is the browser's: {"format":"vrg-sandpet-life","version":2,...}. Returns the length written, 0 if too small.
size_t dumpLife(const Life &l, double now, char *out, size_t cap);
// Reads version 1 or 2; refuses any other format or version and leaves l alone.
bool readLife(const char *json, Life &l, double now);
