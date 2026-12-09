# OpenWrt plan — Cudy TR1200 v1 (the travel router)

*GO-OPENWRT P1, written 2026-12-09 by the remote-night builder (GO REMOTE window, R-Q2 = A). Reading and writing
only: nothing was downloaded, nothing was flashed, no request went to the router. The phases are GO-OPENWRT's
(P0–P5); this file replaces its 1043ND-specific details for this router. The TL-WR1043ND waits for home.*

**Status:** P1 done, **P0 has open facts (§1)** — P2 must not start until they are answered.

## 1. P0 — the facts

From the router's own label (read by the Founder, 2026-12-09):

| Fact | Value | Source |
|---|---|---|
| Model | Cudy TR1200, "AC1200 Wireless Mini VPN Router" | label |
| Hardware version | 1.0 (label "UN1.0") | label |
| Stock admin | `192.168.10.1` / `http://cudy.net/` | label |
| Power | USB-C, 5 V 2 A | label |
| Ports | 2 × 10/100 Ethernet (1 WAN, 1 LAN) + 1 × USB-A (USB 2.0) | label; forum PR text |
| Default SSIDs | stock 2.4 / 5 GHz names on the label (not repeated here) | label |

From the research (§8 lists the sources):

| Fact | Value | Confidence |
|---|---|---|
| OpenWrt target | `ramips/mt76x8`, profile `cudy_tr1200-v1` | **checked** (downloads.openwrt.org, profiles.json) |
| SoC | MediaTek MT7628AN, MIPS 580 MHz | forum (device-support PR text) |
| Flash / RAM | 16 MiB SPI NOR (XMC 25QH128) / 128 MiB DDR | forum (PR text); the image limit 16 252 928 bytes in profiles.json fits |
| Wi-Fi | 2.4 GHz in the MT7628; 5 GHz MT7613BEN (driver `kmod-mt7615e` + `kmod-mt7663-firmware-ap`) | **checked** (profiles.json device_packages) |
| Buttons, LEDs | Reset + a slider switch ("configurable" under OpenWrt); 1 red + 1 white LED | forum (PR text) |
| Board name check | OpenWrt images accept `cudy,tr1200-v1` and `R46` only | **checked** (profiles.json supported_devices) |
| Bootloader | Cudy's, locked: it only takes Cudy-signed images (web upgrade and TFTP recovery) | forum |

**Still open (P0 questions for the Founder):**

1. **Stock firmware version** (Cudy admin page → System / Firmware). Decides whether the intermediate image installs
   cleanly from the web upgrade page. Also note the build date shown there.
2. **A wired path:** does the gaming laptop have an RJ45 port (or a USB-Ethernet adapter in the bag)? The flash and
   any TFTP recovery need a cable. **No cable = no-go for P3.** The router's own short cable counts if it is in the box.
