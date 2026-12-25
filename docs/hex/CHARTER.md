# HEX (HexFields): charter

Opened 2026-12-22 by the Founder. Kept by **HexTower**, the orchestrator of this devline. Every Hex session reads this first.

## 1. What it is (the Founder's brief)

- Full name **HexFields**, in daily use **HEX**.
- A **pair**: a desktop program in an **Electron** shell, and a companion **Android APK** (VRG Mobile's standards).
- Personal software, first and foremost for the Founder's own use. **Its own entity**, yet connected to the Founder's other
  digital points of interest: work, personal, creative.
- It collects the **best features built so far**, as **new versions** made to fit Hex.
- **The desktop half comes first.** The Founder lists its features; the list goes into `docs/hex/FEATURES.md`.

## 2. The look: four axes

The default frontend is one design system that can be shifted towards any of four axes, giving a mixture of the four.
It extends what was made for MindSpace.

| Axis | Character (the Founder's words) | Source |
|---|---|---|
| **west** | Öltöny | `shared/fekete/fekete.css`; rules and values also in `Otletter/mindspace/themes/oltony-hex/README.md` |
| **hex** | the new MindSpace style | `Otletter/mindspace/themes/oltony-hex/` (on `main`) |
| **tech** | the Tech derivative style | `shared/vrg-ui-kit/tokens/theme-technician.css`, `tp-theme.js`, `hexnav`, `ladder` |
| **machine** | inspired by Person of Interest | `shared/vrg-ui-kit/tokens/theme-machine.css`, `scanframe`, `hexradar` |

The tech and machine sources are **not on `main`**: read them with `git show claude/themes-machine-mesa:<path>`.
The Founder confirmed both sources on 2026-12-22, and asked for an overall rework for full modularity: **four complete core design
systems, each with its own full set of assets, used in tandem**. Built by HexCores, merged 2026-12-22 (`reports/hexcores.md`).
Machine borrows a general feel only; nothing is copied from the show.

## 3. Working rules

1. One task, one session, one worktree, one branch. **Only HexTower merges**, and only on the Founder's yes.
2. A session writes only in the folders it owns (§4). Something needed elsewhere goes into its report.
3. **Hex is self-contained.** Everything it runs on is inside `Hex/`; sources are copied in with their origin noted (and the
   licence notice for third-party code), never linked. Hex can then move to another repo as one folder.
4. Links to VRG and other systems go through named connectors, off by default. No client data, tokens or personal data in git.
5. New file formats open with `{ "format", "version" }`. Every multi-pane screen has draggable dividers with an on/off
   toggle, remembered between runs.
6. No push, no merge, no published page without the Founder. Existing apps are read, not changed.
7. Finish with `docs/hex/reports/<name>.md`: what was built, `## Verify` (exact commands), `## Merge`, `## To confirm`.
   Commit, then end the turn.

## 4. First wave (needs no feature list)

| Session | Task | Owns |
|---|---|---|
| **HexSuit** | The four-axis design system: tokens, the mixing engine, a specimen page | `Hex/design/`, `docs/hex/DESIGN.md` |
| **HexFrame** | The Electron shell: an empty, working frame that features plug into | `Hex/desktop/`, `docs/hex/ARCHITECTURE.md` |
| **HexHarvest** | A census of existing features worth remaking for Hex | `docs/hex/HARVEST.md` |

**The seam between HexSuit and HexFrame:** the shell reads its look only from CSS custom properties named `--hx-*`, and the
mix is one record: `{ "format": "hex-mix", "version": 1, "west": n, "hex": n, "tech": n, "machine": n }`, four weights from
0 to 1 that add up to 1. HexFrame uses a small placeholder set of `--hx-*` values until HexSuit is merged. The base roles:
`--hx-bg`, `--hx-panel`, `--hx-line`, `--hx-ink`, `--hx-dim`, `--hx-live`, `--hx-ask`, `--hx-stop`, `--hx-pass`,
`--hx-font-label`, `--hx-font-data`, `--hx-chamfer`. HexSuit may add roles, not rename these.

Later: one session per desktop feature once the Founder's list is in, then the Android companion.

**The foundation** (2026-12-22): Hex is also built from the ground up, in layers. The list and its state: `FOUNDATION.md`.

## 5. Open for the Founder

- **Home.** `Hex/` starts in this repo as one movable folder. The planned `hex-tech` repo is Ötlettér's home
  (`docs/otlettar/HARNESS.md` §9); whether Hex lives there too is not decided.

Decided 2026-12-22: the tech and machine sources (§2). The particles are the **Raj swarm**, and motion starts at **50 %**. MindSpace is a main feature of Hex (`MINDSPACE.md`); Ötlettér is left behind
until the Founder signals.
