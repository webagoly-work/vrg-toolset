# 04 · launcher — START, BACKUP, the git commit flow

*Observer, night of 2026-11-30, part 04, attempt 1. Worktree `wt/night-observer`. Read-only review of `launcher/`
(vrg-ui.ps1 817 lines, vrg-git.ps1 130, backup.ps1 274, vrg-menu.json 470, vrg-catalog.json 219, menu.js 58, the
three .cmd shims, five test scripts) and `VRG-DE.cmd`. Cross-cutting problems already in `00-overview.md` are cited
by id, not repeated: OBS-overview-07 (`{full}` is wrong in a worktree, also `vrg-ui.ps1:27` and `menu.js:20`),
-08 (relay flags), -09 (backup on the same disk), -12 (CLAUDE.md key list), -13 (unregistered pages).*

**(V)** = I verified it by reading the code or running something. **(unverified)** = inferred.

---

## Verdict

Yes, START is fit for daily use, and it is the most carefully built part of the toolset I have read tonight. The
registry/screen split is clean. The commit flow can never force-push or touch `main` on GitHub. BACKUP really keeps
its promise: nothing is lost, because a file is archived before it is overwritten. The git and backup engines have
throwaway-repo tests that pass (25/25, 26/26, 10/10).

**The biggest risk is in the commit flow.** START's **S** pushes with weaker guards than the Asztal's Git panel: it
never runs the client-code check (`tools/anonymise.js --check`) that the Asztal requires before any push. So
the front door the Founder uses by habit is the one door that can send a client job code to GitHub (OBS-launcher-02).

**The biggest day-to-day annoyance is that one failing action closes the whole menu.** There is no catch around an
action, so any exception ends the script, with exit 1. I reproduced it (OBS-launcher-01). The fix of 2026-11-06 for
this crash covered only one call site.

The launcher's own self-test has been red since 2026-11-10. The failure is known (`docs/desktop/LOG.md:820`) and was
left as is. Because START X stops at the first red step, the git and backup self-tests have not run from X since then.

## Scorecard

| | Score | Why |
|---|---|---|
| Usability | 4 | One keyboard menu with stable keys, consistent Hungarian, honest status tags (FUT / nem fut / nincs telepítve). Dents: a crash closes it, one label is cut, two notes are stale. |
| Reliability | 3 | The commit and backup engines are careful and tested. But any exception in an action kills the menu, an exception mid-sync leaves no log, and the backup sits on the work disk (overview-09). |
| Code health | 4 | Data vs screens are well separated, the code is ASCII-disciplined and commented, and the registry is checked by tools. Duplication: the token resolver exists in 3 copies, the commit flow in 2 copies with different guards. |
| Tests | 3 | 5 suites: the screen self-test plus 72 engine/e2e checks. Tonight 2 are red: one real since 11-10, one that depends on the console's codepage. The e2e suites are not in START X. |
| Security | 3 | The push guards are good: never `--force`, `main` untouched, `GIT_TERMINAL_PROMPT=0`, a secret filter. But S skips the client-code check, and the name list misses keystores and tokens. |

## What I ran

| Command | Result |
|---|---|
| `node tools/check-start.js` | 74 errors. All of them are the known worktree `{full}`/`{vrg}` false errors (OBS-overview-07); the non-token lines are all `ok`. One unregistered page: `Modder/vrg-fenymero.html` (overview-13). |
| `node tools/check-catalog.js` | ok. 123 units; 4 informational "?" lines (overview-13). |
| `launcher/test/selftest.ps1` | **1 failure (real):** `minden elem pontosan egyszer (36) : F VRG Desktop .exe építése`. |
| `launcher/test/git-selftest.ps1` | 25/25 |
| `launcher/test/backup-selftest.ps1` | 26/26 |
| `launcher/test/git-e2e.ps1` (not in the hint) | **1/11 failed:** `commit message = default + edit`. This is a test-side decoding bug, not a product bug (repro below). |
| `launcher/test/backup-e2e.ps1` (not in the hint) | 10/10 |
| `docs/night-review/observer/tools/launcher-commit-accent.ps1` (new) | The commit message is stored as correct UTF-8 (`66 c3 a1 6a 6c` = "fájl"). Read back under the console's `ibm850` it becomes `251c ed` (mojibake); read back under UTF-8 it is equal. |
| `docs/night-review/observer/tools/launcher-crash-probe.ps1` (new) | `ui.noBrowser` loads as "Ez a böngésző nincs telepítve: {path}", so the first definition is lost. Keys `N` (with its cwd moved away), `x`, `Q`: **exit code 1**, `Push-Location : Cannot find path … vrg-ui.ps1:419`. The menu died. |

