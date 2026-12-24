# Offline ESP board emulator: what is possible, and the plan

*Proto, a Dev Night devline, 2026-12-23. Research and plan only; nothing is built. "Session" = one Claude working session.
All session counts are guesses. Source numbers like [Q1] are listed in §8.*

> **Built, 2026-12-24:** parts A to E, in `Firmware/board-check/` (its README lists the limits and the choices made).
> Not built: F (chip emulator, needs a trial on the Windows PC) and G (depends on F). The Sand pet board there is an example,
> not Grain's hardware plan.

## How much is possible today

1. **Most of it, offline and with open licences, but no single tool does it all.** We would join three engines with one netlist format of our own.
2. **The check before power-on is the surest part.** Shorts, clashing outputs, 5 V on a 3.3 V pin, boot pins, I2C and power budget need only a netlist and part data. I found no ready tool that checks pin voltages, so we write this: about 4 sessions.
3. **Real ESP32-S3 firmware can run on the PC.** `esp32sim` (MIT) emulates the S3 with screens, buttons and IMUs. It is young and I have not run it. Espressif's own QEMU cannot: it has no pins, SPI or I2C for our parts.
4. **Circuits can be simulated in Node or the browser now.** I ran ngspice (WASM) here: each small circuit took under 0.1 s. It covers chosen sub-circuits, not a whole board with its chip.
5. **Not realistic yet:** radio behaviour, heat, exact timing, or proof that the *soldered* board matches the drawing. A meter sheet made from the netlist covers that last gap.

---

## 1. What exists and runs offline

"Read" means I read the claim at the project's own page. "Ran" means I ran it in this cloud container.

### 1.1 Chip emulators

| Tool | Licence | ESP32-S3 today | Missing | Speed | Driven by | Offline |
|---|---|---|---|---|---|---|
| **esp32sim** [E1–E6] | MIT. Needs Espressif's ROM files (Apache-2.0), downloaded once | Rated "mature". Boots the real ROM and unmodified firmware. GPIO, I2C, octal PSRAM: "full". SPI2/3, LEDC, RMT, Wi-Fi: "partial". ADC input can be set | Light sleep; deep-sleep wake other than by timer; pin voltages and currents; cycle accuracy. No GDB found in the docs read | "150 to 240 Minsn/s on Apple silicon"; browser demos from about 0.7× to above real time | CLI with a script file; browser WASM with a C-style API. No npm package | Yes, once fetched. Release notes name Linux and macOS downloads; **I found no Windows one** |
| **Espressif QEMU** [Q1–Q3] | GPL-2.0 | CPU, flash, PSRAM, UART, timers, crypto, GDB, a virtual RGB screen | **Application GPIO, GPIO matrix, general SPI, I2C, I2S, RMT, LEDC, ADC, USB, Wi-Fi, Bluetooth** | No S3 figure published | CLI, `idf.py qemu`, GDB | Yes, with Windows builds |
| **Wokwi** [W1–W6] | Closed service as far as I can tell. Open: CLI (MIT), part drawings (MIT), AVR and RP2040 engines (MIT) | Broad: GPIO, SPI, I2C, ADC, PSRAM, LEDC, RMT, Wi-Fi | Bluetooth, I2S; only "very limited analog" | Not stated | CLI, experimental MCP, VS Code | ⚠ **CLI and CI run on their cloud and need a token. Offline only in VS Code on the paid Pro plan** (€20 or €25 per seat a month: two readings of their page differed) |
| **Velxio** [V1–V3] | AGPL-3.0, or a paid commercial licence | Self-hosted, through a modified QEMU. Also has ngspice wiring and an MCP server | Its ESP32 doc lists no Bluetooth and fixed Wi-Fi names; firmware needs a special build | Not stated | Browser, local Python server, MCP | Probably; not stated outright |
| **Renode** [R1–R3] | MIT | No official S3 board found (I read only part of the long board list). One community attempt calls itself work in progress | Too early for us | Not stated | CLI, Python, Robot Framework | Yes |
| **PICSimLab** [P1–P2] | GPL-2.0 | Only ESP32 and C3 are named | S3 | "Realtime" | Desktop app | Yes |
| **danish9661/esp32s3-emulator** [E7] | ⚠ No licence file | Broad claims, one star | A licence. Do not use | Not stated | CLI, browser WASM | Yes |

