# Asztal 2.0 — night build pack (for Tower)

> Written 2026-12-15 by devline **Heron** on the Founder's word, for **Tower** to compose into one unattended night
> session with forks. Heron builds nothing itself. The architecture is `docs/desktop/ARCHITECTURE-2.md` (this branch,
> `dn/heron`); the guidelines are S1-S7 in `docs/living/SIDE-WINDOW.md`.

## The Founder's order (2026-12-15)

> "inform Tower so compose a high value session with forks as night sleeping session (worktree based, without
> permissions stops, independent work with dynamic model and dynamic context settings for them. Build a prototype, but
> you can go ahead and build the proper version of it as well - just use a munkavászon like logger that records and
> saves the writtens Napló that is created"

Reading:
- **One night session, several forks**, each fork in its own worktree and `dn/<code>` branch (the Dev Night protocol).
- **No permission stops**: auto mode, the Dev Night deny list still holds (no merge, no force push, no settings change,
  no `git stash`); a blocked action is logged as `BLOCKED`, never retried another way.
- **Independent work**: forks do not wait on each other except where §3 says; each owns its own files (§4).
- **Dynamic model and context per fork**: each fork names its model, effort and context set, and the rule for moving
  up or down (§2).
- **Both the prototype and the proper version**: the Session view spike first (fast, visible in the morning), then the
  proper engine (Lapok 2, tile catalogue, session model) and the proper Session view on it.
- **A Munkavászon-like Napló logger**: every fork's written Napló (prompts, Claude's texts, events, errors, as the
  Munkavászon's Napló panel shows them) is recorded and **saved as files**, so the night can be read and replayed in the
  morning without the live server (§5).

## 1. Before the night (Tower, with the Founder)

1. Decide the Tablet branch `worktree-tablet-tt` (a3e444dd): merge it into `main`, or rule it out for now. The night
   does **not** need it (the Tablet face is phase A2-6, not tonight); the forks must not touch `Tablet/` or
   `shared/fekete/` either way.
2. Merge `dn/heron` (docs only) so every fork reads `ARCHITECTURE-2.md` and this pack from `main`.
3. Answers already in: A2-Q1 (faces: Tablet · Overview · Session view), A2-Q2 (first tiles: Changes, Files,
   Environment). Still open, and **taken as the proposed default tonight** (logged as `DECIDED` by the fork that meets
   it): A2-Q3 launches land on the current sheet; A2-Q4 Overview members are cards; A2-Q5 invisible outline = no border,
   a hairline on hover; A2-Q6 outside sessions are read-only members.

## 2. Forks

Model and effort are a starting point, not a cage. **Dynamic rule for every fork:** start at the named model; after two
failed test runs on the same batch, move up one step (haiku → sonnet → opus, effort +1) for that batch only, and log
`DECIDED: escalated <batch> to <model> - <why>`; a mechanical batch (renames, fixtures, docs) may move down one step.
**Dynamic context rule:** each batch starts from the fork's `PROGRESS.md` and its context set below, not from the whole
history; compact (or hand over to a fresh session) at the end of each batch; never load `Stack/out/stack.json` or a
whole `vrg-dashboard.html`, read by `grep` + ranges.

