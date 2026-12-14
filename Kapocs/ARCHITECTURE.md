# Kapocs architecture

Five layers, from the wire up. Each layer can be swapped without touching the ones above it, and each has a
fallback.

```
 ┌───────────────────────────── control modules (CONTROLS.md) ───────────────────────────────┐
 │ keyboard · touchpad · air mouse · pen · media · display · Planner · gestures · files · …  │
 ├───────────────────────────── module host + rights (§4) ───────────────────────────────────┤
 ├───────────────────────────── session + trust core (§3) ───────────────────────────────────┤
 │   identity keys · pairing · Noise channel · capability tokens · audit · kill switch      │
 ├───────────────────────────── link manager (§2) ───────────────────────────────────────────┤
 │   picks, bonds, swaps links; heartbeats; quality score; fallback ladder                  │
 ├───────────────────────────── transports T0…T9 (§1) ───────────────────────────────────────┤
 │ USB-HID dongle · BT HID · BLE · WiFi LAN · WiFi Direct/hotspot · USB cable · internet ·   │
 │ browser · ESP-NOW · NFC/QR/IR side channels                                               │
 └────────────────────────────────────────────────────────────────────────────────────────────┘
```

## 0 · The four levels (the trust ladder)

The levels are **trust levels**, not install steps only: each one unlocks rights, and each one works without the
ones above it.

