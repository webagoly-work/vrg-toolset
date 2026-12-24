/* HexCE: a retro hexagon launcher for small Windows CE 4.2+ GPS units (320x240, ARM), with its own small apps.
   Rules of this file: no float and no '/' or '%' operator (the ARM build has no helper library), writes only below its
   own HEXCE folder on the card, never touches the device's memory or registry (reads only). */
#include "ce.h"
#define W 320
#define HH 240

/* ---------- small helpers ---------- */
void *memset(void *d, int c, u32 n) { u8 *p = d; while (n--) *p++ = c; return d; }
void *memcpy(void *d, const void *s, u32 n) { u8 *p = d; const u8 *q = s; while (n--) *p++ = *q++; return d; }
void *memmove(void *d, const void *s, u32 n) { u8 *p = d; const u8 *q = s; if (p < q) while (n--) *p++ = *q++; else { p += n; q += n; while (n--) *--p = *--q; } return d; }
static u32 rem_;
static u32 dv(u32 a, u32 b) { u32 q = 0, r = 0; int i; for (i = 31; i >= 0; i--) { r = (r << 1) | ((a >> i) & 1); if (r >= b) { r -= b; q |= 1u << i; } } rem_ = r; return q; }
static u32 md(u32 a, u32 b) { dv(a, b); return rem_; }
static int slen(const char *s) { int n = 0; while (s[n]) n++; return n; }
static void wcpy(u16 *d, const u16 *s) { while ((*d++ = *s++)); }
static void wcat(u16 *d, const u16 *s) { while (*d) d++; wcpy(d, s); }
static void w2a(char *d, const u16 *s, int max) { int i = 0; while (s[i] && i < max - 1) { d[i] = s[i] < 128 ? (char)s[i] : '?'; i++; } d[i] = 0; }
static char *putu(char *p, u32 v, int width) { char t[12]; int n = 0; do { v = dv(v, 10); t[n++] = '0' + rem_; } while (v); while (n < width) t[n++] = '0'; while (n) *p++ = t[--n]; *p = 0; return p; }
static char *puts_(char *p, const char *s) { while (*s) *p++ = *s++; *p = 0; return p; }

/* ---------- picture: 16-bit 565 frame buffer ---------- */
static u16 *fb; static H wnd, memdc;
#define RGB(r, g, b) (u16)((((r) >> 3) << 11) | (((g) >> 2) << 5) | ((b) >> 3))
enum { BG, PANEL, LINE, DIM, TEXT, ACC, WARM, OK_, CRIT, NCOL };
static const u16 themes[3][NCOL] = {
  { RGB(10,20,28), RGB(17,32,43), RGB(38,64,80), RGB(110,125,135), RGB(232,240,246), RGB(147,211,230), RGB(232,168,115), RGB(139,204,161), RGB(228,135,125) },
  { RGB(16,10,0), RGB(38,24,0), RGB(92,58,0), RGB(150,100,20), RGB(255,196,80), RGB(255,170,0), RGB(255,220,140), RGB(255,196,80), RGB(255,110,40) },
  { RGB(0,12,4), RGB(0,30,12), RGB(0,72,30), RGB(20,120,56), RGB(150,255,170), RGB(60,230,110), RGB(210,255,140), RGB(150,255,170), RGB(255,120,90) } };
static int theme;
#define C(x) themes[theme][x]
static void rect(int x, int y, int w, int h, u16 c) {
  int i; u16 *p;
  if (x < 0) { w += x; x = 0; } if (y < 0) { h += y; y = 0; } if (x + w > W) w = W - x; if (y + h > HH) h = HH - y;
  for (; h > 0; h--, y++) {
    p = fb + (y << 8) + (y << 6) + x; i = w;
    if (i > 0 && ((u32)p & 2)) { *p++ = c; i--; }
    if (i > 15) { u32 *q = (u32 *)p, cc = c | ((u32)c << 16); do { q[0] = cc; q[1] = cc; q[2] = cc; q[3] = cc; q[4] = cc; q[5] = cc; q[6] = cc; q[7] = cc; q += 8; i -= 16; } while (i > 15); p = (u16 *)q; }
    while (i-- > 0) *p++ = c;
  }
}
static void px(int x, int y, u16 c) { if ((u32)x < W && (u32)y < HH) fb[(y << 8) + (y << 6) + x] = c; }

