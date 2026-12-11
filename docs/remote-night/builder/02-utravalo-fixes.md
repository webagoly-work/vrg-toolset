# remote-night · part 02/3 · utravalo-fixes — builder report

*2026-12-09, branch `wt/remote-night-builder` (from `remote/2026-12`), attempt 1 (no earlier commits of this part;
the two commits before it are part 01).*

## What was done

Each fix is in `docs/remote/utravalo/utravalo.template.ps1` (and `build.js` / `kit.json` where the page text changed),
rebuilt with `node docs/remote/utravalo/build.js`; every commit carries the rebuilt `utravalo.html` and
`UTRAVALO.sample.cmd`. What the script *does* was changed only where the brief asked.

| # | Commit | Change |
|---|---|---|
| 1 | `d60800d6` | **Unblock note.** The cmd header of UTRAVALO.cmd gets four `rem` lines (no `>`, `|`, `&` in them): if Windows blocks the file (a download saved from a `file://` page can be marked ZoneId=4, Restricted), right-click → Properties → Unblock, or `Unblock-File`, or copy its text into a new file. The page's step 3 says the same in Hungarian (Tulajdonságok → Tiltás feloldása (Unblock), or Szkript másolása → Jegyzettömb → új fájl). Nothing the script does changed. |
| 2 | `829ece7f` | **Git junction.** New `Link-Git`, called after the git `setup` step (also when the installer is declined now, so an earlier install still gets linked): when `{full}\tools\git` does not exist and `cmd\git.exe` is under `%ProgramFiles%\Git` (or `%LOCALAPPDATA%\Programs\Git`), `cmd /c mklink /J {full}\tools\git <that folder>`. An existing `tools\git` is left alone. |
| 3 | `c4f3c93e` | **claude PATH + shim.** New `Link-Claude`, after the `claude install` question: when `%USERPROFILE%\.local\bin\claude.exe` exists, `Add-UserPath` that folder and write `{full}\tools\node\claude.cmd` (3 lines, ASCII, CRLF: `@echo off` / `rem …` / `"%USERPROFILE%\.local\bin\claude.exe" %*`), never overwriting. Without claude.exe it says to run `claude install` and the script again. |
| 4 | `d59f96eb` | **GitHub fallback for the repo.** The bundle stays first (R-Q1). With no bundle the script asks `Clone from GitHub instead? [I/n]`; yes = `git clone https://github.com/webagoly-work/vrg-toolset.git`, with a line saying bundled-only commits are not in it; no = the step fails as before. Both paths then print the "merge origin/main and the GO REMOTE branch" note. **One deviation from the brief, see below:** the branch step takes `origin/remote/2026-12` when origin has it (`git switch remote/2026-12`, tracking), and only otherwise `git switch -c remote/2026-12`. |
| 5 | `3c85312a` | **START / BACKUP / OTG forwarders.** New `Write-Forwarders`, run after the items (inside its own try/catch, reported in RESULT): writes `{vrg}\START.cmd`, `BACKUP.cmd`, `OTG.cmd` when missing, never overwriting: `@echo off` / `:: comment` / `set "VRG_LAUNCH=%~dp0Full\Planner_VRG_U100\launcher\vrg-launch.cmd"` / `call "%VRG_LAUNCH%" <start\|backup\|otg> %*`, ASCII, CRLF. |
| 6 | `debec666` | **GO-REMOTE.md §0:** one line after "Missing for 72 hours": the laptop's `C:\VRG-master` is a hand-made stand-in, `vrg-master.ps1` is not in the repo (checked: `git ls-files` has no vrg-master file). |
| — | this commit | This report. |

The page texts in `kit.json` (`about`, the git / claude / repo items' `how`, the repo item's name) and the page's
OneDrive note say what the script now does.

## Brief vs what was found

