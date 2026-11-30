# 02 · planner-tools — Planner tools, tests, client preview, scripts

*Observer, night of 2026-11-30, part 02, attempt 1. Worktree `wt/night-observer` at `2beeef02`. Read-only on the code.
**(V)** = verified by reading the cited lines or running a command. **(A)** = from a read-only helper agent that cited
file:line; I did not re-read those lines myself. **(unverified)** = inference.
Already covered elsewhere and only referenced here:
- OBS-overview-01 (`serve.js` serves the repo root to the LAN), -07 (the runner without jsdom), -08 (three relay flag
  sets), -11 (`/dl` 404s).
- OBS-planner-src-08 (the smoke tests never run), -09 (`build.js --check` checks nothing).*

Paths: `Planner/projects/varler-planner/tools` (the phone relay and its 9 modules, the :8131 dev server, the
`baseline/` wiring engine, CLA one-offs, the practice flat, manifest, preload), `…/tests` (the runner, golden, 119
specs, 8 smoke files), `Planner/projects/client-preview`, `Planner/scripts/*.cmd`, `Planner/START.cmd`,
`Planner/snapshot.cmd`, `Planner/sort-files.cmd`.

## Verdict

This part splits in two:

- **Live tools.** The relay, `serve.js`, the baseline engine, the client-preview builder and the test runner are
  generally well built. Paths are handled carefully, commands use argument arrays with no shell, uploads are atomic and
  hashed, and the engine is shared with the Planner and tested through it.
- **The pendrive era.** `Planner/scripts`, `sort-files.cmd`, `snapshot.cmd` and `manifest.js` still talk about
  `C:\VARLER`, sticks and "START.cmd → 2". One of them writes the layout of the private `home/` and `data/` folders
  into a tracked file.

**The biggest risk is the relay's main WebSocket.** It has no authentication, no Origin check and no size limit. Pairing
protects screenshots, files, launching and Claude. But anything on the WiFi, or any web page open in the PC's
browser, can say "hello, I am the phone". It then receives the open plan's state pushes, and it can run **any Planner
action by id** (`dash.action` → `runAction`) or type synthetic keys into the Planner while the Planner is linked.

The second risk is quieter. The "Teszt" button (START P→T = `npm test`) **does not build**. It tests yesterday's
`dist`, so an edit in `src/` followed by a test run comes back green without having been tested.

Fit for daily use: yes for the Founder alone on a trusted home WiFi. Not on a client's WiFi or a site hotspot with
the Planner linked to the phone.

## Scorecard

| | Score | Why |
|---|---|---|
| Usability | 3/5 | START P covers build/test/relay/preload in Hungarian. But the client preview has no button anywhere, the legacy scripts point at the wrong START keys, and `test.cmd` can never install. |
| Reliability | 3/5 | Board and pairing files are written atomically. But `GET /%` kills :8131, sync fs throws can kill the relay, a corrupt `board.json` or `relay-paired.json` is silently reset and then overwritten, and the tests can pass against a stale build. |
| Code health | 3/5 | The relay is split into clear modules with long design comments. But CLA-only scripts sit next to general tools, the baseline defaults to the CLA client's config, about 40 hand-copied `createServer` servers exist repo-wide, and the 4 QR copies are already noted in OBS-overview-14. |
| Tests | 2/5 | There are 119 jsdom specs + 70 golden renders. But they cover the *built* page, and `npm test` does not build it. Every one errors in a worktree (environment). The relay's tests live in `Mobile/tests` and run from neither START P→T nor the Planner runner. `make-preload`, `manifest` and the client-preview build have none. |
| Security | 2/5 | `relay-files` (realpath + deny list) and the board names are done well. But the main WS is open to the LAN and to web pages, `--ports` proxies to every loopback-only server with Origin rewritten, and all traffic is plaintext. `serve.js` is in OBS-overview-01. |

## Usage sanity check (what I walked)

