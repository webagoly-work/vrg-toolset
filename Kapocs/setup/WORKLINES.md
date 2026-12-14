# Kapocs worklines

| Line | Branch | Worktree | Owns (paths) | Starts | Runs in parallel with | Model |
|---|---|---|---|---|---|---|
| **TOWER** | `kapocs/main` | `.claude/worktrees/kapocs-main` | `Kapocs/*.md`, `Kapocs/setup/`, `Kapocs/ops/PROGRESS.md` | R0 | everything (it coordinates) | Opus |
| **RES** | `kapocs/research` | none (writes only `Kapocs/research/`) | `Kapocs/research/` | R0 | — (R0 is mostly alone) | Sonnet/Haiku |
| **PROTO** | `kapocs/proto` | `…/kapocs-proto` | `Kapocs/proto/` (spec, vectors, generator) | P1 first | nothing until the vectors exist; then all | Opus (+ Fable review) |
| **QA** | `kapocs/qa` | `…/kapocs-qa` | `Kapocs/sim/`, `Kapocs/tests/`, CI config | P1 | all | Sonnet; red team Fable |
| **FW** | `kapocs/fw` | `…/kapocs-fw` | `Kapocs/firmware/` | P1 skeleton, P2 real | AND, PC | Opus (USB/BLE), Sonnet |
| **AND** | `kapocs/android` | `…/kapocs-android` | `Kapocs/android/` | P1 skeleton | FW, PC | Opus (core), Sonnet (panels) |
| **PC** | `kapocs/pc` | `…/kapocs-pc` | `Kapocs/pc/` (Go agent, tray, wizard) | P1 skeleton | FW, AND | Opus (core), Sonnet |
| **MOD** | `kapocs/modules` | `…/kapocs-mod` | `Kapocs/modules/` + module panels/handlers by agreement | P5 | AND, PC (by path agreement) | Sonnet |
| **DOC** | `kapocs/main` | (Tower's) | `Kapocs/docs/` | P10, plus a running update | — | Haiku/Sonnet |

## Rules

- **One writer per path.** A line writes only inside the paths it owns. A change outside them is requested from the
  owning line through `ops/PROGRESS.md` ("REQUEST →"). Shared files (`proto/`) are owned by PROTO alone.
- **Contract first:** no protocol code in FW, AND or PC until PROTO's vectors are tagged `proto-v1`. Until then those
  lines build skeletons, simulators and UI.
- **Merges:** a line merges into `kapocs/main` when its package is green (own suite + the vectors + the simulators).
  The Tower merges; never `--force`; a conflict is resolved by the line that owns the path.
- **`main`:** only the Founder decides when `kapocs/main` goes into `main`. The Tower prepares a summary and the
  merge command. (CLAUDE.md: never work in the backup remote; confirm `git rev-parse --show-toplevel`.)
- **Pushing:** `kapocs/*` branches may be pushed to origin (KD-13) after each green merge, never forced.
- **Machine: the laptop, every line** (`LAPTOP.md`). Worktrees are made with `git worktree add` from the **laptop's**
  checkout (`C:\VRG-H\VRG\Full\Planner_VRG_U100`, G-0011) under `.claude\worktrees\kapocs-<line>`. The desktop's
  checkouts (`C:\VRG-rescue\...`, H:) are never used for Kapocs work.
- **The shared stash is off limits** (other sessions use it): use WIP commits.
- **Sessions:** each line may run as its own Claude Code session **on the laptop** (`start_session` from the laptop's
  Tower, or `claude "<brief>" -n Kapocs-<Line> --remote-control Kapocs-<Line> --permission-mode auto` with the guard
  settings of `LAPTOP.md` §4; fresh context, its brief from `PROMPTS.md`) or as a subagent of the Tower. Rule of thumb: a line that will run for hours and end in its own branch
  is a session; a package of under an hour is a subagent.

## Why these lines run in parallel

- FW, AND and PC share **nothing but the protocol**, so once the vectors exist they cannot collide.
- QA builds the simulators that let FW/AND/PC test **without hardware** (the Founder's time is the bottleneck), so it
  starts at once.
- MOD waits for P4's module host, because modules without a host are guesses.