**Choice: esp32sim first, QEMU second.** QEMU is still useful for logic-only firmware tests with GDB.

**Two limits of esp32sim for us:**
- **Parts:** custom boards take `ili9341` and `st7735` screens and `lsm6ds3`, `bmi270` or `mpu6500` IMUs without writing code. ST7789 and QMI8658 exist only inside ready-made boards. I found no MPU6050 or GC9A01. [E3, E4]
- **IMU motion:** only a canned script (rest, or a 30 s tilt, flip and shake). Free tilt values would need a small Rust change. [E3]

QEMU's own sources disagree on one row: its table says no SD/MMC on the S3, but the April 2026 release added it. [Q1, Q3]

### 1.2 Circuit simulators

| Tool | Licence | Models | Does not model | Speed | Node / browser |
|---|---|---|---|---|---|
| **ngspice**, as npm `eecircuit-engine` 1.9.0 [C1–C3] | Package MIT. ngspice is modified BSD, with a few LGPL, GPL and MPL files | Voltages and currents of any circuit we have models for | A microcontroller or its firmware; its bundled model list covers transistors only | **Ran:** start 0.49 s, then 30–78 ms per small circuit | Both. **Ran in Node 22.** 43 MB unpacked |
| **CircuitJS1 (Falstad)** [C4–C5] | GPL-2.0 or later | Live, animated circuits, good for teaching | Firmware | Not stated | Browser, offline build, JS interface. Keep it in its own frame because of the GPL |
| **SpiceSharp** [C6] | MIT | SPICE in C# | Firmware | Not stated | Neither; it is .NET |

My I2C test shows why this is useful. With a 4.7 kΩ pull-up and 100 pF, ngspice gave a 400 ns rise time. The I2C formula gives 398 ns, and the 400 kHz limit is 300 ns [D3]. So a very common wiring breaks the fast-mode limit at that capacitance.

### 1.3 Part and board libraries, drawing and rule tools

| Source | Licence | Gives us | Does not give |
|---|---|---|---|
| **KiCad symbols** [K1–K3] | CC-BY-SA 4.0; designs made with them are exempt, redistributing the library is not | Pins with 12 electrical types (input, output, open collector, power in…) | Voltage or current limits per pin |
| **KiCad ERC**, `kicad-cli sch erc` [K2, K4] | Program licence not checked | Unconnected pins, two outputs together, undriven inputs; JSON output | Voltage checks: none described |
| **Espressif KiCad library** [K5] | Same as KiCad's | S3 symbol and footprint | Limits |
| **Wokwi elements** [W5] | MIT | Drawings of parts for a web page | Simulation code |
| **Wokwi `diagram-lint`** [W7] | README says MIT, npm says ISC | Checks pin names and part types | Electrical checks. **Ran:** it passed a 5 V to GND short as valid |
| **Fritzing parts** [K6] | Graphics CC-BY-SA 3.0; part data licence not stated | Breadboard pictures | Limits |
| **netlistsvg / elkjs** [K7, K8] | MIT / EPL-2.0 | Automatic schematic and block layout, Node and browser | Checks |
| **SKiDL, atopile, tscircuit** [K9–K11] | MIT | Circuits as code. SKiDL has ERC and SPICE; atopile has assertions | I found no stated pin-voltage check |

**The gap is part data:** nothing I read ships per-pin voltage and current limits in machine-readable form. We write those from datasheets, one part at a time.

---

## 2. What a check before power-on can prove

### 2.1 Which check needs what

**R** = rule on the netlist, **P** = needs part data, **S** = needs simulation.