- **How the Founder gets here (V).**
  - START → P (`vrg-menu.json:183-203`) offers: B Build, W Build + megnyitás, E CLA előtöltve (`make-preload.js`),
    T Teszt (`npm test`), G Gyro relay (server `gyro`, :47291, no flags), M Manifest írása (`scripts/manifest.cmd`).
  - START O 1 = `tools/serve.js` :8131. O 7 = the relay.
  - `Planner/START.cmd` forwards to `launcher/vrg-start.cmd` correctly (`START.cmd:14`).
  - The other `Planner/scripts/*.cmd` are reached only through `Planner/oldSTART22.cmd` and `Planner/SETUP.md`.
    `snapshot.cmd` and `sort-files.cmd` are reached from nothing (grep).
  - `check-start` / `check-catalog` were run in part 00 and are not repeated here.
- **Build and test (V).**
  - `node tests/run.js` here: 0 assertions, 119 suites + golden reported as PROBLEM. This is jsdom missing, an
    environment problem (OBS-overview-07).
  - `node tools/check-globals.js`: **OK** (2,609 top-level names in 92 modules, no duplicates, compiles).
  - What the Teszt button runs: `package.json:10` `"test": "node tests/run.js"` → `run.js` collects specs → each spec
    opens `dist/varler_planner.html` (`spec-03-chase.js:3-8`). **Nothing builds.** The Planner's CLAUDE.md says
    "`npm test` — build + run".
- **Client preview (V).**
  - `node build.js` here stops cleanly: "missing …Vendor/three… run: node tools/fetch-vendor.js three"
    (`build.js:18-21`). Good behaviour on a missing dependency.
  - Nothing in START, the catalog or the Planner UI builds or exports a preview. README phase 5 ("Export from the
    Planner") is still open.
  - The model carries `kind` + `v` (`05y-client-preview.js:65`). Both readers check `kind` only (`build.js:67`,
    `src/20-model.js:8`, `src/90-boot.js:89`).
- **Phone relay (A, top claims re-read by me (V)):**
  - The main WS upgrade has no checks (`phone-relay-server.js:720-725`, V).
  - Any client's hello sets its role (`:799-803`, V).
  - Every message is rebroadcast through `deliverTo` (`:895-897`, V).
  - The Planner obeys `cmd` (`07a-link.js:241,260-266`, V). `dash.action` runs `runAction(p.a)` for any action id
    (`07e-dash-link.js:121-127`, V). `keys` → `synthKey` (`07a-link.js:243`, V).
  - The header comment admits it: "an unpaired phone-sender.html still drives the Planner" (`:65-67`, V).
  - The proxy accepts any valid port (`relay-ports.js:152-158`, V).
  - A paired phone can open every START tool, not only the allow-listed ones (`relay-launch.js:70-82`, V).
  - `mkdirSync` runs inside the upload's promise executor (`relay-board.js:224`, V).
- **Bad input, first run, crash halfway.**
  - `serve.js:20`: `decodeURIComponent` throws on a lone `%` inside the request listener, and there is no handler, so
    one request ends the :8131 process (V by reading; not run, no servers tonight).
  - Relay: the board and pairing folders are created on first use (A). A disk-full upload is handled (A). A corrupt
    `board.json` / `relay-paired.json` starts empty and is overwritten at the next save (A).
  - `baseline/run.js` on a bare `data` file: `doc.project.data` → TypeError (V, `prep.js:153`).
  - `baseline/run.js` on a non-CLA plan without a config: it silently applies the CLA client's 30 `move`/`add` edits,
    worktops and socket plan (`run.js:12`, `prep.js:152-162`, V).
- **Docs vs code.**
  - `Planner/scripts/planner.cmd:9` and `chrome.cmd:40` tell the user to build with "START.cmd → 2". START 2 is now the
    Panel anyagár kalkulátor (`vrg-menu.json:153`, V).
  - `manifest.js`, `snapshot.cmd` and `sort-files.cmd` describe a `C:\VARLER` pendrive.
  - The tracked `docs/MANIFEST.md` was last generated from `H:\VRG\Backup\code\Planner_VRG_U100-mirror` (`MANIFEST.md:4`,
    V). That is the backup copy CLAUDE.md warns about.
- **Hungarian text.** The relay and START texts are consistent. In the cmd scripts: the typo "alapertelmezett
  bongesziben" (`planner.cmd:19`) and stale key hints. `test.cmd:11` still talks about "pendrive".

## Professional review

- **Architecture.**
  - The relay is the one real server here. It is cleanly split (pair / ports / board / files / launch / claude /
    notify / screen / sys), and each capability is behind a flag and the pairing gate, **except the original control
    channel**, which predates pairing and was left open on purpose.
  - `tools/` mixes three kinds of thing with no separation:
    - general tools: relay, serve, manifest, objlib-gen, check-globals;
    - **one client's job scripts**: `cla-*.js`, `baseline/cla.*`, `make-preload.js`, `testplans/cla-teszt*.js`;
    - the general engine (`baseline/*.js`), which the Planner also bundles (`08ob-wf-engine.js`).

    The engine still defaults to `cla.config.js` (`run.js:12`, `to-planner.js:22`, `debug-prep.js:5`).
- **Duplication (A, grep).**
  - About 40 `createServer(` static/dev servers repo-wide. `serve.js` here is one more hand-copied one (MindMap,
    Inventory, Map, Browser, Console, Stack, Solomon, SessionWatch, SessionCanvas, PromptHarness, Divergence, Weather,
    ServiceKitPhone, …). One shared `shared/static-serve.js` with the safe path guard would fix OBS-overview-01/-02 once.
  - The relay reuses the Planner's QR encoder through `new Function` (`relay-pair.js:163-177`, A). That is good reuse,
    but it binds the relay to the Planner's file layout.
- **Error handling.**
  - No `uncaughtException`/`unhandledRejection` net in the relay (A, grep V). Synchronous `fs` calls in request and WS
    handlers (`relay-board.js:297` via `:564,:594`; `relay-pair.js:96-101`; `relay-claude.js:128`) can end the process (A).
  - The upload promise at `phone-relay-server.js:542` has no `.catch` (A).
- **Security.** See actions 01, 04, 05, 10, 11. Command execution is clean (argument arrays, map-key look-ups, A). File
  access is realpath-checked with a deny list (A). The roots include all of `Full` (with `_admin`, `jobs`, `inbox`) and
  `Shared` (A, `Mobile/catalogue/files.json:3,9`).
- **Performance.** `manifest.js` SHA-1-hashes every file under 25 MB, including the Chrome profile under `data/`, so it
  is slow on a real tree (unverified timing). The relay rewrites the whole `board.json` on every change, and
  `db.removed` grows forever (A).
- **Tests.**
  - The Planner runner covers the built page only, and START's Teszt does not build it (action 02).
  - The relay has ten test files in `Mobile/tests/relay-*.js` (A). Neither START P→T nor the Planner runner runs them,
    and I did not run them (they spawn the real server; `ws` is not installed in this worktree).
  - The baseline engine is covered through the Planner's bundled copy (`spec-98-wf-engine.js` compares it with the CLI
    on CLA).
  - The client preview: only the model side (`spec-55`); the build is checked by its own parse step (`build.js:54`).