/* 5x7 font, column bytes, bit 0 = top row; characters 32..126 */
static const u8 font[95][5] = {
{0,0,0,0,0},{0,0,0x5F,0,0},{0,7,0,7,0},{0x14,0x7F,0x14,0x7F,0x14},{0x24,0x2A,0x7F,0x2A,0x12},{0x23,0x13,8,0x64,0x62},{0x36,0x49,0x55,0x22,0x50},{0,5,3,0,0},
{0,0x1C,0x22,0x41,0},{0,0x41,0x22,0x1C,0},{0x14,8,0x3E,8,0x14},{8,8,0x3E,8,8},{0,0x50,0x30,0,0},{8,8,8,8,8},{0,0x60,0x60,0,0},{0x20,0x10,8,4,2},
{0x3E,0x51,0x49,0x45,0x3E},{0,0x42,0x7F,0x40,0},{0x42,0x61,0x51,0x49,0x46},{0x21,0x41,0x45,0x4B,0x31},{0x18,0x14,0x12,0x7F,0x10},{0x27,0x45,0x45,0x45,0x39},{0x3C,0x4A,0x49,0x49,0x30},{1,0x71,9,5,3},
{0x36,0x49,0x49,0x49,0x36},{6,0x49,0x49,0x29,0x1E},{0,0x36,0x36,0,0},{0,0x56,0x36,0,0},{8,0x14,0x22,0x41,0},{0x14,0x14,0x14,0x14,0x14},{0,0x41,0x22,0x14,8},{2,1,0x51,9,6},
{0x32,0x49,0x79,0x41,0x3E},{0x7E,0x11,0x11,0x11,0x7E},{0x7F,0x49,0x49,0x49,0x36},{0x3E,0x41,0x41,0x41,0x22},{0x7F,0x41,0x41,0x22,0x1C},{0x7F,0x49,0x49,0x49,0x41},{0x7F,9,9,9,1},{0x3E,0x41,0x49,0x49,0x7A},
{0x7F,8,8,8,0x7F},{0,0x41,0x7F,0x41,0},{0x20,0x40,0x41,0x3F,1},{0x7F,8,0x14,0x22,0x41},{0x7F,0x40,0x40,0x40,0x40},{0x7F,2,0xC,2,0x7F},{0x7F,4,8,0x10,0x7F},{0x3E,0x41,0x41,0x41,0x3E},
{0x7F,9,9,9,6},{0x3E,0x41,0x51,0x21,0x5E},{0x7F,9,0x19,0x29,0x46},{0x46,0x49,0x49,0x49,0x31},{1,1,0x7F,1,1},{0x3F,0x40,0x40,0x40,0x3F},{0x1F,0x20,0x40,0x20,0x1F},{0x3F,0x40,0x38,0x40,0x3F},
{0x63,0x14,8,0x14,0x63},{7,8,0x70,8,7},{0x61,0x51,0x49,0x45,0x43},{0,0x7F,0x41,0x41,0},{2,4,8,0x10,0x20},{0,0x41,0x41,0x7F,0},{4,2,1,2,4},{0x40,0x40,0x40,0x40,0x40},
{0,1,2,4,0},{0x20,0x54,0x54,0x54,0x78},{0x7F,0x48,0x44,0x44,0x38},{0x38,0x44,0x44,0x44,0x20},{0x38,0x44,0x44,0x48,0x7F},{0x38,0x54,0x54,0x54,0x18},{8,0x7E,9,1,2},{0xC,0x52,0x52,0x52,0x3E},
{0x7F,8,4,4,0x78},{0,0x44,0x7D,0x40,0},{0x20,0x40,0x44,0x3D,0},{0x7F,0x10,0x28,0x44,0},{0,0x41,0x7F,0x40,0},{0x7C,4,0x18,4,0x78},{0x7C,8,4,4,0x78},{0x38,0x44,0x44,0x44,0x38},
{0x7C,0x14,0x14,0x14,8},{8,0x14,0x14,0x18,0x7C},{0x7C,8,4,4,8},{0x48,0x54,0x54,0x54,0x20},{4,0x3F,0x44,0x40,0x20},{0x3C,0x40,0x40,0x20,0x7C},{0x1C,0x20,0x40,0x20,0x1C},{0x3C,0x40,0x30,0x40,0x3C},
{0x44,0x28,0x10,0x28,0x44},{0xC,0x50,0x50,0x50,0x3C},{0x44,0x64,0x54,0x4C,0x44},{0,8,0x36,0x41,0},{0,0,0x7F,0,0},{0,0x41,0x36,8,0},{8,4,8,0x10,8} };

/* reads one UTF-8 character; returns the base letter, *acc: 0 none, 1 acute, 2 two dots, 3 double acute */
static const char *next(const char *s, int *base, int *acc) {
  int c = (u8)*s++, i;
  static const u16 cp[18] = { 0xE1,0xE9,0xED,0xF3,0xFA,0xF6,0xFC,0x151,0x171,0xC1,0xC9,0xCD,0xD3,0xDA,0xD6,0xDC,0x150,0x170 };
  static const char b[19] = "aeiouououAEIOUOUOU"; static const u8 a[18] = { 1,1,1,1,1,2,2,3,3,1,1,1,1,1,2,2,3,3 };
  *acc = 0;
  if (c >= 0xC0 && c < 0xE0 && *s) { c = ((c & 31) << 6) | (*s++ & 63); for (i = 0; i < 18; i++) if (cp[i] == c) { *base = b[i]; *acc = a[i]; return s; } c = c == 0xB0 ? '\'' : c == 0xB2 ? '2' : '?'; }
  else if (c >= 0xE0) { while ((*s & 0xC0) == 0x80) s++; c = '-'; }
  *base = c; return s;
}
static int tlen(const char *s) { int n = 0, b, a; while (*s) { s = next(s, &b, &a); n++; } return n; }
static void text(int x, int y, const char *s, u16 c, int z) {
  int i, r, b, a, up;
  while (*s) {
    s = next(s, &b, &a);
    if (b >= 32 && b < 127) {
      const u8 *g = font[b - 32];
      for (i = 0; i < 5; i++) for (r = 0; r < 7; r++) if ((g[i] >> r) & 1) { if (a && b == 'i' && r < 2) continue; rect(x + i * z, y + r * z, z, z, c); }
      up = b >= 'A' && b <= 'Z' ? -2 : 0;
      if (a == 1) { rect(x + 3 * z, y + up * z, z, z, c); rect(x + 2 * z, y + (up + 1) * z, z, up ? 0 : z, c); if (up) rect(x + 2 * z, y - z, z, z / 1, c); }
      if (a == 2) { rect(x + z, y + (up ? -2 : 0) * z, z, z, c); rect(x + 3 * z, y + (up ? -2 : 0) * z, z, z, c); }
      if (a == 3) { rect(x + 2 * z, y + (up ? -2 : 0) * z, z, z, c); rect(x + 4 * z, y + (up ? -2 : 0) * z, z, z, c); rect(x + z, y + (up ? -1 : 1) * z, z, up ? z : 0, c); rect(x + 3 * z, y + (up ? -1 : 1) * z, z, up ? z : 0, c); }
    }
    x += 6 * z;
  }
}
static void center(int x, int y, const char *s, u16 c, int z) { text(x - (tlen(s) * 6 * z >> 1), y, s, c, z); }