| Check | Needs | How | Certainty |
|---|---|---|---|
| Short between supply and ground, or two supplies | R + pin roles | Two different supply nets joined, directly or through a closed switch | Proves it on the drawing |
| Two outputs on one net | R + pin roles | Count push-pull drivers. Open-drain is allowed; shared MISO needs separate CS | Proves it, if the firmware's pin directions are known |
| 5 V on a 3.3 V pin | P | Highest net voltage against the pin's limit. For the S3, VDD + 0.3 V [D1] | Proves it for steady voltages |
| Over-current on a pin | P, sometimes S | Ohm's law for an LED and resistor; ngspice for transistors and motors | Good for simple loads |
| Over-current on a regulator | P | Add up worst-case currents and check dropout from the lowest battery voltage | An estimate; radio peaks dominate |
| Boot (strapping) pins | P | Work out the level at reset from pulls and connected parts | Proves it, except parts that drive the pin at power-up |
| Missing ground, no return path | R | Each powered part's ground must reach the source's ground | Proves it |
| Floating input | R + P | No driver, no pull resistor. An internal pull counts only if the firmware turns it on | Needs the pin setup |
| I2C address clash | P | Same bus, same address, after address pins are resolved | Proves it |
| Missing or wrong I2C pull-ups | R + P | Present at all; then between the two limits in the I2C manual [D3] | Presence proven; value depends on a guessed capacitance |
| Pins the module already uses | P | On N16R8, GPIO35–37 belong to the PSRAM [D2] | Proves it |
| Wake-up button on a pin that cannot wake | P | Deep-sleep wake needs an RTC pin (from memory); the S3's are GPIO0–21 [D1] | Proves it |
| Inrush, dips, ringing, noise | S | ngspice on that sub-circuit | Only as good as the models |
| Loose wire, cold joint, wrong part fitted | none | Not in a netlist. Use the meter sheet (§2.3) | **Cannot be proven on the PC** |

### 2.2 "Before every switch is flipped"

The netlist marks every switch, jumper and power source. The checker lists each combination and runs all rules on each:
USB only, battery only, both, switch off, charger attached. The answer is a table: **state → safe, warning or stop**, with the path that causes it.
This finds faults a single check misses, such as USB feeding back into the battery.

With many switches the combinations grow fast. Above about 12, check each single flip from the current state instead (the limit is a guess).

### 2.3 The meter sheet

From the same netlist: which two points to touch with the meter *before* power, and what it should read. After power: each supply, in order, with its expected voltage. This is the step between a correct drawing and a safe board.

### 2.4 File formats (sketch)

`vrg-netlist`: the board as wired. Limits never live here.

```json
{ "format": "vrg-netlist", "version": 1,
  "name": "sand-pet", "status": "draft",
  "parts": [
    { "id": "U1", "part": "esp32-s3-wroom-1-n16r8" },
    { "id": "U2", "part": "qmi8658a" },
    { "id": "R1", "part": "resistor", "value": "4.7k" },
    { "id": "SW5", "part": "switch-spst", "role": "power" } ],
  "nets": [
    { "id": "3V3", "kind": "supply", "nominalV": 3.3, "pins": ["U1.3V3", "U2.VDD", "U2.VDDIO", "R1.1"] },
    { "id": "SDA", "kind": "i2c", "bus": "i2c0", "pins": ["U1.IO8", "U2.SDA", "R1.2"] } ],
  "pinSetup": { "U1.IO8": { "mode": "od", "pull": "none" } },
  "states": [ { "id": "usb-only", "sources": ["USB"], "closed": [] } ] }
```

`vrg-part`: one file per part. **Every number carries its source.** Unknown stays `null`, and the checker then reports "cannot check", never "OK".

```json
{ "format": "vrg-part", "version": 1,
  "id": "esp32-s3-wroom-1-n16r8", "kind": "mcu",
  "sources": { "ds": "ESP32-S3 datasheet v2.2", "mod": "WROOM-1 datasheet v1.8" },
  "supply": { "pin": "3V3", "minV": 3.0, "maxV": 3.6, "supplyCapableA": 0.5, "src": "ds T5-2" },
  "pinDefaults": { "vihMaxAboveVdd": 0.3, "pullKohmTyp": 45, "src": "ds T5-4" },
  "pins": {
    "IO0":  { "roles": ["gpio", "strap"], "strap": { "default": "up", "bootNeeds": 1 }, "src": "ds T3-1, T3-3" },
    "IO35": { "roles": ["reserved"], "why": "octal PSRAM", "src": "mod, pin table note" } },
  "sim": { "esp32sim": "esp32s3", "spice": null } }
```

`vrg-board-scenario` v1 is a third, small file: timed inputs (press, tilt, battery voltage) and expected results.

---

## 3. How it joins what we have

