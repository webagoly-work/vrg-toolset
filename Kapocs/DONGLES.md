# Kapocs dongles, and our own receiver half for a 2.4 GHz mouse

A dongle exists for one reason: **a PC that cannot hear the phone**. The family below goes from "buy it in any shop"
to "our own board". Two or three of them will survive validation; which ones is decided by the P2 bench, not now.

**Note on the old mouse:** the message that started this mentions "an old mouse like this", but no picture or model
reached this session. Everything below assumes a **generic 2.4 GHz mouse with a USB nano receiver** (guess G-0002).
The R0 fork asks the Founder for the mouse's and receiver's model numbers or photos, and the refurbish plan is fixed
then.

## The family

| | **D1 · Bolti BT** | **D2 · Kapocs-S3** (primary) | **D2b · Bármely ESP32 + CH9329** | **D3 · Felújított egér** (refurbished mouse) | **D4 · BASE** (later) |
|---|---|---|---|---|---|
| What | Any household USB Bluetooth adapter | An ESP32-S3 USB board as our receiver | Any ESP32 we have (CYD, DevKit) + a CH9329 UART→USB-HID chip module | The broken 2.4 GHz mouse, rebuilt as a test transmitter and later a product | Pi Zero 2 W + ESP32-S3 co-processor (the HID DECK BASE) |
| Build | none | flash firmware | wire 4 pins, flash | rework the mouse body | full build |
| Phone link | Bluetooth Classic HID (T1) | BLE GATT (T0), optionally its WiFi | BLE (T0) | — (it is a transmitter: ESP-NOW to D2, T8) | BLE + WiFi + USB gadget |
| PC faces | OS Bluetooth | **HID composite + MSC drive + NCM network / CDC serial** | HID only (CH9329 is keyboard + mouse; no drive, no data face) | — | HID + MSC + NCM + everything Linux can do |
| Works in BIOS | no | **yes** (boot protocol) | yes | — | yes |
| Needs drivers | a Bluetooth stack (Windows 7 may need the vendor's) | none for HID/MSC; NCM built-in on newer Windows (guess, R0) | none | — | none for HID/MSC |
| Level reach | L1 (plus L4 later over the OS stack) | L1, L2, L3, L4 data link | L1 only | test rig; then an L1 "real mouse" mode | L1–L4, offline LAN, hub |
| Cost (approx.) | €5–10, often already in a drawer | €8–15 (LilyGO T-Dongle-S3, Seeed XIAO ESP32-S3, the ESP32-S3-Zero we already use for the Knob Pad) | €3–5 for the CH9329 module | €0 (it is broken anyway) + an ESP32-C3/S3 mini | €30–60 |
| Role | the "no build" floor | the product | the fallback when no S3 is at hand | proves our receiver works without the phone; reuses a dead device | the big brother |

### Why ESP32-S3 for D2

The ESP32-S3 has a **native USB device controller** (TinyUSB in ESP-IDF), **BLE 5** and **WiFi** on one chip. One
board can be a keyboard/mouse/touchpad, a read-only installer drive and a network adapter for the PC, all at once.
The classic ESP32 (the CYD's chip) has no native USB, which is why D2b needs the CH9329 and why the HID DECK concept
says "the BASE terminates USB".

### The D2 USB layout (a guess to verify in P2: G-0003)

The S3's USB controller has endpoint 0 + 6 configurable endpoints. One composite that fits:

| Function | Endpoints | When |
|---|---|---|
| HID: one interface, report IDs for keyboard (boot), mouse (boot), consumer, digitizer/pen, precision touchpad | 1 IN (+1 OUT for keyboard LEDs if kept) | always |
| MSC: read-only "KAPOCS" drive (FAT image in flash or on the T-Dongle's microSD) | 2 (IN + OUT) | L2–L3 |
| NCM: USB network adapter (PC ↔ dongle ↔ phone) | 3 (notify IN + data IN + data OUT) | L3–L4 |
| CDC-ACM serial (alternative to NCM on PCs without an NCM driver) | 3 | L3–L4 fallback |

HID + MSC + NCM = 6 endpoints, which is exactly the budget, with no keyboard LED OUT endpoint. If that does not fit
in practice, the dongle **re-enumerates per mode** (L1–L2: HID + MSC; L3–L4: HID + NCM or HID + CDC). It changes its
USB face when the phone asks, and the PC sees an unplug/replug.

### D2's data face: two ways to carry L4 traffic for a PC with no radio

1. **Through BLE**: phone ⇄ BLE ⇄ dongle ⇄ USB NCM/CDC ⇄ PC. Enough for control, clipboard and small files; not for
   video.
2. **Through the dongle's own WiFi**: the dongle joins the phone's hotspot (or the phone joins the dongle's soft-AP)
   and bridges it to the PC as a USB network adapter. The PC gets a real IP link to the phone, so the display module
   becomes possible on a PC with no WiFi of its own. The ESP32-S3's real WiFi throughput is limited (guess G-0004:
   ~5–15 Mbit/s); P2 measures it, and the display module picks a matching bitrate.

## Our own receiver half for the 2.4 GHz mouse (D3, step by step)

**The goal as understood:** use the broken mouse as a free test subject to build **our own 2.4 GHz RX** (the D2
dongle) and to learn the link. Then grow it into a custom ESP32 piece.

### Option A (recommended): ESP-NOW, our own both halves

- **RX half** = D2 (ESP32-S3 dongle): receives ESP-NOW frames, presents them to the PC as USB HID.
- **TX half** = the old mouse body. Keep the shell, buttons, wheel encoder, battery holder and, if it still works,
  the optical sensor. Replace its dead radio board with an **ESP32-C3 SuperMini** (small, cheap, 2.4 GHz) reading
  the buttons and wheel on GPIO and the sensor over SPI.
- Many cheap mouse sensors speak a simple 2- or 3-wire serial protocol (PAW3205 class); readable or not is a guess
  until the mouse is opened (G-0005). Fallback: an IMU (gyro) instead of the optical sensor, i.e. an air mouse.
- **Why this first:** we own both ends, the protocol is ours, encryption is available (ESP-NOW has CCMP with a
  per-peer key), and the same RX also serves the Knob Pad and the HID DECK units later. It is fully within R4 and R5.

### Option B (research only): talk to the original receiver

Only if the original receiver is a **Logitech Unifying with an nRF24LU1+ chip (model C-U0007)** can it be reflashed
with research firmware. That is rare (other receivers use TI or proprietary chips), irreversible (the original
firmware cannot be restored without SPI programming) and adds nothing Option A lacks. It stays **reading material**
(the MouseJack research shows why these links are weak). It runs on our own units only (R4) and is never part of the
product.

### Option C: the original receiver's shell

A nano receiver's shell is too small for an S3 board, but a full-size older receiver shell may fit an ESP32-S3-Zero.
That is cosmetic: the receiver looks like the old one but is ours inside. It is decided when the parts are in hand
(G-0006).

### D3 test plan (P2 hardware batch)

1. Photograph and identify: mouse model, receiver model and chip markings, sensor chip, battery. Log it in
   `research/D3-mouse.md`.
2. Bench: the C3 in the open mouse body sends button + wheel over ESP-NOW to D2, and D2 shows as a USB mouse on the
   PC. **Gate:** clicks and wheel arrive, 0 lost in 1000 presses, latency ≤ 15 ms (measured with the dongle's own
   timestamps).
3. Sensor: read the optical sensor, or fall back to an IMU. **Gate:** the cursor follows the desk at 1000 Hz polling
   without jitter you can see.
4. Power: deep sleep between moves, wake on motion or click. **Gate:** a month on two AA cells (estimate from
   measured current).
5. Then the phone joins: the same D2 takes the phone over BLE **and** the mouse over ESP-NOW at the same time.
   **Gate:** both move the cursor, without interfering.

## Validating "two or three dongles" (P2 outcome)

The P2 bench scores each candidate on: works on the three test PCs (H: desktop, the gaming laptop, a Win 8 laptop
with radios disabled), works in BIOS, setup time, latency, data-face throughput, cost, availability. The one, two or
three that win are written into `setup/DECISIONS.md` as KD-11. The losers stay documented here.

## Sources (checked 2026-12-14)

- ESP32-S3 USB device stack (TinyUSB classes incl. HID, MSC, CDC, NCM; endpoint count): https://docs.espressif.com/projects/esp-idf/en/v5.2.3/esp32s3/api-reference/peripherals/usb_device.html
- esp-usb device stack: https://docs.espressif.com/projects/esp-usb/en/latest/esp32s3/usb_device.html
- LilyGO T-Dongle-S3 (USB-A, ESP32-S3, 16 MB flash, display, microSD): https://wiki.lilygo.cc/products/t-dongle-series/t-dongle-s3/
- HID Remapper (open-source HID adapter; Bluetooth variant on nRF52840; licence to check in R0): https://github.com/jfedor2/hid-remapper
- Unifying/nRF24LU1+ research firmware, which dongles (C-U0007 only) and the irreversibility: https://github.com/BastilleResearch/mousejack
- nRF24LU1+ datasheet: https://WWW.KEIL.COM/dd/docs/datashts/nordic/nrf24lu1datasheet.pdf