## Usage walk-through (as the Founder)

- **Reaching it:** `H:\VRG\START.cmd` → `launcher/vrg-launch.cmd start` → portable WT, or the console →
  `vrg-ui.ps1 -Menu start`. `Planner/START.cmd`, `VRG-DE.cmd` and `launcher/vrg-start.cmd` all forward correctly,
  and all three have CRLF line endings (V). The catalog has `start`, `backup` and `otg` entries (V). It calls START "START indító
  (**tartalék**)" (fallback), `level: dev` (`vrg-catalog.json:192`), while CLAUDE.md calls START "the front door …
  the only entry point the user actually goes through". One of them is out of date (Q-L3).
- **Open a tool (1–9, 0, T, B, K, M):** the browser chooser works. With key 4 ("Rendszer alapértelmezett", the
  system default), `Start-Process $path` has no try (`vrg-ui.ps1:527`), so a missing file association crashes the
  menu (unverified on this PC; same class as OBS-launcher-01). When Windows has no http handler and no portable
  Chrome, the message is meant to show the URL to open by hand. Instead it shows "Ez a böngésző nincs telepítve:
  {path}" with a literal `{path}` (V, OBS-launcher-05).
- **Run steps (P B, I T, X …):** each step runs in this console, then a key returns to the menu. Exit codes are
  honest. A cwd that has gone (a moved folder) kills the menu (V). `check-start` does list such a cwd, but only when
  someone runs it.
- **Servers (O):** port probe 250 ms, start minimized, up to 10 s wait, then a clear message. Fine.
- **Commit + push (S, Q guard):** this flow is solid.
  - **Flow (V):** blocked files are shown per repo; the message editor offers a default; pushes go to
    `launcher-collect`, or to the dated fallback branch; the window's X is greyed while there is unpushed work.
  - **Accented message (V):** a commit message with accents is stored correctly.
  - **Gap 1, client codes:** S never runs the client-code check (OBS-launcher-02).
  - **Gap 2, re-scan per key:** the main screen runs `git status -uall` plus 3 more git calls per repo on every key
    press, including keys that do nothing (`vrg-ui.ps1:803`). Its cost on the main checkout is unverified (OBS-launcher-09).
- **BACKUP 1–5:**
  - **1 Sync, nothing is lost (V):** what sync would change is diffed first; changed and removed files are moved to
    `archive\sync\<stamp>` before the mirror; an emptied source is skipped.
  - **Mid-run failure:** an exception mid-run, for example a backup file locked by Avast or the search indexer
    (both known on this PC), ends the sync with no log and no manifest; the menu closes too (V by reading:
    `BkMove` uses `[IO.File]::Move` with no catch, `backup.ps1:147`).
  - **4 Restore:** it accepts `jobs\..\..\x`, i.e. a target outside the synced folders (V by reading, `backup.ps1:212-219`).
  - **Archive size:** the archive grows forever, and no screen shows its size.
- **First run / empty data:**
  - No sync log yet: "Még nem volt szinkron." (V).
  - No bare repo yet: it is created on the first sync (V, tested).
  - No prompts folder: a clear message (V).
- **Hungarian text:** consistent and accented in the JSON, except for:
  - the Kocka note (`vrg-menu.json:319`, "utana a lapra huzhato", "halozat kell");
  - the generated window batch (`vrg-ui.ps1:407`, "Kesz.", "HIBA, a tovabbi lepesek elmaradtak.");
  - the stale VRG Mobile note "Android app. **Még nem futott valódi telefonon.**" (`vrg-menu.json:270`), which
    contradicts GO-MOBILE.md:54 ("… are live").

## Professional review

