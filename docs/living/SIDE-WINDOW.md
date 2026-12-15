# LIVING-CODE: the side window

> A custom **side window** that lives beside a modded terminal (a Claude Code session in Windows Terminal on this PC) and
> shows what the terminal itself cannot. Planning line opened by devline **Heron** (Dev Night 2026-12-14, `dn/heron`).
> Starts from Fjord's L3 draft (`WORKPLAN.md`, G1-G9) and `TYPOGRAPHY-RESEARCH.md`. Status: **round 1, guideline S1 in.** Nothing installed, enabled or changed in any setting.

## Founder guidelines

Added round by round, each with a one-line reading, as G1-G9 are in `WORKPLAN.md`. G1-G9 apply here too.

**S1. One shared Munkamenet window for all running sessions.** (Relayed by Tower for the Founder, 2026-12-15.)
> "treat 'one shared Munkamenet for all running sessions' as a Founder requirement (one window, sessions as lanes/tabs
> inside it, no new instance per session)." Also: "One shared canvas is already running at http://localhost:8810/
> (SessionCanvas/serve.js, one server) ... Do not start another serve.js and do not open the page again; if you need a
> session's view, tell the Founder the #s=<uuid> link instead."

Reading: exactly **one** side window and **one** server, whatever the number of sessions; each session is a lane or tab
inside it. The side window does not start its own transcript reader: it is a client of the running SessionCanvas server
(`GET /api/sessions`, SSE `GET /api/stream?f=<id>`, loopback only). A devline never opens the canvas page or starts
`serve.js` itself; it names a session by its `#s=<uuid>` link.

## Why a side window at all (batch 0 reading)

Fjord's L3 check found the hard walls of a terminal: **one font and one size per window** (no qntm-style prose font,
no smaller code), the permission dialog drawn by the engine alone, and a dark gradient only as a terminal setting. A
side window drawn as a page (HTML) has none of these walls: real fonts (Recursive sans for prose, a mono for chips),
real sizes, real gradients. It gives G2 (qntm look), G7 (two registers) and G9 (gradient ground) in full, while the
terminal keeps the technical register. That is the strongest reason for it.

## What the side window could show (candidates for the Founder to pick)

| # | Content | Source that already exists |
|---|---|---|
| 1 | Live session state: running / idle / waiting for a permission, the activity type and current step (G6) | transcript tail (`living.js` already reads `~/.claude/projects/**/*.jsonl`), or mod events |
| 2 | Tool lanes: one lane per tool kind, a mark per call, open calls pulsing | same |
| 3 | The current permission ask, as the L3.3 card (type, pixel icon, TL;DR), in a real font, next to the engine's dialog | mod `tool.call` / `Ask`; transcript only after the fact |
| 4 | Living Code effects: the automaton / code seed of the hot file (`seed.js`, `outline.js`) | living core, already renders text cells |
| 5 | Chronicle: the devline lanes of the night (`chronicle.html`, `/chronicle.json`) | living server, port 8822 |
| 6 | Prompts: the prompt library (`tools/prompts/*.txt`), recent prompts of this session, one click to copy | files + transcript |
| 7 | Notes: a scratch pad per session, kept between visits | the side window's own store |
| 8 | Reading aid: the last long reply re-set in the qntm register (headings, chips from the VRG lexicon, folded code) | transcript (the assistant text), lexicon of L3.5 |

## Routes compared

Checked 2026-12-14 against Claude Code **2.1.347** (`claude --version`) and its mod API types (bundled with the
plugin-authoring skill, `types/claude-code.d.ts`, read only) and `devnight.ps1 snap` (read only).

### (a) A Claude Code mod pane

- `$.ui.open({ id, title, columns })` opens a **Pane**; a `ui.render` hook on `{ component: 'Pane', requestId }` draws it
  from `Box` / `Text` / `Button` (+ `Raster` cells). It redraws on `atom` writes and on `$.clock` ticks.
