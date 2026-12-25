# HEX harvest: what is already built and worth remaking

Census by HexHarvest, 2026-12-22, for matching the Founder's desktop list to existing code. Read with [CHARTER.md](CHARTER.md).

## 1. Summary

The strongest 14, best first. The paths were opened, and the tests marked in §3 were run, on 2026-12-22.

| # | Feature | Why it is strong | Size |
|---|---|---|---|
| 1 | **Idea space** (MindSpace on the Ötlettár store) | The most personal thing built, already in the hex look, with a clean store under it | M |
| 2 | **Notebook with kits** (Füzet and Jegyzetek) | Notes, to-dos, home and habits in one store; a new use is a data file, not code | L |
| 3 | **One bar for everything** (command palette and quick bar) | Every other feature becomes reachable by typing | S |
| 4 | **Sheets of tiles** (Lapok 2) | A tested engine for arranging any mix of features on a screen | M |
| 5 | **Session view** (Claude sessions, live) | It fits how the Founder works: what runs, what waits, what it did | L |
| 6 | **Circle to Search / Text** (Kör) | Works over any program, offline, and was checked end to end on a real screen | S |
| 7 | **Dictation** | Offline and measured: about 98 % of English words right, about 75 % of Hungarian | M |
| 8 | **Personal browser** (search, library, reader, page watches) | Own search over saved pages; its core files have no interface in them | L |
| 9 | **Files** (file manager and file atlas) | Safe file jobs, plus 821 file types that already have hex bodies | M |
| 10 | **Phone link** (pairing, Átadás, Légegér) | Marked as checked on the phone, so the companion starts from working code | L |
| 11 | **Prompt cockpit** (Kokpit, Szótár, Előszűrő) | Builds a good prompt from switches; the engine is separate from the page | M |
| 12 | **Weather** | Several sources merged with their uncertainty, in a local database | M |
| 13 | **Offline map** | Address search, 3D and own routing without a network | L |
| 14 | **Nooro** (dream realm, casting by gesture) | The Founder's own creative world; no work content in it | M |

**Overlaps that should become one Hex feature**

| One feature | Replaces | Start from |
|---|---|---|
| **Capture** (one key; typed, spoken or circled) | quick note, dev note, Post-it, Kör clips, the MindSpace dock | Kör and Dictation as inputs to one store |
| **Ideas and notes store** | Ötlettár, MindMap, Jegyzetek, Füzet, Console scratchpad, browser notebooks | Two record types that link: the Ötlettár idea and the Füzet entry |
| **Search** | palette, quick bar, internal search, browser omnibox | The palette, with the browser's search core behind it |
| **Session view** | Munkamenetek, Munkamenet-figyelő, Munkavászon, Napló, living console | The Asztal 2.0 session model, with Munkavászon as its picture |
| **Inbox** | notifications, feeds, page watches, Divergence board | The feed registry and the job queue |
| **Prompting** | Kokpit, Vezérlőmező, Vezérlő Lite, PromptBuilder research | The Kokpit engine |

**Not verified:** auto mode blocked reading the repos `living-space3d`, `data-vault-lf`, `lan-hub` and `torony`. §4 lists
what this repo says about them. `data-vault-lf` matters most, because it may overlap with items 1 and 2.

## 2. How to read the lists

- **State.** *Used*: a record says the Founder used it or checked it. *Tested*: its tests passed when I ran them today.
  *Beta*: built, but no record of the Founder's check. *Mock-up*: a page with sample data. Tests passing does not prove daily use.
- **Remake.** *Core*: copy the logic, write a new frontend. *As is*: copy nearly whole. *Idea*: rebuild from the concept.
- **Size** is a rough guess at the remake: S = one session, M = two to four, L = more.
- **Fits.** D = desktop, M = mobile, D+M = both.
- Everything is on `main` unless a branch is named. `lib/` means `Dashboard/shell/lib/`.

## 3. The census

### 3.1 Think and capture

