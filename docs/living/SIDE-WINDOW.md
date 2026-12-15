# LIVING-CODE: the side window

> A custom **side window** that lives beside a modded terminal (a Claude Code session in Windows Terminal on this PC) and
> shows what the terminal itself cannot. Planning line opened by devline **Heron** (Dev Night 2026-12-14, `dn/heron`).
> Starts from Fjord's L3 draft (`WORKPLAN.md`, G1-G9) and `TYPOGRAPHY-RESEARCH.md`. Status: **round 3, guidelines S1-S6 in; the Control canvas becomes the core of VRG Asztal 2.0, written up in `docs/desktop/ARCHITECTURE-2.md`.** Nothing installed, enabled or changed in any setting.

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

**S2. Not one side window: a composed canvas around the terminal.** (Founder, 2026-12-15, with a hand sketch.)
> "It wouldnt be just a single side window: for every new normal or Tower project, a dashboard activates, that shows the
> Terminal window as a black starting textbox on a grey background canvas (in an Electron window, the Start a New Session
> option should bring this up. Around that in invisible outline text or graphical windows open, so we will need multiple
> side windows composed, each covering differenet aspects that come up during sessions, or for showing and embedding into
> the same Control electron window tools we have created in other forms in a new, simplified manner."

Reading: an Electron **Control** window; "Start a New Session" opens a grey canvas with the live terminal as a black box
in the middle; thematic tiles with invisible (or barely visible) outlines fill the space around it. The sketch: three
tiles on top, one left and one right of the terminal, a band under it and three tiles along the bottom.

**S3. The tiles: what comes up in a session, plus our own tools simplified.** (Founder, 2026-12-15.) The list, in the
Founder's order: user login and credentials; LIVING visualisations; Claude-app-like side panels (Changes, Browser (our
own), Files, Side Chat); Wi-Fi and Bluetooth connector and indicator; token metadata (usage and stats); list of programs
(click to open); third-party programs; a composite of Kokpit, Gear Up and everything adjacent, "in a simple, terminal text
looking based quick setup menu"; agent and session environment (instructions, worktree, memory, remote control, outputs as
files opened, deployable agents, skills, tools, artifacts of the session and overall); management meta assets (red team,
observer, cross-examination: the one-word management commands); Munkavászon.

Reading: each item is a tile type; many are not new tools but a simpler face of one we already have.

**S4. Two views, one architecture.** (Founder, 2026-12-15.)
> "two views will be built overall. First is everything like this built around a normal terminal window opened. The
> second is the overview dashboard that the first will be a part of with others like it, sort of master view - with same
> architecture, just with different sets of side box options available for each, grouped by overview or session focused
> options."

Reading: a **Session view** (one terminal + its tiles) and an **Overview** (several Session views as members + tiles of
its own). Same tile engine, same tile catalogue; each tile is marked *session*, *overview* or *both*.

**S5. The route of round 1 stands** ("I like your suggestion overall"): a page-drawn window with real fonts, one shared
instance (S1), fed by what already runs.

## Round 2: how S2-S5 change the picture

**1. The docking problem goes away.** With the terminal *inside* the Electron window (a tile), nothing has to follow a
Windows Terminal window: the canvas is the window. Route (b) becomes "the Control window", routes (a) and (c) drop to
side notes (a mod still feeds it). A session in a plain Windows Terminal still works: it appears in the Overview as a
member fed by its transcript, without its own canvas.

**2. Most of it already exists in the VRG Asztal** (`Dashboard/shell`, Electron, read 2026-12-15). The Control window is
best built as **a mode of the Asztal**, not a new app (one Electron, one set of secrets, one catalogue):