- **Architecture.** Good separation:
  - `vrg-git.ps1` and `backup.ps1` hold data only.
  - `vrg-ui.ps1` draws the screens and runs the key loop.
  - the registry holds all text and all paths.
  - `-Render`/`-Offline`/`-Keys` make the TUI testable, and that pattern is worth copying elsewhere.
  `vrg-ui.ps1` is 817 lines mixing the START, BACKUP and commit screens. That is acceptable for PowerShell 5.1, but
  near the limit for one file.
- **Duplication (named):**
  1. The token resolver (`{repo}` `{full}` `{vrg}` + `paths`) is written three times: `vrg-ui.ps1:35-41`,
     `launcher/menu.js:28-33`, and `tools/check-start.js:88ff`, which has its own copy instead of requiring menu.js.
     All three share the worktree flaw (overview-07).
  2. There are two commit flows with different policies:
     - START S (`vrg-git.ps1`): secret name and content filter, 5 MB limit, push to `launcher-collect` only.
     - The Asztal (`Dashboard/shell/lib/git.js:189-252`): no secret filter, an anonymise check, a typed
       confirmation, and it pushes the branch itself (`main` with "main PUSH").

     Each lacks the other's guard.
  3. Server start logic exists in `vrg-ui.ps1:439-479`, in the Asztal and in the Kapu companion (overview, A).
- **Error handling:** fine inside the engines (exit codes, rejected refs, robocopy ≥ 8). At the UI level it is all
  or nothing: `$ErrorActionPreference = 'Stop'` plus no catch around `Act` means any throw ends the menu.
- **Security:**
  - Good: git is called with argument arrays; never `--force`; the push target is asserted (`vrg-git.ps1:98`);
    `GIT_TERMINAL_PROMPT=0`; the secret scan runs before `add -A`; the bare backup is never forced; a foreign
    `backup` remote is left alone.
  - Gaps:
    - no client-code check (02);
    - the name list lacks `*.jks`, `*.keystore`, `.token` and `anonymise.map.json` (all gitignored today, so this
      is defence in depth);
    - the content regex lacks Google API keys (`AIza…`) and service-account JSON (07);
    - restore path traversal (08).
  - `vrg-launch.cmd:29` sets QuickEdit=0 for **every** console window of the user, not only VRG's (10).
  - `%LOCALAPPDATA%\VRG\vrg-console-2.dll` is compiled once and then loaded on every start; only the user can write
    there, so the risk is low.
- **Performance:** the git re-scan per key press (09). Integrity re-hashes everything by design.
- **Tests:**
  - **Strong:** throwaway repos, a real key loop, "never moved main", and ".env never reached origin".
  - **Weak:**
    - the self-test has been red for 20 days and the red was accepted;
    - git-e2e depends on the console codepage;
    - the e2e suites are not in X;
    - nothing tests that one failing action leaves the menu alive.

---

## Actions (highest priority first)

### OBS-launcher-01  One failing action must not close the START / BACKUP menu
- Priority: P1 · Effort: S · Risk: low
- Where: `launcher/vrg-ui.ps1:776-798` (Act), `:541`, `:524`, `:810` (its callers); `:419` (Push-Location), `:527`, `:530`
  (Start-Process without try); `launcher/vrg-menu.json` ui block