3. **A stock config backup:** if the router was already set up on stock, save its backup from the Cudy admin page to
   a folder outside the repo (e.g. `C:\VRG-H\VRG\Backup\installers\openwrt\stock\`). If it is still at factory
   defaults, nothing to save — say so.
4. **What it must do afterwards** (proposed, confirm or cut): the kit LAN for laptop / phone / Win8 laptops; an uplink
   from hotel Wi-Fi, phone tether or cable; USB stick share; Wake-on-LAN; WireGuard (later, home link).
5. **The fallback uplink while the router is down:** the phone's hotspot straight to the laptop (that is how this
   plan stays online during P3/P4, §4).
6. **Timing:** flash on this trip, or only prepare (P2) and flash at home? See §7 Needs the Founder, D1.

Facts **from the brief that could not be confirmed** tonight (the OpenWrt wiki answers bots with an access-denied
page and git.openwrt.org returned 502): "supported from 23.05.4" and "no DFS". Both are plausible (support was added
in May–June 2024); treat them as unverified. The plan does not depend on them: it uses non-DFS 5 GHz channels anyway.

## 2. What to install — the release and the images

**Target release: OpenWrt 25.12.6** (current stable, released 2026-10-18). Fallback: **24.10.8** (old stable,
2026-07-24). 25.12 uses the **`apk`** package manager instead of `opkg`: commands below are written for it.

There is **no factory image** for this router. OpenWrt builds two files; neither installs from the stock Cudy page.

| File (25.12.6, `targets/ramips/mt76x8/`) | Size | sha256 (from the release's `sha256sums`, read 2026-12-09) |
|---|---|---|
| `openwrt-25.12.6-ramips-mt76x8-cudy_tr1200-v1-squashfs-sysupgrade.bin` | 6 619 411 B | `781629dff9de1d36e869fdb0b93a1fbe62b22ac5b199e1bed0a59b3301f9eb83` |
| `openwrt-25.12.6-ramips-mt76x8-cudy_tr1200-v1-initramfs-kernel.bin` | 6 526 605 B | `c4d6ae0707ebde82af9acadaf1619bad3591baa90015dc17f69eafe32bcd0903` |

Fallback, 24.10.8 (same names with `24.10.8`):
sysupgrade `6c0a8d3844759b4f54cfee6c675e8e969be3d3a9e3e4cd06c319c411a5a47efb`,
initramfs `21ec579eecb66ffd24f5ff8ec535a35572034df64c559c0961f938927b512601`.

These hashes were read through a fetch agent; **P2 compares every file against the live `sha256sums` again** (and
the sizes against `profiles.json`) and that comparison, not this table, is the go / no-go.

The other pieces:

- **Cudy intermediate image** ("OpenWrt firmware to remove signature check"): a Cudy-signed OpenWrt build that the
  stock web upgrade accepts. Cudy publishes these in one Google Drive folder linked from its FAQ page "OpenWrt
  Software Download" (cudy.com). **File name, version and checksum for the TR1200: not found** — the FAQ page has no
  TR1200 row, and Cudy publishes no checksums there. The stock firmware checks Cudy's signature itself, which is the
  only integrity check this file gets. P2 finds the TR1200 file in that folder and records its name, size and sha256.
- **Stock Cudy firmware** (for going back): Cudy download center → TR1200 → V1. The page is script-driven and could
  not be read; **version and file name: open**, P2 records them.
- **Tftpd64** (Windows TFTP server; Cudy's recovery guide links it from Cudy's own CDN). Portable zip.

## 3. The packages — what fits in 16 MiB

The image limit is 16 252 928 bytes; the sysupgrade image is 6.6 MB, so roughly **8–9 MB stays free** for the overlay
(estimate: the JFFS2 overlay and erase blocks take some of it). That is plenty — the size worry of the 8 MB 1043ND
does not apply here. The 128 MiB RAM also leaves room for a file server.

| Need | Packages (25.12 / `apk`) | Note |
|---|---|---|
| Web UI | `luci` (release builds normally ship it; **check after flash**, `profiles.json` does not list it among the defaults) | if missing: `apk add luci` once the router is online |
| USB stick | `kmod-usb-storage`, `block-mount`, `kmod-fs-exfat` (and/or `kmod-fs-vfat`, `kmod-fs-ext4`) | the USB host drivers are already in the device packages |
| Share the stick | **`ksmbd-server` + `luci-app-ksmbd`** | prefer ksmbd: much smaller than Samba 4, which also wants RAM this router does not have to spare |
| Wake-on-LAN | `etherwake` + `luci-app-wol` | wakes a machine on the kit LAN |
| WireGuard | `kmod-wireguard`, `wireguard-tools`, `luci-proto-wireguard` | fits; the 580 MHz MIPS CPU makes it slow — fine for admin, not for bulk transfers |
| Hotel Wi-Fi as uplink | nothing extra (client + AP on the same radio works with the default `wpad-basic-mbedtls`); `travelmate` optional | 2.4 GHz client recommended (§5 known problems) |
| Phone USB tether | `kmod-usb-net-rndis` (Android), `kmod-usb-net-cdc-ncm` | needs a download → only after the router has an uplink once |

Two ways to get them:

- **A (recommended): the plain release image first,** then `apk update && apk add …` once the router is online
  through hotel Wi-Fi, cable or the phone's hotspot (as a Wi-Fi client). The image keeps its official checksum.
- B: a custom image from the OpenWrt Firmware Selector (packages built in). One flash, nothing to download later, but
  its checksum is the build service's own, not in the release's `sha256sums`.

## 4. What is offline when

**The laptop's internet goes through this router on the trip.** From the start of P3 until the end of P4 the router
cannot carry it. Rule: **every download happens in P2**, and during P3/P4 the laptop is online only through the
phone's hotspot (Wi-Fi) while its Ethernet port is cabled to the router.

| Phase | Router | Laptop internet | Phone / Win8 laptops |
|---|---|---|---|
| P2 downloads | stock, working | via the router (or hotspot) | normal |
| P3 step 1–2 (intermediate) | rebooting, then intermediate OpenWrt | **phone hotspot only** | off the kit LAN |
| P3 step 3 (sysupgrade) | flashing ~3–5 min | phone hotspot only | off the kit LAN |
| P4 setup | OpenWrt, not yet configured | phone hotspot only | off the kit LAN |
| P4 done, uplink up | OpenWrt online | back through the router | back on the kit LAN |
| TFTP recovery (if needed) | bootloader | phone hotspot only (the laptop needs a fixed IP on the cable) | off |

Laptop network rule during P3: **Wi-Fi = phone hotspot, Ethernet = the router, nothing else.** Keep the laptop on
mains power; keep the router on a wall USB-C charger rated 5 V 2 A (not a laptop port, not a power bank that may cut
out).

## 5. Known problems (what the research found)

- **Board-name mismatch (the one that will happen).** Cudy's intermediate image calls the board `cudy,tr1200`; the
  OpenWrt images accept only `cudy,tr1200-v1` / `R46`. Flashing the sysupgrade image from the intermediate stops with
  *"Device cudy,tr1200 not supported by this image"*. The device-support author: *"tr1200 and tr1200-v1 are exactly the
  same"*; OpenWrt renamed it in June 2024 (commit `d780d530`), the intermediate image predates that. Users report
  success with **Force upgrade** (LuCI checkbox) or `sysupgrade -n -v -F <file>`; a March 2026 forum post says the same
  on 24.10.5. Forcing skips **every** image check, so it is only allowed after the checks in §6 step 3.
- **Bootloader is locked.** Web upgrade and TFTP recovery accept only Cudy-signed files (stock or intermediate). An
  OpenWrt file cannot be pushed through TFTP recovery without a serial console. This is why the recovery path is
  "back to the intermediate or stock image", not "TFTP the OpenWrt image".
- **TFTP recovery port conflict.** Cudy's own recovery guide says the TR1200 is the one model that must be cabled on
  the **WAN** port; the OpenWrt device PR text says LAN. Follow Cudy (WAN) first, then try LAN.
- **5 GHz (MT7613):** listed as tested and working; one user runs it in client mode. **DFS: not confirmed** either
  way. Use 36–48 for the AP; do not set a DFS channel. If the hotel uplink is only on a DFS channel, take it on 2.4 GHz.
- **10/100 ports only:** wired speed tops out near 95 Mbit/s; not a problem for a travel kit.
- **USB, LEDs, slider:** listed as working in the device PR (USB power + data, LEDs, slider "configurable"). What the
  slider does under OpenWrt (stock: VPN on/off) is **unverified**; P4 checks it with `logread` while moving it.
- **"New flash" warning** on Cudy's FAQ (no downgrade below 2.3.x) names AX3000 models only; the TR1200 is not listed.

## 6. The steps, with go / no-go and rollback

Order: P2 (online) → P3 (offline, guided) → P4 (offline until the uplink is up). The Founder does every click on the
router; Claude prepares, checks hashes, and verifies afterwards. The Founder types every password; none is written
down.

### P2 · Downloads (while online)

Folder outside the repo: `C:\VRG-H\VRG\Backup\installers\openwrt\` (the laptop's mirror of `H:\VRG\Backup\installers`).

1. The 25.12.6 sysupgrade + initramfs files, the release's `sha256sums` and `profiles.json`.
2. The Cudy intermediate image for the TR1200 (Cudy's Drive folder) and the newest Cudy stock firmware for TR1200 V1.
3. Tftpd64 (portable).
4. Optional: the 24.10.8 sysupgrade image (fallback, ~6.5 MB).

**Go** when: each OpenWrt file's sha256 equals its `sha256sums` line and its size equals `profiles.json`; the file
names contain `cudy_tr1200-v1`; the Cudy files name the TR1200 and V1 (the label's hardware version) and their
sha256 is recorded in this file; Tftpd64 starts. **No-go** on any mismatch: download again, never "close enough".

### P3 · The flash (the Founder, guided; a Hungarian step list is written at P3)

**Before anything — go / no-go:**
- Laptop on mains; router on a wall charger; Ethernet laptop ↔ router **LAN** port; WAN unplugged.
- Laptop Wi-Fi on the phone hotspot (fallback internet), nothing else on the router.
- All P2 files present and checked; the stock backup saved (or "factory, nothing to save").
- 30 quiet minutes; nobody needs the kit LAN.

**Step 1 — intermediate image.** Stock admin `192.168.10.1` → firmware upgrade → the Cudy intermediate image, without
keeping settings. Wait until it comes back; do not touch power.
- Go on: the router answers at OpenWrt's default `192.168.1.1` (address **expected, not verified** for Cudy's build;
  if it does not answer there, `ipconfig` shows the gateway the laptop got) and its LuCI / SSH opens.
- No-go / rollback: no answer after 10 min → **TFTP recovery with the stock image** (below).

**Step 2 — check the board.** In SSH: `ubus call system board` and `cat /proc/mtd`.
- Go on: board name `cudy,tr1200` (or `cudy,tr1200-v1`), model TR1200, the flash layout shows one `firmware`
  partition of about 15.5 MB.
- No-go: anything else names another device → stop, report, go back to stock.

**Step 3 — sysupgrade to 25.12.6.** Copy the sysupgrade file (LuCI → System → Backup / Flash firmware, or `scp -O`
to `/tmp`), then re-check its sha256 **on the router** (`sha256sum /tmp/<file>`) against the P2 value.
- Go on: hash equal **and** the only complaint is the `cudy,tr1200` vs `cudy,tr1200-v1` name. Then flash with
  **Keep settings off** and **Force** (LuCI), or `sysupgrade -n -v -F /tmp/<file>`.
- No-go: any other complaint (size, format, missing metadata) → do not force; stay on the intermediate image and report.
- Wait 3–5 minutes; power stays on.

**After P3 — Claude verifies:** ping `192.168.1.1`; LuCI loads (if not: SSH works, LuCI is installed in P4);
`cat /etc/openwrt_release` says 25.12.6; `ubus call system board` now says `cudy,tr1200-v1`; both radios are listed
in `wifi status`.

### P4 · Set up again

1. Root password (the Founder types it).
2. **LAN address: `192.168.10.1`** (the label's address, so the kit notes stay right and it clashes neither with
   home `192.168.0.x` nor with the common hotel `192.168.1.x`) — decision D3.
3. Uplink: hotel Wi-Fi as a 2.4 GHz client (`wwan`), or a cable on WAN, or the phone's hotspot as a Wi-Fi client.
4. Wi-Fi AP: 2.4 GHz + 5 GHz on 36–48, WPA2/WPA3 mixed; the Founder types the key.
5. Once online: `apk update`, then the packages of §3 (and `luci` if missing).
6. USB stick share (ksmbd), WoL, then check the slider in `logread`.
7. Back to normal: laptop / phone / one Win8 laptop on the kit LAN; laptop internet through the router again.

**Go when done:** the three clients see each other (the relay check of GO-REMOTE R1), the laptop reaches the internet
through the router, the stick is readable from the laptop.

### Rollback (any step)

- **OpenWrt boots but something is wrong:** OpenWrt **failsafe** (press a button during the early boot LED blink →
  `192.168.1.1`, SSH without password), or sysupgrade again with the 24.10.8 image (also `-n -F`).
- **Bricked / no answer:** Cudy **TFTP recovery**. Laptop Ethernet fixed IP **`192.168.1.88`/24**, Windows firewall off
  for the duration, Tftpd64 serving the folder with the Cudy file renamed **`recovery.bin`**. Cable to the router's
  **WAN** port (Cudy's TR1200 exception; if nothing is requested, try LAN). Hold **Reset**, power the router on, keep
  holding until the LEDs flash fast or Tftpd64 shows the transfer; release; wait until the LED blinks slowly — it is
  not immediate. Tftpd64's log shows the file name the router asks for if `recovery.bin` is not it.
  The file is the **stock** firmware (back to Cudy) or the **intermediate** image (to try again).
- **Back to stock for good:** OpenWrt → web upgrade is not possible (unsigned path): use TFTP recovery with the stock
  file. "The OEM bootloader is not changed; you can use it as if OpenWrt was never there."
- After any recovery: the laptop's Ethernet back to DHCP, firewall back on.

## 7. Needs the Founder (decisions)

- **D1 · When to flash.** A: prepare now (P2 on the trip), flash at home where a second internet line exists
  (recommended if the trip's only uplink is this router) · B: flash on the trip, using the phone hotspot as the
  fallback · C: keep the TR1200 stock for this trip, OpenWrt later.
- **D2 · The intermediate image has no published checksum.** A: accept it from Cudy's own Drive link, rely on the
  stock firmware's signature check, record our own sha256 in P2 (recommended — there is no other official source) ·
  B: wait for a checksum from Cudy support.
- **D3 · LAN address after OpenWrt.** A: `192.168.10.1` (recommended, §6 P4) · B: OpenWrt's `192.168.1.1` (clashes
  with many hotel networks) · C: another subnet.
- **D4 · Packages.** A: release image, then `apk add` once online (recommended) · B: Firmware Selector custom image.
- **D5 · Release.** A: 25.12.6 (recommended, current stable) · B: 24.10.8 (old stable, `opkg`; choose this if a P4
  package turns out to be missing in 25.12).

## 8. Sources (read 2026-12-09)

- downloads.openwrt.org: `releases/` listing; the front page (25.12.6 current stable, 24.10.8 old stable);
  `releases/25.12.6/targets/ramips/mt76x8/` listing, `sha256sums`, `profiles.json`;
  `releases/24.10.8/targets/ramips/mt76x8/sha256sums`.
- forum.openwrt.org: "OpenWrt support for Cudy TR1200 (MT7628)" (t/198787, the device PR text, 2024);
  "Cudy TR1200 installation – Device is not supported by image" (t/218754, Dec 2024);
  "Cudy tr1200 recovery" (t/220292, Jan 2025); "Flashing Cudy TR1200 from intermediate fw bug (24.10.5)"
  (t/247576, Mar 2026).
- cudy.com: FAQ "OpenWrt Software Download" (the Drive folder, the AX3000 new-flash notice); FAQ "How to recovery
  the Cudy router from OpenWrt firmware to Cudy official firmware" (Tftpd64, 192.168.1.88, `recovery.bin`, the TR1200
  WAN exception).
- Not readable tonight: openwrt.org/toh/cudy/tr1200 and its techdata page (bot wall), git.openwrt.org blobs (502),
  the Cudy download center (script page). Re-read the ToH page in a browser before P3: it holds the
  "OEM easy installation" section the forum points to.