| Fork | Code (proposed) | Builds | Model / effort | Context set |
|---|---|---|---|---|
| **N** | the Napló logger | §5: `tools/naplo/` recorder + saved Napló + a viewer | sonnet / medium | `SessionCanvas/vrg-munkavaszon.html` (only the `model:begin`..`model:end` block), `SessionCanvas/test/model.test.js`, `SessionCanvas/serve.js` header |
| **P** | prototype | A2-3 spike: the *session-default* preset on today's 4×4 Lapok; terminal 2×2 in the middle; Changes (`git.js`), Files (`fsview.js`), Environment (new, read-only); grey ground, borderless tiles | sonnet / medium | ARCHITECTURE-2 §2.3, §3, §4; `Dashboard/shell/lib/sheets.js`, `presets.js`, `claudeterm.js`, `git.js`, `fsview.js`; `Dashboard/test/wp-46*`, `wp-16*` |
| **L** | Lapok 2 + catalogue | A2-1 (`N × M` grid, `sheet.face`, shipped presets, run/view tiles, doc migration with a format version bump), then A2-2 (`vrg-tile` v1 `tiles.json`, reader, validator, existing panes as tiles, `check-catalog` learns tiles) | opus / high | ARCHITECTURE-2 §3, §4; `sheets.js`, `layout.js`, `presets.js`, `catalog.js`; `tools/check-catalog.js`; their tests |
| **M** | session model | A2-4: one store in main (`sessions.js` grown), feeds `vrg-link` (8820), SessionCanvas SSE (8810, **client only, never a second server**), status line JSON reader; running / waiting / idle / ended, activity type + step | opus / high | ARCHITECTURE-2 §5; `sessions.js`, `ModKit/vrg-link/`, `Vezerlomezo/` (board API), `SessionCanvas/serve.js` API header |
| **S** | the proper Session view | after L and M are green: the Session view on Lapok 2 + `tiles.json` + the session model; the three tiles read the session model; "Start a New Session" (quick setup = the Vezérlőmező launch pack, minimal); replaces P's preset | opus / high | ARCHITECTURE-2 §2, §4, §5; L's and M's branches (read via their merged result, §3) |
| **R** | review | last: runs every suite, `--selftest`, `check-start`, `check-catalog`; red-teams P, L, M, S against ARCHITECTURE-2 (decisions A2-D1..D4, S1); writes the morning report | sonnet / high (opus for a finding it cannot settle) | the forks' `report.md` and diffs; ARCHITECTURE-2 |

## 3. Order and dependencies

```
 N ─────────────────────────────────────────────── (runs all night: records every fork)
 P ──── done early: the morning has something to look at
 L ──── A2-1 ── A2-2 ─┐
 M ──── A2-4 ─────────┴─▶ S (needs L + M)  ─▶ R
```

S needs L's and M's work. The Dev Night rule is that only Tower merges, so S either **waits** for Tower to merge L and
M into a night base branch (Tower, if awake or scripted) or **starts from L's branch and reads M's API from its
`report.md`**, coding to that contract and logging `DECIDED: built on dn/<L> + M's contract`. Tower chooses; the second
needs no merge during the night.

## 4. File ownership (no two forks write the same file)

| Fork | Writes |
|---|---|
| N | `tools/naplo/**`, `docs/naplo/**` |
| P | `Dashboard/config/presets.json` (one preset added), `Dashboard/shell/lib/envtile.js` (new), `Dashboard/page/*` (only the tile CSS it adds, in a new file), `Dashboard/test/a2-3-spike*.test.js` |
| L | `Dashboard/shell/lib/sheets.js`, `layout.js`, `Dashboard/config/presets-2.json`, `tiles.json`, `Dashboard/shell/lib/tiles.js` (new), `tools/check-catalog.js`, `Dashboard/test/a2-1*`, `a2-2*` |
| M | `Dashboard/shell/lib/sessions.js`, `Dashboard/shell/lib/feeds/**` (new), `Dashboard/test/a2-4*` |
| S | `Dashboard/shell/lib/sessionview.js` (new), its page part (new file), `main.js` wiring lines, `Dashboard/test/a2-3*` (proper) |
| R | `docs/desktop/ASZTAL2-NIGHT-REPORT.md` only |

`main.js` and `ipc.js` are touched by S only. `launcher/vrg-menu.json` and `vrg-catalog.json` are **not** touched
tonight (rollout is A2-9); a new START entry waits for the Founder.

## 5. The Napló logger (fork N)

What it is: the Munkavászon's **Napló** (prompts, Claude's texts, thinking titles, events, errors: its side panel) made
durable. The Munkavászon shows a session live and forgets; the logger **records and saves** it, per fork, all night.

