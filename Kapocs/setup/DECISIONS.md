# Kapocs whole-project decisions

The Founder asked for the broad decisions to be taken **up front**, so the autonomous build does not stop on them.
Each one below is **decided** (by Claude, 2026-12-14) with its reason, its confidence and what would reverse it.
A session may reverse a decision only through R0 evidence or a failed gate, and must write the reversal here with the
date. **Founder-only** items at the end are the few that are genuinely not ours to take.

## Decided

| Id | Decision | Why | Confidence | Reversed if |
|---|---|---|---|---|
| **KD-1** | Kapocs lives in its own top-level folder `Kapocs/` of the vrg-toolset repo, on branches `kapocs/*`; it is a side project with its own GO file, not a VRG Mobile WP | The Founder's request; the repo already holds every reused piece | high | — |
| **KD-2** | Android first; iOS only after v1 | Android has `BluetoothHidDevice` (API 28) and USB host/OTG; iOS restricts both. Légegér already proves the HID path on Android | high | — |
| **KD-3** | **Desktop program in Go** (agent, tray, wizard, system check), one static binary per OS/arch | Cross-compiles to windows/386, windows/amd64, windows/arm64 and linux without a runtime (old PCs, R1-clean offline install); simple for autonomous build/fix loops; good BLE/USB/serial libraries. Node stays for the relay (KD-6). C#/.NET was weighed: Windows-only, and the runtime is a problem on old PCs | medium-high (G-0008: Go's support for the oldest Windows versions to confirm in R0; fallback: an older Go toolchain for the legacy build) | R0 finds Go cannot reach a required OS → legacy build in C or .NET Framework 4.x |
| **KD-4** | **Dongle firmware in C on ESP-IDF 5.x** (esp_tinyusb + NimBLE), built with PlatformIO, versions pinned | NCM/MSC/HID composite and BLE together need ESP-IDF, not the Arduino core. PlatformIO pins toolchains reproducibly | medium-high | — |
| **KD-5** | **One protocol spec, three implementations** (Kotlin, Go, C) bound by shared test vectors in `proto/vectors/` | No shared runtime exists across phone, PC and MCU. The vectors are the contract | high | — |
| **KD-6** | **The Node relay stays**; the Go agent bridges to it as a client and exposes its roles as module C8 | The Planner and Kódváros integrations (`07a-link.js`, `36-link.js`) keep working; nothing is rewritten for its own sake | high | — |
| **KD-7** | **Two APK flavours**: *Kapocs Lite* (L1, Bluetooth permissions only) and *Kapocs* (full) | Android permissions are per app, not per mode, so the Founder's "the APK only allows that feature" at L1 needs its own build (R7) | high | — |
| **KD-8** | **Noise Protocol Framework** (XX then IK) over every transport; X25519, ChaCha20-Poly1305, BLAKE2s; libraries pinned per language | Security independent of the link; small, analysable, implementations exist for Kotlin/Java, Go and C | medium-high (which library per language is picked in R0) | an R0 licence or maturity problem → swap the library, not the framework |
| **KD-9** | The phone app **reuses VRG Mobile modules through a Gradle `includeBuild`** of `Mobile/android` (read-only from Kapocs). Changes to shared modules are made in VRG Mobile, on their own commits | Independence without a code fork that drifts | medium (G-0009) | the build coupling hurts more than it saves → copy with a provenance header |
| **KD-10** | **Kézjel is consumed, not developed**: one interface (`GestureSource` → `GestureEvent`); the engine stays on the Founder's Kézjel fork | The Founder's request | high | — |
| **KD-11** | *Which 2–3 dongles become official*: **decided at the P2 gate** from the bench table; until then D1 + D2 + D3 are all built | Measure before choosing (P9 of the VRG profile) | — | — |
| **KD-12** | Model routing, effort and escalation as in `MODELS.md`; worklines as in `WORKLINES.md` | The Founder asked for whole-progress decisions | high | budget overrun or quality misses → `MODELS.md` revision |
| **KD-13** | Branches `kapocs/<line>`, integration branch `kapocs/main`. **Pushing `kapocs/*` to origin is allowed; merging into `main` needs the Founder** | The Founder allowed GitHub use; `main` stays the Founder's | high | — |
| **KD-14** | Licences: MIT/BSD/Apache/ISC/zlib may be vendored (pinned, notice kept); LGPL only as separate programs; GPL/AGPL reference only | VRG rule (P5) | high | — |
| **KD-15** | Formats: `kapocs-module`, `kapocs-syscheck`, `kapocs-audit`, `kapocs-devices`, `kapocs-guesses`, each `{format, version}` | House rule | high | — |
| **KD-17** | **All Kapocs work runs on the gaming laptop** (`DESKTOP-3D1P26O`): checkout, worktrees, sessions, toolchains, builds, flashing. The desktop is a test target only. Runbook: `LAPTOP.md` | The Founder's rule, 2026-12-14 | high | the Founder says otherwise |
| **KD-16** | Test PCs: the desktop (Win 10, target only, KD-17), the gaming laptop (dev base and first target), one Win 8 laptop with its radios disabled in Device Manager (the "no radio" PC). Test phones: the daily phone + the Xperia | What exists (memory: the two Win 8 laptops, the Xperia from 2026-12-11) | medium (the Founder confirms in R0) | — |

## Founder-only (open)

| Id | Question | Default if unanswered when needed |
|---|---|---|
| **KF-1** | The project's final name (Kapocs is a working name) | keep Kapocs |
| **KF-2** | Buy dongle hardware (T-Dongle-S3, ESP32-C3 SuperMini, CH9329, an NFC sticker): a purchase, so the Founder's | P2 starts on the ESP32-S3-Zero already used for the Knob Pad and on the boards in ESP_lab |
| **KF-3** | Will Kapocs ever be given to others (licence of our own code, code signing certificate, store release)? | private; no store; self-signed builds |
| **KF-4** | D-206 / D-207 (encryption before input; browser viewer, more viewers) in `docs/mobile/DECISIONS.md` | Kapocs follows the recommended A for D-206; D-207 waits for K0 |