| Needed | Already in the repo |
|---|---|
| A real terminal running Claude Code in a tile | `Dashboard/shell/lib/claudeterm.js` (WP-16, accounts A/B, first prompt as one argv item, `--session-id` / `--resume`), `pty.js` / `pty-host.js` (node-pty) |
| A tile grid with presets | **Lapok** (`lib/sheets.js`, WP-46): a 4×4 grid, tiles never overlap, one may be maximised, presets, a `sessions` board mode with labels (WP-51); the split tree `lib/layout.js` |
| Tile kinds | `layout.js` KINDS: home, files, term, web, mail, stack, chat, note, git, feed, app (in-shell HTML app on `vrg-app://`), sessions, controller |
| Live session state, exact | `ModKit/vrg-link` mod: start, prompts, turns, tool calls to the Vezérlőmező board (127.0.0.1:8820) |
| Live session state, any session | `SessionCanvas/serve.js` (8810, transcripts, SSE), `SessionWatch` (8814, session cards), `lib/sessions.js` |
| Login and credentials | `lib/secrets.js` (safeStorage), `lib/oauth.js`, Kapu's GitHub sign-in |
| Browser, Files, Changes, Side Chat, Notes | `lib/web.js` + `views.js` (WebContentsView), `Browser/` (VRG Böngésző), `fsview.js`, `git.js`, `chat.js`, `notes.js` |
| Network indicator | `lib/netmeter.js`, `netgrade.js` (Wi-Fi; Bluetooth: nothing yet) |
| Programs (click to open) | `lib/programs.js`, `acts.js` (only registry acts run), START's `vrg-menu.json` |
| Kokpit, Gear Up, launch | `Vezerlomezo/` (Kokpit, Előszűrő, work lines, ModKit mods, session watcher), `PromptHarness/catalog.js` (`p.term.*`) |
| Quick setup menu in terminal-text style | `lib/palette.js`, `quick.js`; the START look (`launcher/vrg-ui.ps1`, Mélyvíz 8-bit) |
| LIVING visualisations | `tools/living` (living server 8822, `chronicle.html`, phone page) as an `app` tile |
| Artifacts | `Archive/` (index, the Asztal's Archívum section) |
| Munkavászon | `SessionCanvas/vrg-munkavaszon.html` (S1: the running one on 8810, embedded, never a second server) |
| Token usage and stats | **nothing yet**: the status line JSON (context, cost) and transcripts' `usage` fields; ccusage as a reference (Ember LR-082) |
| Management one-word commands | `tools/prompts/*.txt` (START's prompt library), the Delos agents; **no one list yet** |
| Bluetooth connector | **nothing yet** (PowerShell `Get-PnpDevice -Class Bluetooth`, read-only first) |

**3. One tile catalogue, two presets.** A tile type is declared once (a manifest, `{ "format": "vrg-tile", "version": 1 }`:
id, Hungarian title, scope `session | overview | both`, the pane kind or catalogue id it opens, its feed, a preferred
size in cells, a group). The **Session view** is a preset: the terminal in the 2×2 middle of the 4×4 grid, twelve cells
around it, which is the sketch (three on top, left and right of the terminal, the bottom band and row). The
**Overview** is a preset of a `sessions` board: each running session a member tile (live mini terminal or card), plus the
overview-only tiles. Opening a member maximises its Session view (Lapok's `max`).

**4. Ember's research (`docs/research/link-review/` on `dn/ember`, read 2026-12-15) already covers part of it:** LR-003
`claude agents --json` (session states for the Overview), LR-007 ccmanager (Idle/Busy/Waiting detection), LR-062 herdr
(usage readout, blocked inbox), LR-065 FreeHand (per-turn cost meter: the token tile), LR-082 ccusage (local token report),
LR-002 worktrunk (worktree status table: the environment tile), LR-008 Nimbalyst (desktop agent board, session ↔ files,
per-hunk review: the Changes tile), LR-057 ESPHome BT proxy (later, the Bluetooth tile's far end). The scout on terminal
dashboards for this round: `docs/living/research/DASHBOARD-SCOUT.md`.

**5. What the dashboard scout adds** (`docs/living/research/DASHBOARD-SCOUT.md`, 2026-12-15, sourced; licences as found):
- **Feed first-party, never parse the terminal.** The status line JSON (context %, cost, 5 h / 7 d limits, `session_id`,
  `transcript_path`) and the hooks (which can POST to a URL) cover most tiles; the token tile reads them. The terminal stays
  a real pty and no tile scrapes its screen. (Limits appear for subscribers only and after the first reply; cost is a
  client-side estimate.)
- **Tiles are data, the layout is separate.** Borrow VS Code's `contributes.views` + a `when` clause (which tile in which
  view: our scope field), Home Assistant's card contract (`setConfig` once, state pushed often), Wave Terminal's
  `widgets.json` (a tile's saved settings). Zellij's KDL layouts are a good model for the two presets.
- **Layout engine:** the Asztal's Lapok first (it exists, tested). If free placement, floating and pop-out tiles are
  wanted later, dockview's framework-free core (MIT; its enterprise package is proprietary, not used) is the candidate.
- **Browser tile:** a WebContentsView ignores the page's z-index, so the frame reports each tile's rectangle and main calls
  `setBounds`; the Asztal's `views.js` already does exactly that.
- **Study targets:** Wave Terminal (Apache-2.0, the closest product: widgets beside terminals, `wsh` opens tiles from the
  shell) and Nimbalyst (MIT, Electron: diff review, files, session board). Read-only for us (GPL family): opcode,
  claudecodeui, Glance, Warp's client; Vibe Kanban is sunsetting.

**S6. Asztal 2.0.** (Founder, 2026-12-15.)
> "build it as a mode of the Asztal, but make it a 2.0 overall armed with the since gained knowledge and plans. How much
> does that clash conceptually with a similar idea we outlined with Tablet view or something?"

Reading: answers round-2 Q1 (a mode of the Asztal) and widens it: not a new mode bolted on, but a 2.0 of the whole Asztal
that takes in what was learnt since 1.x (Lapok, the Tablet, the Vezérlőmező, ModKit, the living line, the scouts).

**S7. Faces and the first tiles.** (Founder, 2026-12-15.)
> "Faces names fine, start with Changes, Files, Environment"

Reading: the three faces are Tablet · Overview · Session view (*Tábla*, *Áttekintés*, *Munkamenet*); the first Session
view has the terminal and three tiles: Changes, Files, Environment (`ARCHITECTURE-2.md` A2-Q1, A2-Q2 answered).

## Round 3: four ideas of one shell, and where they clash

Read 2026-12-15 (read only): `docs/desktop/ARCHITECTURE.md` (Asztal 1.x), `docs/tablet/DESIGN.md` on branch
`worktree-tablet-tt` (a3e444dd, 2026-12-06, **not merged into main**), `docs/control/VEZERLOMEZO.md` (P1-P4 built
2026-12-03), and this file.

| Idea | Where | Its centre | Its surfaces |
|---|---|---|---|
| **Asztal 1.x** | `main`, `Dashboard/` | the toolset: open things inside one shell | two primary views: *Irányítópult nézet* (a scrolling page of sections by level) ⇄ *Asztal nézet* (workspace: top strip, panes, bottom dock, corner dial, Stack dial); toggle by double Tab; Lapok (4×4 sheets) |
| **Tablet** (TT) | `worktree-tablet-tt`, unmerged | **every function**, as a calm menu | one card, two faces: *Tablet* (themed pages, the 3D power-plant campus as the menu, launch deck, sessions page) ⟲ flip ⟲ *Desktop* (an empty canvas, launches open as 1×1 windows on a grid); the **Fekete Öltöny** design system (skins suit / ember / dot / glass × dark/light × full/narrow/mono) |
| **Vezérlőmező** | `main`, `Vezerlomezo/` | **AI work**: where / what / how a session starts, what runs | one FUI page: Kokpit, Előszűrő, work lanes, launch tickets, `vrg-link` + andon, flight rules, run records |
| **Control canvas** (this line) | `dn/heron`, plan | **one session at work**, and all of them | *Session view* (terminal in the middle, tiles around) and *Overview* (sessions as members + overview tiles); one tile catalogue |

**How much it clashes: mostly overlap, little contradiction.** All four are faces of the same Electron shell, read from
the same catalogue, and each fills a different question: *what can I open* (Tablet), *what is set up and steered*
(Vezérlőmező), *what is happening now* (Control canvas), *where am I working* (1.x workspace). The real clashes:

| # | Clash | Between | Proposed way out for 2.0 |
|---|---|---|---|
| K1 | **Three grids**: Lapok 4×4 tiles, the Tablet's Desktop face (1×1 windows on a grid), the split tree (`layout.js`) | 1.x, Tablet, Control | **one tile engine**: Lapok grown into it (variable grid, `vrg-tile` catalogue, presets); the split tree becomes a preset kind; the Tablet's Desktop face *is* a Lapok sheet |
| K2 | **Which faces exist** and how you move between them: 1.x two views (double Tab), Tablet two faces (flip), Control two views (Session / Overview) | all | **one set of faces**: *Tablet* (menu: everything) · *Overview* (master: sessions + overview tiles; takes the Irányítópult view's sections) · *Session view* (work); one move between them (the flip and double Tab become the same gesture) |
| K3 | **Five looks**: Mélyvíz (1.x ground, START), Fekete Öltöny skins (Tablet), Technician Pack (TP-Q01-Q13, waiting), qntm (G2), grey canvas + black terminal (S2) | Tablet, 1.x, living line | **two separate axes**: the *skin* (Fekete's axes, which every component already reads as `--fk-*`; the sketch is very close to its **dot** skin: mid-grey field, black tiles) and the *typography roles* of L3.1 (`typo.json`: one meaning, one format; qntm as the default role sheet). Mélyvíz stays START's |
| K4 | **Quick setup menu + Overview vs Vezérlőmező**: both launch, steer and watch sessions | Control, Vezérlőmező | Vezérlőmező is the **engine** (launch packs, lanes, andon, flight rules, run records); 2.0 gives it two faces: the quick setup menu (terminal-text) and the Overview's control tiles. Its own FUI page stays as a tile until its parts are moved |
| K5 | **Sessions page** in the Tablet, **sessions** pane + Munkamenet in 1.x, SessionWatch cards, Munkavászon | all | one **session model** (feed: status line + hooks + `vrg-link` + SessionCanvas SSE); the Overview draws it; the others become tiles of it |
| K6 | **Launch semantics**: Tablet "closing the window stops the run", 1.x opens windows that stay | Tablet, 1.x | a tile has an owner: *run tiles* (a session, a server it started) stop with it; *view tiles* only close |
| K7 | **Names**: Asztal, Irányítópult, Vezérlő, Vezérlőmező, Control, Tablet, Munkamenet, Munkavászon | all | one glossary entry per face in 2.0 (`docs/desktop/GLOSSARY.md`), old names as aliases (1.x's rename table DESKU-Q05 is still open) |

**Branch state to settle before a 2.0 build:** the Tablet is unmerged since 2026-12-06 with TT-Q01-Q06 open; 1.x has
open DESKU questions and the Technician Pack look (TP-Q01-Q13). A 2.0 that takes the Tablet in needs Tower to merge
`worktree-tablet-tt` first (or 2.0 rebuilds its parts from the branch).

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

## Open questions

Round 1 (Q1-Q6) is folded in: S1 answered Q3, S2-S5 answered Q2 (the Control window) and most of Q1 (the tile list).
Kept: Q5 (look: qntm on a dark gradient was the proposal; S2 now says a **grey** canvas and a black terminal box).

**Round 2.**
1. **Home:** a mode of the VRG Asztal (recommended: its Lapok, terminal, secrets, catalogue and browser exist), or a new
   Electron app of its own?
2. **"Start a New Session"**: from where? (the Asztal's own button, START, the terminal family's shortcuts, Tower). Does
   the Session view open in a new window per session, or as a new sheet in one window (S1 leans to one window)?
3. **The first six tiles** for the prototype, out of S3's list (recommended: Changes, Files, environment (instructions,
   worktree, memory, skills), token usage, LIVING strip, quick setup menu).
4. **Overview members:** live mini terminals (a real pty per member) or cards (state, current step, last line)?
5. **"Invisible outline":** no border at all, a hairline that shows on hover, or the outline drawn in text characters
   (the terminal-text look of the quick setup menu)?
6. **Sessions started outside the Control window** (a plain Windows Terminal, Dev Night devlines): show them in the
   Overview read-only, or offer to take them in (`--resume` in a tile)?

## Draft phase plan (round 2)

| Phase | What | Size | Depends on |
|---|---|---|---|
| CV0 | Spike on the Founder's word: in the Asztal, a "Session view" preset: claudeterm in the 2×2 middle, three placeholder tiles around, grey ground, borderless tiles; one session; tests in `Dashboard/test` | S | Q1 |
| CV1 | The tile catalogue: `vrg-tile` v1 manifest, reader + validator, scope session/overview/both, Hungarian titles; the existing panes registered as tiles | M | CV0 |
| CV2 | Session tiles from what exists: Changes (`git.js`), Files (`fsview.js`), environment (CLAUDE.md, worktree, memory, skills, mods), LIVING strip (`app` tile on 8822), Munkavászon (8810, embedded) | M | CV1 |
| CV3 | The live feed: `vrg-link` events + SessionCanvas SSE into a per-session store the tiles read; running / type / step (G6) | M | CV1 |
| CV4 | New tiles: token usage (status line JSON, transcript `usage`), management commands list (one list from `tools/prompts` + agents), Wi-Fi / Bluetooth indicator (read-only first) | M | CV3 |
| CV5 | The quick setup menu: Kokpit + Gear Up + launch pack in the START text look (Vezérlőmező as the engine, a terminal-text face) | M-L | CV1, Vezérlőmező |
| CV6 | The Overview: a `sessions` board preset, member tiles, overview-only tiles (servers, devlines, chronicle, inbox), open a member = its Session view | M | CV2, CV3 |
| CV7 | Rollout: START + catalogue entries, check-start / check-catalog, the Asztal selftest, the Archive entry if a page is published | S | CV0-CV6 |

The round-1 plan (SW0-SW4, a separate window docked to Windows Terminal) stays below as the fallback for sessions that run
outside the Control window.

### Round-1 plan (fallback)

| Phase | What | Size |
|---|---|---|
| SW0 | The smallest side window (one, shared: S1), docked lower-right beside a Windows Terminal, fed by SessionCanvas (8810) | S-M |
| SW1 | The follower: owner window, minimise / restore with the terminal, two screens + DPI | M |
| SW2-SW4 | Content in the qntm register, the feeder mod, rollout | M |

**Install steps for Tower and the Founder** (Heron never runs them): none yet. When a route is chosen they go here
(e.g. the `--plugin-dir` flag in `vrg-term.ps1`, an app-mode browser path in `vrg-menu.json`).
