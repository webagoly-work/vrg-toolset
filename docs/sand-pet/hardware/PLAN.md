# Sand pet hardware: plan for a first physical pet

Plan only, written 2026-12-23. Nothing built or bought. Prices and stock were read that day and will change.
"Guess" and "estimate" mark what no datasheet or vendor page backs. Numbers in [brackets] point to the sources at the end.

## 0. Parts first (also the emulator's first target)

**Target board set: `sandpet-s3-t19`**

| Role | Exact part | Status | Price |
|---|---|---|---|
| Controller | ESP32-S3 N16R8 Dual USB-C, 44 pin (module ESP32-S3-WROOM-1-N16R8), Modulshop 1-2-23 | owned [1]; use one that is **not** the KI1 one | 4 300 Ft new [4] |
| Screen | 1.9" IPS, 170×320, ST7789, SPI: Hestore `IPS-1.9-ST7789-SPI-M` | **to buy** | 1 810 Ft, over 150 in stock [5] |
| Tilt, shake | GY-521 (MPU6050), I²C 0x68 | owned [1] | |
| Buttons ×4 | 12×12 mm push button (the LEDs inside stay unused) | owned, 10 pcs [1] | |
| Cell | Samsung INR18650-35E, **unprotected** [6], in a 1-cell spring holder | owned [1] | |
| Charger and 5 V boost | "18650 powerbank vezérlő 5 V 1.2 A", Modulshop 6-1-11 | owned, 2 pcs [1] | |
| Standoffs | M3 brass, 10 and 15 mm | owned [1] | |
| Clear plates ×2 | PETG or acrylic, 2 mm, 70×95 mm | to buy | about 1 000 Ft (guess) |
| Perfboard strip, slide switch | for the buttons and the 5 V lead | to buy | about 700 Ft (guess) |
| Clear PET film, copper tape | wrap and touch pads | to buy (tape optional) | about 800 Ft (guess) |
| 2 × 100 kΩ | battery gauge | optional, owned (unknown) | |

"Owned" means listed in the BuildTree stock list of 2026-10-09 [1]. Please confirm the parts are still free.
The spare ESP32-S3 count assumes the list's 3 boards: one is KI1's, leaving 2.

## 1. Wiring

### Screen options

| Option | Pixels, size | For | Against |
|---|---|---|---|
| **1.9" ST7789 (picked)** | 170×320; module 62×29 mm, window 23.7×43.7 mm [5] | Same length as the board; in stock in Hungary; cheap; least data per frame | Narrow |
| 1.28" round GC9A01 | 240×240; 40.4×37.5 mm, visible ⌀32.4 mm [7] | Looks like a creature's porthole | Small; corners of the bed are cut off. Modulshop 2 800 Ft but not orderable that day [8]; Mikromester 2 800 Ft, in stock [9] |
| 2.0" ST7789V (Waveshare) | 240×320; 58×35 mm, visible 30.6×40.8 mm [10] | Roomier | 41 % more data per frame; Hungarian stock not verified (Tavir showed about 2 550 Ft in a search result only) |
| 1.8" AMOLED S3 board (Waveshare) | 368×448, QSPI, with QMI8658 IMU and charging on board [11] | Best picture, little wiring | A different board, not your N16R8; two hardware versions with different drivers [11]; no Hungarian seller found; less "wiring on show" |
| 2.8" CYD | 240×320 | All in one | Classic ESP32, not S3; the owned 2.4" one has no PSRAM [1]; Modulshop's 2.8" (7 800 Ft) was not orderable [12] |

Alza refused the automatic fetch, so it was not checked.

### Pin table

Diagram: [`wiring.svg`](wiring.svg).

| GPIO | Goes to | Note |
|---|---|---|
| 12 | screen SCK | SPI2 fast (IO MUX) pin [2] |
| 11 | screen MOSI | same |
| 10 | screen CS | same |
| 9 | screen DC | |
| 8 | screen RES | |
| 7 | screen BLK | PWM. See the warning below |
| 4, 5 | IMU SDA, SCL | |
| 6 | IMU INT | can wake the chip |
| 15, 16, 17, 18 | stroke, feed, play, rest | to GND, internal pull-up |
| 1, 14 | touch pads A, B (optional) | TOUCH1, TOUCH14 [2] |
| 2 | battery gauge (optional) | ADC1 |
| 5Vin, GND | power module output | through the slide switch |
| 3V3, GND | screen VCC, IMU VCC | |