| What we have | Fit |
|---|---|
| **Board Console** (`Firmware/board-console`) | **The natural home.** It already draws the S3 N16R8 board, knows 41 connectors, flags pin conflicts, writes `board_pins.h`, and lists a simulator as its next phase (3b). Its `fake_agent.js` is "the seed of the phase 3b simulator". The emulator should speak the same `#HELLO / #PINS / #P` lines, so the Console shows a virtual board like a real one. |
| **ESPBLOK builder** (`BRIDGE/04_related-hardware/espblok-builder_2.html`) | 26 modules with interfaces, address notes and rough power, plus a small connection test. It has no pin-level data, but is a good starting list for part files. |
| **Planner, Topology View** | Same idea, different world: rooms and 230 V circuits, stored as a feed tree. **Keep the data separate.** Borrow three things from the W1 pack: links are the source of truth, automatic results never overwrite a user's fix, and views only draw. A later link could be one reference from a Planner device to its board file. |
| **BRIDGE standards** | They become optional rule packs. STD-004 §3.3 gives the first: RS-485 with at most 8 nodes a channel, 120 Ω at both physical ends only, bias at one end, isolation at each node, no power on the link. **230 V stays out of scope.** |
| **Board drawings Claude makes** (`matter-hub-wiring`, `vault-wiring-book`) | Today each is hand-drawn, so drawing and pin table can disagree. Here the netlist is the source, and block diagram, wiring sheet, pin table and meter sheet are all drawn from it. |
| **ESP_lab** (on H:) | Not in the repo. See the list below. |

**Needed from H:**
1. From `VRG_Visual_Base\01_Hardware\Topology_Starter`: the four files the Console reads (`DEVBOARD_ESP32-S3_IO-Board.html`, `TOPOLOGY_Connectors.html`, `LAYOUT_Panel*.html`, `MODULES_BuildTree.md`), plus `PLAN_v2_Phase3_Addon_Power.md`.
2. From ESP_lab: one or two sketches known to work on a real S3, with their built `.bin` files, to compare emulator and board.
3. The list of boards and parts actually owned.
4. The `arduino-cli` version and ESP32 core version on H:, for offline builds.

**Moving pieces by hand.** I read "an engine that can move them" as dragging boards and parts on a canvas with the wires following. The Console and the ESPBLOK builder already do pan, zoom and placing. If moving mechanical parts was meant, that is a different project (Q2 in §7).

### MCP server `vrg-board`, on `shared/mcp-stdio.js`

| Tool | Does | Engine |
|---|---|---|
| `board_list`, `board_load` | List boards; read and validate a netlist | none |
| `part_get` | A part's pins, limits and their sources | part files |
| `net_edit` | Add or remove a part or wire, return the difference; writes only inside the boards folder | none |
| `net_check` | Run the rules for one state; findings with rule, pins, numbers, source | rules |
| `state_matrix` | Run the rules for every switch and power state | rules |
| `path_trace` | The current path from source to ground for a net or state | rules |
| `circuit_run` | Simulate a named sub-circuit | ngspice |
| `sim_start`, `sim_step`, `sim_input`, `sim_read`, `sim_stop` | Run firmware, advance time, press or tilt, read pins, serial text and the screen | esp32sim |
| `diagram_render` | Block diagram, wiring sheet or pin table as SVG | elkjs + our drawing |
| `meter_sheet` | The measuring steps before and after power | rules |

The shared core needs no change. It has no progress messages, so a long run is started once and then stepped.
Results always say what was **not** checked. When built, the server gets a line in `.mcp.json`, and the tool gets its `vrg-menu.json` and `vrg-catalog.json` entries.

---

## 4. The honest split

