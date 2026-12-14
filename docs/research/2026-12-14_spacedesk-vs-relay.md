# spacedesk vs the PC relay: compatibility with the VRG software profile (2026-12-14)

The research line's copy of the spacedesk study. The full study, its hypotheses H1–H14 and the K0 bench plan are in
[`docs/mobile/research/M77-spacedesk.md`](../mobile/research/M77-spacedesk.md). The work package it feeds is
[`docs/mobile/WP/M77.md`](../mobile/WP/M77.md). This note does what that study did not: it holds each thing we would take
from spacedesk against the **VRG software profile** as a whole, the rules every VRG program already follows. It says
what fits as it is, what fits after a change, and what does not fit. It is also the first input of the Kapocs side
project ([`Kapocs/`](../../Kapocs/README.md)), which takes the phone ↔ PC link further than M77.

## The VRG software profile (what "compatible" is measured against)

Drawn from `CLAUDE.md`, `docs/mobile/DECISIONS.md` and the code as it stands:

| # | Trait | Where it comes from |
|---|---|---|
| P1 | **Windows first, portable.** The H: PC runs Windows 10; tools live in `Full\tools` and run without installing (portable Node, git, Electron) | Drive layout, re-root 2026-10-27 |
| P2 | **Node on the PC, Kotlin on Android, plain HTML pages.** No framework builds for small tools; the Planner and Inventory build into one file | the repo as it is |
| P3 | **Trust is explicit and per device.** QR pairing (M2), one-use tickets, revoke cuts live links, the PC always shows who is connected (M13's notice window), opt-in switches (`--shots`) | `relay-pair.js`, WP M2, M13 |
| P4 | **Offline and LAN first.** Nothing needs the internet or an account to work; cloud is an extra (M7, Kapu guest mode) | GO MOBILE, D-9 |
| P5 | **Open parts, pinned.** Third-party code by tag or exact npm version + sha512 in `vendor-manifest.json`; licences travel with copied code; GPL code is reference only, not linked in | Vendored third-party code |
| P6 | **File formats carry `{ format, version }`**, readers refuse unknown formats | the Founder's ruling, 2026-11-26 |
| P7 | **Nothing installed or changed silently.** Admin rights only through the Master terminal; a driver goes in on request and comes out cleanly | terminal family rules, M77 K4 |
| P8 | **A tool that is not in START does not exist.** `vrg-menu.json` + `vrg-catalog.json` + `check-start.js` | START rules |
| P9 | **Measure before build, gates per phase.** M13's measured table, M77's gates | M13, M77 |
| P10 | **Batch, console and ASCII traps** (CRLF `.cmd`, ASCII console output, PowerShell 5.1 BOM, Avast and fresh `-EncodedCommand` processes) | CLAUDE.md, M13's finding |
| P11 | **No client data on the wire in the clear on shared networks** (hotspot advice in M13; `*.pdf` never committed) | M13, things not to commit |

## Each borrowed technique against the profile

| Technique (from spacedesk) | Fits? | Conditions | Profile traits |
|---|---|---|---|
| GPU capture (Desktop Duplication / WGC) | **Yes, after a change** | Not from PowerShell (the Avast trap, P10): a small native helper or ffmpeg as an external program, behind `relay-screen.js`'s existing packet contract | P1, P2, P10 |
| Hardware H.264 + a codec ladder (HW → SW → JPEG) | **Yes** | ffmpeg as an *external program* (LGPL build, not linked) is P5-clean; our own Media Foundation helper is cleaner still. The ladder is what makes it safe on odd PCs | P5, P9 |
| MediaCodec decode on the phone | **Yes** | Android platform API, no new dependency | P2 |
| USB link (`adb reverse` / tethering) | **Yes, with a limit** | `adb` is already in our toolchain for `mobile.cmd`; the user has to switch on USB debugging, which the app must say plainly. USB never skips the ticket | P3, P7 |
| Virtual monitor (IddCx driver) | **Yes, after a change** | Only the MIT Virtual Display Driver, pinned (P5), installed on request through the Master terminal and removed when off (P7). Never our own kernel-adjacent driver | P5, P7 |
| Touch/pen injection | **Yes, after a change** | Its own right in the ticket, off by default, the notice window says "és irányítja" (P3); **only on an encrypted stream** (D-206) | P3, P11 |
| Encryption/password | **Yes, and overdue** | A session key from the M2 pairing; no new account, no cloud (P4) | P3, P4, P11 |
| Up to 16 viewers + HTML5 viewer | **Partly** | A browser viewer fits P2 (plain page, WebCodecs). More viewers need a per-viewer ticket and a list in the notice window, or P3 breaks. Decide after K0 (D-207) | P2, P3 |
| A separate display product with its own installer and its own driver always loaded | **No** | Against P7 and P8: Képernyő stays a feature of VRG Mobile under the one relay, START-registered | P7, P8 |
| Closed-source parts, licence per device | **No** | Against P5; spacedesk stays a *benchmark and stop-gap*, never a dependency | P5 |

## Verdict

Everything worth taking fits the profile, provided four conditions hold. First, capture and encode run in a native
helper or an external ffmpeg, never in PowerShell. Second, the driver is the pinned MIT one, installed only on request.
Third, input waits for encryption. Fourth, more than one viewer waits for per-viewer trust. The two things that do not
fit (a separate product, closed parts) were already ruled out in M77.

The K0 bench stays the gate. Nothing in M77 K1–K5 is built before spacedesk and M13 have been measured side by side on
the H: PC.

## What this changes outside M77

- **Kapocs** (new side project, [`Kapocs/`](../../Kapocs/README.md)) inherits this verdict as its display module's
  rules: the display is one control module among many, under one trust core. The four conditions above become Kapocs
  rules R-D1 … R-D4 (`Kapocs/ARCHITECTURE.md`).
- **D-206 and D-207** stay in `docs/mobile/DECISIONS.md`; Kapocs refers to them and does not open new numbers for the
  same questions.