/* flat-top hexagon, half width 38, half height 33 */
static void hex(int cx, int cy, u16 fill, u16 edge, int filled) {
  int dy, a, w, prev = -1;
  for (dy = -33; dy <= 33; dy++) {
    a = dy < 0 ? -dy : dy; w = 38 - dv(a * 19, 33);
    if (filled) rect(cx - w, cy + dy, w * 2 + 1, 1, fill);
    if (a == 33 || a == 32) rect(cx - w, cy + dy, w * 2 + 1, 1, edge);
    else { rect(cx - w, cy + dy, 2, 1, edge); rect(cx + w - 1, cy + dy, 2, 1, edge); }
    prev = w;
  }
}

/* ---------- icons 12x12, drawn doubled ---------- */
static const u16 icon[8][12] = {
  { 0x060,0x060,0x0F0,0x0F0,0x1F8,0x1F8,0x3FC,0x3FC,0x79E,0x606,0xC03,0x000 },  /* navigation arrow */
  { 0x000,0x01C,0x022,0x02A,0x022,0x01C,0x208,0x500,0x890,0x860,0x700,0x000 },  /* track */
  { 0x0F0,0x30C,0x462,0x462,0x861,0x861,0x87D,0x801,0x402,0x402,0x30C,0x0F0 },  /* clock */
  { 0x018,0x030,0x063,0x067,0x07E,0x0FC,0x1C0,0x380,0x700,0xE00,0xC00,0x000 },  /* wrench */
  { 0x000,0x3FC,0x606,0xC93,0x9D9,0x893,0x801,0x8F1,0xD9B,0x70E,0x000,0x000 },  /* gamepad */
  { 0x1F8,0x090,0x090,0x090,0x108,0x108,0x204,0x3FC,0x7FE,0x7FE,0x3FC,0x000 },  /* flask */
  { 0x060,0x264,0x7FE,0x39C,0x30C,0xF0F,0xF0F,0x30C,0x39C,0x7FE,0x264,0x060 },  /* gear */
  { 0x060,0x060,0x264,0x666,0xC63,0xC63,0xC03,0xC03,0xC03,0x606,0x3FC,0x0F0 } };/* power */
static void drawicon(int n, int cx, int cy, u16 c) { int x, y; for (y = 0; y < 12; y++) for (x = 0; x < 12; x++) if ((icon[n][y] >> (11 - x)) & 1) rect(cx - 12 + x * 2, cy - 12 + y * 2, 2, 2, c); }

/* ---------- files: everything lives in <folder of the exe>\HEXCE or, one level up, <card>\HEXCE ---------- */
static u16 self[300], home[300], card[300];
static void inhome(u16 *out, const u16 *rel) { wcpy(out, home); wcat(out, rel); }
static int exists(const u16 *p) { FIND f; H h = FindFirstFileW(p, &f); if (h == BAD) return 0; FindClose(h); return 1; }
static void setup(void) {
  int i, cut[2], n = 0; cut[0] = cut[1] = 0;
  GetModuleFileNameW(0, self, 290);
  for (i = 0; self[i]; i++) if (self[i] == '\\') { cut[1] = cut[0]; cut[0] = i; n++; }
  wcpy(card, self); card[cut[0]] = 0; wcpy(home, card); wcat(home, L"\\HEXCE");
  if (!exists(home)) { u16 up[300]; wcpy(up, self); up[n > 1 ? cut[1] : cut[0]] = 0; wcat(up, L"\\HEXCE"); if (exists(up)) { wcpy(home, up); } }
}
static int readall(const u16 *p, char *buf, int max) { u32 got = 0; H f = CreateFileW(p, 0x80000000, 1, 0, 3, 0, 0); if (f == BAD) return -1; ReadFile(f, buf, max - 1, &got, 0); buf[got] = 0; CloseHandle(f); return got; }
static int append(const u16 *p, const char *s, int fresh) { u32 n; int ok; H f = CreateFileW(p, 0x40000000, 0, 0, fresh ? 2 : 4, 0x80, 0); if (f == BAD) return 0; if (!fresh) SetFilePointer(f, 0, 0, 2); ok = WriteFile(f, s, slen(s), &n, 0); CloseHandle(f); return ok; }