Left free on purpose: 0, 3, 45, 46 (strapping [2]); 19, 20 (USB [2]); 35, 36, 37 (taken by the octal PSRAM [2]);
43, 44 (USB-serial chip); 38 and 48 (the on-board RGB LED sits on one of them, depending on the board [3]).
Spare: 13, 21, 39–42, 47.

Before soldering, check:
- **Screen BLK pin.** The vendor gives 4 LEDs at 20 mA each [5]. If BLK feeds them directly, a GPIO cannot drive it: add a transistor (owned 2N2222 [1]).
- **Power module.** Its size, its protection and whether it switches off at low current are unknown.
- **Header order.** Read the silkscreen on your board; the clone may differ from the Espressif kit.

### Power

Recommended: **battery**, because tilting and shaking a pet on a cable does not work.
The board's regulator is a 1117 type (seen on the vendor photo [4]), which needs well over 3.3 V at its input, so the
bare cell cannot feed it: cell → power module → 5 V → `5Vin`.

- The 35E cell has **no protection of its own** [6]. Use it only once the module is shown to cut off on over-discharge and short circuit, or put an owned protected TP4056 board [1] between cell and module. Never use a heat gun near the cell.
- Espressif lists USB and the 5 V pin as mutually exclusive supplies [3]: switch the 5 V lead off before plugging in USB.
- Run time (estimate): chip 66–81 mA at 240 MHz, radio off [2], plus backlight up to 80 mA [5], about 150 mA in all. With an 85 % boost and a 3 400 mAh cell [6]: **about 11–13 hours**.

## 2. Sizes

| Part | mm (W × H × depth) | Source |
|---|---|---|
| Board | 25.4 × 62.7 × about 8 | outline of Espressif's DevKitC-1 [13]; that the clone matches is a guess, as is the depth |
| Module on it | 18.0 × 25.5 × 3.1 | [14] |
| Screen module | 29 × 62 × about 5 | [5]; depth a guess |
| Cell | ⌀18.5 × 65.2 | [6] |
| Cell holder | about 21 × 77 × 21 | guess |
| GY-521 | about 16 × 21 × 3 | guess |
| Power module | about 25 × 20 × 8 | guess |
| Button | 12 × 12 × about 8 | footprint [1]; height a guess |

**Object: about 70 × 95 × 34 mm, about 130 g (size and weight are estimates).**

```
front view (70 x 95)          side view (34 deep, buttons stick out ~5)
+------------------+          | front plate 2
|    [ screen  ]   |          | screen, button strip   ~8
|    [ 29 x 62 ]   |          | free space for wires   ~4
|    [         ]   |          | board | cell in holder ~21
|  (S) (F) (P) (R) |          | back plate 2
+------------------+          standoffs: 15 + 10 = 25 between the plates
```

Front layer: screen centred, four buttons in a row under it (4 × 12 mm + 3 gaps of 4 mm = 60 mm).
Back layer: board and cell side by side (25.4 + 21 = 46 mm), GY-521 and power module below or beside them.

## 3. v1: finished without a printed shell

A clear sandwich with a clear band round it: the whole pet is visible and nothing is loose.

**Materials:** two 2 mm clear plates, 4 standoff pairs (15 + 10 mm) with M3 screws, perfboard strip, silicone wire in a
few colours, clear PET film 35 mm wide, copper tape, double-sided foam tape, a small paper name card.

**Order**
1. Breadboard test: screen, then buttons, then IMU, then battery power. Measure BLK and the power module.
2. Cut and drill both plates as a pair (4 corner holes, then button holes in the front). PETG cracks less than acrylic.
3. Solder the buttons to the strip; check they line up with the holes.
4. Fix the screen and the strip behind the front plate. The screen looks through the clear plate, so it needs no window.
5. Fix board, IMU (flat, axes matching the screen), power module and holder to the back plate, USB ports facing an edge.
6. Solder the wires to length. No jumper plugs.
7. Join the plates with the standoffs, leaving slack for one wire loop so it opens like a book.
8. Put the cell in last. Test.
9. Wrap the sides with the film, leaving the USB, charge port and switch open. Tape it, do not shrink it.