- **Maintainability.** The legacy scripts (`scripts/*.cmd`, `sort-files.cmd`, `snapshot.cmd`, `oldSTART22.cmd`) are
  dead weight with live hazards (actions 06, 07). The CLA files are a template for future jobs, but they look like
  general tools.

## Actions (highest priority first)

### OBS-planner-tools-01  The relay's control channel: anyone on the WiFi (or any web page) can read and drive the open Planner
- Priority: P1 · Effort: M · Risk: medium (the unpaired `phone-sender.html` path stops working unless kept behind a flag)
- Where: `tools/phone-relay-server.js:720-725` (upgrade, no Origin/auth), `:780-812` (role from the hello),
  `:895-897` (rebroadcast); `src/07a-link.js:241-266`; `src/07e-dash-link.js:121-129`
- Problem (V):
  - Any client can connect to `ws://<pc>:47291` and send `{type:'hello',payload:{role:'phone'}}`. It then receives
    the Planner's hello, state and dash pushes, and its `cmd` / `keys` messages reach the Planner.
  - `dash.action` runs any registered action by id. `keys` synthesises keystrokes (Delete, Ctrl+Z, …).
  - A web page in the PC's browser can do the same through `ws://localhost:47291` (browsers allow cross-origin
    WebSockets). That page counts as `__local` (`:785`), so it also gets board events and may send `notify` to the
    paired phones (A).
  - With no `maxPayload`, ws's 100 MiB default applies, and each frame is copied to every client (A).
