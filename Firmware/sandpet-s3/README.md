# Sand pet on an ESP32-S3 (board set `sandpet-s3-t19`)

First firmware for the physical Sand pet: a half-full bed of sand (or water) on a 1.9" screen, and a creature that
builds itself out of the bed's grains. Parts, wiring and the reasons are in
[`docs/sand-pet/hardware/PLAN.md`](../../docs/sand-pet/hardware/PLAN.md) and
[`wiring.svg`](../../docs/sand-pet/hardware/wiring.svg).

**State (2026-12-24): it compiles and its rules pass tests on a PC. It has never run on a board**, and no parts have
been bought.

## Build and flash

Arduino core for ESP32 4.0.0 (built here with arduino-cli 1.6.1), no extra libraries.

```bash
FQBN=esp32:esp32:esp32s3:FlashSize=16M,PSRAM=opi,PartitionScheme=app3M_fat9M_16MB
arduino-cli compile --fqbn $FQBN Firmware/sandpet-s3/sandpet_s3
arduino-cli upload  --fqbn $FQBN -p <port> Firmware/sandpet-s3/sandpet_s3
```

Compiled size: 393 KB of program (12%), 25 KB of static RAM. At start it also takes about 240 KB of heap
(screen buffer 106 KB, grains 96 KB, pet 33 KB), out of about 300 KB free on paper.

## Test on a PC

```bash
sh Firmware/sandpet-s3/test/run.sh            # the tests
sh Firmware/sandpet-s3/test/run.sh <folder>   # also writes screens there as .ppm files
```

The tests check needs, growth, time away, the saved record and the sand/water phase rules against values made from the
browser pet (`test/golden.h`), and that the bed never makes or loses a grain. `test/golden.mjs <SandPet folder>`
remakes the values; `SandPet/` is on branch `claude/peaceful-tesla-ogtqkl` (values made at `34c1c4bd`).

## Using it

| Button (GPIO) | Does |
|---|---|
| Stroke (15) | stroke |
| Feed (16) | feed |
| Play (17) | play; held for a second: sand ⇄ water |
| Rest (18) | rest on / off |

The serial monitor (115200) takes `stroke`, `feed`, `play`, `rest`, `water`, `shake` and `imu`, so a board with no
buttons works too. It also prints frame times every 3 seconds.

## First things to check on the real board

1. **Frame time**, from the serial line: the budget is 33 ms. Not measured anywhere yet.
2. **Tilt direction:** send `imu` while turning the board, then set the four `IMU_*` lines in `config.h`.
3. **Screen:** colours, the 35 px side offset, upside down or not.
4. **Backlight pin:** measure whether BLK is a control input or the LEDs themselves. Until then `BACKLIGHT_DRIVE` is 0.

## Choices taken where the plan left one open (the cautious side)

- No Wi-Fi and no Bluetooth.
- The backlight pin is left as an input.
- Screen clock 40 MHz.
- One loop, not two cores: the simulation runs while the last frame goes out by DMA. Split it only if the measured
  frame time needs it.
- Time switched off does not count against the pet; its clock only runs while it is on.
- The touch pads, battery gauge and sound are left out.
- Not added to the START menu or the catalogue.

## What differs from the browser pet

- Forms ported: Ideoform, Orb, Amoeba, Vapour, Angelfish, Medusa. Not ported: veil, twin, flock, storm, bat, spider,
  platelet, mine.
- Not ported: the mind, spider manners, arms, plates, chain weight and the diary. Morphing is approximated and the
  limbs are simpler.
- The bed is a flat 2D cell rule, not the 3D solver (PLAN.md says why).
- The fish also swims in the dry sand mode.
- A form's heading keeps little of the depth, so the fish shows its side on the flat screen instead of its nose.
