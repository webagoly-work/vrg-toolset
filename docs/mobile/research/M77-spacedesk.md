# spacedesk vs the PC relay: what to learn, how to measure it, what to build (M77 K0)

Written 2026-12-14. Redoes the 2026-12-10 comparison that produced [WP M77](../WP/M77.md). That one was written from
general knowledge; this one checks spacedesk's public documentation and support forum (sources at the end). It also
adds a measuring phase (**K0**), because spacedesk is already installed on the H: PC (`spacedeskService` runs there).
So "where is it better" can be measured on our own desk instead of guessed.

**The rule from M77 stays:** learn the techniques, keep our relay, use proven open parts for the display pipe, do not
clone spacedesk. Black-box observation only: we use spacedesk as a user would, measure what it does, and watch our own
LAN traffic. We do not decompile, patch or copy its binaries.

## 1 · What we compare

| | **spacedesk** (datronicsoft, closed source) | **Our PC relay + Képernyő** (`phone-relay-server.js`, `relay-screen.js`, M13) |
|---|---|---|
| What it is | A display product: a Windows driver package (virtual displays plus a network display server) and viewers for Android, iOS, Windows and HTML5 | The trusted control hub of VRG Mobile: pairing, Légegér, files, launch, board, Claude, ports, notifications, and Képernyő (screen) as one feature among many |
| Picture | Extends or duplicates the Windows desktop onto the device | Mirrors one existing monitor or the foreground window |
| Encoding | Selectable: MJPEG, H.264 software, H.264 hardware (Media Foundation encoder MFT; "forced" variants) | JPEG stills from `CopyFromScreen` in PowerShell, q 45–60, 960 or 1280 px |
| Frame rate | User-set custom FPS; 60 Hz is common, 90 reported, 120 tried | ~9.5 frames/s capture-bound; 6–9.5 on the phone over WiFi, 0.5–1.5 when the PC is busy |
| Links | Ethernet, WiFi, WiFi direct, USB tethering / USB-to-Ethernet, and a dedicated "USB Cable Android" mode | WiFi/LAN; the phone's hotspot (M7); `adb reverse` reaches `localhost:47291` but is not offered in the view |
| Input | Touch absolute or relative (touchpad), pen, hardware and on-screen keyboard; Windows viewer can emulate touch as mouse | Légegér: relative pointer, clicks, keys; tapping the picture does not click (by design in M13) |
| Viewers | Up to 16 Android/iOS/Windows viewers + one HTML5 browser viewer | One viewer at a time (a second is refused and told who watches) |
| Security | Encryption/password option; since 2.2.11 remote keyboard over the network needs it switched on | QR pairing (M2), one-use 60 s ticket, `--shots` opt-in, notice window with Leállítás, 30-min limit, revoke cuts the stream; **traffic is plain HTTP** |
| Visibility at the PC | Nothing like our notice window known (to be checked in K0) | An always-on-top notice naming the phone, with a stop button |
| Licence | Free non-commercial; paid business licence per viewer device (one-time in-app purchase); free version's driver expires and needs updating | Ours |

### Corrections to M77's assumptions

- **"no pairing or trust model": wrong.** spacedesk has an encryption/password option and requires it for network
  keyboard input since 2.2.11. Our trust model is still the stronger one (per-phone pairing, tickets, revoke, the notice
  window). But spacedesk encrypts and we don't. That is a gap, not a lead.
- **"hardware-encoded video": only partly.** Hardware H.264 is one of several modes. The forum shows it failing on some
  GPUs and drivers, and on an old NVENC (GTX 750 Ti) users found **MJPEG smoother than H.264**. Lesson: a codec
  *ladder* with a per-PC fallback, not one fixed pipe.
- **USB is less magic than assumed.** spacedesk's own manual ranks USB tethering as "intermediate", behind wired
  Ethernet, though ahead of WiFi through a router. Users report USB fixing WiFi lag, and also a lot of cable, USB
  debugging and conflicting-app trouble. K3's gate ("USB must beat WiFi or it stays an option") is right.

## 2 · Where spacedesk is (probably) better: the hypotheses to test

