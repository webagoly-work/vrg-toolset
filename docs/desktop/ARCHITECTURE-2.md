# VRG Asztal 2.0 — the architecture (draft)

> Draft, 2026-12-15, devline **Heron** (Dev Night 2026-12-14, branch `dn/heron`), on the Founder's word (S6: "build it as
> a mode of the Asztal, but make it a 2.0 overall armed with the since gained knowledge and plans"). Nothing here is
> built yet and nothing in 1.x is renamed or removed by this file. It supersedes nothing until the Founder approves it.
>
> Sources (read 2026-12-15): `docs/desktop/ARCHITECTURE.md` (1.x), `docs/tablet/DESIGN.md` on branch
> `worktree-tablet-tt` (a3e444dd, unmerged), `docs/control/VEZERLOMEZO.md`, `docs/living/SIDE-WINDOW.md` (S1-S6, the
> Control canvas, clash table K1-K7), `docs/living/WORKPLAN.md` on Fjord (G1-G9, L3), `docs/living/research/DASHBOARD-SCOUT.md`,
> Ember's link review (`docs/research/link-review/` on `dn/ember`), the shell's code (`Dashboard/shell/lib/*`).

## 0. In one paragraph

The Asztal 2.0 is **one Electron shell with three faces over one tile engine**. The **Tablet** face answers *what can I
open* (every function, the campus menu). The **Overview** face answers *what is happening across my work* (every running
session as a member, plus overview tiles). The **Session view** answers *what is happening in this session* (the live
terminal as a black box in the middle of a grey canvas, thematic tiles around it). All three are drawn from **one tile
catalogue**, fed by **one session model**, styled by **two independent axes** (skin and typography roles), and opened
through the 1.x rule that already holds: *the page sends a catalogue id, main resolves it*.

## 1. What 2.0 keeps, and what it changes

**Kept from 1.x (unchanged contracts):** one instance, frameless, Electron from `Full\tools\electron`, no npm install;
contextIsolation on, sandboxed preload; only main starts programs, opens folders and starts servers, and only for an
`act` id the catalogue hands out (`lib/acts.js`, CONTRACT §3); `launcher/vrg-menu.json` = how to run, `vrg-catalog.json` =
what exists, `check-start` / `check-catalog`; in-shell HTML apps on `vrg-app://`; the pty manager (`pty.js`,
`pty-host.js`) and `claudeterm.js`; `secrets.js` (safeStorage), `oauth.js`, `views.js` (WebContentsView + `setBounds`),
`ports.js`, `audit.js`, `palette.js`, levels as a filter (user / dev / all); START stays the fallback launcher.

**Changed in 2.0:**

