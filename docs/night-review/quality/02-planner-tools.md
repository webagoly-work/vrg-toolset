# Night review · part 02 · planner-tools (Planner tools, tests, client preview, scripts)

Scope: `Planner/projects/varler-planner/tools` (the phone relay and its modules, `serve.js`, the `baseline/` engine CLI,
`manifest.js`, CLA one-offs), `…/tests`, `Planner/projects/client-preview`, `Planner/scripts`, `Planner/START.cmd`,
`Planner/snapshot.cmd`, `Planner/sort-files.cmd`. Attempt 1. Observer plan present (`parts/02-planner-tools.md`).

## Summary

The live tools (relay, baseline engine, client-preview builder, test runner) were sound in design. They had sharp edges
in failure paths, and the pendrive-era scripts had stale hints. Ten commits fix every `NIGHT-OK` observer item in scope
(02, 03, 05, 06, 07 steps 1–2, 08 steps 1–2, 09 step 1, 10 step 1) and OBS-overview-01 steps 1–2, plus two broken tests found on the way. Each change is covered:

- the Planner suite: 3965 → 4039 assertions, 119 → 122 suites, golden 70/70 byte-identical;
- the relay's own `Mobile/tests/relay-*.js` suites, re-run after the relay changes;
- the smoke tests, run by hand.

Confidence: high. No `src/` or `dist/` change, so the Planner itself is byte-identical.

## Fixed