| Name | What it does | Where | State and evidence | Needs | Remake | Size | Fits |
|---|---|---|---|---|---|---|---|
| **MindSpace** | Ideas and files float as living bodies in a space you can turn, link and fuse | `Otletter/mindspace/` | Beta, tested: 64/64 | One HTML page; a small server so it can save | Core: keep bodies, gizmos and the 2D view; move saving to the store | M | D+M |
| **Ötlettár store and Tér** | One record per idea, from seed to built, with links and private ideas | `Otletter/core/`, `Otletter/app/` | Beta, tested: core 20/20, app 10/10 | Nothing outside its folder | Core as is; take the MindSpace frontend | S | D+M |
| **Füzet** | A notebook where each use (home, dog, work) is a kit described in a data file | `Mobile/android/notebook-core`, `Mobile/notebook/kits/` | Beta, "waiting for the phone check"; Kotlin tests not run here. Browser demo: `Archive/files/vrg-fuzet.html` | Kotlin on the phone | Kits as is; port the core to JS | L | D+M |
| **Jegyzetek** | A central notes app that other features write into, each note keeping its origin | `Notes/`, `Mobile/android/feature-notes` | Beta on the phone; the desktop page was never built | GitHub for sync | Idea and format: origin, conflict rule, sealed notes | M | D+M |
| **MindMap** | A canvas of linked notes with frames, layers and a board view | `MindMap/vrg_mindmap.html` | Used ("in use" in the Features map); no automated tests | One HTML file, Mermaid | Idea: canvas as a view of the idea store | L | D |
| **Kör** | Circle anything on screen to copy its text or search it | `shared/circle/`, `lib/circle.js`; phone part on `worktree-circle-search` | Beta, tested: core 9/9, desktop tests pass; its doc records a real-screen check on 2026-12-05 | Electron, tesseract.js | Core as is, new overlay look | S | D+M |
| **Dictation** | Hold a key, speak, and the words appear in the text box | `Voice/engine`, `lib/voice.js` | Tested; measured on this PC 2026-11-26 and 11-29: first words after 2.5–3 s | whisper.cpp, a 547 MB model | Core; Hungarian needs a better model | M | D |
| **Voice commands and spoken answers** | Say a command, hear a short reply | `Voice/command`, `Voice/tts`, `Voice/hands` | Beta, tested with stand-in engines | Dictation | Core, after Dictation | M | D |
| **Post-it** | Pin a note to a spot on any screen | `shared/postit/`, `lib/postit.js` | Beta, tested | Electron overlay | Core, as part of Capture | S | D |

**Best versions.** For ideas, take **MindSpace's page on the Ötlettár store**: MindSpace has the look and newest work, but still
keeps its own list in browser storage. The Tér has the store but a thinner page. For notes, take **Füzet's kits**, because they
cover to-dos, dates and counts as well as text, and add Jegyzetek's origin rule.

### 3.2 Open, arrange, find

| Name | What it does | Where | State and evidence | Needs | Remake | Size | Fits |
|---|---|---|---|---|---|---|---|
| **Command palette and quick bar** | Type a few letters to open or run anything | `lib/palette.js`, `lib/quick.js` | Live in the catalog, tested | A registry of features | Core as is, new face | S | D |
| **Lapok 2** | Sheets with a grid of tiles, saved layouts and one-cell faces | `lib/sheets.js`, `lib/tiles.js`, `lib/face.js` | Tested; the night report said nothing called the new tile parts yet | None; pure functions | Core; also use the kit's `splitter` | M | D |
| **Workspaces** | Saves what is open and brings it back | `lib/workspaces.js` | Live in the catalog, tested | Lapok | Core | S | D |
| **Favourites** | One ordered list of starred things | `lib/favorites.js` | Beta, tested | Catalog | Core as is | S | D+M |
| **Side panel** | A slim column of buttons, switches and notes for any page | `shared/sidepanel/` | Tested: 6 pass, 1 skipped | None | As is, re-skinned | S | D |
| **Tablet and Facility** | The whole program as a 3D campus whose buildings open features | `Tablet/`, `Facility/` | Beta: Tablet 7 pass, 1 skipped, 1 fail (its built page is behind) | Three.js | Idea: a hex-field home screen | L | D |
| **Power on / off** | The logo lights up at start and burns out at exit | `shared/varler-logo/`, `lib/power.js` | Wired into the desktop; archived 2026-12-06 | Electron window | Idea: a Hex mark, same timing | S | D+M |

