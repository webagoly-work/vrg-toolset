# R0 · the research fork (first thing after setup)

The Founder asked for a fork at the very beginning that adds its own side research, to firm up this setup before any
code. R0 is that fork: a session on branch `kapocs/research`, run by a Tower (Opus) that spreads the questions over
researchers (Sonnet for depth, Haiku for lookups), at most 4 in parallel. It writes `Kapocs/research/R0-<id>.md` per
question, then one `R0-SUMMARY.md` that lists what changed in `setup/DECISIONS.md` and `ops/GUESSES.jsonl`.

**Gate:** every question below answered with sources, or parked with a reason and a default. Then an Architect
checkpoint (Fable) reads `R0-SUMMARY.md` against the decisions, and P1 starts.

## Questions

| Id | Question | Feeds | Model |
|---|---|---|---|
| **Q1** | **The Founder's mouse:** model, receiver model, chip markings, sensor chip (photos). Ask the Founder first; then identify the parts | DONGLES D3, G-0002, G-0005, G-0006 | Sonnet + Founder |
| **Q2** | Android `BluetoothHidDevice`: which phone makers remove or break it, and what Légegér's own history says (the VRG Stack's Légegér sessions) | T1, KD-2 | Sonnet |
| **Q3** | ESP32-S3 USB composite in practice: HID + MSC + NCM within 6 endpoints; NCM support per Windows version (7, 8.1, 10, 11) and Linux; CDC as fallback; remote wakeup | DONGLES G-0003, T0 | Opus (hard) |
| **Q4** | ESP32-S3 real BLE throughput to Android and real WiFi throughput as a bridge (published measurements) | G-0004, the data face | Haiku + Sonnet |
| **Q5** | Windows Precision Touchpad over a USB HID device with no driver: required descriptors and the Windows versions that accept it | C2, G-0007 | Sonnet |
| **Q6** | Go on old Windows: the newest Go version that still targets Windows 7/8.1 and 32-bit; tray and BLE libraries on each | KD-3, G-0008 | Sonnet |
| **Q7** | Noise libraries per language (Kotlin/Java, Go, C on ESP-IDF): licence, maturity, test vectors | KD-8 | Sonnet |
| **Q8** | Android Open Accessory today: does it still work on current Android versions and phones, from Go/libusb on the PC | T5 | Sonnet |
| **Q9** | WebRTC data channels on Android without a heavy library; a rendezvous on Cloudflare (GO CITY's Cloudflare ring) | T6 | Sonnet |
| **Q10** | Web Bluetooth / WebHID / WebSerial support in current browsers on Windows and Linux, for the T7 client | T7 | Haiku |
| **Q11** | Licences of candidate parts: HID Remapper (licence not yet confirmed), esp_tinyusb, NimBLE, the MIT Virtual Display Driver, CH9329 docs, Noise libraries | KD-14 | Haiku |
| **Q12** | Regulatory: EU RED for a self-built device using certified ESP32 modules for personal use, and the line where giving it to others changes things | R5, KF-3 | Sonnet |
| **Q13** | Kokpit presets: can the Kokpit (and Gear Up on `wt/gearup`) save and load a whole preset? If not, the smallest addition that lets `setup/PROMPTS.md` become presets | PROMPTS.md | Sonnet |
| **Q14** | The laptop base: confirm the laptop checkout's path and that its `main` holds the Kapocs pack, run preflight L0 (`LAPTOP.md` §3), and list what the Founder must fix (Remote Control, toolchains, firewall, desktop ↔ laptop reachability) | LAPTOP, WORKLINES | Tower + Founder |
| **Q15** | Prior art scan (reference only, R4/KD-14): KDE Connect, Barrier/Input Leap, scrcpy, Deskreen, Unified Remote, HID Remapper, spacedesk. What each does better, what to take as an idea, what to avoid | the whole design | Sonnet |

## Questions for the Founder (bundled into one message at R0's start)

1. Photos or model numbers of the old mouse and its receiver (Q1).
2. Which phones and PCs are in the test set (KD-16)?
3. The laptop preflight's failed steps (Q14): Remote Control for all sessions, missing toolchains to install, the
   firewall rule, the desktop ↔ laptop ping.
4. May hardware be ordered (KF-2), and is a name other than "Kapocs" wanted (KF-1)?

The fork does not wait for the answers: it researches everything else, uses the defaults in `setup/DECISIONS.md`, and
flags what rests on a missing answer.
