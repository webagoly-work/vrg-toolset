/* Minimal Win32 / Windows CE declarations, so one source builds with TinyCC for the device (ARM, coredll) and the PC (x86). */
#ifndef CE_H
#define CE_H
#ifdef __i386__
#define API __attribute__((stdcall))
#define PC 1
#else
#define API
#define PC 0
#endif
typedef unsigned char u8; typedef unsigned short u16; typedef unsigned int u32; typedef void *H;
typedef struct { u16 y, mo, dow, d, h, mi, s, ms; } SYSTEMTIME;
typedef struct { int l, t, r, b; } RECT;
typedef struct { u32 style; int (API *proc)(H, u32, u32, int); int cls, wnd; H inst, icon, cur, brush; const u16 *menu, *name; } WNDCLASS;
typedef struct { H wnd; u32 msg, wp; int lp; u32 time; int x, y; } MSG;
typedef struct { H dc; int erase; RECT rc; int restore, inc; u8 res[32]; } PAINT;
typedef struct { u32 size; int w, h; u16 planes, bits; u32 comp, image, xp, yp, used, imp, mask[3]; } BMI;
typedef struct { u32 len, load, totPhys, avPhys, totPage, avPage, totVirt, avVirt; } MEMSTAT;
typedef struct { u32 size, major, minor, build, platform; u16 csd[128]; } OSVER;
typedef struct { u32 size, baud, flags; u16 res, xon, xoff; u8 bits, parity, stop; char c[5]; u16 res1; } DCB;
typedef struct { u32 interval, mul, cons, wmul, wcons; } CTO;
typedef struct { H proc, thread; u32 pid, tid; } PROCINFO;
#if PC
typedef struct { u32 attr, ft[6], hi, lo, r0, r1; u16 name[260], alt[14]; } FIND;
#else
typedef struct { u32 attr, ft[6], hi, lo, oid; u16 name[260]; } FIND;
#endif
#define BAD ((H)-1)
u32 API GetModuleFileNameW(H, u16 *, u32);
H API CreateWindowExW(u32, const u16 *, const u16 *, u32, int, int, int, int, H, H, H, void *);
u16 API RegisterClassW(const WNDCLASS *);
int API DefWindowProcW(H, u32, u32, int);
int API GetMessageW(MSG *, H, u32, u32);
int API TranslateMessage(const MSG *);
int API DispatchMessageW(const MSG *);
void API PostQuitMessage(int);
H API BeginPaint(H, PAINT *);
int API EndPaint(H, const PAINT *);
int API InvalidateRect(H, const RECT *, int);
int API UpdateWindow(H);
u32 API SetTimer(H, u32, u32, void *);
int API ShowWindow(H, int);
int API SetForegroundWindow(H);
int API GetSystemMetrics(int);
H API CreateCompatibleDC(H);
H API CreateDIBSection(H, const BMI *, u32, void **, H, u32);
H API SelectObject(H, H);
int API BitBlt(H, int, int, int, int, H, int, int, u32);
void API GetSystemTime(SYSTEMTIME *);
u32 API GetTickCount(void);
void API GlobalMemoryStatus(MEMSTAT *);
int API GetVersionExW(OSVER *);
H API CreateFileW(const u16 *, u32, u32, void *, u32, u32, H);
int API ReadFile(H, void *, u32, u32 *, void *);
int API WriteFile(H, const void *, u32, u32 *, void *);
u32 API SetFilePointer(H, int, int *, u32);
int API CloseHandle(H);
int API CreateDirectoryW(const u16 *, void *);
H API FindFirstFileW(const u16 *, FIND *);
int API FindNextFileW(H, FIND *);
int API FindClose(H);
int API CreateProcessW(const u16 *, const u16 *, void *, void *, int, u32, void *, const u16 *, void *, PROCINFO *);
u32 API WaitForSingleObject(H, u32);
int API GetCommState(H, DCB *);
int API SetCommState(H, DCB *);
int API SetCommTimeouts(H, CTO *);
#if !PC
int RegOpenKeyExW(H, const u16 *, u32, u32, H *);
int RegEnumValueW(H, u32, u16 *, u32 *, u32 *, u32 *, u8 *, u32 *);
int RegCloseKey(H);
void ExitThread(u32);
#define ExitProcess ExitThread
#else
void API ExitProcess(u32);
#endif
#endif
