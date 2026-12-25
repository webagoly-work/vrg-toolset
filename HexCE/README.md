# HexCE

A retro hexagon launcher for small Windows CE 4.2+ GPS units (320x240, ARM, touch), one 35 KB program with its own
apps: navigation starter, GPS logger, GPS clock, workshop pages, snake, lab report, colours. First target: the Mio M710.

**State: tested only in the simulated device (`test/ce-emu.js`), not on real hardware yet.** The simulator runs the real
ARM binary, but the Windows CE around it is our own fake.

## On the card

```
igo8\igo8.exe       <- HexCE (out\hexce.exe under this name, because the unit starts this path by itself)
igo8\igo8nav.exe    <- the original navigation program, renamed
HEXCE\muhely\*.txt  <- workshop pages, UTF-8; a line starting with # is a heading (at most 8 pages, 12 KB each)
HEXCE\naplo\        <- made by HexCE: YYYYMMDD.csv (GPS log), labor.txt (lab report)
HEXCE\szin.txt      <- made by HexCE: chosen colours
```

That the unit starts `igo8\igo8.exe` is an assumption. Always try it on a **spare card**. HexCE writes only inside `HEXCE\` on
the card; it reads the registry (`HKLM\init`) and the root folder for the lab report and changes nothing on the device.
`HEXCE\teszt-nmea.txt`, if present, replaces the GPS (for tests).

GPS logs hold places and times of real people: never commit them.

## Build and test

```bash
node HexCE/build.js <path to arm-wince-tcc.exe>     # or HEXCE_TCC=<path>
node --test HexCE/test/hexce.test.js                # 17 pass; HEXCE_SHOTS=<folder> saves pictures of the screens
```

## Compiler

TinyCC 0.9.27 (LGPL 2.1), from `https://download.savannah.gnu.org/releases/tinycc/`. It is not in the repo.

| File | SHA-256 |
|---|---|
| `tcc-0.9.27-win64-bin.zip` | `34a721949a2583fdff725312da092fa0f5f1f284b702e6f811c6954714faabb2` |
| `tcc-0.9.27.tar.bz2` | `de23af78fca90ce32dff2dd45b3432b2334740bb9bb7b05bf60fdbfc396ceb9c` |

Unpack both, write a `config.h` into the source folder with the two lines `#define TCC_VERSION "0.9.27"` and
`#define TCC_LIBTCC1 "libtcc1-wince.a"`, then:

```
tcc.exe -o arm-wince-tcc.exe tcc-0.9.27\tcc.c -DTCC_TARGET_PE -DTCC_TARGET_ARM -DTCC_ARM_EABI -DTCC_ARM_VFP -DONE_SOURCE=1
```

The processor has no floating point unit and there is no helper library, so the source uses no `float`, `/` or `%`
(`dv()` and `md()` instead).