/* ---------- GPS: finds the port itself, reads NMEA ---------- */
static H gps = 0; static int gport = -1, gbaud, gstate, gwait, glocked; static u32 gsim, gsimlen; static char simbuf[8192];
static char line[128]; static int linen;
static struct { int valid, sats, h, m, s, d, mo, y, kmh10; int lat, lon; u32 tick, count; } fix;
static const u32 bauds[5] = { 4800, 57600, 9600, 38400, 115200 };
static void portname(u16 *n, int i) { wcpy(n, i == 0 ? L"GPD0:" : L"COM0:"); if (i) n[3] = '0' + i; }
static void gclose(void) { if (gps) CloseHandle(gps); gps = 0; gstate = 0; glocked = 0; gport = -1; }
static int gopen(void) {
  u16 n[8]; DCB d; CTO t;
  portname(n, gport); gps = CreateFileW(n, 0x80000000, 0, 0, 3, 0, 0);
  if (gps == BAD) { gps = 0; return 0; }
  memset(&d, 0, sizeof d); d.size = 28; if (GetCommState(gps, &d)) { d.baud = bauds[gbaud]; d.bits = 8; d.parity = 0; d.stop = 0; SetCommState(gps, &d); }
  t.interval = 0xFFFFFFFF; t.mul = t.cons = t.wmul = t.wcons = 0; SetCommTimeouts(gps, &t);
  return 1;
}
static int hexv(int c) { return c >= '0' && c <= '9' ? c - '0' : c >= 'A' && c <= 'F' ? c - 55 : -1; }
static int two(const char *s) { return (s[0] - '0') * 10 + s[1] - '0'; }
static int coord(const char *s, int neg) { /* dddmm.mmmm -> degrees * 1000000 */
  int v = 0, frac = 0, k = 0, deg;
  while (*s >= '0' && *s <= '9') v = v * 10 + *s++ - '0';
  if (*s == '.') { s++; while (*s >= '0' && *s <= '9' && k < 4) { frac = frac * 10 + *s++ - '0'; k++; } }
  while (k++ < 4) frac *= 10;
  deg = dv(v, 100); v = deg * 1000000 + dv((rem_ * 10000 + frac) * 5, 3); return neg ? -v : v;
}
static int num10(const char *s) { int v = 0; while (*s >= '0' && *s <= '9') v = v * 10 + *s++ - '0'; v *= 10; if (*s == '.' && s[1] >= '0' && s[1] <= '9') v += s[1] - '0'; return v; }
static void nmea(void) {
  char *f[20]; int i, n = 0, sum = 0; char *p = line;
  if (*p != '$') return;
  for (p++; *p && *p != '*'; p++) sum ^= (u8)*p;
  if (*p != '*' || hexv(p[1]) * 16 + hexv(p[2]) != sum) return;
  glocked = 1; *p = 0; f[n++] = line + 1;
  for (p = line + 1; *p; p++) if (*p == ',') { *p = 0; if (n < 20) f[n++] = p + 1; }
  for (i = n; i < 20; i++) f[i] = "";
  if (f[0][2] == 'G' && f[0][3] == 'G' && f[0][4] == 'A') fix.sats = dv(num10(f[7]), 10);
  if (f[0][2] == 'R' && f[0][3] == 'M' && f[0][4] == 'C' && slen(f[1]) >= 6) {
    fix.h = two(f[1]); fix.m = two(f[1] + 2); fix.s = two(f[1] + 4); fix.valid = f[2][0] == 'A';
    if (slen(f[9]) == 6) { fix.d = two(f[9]); fix.mo = two(f[9] + 2); fix.y = 2000 + two(f[9] + 4); }
    if (fix.valid) { fix.lat = coord(f[3], f[4][0] == 'S'); fix.lon = coord(f[5], f[6][0] == 'W'); fix.kmh10 = dv(num10(f[7]) * 1852, 1000); }
    fix.tick = GetTickCount(); fix.count++;
  }
}
static void feed(const char *b, u32 n) { u32 i; for (i = 0; i < n; i++) { if (b[i] == '\n' || b[i] == '\r') { line[linen] = 0; if (linen) nmea(); linen = 0; } else if (linen < 126) line[linen++] = b[i]; else linen = 0; } }
static void gpoll(void) { /* every 200 ms */
  char b[512]; u32 n = 0; u16 p[300];
  if (gstate == 0) { inhome(p, L"\\teszt-nmea.txt"); gsim = 0; gsimlen = 0; n = readall(p, simbuf, sizeof simbuf); if ((int)n > 0) { gsimlen = n; gstate = 3; } else { gstate = 1; gport = 0; gbaud = 0; } return; }
  if (gstate == 3) { u32 e = gsim; while (e < gsimlen && simbuf[e] != '\n') e++; if (e < gsimlen) e++; feed(simbuf + gsim, e - gsim); gsim = e >= gsimlen ? 0 : e; return; }
  if (gstate == 1) { linen = 0; if (gopen()) { gstate = 2; gwait = 0; } else { gbaud = 0; if (++gport > 9) gport = 0; } return; }
  if (ReadFile(gps, b, sizeof b, &n, 0) && n) feed(b, n);
  if (!glocked && ++gwait > 8) { CloseHandle(gps); gps = 0; gstate = 1; if (++gbaud > 4) { gbaud = 0; if (++gport > 9) gport = 0; } }
}
static char *gpsline(char *o) {
  char *p = o; if (gstate == 3) return puts_(p, "GPS: teszt fájl");
  if (!glocked) { p = puts_(p, "GPS keresése "); if (gport == 0) p = puts_(p, "GPD0"); else { p = puts_(p, "COM"); p = putu(p, gport < 0 ? 0 : gport, 1); } p = puts_(p, " "); return putu(p, bauds[gbaud], 1); }
  p = puts_(p, fix.valid ? "GPS rendben, műhold: " : "GPS él, nincs még hely, műhold: "); return putu(p, fix.sats, 1);
}