| Brief | Found |
|---|---|
| (1) UTRAVALO.cmd blocked, ZoneId=4 | not re-checked (the original download is gone); fixed as described, the note only. |
| (2) git junction `tools\git` → `C:\Program Files\Git` | **confirmed** on this laptop: `C:\VRG-H\VRG\Full\tools\git` is `<JUNCTION> [C:\Program Files\Git]`; the menu expects `{full}\tools\git\cmd\git.exe` and `git-bash.exe` (`launcher/vrg-menu.json` lines 10–11). |
| (3) claude in `.local\bin`, shim in `tools\node\claude.cmd` | **confirmed**: the laptop's shim is 3 lines, CRLF; the script writes the same exec line (diffed). Menu: `vrg-menu.json` line 8. |
| (4) laptop fix `git switch -c remote/2026-12` | **`origin/remote/2026-12` now exists** on GitHub (pushed since). A next laptop doing `switch -c` would make a local branch from `main` with the remote's name and no upstream, forking the laptop's work. So the script switches to origin's branch when it is there and only creates it otherwise. |
| (5) forwarders: one `::` line | the laptop's own three files have two `::` lines; the script writes one (as the brief says). The `set` / `call` lines are byte-identical to the laptop's (diffed). |
| (6) `C:\VRG-master` stand-in | confirmed: `C:\VRG-master\vrg-master.ps1` exists on the laptop, not in the repo. |

## Tests, before and after

There is no test suite for the kit; the build validates `kit.json`, refuses non-ASCII in the script and keeps the
`#SELECTED#` slot.

| Check | Before (baseline) | After (each commit and final) |
|---|---|---|
| `node docs/remote/utravalo/build.js` | ok, 22 items | ok, 22 items |
| `[Management.Automation.PSParser]::Tokenize` on `UTRAVALO.sample.cmd` | 0 errors, 379 lines | 0 errors, 454 lines |
| CRLF / ASCII of the sample | 0 bare LF, 0 non-ASCII bytes | 0 bare LF, 0 non-ASCII bytes |
| script embedded in `utravalo.html` == sample (with the default ticks) | — | true |
| `node Archive/archive.js check` | — | ok, 65 entries |

Function tests (throwaway folders in the session scratchpad; each function was cut out of the template and run alone,
`Add-UserPath` and `Ask` stubbed so the real user PATH was never touched; UTRAVALO.cmd itself was **not** run):

- **cmd header:** a copy of the first 11 lines with the `powershell` line replaced by an `echo` ran clean under cmd.exe.
- **Link-Git:** made the junction to `C:\Program Files\Git` (`cmd\git.exe` and `git-bash.exe` reachable through it);
  second run left it alone; the test junction was removed with `rmdir` and Program Files\Git was intact.
- **Link-Claude:** without claude.exe → the note; with one → PATH (stub) + shim written, CRLF; second run → left alone.
  The generated shim, run through cmd.exe with `--version`, started the real claude (`2.1.340`).
- **Clone-Repo** (GitHub URL swapped for a local bare repo, `GIT_TERMINAL_PROMPT=0`): no bundle + yes, origin has the
  branch → `remote/2026-12` tracking `origin/remote/2026-12`; no bundle + yes, origin without it → created, no upstream;
  no bundle + no → fails with a clear message; bundle present → bundle cloned, origin re-pointed, fetched, branch tracking.
- **Write-Forwarders:** with a hand-made `OTG.cmd` present it wrote START and BACKUP and left OTG alone; after removing
  it, wrote OTG. All three pass the `tools/check-start.js` shape regex, CRLF and ASCII checks (replicated in node,
  since check-start in a worktree looks two levels above the worktree).

## What is left

- No end-to-end run of UTRAVALO.cmd (by rule). The first real run on the next laptop is the real test of fixes 2–5.
- `Archive/files/vrg-utravalo.html` is byte-identical to the page *before* this run, so it is now one version behind.
  `Archive/` is outside this part's paths; refresh it with `node Archive/archive.js` when the branch is merged.
- Fix 2 links only a Git in `%ProgramFiles%\Git` or `%LOCALAPPDATA%\Programs\Git`; a custom install folder gets a note,
  not a junction.

## Needs the Founder

1. **Which branch the phone link points at.** `build.js` bakes in
   `https://github.com/webagoly-work/vrg-toolset/blob/claude/remote-setup-config-b2glza/docs/remote/utravalo/utravalo.html`
   (env `UTRAVALO_BRANCH` overrides it). That branch does not get these fixes, so a phone following the link would
   still download the old page.
   - (a) After this branch is merged into `remote/2026-12` and pushed, change the default to `remote/2026-12` and rebuild.
   - (b) Keep the default and push these commits onto `claude/remote-setup-config-b2glza` too.
   - (c) Leave it; the laptop already has the kit.
   **Recommendation: (a)** — one branch for the GO REMOTE window, and the link follows the work.
2. **The branch step's deviation (fix 4).** Taking `origin/remote/2026-12` when it exists differs from the laptop's
   `switch -c`. Options: keep it (recommended: a second laptop continues the same line instead of forking it), or go
   back to `switch -c` exactly as the brief said.