| Part | Size (guess) | Note |
|---|---|---|
| **Possible now** | | |
| A. Two formats, a reader, 8 part files | 1–2 sessions | Part data is the slow bit: about 15–30 min per part |
| B. Rule checker, state table, tests with broken boards | 2 | Pure Node, no dependencies |
| C. MCP server for A and B, meter sheet | 1 | |
| D. Block diagram and wiring sheet from the netlist | 1–2 | Clear, not beautiful |
| E. ngspice for sub-circuits | 1 | Engine proven here |
| **Moderate work** | | |
| F. esp32sim trial on the Windows PC | 1 | **Do this early: it decides G.** No Windows download found, so browser build or a Rust build |
| G. Connect esp32sim: netlist to board, inputs, screen, scenarios | 3–4 | Possibly small Rust changes for ST7789, QMI8658, free tilt |
| H. Drag-and-wire editor in the Board Console | 3–5 | |
| I. Virtual board in the Console over the agent protocol | 1–2 | Works even without firmware |
| J. BRIDGE rule packs | 1 each | |
| **Not realistic yet** | | |
| Firmware and full analogue circuit solved together, live | large | Workable substitute: firmware sets pin states, ngspice then checks that moment |
| Real radio range, antenna, Wi-Fi or Bluetooth timing | – | esp32sim fakes the radio registers |
| Exact timing, sleep current, battery life to a few percent | – | No engine claims it |
| Heat, EMC, ageing, mechanical fit | – | Other tools |
| Any board, automatically, from a photo or shop page | – | Each part needs checked data |

**Order:** F (a one-session test) → A → B → C → D → E → G. A to E are worth having even if F fails.

---

## 5. First target: the Sand pet board

**Grain's plan was not there.** I checked every `claude/*` branch on 2026-12-23; none had `docs/sand-pet/hardware/PLAN.md`. (`claude/peaceful-tesla-ogtqkl` has other sand-pet docs, for the browser version, with no hardware.)
So this uses Tower's description: ESP32-S3 N16R8, small SPI colour screen, four buttons, IMU, battery or USB. **The pins below are my example, to be replaced by Grain's table.**

| Function | Pins (example) | Why |
|---|---|---|
| Screen CS, MOSI, SCLK | 10, 11, 12 | The S3's direct SPI pins |
| Screen DC, RST, backlight | 14, 21, 47 | Free pins |
| I2C SDA, SCL (IMU) | 8, 9 | Same as our other S3 plans |
| IMU interrupt | 7 | RTC pin, so it can wake the board |
| Buttons 1–4 | 4, 5, 6, 15 | RTC pins, not boot pins |
| Battery voltage | 1, through a divider | ADC1 |
| Kept free | 0, 3, 45, 46 boot · 19, 20 USB · 26–37 flash and PSRAM · 43, 44 console | |

### Walk-through, start to finish