**What makes it look meant**
- One colour per job, the same as in the diagram: red power, black ground, blue screen, green sensor, purple buttons.
- Wires run in straight lines with right-angle bends, tied in one bundle.
- Equal margins, rounded plate corners, all screws the same.
- The two copper touch pads sit symmetrically, like ears.
- A small card behind the free corner: the pet's name, "born" date and the pin legend.

## 4. The port

### What is kept, dropped, changed

| JS module | On the ESP |
|---|---|
| `creature` | Kept: the state and the order of a frame |
| `needs`, `tend`, `life`, `growth` | Kept, nearly line for line. Same record `{format: "vrg-sandpet-life", version: 2}`, stored in flash |
| `day`, `move`, `manners`, `spider`, `mind`, `morph`, `develop`, `aware` | Kept. Goals become 2D with a little depth; "hand" comes from the buttons and pads |
| `skeleton`, `forms`, `limbs`, `chain` | Kept, smaller: flat side view, fewer limbs and bones (about 60 bones in the test run) |
| `field` (the body's grains) | Kept: 2 048 grains instead of 8 192 |
| `bed`, `grains`, `matter`, `sand` | Dropped. Replaced by a 2D cell bed (below) |
| `cube`, `view`, `hand`, `table`, `anatomy`, `plates`, `arms`, `shaders`, the halo and skin, `say` | Dropped in v1 (`arms` and a one-line `say` can return) |

**Care:** the stroke, feed and play buttons call the same `tend` acts; rest toggles `rest`.
A shake above the energy limit counts as a swirl; tilt turns the pull on sand and body.

**Changes**
- **Numbers:** `float` everywhere (the S3 has a single-precision unit; a stray `double` is done in software). Fixed point only where it saves memory: cells as `uint8`, draw positions as `int16`. A table for `sin`.
- **No GC:** every array is allocated once at start; no `new`, strings or lists in the loop.
- **Frame loop:** fixed 30 Hz, `dt = 1/30`. Core 0 simulates and copies a small snapshot; core 1 draws and sends it by DMA.
- **Time:** there is no clock while the power is off. v1: off time does not count (no fading while off).

### Screen budget

| 170×320, 16 bit | |
|---|---|
| One frame | 108 800 bytes (870 400 bits) |
| SPI at 40 MHz | 21.8 ms, up to 46 fps |
| SPI at 62.5 MHz (the controller's limit, 16 ns [15]) | 13.9 ms |
| Framebuffer | one, in internal SRAM; PSRAM not needed |

Send the **whole frame** every time at 40 MHz. It fits 30 fps with no partial-redraw bookkeeping.

### CPU budget per grain

**Measured** here (Node 22, one core of a 2.1 GHz Xeon), the Homokkocka CPU solver [16] as sand:

| grains | 500 | 1 000 | 2 000 | 4 000 | 8 000 |
|---|---|---|---|---|---|
| ms per step | 2.1 | 4.9 | 10.5 | 21.9 | 46.4 |
| µs per grain | 4.1 | 4.9 | 5.3 | 5.5 | 5.8 |

**Estimate for the S3**, two ways:
1. By operations: about 150 neighbour candidates, then 2 iterations over about 30 neighbours for density, push and friction: about 10 000–11 000 cycles per grain, about **45 µs** at 240 MHz.
2. By scaling: CoreMark per S3 core is about 665 [2]; a desktop core is taken as about 40× that (guess) and JS as about 1.7× slower than C (guess): about **130 µs**.

With one core and about 25 ms per frame that is **200–550 grains**, about 900 at best on two cores. In a 3D cube that
reads as gravel, not sand. **Do not port the 3D solver.**

The same Homokkocka **phase rules** (`frontLevel`, `phaseTarget`, `relaxPhase`, agitation) cost little and can drive a
2D cell bed: each cell is empty or one grain with its own phase, and grains only move, so none is lost.

The pet's own body grains are cheap: `stepField` measured 0.09 µs per grain (same machine), about **2–2.5 µs on the
S3** (same scaling; an operation count of 400–600 cycles agrees).

| Per 33 ms frame (estimates) | ms |
|---|---|
| Core 0: body, 2 048 grains | 5 |
| Core 0: bed, 85×160 cells | 2–4 |
| Core 0: the rest of the creature | 2–10 |
| Core 1: draw | about 5 |
| Core 1: send (DMA; the buffer is busy meanwhile) | 22 |

Core 0 uses under 20 ms and core 1 about 27 ms. Memory: framebuffer 109 KB, body grains about 80 KB, bed under
30 KB, out of 512 KB SRAM [2].

### Recommendation

**`sandpet-s3-t19`: 1.9" ST7789 held upright, SPI 40 MHz, one full framebuffer, 30 fps, 2 048 body grains, a 2D bed of
85×160 cells (2 px each) about half full, so about 6 800 sand grains. Radio off.**

First thing to measure on real hardware: the time of `stepField` at 2 048 grains. Every S3 figure above is an estimate.

## Open questions for the Founder

| # | Question | Recommended answer |
|---|---|---|
| 1 | Screen: 1.9" upright, or the round one? | 1.9"; buy one |
| 2 | Battery or USB only? | Battery, after the power module passes its check; USB only for the breadboard |
| 3 | Is the sand a flat 2D bed acceptable instead of the 3D cube? | Yes; 3D does not fit this chip |
| 4 | Should the pet fade while switched off? | Not in v1. Add a DS3231 clock module (not in your list) if you want it |
| 5 | Are the listed parts still free (board, GY-521, buttons, cell, power module)? | Check the drawer before buying anything |
| 6 | Touch pads in v1? | Yes if you have copper tape; the stroke button works without |
| 7 | Sound (owned passive buzzer)? | Later |

## Sources

1. `Modder/vrg-buildtree-keszlet-2026-10-09.txt` (this repo)
2. [ESP32-S3 datasheet](https://documentation.espressif.com/esp32-s3_datasheet_en.pdf)
3. [ESP32-S3-DevKitC-1 user guide](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32s3/esp32-s3-devkitc-1/user_guide_v1.1.html)
4. [Modulshop: ESP32-S3 N16R8 board](https://modulshop.hu/esp32-s3-n16r8-dual-usb-c-44-pin)
5. [Hestore: IPS-1.9-ST7789-SPI-M](https://www.hestore.hu/prod_10049154.html)
6. [Modulshop: INR18650-35E](https://modulshop.hu/inr18650-35e-li-ion-akku-3400-mah-samsung)
7. [Waveshare: 1.28" LCD](https://www.waveshare.com/wiki/1.28inch_LCD_Module)
8. [Modulshop: round 240×240](https://modulshop.hu/12-szines-tft-lcd-kijelzo-kerek-240x240-spi-1280)
9. [Mikromester: GC9A01](https://www.mikromester.hu/gc9a01-kerek-1-28--szines-tft-lcd-kijelzo-modul--240x240--spi/)
10. [Waveshare: 2" LCD](https://www.waveshare.com/wiki/2inch_LCD_Module)
11. [Waveshare: ESP32-S3-Touch-AMOLED-1.8](https://docs.waveshare.com/ESP32-S3-Touch-AMOLED-1.8)
12. [Modulshop: LVGL 2.8"](https://modulshop.hu/esp32-wroom-lvgl-28-erintokijelzos-fejlesztomodul)
13. [Espressif DevKitC-1 board drawing](https://dl.espressif.com/dl/schematics/PCB_ESP32-S3-DevKitC-1_V1.1_20220429.pdf)
14. [ESP32-S3-WROOM-1 datasheet](https://documentation.espressif.com/esp32-s3-wroom-1_wroom-1u_datasheet_en.pdf)
15. [ST7789 datasheet](https://files.waveshare.com/upload/a/ae/ST7789_Datasheet.pdf)
16. `SandPet/ref/homokkocka/src/creator/homokkocka.js` on branch `dn/echo-homokkocka`; the pet modules on `claude/peaceful-tesla-ogtqkl`

The MPU6050 maker's datasheet could not be fetched; its facts here are from [1].