- **Source:** the forks' transcripts (`~/.claude/projects/<project>/<session>.jsonl` + `subagents/*.jsonl`), found by the
  forks' worktree paths; or the running SessionCanvas server's SSE (`/api/sessions`, `/api/stream`, loopback) when it is
  up. Never a second `serve.js` (S1). Read only.
- **Model:** the Munkavászon's own session model, the block between `/* model:begin */` and `/* model:end */` in
  `vrg-munkavaszon.html`, loaded the way `SessionCanvas/test/model.test.js` loads it (no copy, one model).
- **Saved:** per fork, in its Dev Night state folder (`state/<night>/<Code>/naplo/`): `naplo.jsonl`
  (`{ "format": "vrg-naplo", "version": 1 }` header line, then one entry per line: time, session, kind, text, ref),
  `naplo.md` (readable, newest last, one heading per batch from `log.md`), flushed at least every minute and at exit.
  One combined `state/<night>/naplo-all.md` across forks, ordered by time.
- **Viewer:** a static page (`tools/naplo/naplo.html`) that opens a saved `naplo.jsonl` (drop or `?f=`) and draws it in
  the Munkavászon's Napló style, with a lane per fork and a scrubber; works from `file://` (no storage needed).
- **Tests:** `node --test tools/naplo/` on the Munkavászon demo session and on a fixture transcript; the reader refuses an
  unknown `format`; a killed recorder loses at most the last minute.
- **Runs:** started first, bound to 127.0.0.1 if it serves anything, stopped by its id at the end of the night.

## 6. Every fork, every batch

- Its own worktree and `dn/<code>`; small commits; push its own branch only; never merge.
- Tests green before a commit (`node Dashboard/test/run.js` or the named files, `--selftest` where it touches the shell).
- Electron from `Full\tools\electron` (or the rescue copy's path); no npm install.
- `log.md` line per batch with `DECIDED` / `BLOCKED` / `FAILED`; `report.md` at the end with a **To confirm** section.
- Three honest failures on a batch: revert that batch's own commits, `FAILED`, go on.

## 7. What the Founder gets in the morning

- P's Session view spike running in the Asztal (how to open it, a screenshot in `report.md`).
- L, M and S branches green, with the proper Session view if S finished; R's report saying what to merge, in what order,
  and every `DECIDED` / `BLOCKED` / `FAILED` line.
- The night's saved Napló per fork and combined, readable in `tools/naplo/naplo.html`.

## 8. Paste-ready -Plan lines (per fork, for `devnight.ps1 open`)

```
N: N0 recorder on the Munkavaszon model -> N1 saved naplo.jsonl + naplo.md per fork -> N2 combined naplo-all.md -> N3 viewer naplo.html -> N4 tests; runs all night, stopped by id at the end
P: P0 read ARCHITECTURE-2 -> P1 session-default preset on 4x4 Lapok -> P2 Environment tile (read-only) -> P3 Changes + Files wired -> P4 grey ground, borderless -> P5 tests + selftest + screenshot
L: L0 read -> L1 Lapok 2 grid N x M + sheet.face + run/view tiles + migration -> L2 shipped presets -> L3 vrg-tile v1 tiles.json + reader/validator -> L4 panes as tiles + check-catalog -> L5 tests
M: M0 read -> M1 store in sessions.js -> M2 vrg-link feed -> M3 SessionCanvas SSE client -> M4 status line JSON reader -> M5 state/activity/step -> M6 tests on fixtures
S: S0 wait or base on L + M contract -> S1 sessionview.js on Lapok 2 + tiles.json -> S2 tiles read the session model -> S3 Start a New Session (minimal quick setup) -> S4 tests + selftest
R: R0 every suite -> R1 red team vs ARCHITECTURE-2 -> R2 merge order -> R3 ASZTAL2-NIGHT-REPORT.md
```