- Plan:
  1. On upgrade, read `req.headers.origin`. Allow: no Origin (the Android app), `null`/`file://` (the Planner from
     disk), `http(s)://localhost|127.0.0.1|[::1]:*`, and `http://<this PC's LAN IP>:47291` (pages the relay serves).
     Refuse anything else with 403, and log the Origin.
  2. `new WebSocketServer({ noServer:true, maxPayload: 16*1024*1024 })` (check the largest real Planner state push
     first: log `payload.length` for a day, unverified).
  3. In the message loop, forward a message from a `phone`-role socket to app sockets only if `isTrusted(ws) ||
     ws.__local`. Send app → phone traffic only to trusted or local phones. Keep the old behaviour behind
     `--open-control` (decision **Q-T1**).
  4. In `Mobile/tests/relay-e2e.js` (or a new `relay-control.js`), add three cases: an untrusted LAN-IP socket's `cmd`
     never reaches an app socket; a foreign Origin gets 403; a 17 MiB frame closes the socket.
- Done when: the three new cases pass, and the existing `Mobile/tests/relay-*.js` stay green in the main checkout.
- Tag: — (step 3 needs Q-T1. Steps 1–2 alone are S, but an unknown client with an odd Origin, such as the Asztal's
  Electron scheme, could break, so test them with the Founder.)

### OBS-planner-tools-02  "Teszt" tests the last build, not the code on disk
- Priority: P1 · Effort: S · Risk: low
- Where: `package.json:10`; `tests/run.js:10-36`; `tests/spec-03-chase.js:3-8` (and every spec: they open
  `dist/varler_planner.html` unless `PLANNER` is set); `vrg-menu.json:192` (START P→T); Planner `CLAUDE.md` "npm test —
  build + run"
- Problem (V): edit `src/`, press START P→T (or `npm test`), and the run is green against the old `dist`. The docs
  promise a build. The golden test cannot catch it either, because it renders the same stale file.
- Plan:
  1. `package.json`: `"test": "node build.js && node tests/run.js"`. This matches the docs. `build.js` already refuses
     a partial build.
  2. In `run.js`, before spawning: if any `src/*` mtime is newer than `dist/varler_planner.html`, print
     `FIGYELEM: a dist régebbi, mint a src — előbb: node build.js` and set exitCode 1 at the end, unless `PLANNER` is
     set. This covers people who call `node tests/run.js` directly.
- Done when: `touch src/00-core.js` (or append a comment) then `node tests/run.js` prints the warning and exits 1;
  `npm test` rebuilds first and runs green in the main checkout.
- Tag: NIGHT-OK

### OBS-planner-tools-03  One bad request or one failed `fs` call ends the dev server or the relay
- Priority: P1 · Effort: S · Risk: low
- Where: `tools/serve.js:20` (`decodeURIComponent`); `phone-relay-server.js:542` (no `.catch`); `relay-board.js:224`
  (`mkdirSync` in a promise executor), `:297` (sync `save()` reached from request handlers `:564,:594`);
  `relay-pair.js:96-101` (reached from `:711,:918`); `relay-claude.js:128,139` (from `:1045`); `:1172`
- Problem: `GET /%` kills :8131 (V by reading). On the relay, a locked or full disk, or a folder deleted under it,
  throws inside a handler, and the relay dies mid-session (A).
- Plan:
  1. `serve.js`: wrap the decode, `try { rel = decodeURIComponent(…) } catch { res.writeHead(400).end('bad url'); return; }`.
     Combine with OBS-overview-01 steps 1–2 if QUALITY does both.
  2. Relay: wrap the HTTP request listener body and the `ws.on('message')` body in `try/catch`. Log
     `  ! hiba: <message>`, answer 500 / `{type:'error'}`, and keep the process up. Add `.catch(e => fail(500, …))` at
     `:542`. In `relay-board.js`, move `mkdirSync(partDir)` before the `new Promise` or into a try that calls
     `fail(500)`.
  3. `process.on('unhandledRejection', e => console.error('  ! unhandled:', e && e.message))` as a last net. Do not
     add `uncaughtException`, which would hide real faults.