### 3.3 Browse, read, collect

| Name | What it does | Where | State and evidence | Needs | Remake | Size | Fits |
|---|---|---|---|---|---|---|---|
| **VRG Böngésző** | Start page, own search, bookmarks, clean reader and saved pages | `Browser/src/core`, `Browser/lib` | Beta: 67/68; the fail says the built page is behind its sources | A local server for the reader | Core: `engine`, `store`, `reader`, `url`; drop jobs and parts | L | D+M |
| **Web pane** | Real browser tabs inside the program, kept isolated | `lib/web.js`, `lib/views.js`, `lib/bookmarks.js` | Live in the catalog, tested | Electron | Core | M | D |
| **Feeds and page watches** | Saved lookups refresh themselves and report changes | `lib/presets.js`, `lib/feeds/`, `Browser/lib/watch.js` | Tested against saved examples | Job queue | Core, as the Inbox | M | D |
| **Mail** | Reads mail beside the work, with unread counts | `lib/mail.js`, `lib/gmail.js`, `lib/webmail.js` | Beta; the commit says "mock-tested", no record of a real account | Google sign-in | Web tab first; the Gmail reader later | M | D |
| **Selection menu** | Select text, right-click: search, copy or ask Claude | `lib/selmenu.js` | Tested | Palette, chat | Core as is | S | D |
| **Archive** | Keeps every one-off page with when and why | `Archive/archive.js` | Beta, tested; 73 entries | None | Core, for Hex's own pages | S | D+M |

### 3.4 Files and safekeeping

| Name | What it does | Where | State and evidence | Needs | Remake | Size | Fits |
|---|---|---|---|---|---|---|---|
| **File manager** | Browse, preview, copy, move and trash, with progress | `lib/fsops.js`, `lib/fsview.js`, `lib/handles.js`, `lib/jobs.js` | Live in the catalog, tested: 45/45 for this group | Electron | Core | M | D |
| **File atlas and panel** | Gives a file a hex body by its type; exports ideas in seven formats | `Otletter/mindspace/nodes/`, `features/files-core.js` | Tested, within the 64 | None | As is | S | D+M |
| **Backup** | Sync, check, restore and an off-site copy, never losing a file | `launcher/backup.ps1` | Live in the catalog; its tests not run | PowerShell, git | Idea: call it for Hex's data folder | S | D |
| **Containment** | Opens a doubtful file in a throwaway machine | `Containment/` | Dev; its tests not run | Windows Sandbox or QEMU | Connect to it; do not remake | S | D |

### 3.5 Work with Claude

| Name | What it does | Where | State and evidence | Needs | Remake | Size | Fits |
|---|---|---|---|---|---|---|---|
| **Session model** | One live record per session: running, waiting, done | `lib/sessions.js`, `lib/feeds/` | Tested. The 2026-12-15 night report says a waiting Bash call read as running; not rechecked | Claude Code transcripts | Core | M | D |
| **Munkamenet-figyelő** | Cards of running sessions with cost and context | `SessionWatch/` | Beta, tested: 5/5 | Transcripts | Core: `watch`, `stats` | S | D+M |
| **Munkavászon** | Draws a session as it happens, on lanes | `SessionCanvas/`; newer work on `claude/cool-bassi-bcf8af` | Beta, tested: 1/1 | Transcripts | Core; take the branch version once it lands | M | D |
| **Napló** | Saves sessions as readable logs | `tools/naplo/` | Tested: 10/10 | Munkavászon's model | As is | S | D |
| **Living console** | Sessions and commits feed a living cell pattern | `tools/living/` | Beta, tested: 56 across its files; one test failed under load and passed alone | Transcripts, git | Core as the hex field's ambient background | M | D |
| **Terminal and Claude pane** | A real terminal inside a tile | `lib/pty.js`, `lib/claudeterm.js` | Live in the catalog, tested with a stand-in terminal | node-pty, xterm | Core | M | D |
| **Side chat** | Asks Claude without leaving the page | `lib/chat.js` | Live in the catalog, tested with a stand-in Claude | Claude Code | Core | S | D |
| **Kokpit and Szótár** | Builds a prompt from switches and explains every prompt word | `PromptHarness/` | Beta, tested: 30/30 | None | Core: `engine`, `catalog` | M | D+M |
| **Előszűrő** | Decides whether a prompt needs project context | `Prefilter/` | Runs as a prompt hook; 7/7 | An index of the projects | Core, with a Hex index | S | D |
| **Vezérlőmező** | A board for where, what and how to start a session | `Vezerlomezo/`, offline version in `Vezerlomezo/lite/` | Beta; 23/23 on three of its files | Kokpit, session cards | Idea: the start form of the session view | M | D |