- Problem: `$ErrorActionPreference = 'Stop'` applies, and nothing catches errors around `Act`. Any exception ends the
  script with exit 1: a cwd that has gone, an HTML with no associated program, a locked file during a BACKUP sync,
  `Set-Clipboard` failing. In WT the tab may simply close (unverified: depends on the profile's `closeOnExit`). The
  Founder loses the menu and the message. Reproduced: `launcher-crash-probe.ps1` → exit code 1 at `vrg-ui.ps1:419`.
- Plan:
  1. Rename `function Act($it)` to `function ActInner($it)`.
  2. Add a new `function Act($it) { try { ActInner $it } catch { if ($_.Exception.Message -eq 'test keys used up') { throw }; Crit (T $UI.actFailed @{ name = $it.name; err = $_.Exception.Message }) } }`.
     The rethrow keeps the `-Keys` harness exiting 1 when keys run out.
  3. Add `"actFailed": "Nem sikerült: {name} — {err}"` to the `ui` block of `vrg-menu.json`.
  4. In `RunSteps`, call `[Console]::CursorVisible = $false` in a `finally`, so a throw does not leave the cursor on.
  5. Copy `docs/night-review/observer/tools/launcher-crash-probe.ps1` to `launcher/test/crash-e2e.ps1`, keeping only
     part 2, with a Check that the exit code is 0 and the log contains "Nem siker" (ASCII part, as backup-e2e does).
- Done when: `powershell -NoProfile -ExecutionPolicy Bypass -File launcher/test/crash-e2e.ps1` prints Rendben (keys
  `NxQ` → exit 0), and `git-e2e.ps1` still reports "keys used up -> exit 1" as ok.
- Tag: NIGHT-OK

### OBS-launcher-02  START S must run the same client-code check as the Asztal before pushing
- Priority: P1 · Effort: M · Risk: medium (it can block the Founder's daily commit)
- Where: `launcher/vrg-git.ps1:112-130` (VgCommitPush); compare `Dashboard/shell/lib/git.js:98-104, 218-242`;
  `tools/anonymise.js` (`--check`, exit 1 = a code is present, exit 2 = no map); `Dashboard/shell/main.js:929-931`
  (where the map is found)
- Problem: the Asztal refuses to push a file that holds a client job code. START S, the door used by habit, pushes it
  to `origin/launcher-collect` unchecked. The repo is private, but the client-code rule (HUB-Q10) exists precisely so
  that the tracked tree can be shared with a colleague.
- Plan:
  1. In `VgCommitPush`, after the commit and before `VgPush`, list the unpushed files:
     `git log --name-only --pretty=format: --diff-filter=d HEAD --not --remotes=origin`, keeping only existing files.
     This mirrors `unpushedFiles`.
  2. If `tools/anonymise.js` exists in the repo, run `{node} tools/anonymise.js [--map <m>] --check <files>`.
     - `<m>` is the first existing file of `<repo>\tools\anonymise.map.json` and
       `{full}\Planner_VRG_U100\tools\anonymise.map.json`, as in `main.js:931`.
     - Pass the file list through a temp file if it is long (CLAUDE.md: never pipe strings into git or node from PS 5.1).
  3. Exit 1 → `$res.error = 'client'`, `$res.commitLog += first 5 lines`, no push. Exit 2 → per **Q-L1**.
  4. Add `ui.err.client`: "{name}: ügyfélkód van a változásokban, nem töltöm fel; a commit helyben megvan."
  5. Make the check injectable for tests (`$VgClientCheck` scriptblock, default = the node call). In
     `git-selftest.ps1`, add the cases: a check returning 1 → no push, error `client`; a check returning 0 → pushed.
- Done when: `git-selftest.ps1` passes with the new cases. On the main checkout, S on a commit that contains a known
  code stops with the new message, and `origin/launcher-collect` does not move.

### OBS-launcher-03  The launcher self-test is red: one dev label is cut, and X never reaches the git/backup tests
- Priority: P2 · Effort: S · Risk: low
- Where: `launcher/vrg-menu.json:350`; `launcher/vrg-catalog.json:196`; generated `docs/desktop/INVENTORY.md`,
  `CLASSIFICATION.md`, `inventory.json`, `classification.json`
- Problem: the dev column gives each item 23 columns. " F VRG Desktop .exe építése" needs 27, so it renders as
  "F VRG Desktop .exe ép…" (V, rendered). `selftest.ps1` has failed since 5765a956 (2026-11-10).
  `docs/desktop/LOG.md:820` noted the failure and moved on. START X runs check-start → selftest → git-selftest →
  backup-selftest and stops at the first red step, so the last two never run from X.
- Plan:
  1. Rename the menu item to `"Asztal .exe építése"` (19 visible characters; the Asztal is the Hungarian name of the
     VRG Desktop). Keep the key F.
  2. Change the catalog's `desktop-exe` hu title to `"VRG Asztal .exe építése"`.
  3. Run `node Dashboard/tools/inventory.js` and `node Dashboard/tools/classify.js`.
  4. Run `node tools/check-catalog.js`.
- Done when: `powershell -NoProfile -ExecutionPolicy Bypass -File launcher/test/selftest.ps1` ends with "Rendben.",
  and `check-catalog` is ok.
- Tag: NIGHT-OK

### OBS-launcher-04  git-e2e fails outside a UTF-8 console (the test misreads git's output, not the product)
- Priority: P2 · Effort: S · Risk: low
- Where: `launcher/test/git-e2e.ps1:9` (no output encoding), `:51` (the comparison)
- Problem: the test reads `git log --format=%s` under the console codepage (ibm850 here), so "fájl" comes back as
  mojibake and "commit message = default + edit" fails. The stored commit is correct
  (`launcher-commit-accent.ps1`: bytes `66 c3 a1 6a 6c`). From START X the console is already UTF-8, so the test
  passes there. Its result therefore depends on who runs it.
- Plan: after `$ErrorActionPreference = 'Stop'` add `[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false`.
  Check `backup-e2e.ps1`, `git-selftest.ps1` and `backup-selftest.ps1` for any other read of git output containing
  accents, and add the same line where one exists.
- Done when: from a plain Git Bash (`powershell.exe -NoProfile -ExecutionPolicy Bypass -File launcher/test/git-e2e.ps1`)
  it prints "Rendben: 11 / 11".
- Tag: NIGHT-OK

### OBS-launcher-05  Duplicate `ui.noBrowser`: "no browser at all" shows a literal {path} instead of the URL
- Priority: P2 · Effort: S · Risk: low
- Where: `launcher/vrg-menu.json:21` and `:23` (the same key twice; the second wins); `launcher/vrg-ui.ps1:467`
  (wants `{url}`), `:529` (wants `{path}`); `tools/check-start.js`
- Problem: when no browser opens a server page, the Founder should see "Nyisd meg kézzel: <url>". Instead they see
  "Ez a böngésző nincs telepítve: {path}". Verified by the probe.
- Plan:
  1. Rename the second key to `"browserMissing"` and use `$UI.browserMissing` at `vrg-ui.ps1:529`.
  2. In `check-start.js`, add a duplicate-key scan of `vrg-menu.json` and `vrg-catalog.json`: a small walker over the
     JSON text that keeps a key set per object depth (strings aware). Report "duplikált kulcs: ui.noBrowser" as an error.
- Done when: `launcher-crash-probe.ps1` part 1 prints a text that contains `{url}`. `node tools/check-start.js` on a
  copy with a duplicated key reports it (try it by hand once, then revert).
- Tag: NIGHT-OK

### OBS-launcher-06  BACKUP sync: one exception aborts the run with no log; keep going per repo and per folder
- Priority: P2 · Effort: S · Risk: low
- Where: `launcher/backup.ps1:153-172` (BkSync), `:138-152` (BkSyncFolder, `BkMove` at :147), `:65-68`;
  `vrg-ui.ps1:672-698` (SyncLines)
- Problem: `[IO.File]::Move` throws on a locked file. Avast and the indexer both lock files on this PC (CLAUDE.md
  traps). The sync then stops partway through: the folders after it are not synced, no `sync-*.json` is written, the
  manifest is stale, and without OBS-launcher-01 the menu closes. No data is lost (the files moved so far are in
  the archive), but the Founder cannot see what happened.
- Plan:
  1. In `BkSync`, wrap each `BkPushRepo` and each `BkSyncFolder` call in try/catch. On a catch, record
     `{ name; skipped = 'error'; error = $_.Exception.Message }` and set `$log.ok = $false`.
  2. In `BkSyncFolder`, if any `BkMove` throws, stop moving, do **not** run robocopy for that folder, and return
     `skipped = 'error'`.
  3. Add `ui.bkSkip.error`: "hiba, kihagyva: {err}". In `SyncLines`, use `T` with `err`.
  4. Always write the manifest and the log, using `finally`.
  5. In `backup-selftest.ps1`, add a case: change `full\A\one.txt`; hold
     `[IO.File]::Open(<dest one.txt>, 'Open', 'Read', 'None')`; run `BkSync`. Check that A is `error`, that B is
     synced, that the log was written, and that `dest\A\one.txt` is still there. Then dispose the handle.
- Done when: `backup-selftest.ps1` prints Rendben with the new case.
- Tag: NIGHT-OK

### OBS-launcher-07  Commit secret filter: add keystores, tokens, the anonymise map, Google keys
- Priority: P2 · Effort: S · Risk: low
- Where: `launcher/vrg-git.ps1:17-24`; `launcher/test/git-selftest.ps1`
- Problem: S runs `git add -A` on the whole repo, and only `.gitignore` stands between these files and GitHub:
  `*.jks` and `*.keystore` (the VRG Mobile signing key), `Hub/companion/.token`, `tools/anonymise.map.json` (it holds
  client codes) and a Google API key in a config file. The filter exists exactly for the day an ignore rule is
  missing.
- Plan:
  1. Add `'\.(jks|keystore)$'`, `'(^|/)\.token$'`, `'(^|/)anonymise\.map\.json$'` and `'(^|/)keystore\.properties$'` to
     `$VgSecretName`.
  2. Add `|AIza[0-9A-Za-z_-]{35}|"private_key"\s*:\s*"-----BEGIN` to `$VgSecretText`.
  3. Add git-selftest cases for `app/release.jks`, `x/.token`, `tools/anonymise.map.json`, and a text file containing a
     fake `AIza` + 35 characters.
- Done when: `git-selftest.ps1` prints Rendben with the new cases.
- Tag: NIGHT-OK

### OBS-launcher-08  Restore refuses a path that climbs out of the synced folders
- Priority: P3 · Effort: S · Risk: low
- Where: `launcher/backup.ps1:212-220` (BkWhere)
- Problem: typing `jobs\..\..\Planner_VRG_U100\x` in BACKUP 4 resolves to a target outside the synced folders.
  Restore then overwrites it there (saving a copy first). It is a typo trap, not an attack: only the Founder types here.
- Plan:
  1. In `BkWhere`, return `$null` when any segment of `rel` is `..` or `.`.
  2. Also return `$null` when `[IO.Path]::GetFullPath((Join-Path $c.full "$f\$rel"))` does not start with
     `(Join-Path $c.full $f) + '\'`.
  3. Add a backup-selftest check: `BkVersions 'A\..\..\x'` is `$null`.
- Done when: `backup-selftest.ps1` prints Rendben with the new check.
- Tag: NIGHT-OK

### OBS-launcher-09  Do not re-scan every repo on every key press
- Priority: P3 · Effort: S · Risk: low
- Where: `launcher/vrg-ui.ps1:800-811` (`States` at :803, run on every loop)
- Problem: each key on the main screen runs 4 git processes per repo, including `status -uall`, and that includes keys
  that do nothing. On a large dirty checkout this makes the menu feel slow (unverified: not timed on the main
  checkout; the Bash timing call was denied tonight).
- Plan:
  1. Keep `$st` and a timestamp.
  2. Recompute only after `Act` returns, after the exit guard, or when more than 5 s have passed.
  3. Pressing an unknown key → `continue` without a rescan.
- Done when: `git-e2e.ps1` stays green. Pressing an unmapped key 10 times in a row (with `-Keys`) takes under 1 s
  longer than pressing it once (measure with `Measure-Command`).

### OBS-launcher-10  QuickEdit off only for the VRG window, not for every console on the PC
- Priority: P3 · Effort: S · Risk: medium (the compiled helper changes; it can only be tried interactively)
- Where: `launcher/vrg-launch.cmd:29`; `launcher/vrg-ui.ps1:347-371` (VrgVt)
- Problem: `reg add HKCU\Console /v QuickEdit /d 0` turns off mouse selection in every cmd and PowerShell console the
  Founder opens from then on, VRG or not. The setting stays even if START is never used again.
- Plan:
  1. Remove the `reg add`.
  2. In VrgVt, add `QuickEditOff()`: `GetStdHandle(-10)`, then
     `SetConsoleMode(h, (m & ~0x40) | 0x80)` (ENABLE_EXTENDED_FLAGS).
  3. Rename the dll to `vrg-console-3.dll` so the new type is compiled.
  4. Call it after `[VrgVt]::On()`.
  5. Optional, if the Founder wants it (Q-L4): restore the key the old line changed.
- Done when: `selftest.ps1` stays green. After a START session, `reg query HKCU\Console /v QuickEdit` is unchanged.
  Clicking in the START console does not freeze key input (Founder checks this by hand).

### OBS-launcher-11  Stale and unaccented menu text
- Priority: P3 · Effort: S · Risk: low
- Where: `launcher/vrg-menu.json:270` (VRG Mobile note), `:319` (Kocka note); `launcher/vrg-ui.ps1:407` (window batch)
- Problem: the Mobile note says "Még nem futott valódi telefonon", but GO-MOBILE.md:54 lists live work packages
  tested on the phone. The Kocka note is the only unaccented Hungarian in the JSON. The window batch prints
  "Kesz." and "HIBA, a tovabbi lepesek elmaradtak."
- Plan:
  1. Set the Mobile note to: "Android app (VRG Mobile). APK: B építés, I telepítés; JDK 17 + Android SDK kell."
  2. Kocka note: "<név> (hálózat kell), utána a lapra húzható".
  3. Window batch: take `$UI.done` and `T $UI.failed` (the batch is UTF-8 with `chcp 65001` first, and the `title`
     line already prints accents). Escape `%`, as line 406 does.
- Done when: `selftest.ps1` is green. `grep -n "huzhato\|halozat\|futott valódi" launcher/vrg-menu.json` prints
  nothing. A window step (I P) shows "Kész." with an accent (Founder, by eye).
- Tag: NIGHT-OK (steps 1–2; step 3 only if it can be checked)

### OBS-launcher-12  Put the e2e suites into START X, and into the night's test hint
- Priority: P3 · Effort: S · Risk: low
- Where: `launcher/vrg-menu.json:373-377` (X Ellenőrzés); `tools/night/parts.json` (hint for part 04, if editable)
- Problem: `git-e2e.ps1`, `backup-e2e.ps1` and the new `crash-e2e.ps1` (01) are the only tests of the real key loop.
  Nothing runs them by routine.
- Plan:
  1. Append three powershell steps to X, in the same form as the existing ones. Put the e2e suites last: they take
     about 1 min.
  2. Add `node tools/check-catalog.js` to X after `check-start`.
- Done when: START X in the main checkout ends "Kész: Ellenőrzés", with all steps green (after 03 and 04).
- Tag: NIGHT-OK

### OBS-launcher-13  One commit policy for both doors
- Priority: P3 · Effort: M · Risk: medium
- Where: `launcher/vrg-git.ps1`; `Dashboard/shell/lib/git.js`
- Problem: the two flows guard differently. START has a secret filter and the 5 MB limit; the Asztal has the client-code
  check and the typed confirmation. A rule added to one door is missed by the other.
- Plan:
  1. Move the rules (secret name and content patterns, max bytes, client-code check, allowed push targets) into one
     JSON file, `launcher/commit-policy.json` with `{format:"vrg-commit-policy", version:1}`.
  2. Make both flows read it.
  3. Add a test on each side that loads the same fixture list and expects the same verdicts.
- Done when: both test suites pass against the shared policy, and a pattern added to the JSON blocks a file in both
  doors.

## Open decisions (A = recommended)

- **Q-L1** START S when the anonymise map is missing (exit 2): **A** refuse the push, as the Asztal does (fail closed;
  the message says to copy the map from the main checkout) · B warn and push.
- **Q-L2** BACKUP archive growth: **A** show its size in screens 2 and 3, and prune `archive\sync\*` older than 180
  days only from a new explicit menu item · B never prune.
- **Q-L3** Is START still "the front door"? **A** yes: change the catalog title to "START indító", and keep the Asztal
  as the graphical door · B the Asztal is the front door: rewrite the CLAUDE.md section "START is the front door".
- **Q-L4** QuickEdit: **A** per-window only (10) and leave the global key alone · B also restore the global key to on.

## What was not done

- Not tried interactively: WT vs console behaviour on a crash (`closeOnExit` of the VRG profile, outside the repo), the
  window-X greying, the real BACKUP against `H:\VRG\Backup`, the real push.
- Not timed: the per-key git rescan on the main checkout (a timing command was denied by the night's permissions).
- `check-start` cannot give a clean result from a worktree until OBS-overview-07 is done.
- New scratch probes (kept for QUALITY and the morning): `docs/night-review/observer/tools/launcher-crash-probe.ps1`,
  `docs/night-review/observer/tools/launcher-commit-accent.ps1`. Both work in `%TEMP%\VRG` and clean up after themselves.
