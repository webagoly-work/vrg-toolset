#include "life.h"

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static double cl(double x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

void driftNeeds(Needs &n, double hours, Doing doing) {
  static const double R[3][3] = {
      {-1.0 / 16, -1.0 / 0.6, -1.0 / 8},  // active
      {-1.0 / 16, 12, -1.0 / 8},          // resting
      {-1.0 / 16, 1, -1.0 / 8},           // away
  };
  n.attention = cl(n.attention + R[doing][0] * hours);
  n.rest = cl(n.rest + R[doing][1] * hours);
  n.curiosity = cl(n.curiosity + R[doing][2] * hours);
}

CareGain careNeeds(Needs &n, Care what) {
  static const CareGain C[4] = {
      {0.3, 0, 0, 0.02, 1},          // stroke
      {0.1, 0, 0.15, 0.06, 0.7},     // feed
      {0.15, -0.12, 0.45, 0.03, 1},  // play
      {0.1, 0, 0.25, 0.01, 0.5},     // swirl
  };
  const CareGain &c = C[what];
  if (c.attention != 0) n.attention = cl(n.attention + c.attention);
  if (c.rest != 0) n.rest = cl(n.rest + c.rest);
  if (c.curiosity != 0) n.curiosity = cl(n.curiosity + c.curiosity);
  return c;
}

double meanNeed(const Needs &n) { return (n.attention + n.rest + n.curiosity) / 3; }

Mood moodOf(const Needs &n, double joy, Mood last) {
  if (n.rest < 0.2 || (last == MOOD_TIRED && n.rest < 0.85)) return MOOD_TIRED;
  if (n.attention < 0.3) return MOOD_LONELY;
  if (n.curiosity < 0.3) return MOOD_BORED;
  return joy > 0.4 ? MOOD_JOYFUL : MOOD_CONTENT;
}

double growthRate(const Needs &n) { return 0.5 + 0.5 * meanNeed(n); }

int levelOf(double xp) {
  int l = 1 + (int)floor(xp);
  return l < 1 ? 1 : l > MAXLV ? MAXLV : l;
}

double fadeOf(const Life &l, double now) { return cl(((now - l.attended) / DAY_MS + l.skip) / FADE_DAYS); }

void awayLife(Life &l, double seen, double now) {
  double hours = (now - seen) / 36e5;
  if (hours < 0.05) return;
  if (!l.alive) return;
  double kept = 0.2 * FADE_DAYS * 24 - fmax(0.0, (seen - l.attended) / 36e5);
  kept = fmax(0.0, fmin(hours, kept));
  l.xp = fmin(fmax(l.xp + (kept / 24) * growthRate(l.needs), 0.0), MAXLV - 0.001);
  driftNeeds(l.needs, hours, DOING_AWAY);
  if (fadeOf(l, now) >= 1) l.alive = false;
}

size_t dumpLife(const Life &l, double now, char *out, size_t cap) {
  int n = snprintf(out, cap,
                   "{\"format\":\"vrg-sandpet-life\",\"version\":2,\"born\":%.0f,\"attended\":%.0f,\"alive\":%s,\"xp\":%.9f,"
                   "\"needs\":{\"attention\":%.9f,\"rest\":%.9f,\"curiosity\":%.9f},\"diary\":[],\"seen\":%.0f}",
                   l.born, l.attended, l.alive ? "true" : "false", l.xp, l.needs.attention, l.needs.rest, l.needs.curiosity, now);
  return n > 0 && (size_t)n < cap ? (size_t)n : 0;
}

// the value after "key": , or null. Enough for the flat record above and the browser's.
static const char *val(const char *j, const char *key) {
  char k[24];
  snprintf(k, sizeof k, "\"%s\"", key);
  const char *p = strstr(j, k);
  if (!p) return nullptr;
  p += strlen(k);
  while (*p == ' ' || *p == ':') p++;
  return p;
}
static bool num(const char *j, const char *key, double *out) {
  const char *p = val(j, key);
  if (!p) return false;
  char *end;
  double v = strtod(p, &end);
  if (end == p) return false;
  *out = v;
  return true;
}

bool readLife(const char *j, Life &l, double now) {
  if (!j) return false;
  const char *f = val(j, "format");
  double version = 0, born = 0;
  if (!f || strncmp(f, "\"vrg-sandpet-life\"", 18) != 0) return false;
  if (!num(j, "version", &version) || (version != 1 && version != 2)) return false;
  if (!num(j, "born", &born) || !(born > 0)) return false;
  Life r;
  r.born = born;
  double v;
  r.attended = num(j, "attended", &v) && v > 0 ? v : now;
  const char *a = val(j, "alive");
  r.alive = !(a && strncmp(a, "false", 5) == 0);
  r.xp = num(j, "xp", &v) ? fmin(fmax(v, 0.0), MAXLV - 0.001) : 0;
  if (num(j, "attention", &v)) r.needs.attention = cl(v);
  if (num(j, "rest", &v)) r.needs.rest = cl(v);
  if (num(j, "curiosity", &v)) r.needs.curiosity = cl(v);
  double seen;
  if (num(j, "seen", &seen) && seen > 0) awayLife(r, seen, now);
  l = r;
  return true;
}