**Best version.** For the cockpit, **Kokpit** over Vezérlőmező and Lite: both reuse its engine.
`docs/promptbuilder/research-4/` already holds a plan for a standalone version.

### 3.6 Know the world outside

| Name | What it does | Where | State and evidence | Needs | Remake | Size | Fits |
|---|---|---|---|---|---|---|---|
| **Weather** | Merges several forecasts and says how sure they are | `Weather/` | Beta, tested: 51 pass on invented data; a database exists on this PC | Node, SQLite; some sources need a key | Core; swap work windows for personal plans | M | D+M |
| **Map** | Hungary offline: addresses, 3D, terrain, sun, routes | `Map/` | Live in the catalog. Ten logic tests pass; page tests could not load the map here, as this worktree has no `Vendor/` | About 1.7 GB of data, MapLibre | Core: `geocode`, `route`, `sun`, `relief`; connect to the same data | L | D+M |
| **Kocka** | A 200 m cube of a place as a point cloud | `Map/kocka/` | Beta; not run | Map data | Core, as a Hex showpiece | M | D |

### 3.7 Phone and desktop together

"LIVE" is the mobile roadmap's word for checked on the phone. No Kotlin or relay tests were run here.

| Name | What it does | Where | State and evidence | Needs | Remake | Size | Fits |
|---|---|---|---|---|---|---|---|
| **Pairing** | One QR scan makes a phone trusted | `Mobile/android/feature-pair`, relay in `Planner/projects/varler-planner/tools/phone-relay-server.js` | Used: LIVE, 2026-10-30 | The relay | Core; move the relay out of the Planner | M | D+M |
| **Átadás** | A shared shelf for files, photos and clipboard | `feature-drop`, `relay-board.js` beside the relay | Used: LIVE, 2026-11-12 | Pairing | Core | S | D+M |
| **Légegér** | The phone as mouse, keyboard and touchpad | `airdeck-core`, `feature-airdeck` | Used: LIVE | Relay or Bluetooth | Core | M | D+M |
| **Localhost and Indítópult** | Open and start the PC's tools from the phone | `feature-ports`, `feature-launch` | Used: LIVE, 2026-11-11 and 11-12 | Pairing | Core | M | D+M |
| **Screen on the phone** | Shows the PC's screen live | `feature-screen` | Beta, about 9.5 frames a second | Pairing | Idea; a faster version is planned (M77) | L | D+M |
| **Tükör** | A mirror and an inspection camera | `mirror-core`, `feature-mirror` | Beta | Camera | Core as is | S | M |
| **Kézjel** | Hand signs in front of the camera control things | `gesture-core`, `Mobile/web/kezjel/` | Alpha, with a demo lab | Camera | Core; also an input for the idea space | L | D+M |
| **Tárgykereső and Radar** | Finds tags and devices nearby | `tag-core`, `feature-radar` | Beta, experimental | Bluetooth | Later | M | M |

**Best version.** Build on this working link, not on **Kapocs** (`Kapocs/`): Kapocs is a fuller plan, but has only documents so
far. The Android paths are under `Mobile/android/`.

### 3.8 Play, create, look