| Level | Name | What runs on the PC | What runs on the phone | Links | What it allows | Exit / downgrade |
|---|---|---|---|---|---|---|
| **L1** | **Csak HID** (HID only) | Nothing of ours. The OS sees a standard USB (or Bluetooth) composite HID: keyboard, mouse, consumer keys, digitizer, precision touchpad | **Kapocs Lite** APK (Bluetooth permissions only, R7) or the full app in L1 mode | T0 (dongle) or T1 (PC's own / stock Bluetooth) | Typing, pointing, scrolling, media keys, touchpad gestures the OS supports natively. Works in BIOS/UEFI through the dongle (boot protocol) | Unplug the dongle or close the app |
| **L2** | **Kérés** (request) | Still nothing installed. The dongle adds a **read-only USB drive** ("KAPOCS") holding the wizard + a README page; or the phone serves the wizard over the LAN as a link/QR | The app offers "Asztali program kérése" and shows the user where to find it | T0 + its mass-storage face; T3/T4 for the LAN offer | Delivering the installer. **The phone never types or runs anything to install it (R1)**: a person double-clicks | The drive face can be switched off on the dongle |
| **L3** | **Telepítő** (wizard) | The **wizard**: checks the system, then deploys the right build; portable (per-user, no admin) by default, service mode on request through the OS's own elevation prompt | Waits; shows progress over the dongle's data face or the LAN | T0 data face (NCM network or CDC serial), T3 | Install, update, uninstall; nothing else | Uninstall leaves nothing behind (tested) |
| **L4** | **Kapocs** (the full link) | The **desktop program** (agent + tray + settings) | The full app | Any, several at once (§2) | Every module, each behind its own right, after pairing on the PC side (§3) | Revoke on either side cuts everything at once; the session falls back to L1 HID if the dongle is in |

**Pre-L1 (the floor):** with no app at all, the D1 stock Bluetooth dongle + Légegér's existing BT HID mode is the
"anything works" fallback. With no dongle and no Bluetooth, the floor is the PC's own keyboard: Kapocs never makes a
PC less usable than before.

### L3 wizard: what it checks and how it picks

`kapocs-setup` is a single small bootstrap executable per OS family on the dongle drive, plus payload archives.

1. **Detect:** OS, version and build, architecture (x86 / x64 / arm64), admin or not, .NET/VC runtimes present,
   Bluetooth stack and radio, WiFi adapter, USB NCM driver availability (built-in on newer Windows; a guess for
   older ones, see R0), GPU hardware encoder (for the display module), free disk, locale/keyboard layout.
2. **Pick a build:** Windows 10/11 x64 (main), Windows 7/8.1 x86/x64 (legacy build, reduced modules, flagged), Linux
   x64/arm64 (AppImage + udev rule for the dongle), macOS later. A machine the wizard does not recognise gets the
   most conservative build and a report.
3. **Pick a mode:** portable (default: user folder, autostart in the user's own session) or service (asks through the
   OS's own elevation prompt; needed only for input on the secure desktop, which R3 forbids anyway, so service mode is
   rarely needed).
4. **Report:** a `{ "format": "kapocs-syscheck", "version": 1 }` JSON is kept locally and shown to the phone. It
   tells which modules this PC can run and why not the others.
5. **Self-redeploy:** the wizard re-runs itself from the installed copy for updates and repairs. A broken install is
   detected (hash manifest) and restored from the dongle drive or the phone, offline.

## 1 · Transports

Every transport implements one small interface (`open`, `send(frame)`, `recv`, `close`, `quality()`, `caps()`).
The session above never knows which one it rides on.

| Id | Transport | Phone side | PC side | Needs | Bandwidth / latency (to verify in R0) | Typical use |
|---|---|---|---|---|---|---|
| **T0** | **USB via our dongle** | BLE to the dongle (bonded, LE Secure Connections) | Dongle's USB faces: HID (L1), MSC (L2), NCM network or CDC serial (L3/L4) | D2 dongle | BLE: tens–hundreds of kbit/s, ~7.5–30 ms intervals; the dongle's WiFi face (§DONGLES) is faster | L1 everywhere; data link for PCs with no radio |
| **T1** | **Bluetooth Classic HID** | Android `BluetoothHidDevice` (Légegér today) | OS Bluetooth (own radio or D1 stock dongle) | API 28+, a phone whose maker kept the HID profile | low-latency HID only | L1 without our dongle |
| **T2** | **BLE GATT, direct** | Kapocs service | Desktop program via OS BLE APIs | L4, BLE on the PC | ~100 kbit/s–1 Mbit/s | Low-power control channel, presence, wake |
| **T3** | **WiFi LAN** | WebSocket/QUIC to the PC | Desktop program (and the existing relay on :47291) | Same network | Mbit/s, few ms on a good AP | The main L4 link; display |
| **T4** | **WiFi Direct / phone hotspot** | Group owner or hotspot (M7: an app cannot switch the hotspot itself) | Joins it | WiFi on the PC, or the dongle's WiFi face | as T3 | On site, no router |
| **T5** | **USB cable to the phone** | USB tethering (RNDIS/NCM), **Android Open Accessory** (no USB debugging needed), `adb reverse` (dev only) | Desktop program | A cable | highest, lowest latency | Display, big files, charging while working |
| **T6** | **Internet** | WSS to a rendezvous + WebRTC data channel, end-to-end Noise inside | same | Both online | varies | Remote work; the rendezvous sees only ciphertext |
| **T7** | **Browser-only PC side** | as T3/T6 | A page (from the dongle drive or served by the phone) using Web Bluetooth / WebHID / WebSerial / WebRTC | Chromium-class browser | as the link under it | "No install" L4-lite on PCs where installing is not allowed |
| **T8** | **ESP-NOW** | — (phones cannot speak it) | — | Two ESP32 | ~1 Mbit/s, ~ms | Dongle ↔ refurbished mouse, Knob Pad, HID DECK units |
| **T9** | **Side channels for pairing** | NFC tag on the dongle, QR on screen/label, USB-OTG cable to the dongle, IR (T-Dongle-S3-Plus) | — | — | bytes | Out-of-band key exchange only, never control |

## 2 · Link manager

- **Multi-path:** the session can hold several links at once. Each module states what it needs (`latency`,
  `bandwidth`, `reliability`, `privacy`); the manager routes each module's traffic over the best link that meets
  those needs. For example, touchpad events go over the lowest-latency link and display frames over the widest one.
- **Quality score** per link: RTT median and p95, loss, throughput estimate, battery cost; refreshed by heartbeats
  (1 s active, 10 s idle).
- **Seamless swap:** every frame carries a session id + sequence number; the receiver keeps a replay window; a link
  that dies has its in-flight reliable frames resent on the next link; lossy streams (display, pointer) just continue
  on the new link from the newest state. **Target: swap in ≤ 2 s without the module noticing** (success criterion 3).
- **Fallback ladder** (each step down drops what the link cannot carry and tells the phone why):
  `T5 cable → T3 LAN → T4 direct → T0 dongle data → T2 BLE → T6 internet → T0/T1 HID-only (L1)`.
  The order is a default; the user may pin a link in settings (L4 "computer side settings").
- **Never silent:** the PC tray and the phone both show the active link(s) and the reason for each switch.

## 3 · Session and trust core

- **Identity:** each phone, PC and dongle has an Ed25519/X25519 identity key made on first start, stored in the OS
  keystore where there is one (Android Keystore, Windows DPAPI, the ESP32's encrypted NVS + flash encryption).
- **Pairing** (out of band, one of): QR shown by the PC and scanned by the phone (as M2 does today); the dongle
  plugged into the phone once over **USB-OTG** (Android USB Host API, no root) to exchange keys (the "preset pair");
  an NFC tag in the dongle's shell; a 6-digit code on the T-Dongle's screen. Pairing results go into a signed
  device list, the pattern of the Data Vault's `trust/devices.json`.
- **Channel:** the Noise Protocol Framework (`Noise_XX` for first contact, `Noise_IK` for reconnects), the same on
  every transport, so security never depends on the link. BLE bonding and TLS underneath are defence in depth, not
  the guarantee.
- **Capability tokens:** each right (`hid`, `input.inject`, `display.view`, `display.extend`, `files.read`,
  `files.write`, `clipboard`, `launch`, `planner`, `gesture`, `camera.as.webcam` …) is granted on the PC side by the
  user, scoped (which phone, which module), expiring (default 30 days, display 30 minutes per stream as M13), and
  signed. The phone presents it, and the PC checks it every time.
- **Audit:** an append-only local log on both sides (`{ "format": "kapocs-audit", "version": 1 }` per line):
  pairing, grants, revokes, link swaps, module starts and stops.
- **Kill switches:** the tray's Stop; the phone's Stop; revoke on either side; unplugging the dongle (for anything
  riding on it); the dongle's button held 3 s (forget all bonds).
- **Level 1 security specifically:** the dongle accepts only bonded phones (BLE LE Secure Connections, directed
  advertising to known phones). New bonds only after its button opens a 60 s pairing window or over the OTG wire.
  HID reports are the only thing L1 can produce. The dongle's firmware is signed, and it refuses unsigned updates.

## 4 · Module host and contract

Every control is a module with a manifest:

```json
{ "format": "kapocs-module", "version": 1,
  "id": "touchpad", "level": 1, "rights": ["hid"],
  "needs": { "latency_ms": 20, "bandwidth_kbps": 8, "reliability": "lossy-ok" },
  "transports": ["T0", "T1", "T3", "T5", "T2"],
  "fallback": ["ptp-touchpad", "relative-mouse"],
  "phone": "feature-touchpad", "pc": "mod-touchpad", "tests": ["touchpad.spec"] }
```

- **Phone side** = a feature module of the app (a panel). **PC side** = a handler in the desktop program, or
  nothing for pure-HID modules. **Dongle side** = a HID report map entry when the module has an L1 face.
- **Fallback chain inside a module**: e.g. display `H.264 hardware → H.264 software → JPEG stills → off`; touchpad
  `Windows Precision Touchpad descriptor → relative mouse + wheel`.
- **Hot-plug:** modules load and unload without restarting the session; a crashing module is restarted at most 3
  times in 60 s, then disabled with a report.

## 5 · Wire format

One framing for every transport: `KP` magic, version, type, flags, session id, sequence, length, payload (CBOR), all
inside the Noise channel from L3 up. The spec lives in `proto/SPEC.md` (written in P1), with **test vectors** shared by
all three implementations (Kotlin, the desktop language, C on the ESP32). Code in any language must pass the same
vectors.

## 6 · Display module rules (from the spacedesk study)

- **R-D1** Capture and encode run in a native helper or an external ffmpeg program, never in PowerShell.
- **R-D2** A virtual monitor uses only the pinned MIT Virtual Display Driver, installed on request through the OS's
  elevation prompt and removed when switched off.
- **R-D3** Input on the shown display needs an encrypted session and its own right (D-206).
- **R-D4** More than one viewer needs one token per viewer and a list in the PC's notice (D-207).

## 7 · Platforms and languages (decided in `setup/DECISIONS.md`)

Phone: Kotlin, Android (min API 28 for `BluetoothHidDevice`; Lite flavour API 28+). Desktop: Go (KD-3). Dongle: C on
ESP-IDF 5.x with esp_tinyusb + NimBLE (KD-4). Protocol core: one spec, three implementations, shared vectors (KD-5).
The existing Node relay stays and is bridged as a module host (KD-6).