1. **Load.** `board_load` reads the netlist and lists each part. A part with missing limits shows as "cannot check".
2. **Wiring rules.** One driver per net, every part grounded, no reserved pin used, SPI has its own CS.
3. **Boot.** GPIO0 must be high for a normal start; GPIO45 must stay low, or the flash supply drops to 1.8 V (unless the chip's fuses fix it) [D1]. A button wired to GPIO0 gives a warning: held at power-on, the pet does not start.
4. **Voltages.** Screen, IMU and chip all accept 3.3 V: ST7789V3 2.4–3.3 V [D5], QMI8658A 1.71–3.6 V [D4], S3 3.0–3.6 V [D1]. **Stop** if a full Li-ion cell (4.2 V) goes straight to the 3V3 pin, or if the battery divider can put more than 3.6 V on GPIO1.
5. **I2C.** The QMI8658A answers at 0x6A with SA0 high and 0x6B with SA0 low [D4], so no clash. If pull-ups are missing: stop. The chip's internal 45 kΩ is far too weak: about 3.8 µs rise at 100 pF against 1 µs allowed at 100 kHz.
6. **Power.** The S3 wants a supply that can give 0.5 A, and one Wi-Fi burst peaks at 340 mA [D1]. Add backlight and IMU, then check the regulator at the lowest battery voltage. A common AMS1117 is likely to fail here because it needs about 1 V of headroom (from memory; check its datasheet).
7. **States.** USB only, battery only, both, switch off. The key question is "both": can USB push current into the battery other than through the charger?
8. **Sub-circuits in ngspice.** I2C rise time, supply dip when the radio or backlight starts, button debounce.
9. **Drawings.** Block diagram, wiring sheet, pin table and meter sheet, all from the one file.
10. **Firmware.** Build on the PC with `arduino-cli` and `board_pins.h`, then load it in esp32sim: does it start, find the IMU, and draw?
11. **Scenario.** Press each button, play the tilt-and-shake script, save a picture of the screen, compare with the expected one.
12. **Real board.** Meter sheet first, then power, then the board agent: the Console compares real pins with the virtual ones.

### What it cannot tell for this board

- **Frame rate.** At the ST7789V3's fastest write clock (16 ns, 62.5 MHz [D5]), a 240 × 240 picture takes about 15 ms, so at most about 68 frames a second. Whether the sand itself keeps up must be measured on the board.
- **Waking by button or movement.** esp32sim models only the timer wake on the S3 [E2].
- **Battery life.** Only a rough sum.

**Done means:** ten deliberately broken copies of this board (5 V on a pin, no ground, swapped SDA and SCL…) are all caught, the good one passes, and a test sketch shows a picture on the virtual screen. About **6–8 sessions** (A, B, C, D, F and a small part of G).
There is no Sand pet firmware yet as far as I can see, so the first run uses a small test sketch.

**A useful hint for Grain:** an ILI9341 or ST7735 screen with an LSM6DS3 IMU can be tried in esp32sim without changing its code. ST7789 with QMI8658 probably needs a small change.

---

## 6. Risks

- **esp32sim is young** (copyright 2026, frequent releases). Pin an exact version in `vendor-manifest.json` and keep a local copy, with the ROM files.
- **False confidence.** A green result means "the drawing passes these rules". Every report must list what was not checked.
- **Wrong part data is worse than none.** Hence a source for each number, and a second look at each new part file.
- **Licences.** GPL and AGPL tools (QEMU, CircuitJS, Velxio) stay separate programs. The ngspice build needs one check for which LGPL and GPL files it includes.

**Not verified:** anything on Windows; esp32sim actually running; ngspice's website (it refused my reader, so its licence comes from its source tree); the MPU6050 datasheet; the ME6217 and AMS1117 regulators.

---

## 7. Questions for the Founder

| # | Question | My recommendation |
|---|---|---|
| Q1 | Start with the check before power-on, or with running firmware? | **The check first**, plus the one-session esp32sim trial. It is the surest and protects real boards. |
| Q2 | Does "an engine that can move them" mean dragging boards and wires on screen, or mechanical movement? | **Dragging on screen.** Mechanics is a separate project. |
| Q3 | Where should it live: inside the Board Console, or as a new tool? | **Inside the Board Console**, as its planned phase 3b, with the checker as its own module. |
| Q4 | May we depend on esp32sim, a young outside project? | **Yes, at a pinned version** with a local copy. The checker must not depend on it. |
| Q5 | Pay for Wokwi Pro as a fallback? | **No, not now.** Look again only if the esp32sim trial fails. |
| Q6 | Should 230 V or the Planner's circuits be covered? | **No.** Low-voltage boards only; the Planner keeps its own rules. |
| Q7 | Who approves part data? | **Claude drafts with sources; you approve only the parts you own.** Until then the part is marked "draft" in every report. |
| Q8 | Can the H: files in §3 be put in the repo, or handed over? | **Yes, the four board model files**, so cloud sessions can work on it too. |
| Q9 | Should Sand pet parts be chosen to suit the emulator? | **Only as a tie-breaker.** Choose the right screen and IMU first. |

---

## 8. Sources

Read on 2026-12-23 unless marked.

**esp32sim and similar**
- [E1] README, licence: https://github.com/mikroverk/esp32sim (also reached as `joakimeriksson/esp32sim`)
- [E2] S3 peripheral table, sleep: https://github.com/mikroverk/esp32sim/blob/main/docs/peripherals.md
- [E3] CLI, parts, scripts: https://github.com/mikroverk/esp32sim/blob/main/docs/cli.md (last part read as a summary)
- [E4] Boards: https://github.com/mikroverk/esp32sim/blob/main/docs/boards.md (last part read as a summary)
- [E5] Browser build, accuracy: https://github.com/mikroverk/esp32sim/blob/main/docs/wasm.md
- [E6] Speed, debugging: https://github.com/mikroverk/esp32sim/blob/main/docs/getting-started.md · releases: https://github.com/mikroverk/esp32sim/releases
- [E7] https://github.com/danish9661/esp32s3-emulator

**Espressif QEMU**
- [Q1] Peripheral table: https://github.com/espressif/esp-toolchain-docs/blob/main/qemu/README.md
- [Q2] No application GPIO or ADC; list of missing parts: https://docs.zephyrproject.org/latest/boards/espressif/common/qemu.html
- [Q3] Releases, Windows builds: https://github.com/espressif/qemu/releases · licence: https://github.com/espressif/qemu

**Wokwi**
- [W1] Offline mode: https://docs.wokwi.com/vscode/offline-mode · [W2] Prices: https://wokwi.com/pricing
- [W3] Cloud server, token: https://docs.wokwi.com/wokwi-ci/getting-started, https://docs.wokwi.com/wokwi-ci/cli-usage
- [W4] ESP32 support: https://docs.wokwi.com/guides/esp32 · analogue: https://docs.wokwi.com/chips-api/analog
- [W5] CLI and MCP: https://github.com/wokwi/wokwi-cli · drawings: https://github.com/wokwi/wokwi-elements
- [W6] Open engines: https://github.com/wokwi/avr8js, https://github.com/wokwi/rp2040js (licences from npm). No page I read states the ESP32 engine's licence; "closed" is my inference.
- [W7] https://www.npmjs.com/package/@wokwi/diagram-lint (0.1.2, tested here)

**Other emulators**
- [V1] https://github.com/davidmonterocrespo24/velxio · [V2] https://github.com/davidmonterocrespo24/velxio/blob/master/docs/ESP32_EMULATION.md · [V3] https://github.com/davidmonterocrespo24/velxio/blob/master/docs/MCP.md
- [R1] https://github.com/renode/renode · [R2] https://renode.readthedocs.io/en/latest/introduction/supported-boards.html (read in part) · [R3] https://git.xobs.io/xobs/renode-esp32s3 (seen only as a search extract)
- [P1] https://github.com/lcgamboa/picsimlab · [P2] https://github.com/lcgamboa/qemu

**Circuits**
- [C1] https://github.com/eelab-dev/EEcircuit-engine · [C2] https://www.npmjs.com/package/eecircuit-engine (1.9.0, tested here)
- [C3] ngspice licence: https://sourceforge.net/p/ngspice/ngspice/ci/master/tree/COPYING
- [C4] https://github.com/pfalstad/circuitjs1 · [C5] https://github.com/pfalstad/circuitjs1/blob/master/ts/jsinterface.html
- [C6] https://github.com/SpiceSharp/SpiceSharp

**Libraries and rule tools**
- [K1] https://www.kicad.org/libraries/license/ · [K2] https://docs.kicad.org/9.0/en/cli/cli.html (`sch` part read as a summary) · [K3] https://dev-docs.kicad.org/en/file-formats/sexpr-intro/ (pin part read as a summary) · [K4] https://docs.kicad.org/9.0/en/eeschema/eeschema.html
- [K5] https://github.com/espressif/kicad-libraries · [K6] https://github.com/fritzing/fritzing-parts
- [K7] https://github.com/nturley/netlistsvg · [K8] https://github.com/kieler/elkjs (npm lists EPL-2.0 or GPL-3.0-or-later)
- [K9] https://github.com/devbisme/skidl · [K10] https://github.com/atopile/atopile · [K11] https://github.com/tscircuit/tscircuit

**Datasheets**
- [D1] ESP32-S3 datasheet v2.2, §3 (boot pins), Tables 5-1, 5-2, 5-4, 5-7, RTC pin table: https://documentation.espressif.com/esp32-s3_datasheet_en.pdf
- [D2] ESP32-S3-WROOM-1 datasheet v1.8, pin table note: https://documentation.espressif.com/esp32-s3-wroom-1_wroom-1u_datasheet_en.pdf
- [D3] I2C manual UM10204 rev. 7.0, Table 10 and §7.1: https://www.nxp.com/docs/en/user-guide/UM10204.pdf
- [D4] QMI8658A datasheet Rev A: https://files.waveshare.com/upload/5/5f/QMI8658A_Datasheet_Rev_A.pdf
- [D5] ST7789V3 datasheet v0.1: https://files.waveshare.com/wiki/common/ST7789V3_V0.1.pdf

**In this repo:** `Firmware/board-console/README.md`, `shared/mcp-stdio.js`, `BRIDGE/05_standards/BRIDGE-STD-004_Naming-and-Control-Backbone.md` §3.3, `Planner/projects/varler-planner/docs/topology/README.md`, `Planner/projects/varler-planner/docs/planner-2/design/W1-wiring-editor.md`, `BRIDGE/04_related-hardware/espblok-builder_2.html`.