- **Placement is the engine's:** docked **beside the transcript only in fullscreen layout (`/tui fullscreen`) from 110
  columns**, the dock at most **45 %** of the columns and at least 24; otherwise it sits **inline above the prompt** (a
  third of the rows by default). An unasked open seats from 144 columns (110 per `$.ui.open`'s doc), and waits below that.
  Several panes = tabs; the person keys it (ctrl+x tab, Esc), closes it (ctrl+x x).
- It sees everything first-hand: `tool.call` (before and after, with input and result), `prompt.submit`, the Ask,
  streaming events; `$.state` per session, `$.store` across sessions, `$.fs`, `$.process`, `$.http`.
- Same terminal walls as L3: one font, one size, no true gradient (only `backgroundColor`).
- Loaded with `claude --plugin-dir tools/living/side-mod` (no user setting); the terminal family launcher could pass it.

### (b) A separate small window, snapped and kept next to the terminal

- The window: Electron (portable in `Full\tools\electron` on H:), or **Edge/Chrome in app mode**
  (`msedge --app=http://127.0.0.1:<port>/side --window-size=...`: no install, an existing browser), or a WebView2 host.
- Drawn as HTML: **real fonts, sizes, gradients**: the full qntm look.
- **Docking:** `devnight.ps1 snap` is one-shot (`SetWindowPos` to a quarter, DWM border trim, `Find-OwnWindow` walks the
  process tree to the terminal). Keeping it docked needs a small follower: `SetWinEventHook(EVENT_OBJECT_LOCATIONCHANGE)`
  on the terminal's window (or a 150 ms `GetWindowRect` poll) re-places the side window at the terminal's right edge;
  making the terminal its **owner** (`GWLP_HWNDPARENT`) keeps it above the terminal, minimises it with it, and keeps it
  off the taskbar. Same Win32 calls as the snap code, in a C# `Add-Type` or in Electron's main process.
- **Feed**, cheapest first: (0) **after S1: the SessionCanvas server already running on 8810** (`/api/sessions`, SSE
  `/api/stream`; it tails every session's transcript and its subagents, both accounts' config dirs): no new reader at all;
  (1) tail the session transcript (as `living.js` does: read-only, nothing to
  install, a few hundred ms late, no live permission ask); (2) a **mod as feeder**: route (a)'s events posted by
  `$.http.fetch` to the side window's 127.0.0.1 server: exact and live, and `$.process.spawn` could start the side window
  with the session and end it with it; (3) Claude Code hooks in settings (a user setting change: not ours to make).
- Session ↔ window (S1 makes this a lane question, not a window question): walk from the `claude` process up to its `WindowsTerminal` window. WT hosts many tabs in **one**
  window, so "which tab" is not known from the window: one side window per WT window, showing the tab's session that
  was last active (or one per session, labelled).

### (c) A Windows Terminal split pane running a renderer

- `wt -w 0 split-pane -V --size 0.3 node tools/living/side.js`: a command-line action, no settings change; the pane is
  **docked by definition** (it moves, resizes and closes with the tab).
- Renders in the terminal: same walls as (a) (one font, one size, the profile's background), but it can reuse the living
  renderer as is (`living.js`, `chronicle.js` terminal view).
- Feed: transcript tail (as (b)1), or a mod feeder. Works for any program in the tab, not only Claude Code. Only in WT
  (conhost has no panes).

### Feasibility table

| Criterion | (a) mod pane | (b) separate window | (c) WT split pane |
|---|---|---|---|
| Stays docked | yes, by the engine, **in fullscreen layout from 110 cols only**; else above the prompt | needs our follower (WinEvent hook / poll + owner) | yes, by WT |
| Real second font, sizes, gradient (G2, G7, G9) | no | **yes** | no |
| Live permission ask, current tool, step | **yes, first-hand** | with a mod feeder: yes; transcript only: after the fact | transcript only: after the fact |
| Interactive (buttons, copy, notes) | yes (Button, hotkeys, Tab) | yes (any HTML) | keys only, while the pane has focus |
| Takes columns from the terminal | yes (up to 45 %) | no (its own screen area) | yes (the split share) |
| Install / settings touched | none (`--plugin-dir` flag) | none (app-mode browser) or portable Electron | none (`wt` command line) |
| Breaks with a Claude Code update | mod API changes (versioned; validate each build) | transcript format changes (same risk `living.js` already carries) | same as (b) for its feed |
| Works outside WT (conhost, VS Code, desktop app) | yes, every surface draws Panes | yes (any window) | no |
| Reuses living code | mod side only | `chronicle.html`, living server, phone page | `living.js`, `chronicle.js` as is |
| Size of a first working version | S | M (the follower is the new part) | S |
| Main risk | the dock needs fullscreen layout and a wide window | Avast blocking a fresh helper script (run it in-process); DPI on two screens; fighting the user's own moves | one font; feed is late |

### Recommendation after S1 (for the Founder to overrule)

A **hybrid of (b) and (a)**: the side window is a page (b), because the reason to have it is what a terminal cannot
draw; its exact live feed comes from a small mod (a) that only posts events to 127.0.0.1 and draws nothing in the
terminal. After S1 it is **one** window for all sessions, a client of the SessionCanvas server on 8810, one lane or tab per
session. The first prototype skips the mod and reads 8810 (b0), so it needs nothing loaded and no new server. S1 also
weighs against (a) and (c): both are one instance per terminal or per session. (c) is the
fallback if the Founder wants the side view inside the same window, and (a) alone if it should travel to every surface.

## Open questions (round 1, for the Founder)

1. **What it shows first** (the table above, # 1-8): which two or three, in what order top to bottom?
2. **Route:** a real separate window with real fonts (b), inside Claude Code (a), or a WT pane (c)?
3. ~~One side window per terminal, or one shared~~: **answered by S1**, one shared window, sessions as lanes/tabs.
3b. **Docked to which terminal**, now that there is one window for many sessions: beside the terminal that has the
   focus (it moves when you switch windows), beside Tower's window, or at a fixed screen place (e.g. lower-right
   quarter) with the lane of the focused session brought forward?
3c. **Is the side window a new view of the Munkavaszon page** (e.g. a narrow "side" layout of `vrg-munkavaszon.html`
   served by the same server, `/?side`), or its own small page that only reads the same API?
4. **Where and how big:** right edge of the terminal, full height? Fixed width (e.g. 360 px) or a share? When the
   terminal is snapped to a quarter (Dev Night), does the side window take part of that quarter or stick out of it?
5. **Look:** the qntm base (G2) on a dark gradient (G9) as in the L3 draft, or its own look?
6. **Read-only or interactive** (copy a prompt, write a note, press to unfold)?

## Draft phase plan (to be reshaped by the guidelines)

| Phase | What | Size | Depends on |
|---|---|---|---|
| SW0 | Prototype on the Founder's word: the smallest side window (one, shared: S1), docked lower-right next to its terminal (route per Q2), showing one item (Q1), fed by the running SessionCanvas server (8810); follower + launcher script under `tools/living/side-window/`; servers on 127.0.0.1, stopped by id | S-M | Q1, Q2 |
| SW1 | The follower made solid: owner window, minimise / restore with the terminal, two screens + DPI, a Dev Night quarter, the user's own move respected | M | SW0 |
| SW2 | Content: the chosen items laid out in the qntm register; the typo vocabulary of L3.1 (`typo.json`) shared with the terminal side | M | L3.1 |
| SW3 | The live feed: a feeder mod (`--plugin-dir`, draws nothing) posting `tool.call`, ask and prompt events; the permission card of L3.3 in a real font | M | SW0, L3.0 spike |
| SW4 | Rollout: the terminal family launcher (`launcher/terminals/vrg-term.ps1`) opens the side window with a session; a START entry + catalog entry; check-start, check-catalog | S | SW1-SW3 |

**Install steps for Tower and the Founder** (Heron never runs them): none yet. When a route is chosen they go here
(e.g. the `--plugin-dir` flag in `vrg-term.ps1`, an app-mode browser path in `vrg-menu.json`).