Each line is a claim K0 will confirm or reject with a number. Only confirmed ones become build work.

| # | Hypothesis | Measured by | If true, it goes to |
|---|---|---|---|
| H1 | Much higher frame rate on the glass (≥ 30 vs our ~9) | FPS overlay filmed on the phone | M77 K1+K2 (already planned) |
| H2 | Lower end-to-end latency (screen change → phone pixels) | stopwatch page on the PC, phone filmed beside the monitor at 240 fps (slow-motion), frame difference | K1+K2 |
| H3 | Less PC CPU for a moving screen | Process CPU of spacedesk's service vs our PowerShell capture, same scene | K1 |
| H4 | Less bandwidth at the same readability | per-process network bytes (Resource Monitor / `Get-Counter`) | K1 (bitrate targets) |
| H5 | The codec ladder makes it work on more PCs | Try each spacedesk encoder mode on H: and on one weaker PC (a Win 8 laptop as the *viewer* is fine; the gaming laptop as a second *host*) | new **K1b** codec ladder |
| H6 | Extending the desktop beats mirroring for real work (dragging a Planner window onto the tablet) | a scripted 10-minute task done both ways, time + mistakes | K4 (already planned) |
| H7 | Absolute touch / pen on the picture is faster than Légegér for pointing | 20 targets clicked both ways, time and misses | K5, plus a new absolute/relative switch |
| H8 | It recovers better from WiFi drops, sleep, phone rotation | scripted drop (router off 5 s), screen-off, rotate: time to picture | relay reconnect logic (`kit-core` viewer states) |
| H9 | The phone runs cooler / longer (hardware decode) | battery % and temperature after 30 min, same brightness | K2 |
| H10 | Setup to first picture is shorter | stopwatch from "open app" to picture, cold and warm | M2 pairing UX, K3 link choice |

Where we expect to stay ahead (K0 checks these too, so the report is fair): the trust model and the notice window
(H11), one app instead of a separate product per job (H12), no driver installed until asked (H13), and lock screen /
UAC behaviour (H14: we report "not visible" and recover; what does spacedesk show?).

## 3 · K0: the learning phase (on H:, before any K1 code)

**Output:** `docs/mobile/research/M77-K0-bench.md`, a table per hypothesis with numbers, each marked better / same /
worse, and a verdict line that orders K1–K5.

