# 05 · tools — repo checks, builds, vendor fetch, CI

*Observer, night of 2026-11-30, part 05, attempt 1. Worktree `wt/night-observer`. Read-only review of `tools/`
(24 scripts, 3,726 lines, plus `hub-admin/`, `night/`, `prompts/`, `test/`), `vendor-manifest.json` (53 components),
`.github/workflows` (5 workflows), `.gitattributes` and `.gitignore`. Cross-cutting problems already in
`00-overview.md` are cited by id and not repeated: OBS-overview-05 (one freshness sweep), -07 (`{full}` is wrong in a
worktree, so check-start shows 74 false errors here), -09 (backup on the same disk), -13 (unregistered pages),
-14 (copies with no sync tool). START S skipping the client-code check is OBS-launcher-02.*

**(V)** = I verified it by reading the code or running something. **(unverified)** = inferred.
Probes written tonight (read-only, in `docs/night-review/observer/tools/`):
`tools-anon-check-probe.js`, `tools-manifest-audit.js`, `tools-generated-fresh.js`.

---

## Verdict

Mostly yes. The tools are small, single-purpose, dependency-free Node scripts with honest header comments, and most
of what they guard is green tonight:
- check-catalog, check-hub, events-sync, melyviz-sync and check-layer-letters all pass.
- `Mobile/catalogue/tools.json` and `vrg-vendor.html` are fresh.
- council-debate passes 11/11, the Hub suite (it covers hub-sign and build-hub) 36/36, workflow-seal 5/5, and the
  Stack tests that touch tools 14/14.

**The biggest risk is the client-code check, `tools/anonymise.js --check`.** It is the gate the Asztal runs before
every push, and it lets a client code through in three ways I reproduced:
- in mixed case (`Qzx77`);
- in a **file name** (only file contents are checked);
- in a UTF-16 file (what Windows PowerShell 5.1 writes with `>`).

The second biggest risk is quieter: three tools report success on a half-done job.
- `fetch-vendor --all` exits 0 when every download failed.
- `workflow-seal seal` will push an **empty** job pack to the phone if the jobs folder is missing.
- `hub-admin` "restores" a failed access-list change in the repo but not in the shared OneDrive copy.

Test coverage is the weak spot: the security boundary in `fetch-vendor` (the tar reader and the path guard), the
anonymiser, check-start and hub-admin have no tests, and CI runs none of the repo checks except
check-layer-letters.

## Scorecard

| | Score | Why |
|---|---|---|
| Usability | 3 | Every tool can be reached from START (V Vendor, X Ellenőrzés, M Kapu admin, E bootleg, J prompts). But console output switches between English and Hungarian, `fetch-vendor` prints accented text into a launcher console, and check-start is unusable from a worktree (overview-07). |
| Reliability | 3 | The checks and generators are sound and green. But three flows report success on a half-done job: the fetch exit code, the empty seal, and the OneDrive restore. One failed write during `fetch-vendor --all` stops the whole run and leaves that component half-deleted. |
| Code health | 4 | Zero dependencies, short files, good comments, function replacers, `safeJson`. Duplication: the repo/Full/VRG roots are computed in 9 places by 3 different rules; there are three fetchers (`fetch-vendor`, `CodeCity/tools/fetch-electron.js`, `Voice/screen/fetch-ocr.js`), and only the other two pin a digest; there are 4+ marker-copy sync tools. |
| Tests | 2 | The suites that exist are green (11 + 36 + 5 + 14). Nothing tests `untar`/`safeJoin`, `anonymise.js`, `check-start.js`, `bootleg.js` or `hub-admin`. CI (5 workflows) runs only `check-layer-letters` from tools. |
| Security | 3 | There is good work here: `safeJoin` against tar traversal, hub-admin bound to 127.0.0.1 with a per-run token, the signing key kept out of the repo and OneDrive, and the seal crypto is sound. Against that: the client-code gate can be bypassed three ways, hub-admin has no Host check (DNS rebinding), the npm "integrity check" trusts the registry's own answer, and the vendor lock is never committed. |

## Usage walk-through (what the Founder meets)

