# VRG toolset — working rules

The repo root is `H:\VRG\Full\Planner_VRG_U100` (see Drive layout)
(GitHub: `webagoly-work/vrg-toolset`, private). **`H:\VRG\Backup\code\Planner_VRG_U100.git`
is the git `backup` remote, a bare repo, not a workspace** — BACKUP pushes to it,
never work from it. A copy of the repo was mixed up with the working copy once
and a full session's work landed in the backup; reconciling them cost real
effort. Confirm with `git rev-parse --show-toplevel` if ever unsure.
Each tool is a self-contained HTML app; the Planner and Inventory additionally
have modular sources that build into one file.

## Ask the VRG Stack before reading files

Every map of the work (features, ideas, decisions, dev lines, agent memory, runs, commits,
code, documents) is one searchable graph in `H:\VRG\Full\Planner_VRG_U100\Stack`. For "where is X /
what state is Y / what touched Z", ask it first: the `vrg-stack` MCP tools (`stack_search`,
then `stack_node` / `stack_path` / `stack_pillar`; orientation = resource `stack://codec/L0`).
Without the MCP: `H:\VRG\Full\tools\node\node.exe H:\VRG\Full\Planner_VRG_U100\Stack\stack.js q "<words>"`.
Open source files only after that. Never load `Stack/out/stack.json` whole.

**MCP servers** (2026-12-09): `.mcp.json` at the repo root registers `vrg-stack` and `kodvaros` for every session
started in the repo, cloud included. In the cloud the Stack answers "not built" (its sources are on H:), and
Kódváros needs `node tools/fetch-vendor.js three` first. Every VRG MCP server is built on `shared/mcp-stdio.js`
(the protocol core: zero dependencies, argument checks, `node --test shared/test/mcp-stdio.test.js`). A server
only hands it a table of tools; a new one gets its line in `.mcp.json` in the same change.

## Drive layout

**One work root, one personal root** (re-rooted 2026-10-27; the plan and the
move scripts are in `H:\VRG\Full\_admin\reorg`). One repository, one checkout:
every line of work is on `main` here. The worktree `.claude\worktrees\cloudflare-ecosystem`
is a stale leftover (its branch is merged, 2026-10-30).

```
H:\
  VRG\                          <- WORK: everything program- and job-related
    run.exe  START.cmd  BACKUP.cmd  OTG.cmd      (launchers, step 3-4 of the re-root)
    Full\                       <- the working version
      Planner_VRG_U100\         <- the git repo  (THE working copy)
      BRIDGE\ BRIDGEcomp\ ESP_lab\ Varler_Workflow_Kit\ VRG_Visual_Base\ wifi-heatmapper\ _handoff\
      jobs\                     <- client job folders, Planner_projektek_*, temp_batch
      tools\                    <- dev toolchain: git node dotnet electron vscode chrome* arduino-cli js-libs
      programs\                 <- user programs: VLC zen opera-gx 7zip keytweak HWiNFO WizTree CrystalDiskInfo
      inbox\  notes\  research\  home\claude-account-b\  _admin\
    Backup\                     <- lightweight: code\ (the git backup remote), installers\, archive\
    OTG\                        <- portable / showcase build; kit\ = the USB kit
    Shared\                     <- junction to C:\Users\webag\OneDrive\VRG-Megosztott: big files and client
                                   jobs shared by OneDrive (never a repo; hub-seed.json has the folders)
  Personal\                     <- MC-Server, RL-CYD, FlyBrainLab (+ its miniforge3), GodsEyeView
```

There is no `Planner\apps` any more (removed 2026-10-27, re-root phase 3.2b):
code reaches the portable toolchain next to the repo — from the repo root
`path.join(path.dirname(REPO), 'tools', ...)` in Node, `%REPO%\..\tools\...` in
batch files, `{full}\tools\...` / `{node}` in `launcher/vrg-menu.json`. Browsers
and user programs (Opera GX, Zen, VLC, ...) are in `Full\programs`. One git:
`Full\tools\git` (the duplicate `git-planner` is parked in
`Backup\archive\parked\2026-10-27`). Older paths (`H:\Dev-VRG\VRG-DE\...`,
`H:\cwebuser\...`, `H:\_desktop\Git`, `Planner\apps\...`) no longer resolve; do
not write them into new files.
`Personal\FlyBrainLab\_libs\miniforge3` keeps a junction at its old place for
good: a conda install cannot be relocated.