/* ---------- time: Hungarian local time from GPS UTC ---------- */
static int mdays(int y, int m) { static const u8 d[12] = { 31,28,31,30,31,30,31,31,30,31,30,31 }; return m == 2 && !(y & 3) ? 29 : d[m - 1]; }
static int dow(int y, int m, int d) { static const u8 t[12] = { 0,3,2,5,0,3,5,1,4,6,2,4 }; if (m < 3) y--; return md(y + (y >> 2) - dv(y, 100) + dv(y, 400) + t[m - 1] + d, 7); }
static void local(SYSTEMTIME *t) {
  int sun3, sun10, sum;
  if (t->y < 2000 || t->mo < 1 || t->mo > 12) return;
  sun3 = 31 - dow(t->y, 3, 31); sun10 = 31 - dow(t->y, 10, 31);
  sum = (t->mo > 3 && t->mo < 10) || (t->mo == 3 && (t->d > sun3 || (t->d == sun3 && t->h >= 1))) || (t->mo == 10 && (t->d < sun10 || (t->d == sun10 && t->h < 1)));
  t->h += sum ? 2 : 1;
  if (t->h > 23) { t->h -= 24; if (++t->d > mdays(t->y, t->mo)) { t->d = 1; if (++t->mo > 12) { t->mo = 1; t->y++; } } }
  t->dow = dow(t->y, t->mo, t->d);
}

/* ---------- the screens ---------- */
enum { MENU = -1, NAV, LOG, CLOCK, SHOP, GAME, LAB, SET, EXIT };
static int app = MENU; static u32 frame; static char msg[80]; static int msgleft;
static const char *names[8] = { "NAVIGÁCIÓ", "GPS NAPLÓ", "GPS ÓRA", "MŰHELY", "JÁTÉK", "LABOR", "SZÍNEK", "KILÉPÉS" };
static const short tx[8] = { 160, 101, 219, 101, 219, 160, 42, 278 }, ty[8] = { 57, 91, 91, 158, 158, 191, 124, 124 };
static void say(const char *s) { puts_(msg, s); msgleft = 20; }
static H navproc;
static void startnav(void) {
  u16 p[300]; PROCINFO pi; const u16 *c[3]; int i;
  c[0] = L"\\igo8nav.exe"; c[1] = L"\\igo8\\igo8nav.exe"; c[2] = L"\\igo8\\igo8.exe";
  gclose();
  for (i = 0; i < 3; i++) {
    wcpy(p, card); wcat(p, c[i]); if (!exists(p)) continue;
    memset(&pi, 0, sizeof pi);
    if (CreateProcessW(p, 0, 0, 0, 0, 0, 0, 0, 0, &pi)) { if (pi.thread) CloseHandle(pi.thread); navproc = pi.proc; ShowWindow(wnd, 0); return; }
  }
  say("Nincs navigáció ezen a kártyán");
}

/* logger */
static int logging; static u32 logn, lastcount; static char logbuf[1024], *logp = logbuf; static u16 logname[300];
static void logflush(void) { if (logp != logbuf) { if (!append(logname, logbuf, 0)) { logging = 0; say("A kártya nem írható"); } logp = logbuf; *logp = 0; } }
static char *deg(char *p, int v) { u32 q, r; if (v < 0) { *p++ = '-'; v = -v; } q = dv(v, 1000000); r = rem_; p = putu(p, q, 1); *p++ = '.'; return putu(p, r, 6); } /* putu overwrites rem_ */
static void logstep(void) {
  if (!logging || fix.count == lastcount || !fix.valid || !fix.y) return;
  lastcount = fix.count;
  if (!logname[0]) {
    u16 f[16]; char a[12], *q = a; int i; q = putu(q, fix.y, 4); q = putu(q, fix.mo, 2); putu(q, fix.d, 2);
    for (i = 0; a[i]; i++) f[i] = a[i]; f[i] = 0;
    inhome(logname, L"\\naplo"); CreateDirectoryW(logname, 0); wcat(logname, L"\\"); wcat(logname, f); wcat(logname, L".csv");
    if (!exists(logname)) append(logname, "datum;ido_utc;szelesseg;hosszusag;kmh;muhold\r\n", 1);
  }
  logp = putu(logp, fix.y, 4); *logp++ = '-'; logp = putu(logp, fix.mo, 2); *logp++ = '-'; logp = putu(logp, fix.d, 2); *logp++ = ';';
  logp = putu(logp, fix.h, 2); *logp++ = ':'; logp = putu(logp, fix.m, 2); *logp++ = ':'; logp = putu(logp, fix.s, 2); *logp++ = ';';
  logp = deg(logp, fix.lat); *logp++ = ';'; logp = deg(logp, fix.lon); *logp++ = ';';
  logp = putu(logp, dv(fix.kmh10, 10), 1); *logp++ = '.'; logp = putu(logp, md(fix.kmh10, 10), 1); *logp++ = ';'; logp = putu(logp, fix.sats, 1); logp = puts_(logp, "\r\n");
  logn++; if (logp - logbuf > 700) logflush();
}

/* workshop pages: HEXCE\muhely\*.txt */
static u16 pages[8][64]; static int npages, page = -1, scroll, nlines; static char doc[12000];
static void listpages(void) {
  u16 p[300]; FIND f; H h; inhome(p, L"\\muhely\\*.txt"); npages = 0; h = FindFirstFileW(p, &f); if (h == BAD) return;
  do { int i = 0; while (f.name[i] && i < 63) { pages[npages][i] = f.name[i]; i++; } pages[npages][i] = 0; npages++; } while (npages < 8 && FindNextFileW(h, &f)); FindClose(h);
}
static void openpage(int i) { u16 p[300]; char *c; inhome(p, L"\\muhely\\"); wcat(p, pages[i]); if (readall(p, doc, sizeof doc) < 0) { say("Nem olvasható"); return; } page = i; scroll = 0; nlines = 1; for (c = doc; *c; c++) if (*c == '\n') nlines++; }