| Name | What it does | Where | State and evidence | Needs | Remake | Size | Fits |
|---|---|---|---|---|---|---|---|
| **Nooro realm** | A sand dream-world where drawn strokes and words cast forms | `nooro/index.html`, `nooro/creation/` | Beta: 66 creation checks pass; the page itself was not opened | WebGL2 | Core: gesture and word modules; realm as its own page | M | D |
| **Nooro land** | Wind builds dunes from simple cell rules | `nooro/land/`; curved worlds on `claude/jovial-pascal-180444` | Tested: rules pass | WebGL2 | As is; good as a living wallpaper | S | D |
| **Materia** | Maths models as living material | `nooro/materia/` on `dn/materia`, not merged | Beta by its README; not run | WebGL2 | Later; it has a hex-field form | M | D |
| **Konnektóm-labor** | Fly brain, work graph and an empty memory net in 3D | `Archive/files/konnektom-labor.html` | Beta; not run | One file | Idea: feed your own text and watch it grow | L | D |
| **Örvénylabor** | A small vortex physics lab | `Archive/files/orvenylabor-gpe.html` | Page exists; not run | One file | As is, in a "lab" shelf | S | D |

### 3.9 Everyday small tools

| Name | What it does | Where | State and evidence | Needs | Remake | Size | Fits |
|---|---|---|---|---|---|---|---|
| **Clock, timer, to-do, agenda, converter, level, compass, sound meter** | Small daily tools, each a page | `Console/www/js/pages/widgets-simple.js`, `widgets-device.js` | Beta; its README says tested in Chromium; not rerun | None | Core, as small tiles | M | D+M |
| **Quick answers** | Calculates and converts as you type | `Browser/src/core/answers.js` | Tested with the browser | None | As is, inside the palette | S | D+M |

[`docs/mobile/PERSONAL-APP.md`](../mobile/PERSONAL-APP.md) (2026-11-20) already sorted the owned code into a "Founder edition"
for the phone. Its question Q4, which personal needs are real, is still open there and is worth answering with the desktop list.

## 4. In the sibling repos (not verified)

Auto mode refused access, so this comes only from `Otletter/timeline/data.js`, `Archive/index.json` and the docs here.

| Repo | What this repo says about it | Why it may matter |
|---|---|---|
| `living-space3d` | 3D living cells, a creature designer, 17 cell automata, an idea box. An offline copy is in `Archive/files/living-space-3d.html` | A candidate for the top list, and a source of living bodies for the idea space |
| `data-vault-lf` | 500 cells of saved knowledge, a shell with editions, a request loop, a read-only MCP server | May overlap the notebook and the idea store; check it before either is designed |
| `torony` | An orchestrator for parallel Claude sessions | May feed the session view |
| `lan-hub` | No mention found | Unknown |

## 5. Work tools Hex might connect to, not remake

- **Varler Planner** (`Planner/`), **Sketcher** (`Sketcher/`), **Rajztár** (`shared/rajztar/`): open them from Hex.
- **Készlet** (`Inventory/`), **BuildTree** (`Modder/`), **calculators** (`Calculator/`), **Daniella search** (`tools/daniella-mcp/`).
- **Kisokos** (`Kisokos/`): the work handbook; its check passes with 208 cards.
- **Rétegverem** (`Stack/`): one search connector would reach the whole work graph; 39/39 on the two test files run.
- **ServiceKit**, **Csipogó** (the crew pager) and **BRIDGE**: field work only.

## 6. For HexFrame: shell parts worth copying

These are plumbing rather than features. The modules are in `lib/`, and the tests covering them passed today.

- `views.js` and `web.js`: isolated web content. `appscheme.js`: a real origin, so pages can save.
- `ipc.js`: checks every message from a page. `secrets.js`: Windows-encrypted tokens. `settings.js`: a fixed list of settings.
- `jobs.js`: long work off the page. `winmodes.js` and `tray.js`: window modes and the tray icon.
- `srvhost.js`: local servers without a console window.
- `shared/vrg-ui-kit/components/splitter.js`: draggable dividers, as the charter asks (exists on `main`; not run).
