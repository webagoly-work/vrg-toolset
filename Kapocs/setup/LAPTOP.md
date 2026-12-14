# Kapocs runs on the laptop

**The Founder's rule (2026-12-14): the whole Kapocs process is worked on the laptop on the home network**, not on the
desktop. Every phase, workline, session, build and flash happens there. The desktop is only a **test target** and a
place to watch from.

## 0 · The machines

| Machine | Name / address | Role in Kapocs |
|---|---|---|
| **Gaming laptop** | `DESKTOP-3D1P26O` (ASUS TUF Gaming A16), `192.168.0.102` on the home LAN by Ethernet, DHCP (preflight 2026-12-14, G-0012; the Dev Night config's `LAPTOP-EN4C019T` / `.101` were wrong) | **The dev base.** The checkout, every worktree, the Tower and every workline session, all toolchains, flashing, the Android build, the first "radio PC" target (it has Bluetooth and WiFi) |
| Home desktop | `DESKTOP-EE24ALH`, `192.168.0.100` | **A target PC only** (the "big PC" in the test set) and the Founder's second screen. No Kapocs code is written, built or committed here |
| Windows 8 laptop(s) | (from GO REMOTE: secondary clients) | The **"no radio" target** (radios disabled in Device Manager), for Level 1–3 tests |
| Phone(s) | the daily phone + the Xperia | Phone side of every test, on the home WiFi |

## 1 · Where things live on the laptop

GO REMOTE set the laptop up with the VRG layout under `C:\VRG-H\VRG\Full\...` and `subst H: C:\VRG-H`. Kapocs uses
that layout:

| What | Path on the laptop |
|---|---|
| The checkout (vrg-toolset) | `C:\VRG-H\VRG\Full\Planner_VRG_U100` (verified by preflight L0.1, 2026-12-14, G-0011. An older clone `C:\VRG-laptop` also exists on the laptop; Kapocs does not use it) |
| Kapocs worktrees | `<checkout>\.claude\worktrees\kapocs-<line>` (`kapocs-main`, `kapocs-proto`, `kapocs-fw` …) |
| Toolchains | `C:\VRG-H\VRG\Full\tools\...` (Node, git, JDK, Android SDK as the Útravaló put them), plus Go and PlatformIO from L0.3 |
| The Data Vault | clone `webagoly-work/data-vault` next to the checkout (`C:\VRG-H\VRG\Full\data-vault`) when R0 or P1 needs it |
| ESP_lab | not a git repo: copy it from the desktop on a stick (sha256 manifest, as GO HOME step 8 did) only if a line needs it |

`subst` ends at logoff: the Tower runs `subst H: C:\VRG-H` at the start of each session if `H:` is missing, so paths in
the repo keep resolving.

## 2 · Getting the pack onto the laptop (once)

The laptop gets Kapocs through **GitHub origin**, never through the desktop's disk:

1. On the desktop, the Founder merges the setup commits into `main` and pushes (or pushes this setup branch). Until
   then the laptop cannot see Kapocs.
2. On the laptop: `git fetch origin`, then `git switch main && git merge --ff-only origin/main` in the checkout.
3. `git worktree add .claude\worktrees\kapocs-main -b kapocs/main main`. Every later `kapocs/<line>` branch is cut
   from `kapocs/main` on the laptop.

## 3 · L0: laptop preflight (before R0, once; the Tower checks it at every session start)

| Step | Check | If missing |
|---|---|---|
| L0.1 | `git rev-parse --show-toplevel` is the laptop checkout; `git remote -v` shows origin | Founder fixes the clone; the run waits |
| L0.2 | Claude Code signed in to the **Founder's own account**; **Remote Control on for all sessions** (`/config`). GO HOME step 11: it was off last time, and the desktop could not see the laptop's sessions | The Founder switches it on (a setting is the Founder's, not the run's) |
| L0.3 | Toolchains: git, Node LTS, Go (pinned version from R0 Q6), Python 3 + PlatformIO Core (ESP-IDF comes through PlatformIO), JDK 17 + Android SDK + `adb`, and later ffmpeg. `go version`, `pio --version`, `adb version`, `node -v` | Each missing installer is a **hands-on item**: the Founder runs it (or the Útravaló's `UTRAVALO.cmd`, which asks before each installer). The run never installs elevated by itself |
| L0.4 | Power: plugged in; sleep off for the run's length (the desktop app's keep-awake, or Windows power settings by the Founder) | The run does not start a long phase on battery |
| L0.5 | Network: on the home WiFi `192.168.0.x`, network profile **Private** | Founder sets it |
| L0.6 | Firewall: inbound allowed on the laptop for the test ports (relay `47291`, Kapocs LAN ports chosen in P1) for the Private profile only | A rule needs elevation, so it is a hands-on item with the exact command; the run never adds it itself |
| L0.7 | Desktop ↔ laptop reachability: `ping 192.168.0.102` (or `ping DESKTOP-3D1P26O`) from the desktop and the reverse. On 2026-12-11 the desktop could not reach the laptop | Not a blocker for building; it blocks only the cross-PC tests in P4 and later. Hands-on H-004 fixes it before P4 |
| L0.8 | USB: an ESP32-S3 board in BOOT mode shows up as a COM port / USB JTAG device; the phone shows up in `adb devices` | Cable, driver or USB debugging on the phone, as hands-on items |
| L0.9 | Backup path: a USB stick or memory card for the daily bundle | Founder plugs one in |

The Tower writes the preflight result (pass/fail per step) at the top of `ops/PROGRESS.md` for every session.

## 4 · Sessions on the laptop

- **The Tower** is a Claude Code session started **on the laptop** in the `kapocs-main` worktree. Its name and Remote
  Control name are `Kapocs-Tower`, so the Founder can follow and answer it from the phone or the desktop:

  ```
  claude "GO KAPOCS" -n Kapocs-Tower --remote-control Kapocs-Tower
  ```

  (Prompt first, as the Dev Night protocol learnt: `--add-dir` takes a list and would swallow a prompt placed after it.)
- **Workline sessions** are opened **by the Tower, on the laptop**, one per long-running line, each in its own
  worktree: name = Remote Control name = `Kapocs-<Line>` (e.g. `Kapocs-FW`), `--permission-mode auto` with guard
  settings in the Dev Night style. Guards: no merge, no force-push, push only its own `kapocs/<line>`, no stash, and no
  `AskUserQuestion` (questions go to the Tower, which batches them for the Founder). Short packages stay subagents of
  the Tower.
- **The Dev Night skill is not on the laptop yet** (its §6). Until it is copied there (a USB stick with a sha256
  manifest), the Tower opens line sessions with the desktop app's session tools on the laptop, or with the plain
  `claude` line above. It does not use `DN new` from the desktop.
- **No Kapocs session runs on the desktop.** If a desktop session is asked to work on Kapocs, it points to this file
  and stops.

## 5 · Git, merges and copies

- Branches `kapocs/*` live in the laptop checkout. After each green merge into `kapocs/main` the Tower **pushes the
  `kapocs/*` branches to origin** (KD-13). Never force; never another branch.
- **Merging into `main` is the Founder's.** Whichever machine the Founder chooses, the Tower prepares the summary and
  the exact commands in `ops/gates/<phase>.md`.
- **The laptop is never the only copy:** push after every merge, and once a day
  `git bundle create <stick>\kapocs-<date>.bundle --branches=kapocs/*` onto the stick (GO REMOTE rule 3).
- The desktop's checkout is not touched by Kapocs work. It only pulls `main` when the Founder merges.

## 6 · Hardware on the laptop

- Every dongle, the refurbished mouse and every ESP board is **flashed from the laptop** (PlatformIO). Each flash is a
  hands-on item: the Founder plugs the board in and holds BOOT, and the run flashes and tests.
- The laptop is the first target for every level (its own Bluetooth, WiFi and USB). The desktop and the Win 8 laptop
  are reached by **carrying the dongle and the phone over**: the Level 1–3 tests need no software of ours on them.
  Level 4 needs the desktop program, which gets there through the dongle's installer drive (L2) or a GitHub release
  build; both are tests in themselves.
- Phone builds install over USB from the laptop (`adb install`), or through the Actions APK route (GO REMOTE route A).

## 7 · Night and long runs

A long unattended run needs: the laptop plugged in, sleep off (L0.4), Remote Control on (L0.2), and the resume point
kept in `ops/PROGRESS.md` after every package. A usage limit or a reboot then costs one package, not the night.