| sha | where | problem | fix | verified |
|---|---|---|---|---|
| `994ef585` | `tests/run.js:8-23`, `GO-PLANNER.md:19` | **Problem:** the runner tested whatever `dist/` held. START P→T / `npm test` came back green after a `src/` edit without testing it. The Planner CLAUDE.md promises "build + run". | **Fix:** the runner builds first (`spawnSync build.js`). A failed build prints `BUILD FAILED — nothing tested` and exits 1. `--no-build` or `PLANNER=<file>` skips the build. GO-PLANNER's "the runner does not build" is updated (a call-site doc). | **Verified:** both modes run; the build line prints first; the suite is green; `git status` stays clean (the build is identical). |
| `fed5451f` | `tools/serve.js` (whole handler) | **Problem:** `decodeURIComponent` on `GET /%` threw inside the listener and ended :8131. The `startsWith(ROOT)` guard let a same-prefix sibling (`../Planner_VRG_U100-mirror/…`) through. `.git`, `.claude`, token dot-files, `Planner/home`, `Planner/data` and `Vendor` were all served. | **Fix:** a pure `resolveUrl()`: malformed URL or NUL → 400; any dot-segment (covers `..`) or `node_modules` → 403; the private trees → 403 in any case; root check against `ROOT + sep`. The listener starts only under `require.main`, so START O1 runs the file unchanged. Still binds every interface (Q-01, see below). | **Verified:** new `tests/spec-113-serve-guard.js`, 18 cases. |
| `a2fed16d` | `tools/phone-relay-server.js` (`safeHttp`, `onMessage`, upgrade, upload `.catch`, `unhandledRejection` log); `tools/relay-board.js:152-160,219-221`; `tools/relay-pair.js:91-97`; `tools/relay-claude.js:129`; new `tools/relay-state.js` | **Problem 1:** a sync `fs` throw in any request, WS message or upgrade handler ended the relay mid-session. The upload promise had no `.catch`, and `mkdirSync` inside its executor rejected it, so an unwritable board killed the relay. **Problem 2:** a corrupt `board.json` or `relay-paired.json` was read as empty, and the next save overwrote it: every pairing gone, and the PC got a new id. A `null` document crashed start-up. `relay-claude.json` was written non-atomically. | **Fix 1:** handler nets log one ASCII line and answer 500 (HTTP) or drop the one message (WS); the process stays up. `uncaughtException` is deliberately not trapped. **Fix 2:** a shared `readState`/`writeState`. Missing = first run. Corrupt = renamed to `<name>.corrupt-<stamp>` and logged. Other read errors are thrown, never "start empty and overwrite". All three state files are written via `.tmp` + rename. | **Verified:** new `tests/spec-114-relay-state.js` (14). `Mobile/tests/relay-board` 66, `relay-pair` ok, `relay-claude` 41, `relay-files` 44, `relay-notify` 44, `relay-launch` 35, `relay-screen` 56: all as baseline. |
| `538aafd8` | `tools/manifest.js:23-38,88-91`; `.gitignore`; `docs/MANIFEST.md` untracked | **Problem:** with no argument, `findRoot` walked up from the cwd to the first `START.cmd`. From the repo root that is `H:\VRG\START.cmd`, so it walked the whole work drive, the backup and the OneDrive share, hashing every file. Through START P→M it listed `Planner/data` (browser profile) and `Planner/home` (Claude config) into the tracked `docs/MANIFEST.md`. The committed copy was generated in `H:\VRG\Backup\code\…-mirror`. | **Fix:** the default root is the script's own Planner folder. The top-level `data`, `home`, `apps` and `tmp` show by name only ("privát, kihagyva"). A root under `\Backup\` exits 2. The snapshot is untracked and ignored (it stays a paste-into-chat file). | **Verified:** a default run on the worktree; a throwaway tree with `home/claude/history.jsonl` (hidden) and `src/home/ok.txt` (listed); a `Backup` root exits 2. |
| `05a166bb` | `tools/baseline/run.js:12-14`, `to-planner.js:22-24`, `debug-prep.js:4-9`, `cla.v2.js:12`; new `tools/baseline/cli-config.js` | **Problem:** any plan run without a config silently got the CLA client's edits, worktops, zones and socket plan. The output looked plausible. A bare `{v:1}` file crashed with a TypeError. | **Fix:** `cla.config.js` is the default only when the file or project name says CLA; other plans must name a config (exit 2 with a Hungarian message). A non-plan input exits 2. `cla.v2.js` passes the CLA config explicitly. I chose this conservative variant over the observer's `empty.config.js`, because an empty config's behaviour inside `plan()` is unverified. Not bundled into the Planner (build takes only the 5 pure modules). | **Verified:** `{v:1}` → exit 2; the Gyakorló flat without a config → exit 2; `debug-prep`/`to-planner` on `CLA-teszt_v2` print `config: …cla.config.js` and run; `spec-98-wf-engine` 36/36. `run.js` on CLA was not run end to end: it renders PNGs through headless Chrome (no browsers tonight). |
| `634eb425` | `scripts/test.cmd:9-21`, `scripts/planner.cmd:9,19-23`, `scripts/chrome.cmd:40` | **Problem:** `test.cmd` read `%yn%` inside the `( )` block that asked for it, so it was always empty: it could never install. `planner.cmd`/`chrome.cmd` sent the user to "START.cmd → 2", now the panel calculator. `timeout /t` errors when stdin is redirected. Typo "bongesziben". | **Fix:** the question moved out of the block (`goto :run`); the hints now say `START -> P -> B`; `ping -n 4`; typo fixed. | **Verified:** `file` reports CRLF + ASCII for every script. The install path was checked by reading only (an interactive prompt). |
| `3d827ce6` | `tools/relay-files.js:42-44` | **Problem:** the phone's file browser hid `.pem`/`.key`/dot-files, but not `*.token`, `token.txt`, KeePass `*.kdbx`, `*.keystore`/`*.jks` (APK signing), `*.ppk`, or `id_ecdsa`/`id_dsa` keys. | **Fix:** the pattern is extended. All earlier matches are kept (`id_rsa_old` is still hidden). | **Verified:** new `tests/spec-115-relay-files-names.js`, 42 names (29 hidden, 11 shown, non-strings); `Mobile/tests/relay-files.js` 44. |
| `41a73abe` | `client-preview/build.js:17-31,74-77`, `src/20-model.js:5-17`, `src/90-boot.js:89` | **Problem:** all three model readers checked `kind` only, so a future `v:2` model would be half-read (the `{format, version}` rule). `build.js` checked the model only after loading `Vendor/three`. | **Fix:** one rule, `kind === 'vrg-client-preview'` and an integer `v` in 1..1, in `isPreviewModel()` (page) and `readModel()` (build). The model is validated first. The drop path shows the existing "Ez nem előnézeti modell" text (no UI change). | **Verified:** `v:2` → "unknown model version v2", exit 1; a foreign `kind` → refused; `v:1` passes on to the (missing here) `Vendor/three` check; `node --check` on both modules; spec-55 green in the full run. |
| `a40509db` | `tests/control-bridge-smoke.js:22-25` | **Problem:** it read `07a-link.js` from the cwd and threw ENOENT unless started from `src/`. | **Fix:** reads from `__dirname/../src`. | **Verified:** 8/8. |
| `1b75cd5c` | `Mobile/tests/relay-sys.js:31-33,46` (the relay's test; outside the part's paths) | **Problem:** asserted `workRoot('/home/user/x') === '/'`. On Windows, where the relay runs, `path.resolve` puts that on the current drive, so the test failed 2/22 at baseline. The code is right. | **Fix:** the test uses each platform's own paths. | **Verified:** 22/22. |

## Observer items

- **Done:**
  - OBS-planner-tools-02 (`994ef585`): the runner builds instead of only warning. This is more robust than an mtime check, which a fresh checkout would trip (git writes `dist/` before `src/`).
  - -03 (`fed5451f`, `a2fed16d`).
  - -05 (`538aafd8`): also fixes the default root climbing to `H:\VRG`, which the observer did not list.
  - -06 (`05a166bb`): done in a variant, see Fixed.
  - -07 steps 1–2 (`634eb425`).
  - -08 steps 1–2 (`a2fed16d`).
  - -09 step 1 (`41a73abe`).
  - -10 step 1 (`3d827ce6`).
  - OBS-overview-01 steps 1–2 (`fed5451f`).