**Moving or renaming folders on H: — traps learnt the hard way:**

- **Process checks do not tell you whether a folder is free.** The Claude
  desktop app and the CLI all run as `claude.exe`; Claude Code holds a handle
  on its project folder even when its binary lives on C:, and a shell whose
  current directory is inside the folder holds one too (so never `cd` the
  Bash tool into a folder that is about to move). Attempt the operation and
  treat its failure as the authority.
- **Avast blocks freshly started script processes.** A new
  `powershell -File ...` got "Access is denied" renaming large folders for
  minutes on end, while the same rename from an already-running shell
  worked at once. Run move scripts in-process (`& script.ps1`).
- **Paths over 260 characters** (they exist in `inbox`) make `Move-Item` and
  cmd `move` fail. Use `MoveFileEx` with the `\\?\` prefix; the reorg scripts
  show how.
- **The Claude Code harness runs its shell from `H:\VRG\Full\tools\git\bin\bash.exe`**
  (`CLAUDE_CODE_GIT_BASH_PATH`, set 2026-10-27; the Machine PATH points at the
  same git). Moving or renaming `Full\tools\git` breaks the harness's shell:
  change that variable first.

## The START launcher (`launcher/`)

Since 2026-10-27 (re-root phase 3.2) there is one menu: `launcher/vrg-ui.ps1`
draws it in the Mélyvíz 8-bit style and `launcher/vrg-menu.json` is its only
registry — tools (keys 1-9, 0, K), project submenus (P Planner, I Készlet,
Y CYD, U Board Console, R Rétegverem = the VRG Stack pages in `Stack`, V Vendor) with their build/test/serve actions, dev
items, the local servers (O), the programs (A) and the prompt library
(`tools/prompts/*.txt`). `Planner/START.cmd` and `VRG-DE.cmd` only forward to
`launcher/vrg-start.cmd`, so every shortcut keeps working. The Node side
(Kapu build, Kódváros segéd) reads the same JSON through `launcher/menu.js`.
`vrg-ui.ps1` must stay ASCII (Windows PowerShell 5.1 misreads accents in a
BOM-less script); Hungarian text lives in the JSON's `ui` block.
`powershell -File launcher\test\selftest.ps1` renders every screen offline and
checks its geometry and keys.
The desktop VRG folder (added 2026-12-05): `launcher\desktop-shortcuts.cmd` builds `<Desktop>\VRG` from the
registry's `desktop` block: START / BACKUP / OTG, VRG Asztal, Kapu, a Mobile subfolder, a Localhost subfolder (one
shortcut per server) and `Localhost.html`; `launcher\vrg-servers.ps1 -Do start|stop|status|page` starts or stops
every server at once. Rerun it after a registry change; check-start checks the block's targets.

The terminal family (added 2026-12-05, `launcher/terminals/README.md`): seven desktop terminals from one `types.json`,
each with its own `/color`, status-line band (`band.js`, above the claude-hud) and pixel-art icon (`make-icons.js`).
**Only VRG Master (`C:\VRG-master\vrg-master.ps1`) is elevated**; Dev, Job, Remote, Night, Ops and Personal run through
`vrg-term.ps1`, which refuses an admin token and starts Claude with a deny list. Each type has a Kokpit template
(`p.term.*`). Shortcuts: the desktop block's `Terminálok` group; test `node --test launcher/test/terminals.test.js`.

Windows and shims (phase 3.4): `H:\VRG\START.cmd`, `BACKUP.cmd`, `OTG.cmd` call
`launcher/vrg-launch.cmd <start|backup|otg>`, which opens the menu in the
portable Windows Terminal (`H:\VRG\Full\tools\terminal`, `.portable` marker,
its own `settings\settings.json` with profile VRG + scheme Melyviz; zip kept in
`Backup\installers`) and falls back to the plain console when WT is missing,
when already inside WT (`WT_SESSION`), or with `--console` / `VRG_CONSOLE=1`.
Other arguments go through to `vrg-ui.ps1`. In cmd, `shift` also shifts `%0`:
take `%~dp0` before any shift. BACKUP and OTG are `items` list menus (no git,
no exit guard) until phases 3.5 / 3.6 fill them. WT has no greyable X, so
there only Q / Esc / Ctrl+C go through the exit guard.

BACKUP (phase 3.5, `launcher/backup.ps1`, settings in the registry's `backup`
block): 1 sync = `git push --all/--tags` to each repo's bare backup
(`Backup\code\<name>.git`, created on first use, a diverged branch is reported,
never forced; a `backup` remote pointing elsewhere is left alone) + the work
folders (BRIDGE, BRIDGEcomp, ESP_lab, jobs, notes, Varler_Workflow_Kit,
VRG_Visual_Base, _handoff, and HexFields from its own place, `%APPDATA%\HexFields\data`) mirrored into `Backup\code\work`. **Nothing is lost:**
a file the backup would overwrite or drop is moved to
`Backup\archive\sync\<stamp>\` first, and an emptied or missing source folder
is skipped, never wiped. 2 integrity = `git fsck` + every backed-up file
re-hashed against `Backup\logs\manifest.tsv`. 3 = the newest
`Backup\logs\sync-*.json`. 4 restore = a file or folder from the backup or any
archived copy; overwrites, never deletes, the current copy saved to
`Backup\archive\restore\<stamp>\` first. 5 = installer per `tools\` /
`programs\` folder (`installerRules`). 6 off-site (added 2026-12-01, after the
H: SSD dropped off the bus: `Backup\code` lives on that same disk) = a copy
outside this PC in `%OneDrive%\VRG-offsite` (`backup.offsite`, token
`{onedrive}`): one `git bundle` (branches, tags, HEAD) per repo and one zip per work
folder, made only when it changed; built in `%TEMP%` and moved in whole, the
newest `keep` copies kept, `offsite.json` (`vrg-offsite` v1) lists them with
their SHA-256. Restore = `git clone <x>.bundle <folder>` (bundles carry `HEAD` since 2026-12-19; an older one
has none and needs `git clone -b main <x>.bundle <folder>`), unzip. Tests: `test\backup-selftest.ps1`,
`test\backup-e2e.ps1` (throwaway folders only). PowerShell 5.1 traps met here:
piping strings into git adds a BOM (pass lists through files), and a BOM-less
test script misreads accented literals (match an ASCII part).

Commit + push (phase 3.3, `launcher/vrg-git.ps1`): the status row counts each
work repo's changes (`git status -uall`) and commits not on origin; **S** commits
the current branch (`git add -A`) and pushes `HEAD:launcher-collect` — never
`--force`, never any other branch on origin; when launcher-collect has diverged
it falls back to `launcher-collect-YYYY-MM-DD` (then `-2` … `-9`). Secret-looking
names (`.env`, `*.pem`, `credentials*.json`, …), token/private-key contents and
files over 5 MB stop that repo. Q / Esc / Ctrl+C with unpushed work open the
exit guard (C commit + push / L leave / B back), and the window's X is greyed
meanwhile. `test\git-selftest.ps1` (functions) and `test\git-e2e.ps1` (the real
key loop via the test-only `-Keys`) run against throwaway repos in `%TEMP%\VRG`
— never test the flow on a real repo.

**Batch files must be written with CRLF line endings.** With LF, cmd.exe
silently mis-parses multi-line parenthesised blocks — single-line `if ... goto`
keeps working while every `for (...)` block quietly stops matching, so the
menu renders but nothing can be selected. `.gitattributes` enforces
`*.cmd text eol=crlf` on checkout, but a file written directly to disk needs
converting. Two further cmd traps this launcher already hit:

- Never `goto` out of a `for (...)` block; set a flag and jump after it.
  Otherwise cmd loses its place and later fails on a label that does exist.
- Inside a parenthesised block, echo values via `!delayed!`, not `%~1`. A name
  containing brackets, like `VRG BuildTree (modder)`, closes the block early
  because argument substitution happens before the block is parsed.
- `timeout /t` errors when stdin is redirected; use `ping -n N 127.0.0.1 >nul`.

Console output from the launcher and its helpers stays ASCII-only — accented
Hungarian garbles under the console codepage.

## START is the front door — keep its registry current

The START menu is the master launcher and the only entry point the user
actually goes through. **A tool that is not in `launcher/vrg-menu.json` does
not exist**, and an entry pointing at a moved or renamed file is worse than a
missing one: the menu still looks complete and only fails when that key is
picked.

So, whenever a change touches what tools exist or where they live — adding a
tool, renaming or moving a file, changing a build output path, a server's
script or port, retiring something — update `launcher/vrg-menu.json` in the
same change and run:

```bash
node tools/check-start.js
```

It verifies that every file the registry names exists (tool pages, step
commands, server scripts, programs — an `optional` program that is missing is
only listed), that no screen uses a key twice and no two servers share a port,
that the old `START.cmd` / `VRG-DE.cmd` still forward to the launcher, and it
lists tool pages in the repo that the registry has never heard of. Exit code 1
when something is wrong, so it can gate a commit. After a tool change also
rebuild the Kapu (`node tools/build-hub.js`), which bakes the tool list in.

To add a tool: add an entry to `start.tools` with a free key. Paths use the
tokens `{repo}`, `{full}`, `{vrg}` and the `paths` shortcuts (`{planner}`,
`{node}`, ...). Keep existing keys stable — the user knows them by heart.

**START2 — the same menu with two-letter codes.** `H:\VRG\START2.cmd` →
`launcher\vrg-start2.cmd` → `vrg-launch.cmd start2` → `vrg-ui.ps1 -Keys2`. Both
versions are always active and draw the same `vrg-menu.json` through the same
code; only the keys differ (`VP` Varler Planner, `VI` Vissza on every list,
`KL` Kilépés, Esc still goes back). A code comes from the item's `key2` field
if it has one, else its pin in `launcher/vrg-keys2.json` (screen → original key
→ code), else a mnemonic of its name. So a new item works in START2 at once;
to make its code permanent, after any menu change run

```bash
powershell -File launcher\vrg-ui.ps1 -Menu start -PinKeys   # also backup / otg
```

`check-start.js` fails while an item has no pin (or a pin's item is gone);
`launcher\test\keys2-selftest.ps1` tests START2. Pinned codes, like keys, never
move: change one only on purpose (a `key2` field, or edit the pin).

**The catalog says what exists; keep it current too.** `launcher/vrg-catalog.json`
lists every unit the VRG Asztal (VRG Desktop) shows: its industry type, its
level (`user` < `dev` < `all`), its parent (a dev item sits behind a user item
or a `dev:*` root), its group and where it surfaces. It never repeats how to
run a thing: `launch.act` names a START act (`s:1`, `s:P/B`), `launch.server` a
server id, `launch.feature` a features node. A new tool gets a catalog entry in
the same change as its vrg-menu.json entry, then:

```bash
node tools/check-catalog.js
```

(exit 1 on a dangling launch ref, a dev item without a parent, a duplicate id).
The terms are in `docs/desktop/GLOSSARY.md`; re-run
`node Dashboard/tools/inventory.js` and `node Dashboard/tools/classify.js` to
refresh `docs/desktop/INVENTORY.md` and `CLASSIFICATION.md`.

## One-shot pages go into the Archive

Every one-shot interactive HTML page made for the Founder (a published claude.ai artifact or a local one-off explainer, mockup,
board, study) gets an entry in `Archive/` in the same session: read the published page with the Artifact tool (`path:
"index.html"`) or take the local file, then

```bash
node Archive/archive.js add <page.html> --title "…" --url https://claude.ai/artifact/<id> --vrg --group "VRG core" --kind tool --summary "…" --purpose "…" --context "what was going on|…"
```

(`--vrg` only for VRG work), and `node Archive/archive.js check`. Docs / Design-type artifacts have no page to copy: add them to
`index.json` with their `url` only, then `node Archive/archive.js build`. A page showing a real client or a private house keeps
a `localPath` instead of a copy. The VRG Asztal's Archívum section and START R → A show the archive.

## Handing a workline to another environment

When work has to continue somewhere else, end the message with a **copy-paste-ready prompt** for a new session:
from a cloud session (GitHub repo, no H:, no Electron) to the local H: session, or the other way. (The Founder's rule, 2026-11-29.)
Put the whole prompt in one fenced block, as the last thing in the reply. The new session knows nothing of this conversation, so
the prompt must stand on its own:

- **Where:** the checkout and branch, e.g. the main checkout `H:\VRG\Full\Planner_VRG_U100` on `main`, with the worklines rule.
- **What to pull,** and the commit it must contain.
- **What is done**, and what could not be done here and why.
- **Exactly what to run or check,** with the commands.
- **What to report back.**

## Things that must not be committed

`.gitignore` covers these; do not defeat it.

- `Planner/apps/`, `Planner/home/`, `Planner/data/` — portable Chrome/VS Code/
  Node plus a browser profile and `.credentials.json`. Secrets and gigabytes.
- `*.pdf` — client quotes carry names and addresses.
- `Vendor/` — fetched third-party source, rebuildable with
  `node tools/fetch-vendor.js --all`.
- `Inventory/.cache/`, `Inventory/price-check-*.json` — regenerable.

Never make `H:\` itself a repository; it contains `.ssh`.

## File formats carry `{ format, version }`

A new file format (a JSON a tool writes and another reads: an export, a backup, a hand-over) opens with
`{ "format": "<name>", "version": <n> }`, as the Planner's `.vplan.json` does, and its reader refuses a `format` it
does not know. The formats already written in other styles (`format` + `v`, `kind` + `v`) stay as they are and stay
readable; change one only with a new version. (The Founder's ruling on the Bicameral Examination, 2026-11-26.)

## Vendored third-party code

`vendor-manifest.json` plus `tools/fetch-vendor.js` own everything under
`Vendor/`. Source that will be read or adapted is pinned to a **tag**
(`refType: "tag"`), never a branch — a branch quietly becomes different code
tomorrow, and the provenance of an adapted function then becomes unknowable.
npm-sourced components (`source: "npm"`) pin an exact version and their
sha512 integrity digest is checked before anything is extracted.

When code is copied out of `Vendor/` into one of our apps, the copyright
notice travels with it. MIT and BSD-3 both require it, and BSD-3 adds a
no-endorsement clause.

`Vendor/pdfjs` must be loaded from `legacy/build/pdf.mjs`. The modern
`build/pdf.mjs` calls `Uint8Array.prototype.toHex()`, which Node v24.18.0 does
not implement, and throws at import.

## Testing browser apps

`localStorage` does not work from `file://` or `data:` — both give a null
origin and saving fails silently. Serve the folder instead:
`node MindMap/serve.js` (port 8124) or `npm run serve` in `Inventory`
(port 8123). Verify colour-carrying behaviour by reading *computed* styles,
not by looking at a screenshot; a CSS specificity bug once left finished
symbols grey while every class was correct and every test passed.

## Codephrases

All of them run in the **main checkout `H:\VRG\Full\Planner_VRG_U100`, branch `main`**. A session reads the named
file at the repo root and does what it says.

- **`GO HOME`** — `GO-HOME.md`: ✅ **done 2026-12-11** (outcome in the file's "Done" section). **The first home-desktop session after the laptop trip** (2026-12-11): take the
  laptop's unpushed merge of `remote/2026-12` into `main` from the bundle in `H:\VRG\Full\_handoff\to-desktop-2026-12-11`, run
  anonymise and the checks, push after asking, lay out the night branches, end GO REMOTE.
- **`GO REMOTE`** — `GO-REMOTE.md`: ✅ **done 2026-12-11** (trip merged into `main` by GO HOME; the file stays as a record). **Temporary (2026-12-07 → ~12-10, or until the next home-desktop session)**: no
  H:, the gaming laptop is the local base (branch `remote/2026-12`), plus phone, two Win8 laptops, sticks, a travel router.
- **`GO MAIN`** — `GO-MAIN.md`: the overall entry point. State of every line of work, what can run now, the
  standing rules, the end-of-session routine that keeps work from scattering again.
- **`GO TOWER`** — `GO-TOWER.md`: the Dev Night Tower's handover. Reads the newest `docs/tower/TOWER-SNAPSHOT-<date>.md`
  (timeline, every devline and its branch/state, rule changes, open items, JSON block), checks `devnight.ps1 list`, and
  gives the Founder the state.
- **`GO PLANNER`** — `GO-PLANNER.md`: the open Planner work except wiring (Simple-UI S6 look, C6 pen feel, G2, the
  CLA-ADD-001 extras, Views, E6).
- **`GO PLANNER2`** — `GO-PLANNER2.md`: Varler Planner 2.0. Examine the Planner part by part (census → review →
  red team → god's view), then rebuild the core by strangling 1.x; the dual-source-of-truth wiring editor is the first
  build wave. The program and the Founder's ruling of 2026-12-09: `Planner/projects/varler-planner/docs/planner-2/`.
- **`GO PLANNER2 NIGHT`** — `GO-PLANNER2-NIGHT.md`: the same program as one unattended run from one terminal, on its own
  worktree (`.claude/worktrees/planner2-night`, branch `planner2/night`): every review with its red team, the dig,
  the synthesis, the god's view, the P4 draft and the wave-1 build pack, resumable from `night/PROGRESS.md`; all
  questions collected in `night/DECISIONS-BATCH.md` at the end. Needs a terminal that may edit and commit (not Night).
- **`GO ROUTE`** — `GO-ROUTE.md`: wiring features, the PCB-style router, the Topology View. Starts by asking the user.
- **`GO CLA`** — `GO-CLA.md`: the CLA job thread. v1 and v2 delivered; open design questions only.
- **`GO HUB`** — `GO-HUB.md`: VRG Kapu, the access page; setup steps, guest mode and shared folders (planned).
- **`GO CITY`** — `GO-CITY.md`: Kódváros; parked tuning, deferred checks, the Cloudflare ring.
- **`GO MOBILE`** — `GO-MOBILE.md`: VRG Mobile, one WP at a time from `docs/mobile/` (M1, M2, M3, M4, M6, M9, M14 live,
  M8, M16, M11, M12, M13, M5, M10 and M7 built and in BETA; the D-7/D-9/D-11 batch is done; the Sketcher forks M46–M54 in
  BETA, their two-phone plan in `docs/sketcher/TEST-2PHONES.md`). **Worked on in the local H: session since 2026-10-30** (main checkout, `main`; `Mobile\mobile.cmd`
  builds and installs the APK); Actions still builds an APK on every push.
- **`GO LOGO`** — `GO-LOGO.md`: the two-state Varler logo (ring ⇄ bulb, click to toggle) from `shared/varler-logo`,
  then the VRG Mobile logo home page (WP M15). Starts by asking Q1–Q4.
- **`GO VARIANT`** — `GO-VARIANT.md`: a Variant Sketcher for one kind of job, by `Sketcher/variants/PROTOCOL.md`
  (the phone's ⚙ → Variánsok → Új variáns kérése hands over a request; the result is one JSON in `Sketcher/variants/`).
- **`GO KAPOCS`** — `GO-KAPOCS.md`: Kapocs, the phone ↔ desktop connector side project (`Kapocs/`): the PC program +
  phone app + own ESP32-S3 dongles, Level 1 (USB HID) to Level 4 (encrypted multi-link). Autonomous build by its setup
  pack (models, worklines, Kokpit prompts, guess flags); started 2026-12-14, next phase R0 (research fork).
  **Runs only on the gaming laptop** (`DESKTOP-3D1P26O`, `Kapocs/setup/LAPTOP.md`); a desktop session does not work on it.
- **`GO OPENWRT`** — `GO-OPENWRT.md`: OpenWrt on the TP-Link TL-WR1043ND (the user flashes; Claude never touches
  the router). Phases P0–P5, the first is the sticker's hardware version.

**Old phrases** (typed by habit): R1010, R1018, FRAME, SUI → GO PLANNER · WIRE → GO ROUTE · V2, ADAT → GO CLA · LIVE →
GO CITY · ALL, STRICT, HK → done. `docs/go-archive/README.md` lists every old file.