**Setup**
- PC: the H: desktop (i5-10400F, three monitors, M13's baseline machine). Phone: the daily phone; tablet if available.
- spacedesk: the installed version, its number written down. Our side: the current `phone-relay-server.js --shots`.
  Only one runs at a time; spacedesk's virtual display is switched off while we measure ours.
- Licence: benchmarking an installed tool for our own engineering decision. Check the
  [licensing page](https://spacedesk.net/licensing) terms before using it for paid client work. That decision is the
  Founder's, not part of K0.

**Scenes** (the same for both, 60 s each): a still Planner plan, scrolling a long Planner list, dragging a window, the
Kódváros 3D view orbiting, a 1080p video, typing in a text editor.

**Links:** home WiFi through the router, the phone's hotspot, USB (spacedesk's USB mode / our `adb reverse`).

**Measures** per scene × link × tool: frames/s at the glass, latency (median of 10), PC CPU % and GPU % of the
process, KB/s, phone battery and temperature (30-min run only), and a readability score: can a 10 pt Planner label be
read without zooming (y/n).

**Tools to build for K0 (small):**
- `tools/screen-bench/stopwatch.html`: a full-screen millisecond counter plus a moving test bar. Served by the
  relay or `node MindMap/serve.js`, so the same page measures both tools.
- `tools/screen-bench/sample.ps1`: samples a named process's CPU, GPU engine use and network bytes every 500 ms to
  CSV, so both tools are measured the same way.
- A note template for the filmed latency reading (240 fps slow-motion on a second phone, count frames between the
  PC's and the phone's counter).

**Black-box observation (own LAN, own traffic):** which ports spacedesk opens, whether its stream is encrypted with
the password on and off (Wireshark capture on the PC: readable JPEG/H.264 headers or not), how it announces itself
(discovery), and what it shows on the PC while a viewer is connected. This answers H11 and tells us what the "encrypt
the stream" work in M77's Later is up against.

**Gate:** K0 is done when every H1–H14 has a measured row. If spacedesk turns out *not* better on a line (H5 or H8,
say), that line is dropped from the build, and that is a result too.

## 4 · Integration: our version, by finding

How each confirmed advantage lands in M77, in our own design. The relay stays the single owner of trust.

| Finding (if confirmed) | Our version | Phase |
|---|---|---|
| H1–H4 video beats stills | GPU capture + hardware H.264 behind the same packet contract; JPEG stays as the fallback | K1, K2 (planned) |
| H5 codec ladder | The relay probes once per PC: hardware H.264 → software H.264 → JPEG. It remembers what worked in the relay's settings, and the view shows which codec runs. A manual override covers the GTX-750-style case where MJPEG is smoother | **K1b (new)** |
| Encryption (spacedesk has it, we don't) | A session key from the M2 pairing handshake (the keys exist); the `/screen` stream and K5 input encrypted. **K5 input is not allowed without it**, the same rule spacedesk applies to keyboard input | moved from Later into **K5's prerequisite** (D-206) |
| H6 extend > mirror | MIT Virtual Display Driver, on request, monitor sized to the phone | K4 (planned) |
| H7 absolute touch | Touch on the picture with a **mode switch: absolute (tap = click there) / relative (Légegér-style touchpad)**, plus pen with pressure; on-screen keyboard button | K5, extended |
| FPS choice | A frame-rate cap in the view (15 / 30 / 60 / device max), default from the phone's refresh rate | K2, extended |
| H8 recovery | Auto-reconnect with a fresh ticket while the pairing holds; the viewer's "reconnecting" state in `kit-core` | K2, extended |
| H10 setup | One button "Képernyő" that picks the best link (USB if `adb reverse` answers, else LAN, else hotspot) and says which | K3 |
| HTML5 viewer / multi-viewer | A browser viewer (WebCodecs H.264 decode) would let the two Win 8 laptops or any PC browser be a screen. More than one viewer at a time needs per-viewer tickets and a list in the notice window | **Later, D-207** |

What we do **not** take: closed-source parts, a driver we write and sign ourselves (D-204 A stands), and a second
product beside VRG Mobile. Képernyő stays a feature of the one app, under the one relay.

## 5 · Order of work

1. **K0** (this file's §3): build the two bench tools, run the bench on H:, write `M77-K0-bench.md`. About one
   evening at the PC plus the phone.
2. Re-rank M77's phases by K0's numbers; take D-202 … D-207 with the Founder.
3. K1 (+ K1b) → K2 → K3 → K5's encryption prerequisite → K4 → K5, each with its gate as M77 writes it.

## Sources

- spacedesk manual, introduction and link ranking: https://manual.spacedesk.net/
- Input (absolute/relative touch, pen, keyboard; encryption needed for network keyboard since 2.2.11):
  https://manual.spacedesk.net/MouseKeyboardTouchscreenAndPenIn.html
- Limitations (up to 16 viewers + one HTML5; resolution limits): https://manual.spacedesk.net/Limitations.html
- Licensing: https://spacedesk.net/licensing
- Frame-rate setting: https://spacedesk.net/dt-documentation/performance-tuning/framerate-per-second
- Hardware encoder via Media Foundation MFT (support answer): https://spacedesk.net/support-forum/topic/h264-encoder-initialization-failed-on-server-side
- MJPEG smoother than H.264 on old NVENC: https://spacedesk.net/support-forum/topic/high-cpu-usage-with-spacedesk-over-usb
- USB mode in practice (cables, USB debugging, conflicting apps, 60–90 Hz):
  https://spacedesk.net/support-forum/topic/spacedesk-android-usb-connection-not-working-solutions-summarised-2025
- Virtual Display Driver (MIT, signed, IddCx 1.11): https://github.com/VirtualDrivers/Virtual-Display-Driver