/* snake */
static u8 sx[260], sy[260]; static int slength, sdir, fx, fy, dead, best; static u32 seed = 7;
static int rnd(int n) { seed = seed * 1103515245 + 12345; return md((seed >> 16) & 0x7FFF, n); }
static void food(void) { int i, again; do { fx = rnd(20); fy = rnd(12); again = 0; for (i = 0; i < slength; i++) if (sx[i] == fx && sy[i] == fy) again = 1; } while (again); }
static void newgame(void) { int i; seed += GetTickCount(); slength = 4; sdir = 0; dead = 0; for (i = 0; i < 4; i++) { sx[i] = 8 - i; sy[i] = 6; } food(); }
static void snake(void) {
  int i, x, y; if (dead) return;
  x = sx[0] + (sdir == 0) - (sdir == 2); y = sy[0] + (sdir == 1) - (sdir == 3);
  if (x < 0 || x > 19 || y < 0 || y > 11) { dead = 1; return; }
  for (i = 0; i < slength - 1; i++) if (sx[i] == x && sy[i] == y) { dead = 1; return; }
  if (x == fx && y == fy && slength < 230) { slength++; for (i = slength - 1; i > 0; i--) { sx[i] = sx[i - 1]; sy[i] = sy[i - 1]; } sx[0] = x; sy[0] = y; food(); if (slength - 4 > best) best = slength - 4; return; }
  for (i = slength - 1; i > 0; i--) { sx[i] = sx[i - 1]; sy[i] = sy[i - 1]; } sx[0] = x; sy[0] = y;
}

/* lab: reads the device, can save a report on the card */
static char rep[8000]; static int replines;
static void report(void) {
  char *p = rep, a[270]; OSVER v; MEMSTAT m; FIND f; H h; int n = 0;
  memset(&v, 0, sizeof v); v.size = sizeof v; GetVersionExW(&v); m.len = sizeof m; GlobalMemoryStatus(&m);
  p = puts_(p, "Rendszer: "); p = putu(p, v.major, 1); *p++ = '.'; p = putu(p, v.minor, 1); p = puts_(p, " build "); p = putu(p, v.build & 0xFFFF, 1); p = puts_(p, " platform "); p = putu(p, v.platform, 1);
  p = puts_(p, "\nMemória: "); p = putu(p, m.avPhys >> 10, 1); p = puts_(p, " / "); p = putu(p, m.totPhys >> 10, 1); p = puts_(p, " KB szabad");
  p = puts_(p, "\nKijelző: "); p = putu(p, GetSystemMetrics(0), 1); *p++ = 'x'; p = putu(p, GetSystemMetrics(1), 1);
  p = puts_(p, "\nProgram: "); w2a(a, self, 260); p = puts_(p, a); p = puts_(p, "\n"); p = gpsline(p);
  p = puts_(p, "\nGyökér mappa:");
  h = FindFirstFileW(PC ? L"HEXCE\\*" : L"\\*", &f);
  if (h != BAD) { do { w2a(a, f.name, 60); if (a[0] == '.') continue; p = puts_(p, "\n  "); p = puts_(p, a); if (f.attr & 0x10) *p++ = '\\'; *p = 0; } while (++n < 40 && FindNextFileW(h, &f)); FindClose(h); }
#if !PC
  { H k; u16 nm[64]; u8 d[256]; u32 nl, dl, ty, i; /* HKLM\init: what the device starts by itself */
    if (RegOpenKeyExW((H)0x80000002, L"init", 0, 0, &k) == 0) { p = puts_(p, "\nIndulás (HKLM init):");
      for (i = 0; i < 40; i++) { nl = 60; dl = 250; memset(d, 0, 256); if (RegEnumValueW(k, i, nm, &nl, 0, &ty, d, &dl)) break; if (ty != 1) continue; p = puts_(p, "\n  "); w2a(a, nm, 40); p = puts_(p, a); p = puts_(p, " = "); w2a(a, (u16 *)d, 100); p = puts_(p, a); } RegCloseKey(k); } }
#endif
  puts_(p, "\n"); replines = 1; for (p = rep; *p; p++) if (*p == '\n') replines++;
}
static void savereport(void) { u16 p[300]; inhome(p, L"\\naplo"); CreateDirectoryW(p, 0); wcat(p, L"\\labor.txt"); say(append(p, rep, 1) ? "Mentve: naplo\\labor.txt" : "A kártya nem írható"); }