- **START V → L / D / Y / O** (`vrg-menu.json:329-337`, V).
  - L lists the components.
  - D runs `fetch-vendor --all` and then `--sync-page` in its own window. With no network, every component prints
    `HIBA — fetch failed`, the run ends with `Kész: 0/37`, and the **exit code is still 0**, so the step looks
    successful (`fetch-vendor.js:296-310`, V).
  - If a write fails halfway, for example on a path over 260 characters (a deep repo tarball under
    `H:\VRG\Full\Planner_VRG_U100\Vendor\`), the exception escapes `fetchOne`. The component has already been
    `rmSync`-ed (line 263), and the components after it are never fetched (V by reading; the >260 trigger is
    unverified).
- **START X Ellenőrzés** runs only `check-start` and three launcher self-tests (`vrg-menu.json:373-377`, V). CLAUDE.md
  asks for `check-catalog` after every registry change, but X does not run it. Nothing routinely runs `check-hub`,
  `events-sync --check`, `melyviz-sync --check` or `check-layer-letters` (CI runs that last one only for Stack paths).
- **START server M (Kapu admin, :8798)**: adding a person edits `Hub/data/access.json`, signs it, verifies it,
  rebuilds the Kapu, copies it to OneDrive and runs check-hub. A failure in the **last** step restores the repo file
  and rebuilds locally **without** `--onedrive` (`hub-admin/server.js:77-81`, V). The shared Kapu in OneDrive keeps
  the new, validly signed list, while the page says "Visszaállítva" (restored).
- **START E (Konnektóm-labor .cmd)** wraps a page into a self-extracting `.cmd` meant to be sent out. Nothing checks
  the page for client codes first (`bootleg.js`, V).
- **`workflow-seal seal`** (phone hand-off). If `Full\jobs` is missing, renamed, or `VRG_JOBS_DIR` is mistyped,
  `walk()` swallows the error (`workflow-seal.js:64-65`). The pack then has 0 jobs and is sealed and pushed to every
  trusted phone, so the phone's offline job list goes empty (V by reading; not run, because the real run pushes).
- **First run, empty data:** `fetch-vendor --list` on a clean checkout says `hiányzik` (missing) for everything and
  gives the right next command, which is fine. `hub-sign` without a key explains `--init`, also fine.
- **Language:** `fetch-vendor` and the check-* tools speak Hungarian (check-* in ASCII). `hub-sign`, `build-hub`,
  `anonymise`, `events-sync` and `workflow-seal` speak English, and hub-admin shows their raw output inside its
  Hungarian page. `fetch-vendor` prints accented Hungarian (`hiányzik`, `letölthető`, `ellenőrizve`) into a START
  console, which CLAUDE.md says must stay ASCII.
- **Docs vs code:**
  - CLAUDE.md says npm components' "sha512 integrity digest is checked before anything is extracted". It is, but
    against the digest the registry returns in the same session, not a pinned one (OBS-tools-06).
  - `.gitignore:15` and the `fetch-vendor.js` header say `Vendor/.lock.json` is "the reproducible part" and lets "a
    later run tell you whether upstream moved". The lock is ignored, and no code compares against it (OBS-tools-06).

## Actions

### OBS-tools-01  The client-code check lets codes through in mixed case, in file names and in UTF-16 files
- Priority: P1 · Effort: S · Risk: low (it makes a gate stricter; a false positive refuses a push, nothing is lost)
- Where: `tools/anonymise.js:57-71,104-113`; caller `Dashboard/shell/lib/git.js:97-104,218-242`; `Stack/lib/board.js:149`
- Problem: the probe `node docs/night-review/observer/tools/tools-anon-check-probe.js` (made-up code `QZX77`) gives:
  `upper` refused, `lower` refused, **`mixed` PASSES**, **`QZX77-notes.txt` with clean content PASSES**, **a UTF-16LE
  file PASSES**. Two more cases end in an exception: a missing file throws ENOENT and an empty `codes` list throws a
  TypeError. Both exit 1 with a stack trace, which happens to fail closed. A push from the Asztal therefore carries a
  client code in a file name such as `jobs-notes/QZX77_felmeres.md`, or in a file a PS 5.1 script wrote, without a
  warning.
- Plan:
  1. Build the code regex case-insensitively (`'gi'`) and look the match up by its lower-case form: keep
     `BY_FROM` keyed by `from.toLowerCase()`. In replacement (apply) mode, return `to` in lower case when the match is
     all lower case, and `to` as written otherwise. Keep the existing letter, digit and base64 boundary rules.
  2. In `--check`, test every argument's **path** too: `swap(f.split(path.sep).join('/'))[1]`, so a file name holding
     a code is a hit. Print `  file name holds a client code: <f>`.
  3. In `--check`, decode by BOM: `FF FE` means utf16le, `FE FF` means swap the bytes and then utf16le, otherwise utf8.
     Skip a file with a NUL byte and no BOM (binary), as the apply mode already does.
  4. In `--check`, a file that cannot be read prints `  cannot read: <f>` and counts as a hit (exit 1, still fail
     closed, no stack trace). An empty or missing `codes` list exits 2 with `map has no codes`.
  5. Escape each `from` before joining it into the regex (`replace(/[.*+?^${}()|[\]\\]/g, '\\$&')`).
  6. Add `tools/test/anonymise.test.js` (node:test). It writes a throwaway map and files under `os.tmpdir()`, as the
     probe does, and asserts exit codes: upper/lower/mixed/file-name/UTF-16 → 1, clean → 0, missing file → 1,
     empty map → 2. It also runs the dry-run mode on a temp git repo with one mixed-case hit and checks it is listed.
- Done when: `node --test tools/test/anonymise.test.js` passes; the observer probe prints `exit 1` for all five
  cases; the Dashboard suites that use it (`Dashboard/test/wp-31.test.js`, `wp-35a`, `wp-43`) and
  `node --test Stack/test/board.test.js` stay green.
- Tag: NIGHT-OK
- Follow-up, not tonight (P2, M): the Asztal checks the **working-tree** copy of each file named in the unpushed
  commits (`git.js:219-223`). A code added in one commit and removed in the next is still in the pushed history. Add
  `anonymise.js --check-range <rev-range>`, which scans `git log -p --format= <range>` added lines and the names it
  touches, and make the Asztal and START S (OBS-launcher-02) call it with `HEAD --not --remotes`.

### OBS-tools-02  `workflow-seal seal` pushes an empty job pack when the jobs folder is missing
- Priority: P1 · Effort: S · Risk: low
- Where: `tools/workflow-seal.js:59-66` (`jobsDir`, `walk` swallows errors), `:236-262` (`cmdSeal`)
- Problem: a missing or renamed `Full\jobs`, a wrong `VRG_JOBS_DIR`, or a `--jobs=` typo gives
  `readJobs() → []`. The pack's sha changes, so every trusted phone gets a fresh sealed file with **0 jobs** on
  `workflow-sealed`. On site the phone's Workflow Kit list is empty until someone re-seals from the PC. The PC data
  is intact, but the field copy is not.
- Plan:
  1. In `cmdSeal` (and `status`), if `!isDir(jobsDir())`, print `jobs folder not found: <path>` and exit 1.
  2. If `jobs.length === 0` and no `--allow-empty` flag is given, print `0 jobs found in <path>: refusing to seal an
     empty pack (use --allow-empty to clear the phones on purpose)` and exit 1.
  3. Add both cases to `Mobile/tests/workflow-seal.js`, which already drives `--keys=`/`--out=`, with an empty temp
     jobs dir and a non-existent one. Each must exit 1 and write nothing to `--out`. Add a third case where
     `--allow-empty` writes the file.
- Done when: `node Mobile/tests/workflow-seal.js` prints `workflow-seal: all ok` including the three new lines.
- Tag: NIGHT-OK

### OBS-tools-03  `fetch-vendor` reports success on failure, and one bad write aborts the run with a component half-deleted
- Priority: P2 · Effort: S · Risk: low
- Where: `tools/fetch-vendor.js:254-273` (rm before write), `:296-310` (no exit code), `:342-345`; START V → D
  (`launcher/vrg-menu.json:333-334`)
- Problem: `Kész: 0/37` exits 0, so START's step and any script that chains it believe it succeeded. An exception
  while writing aborts `fetchMany` after `rmSync(dest)`. The old working copy of that component is gone, the new one
  is partial, the lock is not updated, and the remaining components are skipped.
- Plan:
  1. `fetchMany`: wrap each `fetchOne` in try/catch (`HIBA — <message>`, counted as failed). After the loop, set
     `process.exitCode = 1` when `ok < wanted.length`.
  2. `fetchOne`: extract into `dest + '.part'` (remove any stale `.part` first). Only after every file is written,
     rename the old `dest` to `dest + '.old'`, rename `.part` to `dest`, and remove `.old`. On any error, remove
     `.part` and leave `dest` untouched.
  3. Fold the console output to ASCII (`hianyzik`, `letoltheto`, `Kesz`, `ellenorizve`), as the launcher rule asks.
     The generated `vrg-vendor.html` keeps its accents.
- Done when: `node tools/fetch-vendor.js no-such-slug` exits 1 (it already does). The new
  `tools/test/fetch-vendor.test.js` (OBS-tools-05) passes; it stubs `fetch` to reject and asserts exit code 1 and
  that a pre-existing `Vendor/<target>` stand-in in a temp `VENDOR` is still there. Output contains no byte > 0x7F
  (`node tools/fetch-vendor.js --list | node -e "process.stdin.on('data',d=>{if(/[^\x00-\x7f]/.test(d))process.exit(1)})"`
  exits 0).
- Tag: NIGHT-OK

### OBS-tools-04  hub-admin: a failed publish is undone in the repo but not in the shared OneDrive Kapu
- Priority: P2 · Effort: S · Risk: low
- Where: `tools/hub-admin/server.js:50-65` (`publish`), `:67-84` (`change`)
- Problem: the plan order is sign → verify → **build + copy to OneDrive** → check-hub. When check-hub fails, `change`
  writes the old `access.json` back and runs `build-hub.js` **without** `--onedrive`. The OneDrive Kapu, the one
  colleagues open, keeps the new, validly signed list: a person the page reports as "not added, restored" is in fact
  admitted there. Separately, a crash between `writeFileSync(ACCESS, unsigned)` (line 76) and the restore leaves the
  list unsigned, which contradicts the header's "never left unsigned".
- Plan:
  1. Reorder `publish`: sign → verify → `build-hub.js` (local only) → `check-hub.js` → and only then
     `build-hub.js --onedrive <od>` when `od` is set.
  2. In `change`, on failure, restore and rebuild with the same `--onedrive <od>` args when the OneDrive step had
     already run, so both copies go back.
  3. Before writing, copy the current file to `access.json.before`, and delete it after success or after the
     restore. At server start, if `access.json.before` exists, restore it, rebuild, and log
     `elozo lista visszaallitva (megszakadt valtoztatas)` (previous list restored after an interrupted change).
  4. Export `publish`/`change` (wrap the server start in `require.main === module`) and add
     `tools/test/hub-admin.test.js`. It runs against a temp copy: point `ACCESS` and the OneDrive dir at temp folders
     through env overrides (`VRG_HUB_ACCESS`, `VRG_HUB_CHECK`), use a check step that fails, and assert that the
     OneDrive `vrg-kapu.html` equals the one from before the change.
- Done when: `node --test tools/test/hub-admin.test.js` passes; `node Hub/test/run.js` stays 36/36; `node tools/check-hub.js` ok.
- Tag: NIGHT-OK

### OBS-tools-05  Test the security boundary: `untar` and `safeJoin` in fetch-vendor
- Priority: P2 · Effort: S · Risk: low
- Where: `tools/fetch-vendor.js:43-107,339-345`; new `tools/test/fetch-vendor.test.js`
- Problem: the code that stops a hostile tarball from writing outside `Vendor/` is careful, but no test covers it, and
  the file runs its CLI on `require`, so a test cannot import it. One refactor away from a regression nobody sees.
- Plan:
  1. Wrap the entry block (lines 339-345) in `if (require.main === module) { … }` and
     `module.exports = { untar, safeJoin, integrityOk, stripTopDir }`. Make `MANIFEST`/`VENDOR` overridable by
     `VRG_VENDOR_DIR` for the tests.
  2. Write the test. It builds tar buffers in memory (512-byte headers with checksum) and asserts:
     - `safeJoin(base, x)` is `null` for `../x`, `a/../../x`, `/etc/x`, `C:/x`, `a\..\..\x`, `''` and `'a\0b'`;
     - `safeJoin` accepts `a/b.js`;
     - `untar` reads a GNU `L` long name, skips the pax `x`/`g` records and skips a symlink (type `2`) entry;
     - `integrityOk` returns true, false or null as appropriate.
- Done when: `node --test tools/test/` passes (council-debate 11 plus the new cases), and `node tools/fetch-vendor.js
  --list` behaves as before.
- Tag: NIGHT-OK

### OBS-tools-06  Make the vendor pin real: a committed lock and a pinned digest
- Priority: P2 · Effort: M · Risk: medium (it needs one network fetch to fill in the digests)
- Where: `.gitignore:16-17`; `tools/fetch-vendor.js:16-18,170-187,279-287`; `vendor-manifest.json`; CLAUDE.md
  "Vendored third-party code"
- Problem (V):
  - `git check-ignore -v --no-index Vendor/.lock.json` → `.gitignore:16:Vendor/`. Git cannot re-include a file under
    an excluded directory, so `!Vendor/.lock.json` does nothing, and the lock has never been committed (`git ls-files
    Vendor` is empty). So the "reproducible part" exists on one PC only.
  - For npm, the integrity compared is the one the registry returns in the same session. `npmIntegrity` exists in
    the manifest for `electron` only, and `fetch-vendor.js` never reads it (only `CodeCity/tools/fetch-electron.js`
    does).
  - Nothing compares a re-fetch with the lock, so a moved tag goes unnoticed.
  - 7 of the 37 fetchable components follow a branch (`inkscape-electric-symbols`, `tesseract-js`,
    `homerougheditor`, `fflate`, `idb-keyval`, `excalidraw`, `diagram-design`), and 2 have no licence
    (`idb-keyval` NOASSERTION, `diagram-design` null). Source: `node docs/night-review/observer/tools/tools-manifest-audit.js`.
- Plan:
  1. Decision Q-tools-01: commit the lock or not. Recommended: yes, as `vendor-lock.json` at the repo root, opening
     with `{ "format": "vrg-vendor-lock", "version": 1 }`. Its reader refuses any other format (the CLAUDE.md rule).
     Drop `fetched` dates from it so a re-fetch of the same thing leaves no diff.
  2. For npm components, store `npmIntegrity` in the manifest. When it is present, the registry's digest **and** the
     tarball's must both equal it, otherwise refuse. `--pin <slug>` writes it after a first fetch.
  3. For GitHub tags, read the commit sha from the tarball's pax global header (`g` record, `comment=<sha>`, which
     `git archive` writes) instead of the rate-limited API. Compare it with the lock and print
     `FIGYELEM: a <tag> cimke mas commitra mutat, mint a lockban` (warning: the tag now points at a different commit
     than the lock) and refuse without `--accept-move`.
  4. Pin the 7 branch components to tags, or mark them `"adapt": false` with a note. Add a manifest check (in
     `fetch-vendor --check-manifest`) that a `fetch` component with a branch ref and no `"adapt": false` is an error.
  5. Fix the `.gitignore` comment and the CLAUDE.md sentence so they describe what is actually checked.
- Done when: `vendor-lock.json` is tracked; `node tools/fetch-vendor.js --check-manifest` exits 0; a test (extend
  OBS-tools-05) feeds a tarball whose digest differs from a pinned `npmIntegrity` and sees a refusal.

### OBS-tools-07  Freshness and registry checks nobody runs: give each generator a `--check` and gather them
- Priority: P2 · Effort: S · Risk: low
- Where: `tools/build-mobile-tools.js` (no `--check`), `tools/fetch-vendor.js:315-335` (`--sync-page`, no check);
  START X `launcher/vrg-menu.json:373-377`; OBS-overview-05's `tools/check-fresh.js`
- Problem: two generators can only write. START X runs check-start but not check-catalog, which CLAUDE.md requires
  after every registry change. `check-hub`, `events-sync --check`, `melyviz-sync --check` and `check-layer-letters`
  exist and pass, but run only when someone remembers them. (All were fresh tonight, through the probe
  `tools-generated-fresh.js`.)
- Plan:
  1. `build-mobile-tools.js --check`: build the JSON in memory, compare it with the file, and print
     `ok`/`STALE Mobile/catalogue/tools.json — fix: node tools/build-mobile-tools.js`, exit 1 if stale.
  2. `fetch-vendor.js --check-page`: the same for the `__COMPONENTS__` block of `vrg-vendor.html`.
  3. When OBS-overview-05 builds `tools/check-fresh.js`, put these in its list too: `check-catalog`, `check-hub`,
     `events-sync --check`, `melyviz-sync --check`, `check-layer-letters`, `build-mobile-tools --check`,
     `fetch-vendor --check-page`. If check-fresh does not exist yet, steps 1-2 stand alone.
- Done when: `node tools/build-mobile-tools.js --check` and `node tools/fetch-vendor.js --check-page` exit 0 now, and
  exit 1 after a one-character edit to the generated file (revert afterwards).
- Tag: NIGHT-OK (steps 1-2; step 3 rides on OBS-overview-05)

### OBS-tools-08  One way to find the roots (repo, Full, VRG, `_admin`) instead of nine
- Priority: P2 · Effort: M · Risk: medium (it touches 9 scripts that write outside the repo)
- Where: `tools/check-start.js:88,159`, `bootleg.js:55`, `brief-state.js:22-23`, `council-gate.js:25`,
  `standin.js:26`, `vrg-ctx.js:26`, `workflow-seal.js:38`, `hub-sign.js:36` and `hub-admin/server.js:33`
  (hard-coded `H:\VRG\Full\_admin`); `launcher/menu.js:20`, `launcher/vrg-ui.ps1:27` (overview-07)
- Problem: three rules live side by side: `dirname(REPO)`, hard-coded `H:\VRG\Full`, and an env override in two of
  them only.
  - From a worktree, the first rule points at `.claude\worktrees`: `bootleg` writes to `.claude\worktrees\_handoff`
    and `brief-state` finds no Kit and no jobs.
  - The hard-coded rule breaks on the OTG build, where the drive letter is different.
- Plan:
  1. Add `tools/lib/roots.js` exporting `{ REPO, MAIN, FULL, VRG, ADMIN }`.
     - `MAIN` is the main checkout: `dirname(git rev-parse --git-common-dir)` when that resolves outside `REPO`.
     - `FULL` is `VRG_FULL` if set, else `dirname(MAIN)`.
     - `VRG` is `dirname(FULL)`; `ADMIN` is `FULL/_admin`.
  2. Replace the nine sites. `hub-sign --key` and the hub-admin config default to `ADMIN/...`.
  3. Implement OBS-overview-07 step 1 on top of it, so check-start uses the same module.
  4. Add a node:test that runs `roots.js` in a temp `git worktree add` of a temp repo and checks that `FULL` is the
     main checkout's parent.
- Done when: the new test passes; from this worktree, `node tools/check-start.js` no longer reports `{full}` or `{vrg}`
  paths under `.claude`; `node tools/hub-sign.js --verify` still prints `signature ok`.

### OBS-tools-09  hub-admin: refuse requests whose Host is not localhost (DNS rebinding)
- Priority: P2 · Effort: S · Risk: low
- Where: `tools/hub-admin/server.js:146-152`
- Problem: the server binds 127.0.0.1 and requires a per-run token on POST, but it serves the **page with the token
  embedded** and `/api/state` (names, e-mails, GitHub logins) to any GET, whatever the `Host` header says. While the
  admin runs, a hostile web page that rebinds its domain to 127.0.0.1 becomes same-origin. It can then read the token
  and call `/api/add` or `/api/remove`, which sign with the owner's key. The window is narrow (the server runs only
  while the Founder edits the list), so this is P2, not P1. (Rebinding works in principle; not tried.)
- Plan:
  1. First line of the handler: if `req.headers.host` is not exactly `127.0.0.1:8798` or `localhost:8798`, reply 421
     `{ error: 'rossz Host' }` (wrong Host).
  2. For POSTs, also refuse an `Origin` header that is present but is not `http://127.0.0.1:8798` or
     `http://localhost:8798`.
  3. Test (in the file from OBS-tools-04): a GET `/` with `Host: evil.example:8798` gets 421; a normal GET gets 200.
- Done when: the test passes. `curl -s -o NUL -w "%{http_code}" -H "Host: evil.example" http://127.0.0.1:8798/`
  prints 421 while the admin runs.
- Tag: NIGHT-OK

### OBS-tools-10  CI runs none of the repo checks
- Priority: P2 · Effort: S · Risk: low (it can only add a red mark on GitHub)
- Where: `.github/workflows/` (5 workflows: Mobile ×4 and Stack; only `stack.yml:29` runs a tools script)
- Problem: a push that breaks the catalog, the Kapu signature, a marker copy or the tools' own tests is caught only
  if someone runs the check by hand on H:.
- Plan:
  1. Add `.github/workflows/tools.yml`: on push/PR with paths `tools/**`, `launcher/*.json`, `Hub/**`, `shared/**`,
     `vendor-manifest.json`, `vrg-vendor.html` and the workflow itself; Node 24; `contents: read`. Steps:
     - `node --test tools/test/`
     - `node tools/check-catalog.js`
     - `node tools/check-hub.js`
     - `node tools/events-sync.js --check`
     - `node tools/melyviz-sync.js --check`
     - the two `--check`s from OBS-tools-07

     Leave check-start out: its Windows paths and `{full}` cannot resolve on Linux.
  2. Run each step once locally first under Git Bash with forward slashes. Anything that assumes `\` gets a
     `path.join` fix or stays out with a comment.
- Done when: the workflow is green on its first push (needs a push: a later session).

### OBS-tools-11  Mobile web is published to GitHub Pages without a client-code or secret scan
- Priority: P2 · Effort: M · Risk: medium
- Where: `.github/workflows/mobile-web.yml:40-61`
- Problem: the deploy copies all of `Mobile/web/` to Pages. Pages from a private repo are public on non-Enterprise
  plans (unverified for this account). Nothing between the commit and the public site looks for a client code, an
  e-mail or a token. The anonymiser map is gitignored, so CI cannot use it as it stands.
- Plan:
  1. Decision Q-tools-02: put the client codes into a repo secret (`ANON_CODES`, one per line), or accept the risk.
  2. If yes: a step before `upload-pages-artifact` writes the secret into a temp map and runs
     `node tools/anonymise.js --map "$RUNNER_TEMP/map.json" --check $(find _site -type f)` (after OBS-tools-01 it
     checks file names too). Follow it with `node tools/anon-check.js --a` over the HTML/JS for e-mails and tokens,
     and fail the deploy on a hit.
- Done when: a test branch with a planted made-up code in `Mobile/web/` fails the deploy job.

### OBS-tools-12  `.gitignore` covers too few secret file types at the root
- Priority: P3 · Effort: S · Risk: low
- Where: `.gitignore:1-8`
- Problem (V, `git check-ignore -v --no-index`): `secrets.p12`, `x.keystore`, `credentials.json`,
  `oauth-clients.json`, `id_ed25519` and `Mobile/key.properties` are **not** ignored at the root. Only
  `.credentials.json`, `*.key`, `*.pem`, `*.jks` and `.env*` are. `Mobile/android/.gitignore` covers `*.keystore` for
  its own tree only. The Asztal's secret filter (`appscheme.js:18`) already knows several of these names; `.gitignore`
  should agree with it.
- Plan: append to the first block `*.p12`, `*.pfx`, `*.keystore`, `credentials*.json`, `oauth-clients.json`,
  `id_rsa*`, `id_ed25519*`, `key.properties`, `*.token`, `.token`, `secrets.bin`. Then run
  `git ls-files -ci --exclude-standard`. It must print nothing; if it lists a tracked file, remove that pattern and
  note why.
- Done when: `git check-ignore --no-index secrets.p12 x.keystore credentials.json oauth-clients.json id_ed25519
  Mobile/key.properties` prints all six, and `git ls-files -ci --exclude-standard` prints nothing.
- Tag: NIGHT-OK

### OBS-tools-13  bootleg: check the page before it leaves the house
- Priority: P3 · Effort: S · Risk: low
- Where: `tools/bootleg.js:50-61`; START dev E (`vrg-menu.json:263`)
- Problem: the `.cmd` is made to be e-mailed or downloaded by others, but the page inside is never checked for a
  client code or personal data.
- Plan: before writing, run `anonymise.js --check <src>`, using `--map` with the main checkout's map when the local one
  is missing (the Asztal's fallback, `Dashboard/shell/main.js:931`), and `anon-check.js --a <src>`. On a hit, refuse
  unless `--no-check` is given, and print which rule hit. Use `roots.js` (OBS-tools-08) for the default `_handoff` path.
- Done when: bootleg on a temp page holding a made-up mapped code refuses, and on the Konnektóm-labor page succeeds
  as today.

### OBS-tools-14  Small notes (no work tonight)
- Priority: P3
  - `workflow-seal.js:146` uses the raw ECDH secret as the AES-GCM key, with no HKDF. Each seal uses a fresh ephemeral
    key, so this is acceptable, but changing it later means changing both sides (`kit-core` Workflow.open). Record it
    in the format's doc and fix it only together with a `vrg-wk-sealed` v2.
  - `mobile-release.yml` gives `contents: write` and the signing secrets to a third-party action
    (`gradle/actions/setup-gradle@v4`) pinned by tag. Pin it by commit sha.
  - `check-catalog.js:52` swallows a broken `docs/desktop/inventory.json` silently; it should print one line.
  - `check-start.js` scans only 7 folders for unregistered pages (`TOOL_GLOBS`); see OBS-overview-13.
  - Three fetchers keep three integrity practices: `fetch-ocr.js` checks a pinned sha256 while streaming to `.part`,
    `fetch-electron.js` checks a pinned sha512, and `fetch-vendor.js` checks neither. After OBS-tools-06 they could
    share one `tools/lib/fetch-pinned.js`.

## Open decisions for the Founder

- **Q-tools-01** Should the vendor lock be committed (as `vendor-lock.json` with a format header), so every machine
  and every later session can prove which upstream code was fetched? Recommended: yes.
- **Q-tools-02** Should the client codes go into a GitHub secret so that the public Pages deploy (and later CI) can
  refuse a leak? Otherwise the only guard stays on this PC.

## Test results tonight

| Command | Result |
|---|---|
| `node tools/check-start.js` | exit 1, false errors only: every `{full}`/`{vrg}` path resolves under `.claude\` in a worktree (overview-07) |
| `node tools/check-catalog.js` | ok: 123 items; 1 unknown feature, 3 inventory rows missing (notes, not errors) |
| `node tools/check-hub.js` | ok (build `84b4acbbdace`, signature valid, 2 people) |
| `node tools/test/council-debate.test.js` | 11/11 |
| `node tools/melyviz-sync.js --check` / `node tools/events-sync.js --check` | all ok |
| `node tools/check-layer-letters.js` | ok |
| `node Hub/test/run.js` | 36/36 |
| `node Mobile/tests/workflow-seal.js` | all ok (5) |
| `node --test Stack/test/people.test.js look.test.js probe.test.js` | 14/14 |
| `tools-generated-fresh.js` (observer probe) | `Mobile/catalogue/tools.json` fresh, `vrg-vendor.html` fresh |
| `tools-anon-check-probe.js` (observer probe) | mixed case, file name and UTF-16 **pass the gate** |