- **Test-location deviation:** the observer suggested new relay cases in `Mobile/tests/relay-robust.js`. I put the
  module-level checks in the Planner suite instead (spec-113/114/115). They need no port or spawned server, so START
  P→T runs them every time.
- **Skipped (not tagged, they need a decision):**
  - -01 (Q-T1, the open control channel);
  - -04 (Q-T2, the proxy port list);
  - -07 step 3 (Q-T3);
  - -08 step 3 (pid reuse before `taskkill`): M effort, and a wrong check could leave a real Claude running;
  - -09 steps 2–3 (Q-T4, plus a new START key);
  - -10 step 2 (Q-T5);
  - -11 (Q-T6), -12 (Q-T7), -13 (moves files and registry entries).
- **Disputed:** none. One correction to -06 step 2: `cla.v2.js` also reaches `run.js` (through `process.argv`), so it
  had to pass the config explicitly. It does now.

## Proposed (not done)

1. **Wire the smoke tests into `tests/run.js`.**
   - Problem: `backup`, `control-bridge`, `link`, `linkpanel`, `notes`, `phone-proto` and `qr-menu` all pass, but nothing runs them. `qr-net-smoke.js` fails ("has is not a function"): it tests a `05f-qr.js` with `qrNetHas`/`qrUseAddress` that `src/` does not have. This is the same lost-05f question as part 01's Proposed 1.
   - Suggestion: once the 05f question is settled, make `run.js` also spawn `*-smoke.js`, counting a final `N/N passed` as success.
   - Risk: low. Effort: S.
2. **`Mobile/catalogue/ports.json` is stale against `launcher/vrg-menu.json`.**
   - `Mobile/tests/relay-ports.js` fails 1/103 at baseline and after.
   - Suggestion: run `node Mobile/catalogue/ports-gen.js` in the main checkout, then commit. Not done here: it is outside the part and a generated catalogue.
   - Effort: S.
3. **Relay: write failures after a mutation.**
   - Where: `relay-board.js` `remove()`, `save()` after `db.entries` changed.
   - Problem: if `save()` throws, the request now gets a 500 and the relay lives, but memory and disk disagree until the next successful save.
   - Suggestion: save a copy first, then swap `db`.
   - Effort: S. Risk: low.
4. **One static server.** `serve.js` is now guarded, but about 40 hand-copied `createServer` static servers exist repo-wide (observer). `serve.js`'s `resolveUrl` + `spec-113` are a ready base for a shared `shared/static-serve.js`. Effort: M.
5. **`make-preload.js:67`** escapes `</script` in the baked JSON but not `<!--`. Only a plan containing `<!--<script` could break it. Use `.replace(/</g,'\\u003c')`, as client-preview `build.js` does. Effort: S. The output (`dist/varler_planner_CLA.html`) is tracked, so rebuild it.
6. **Legacy `Planner/sort-files.cmd`** copies over tracked files with no backup (observer -07). Retire it with Q-T3.

## Needs the Founder

- **Q-01 / Q-T1 / Q-T2 (from the observer):** bind `serve.js` to 127.0.0.1? Close the unpaired relay control channel? Which ports may the phone proxy reach? These are the two P1 security items not done tonight.
- **`docs/MANIFEST.md` is now untracked.** Merging this branch deletes the file in the main checkout's working tree. It is regenerable with START P→M and then stays local. Say if it should stay tracked instead (then the `data/`/`home/` exclusion alone already makes it safe).
- **Baseline CLI on non-CLA plans** now needs an explicit config. Is the observer's `empty.config.js` (defaults only) wanted as the default instead? That needs a check of what `plan()` does with no answers.
- **The lost `05f-qr.js`** (part 01): decides whether `qr-net-smoke.js` describes the intended code.

## Tests

- **Commands:**
  - `node Planner/projects/varler-planner/tests/run.js` (now builds first);
  - the smoke tests one by one: `node Planner/projects/varler-planner/tests/<name>-smoke.js`;
  - the relay: `node Mobile/tests/relay-{board,pair,claude,files,notify,launch,screen,ports,sys,phone-link}.js`. These spawn a throwaway relay on a test port with temp state files.
- **Baseline:**
  - Planner: 3965 assertions across 119 suites, all green; golden 70/70 byte-identical.
  - Smoke tests: backup 35/35, link 22/22, linkpanel 27/27, notes 41/41, phone-proto 39/39, qr-menu 16/16. control-bridge: ENOENT. qr-net: TypeError.
  - Relay: board 66, pair ok, claude 41, files 44, notify 44, launch 35, screen 56, phone-link 24. ports: 1 of 103 FAILED. sys: 2 of 22 FAILED.
- **Final:**
  - Planner: 4039 assertions across 122 suites, all green; golden 70/70 byte-identical; `dist/` unchanged.
  - Smoke tests: as baseline, but control-bridge is now 8/8 (qr-net unchanged, Proposed 1).
  - Relay: as baseline, but sys is now 22/22. ports is still 1/103 (Proposed 2).
