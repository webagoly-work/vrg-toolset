# remote-night · part 01/3 · openwrt-p1 — builder report

*2026-12-09, branch `wt/remote-night-builder` (from `remote/2026-12`), attempt 1 (no earlier commits of this part).*

## What was done

- **`docs/openwrt/PLAN.md`** (new): GO-OPENWRT P1 for the **Cudy TR1200 v1**: the P0 block (label facts, research
  facts with confidence, open questions), the release and image choice with sha256, the package fit for 16 MiB, the
  offline map, the known problems, P2–P4 steps with go / no-go at each, the rollback (failsafe, TFTP recovery, back to
  stock), the decisions for the Founder and the sources.
- **`GO-OPENWRT.md`**: one bullet at the top of §0 pointing at the TR1200 and `docs/openwrt/PLAN.md`; nothing else changed.
- Commit: **`01814019`** `remote-night(openwrt-p1): docs/openwrt/PLAN.md for the Cudy TR1200 v1 …` (holds both files:
  the first commit attempt failed on a missing git identity after both were staged, so the planned second commit
  for the pointer was folded into this one. They are one logical change anyway.)
- This report: the next commit.

Nothing was downloaded, nothing flashed, no request went to `192.168.10.x` or any router. No password, MAC, serial
number or default SSID in the repo (the label's SSIDs carry a device-specific suffix, so the plan does not repeat them).

## Research results (what the brief said vs what was found)

| Brief | Found |
|---|---|
| target ramips/mt76x8 | **confirmed** (downloads.openwrt.org, profile `cudy_tr1200-v1`) |
| MT7628AN, 16 MB flash, 128 MB RAM, MT7613 5 GHz | **confirmed** by the device PR text on the forum; profiles.json lists `kmod-mt7615e` + `kmod-mt7663-firmware-ap`, image limit 16 252 928 B |
| supported from 23.05.4 | **not confirmed** (ToH page blocked); consistent with support added May–June 2024 |
| install via Cudy intermediate image and/or TFTP | **confirmed, with a catch**: the intermediate image says `cudy,tr1200`, OpenWrt images accept only `cudy,tr1200-v1` / `R46` → the sysupgrade needs **Force** (`sysupgrade -n -v -F`); reported working (Dec 2024, Mar 2026). TFTP recovery only takes **Cudy-signed** files (locked bootloader). |
| no DFS | **not confirmed** either way; the plan avoids DFS channels |
| (new) newest stable | **25.12.6** (2026-10-18), old stable 24.10.8; 25.12 uses `apk`. No factory image: only `initramfs-kernel` and `squashfs-sysupgrade`. |
| (new) TFTP recovery | PC `192.168.1.88`/24, Tftpd64, file `recovery.bin`, hold Reset while powering on; **the TR1200 is Cudy's one model recovered through the WAN port** (the OpenWrt PR text says LAN: conflict noted, WAN first) |

Sources that could not be read: openwrt.org ToH pages (Anubis bot wall), git.openwrt.org blobs (HTTP 502), Cudy's
download center (script page), cudy.com product page (HTTP 429). So: the intermediate image's file name / version /
checksum and the stock firmware's version / file name are **open** and moved to P2. The sha256 values in PLAN.md were
read via a fetch agent from the release's `sha256sums` and cross-checked against `profiles.json`. P2 re-checks them
against the live file before anything is used.

## Tests

No test exists for this part (docs only). Used instead:

| Check | Before | After |
|---|---|---|
| `node tools/check-start.js` | exit 1 (worktree-only misses: `{vrg}\BACKUP.cmd`, `{vrg}\OTG.cmd`, `wifi-heatmapper`, the `.claude\START/BACKUP/OTG.cmd` forwarders: the worktree is not the repo root on H:) | exit 1, the same list, nothing new |
| secret scan of PLAN.md + GO-OPENWRT.md (MAC pattern, serial, password/psk assignments, the label SSIDs) | — | clean |

## What is left

- **P0 answers** (PLAN.md §1): the stock firmware version, a wired path (RJ45 on the laptop or an adapter), the stock
  config backup, what the router must do afterwards, the phone hotspot as fallback, and when to flash.
- **P2** (online): download and hash-check the 25.12.6 images, the Cudy intermediate and stock files (record name +
  sha256 in PLAN.md), Tftpd64. Also re-read openwrt.org/toh/cudy/tr1200 in a real browser (the "OEM easy
  installation" section) and confirm "23.05.4" and DFS there.
- **P3**: the Hungarian step list for the Founder (GO-OPENWRT asks for it at P3).

## Needs the Founder

1. **D1 · When to flash.** A: prepare on the trip (P2), flash at home where there is a second internet line
   (**recommended** if this router is the trip's only uplink) · B: flash on the trip with the phone hotspot as
   fallback · C: keep it stock for this trip.
2. **D2 · The Cudy intermediate image has no published checksum.** A: take it from Cudy's own Drive link, rely on the
   stock firmware's signature check, record our own sha256 (**recommended**) · B: ask Cudy support for a checksum first.
3. **D3 · LAN address after OpenWrt.** A: `192.168.10.1`, the label's address (**recommended**: no clash with home
   `192.168.0.x` or hotel `192.168.1.x`) · B: OpenWrt's `192.168.1.1` · C: another subnet.
4. **D4 · Packages.** A: release image, then `apk add` once online (**recommended**, keeps the official checksum) · B: a
   Firmware Selector custom image.
5. **D5 · Release.** A: 25.12.6 (**recommended**) · B: 24.10.8.
6. **Git identity on the laptop:** none is configured (`user.name` / `user.email`). This run committed with
   `-c user.name=Claude -c user.email=noreply@anthropic.com` (the identity the branch's recent commits already use) and
   changed no config. A: set a repo-local identity once in the laptop clone (**recommended**, so later sessions do not
   trip on it) · B: leave it, each session passes `-c` as this one did.