- Done when: a small test (`Mobile/tests/relay-robust.js`, modelled on `relay-board.js`'s spawn) sends `GET /%` to
  serve.js (expects 400 and the server still answers `/`) and makes the board folder read-only before an upload
  (expects a 500 answer, and the relay still answers `/whoami`).
- Tag: NIGHT-OK

### OBS-planner-tools-04  `--ports` turns every loopback-only service on the PC into a phone-reachable one, with Origin rewritten
- Priority: P1 · Effort: S · Risk: medium
- Where: `relay-ports.js:152-158` (any port 1–65535 except its own, V), `:463-468` (Host/Origin/Referer rewritten to
  localhost, A); `tools/hub-admin/server.js:13,212` (an example of a 127.0.0.1-only admin server, A)
- Problem: a paired phone, or anyone holding a share-QR for 5 minutes (`relay-ports.js:238,261-267`, A), reaches
  services their authors bound to loopback on purpose. Because the Origin is rewritten to `localhost`, those services'
  CSRF/Origin checks pass. All proxied apps share one origin, so their cookies and localStorage collide (A).
- Plan:
  1. Decision **Q-T2**: the proxy allow-list. Recommended: the `servers[].port` values from `vrg-menu.json` (read
     through `launcher/menu.js`, as `relay-launch.js` already does) plus an explicit `proxy.extraPorts` in
     `Mobile/catalogue`.
  2. Refuse other ports with 403 `Ez a port nincs a telefonnak engedve`.
  3. Never proxy a port listed in a `proxy.deny` list (hub-admin's port first).
- Done when: `Mobile/tests/relay-ports.js` gains a case where `/p/<unlisted port>/` gets 403 and `/p/8808/` still
  proxies.
- Tag: — (needs Q-T2)

### OBS-planner-tools-05  `manifest.js` writes the private folders' layout into a tracked file, last run from the backup copy
- Priority: P2 · Effort: S · Risk: low
- Where: `tools/manifest.js:24-26` (`SKIP_DIR` lacks `data`, `home`, `tmp`; `SUMMARIZE` names the gone `apps`),
  `:32-42` (the root is wherever `START.cmd` is found), `:152-154`; `docs/MANIFEST.md:4,19-30,309-310,898,1637`
  (tracked; root `H:\VRG\Backup\code\Planner_VRG_U100-mirror`; lists `data/browser-profile/…` and
  `home/claude/history.jsonl` with hashes); START P→M (`vrg-menu.json:195`)
- Problem (V): pressing P→M walks the Chrome profile and the Claude config under `Planner/home`, hashes every file up
  to 25 MB, and writes it all into `docs/MANIFEST.md`, which git tracks. The launcher's S (`git add -A`) would then
  commit it. The committed copy shows it was generated in the backup mirror, the mix-up CLAUDE.md warns about.
- Plan:
  1. `SKIP_DIR`: add `data`, `home`, `tmp`, `dist`; replace `SUMMARIZE ['apps']` with `[]`.
  2. If `ROOT` contains `\Backup\`, print `Ez a backup másolat, nem a munkapéldány` and exit 2.
  3. Add `Planner/projects/varler-planner/docs/MANIFEST.md` to `.gitignore` and `git rm --cached` it. It is a
     snapshot for pasting into a chat, not a document.
- Done when: `node Planner/projects/varler-planner/tools/manifest.js` (main checkout) writes a MANIFEST with no `home/`
  or `data/` lines (`grep -c "^  home/\|^  data/"` → 0), and `git status` stays clean after running it.
- Tag: NIGHT-OK

### OBS-planner-tools-06  The baseline engine silently uses the CLA client's answers on any plan
- Priority: P2 · Effort: S · Risk: low
- Where: `tools/baseline/run.js:12-14`; `to-planner.js:22`; `debug-prep.js:5`; `prep.js:152-162` (`add` edits create
  devices with no check that the plan is CLA)
- Problem (V): `node tools/baseline/run.js other.vplan.json out/` loads `cla.config.js`. It adds CLA's extra devices
  at CLA coordinates, applies CLA's worktops, zones and socket plan, and the output looks plausible. A bare `data` file
  (not `{project:…}`) crashes with a TypeError.
- Plan:
  1. Add `tools/baseline/empty.config.js` (`module.exports = {}`, plus whatever keys `plan()` needs to be present;
     read `plan.js` for `cfg.` reads with no default).
  2. In all three entry points: with no config argument, use `cla.config.js` only if the input file name or
     `doc.project.name` matches `/CLA/i`; otherwise use `empty.config.js`. Print `config: <file>` on the first line
     either way. This keeps the archived CLA commands (`docs/go-archive/GO-ADAT.md:21`, `GO-V2.md:111`) working.
  3. Before `applyEdits`: `if (!doc || !doc.project || !doc.project.data) { console.error('Nem Planner-terv (.vplan.json: {project:{data}}).'); process.exit(2); }`.
- Done when: `spec-98-wf-engine.js` stays green; running `run.js` on `tools/practice/Gyakorlo_lakas.vplan.json` prints
  `config: …empty.config.js` and adds no device (compare device counts in and out); running it on a
  `{ "v":1 }` file exits 2 with the message.
- Tag: NIGHT-OK

### OBS-planner-tools-07  Legacy `Planner/scripts`: one bug, wrong hints, and two dangerous orphans
- Priority: P2 · Effort: S · Risk: low (steps 1–2) / decision (step 3)
- Where: `scripts/test.cmd:9-18`; `scripts/planner.cmd:9,19,22`; `scripts/chrome.cmd:40`; `Planner/sort-files.cmd`
  (whole file); `Planner/snapshot.cmd:5`; `Planner/oldSTART22.cmd`
- Problem (V):
  - `test.cmd` asks `set /p yn=…` **inside** the `if not exist "node_modules" ( … )` block and tests `%yn%` in the same
    block. `%yn%` is expanded when the block is parsed, before the question is asked, so the answer is always empty and
    the script always exits 1. It can never install (META-LOG O9).
  - `planner.cmd:9` / `chrome.cmd:40` say "Futtasd eloszor a Build-et (START.cmd -> 2)", but START 2 is now the panel
    calculator.
  - `planner.cmd:19` has the typo "bongesziben".
  - `planner.cmd:22` uses `timeout /t`, which errors when stdin is redirected (CLAUDE.md's rule).
  - `sort-files.cmd` copies files from a downloads folder over tracked `src/`, `tests/`, `build.js` and `package.json`
    with `copy /y` and no backup, guessing versions by a `findstr`. It is from the chat-download era. Git limits the
    damage, but it is a footgun.
- Plan:
  1. `test.cmd`: `setlocal enabledelayedexpansion` and `if /i not "!yn!"=="i" exit /b 1` (or move the question out of
     the block with `goto`). Keep CRLF.
  2. `planner.cmd` / `chrome.cmd`: the hint becomes `START -^> P -^> B`; fix the typo to "alapertelmezett
     bongeszoben"; replace `timeout /t 3 >nul` with `ping -n 4 127.0.0.1 >nul`. Keep CRLF and ASCII.
  3. Decision **Q-T3**: move `sort-files.cmd`, `snapshot.cmd`, `oldSTART22.cmd` and the scripts nothing in START uses
     (`planner/build/test/gyro/shell/chrome/mkdirs.cmd`) to `Archive/` or `docs/go-archive/`, and rewrite
     `Planner/SETUP.md` (OBS-overview-09).
- Done when: `findstr /n "START.cmd -> 2" Planner\scripts\*.cmd` finds nothing; with `node_modules` renamed away,
  running `scripts\test.cmd` and answering `i` starts `npm install` (manual; or a static check that no `%yn%` sits
  inside a block); `file Planner/scripts/*.cmd` reports CRLF.
- Tag: NIGHT-OK (steps 1–2 only)

### OBS-planner-tools-08  Relay state files: a corrupt file is silently reset, and the Claude stop can hit a reused pid
- Priority: P2 · Effort: S (1–2) / M (3) · Risk: low
- Where: `relay-board.js:154-155,160-165`; `relay-pair.js:92,96-101`; `relay-claude.js:121,128,132-139,193` (A)
- Problem (A):
  - An unparsable `inbox/board/board.json` or `%LOCALAPPDATA%\VRG\relay-paired.json` becomes an empty database, and
    the next save overwrites the evidence. Board entries or every pairing are lost without a word.
  - `relay-claude.json` is written non-atomically.
  - Stored Claude pids live a day, and `taskkill /T /F` on a reused pid would kill an unrelated process tree.
- Plan:
  1. On a parse failure: rename the file to `<name>.corrupt-<yyyymmdd-hhmmss>`, log
     `  ! <name> sérült, félretéve: <new name>`, then start empty.
  2. `relay-claude.js:128`: write to `.tmp` then `renameSync`, as `relay-pair.js` does.
  3. Before `taskkill`, check that the pid is still a `claude`/`node` process started after the stored `t`
     (`tasklist /FI "PID eq n" /FO CSV`); otherwise drop the entry.
- Done when: a test writes `{` into a temp board dir's `board.json`, starts the relay with the board dir pointed there
  (the existing tests already redirect it, A), and finds a `board.json.corrupt-*` file next to a fresh `board.json`.
- Tag: NIGHT-OK (steps 1–2 only)

### OBS-planner-tools-09  The client preview has no door, and its readers ignore the version
- Priority: P2 · Effort: S (1) / M (2–3) · Risk: low
- Where: `client-preview/build.js:67`; `src/20-model.js:8`; `src/90-boot.js:89`; `05y-client-preview.js:65`
  (`kind`+`v:1`); `client-preview/README.md:35-44,67`; `vrg-menu.json:183-203` (no entry)
- Problem (V):
  - The page a client would see can only be built by hand, with `NODE_PATH=<jsdom>` and three commands
    (README:38-44). Nothing in the Planner exports it (phase 5 open).
  - The readers accept any `v`, against the CLAUDE.md format rule ("its reader refuses a format it does not know").
- Plan:
  1. In all three readers: `m.kind === 'vrg-client-preview' && (m.v|0) >= 1 && m.v <= 1`. In `build.js`, the
     error text is `ismeretlen modellverzió: v<N>`.
  2. Add START P → `C` "Ügyfél-előnézet (CLA)", which runs the README's three steps through
     `tools/model-from-vplan.js` with jsdom from the Planner's `node_modules`, plus a catalog entry
     (`check-start`, `check-catalog`).
  3. Product decision **Q-T4**: an "Ügyfélnek: 3D előnézet" action in the Planner (phase 5).
- Done when: (1) `node build.js --model x.json` with `"v":2` exits 1 with the message (a 10-line test under
  `client-preview/test/`). (2) `node tools/check-start.js` is clean in the main checkout with the new key.
- Tag: NIGHT-OK (step 1 only)

### OBS-planner-tools-10  `relay-files`: the secret-name filter misses common names; the roots include `_admin` and every job
- Priority: P2 · Effort: S (1) / decision (2) · Risk: low
- Where: `relay-files.js:43` (secret pattern, A); `Mobile/catalogue/files.json:3,9` (roots: repo, `Full`, `Shared`, A)
- Problem (A):
  - A paired phone can browse and fetch anything under `Full` that is not on the deny list. That includes
    `_admin` (the Kapu signing key, OBS-overview problem 3), `jobs`, `inbox` and `notes`.
  - The name filter misses `*.token`, `token.txt`, `*.kdbx`, `*.p12`/`*.pfx`, `id_*` keys and `*.keystore`/`*.jks`
    (APK signing).
- Plan:
  1. Extend the pattern to `/(^|\.)(env|token)$|^token\.txt$|\.(kdbx|p12|pfx|keystore|jks|pem|key)$|^id_(rsa|ed25519|ecdsa)(\.pub)?$/i`,
     on top of what is there.
  2. Decision **Q-T5**: drop `_admin` from the roots, or deny it explicitly.
- Done when: `Mobile/tests/relay-files.js` gains cases where `x.token`, `a.kdbx` and `release.jks` in a temp root are
  refused.
- Tag: NIGHT-OK (step 1 only)

### OBS-planner-tools-11  Unbounded relay storage
- Priority: P3 · Effort: S · Risk: medium (deletes files)
- Where: `relay-board.js:40,296` (`_removed/` and `db.removed` never pruned, no total quota); `relay-launch.js:186`,
  `relay-claude.js:161` (logs in `%TEMP%\VRG` never pruned) (A)
- Plan: Decision **Q-T6** (how long removed board files are kept; recommended 30 days, moved to
  `Backup\archive\board\` rather than deleted, as BACKUP's "nothing is lost" rule does). Then prune at start-up. Logs
  older than 14 days are deleted.
- Done when: a test seeds an old `_removed` entry and finds it moved after start.

### OBS-planner-tools-12  Pairing has no confirmation on the PC and never expires
- Priority: P3 · Effort: M · Risk: medium (pairing UX)
- Where: `relay-pair.js:32,110-123` (code valid 2 min, single use), `:703` (printed on the console); share tickets
  `relay-ports.js:238,261-267` (reusable for 5 min, give 12 h) (A)
- Problem: whoever scans the QR within 2 minutes pairs silently. A photo of a share-QR gives 12 h of access to a port.
- Plan: Decision **Q-T7**. A: show "Párosítás kérése: <device name> — Elfogad / Elutasít" on `/pair` before trusting;
  make share tickets single-use; show the last-seen time per pairing, and offer to remove pairings unused for 90 days.
- Done when: `Mobile/tests/relay-pair.js` shows a pair request staying untrusted until `/pair/accept` is posted locally.

### OBS-planner-tools-13  Separate the CLA job scripts from the general tools
- Priority: P3 · Effort: S · Risk: low (path moves; check every `require` and the START E entry)
- Where: `tools/cla-*.js`, `tools/baseline/cla.*`, `tools/make-preload.js`, `tools/testplans/cla-teszt*.js`;
  `vrg-menu.json:189-191`; `spec-98-wf-engine.js:26,127`
- Plan: move them into `tools/jobs/cla/` with a README ("one client's job; a template for the next"), update the
  requires and START P→E, then run `check-start` and `npm test`. Not tonight: it touches the registry and a spec.
  Bundle it with 06.
- Done when: `node tools/check-start.js` (main) is clean; `npm test` is green; `ls tools/*.js` shows no `cla-` file.

## Open decisions for the Founder

- **Q-T1** Unpaired control of the Planner over WiFi: **A** off by default; the old phone-sender page only with
  `--open-control` · B keep it open (home WiFi only).
- **Q-T2** Which ports the phone's proxy may reach: **A** the START registry's servers + an explicit extra list,
  hub-admin denied · B any port (today).
- **Q-T3** Retire the pendrive-era scripts (`sort-files`, `snapshot`, `oldSTART22`, `scripts/*` except `manifest.cmd`
  and `_env.cmd`) to the archive: **A** yes · B keep.
- **Q-T4** A Planner action that exports the client 3D preview: **A** yes, as phase 5 · B command line only.
- **Q-T5** Phone file access to `H:\VRG\Full\_admin`: **A** denied · B allowed.
- **Q-T6** Removed board files: **A** archived after 30 days · B kept forever.
- **Q-T7** A PC-side confirmation for a new pairing: **A** yes · B the 2-minute QR is enough.
- Also noted: `dist/varler_planner_CLA.html` and `Calculator/CLA*.vplan.json` (a real job's plan) are tracked in the
  private repo. CLAUDE.md keeps real-client pages as `localPath` in the Archive. Should the same rule apply to
  preloaded builds? (Not an action until decided.)

## Proposed order (QUALITY tonight)

02 → 03 → 05 → 06 → 07 (1–2) → 08 (1–2) → 10 (1) → 09 (1). Each one is local, S, and has a check. 01 and 04 wait on
Q-T1/Q-T2, and are the first things to do with the Founder.

## What was not done

- The 119 Planner suites did not run (no jsdom in this worktree; OBS-overview-07). `check-globals` did run: OK.
- The relay's own tests (`Mobile/tests/relay-*.js`) were not run: they spawn the real server, `ws` is not installed
  here, and no servers tonight. The relay findings marked (A) come from a helper agent. I re-read the top claims (the
  open upgrade, the hello role, the rebroadcast, `dash.action` → `runAction`, the proxy port check, the launch list,
  `mkdirSync` in the executor) before ranking them.
- The client-preview build could not complete (no `Vendor/three` here). Its failure message was checked and is good.
- Not read in depth: `cla-axo*.js`, `cla-furniture.js`, `cla-plan.js`, `objart-sheet.js`, `objlib-gen.js`,
  `v4-look.js`, `baseline/{emit,sheet,labels,data,led,selv,network,plan}.js` (engine internals; covered through
  spec-98/100/102/106).
- Denied by the headless classifier (not retried): `wc -l` over a computed path, `git ls-files | xargs wc -l`, a
  command using `$TEMP`. META-LOG O4 addendum.