| 1.x | 2.0 | Why |
|---|---|---|
| Two primary views: *Irányítópult nézet* (scrolling sections) ⇄ *Asztal nézet* (workspace), double Tab | Three faces: **Tablet · Overview · Session view**; one gesture between them (§2.4) | K2: 1.x, the Tablet and the Control canvas each had their own pair |
| Lapok (4×4, fixed), the split tree, the Tablet's 1×1 Desktop grid | **One tile engine** (Lapok 2, §3) | K1: three grids |
| Panes declared by a `KINDS` list in two files | A **tile catalogue** (`vrg-tile` v1, §4) | the scout's lesson: tiles are data, layout is separate |
| Session state in four places (sessions pane, SessionWatch, Munkavászon, the Tablet's sessions page) | **One session model** (§5) | K5 |
| Mélyvíz ground; Fekete Öltöny in the Tablet only; Technician Pack pending | **Skin axis + typography axis** (§6) | K3 |
| Vezérlőmező as its own FUI page | The Vezérlőmező as the **engine** behind the quick setup menu and the Overview's control tiles (§7) | K4 |

## 2. The faces

### 2.1 Tablet (the menu)

The Tablet face of the TT workline, moved into the shell: themed pages (00 the HQ campus as the menu, 01 launch deck,
district pages, workflows, settings). Its *Desktop* face is no longer a separate canvas: a launch from the Tablet opens a
tile on the current sheet of the Overview or of the focused Session view (setting: *where launches land*). Its sessions
page becomes the Overview.

### 2.2 Overview (the master view)

A sheet of the `sessions` board kind (1.x WP-51 labels): every running session is a **member tile** (card or live mini
terminal, A2-Q4), plus the **overview tiles** (servers, devlines and chronicle, inbox and "waiting for you", git of every
repo, token use across sessions, the 1.x Irányítópult sections). Opening a member brings its Session view forward.
Sessions started outside the shell (a plain Windows Terminal, a Dev Night devline, a `claude -p` night part) are members
too, read-only, fed by their transcript; *take over* is offered as `--resume` in a tile (A2-Q6).

### 2.3 Session view (the work)

The Founder's sketch: a grey canvas, the live terminal (`claudeterm`, a real pty) as a black box in the middle, thematic
tiles around it with invisible outlines (A2-Q5). Each Session view is one sheet; S1 holds: **one window**, sessions as
sheets inside it, never a new instance per session. **"Start a New Session"** (Tablet launch deck, Overview, the quick
setup menu, START, the terminal family's shortcuts) opens a new Session view: the quick setup menu first (where, which
account, which launch pack, first prompt), then the terminal starts with `--session-id`, so its feed is known from the
first line.

### 2.4 Moving between faces

One gesture replaces double Tab and the Tablet's flip: **F** / double Tab / the corner button cycles Tablet → Overview →
last Session view; `Ctrl+1..9` jumps to a session; the Overview is always one key away. Boot (1.x §3 kept): splash → gate
(Kapu, off by default) → the last face.

## 3. The tile engine (Lapok 2)

Lapok (`lib/sheets.js`, WP-46) grown, not replaced; its pure-function, validate-every-op style stays.

- **Grid:** `N × M` cells per sheet instead of a fixed 4×4 (presets pick it: the Session view's default is 4×4 with the
  terminal on the middle 2×2, which is the sketch: three tiles on top, one left and one right of the terminal, a band and
  three tiles along the bottom). Tiles never overlap; one may be `max` (kept).
- **Sheets carry a face:** `sheet.face = 'overview' | 'session' | 'free'`; a session sheet carries its `session` id.
- **Presets** stay (`doc.mine`), plus shipped presets per face (`Dashboard/config/presets-2.json`), modelled on Zellij's
  layouts: *session-default*, *session-review* (Changes large), *overview-default*, *overview-night* (devlines large).
- **Tile ownership (K6):** a tile is a *run* tile (it started something: a session's terminal, a server) or a *view*
  tile; closing a run tile asks, then stops what it started; closing a view tile only closes it.
- **Embedded pages** (browser, our own apps): the frame reports each tile's rectangle, main calls `setBounds` (as
  `views.js` already does); a WebContentsView ignores DOM z-index, so overlays (menus, toasts) are drawn by main or kept
  out of embedded tiles.
- **The split tree** (`layout.js`) becomes a tile kind (`split`) for those who want free splits inside one tile.
- **Later, only if asked:** floating and pop-out tiles. The scout's candidate is dockview's framework-free core (MIT;
  never its proprietary enterprise package), pinned by tag in `vendor-manifest.json`.

## 4. The tile catalogue (`vrg-tile` v1)

One file, `Dashboard/config/tiles.json`, `{ "format": "vrg-tile", "version": 1, "tiles": [...] }`; its reader refuses an
unknown `format`. A tile type is declared once:

```json
{ "id": "changes", "hu": "Változások", "scope": "session", "group": "munka",
  "open": "pane:git", "feed": ["session.files", "git.status"], "size": { "w": 1, "h": 2 },
  "level": "user", "when": "session.cwd" }
```

- `scope`: `session` | `overview` | `both` | `tablet` (S4: each view offers its own set; VS Code's `contributes.views` +
  `when` is the model).
- `open`: what Lapok already accepts, `pane:<kind>` or `cat:<catalogue id>` (so a tile can be any catalogue item).
- `feed`: the session-model channels it reads (§5). A tile gets its settings once and its state pushed often (Home
  Assistant's card contract); it never reads the terminal's screen.
- `level`: user / dev / all, as everywhere.
- The catalogue (`vrg-catalog.json`) gains no new field: a tile that is a catalogue item names it by `cat:`.

**The first tile set** (S3, mapped to what exists; the full map is `SIDE-WINDOW.md`, round 2):

| Tile | Scope | From |
|---|---|---|
| Terminal (the centre) | session | `claudeterm.js` |
| Changes | session | `git.js` |
| Files | session | `fsview.js` |
| Browser (our own) | both | `web.js`, `views.js`, `Browser/` |
| Side Chat | session | `chat.js` |
| Notes | both | `notes.js` |
| Environment: instructions, worktree, memory, skills, mods, tools, outputs, artifacts | session | CLAUDE.md, `git worktree`, the memory folder, `ModKit/`, `Archive/` (read-only views) |
| Token use and limits | both | **new**: the status line JSON (context %, cost, 5 h / 7 d limits), transcript `usage`; Ember LR-065 / LR-082 as references |
| LIVING strip | both | `tools/living` (living server 8822, `chronicle.html`) as an `app` tile |
| Munkavászon | both | `SessionCanvas` (8810, the one running server; S1) |
| Programs, third-party programs | tablet, overview | `programs.js`, `acts.js`, START |
| Network: Wi-Fi, Bluetooth | overview | `netmeter.js`, `netgrade.js`; Bluetooth **new**, read-only first |
| Login and credentials | overview | `secrets.js`, `oauth.js`, Kapu (status only; secrets never drawn) |
| Quick setup menu (Kokpit, Gear Up, launch) | session, overview | the Vezérlőmező engine (§7) |
| Management commands (red team, observer, cross-examination, ...) | both | **new**: one list from `tools/prompts/*.txt` + the agents (`.claude/agents`) |

## 5. The session model

One store in main, `sessions.js` grown: a record per session, keyed by the Claude Code session id, holding *who* (account,
machine, devline or launch pack), *where* (cwd, worktree, branch), *state* (running / waiting for the person / idle /
ended), *activity* (type and current step, G6), *usage* (context, cost, limits), *files touched*, *last lines*. Tiles
subscribe to channels of it over the existing IPC.

**Feeds, first-party only, best first** (the scout's rule: never parse the terminal):

| Feed | Gives | State |
|---|---|---|
| `ModKit/vrg-link` → Vezérlőmező board (127.0.0.1:8820) | start, prompts, turns, tool calls, live; andon | exists (P2) |
| Claude Code status line JSON | context %, cost, 5 h / 7 d limits (subscribers, after the first reply), `session_id`, `transcript_path` | new reader; a status line script that also posts to 127.0.0.1 |
| Hooks (HTTP) | the 35 events, including the permission ask | via a mod (`--plugin-dir`), never a user setting change by a devline |
| SessionCanvas SSE (8810) | every session's transcript and subagents, both accounts | exists; the one shared server (S1) |
| `claude agents --json` | session states (Ember LR-003) | to check on this build |
| The pty itself | only the terminal tile's own drawing | exists |

Two rules: the session model is the **only** place the feeds meet (tiles never open a feed themselves), and a session
outside the shell is the same record with fewer channels.

## 6. The look: two axes

- **Skin** (colours, ground, outlines, corners): the Fekete Öltöny design system (`shared/fekete/fekete.css` on the TT
  branch): `data-skin` (suit, ember, dot, glass) × `data-theme` (dark, light) × `data-color` (full, narrow, mono);
  components read only `--fk-*`. The Session view sketch (grey field, black tiles) is the **dot** skin; "invisible
  outline" is the suit skin's hairline at low contrast. The Technician Pack look, when decided (TP-Q01-Q13), is a fifth
  skin block. Mélyvíz stays START's and the terminal family's.
- **Typography roles** (meaning): Fjord's L3.1 vocabulary (`tools/living/typo.json`, `vrg-typo` v1): one meaning, one
  format (running, type colour per activity, step, ask card, chip, used vs mentioned, superseded, accent, technical,
  prose). The qntm register (G2) is the default role sheet; in the shell's HTML tiles the roles get **real fonts**
  (prose in a sans such as Recursive Sans, chips and technical text in a mono), which the terminal cannot (G7). The VRG
  lexicon (L3.5) flags words in tile prose the same way it will in the terminal.

Skin and roles never mix: a role names a meaning, the skin gives it its colours.

## 7. The Vezérlőmező as the engine

The Vezérlőmező (P1-P4 built) keeps its parts: launch packs and tickets, the Előszűrő, work lanes with the merge checklist,
triage colours, flight rules, run records and proposals, `vrg-link` + andon. 2.0 gives it two new faces: the **quick setup
menu** (a terminal-text look, keys like START, Kokpit + Gear Up's four arms + launch pack in one screen) and the
Overview's **control tiles** (lanes, andon, waiting asks). Its FUI page stays openable as a tile until every part has a
2.0 face.

## 8. What the surfaces become

| Today | In 2.0 |
|---|---|
| Irányítópult nézet (1.x) | its sections become overview tiles; the page stays openable as a tile (*Részletes kezdőlap*) |
| Asztal nézet (1.x workspace) | a `free` sheet; its top strip and bottom dock stay as the shell's own bars |
| Tablet face (TT) | the Tablet face |
| Tablet's Desktop face (TT) | a sheet; launches land on the current sheet |
| Vezérlőmező page | the engine; quick setup menu + control tiles; the page as a tile meanwhile |
| SessionWatch (8814), sessions pane | member tiles of the Overview; the standalone page stays for the phone |
| Munkavászon (8810) | a tile, embedded; the one server |
| Living console, chronicle (8822) | the LIVING strip tile; the terminal console stays |
| START | unchanged: the fallback launcher, the registry |
| The side window of `SIDE-WINDOW.md` (route b) | only for sessions outside the shell, if ever wanted (its fallback plan) |

## 9. Migration order (draft phases)

Each phase carries the four Gear Up arms in its devline brief; tests in `Dashboard/test` (the `wp-*.test.js` style),
`--selftest`, `check-start`, `check-catalog`.

| Phase | What | Size | Depends on |
|---|---|---|---|
| A2-0 | Tower merges `worktree-tablet-tt` (or rules it out); the Founder answers A2-Q1-Q6 | - | Founder |
| A2-1 | Lapok 2: `N × M` grid, `sheet.face`, shipped presets, run/view tiles; old docs migrate (format version bump) | M | A2-0 |
| A2-2 | Tile catalogue `vrg-tile` v1: reader, validator, the existing panes as tiles; `check-catalog` learns tiles | M | A2-1 |
| A2-3 | Session view spike: the *session-default* preset, claudeterm in the middle, three tiles (Changes, Files, Environment), dot skin | M | A2-2 |
| A2-4 | Session model: store + vrg-link + SessionCanvas SSE + status line reader; running / type / step | M-L | A2-2 |
| A2-5 | Overview: `sessions` board preset, member tiles, overview tiles from the 1.x sections, outside sessions read-only | M | A2-4 |
| A2-6 | Faces and gesture: the Tablet face moved in, the cycle key, boot to the last face | M | A2-3, A2-5 |
| A2-7 | Skin + typography axes: Fekete in `Dashboard/page`, `typo.json` roles in tiles (with Fjord's L3.1) | M | A2-6, L3.1 |
| A2-8 | New tiles: token use, management commands, Bluetooth (read-only), quick setup menu on the Vezérlőmező engine | L | A2-4, A2-7 |
| A2-9 | Rollout: START + catalogue entries, Kapu rebuild, glossary entries (K7), the Archive entry for any page | S | all |

## 10. Decisions taken in this draft (reversible) and open questions

Taken (each `DECIDED` in Heron's log, for the Founder to reverse):

- **A2-D1** 2.0 grows the 1.x shell in place (`Dashboard/shell`), not a new app: one Electron, one set of secrets, one
  catalogue (S6).
- **A2-D2** Lapok is grown into the one tile engine; dockview is only a later option for floating tiles.
- **A2-D3** The skin and the typography roles are separate axes; Fekete gives the skin, Fjord's `typo.json` the roles.
- **A2-D4** Every tile reads the session model, never a feed or the terminal's screen.

Open, for the Founder:

- ~~**A2-Q1** Faces~~ **answered 2026-12-15 (Founder: "Faces names fine")**: Tablet · Overview · Session view; Hungarian
  *Tábla*, *Áttekintés*, *Munkamenet*.
- ~~**A2-Q2** The first Session view tiles~~ **answered 2026-12-15 (Founder: "start with Changes, Files, Environment")**:
  A2-3 builds exactly these three around the terminal.
- **A2-Q3** Where a Tablet launch lands: the current sheet (proposed), always the Overview, or a new free sheet?
- **A2-Q4** Overview members: cards (cheap, proposed first) or live mini terminals?
- **A2-Q5** "Invisible outline": no border, a hairline on hover, or text-character frames?
- **A2-Q6** Outside sessions: read-only members (proposed), or offer *take over* with `--resume`?
- Carried over and still open: TT-Q01-Q06 (Tablet), the DESKU questions and the rename table (1.x), TP-Q01-Q13
  (Technician Pack), Fjord's L3 questions 1-3.

## 11. Out of scope, risks

- No change to Claude Code's or Windows Terminal's settings is part of 2.0; a mod is loaded by `--plugin-dir` from the
  repo, as `ModKit` already does.
- Risk: the shell grows heavy. Mitigation: tiles are lazy (a tile's view is created when it is first shown), and the
  terminal tile never shares a renderer with embedded pages.
- Risk: the Claude Code status line JSON and transcript format change between builds; the session model isolates the
  change to one reader each.
- Risk: the Tablet branch drifts further from main the longer it stays unmerged (A2-0).