static void lines(const char *s, int skip, int y0, int y1) {
  char b[56]; int n, y = y0, bytes;
  while (*s && skip) if (*s++ == '\n') skip--;
  while (*s && y < y1) { n = 0; bytes = 0; while (*s && *s != '\n') { if (bytes < 53 && *s != '\r' && ((*s & 0xC0) == 0x80 || n < 51)) { if ((*s & 0xC0) != 0x80) n++; b[bytes++] = *s; } s++; } if (*s) s++; b[bytes] = 0;
    text(6, y, b[0] == '#' ? b + 1 : b, b[0] == '#' ? C(ACC) : C(TEXT), 1); y += 11; }
}
static void button(int x, int w, const char *s, u16 c) { rect(x, 216, w, 22, C(PANEL)); rect(x, 216, w, 1, c); rect(x, 237, w, 1, c); rect(x, 216, 1, 22, c); rect(x + w - 1, 216, 1, 22, c); center(x + (w >> 1), 224, s, c, 1); }
static void top(const char *t) { rect(0, 0, W, 20, C(PANEL)); rect(0, 20, W, 1, C(LINE)); text(6, 7, "< VISSZA", C(ACC), 1); center(160, 7, t, C(TEXT), 1); }
static void clocktext(char *o, int sec) { SYSTEMTIME t; char *p = o; GetSystemTime(&t); if (glocked && fix.y) { t.y = fix.y; t.mo = fix.mo; t.d = fix.d; t.h = fix.h; t.mi = fix.m; t.s = fix.s; } local(&t); p = putu(p, t.h, 2); *p++ = ':'; p = putu(p, t.mi, 2); if (sec) { *p++ = ':'; putu(p, t.s, 2); } }

static void draw(void) {
  char b[120], *p; int i, x, y;
  rect(0, 0, W, HH, C(BG));
  if (app == MENU) {
    static const short ex[5] = { 42, 42, 278, 278, 160 }, ey[5] = { 57, 191, 57, 191, 124 };
    for (i = 0; i < 5; i++) hex(ex[i], ey[i], 0, C(PANEL), 0);
    for (i = 0; i < 8; i++) { u16 c = i == EXIT ? C(CRIT) : i == NAV ? C(WARM) : C(ACC); hex(tx[i], ty[i], C(PANEL), c, 1); drawicon(i, tx[i], ty[i] - 8, c); center(tx[i], ty[i] + 11, names[i], C(TEXT), 1); }
    clocktext(b, 0); center(160, 109, "HEX", C(ACC), 3); center(160, 136, b, C(DIM), 1);
    if (logging) { rect(4, 230, 6, 6, C(CRIT)); text(13, 230, "NAPLÓ", C(DIM), 1); }
  } else if (app == LOG) {
    top("GPS NAPLÓ"); gpsline(b); text(6, 30, b, fix.valid ? C(OK_) : C(WARM), 1);
    p = putu(b, dv(fix.kmh10, 10), 1); center(130, 60, b, C(TEXT), 7); text(236, 95, "km/h", C(DIM), 2);
    p = deg(b, fix.lat); p = puts_(p, "  "); deg(p, fix.lon); center(160, 130, b, C(TEXT), 2);
    p = puts_(b, "Mentett pontok: "); putu(p, logn, 1); center(160, 165, b, C(DIM), 1); center(160, 180, "Helye: HEXCE\\naplo", C(DIM), 1);
    button(80, 160, logging ? "LEÁLLÍTÁS" : "NAPLÓZÁS INDÍTÁSA", logging ? C(CRIT) : C(OK_));
  } else if (app == CLOCK) {
    static const char *dn[7] = { "vasárnap", "hétfő", "kedd", "szerda", "csütörtök", "péntek", "szombat" }; SYSTEMTIME t;
    top("GPS ÓRA"); clocktext(b, 1); center(160, 70, b, C(ACC), 6);
    GetSystemTime(&t); if (glocked && fix.y) { t.y = fix.y; t.mo = fix.mo; t.d = fix.d; t.h = fix.h; } local(&t);
    p = putu(b, t.y, 4); p = puts_(p, "."); p = putu(p, t.mo, 2); p = puts_(p, "."); p = putu(p, t.d, 2); p = puts_(p, ". "); puts_(p, dn[t.dow < 7 ? t.dow : 0]); center(160, 130, b, C(TEXT), 2);
    gpsline(b); center(160, 170, b, C(DIM), 1); center(160, 190, glocked && fix.y ? "Forrás: GPS" : "Forrás: a készülék órája (még nem GPS)", glocked && fix.y ? C(OK_) : C(WARM), 1);
  } else if (app == SHOP) {
    top("MŰHELY");
    if (page < 0) { if (!npages) center(160, 110, "Nincs lap a HEXCE\\muhely mappában", C(WARM), 1); for (i = 0; i < npages; i++) { char *q; y = 28 + i * 26; rect(6, y, 308, 22, C(PANEL)); rect(6, y, 3, 22, C(ACC)); w2a(b, pages[i], 60); for (q = b; *q; q++) if (*q == '.') { *q = 0; break; } text(18, y + 8, b, C(TEXT), 1); } }
    else { lines(doc, scroll, 28, 210); button(6, 100, "FEL", scroll ? C(ACC) : C(LINE)); button(110, 100, "LISTA", C(ACC)); button(214, 100, "LE", scroll + 16 < nlines ? C(ACC) : C(LINE)); }
  } else if (app == GAME) {
    top("KÍGYÓ"); p = putu(b, slength - 4, 1); p = puts_(p, " / "); putu(p, best, 1); text(260, 7, b, C(WARM), 1);
    for (y = 0; y < 13; y++) for (x = 0; x < 21; x++) px(x * 16, 28 + y * 16, C(LINE));
    rect(fx * 16 + 4, 28 + fy * 16 + 4, 9, 9, C(WARM));
    for (i = 0; i < slength; i++) rect(sx[i] * 16 + 1, 29 + sy[i] * 16, 15, 15, i ? C(OK_) : C(ACC));
    if (dead) { rect(60, 90, 200, 60, C(PANEL)); rect(60, 90, 200, 2, C(CRIT)); center(160, 102, "VÉGE", C(CRIT), 2); center(160, 130, "Koppints az új játékhoz", C(TEXT), 1); } else center(160, 228, "bal fele: balra    jobb fele: jobbra", C(DIM), 1);
  } else if (app == LAB) {
    top("LABOR"); lines(rep, scroll, 28, 210); button(6, 100, "FEL", scroll ? C(ACC) : C(LINE)); button(110, 100, "MENTÉS", C(OK_)); button(214, 100, "LE", scroll + 16 < replines ? C(ACC) : C(LINE));
  }
  if (msgleft) { rect(30, 100, 260, 40, C(PANEL)); rect(30, 100, 260, 2, C(WARM)); rect(30, 138, 260, 2, C(WARM)); center(160, 117, msg, C(TEXT), 1); }
}

