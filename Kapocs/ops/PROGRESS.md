# Kapocs progress

The resume point for every run. Update it after every package (done, next, blocked, requests, resume point). A run
stopped by a usage limit resumes from the last line under **Resume point**.

## Now

- **Phase:** S0 done (2026-12-14). Next: **R0**, the research fork (`setup/R0-RESEARCH-FORK.md`).
- **Machine:** the gaming laptop (`setup/LAPTOP.md`, KD-17). Every run starts with preflight L0 and writes its result
  here.
- **Branch:** the setup pack was written on the desktop, on `claude/goofy-banach-1116a4`, together with the spacedesk
  study. It reaches the laptop through `main` on origin (H-003). There `kapocs/main` is cut from `main`, and R0
  branches `kapocs/research` from `kapocs/main`.

## Laptop preflight (latest)

Run 2026-12-14 on the laptop (`DESKTOP-3D1P26O`, ASUS TUF Gaming A16), read-only, by the session asked from the desktop.
Checkout: `C:\VRG-H\VRG\Full\Planner_VRG_U100`, `main` fast-forwarded to `26a96081`, worktree
`.claude\worktrees\kapocs-main` on `kapocs/main` (H-003's git half done).

| Step | Result | Finding | Hands-on |
|---|---|---|---|
| L0.1 | PASS | toplevel = `C:/VRG-H/VRG/Full/Planner_VRG_U100`, origin = `webagoly-work/vrg-toolset` (G-0011 verified) | — |
| L0.2 | PARTIAL | signed in to the Founder's account; Remote Control used per session, but **"on for all sessions" is not set** | `/config` → Remote Control for all sessions |
| L0.3 | PARTIAL | git 2.56.1, Node v26.14.0, JDK 17.0.21, adb 1.0.41 (`tools\android-sdk`) OK; **Go, Python 3 (only the Store stub), PlatformIO missing**; ffmpeg missing (needed later) | install Go (version after R0 Q6), Python 3, PlatformIO Core |
| L0.4 | FAIL | on AC power (79 %), but plan "Kiegyensúlyozott" sleeps after **10 min on AC** (4 min on battery) | sleep off on AC for runs (or the desktop app's keep-awake) |
| L0.5 | FAIL | on the home LAN by **Ethernet, 192.168.0.102** (gateway .1), profile **Public**; WiFi disconnected | set the Ethernet profile to Private |
| L0.6 | FAIL | firewall on in all profiles; no inbound rule for 47291 (P1 ports not chosen yet) | rule for 47291 on Private only (command from the Tower) |
| L0.7 | PARTIAL | laptop → desktop `DESKTOP-EE24ALH` = 192.168.0.100 answers (0 ms). Desktop → laptop failed because it pinged .101 (laptop is .102) and the Public profile drops inbound ICMP (G-0012 replaced) | H-004: Private profile, then `ping 192.168.0.102` from the desktop; DHCP reservation suggested |
| L0.8 | FAIL | no COM ports, `adb devices` empty (nothing plugged in); Bluetooth present | plug in an ESP32-S3 in BOOT; phone with USB debugging |
| L0.9 | FAIL | only `C:` present, no stick or card | plug in a backup stick |

## Resume point

`R0 · not started` → preflight L0 on the laptop, then start with the Founder questions message, then Q2–Q15 in parallel (≤ 4 researchers), Q1 when the
photos arrive.

## Requests between lines

(none)

## Parked / STUCK

(none)

## Architect checkpoints used

| Date | Phase | Topic | Outcome |
|---|---|---|---|

## Log

- 2026-12-14 · S0 · setup pack written: README, CHARTER, ARCHITECTURE, DONGLES, CONTROLS, PLAN, setup/*, ops/*;
  guesses G-0001…G-0010 registered; hands-on H-001, H-002 queued.
- 2026-12-14 · H-003 (git half) · laptop: `main` → `26a96081`, `kapocs/main` cut, preflight L0 run (read-only): 1 pass, 3 partial, 5 fail; G-0011 verified, G-0012 replaced (laptop = `DESKTOP-3D1P26O`, 192.168.0.102). Left of H-003: Remote Control for all sessions, start the Tower.
