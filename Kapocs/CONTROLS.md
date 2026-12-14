# Kapocs control modules

Every control is a module (contract in `ARCHITECTURE.md` §4). The **lowest level** column is where a module first
works. **v1** marks what the first complete release must have; the others follow in waves.

| Id | Module | Lowest level | Right | What it does | Fallback chain | Reuses | v1 |
|---|---|---|---|---|---|---|---|
| C1 | **Billentyűzet** (keyboard) | L1 | `hid` | Full keyboard, Hungarian and English layouts, shortcuts row, hold-to-repeat, dead keys | L4: Unicode text through the desktop program (no layout problems) → L1: keycodes mapped through the PC's layout, chosen on the phone | Légegér keys | ✓ |
| C2 | **Érintőpad** (touchpad) | L1 | `hid` | The phone screen as a laptop touchpad. Through the dongle as a **Windows Precision Touchpad** HID device, so Windows' own two-, three- and four-finger gestures work with no driver (guess G-0007) | PTP → relative mouse + wheel + right-click by two-finger tap | Légegér pad | ✓ |
| C3 | **Légegér** (air mouse) | L1 | `hid` | Gyro pointer with clutch, flick gestures, roll to scroll; per-app layouts at L4 | gyro → touch drag | `feature-airdeck` | ✓ |
| C4 | **Média és rendszer** (media/system) | L1 | `hid` | Volume, play, next, mute mic, brightness, sleep, lock (Win+L as keys) | consumer report → keys | Légegér extras | ✓ |
| C5 | **Toll** (pen) | L1 (digitizer) | `hid` | Stylus or finger as a pen with pressure (from a stylus phone) for the Planner's pen work | digitizer → absolute mouse | M77 K5 idea | |
| C6 | **Játékvezérlő** (gamepad) | L1 | `hid` | A HID gamepad face: sticks, triggers, gyro aim | — | — | |
| C7 | **Képernyő** (display) | L4 | `display.view` / `display.extend` / `input.inject` | Mirror a monitor or a window; the phone/tablet as a second monitor; touch and pen on it | M77: HW H.264 → SW H.264 → JPEG → off | `relay-screen.js`, M13, M77 | ✓ (mirror) |
| C8 | **Planner és Kódváros** | L4 | `planner` | The relay's existing roles: tools pad, camera, view control, follows the focused app | through the Node relay bridge (KD-6) | `phone-relay-server.js`, `07a-link.js`, `36-link.js` | ✓ |
| C9 | **Kézjel** (hand gestures) | L4 (phone camera) / L4 (PC camera) | `gesture` | Camera-based hand gestures as a control line: pointing, pinch-click, swipe, custom poses bound to actions. **Developed on the Founder's own Kézjel fork**; Kapocs consumes its gesture events through one interface | phone camera → PC webcam → off | `Mobile/gesture/engine.js`, `gesture-core` (WP M76) | ✓ (interface + 5 gestures) |
| C10 | **Átadás** (files) | L4 | `files.read` / `files.write` | Send a file or photo either way; the PC's work folders read-only (as M23) | LAN → BLE (small files) → off | M12, M23 | ✓ |
| C11 | **Vágólap** (clipboard) | L4 | `clipboard` | Shared clipboard, text and images, opt-in per direction | — | — | ✓ |
| C12 | **Makró-deck** | L1 (keys) / L4 (actions) | `hid` / `launch` | Programmable buttons, pages per app, Knob Pad-style knobs on screen | L4 actions → L1 key chords | Knob Pad config, `relay-launch.js` | |
| C13 | **Hang** (voice) | L4 | `voice` | Dictation into the focused app, voice commands | phone's recogniser → off | voice research 2026-11-25 | |
| C14 | **Indító** (launcher) | L4 | `launch` | Start VRG tools, apps, START items from the phone | — | `relay-launch.js`, `vrg-menu.json` | |
| C15 | **Állapot** (PC status) | L4 | `status` | CPU/RAM/temperatures, notifications mirror, battery of the dongle | — | `relay-sys.js`, `relay-notify.js` | |
| C16 | **Telefon a PC-n** (phone on PC) | L4 | `display.reverse` | The phone's screen on the PC (scrcpy-style) for demos and support | — | M76 K6 idea | |
| C17 | **Kamera/mikrofon a PC-nek** | L4 | `camera.as.webcam` | The phone as the PC's webcam/microphone (needs a virtual camera driver: decided later, flagged) | — | — | |
| C18 | **Ébresztés** (wake) | L1/L4 | `hid` / `wake` | Wake the PC from sleep by a HID keypress (the dongle supports remote wakeup), or Wake-on-LAN from the phone | WoL ← HID | `docs/research/2026-10-26_router-usb-phone-wake.md` | |

## The phone app's shape

- **Two builds (KD-7):** *Kapocs Lite* (L1 only, Bluetooth permissions only) and *Kapocs* (everything, permissions
  asked per module).
- One screen per module. The home screen holds the active links, the level, the PC's name and the Stop button.
- Modules a PC cannot run (from the L3 system check) are shown greyed with the reason.

## The PC program's shape

- An agent process (sessions, links, modules), a tray icon (who, which links, which rights, Stop) and a settings
  window: pairing, rights, link preferences (L4's "computer side settings") and module options.
- The relay bridge: the agent opens the existing Node relay's WebSocket as a client and exposes its roles as module
  C8. Planner and Kódváros keep working, unchanged.