static void savetheme(void) { u16 p[300]; char b[2]; b[0] = '0' + theme; b[1] = 0; inhome(p, L"\\szin.txt"); append(p, b, 1); }
static void tap(int x, int y) {
  int i;
  if (app != MENU && y < 22 && x < 90) { if (app == SHOP && page >= 0) { page = -1; return; } app = MENU; return; }
  if (app == MENU) {
    for (i = 0; i < 8; i++) { int dx = x - tx[i], dy = y - ty[i]; if (dx < 0) dx = -dx; if (dy < 0) dy = -dy; if (dy <= 33 && dx <= 38 - (int)dv(dy * 19, 33)) break; }
    if (i == 8) return;
    if (i == EXIT) { logflush(); gclose(); PostQuitMessage(0); return; }
    if (i == NAV) { logflush(); startnav(); return; }
    if (i == SET) { theme = theme == 2 ? 0 : theme + 1; savetheme(); return; }
    app = i; scroll = 0;
    if (i == SHOP) { page = -1; listpages(); } if (i == GAME) newgame(); if (i == LAB) report();
  } else if (app == LOG && y > 212) { logging = !logging; if (!logging) logflush(); }
  else if (app == SHOP) {
    if (page < 0) { i = y < 28 ? 9 : dv(y - 28, 26); if (i < npages) openpage(i); }
    else if (y > 212) { if (x < 108) scroll = scroll > 14 ? scroll - 14 : 0; else if (x < 212) page = -1; else if (scroll + 16 < nlines) scroll += 14; }
  } else if (app == GAME) { if (dead) newgame(); else sdir = (sdir + (x < 160 ? 3 : 1)) & 3; }
  else if (app == LAB && y > 212) { if (x < 108) scroll = scroll > 14 ? scroll - 14 : 0; else if (x < 212) savereport(); else if (scroll + 16 < replines) scroll += 14; }
}
static int API proc(H w, u32 m, u32 wp, int lp) {
  PAINT ps; H dc; int before, i;
  if (m == 0x0F) { dc = BeginPaint(w, &ps); BitBlt(dc, 0, 0, W, HH, memdc, 0, 0, 0x00CC0020); EndPaint(w, &ps); return 0; }
  if (m == 0x14) return 1;
  if (m == 0x201) { if (msgleft) msgleft = 0; else tap(lp & 0xFFFF, (lp >> 16) & 0xFFFF); draw(); InvalidateRect(w, 0, 0); return 0; }
  if (m == 0x113) {
    frame++;
    if (navproc) { if (WaitForSingleObject(navproc, 0) == 0) { CloseHandle(navproc); navproc = 0; ShowWindow(w, 5); SetForegroundWindow(w); draw(); InvalidateRect(w, 0, 0); } return 0; }
    before = msgleft == 1; if (msgleft) msgleft--; i = fix.count;
    if (app == LOG || app == CLOCK || app == LAB || logging) gpoll();
    logstep(); if (app == GAME && (frame & 1)) { snake(); if (dead) before = 1; }
    if ((app == GAME && (frame & 1) && !dead) || before || ((app == LOG || app == CLOCK) && (i != (int)fix.count || !(frame & 3))) || (app == MENU && !(frame & 63))) { draw(); InvalidateRect(w, 0, 0); }
    return 0;
  }
  if (m == 0x02) { PostQuitMessage(0); return 0; }
  return DefWindowProcW(w, m, wp, lp);
}
void _start(void) {
  WNDCLASS c; MSG m; BMI bi; void *bits = 0; u16 p[300]; char b[8];
  setup(); inhome(p, L"\\szin.txt"); if (readall(p, b, 8) > 0 && b[0] >= '0' && b[0] <= '2') theme = b[0] - '0';
  memset(&bi, 0, sizeof bi); bi.size = 40; bi.w = W; bi.h = -HH; bi.planes = 1; bi.bits = 16; bi.comp = 3; bi.mask[0] = 0xF800; bi.mask[1] = 0x7E0; bi.mask[2] = 0x1F;
  memdc = CreateCompatibleDC(0); SelectObject(memdc, CreateDIBSection(memdc, &bi, 0, &bits, 0, 0)); fb = bits;
  if (fb) {
    memset(&c, 0, sizeof c); c.proc = proc; c.name = L"HexCE"; RegisterClassW(&c);
    draw(); wnd = CreateWindowExW(0, L"HexCE", L"HexCE", 0x90000000, 0, 0, PC ? W : GetSystemMetrics(0), PC ? HH : GetSystemMetrics(1), 0, 0, 0, 0);
    SetForegroundWindow(wnd); SetTimer(wnd, 1, 200, 0);
    while (GetMessageW(&m, 0, 0, 0) > 0) { TranslateMessage(&m); DispatchMessageW(&m); }
  }
  ExitProcess(0);
}
