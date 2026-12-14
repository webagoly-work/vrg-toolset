# Kapocs charter

## 1 · The idea

People use a phone as a remote for one thing at a time: a mouse app, a screen-extender, a file-sharing app, a camera
app. Each is its own product with its own pairing and its own install. Kapocs makes the phone **one modular control
surface** for a desktop computer: keyboard, touchpad, air mouse, pen, second screen, gestures, files, clipboard, the
Planner. All of it runs over **whatever link exists**, and **every capability sits behind an explicit trust level**.

It goes in two directions:

- **Down**, to computers that have nothing: no Bluetooth, no WiFi, an old OS, maybe no working mouse. A USB dongle
  makes the phone a standard USB keyboard and mouse there, with nothing installed. This is Level 1.
- **Up**, to a full session: an encrypted, multi-link connection between our own desktop program and our own phone
  app. Links are swapped seamlessly (USB, Bluetooth, WiFi, WiFi Direct, the internet) while modules keep running.

## 2 · Scope

**In:** the phone app (Android first), the desktop program (Windows first, Linux second, macOS later), the dongle
firmware (ESP32-S3 first), the installer/wizard, the protocol and trust core, the control modules in `CONTROLS.md`,
the test rigs and simulators, the refurbished-mouse test unit.

**Out:** iOS before the Android app is complete (Apple restricts Bluetooth HID; noted in R0). Our own RF hardware
design: we use certified radio modules only. Our own kernel or display driver (we vendor the MIT one, as M77). Any
cloud service we would have to run for others. Gestures themselves: Kézjel is developed on its own fork, and Kapocs
consumes it as a module.

## 3 · Hard rules (never broken, by any session, at any level)

| # | Rule | Why |
|---|---|---|
| R1 | **No keystroke injection to install, configure or run anything.** Typing into a PC is the user's own typing, live, from the phone. The phone never "auto-types" commands, scripts or URLs to set itself up | This is the malware pattern (BadUSB). Level 2 offers the installer on a read-only drive or a link; a person starts it |
| R2 | **Nothing invisible.** From Level 3 up, the PC always shows a tray/notice with the connected phone, the active links and the granted rights, and offers a one-click stop. Level 1 is a plain HID device, exactly as visible as any mouse | M13's notice window rule, extended |
| R3 | **No bypass of OS security.** No UAC tricks, no lock-screen input beyond what a normal keyboard can do, no disabling of security software, no hidden services | Legal and ethical bounds |
| R4 | **Only our own devices.** Radio work (2.4 GHz, BLE, ESP-NOW) touches only hardware we own. Research on other vendors' protocols (e.g. nRF24 mouse links) stays research and runs on our own units. No sniffing or injecting into others' devices, ever | Legal bounds |
| R5 | **Certified radios, legal power.** ESP32 modules with their own CE/RED certification, stock antenna, ISM-band defaults | Radio regulation (EU RED) |
| R6 | **Encryption before power.** Any right beyond HID (input injection through the desktop program, display, files, clipboard, launch) needs a paired, encrypted session. HID-only Level 1 needs a bonded link to the dongle | D-206, spacedesk's own rule for keyboard input |
| R7 | **Least privilege on the phone too.** The Level-1 phone app is a separate build with only Bluetooth permissions: no internet, no storage, no camera. The full app asks for each permission when its module is first switched on | The phone's protection, the Founder's requirement |
| R8 | **Every guess is flagged** (`setup/GUESSES.md`) | Autonomous build, later independent review |
| R9 | **The VRG house rules hold**: `{format, version}` file formats, pinned vendored code with licences, START registration of runnable tools, CRLF `.cmd` files, ASCII console output, no secrets committed | CLAUDE.md |

## 4 · What we already have (reuse map)

| Need | Existing piece | Where | How Kapocs uses it |
|---|---|---|---|
| Phone as Bluetooth HID mouse/keyboard/media/touch | **Légegér** (AirDeck) | `Mobile/android/feature-airdeck`, `Mobile/docs/legeger.md` | The D1 path (stock Bluetooth dongle or the PC's own Bluetooth) and the gyro air-mouse module |
| Trusted pairing, tickets, revoke | **M2 pairing, relay-pair** | `Planner/projects/varler-planner/tools/relay-pair.js`, `Mobile/android/relay-core/Trust.kt` | The trust core's first draft; the Noise layer is added on top |
| PC relay (WebSocket hub, roles, routing) | **phone-relay-server** + `relay-*.js` | `Planner/projects/varler-planner/tools/` | Level 4 bridge: Kapocs speaks the relay's protocol as one module host, so Planner/Kódváros control keeps working |
| Screen to phone | **M13 Képernyő, M77 plan** | `relay-screen.js`, `docs/mobile/WP/M77.md` | The display module (C7); M77 is its build plan |
| Phone's own relay, hotspot, links | **M7 Hálózat** | `Mobile/android/feature-net`, `docs/mobile/research/M7-network.md` | Link facts and the honest link display |
| Hand gestures from the camera | **Kézjel** (M76) | `Mobile/gesture/`, `Mobile/android/gesture-core` | Gesture module C9; continued on the Founder's own fork |
| ESP32-S3 as USB HID + web config | **Knob Pad firmware** | `Firmware/knobpad` | The dongle firmware's starting point (TinyUSB HID composite) |
| Dongle/dock architecture thinking | **HID DECK concept** | `BRIDGE/04_related-hardware/HID-DECK-concept.md` | D4 (BASE), the ESP-NOW unit idea, "the BASE terminates USB" |
| ESP serial bridges, CYD terminal | **ESP_lab** | `C:\VRG-rescue\VRG\Full\ESP_lab` (`s3_uart_bridge`, `cyd_term`) | Bench tools for D2b (any ESP32 + CH9329) |
| Encrypted local vault, device trust list | **Data Vault** | `webagoly-work/data-vault` (`trust/`, `android-link/`) | The device-list and signing model (`trust/devices.json`, ssh-keygen signatures) as the pattern for Kapocs identity keys |
| Prompt dressing | **Kokpit**, **Gear Up** | `PromptHarness/` (Gear Up is on branch `wt/gearup`, not on `main`) | `setup/PROMPTS.md` is written in the Kokpit's section order |
| Agents and models | the Delos lineup | `.claude/agents/*.md` | `setup/MODELS.md` maps Kapocs roles onto them |

## 5 · Success, stated so a test can check it

1. An old Windows PC with **no Bluetooth and no WiFi**: plug in the Kapocs dongle, open the phone app, and within
   10 s the phone moves the mouse and types. It works in the BIOS setup screen too (boot protocol). Nothing is
   installed.
2. From there, the phone offers the desktop program. The dongle shows up as a read-only drive holding the wizard; the
   user starts it. The wizard checks the system and installs the right build (portable by default) without internet.
3. After pairing on the PC, the session survives pulling the dongle: it moves to WiFi or Bluetooth within 2 s without
   losing the active module's state. It moves back when the dongle returns.
4. Every module listed in `CONTROLS.md` as "v1" runs, each behind its right, each with its fallback.
5. `ops/GUESSES.jsonl` lists every guess-based solution, each with a way to verify it.
