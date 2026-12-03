# 00 · Overview — the VRG toolset as one system

*Observer, night of 2026-11-30, part 00, attempt 1. Worktree `wt/night-observer` at `518ca228`. Read-only review.
The per-program passes refer back to this file by action id (`OBS-overview-NN`) and do not repeat it.*

**Method** (META-LOG O1–O4): I read CLAUDE.md, GO-MAIN.md and the START registry, ran every registry check and every
headless suite I could find, and sent three read-only agents out on separate questions (the job journey and its file
formats; conventions and hygiene; servers, shells, phone, setup). Before ranking, I re-read the cited lines for the top
claims of each agent. Claims marked **(V)** I checked myself by reading the code or running a command. Claims marked
**(A)** come from an agent and cite file:line, but I did not re-read them. **(unverified)** marks inference.

---

## 1. System map

| Area | Programs (folder) | Reached from | Talks to | State seen tonight |
|---|---|---|---|---|
| Plan | Planner (`Planner/projects/varler-planner`, 1 HTML), client-preview, `tools/baseline` (router, takeoff CLI) | START 1, P; Asztal; Kapu | `.vplan.json` → Inventory; sketch packages in; relay :47291 for phone/gyro | 119 suites; **in a worktree every suite errors, because jsdom is not installed** (V) |
| Quote / money | Calculator ×3 (`Calculator/`), the Planner price table, Workflow Kit (**outside the repo**), `tools/workflow-seal.js` | START 2, 3, 8 | nothing reads a file from them; prices are retyped (A) | no tests |
| Materials | Inventory (`Inventory/`), BuildTree (`Modder/`, plus a diverged twin in `BRIDGE/`) | START 6, 9; server :8123 | reads `varler-planner` | 201/201 green (V) |
| Survey / site | VRG Mobile (Android, `Mobile/`), Sketcher (`Sketcher/`), Notes, Voice | phone; START L | relay :47291 (Átadás board, `/p/<port>` proxy), GitHub branches (`vrg-notes`, `workflow-sealed`) | Sketcher 211 green (V); Mobile CI only |
| Office | Weather :8808, Térkép (Map) :8802, Böngésző (Browser) :8812, MindMap :8124, Kisokos | START W, M, O | Weather → Map layer; Browser ← Inventory catalogue | Weather 51 green; **Map 94/16 red** (16 failures because the gitignored `Vendor/` is missing, environment); **Browser 2 red, real** (V) |
| Shells (places a tool is opened from) | START (`launcher/vrg-ui.ps1`), VRG Asztal (`Dashboard/`, Electron), Kapu (`Hub/`), the Browser start page, `toolbox.html`, Mobile Indítópult | `H:\VRG\START.cmd`, the Asztal exe, `Hub` .cmd | `vrg-menu.json` + `vrg-catalog.json` + `programs.json` + baked copies | Hub 36/36, check-hub ok, check-catalog ok (V) |
| Dev tooling | Stack, CodeCity, Solomon, Divergence, SessionCanvas/Watch, PromptHarness (Kokpit), Console, Containment, Archive | START R, K, T, J, O | 24 registered servers | — |
| Backup / setup | `launcher/backup.ps1`, OTG (phase 3.6 stubs), `tools/fetch-vendor.js` | `H:\VRG\BACKUP.cmd`, `OTG.cmd` | `H:\VRG\Backup` (**same drive**) | — |
| Hardware side | Firmware (planner-cyd, board-console, knobpad), ServiceKit / CYD / Phone, BRIDGE | START O 5/6/8; ServiceKit not in START | ws :47814 ×2, :8130 | not in START (V) |

Scale (V): about 40 top-level folders, 3,477 tracked files, **670 commits in the 30 days since 2026-10-30**,
24 registered local servers plus at least 3 that are not registered. Tool lists live in six places, and the code that
launches a tool exists in five copies (A).

## 2. The ten most important cross-cutting problems (ranked)

1. **Hand-offs between programs are not checked, and one of them miscounts the job.** The Planner's file import turns
   any JSON into a project. A takeoff, a bom or an Inventory export becomes an empty "Importált terv" with no warning
   (`12-boot.js:277-282`, V). The Planner → Inventory import expects conduit keys the Planner never writes (`fk_gege`,
   `sull_mu2`, `csatorna`). So MBCu, both kinds of kábelcsatorna and MŰ cső all arrive as "unknown", and `kv_custom`
   ("Falon kívül – egyéb", surface-mounted, other) is shown as "Vezetékezés" (wiring) (`Inventory/src/core/plannerimport.js:28-40`
   against `02-state.js:89-91`, V). The Planner leaves existing (meglévő) devices out of its own bill of materials
   (`05-totals.js:21`, V); Inventory counts every device (A). On a renovation job the order is too large. Envelopes come
   in four styles (`format+version`, `format+v`, `kind+v`, `t+v`); three formats have no version at all, and six readers
   ignore the version (A). Both sides test against their own invented fixtures, never against what the other program
   actually writes.
2. **Anyone on the LAN can read the whole repo folder, ignored secrets included.** `Planner/.../tools/serve.js`
   (:8131) serves the **repo root** with no host given, so it listens on every interface, with no auth, and its
   `startsWith(ROOT)` guard lets `.git/` and gitignored files through (V). `Hub/companion/.token`, the token that
   authorises the Kapu companion's launch actions, sits inside that root on disk (`git status --ignored`, V). CLAUDE.md
   says the browser profile and `.credentials.json` live under `Planner/data|home` (whether they are on disk in the main
   checkout is unverified). The Asztal's "Mind indítása" (start all) starts :8131 too (`Dashboard/config/phone.json`, V).
   Inventory :8123, MindMap :8124 and ServiceKitPhone :8130 also listen on every interface (A).
3. **One disk failure loses the jobs.** The backup is on the same physical drive H: as the work. `jobs` is
   "local only" (GO-MAIN §2). BACKUP mirrors only 8 folders (`vrg-menu.json:422`, V): `_admin` (with the Kapu signing
   key), `inbox`, `research` and `home` are not among them. The toolchain is checked against installers but never
   reinstalled. OTG is 4 of 5 stubs. `CLAUDE_CODE_GIT_BASH_PATH`, PATH and the `H:\VRG\*.cmd` shims are documented,
   not scripted. `Planner/SETUP.md` still describes `C:\VARLER\apps` (V). There is no tested path from an empty PC to a
   working toolset.
4. **The money path is retyped.** Five quantity engines exist (Planner `computeBOM`, `baseline/takeoff.js`, Sketcher
   `takeoff.js` plus its Kotlin twin, Inventory `parsePlan`, and the Kit's takeoff). Prices are typed by hand in the
   Planner (`05-totals.js:50`), in three calculators that have no file input, and in the Kit (A). The repo's own
   MONEY-PATH-AUDIT finds the Planner's cable figure +68 % (A). No single number flows from plan to quote to order.
5. **Generated copies go stale, and no check covers them all.** Each of these was red tonight:
   - `Browser/dist` is stale, and the Browser's UI-kit region `DRIFT`s from the kit (V).
   - `Mobile/catalogue/ports.json` is out of date: the phone does not know :8808/:8810/:8812/:8814/:8816 (V).
   - `toolbox.html` (START 7) is a hand-written list of 7 links plus placeholders (V).

   Each has its own `--check`, but nobody runs them together, and `check-start` runs none of them.
6. **The checks and tests are not honest outside the main checkout.** `check-start.js:88` takes `{full}` to be
   `dirname(repo)`. In any worktree that is `.claude\worktrees`, so it prints **74 false errors** and exits 1 (V). The
   Planner runner reports "0 assertions across 119 suites" with no hint that jsdom is missing (V). Map fails 16 tests
   instead of skipping when `Vendor/maplibre` is absent (V); Sketcher skips politely (V). Night, cloud and
   second-account sessions all work in worktrees, so the real red results (Browser's) drown in the false ones.
7. **There are too many front doors, and they disagree.** Six surfaces list tools, and five copies of the launch logic
   exist (A). CLAUDE.md still calls `vrg-menu.json` "the only registry" and says tools use keys "1-9, 0, K" (V: the
   registry also uses T, B, M). The phone relay is started with three different flag sets: START O→7 passes none, the
   Asztal passes `--ports`, `mobile.cmd` passes `--shots --ports --pair --claude --files` (A, `vrg-menu.json:109` V). So
   phone features come and go depending on who started the relay. START has no "start all".
8. **Round trips with the phone and with the client are open.**
   - The Planner's "download to phone" QR encodes `/dl`, which the relay does not serve, so it 404s. `qr-subsystem.md:171` admits it (V).
   - A phone survey always opens as a new project and is never merged into the plan (A).
   - The phone tells the user to press "Terv betöltése fájlból", but the button is "📥 Fájl import" (A).
   - The client preview is built only from the command line; nothing in the Planner UI produces a handover (A).
9. **The docs have drifted from the code.**
   - GO-MAIN §3 says Mobile is at "M0–M2 built; next M3", while the same table cites M68. It has no row for the Asztal, Térkép, Notes, Stack or Console, and it says 116 Planner suites where there are 119 (V).
   - Nothing in the registries matches GO-MAIN §3's "ServiceKit not in START": it is absent from `vrg-menu.json` but present in the catalogue (A).
   - The calculators' doc names a `panel_felujitas_kalkulator.html` that does not exist (A).
   - Old `H:\Dev-VRG` paths remain in `PRIMER.md`, `PRIMER-VIEWS.md`, `REFERENCES.md` and `Planner/STATE.md` (A).
   - The Planner's CLAUDE.md "Environment notes" still describe the USB/`apps` layout (V).
10. **Too much is in flight for one maintainer.**
    - **Copies with no sync tool (A):** the Nayuki QR encoder in 4 copies; `CodeCity/from-kapu` partly identical to `Hub` and partly drifted; the ServiceKit generator's output in 3 copies; the Weather config and `engines.json` copied into the Android tree by hand; a diverged BuildTree twin in `BRIDGE/`; about 7 hand-copied static servers.
    - **Test styles (A):** seven of them. CI covers only Mobile, Sketcher, Stack and two Planner specs.
    - **Ports (A):** ServiceKit bridges collide on ws :47814, and the parked `from-kapu` companion defaults to :8795, the Kapu's port.
    - **Experiments mixed in with daily tools (V):** they share the same menus, e.g. the openmct spike is START server 9.

## 3. Actions

### OBS-overview-01  The repo-root dev server must not serve secrets or the LAN
- Priority: P1 · Effort: S · Risk: low (step 1–2) / medium (step 3)
- Where: `Planner/projects/varler-planner/tools/serve.js:13,20-23,29`; `Dashboard/config/phone.json:5`
- Problem: anyone who can reach port 8131 can fetch `/.git/config`, `/Hub/companion/.token` and any gitignored file
  under the repo. Because no host is given, the server listens on every interface.
- Plan:
  1. In `serve.js`, after decoding, refuse (403) any path with a segment starting with `.` (covers `.git`, `.token`,
     `.claude`, `.env`). Also refuse a top-level `Planner/data`, `Planner/home`, `Planner/apps`, `Vendor`, and any
     `node_modules` segment.
  2. Fix the prefix guard: `if (full !== ROOT && !full.startsWith(ROOT + path.sep))`.
  3. (Decision Q-01, below) bind `'127.0.0.1'`. The phone already reaches local servers through the relay's
     authenticated `/p/<port>/` proxy (`phone-relay-server.js:77,492`), so the LAN bind is not needed for that path.
- Done when: with the server running, `curl -s -o NUL -w "%{http_code}" http://localhost:8131/.git/config` and
  `.../Hub/companion/.token` print `403`, and `.../Planner/projects/varler-planner/dist/varler_planner.html` prints
  `200`. A tiny `tests/spec-serve-guard.js` (start on a free port, three requests) passes.
- Tag: NIGHT-OK (steps 1–2 only; step 3 waits on Q-01)

### OBS-overview-02  Bind the other dev servers to localhost, or decide they are LAN services
- Priority: P1 · Effort: S · Risk: medium
- Where: `Inventory/build/serve.js:35`, `MindMap/serve.js:18`, `ServiceKitPhone/serve.js:9` (its comment already
  says 127.0.0.1), `Firmware/knobpad/mock-server.js:12` (A)
- Problem: these are open to the LAN with no auth. Mobile has a `ScanCode.Lan` path (`KommandTest.kt:70`, V), so some
  phone flow may open `http://<pc-ip>:8124` directly; that is why this step is not tagged.
- Plan: 1. Grep Mobile/ and Browser/ for flows that open a PC port by its LAN IP rather than through `/p/<port>/`.
  2. If none: add `'127.0.0.1'` to each `listen`. 3. If some: route them through the relay proxy, then bind.
- Done when: `netstat -ano | findstr LISTENING` shows `127.0.0.1:8123/8124/8130`, and the phone's Indítópult still
  opens Inventory and MindMap through the relay.

### OBS-overview-03  The Planner refuses a file that is not a plan
- Priority: P1 · Effort: S · Risk: low
- Where: `Planner/projects/varler-planner/src/12-boot.js:277-282`
- Problem: a bom, a takeoff, an Inventory export or a bare `vrg-vazlat` is saved as an empty "Importált terv" with no
  warning. This breaks the CLAUDE.md format rule.
- Plan: 1. In `importProjectFile`, after `skiIs`: if `o.format` is set and is not `'varler-planner'`, alert
  `'Ez nem Planner-terv (' + o.format + ').'` and return. The same applies to `o.kind`/`o.t` when set. 2. If
  `o.format === 'varler-planner'` and `o.version > 1`, alert that the file was written by a newer Planner, and return.
  3. If there is no `format` and none of `project`, `building`, `data` is present, alert and return (old bare exports
  keep working). 4. Add a spec covering the 4 cases (`varler-planner` v1 ok, v2 refused, `vrg-sketch-takeoff`
  refused, `{}` refused).
- Done when: `node tests/spec-<new>.js` passes and `npm test` stays green in the main checkout.
- Tag: NIGHT-OK

### OBS-overview-04  The Planner → Inventory import reads the Planner's real build keys and leaves out existing devices
- Priority: P1 · Effort: M · Risk: medium
- Where: `Inventory/src/core/plannerimport.js:28-40,122-127`; `Planner/.../src/02-state.js:89-91`; `05-totals.js:21`;
  `Inventory/test/projects.test.js`
- Problem: conduit metres for MBCu, kábelcsatorna kicsi/széles, MŰ cső and sull_custom arrive as "unknown"; kv_custom
  is labelled as wiring; existing devices are ordered again; wire metres per mm² are never read.
- Plan: 1. Replace `BUILD_RULES` with one row per Planner `BUILDS` key. The proposed categories (Q-02 confirms them):
  `sull_gege` → Gégecsövek; `sull_mbcu` → Műanyag védőcsövek; `kv_csat_kicsi`/`kv_csat_szeles` → Műanyag kábelcsatornák;
  `kv_mucso` → Műanyag védőcsövek; `sull_custom`/`kv_custom` → reported, labelled with the Planner's own text.
  2. Skip devices for which the Planner's `vstExistOf`/`vstCableOnly` would hold. Mirror the flag the `.vplan.json`
  stores, and read the field name from `08*-vst*.js`. 3. Read the sections' `circuit.mm2` into per-cross-section wire
  requirements. 4. Build the test fixture **by exporting from the Planner** (the golden fixtures in
  `Planner/.../tests/`), not by hand, and assert that no build key is "unknown". 5. Check `version` as well as `format`.
- Done when: `npm test` in Inventory is green with a fixture exported from the Planner that contains every BUILDS key
  and at least one existing device, and the import reports 0 unknown keys.

### OBS-overview-05  One freshness sweep over every generated copy
- Priority: P2 · Effort: S · Risk: low
- Where: new `tools/check-fresh.js`; it calls `Browser/build.js --check` (or its build test),
  `shared/vrg-ui-kit/inline.js --check-app Hub/src/index.html Browser/src/index.html`,
  `Mobile/catalogue/ports-gen.js --check`, `tools/melyviz-sync.js --check`, `tools/check-hub.js`, and
  `Planner/.../build.js --check` when its dependencies are present.
- Problem: three stale copies were found tonight, each only visible to whoever runs that app's tests.
- Plan: 1. Write `check-fresh.js`: a list of `{name, cmd, args}`, run each, print `ok/STALE name — fix: <cmd>`, exit 1
  if any is stale. 2. Add a START X (Ellenőrzés) step that runs it. 3. Add a line to CLAUDE.md under "START is the
  front door": after a registry change, run `node tools/check-fresh.js`.
- Done when: `node tools/check-fresh.js` exits 0 after OBS-overview-06, and exits 1 naming `ports.json` if
  `Mobile/catalogue/ports.json` is reverted.
- Tag: NIGHT-OK

### OBS-overview-06  Regenerate the three stale copies
- Priority: P2 · Effort: S · Risk: low
- Where: `Mobile/catalogue/ports.json`, `Browser/src/index.html` (kit region), `Browser/dist/vrg-bongeszo.html`
- Plan: 1. `node Mobile/catalogue/ports-gen.js`. 2. `node shared/vrg-ui-kit/inline.js --sync-app Browser/src/index.html`.
  3. `node Browser/build.js`. 4. Look at the diff: only the kit region, the new servers and the build stamp should
  change.
- Done when: `node Mobile/catalogue/ports-gen.js --check`, `node shared/vrg-ui-kit/inline.js --check-app
  Browser/src/index.html` and `node Browser/test/run.js` all exit 0. If Mobile has a generated Kotlin twin of
  `ports.json`, its Gradle test is a follow-up for CI.
- Tag: NIGHT-OK

### OBS-overview-07  `check-start` and the test runners work in a worktree
- Priority: P2 · Effort: S · Risk: low
- Where: `tools/check-start.js:88,159`; `launcher/menu.js` (check it uses the same rule); `Map/test/run.js`;
  `Planner/projects/varler-planner/tests/run.js`
- Problem: 74 false errors from a worktree; Planner and Map runs that go red only for a missing dependency.
- Plan:
  1. In `check-start.js`, compute `FULL` as: `process.env.VRG_FULL` if set; otherwise, if
     `git rev-parse --git-common-dir` resolves outside `REPO`, `dirname(dirname(commonDir))` (the main checkout's
     parent); otherwise `dirname(REPO)`. Print which one it used on the first line. Do the same for `VRG` (line 159).
  2. In `Map/test/run.js`, before the browser tests: if `Vendor/maplibre-gl` is missing, print
     `SKIP browser tests: Vendor/maplibre-gl missing (node tools/fetch-vendor.js maplibre-gl)`, and do not count them as failures.
  3. In the Planner's `tests/run.js`: `try { require.resolve('jsdom') } catch { print 'jsdom missing: npm install in
     Planner/projects/varler-planner'; exit 2 }`.
- Done when: from this worktree, `node tools/check-start.js` reports 0 errors (or only real ones); `node Map/test/run.js`
  shows 0 failures and a SKIP line; the Planner runner prints the npm hint and exits 2; the main checkout's results
  are unchanged.
- Tag: NIGHT-OK

### OBS-overview-08  One relay start, one set of flags
- Priority: P2 · Effort: S · Risk: medium (it turns on screen shots, PC files and Claude for whoever starts it)
- Where: `launcher/vrg-menu.json:109`; `Dashboard/config/phone.json:4`; `Mobile/mobile.cmd:103`
- Plan: 1. Decision Q-03: which features the relay has by default. 2. Put that list into the registry entry's `args`.
  3. Make the Asztal and `mobile.cmd` read the entry's args (through `launcher/menu.js`) instead of their own.
- Done when: all three starts show the same `/whoami` feature list.

### OBS-overview-09  A tested restore path from an empty PC, and the backup off the drive
- Priority: P1 · Effort: L · Risk: medium
- Where: `launcher/backup.ps1:212-274`; `vrg-menu.json:422-467`; `Planner/SETUP.md`; `docs/hub/04_SETUP-CHECKLIST.md`
- Problem: see problem 3. The most valuable data (client jobs, the signing key) has only one copy, or two copies on
  one disk.
- Plan: 1. Decision Q-04: the second target (an external disk, or the OneDrive `Shared` folder for an encrypted
  archive). 2. Add `_admin`, `inbox`, `research` to `backup.folders`; `home` only without credentials. 3. Write
  `launcher/restore-pc.ps1`, idempotent: unpack the installers from `Backup\installers` into `tools\`/`programs\`, set
  `CLAUDE_CODE_GIT_BASH_PATH` and PATH, write the `H:\VRG\*.cmd` shims, clone from the backup repo, run
  `fetch-vendor --all`, and `npm install` in Planner. 4. Rewrite `Planner/SETUP.md` as "Új gép" (new PC) pointing to
  it. 5. Record the APK signing key's location, because a debug-key build will not update the installed app (A,
  unverified).
- Done when: `restore-pc.ps1 -Target %TEMP%\VRG-restore-test` builds a tree in which `node tools/check-start.js`
  (run with `VRG_FULL` pointing there) reports 0 errors.

### OBS-overview-10  One money path: a single quantity list with prices
- Priority: P1 · Effort: L · Risk: high
- Where: `Planner/.../src/05-totals.js:20-50`; `tools/baseline/takeoff.js`; `Sketcher/src/takeoff.js`;
  `Inventory/src/core/plannerimport.js`; `Calculator/*`; the Workflow Kit (outside the repo)
- Plan: 1. Decision Q-05: which engine is the master. Recommended: the Planner's routed quantities, a
  `vrg-takeoff` v1 envelope written by the Planner. 2. Define `vrg-takeoff` (rows: id, name, qty, unit, source) with
  `{format, version}`. 3. Inventory, the calculators (a "Betöltés" (load) file input) and the Kit read it. 4. Retire
  `'m_'+mm2` double-counting per the money-path audit. 5. Use one fixture across all readers.
- Done when: one exported `vrg-takeoff` loads into Inventory and the panel calculator with the same totals, checked
  by one shared test.

### OBS-overview-11  Close the phone round trips
- Priority: P2 · Effort: M · Risk: low
- Where: `Planner/.../src/05g-qr-targets.js:81-92`; `tools/relay-board.js`; `08ca-sketch-import.js:60-62`;
  `Mobile/.../NormScreen.kt:221`
- Plan: 1. Either implement `/dl` in the relay (the board already stores files), or hide the "telefonra" QR target
  until it exists. 2. Change the phone text to the real button label ("📥 Fájl import"); add a string test.
  3. Decision Q-06: survey into an existing plan (merge onto a floor) or always new.
- Done when: the QR target either downloads the file on the phone or is not offered; `grep -r "Terv betöltése fájlból" Mobile`
  returns nothing.
- Tag: none (step 2 alone is NIGHT-OK for the Mobile part: S, a string, verifiable by grep)

### OBS-overview-12  Bring the docs back to the code
- Priority: P2 · Effort: S · Risk: low
- Where: `GO-MAIN.md:34,39,41` and §3; `CLAUDE.md` (the START section: "only registry", "keys 1-9, 0, K");
  `Planner/projects/varler-planner/CLAUDE.md` "Environment notes"; `Planner/projects/varler-planner/docs/PRIMER.md:53`;
  `docs/views/PRIMER-VIEWS.md:217`; `docs/views/REFERENCES.md:5`; `Planner/STATE.md:170`;
  `Calculator/varleraron_kalkulatorok_osszefoglalo.md:15`
- Plan: 1. GO-MAIN §3: Planner "119 suites"; Mobile state from `docs/mobile/` (highest built WP); ServiceKit "in the
  catalogue, not in START"; add rows for VRG Asztal (`Dashboard/`), Térkép (`Map/`), Notes, Stack, Console, one line
  each, state taken from their READMEs. 2. CLAUDE.md: "the registries are `vrg-menu.json` (how to run) and
  `vrg-catalog.json` (what exists); `programs.json`, `Mobile/catalogue/*`, Dashboard and Browser config are generated or
  derived from them" (state which ones are which); fix the key list to "1-9, 0, K, T, B, M". 3. Replace old paths with the
  current layout, or mark them "(history)". 4. In the Planner's CLAUDE.md, replace "Environment notes" with the
  re-rooted layout. 5. Remove the line naming `panel_felujitas_kalkulator.html`.
- Done when: `grep -rn "Dev-VRG\|cwebuser" --include=*.md . | grep -v go-archive` returns only lines marked
  history; GO-MAIN §3 lists every top-level app that has a START key.
- Tag: NIGHT-OK

### OBS-overview-13  Register what exists; make `check-start` see it
- Priority: P2 · Effort: S · Risk: low
- Where: `launcher/vrg-menu.json`, `launcher/vrg-catalog.json`, `tools/check-start.js` (the "unknown pages" scan)
- Problem: Voice, Notes, Prefilter, ServiceKit (×3) and CoreRef have no START entry. `Modder/vrg-fenymero.html` and
  `MindMap/varler_mindmd2.html` are unregistered. check-catalog lists `features e6`, `dir:shared/rajztar`,
  `dir:Map/kocka` and `layer:K` as unknown.
- Plan: 1. Run `node Dashboard/tools/inventory.js` and `node Dashboard/tools/classify.js` (refreshes INVENTORY.md and
  CLASSIFICATION.md). 2. Extend `check-start.js` to list top-level folders that have neither a menu nor a catalog
  reference, as a warning, not an error. 3. Adding menu keys is a decision (Q-07: the Founder knows the keys by heart),
  so list the candidates in the warning only.
- Done when: `node tools/check-catalog.js` prints no "nincs ilyen sor" (no such row) lines; `node tools/check-start.js`
  prints the unregistered folders in its "?" section.
- Tag: NIGHT-OK (steps 1–2)

### OBS-overview-14  One shared copy for code that now exists in 3–4 places
- Priority: P3 · Effort: M · Risk: low
- Where: QR encoder (`Planner/.../05f-qr.js`, `Inventory/src/core/qr.js`, `Mobile/web/js/qr.js`,
  `Browser/src/vendor/qr.js`); ServiceKit data ×3; Weather config and `engines.json` → Android resources;
  `CodeCity/from-kapu/`; `BRIDGE/04_related-hardware` BuildTree twin; the small static servers
- Plan: 1. Move the QR encoder to `shared/qr/qr.js` with its notice; extend `tools/melyviz-sync.js` (or a sibling
  `tools/copy-sync.js` driven by a JSON list of source → targets) with `--check`. 2. Add the Weather config,
  `engines.json` and the ServiceKit data to the same list. 3. Decision Q-08: delete `CodeCity/from-kapu` (parked) and
  the BRIDGE BuildTree twin, or mark them archive. 4. Add `copy-sync --check` to `check-fresh` (OBS-overview-05).
- Done when: `node tools/copy-sync.js --check` exits 0, and editing one source copy makes it exit 1.

### OBS-overview-15  Envelope rule: version on every format, version checked in every reader
- Priority: P2 · Effort: S · Risk: low
- Where: writers `Mobile/stack/publish-stack.js:337` (`vrg-stack-meta`), `Map/tools/build-bp-heights.js:53`
  (`vrg-heights`), `relay-claude.js:128` (`vrg-relay-claude`); readers `CodeCity/core.js:46`, `CodeCity/src/04-ui.js:152`,
  `Planner/projects/client-preview/build.js:67`, `Planner/.../08ca-sketch-import.js:30`, `Planner/.../08o-cpr.js:122`,
  `Sketcher/src/app.js:62` (all A)
- Plan: 1. Add `version: 1` (or `v: 1`, matching that format's existing style) to the three writers. 2. In each
  reader, refuse a version above the one it knows, with a Hungarian message. 3. A short table of every format and its
  envelope in `docs/FORMATS.md` (new), so the next reader knows the style.
- Done when: each touched app's tests pass, and `docs/FORMATS.md` lists every format id found by
  `grep -rn "format:\|kind:" --include=*.js`.
- Tag: NIGHT-OK

### OBS-overview-16  Small hygiene
- Priority: P3 · Effort: S · Risk: low
- Where: `.gitignore` (no `__pycache__/`, `*.pyc`; ServiceKit runs Python), `Solomon/data/rulings.jsonl` (tracked,
  empty), `ServiceKitPhone/www/kit/ServiceKit.zip` (build output, 300 KB), `MindMap/lib/mermaid.min.js` (3.5 MB,
  outside the Vendor manifest), `Planner/.../src/modules.json` (self-declared stale) (all A)
- Plan: 1. Add `__pycache__/` and `*.pyc` to `.gitignore`. 2. Delete `src/modules.json` if `build.js` does not read it
  (grep first). 3. Leave the zip and mermaid as they are: moving them is Q-09.
- Done when: `git check-ignore ServiceKit/core/__pycache__/x.pyc` prints the path; `node build.js --check` in the
  Planner is unchanged.
- Tag: NIGHT-OK (steps 1–2)

### OBS-overview-17  Core and lab: a visible line between the tools for work and the experiments
- Priority: P3 · Effort: M · Risk: low
- Where: `launcher/vrg-catalog.json` (it already has `level`), the START top level, the server list (openmct spike on O 9)
- Problem: the daily tools (Planner, Inventory, calculators, Mobile, Weather, Map) share menus, servers and attention
  with about 15 dev and lab units. 670 commits in a month spread thin.
- Plan: Decision Q-10: add `stage: core|beta|lab|parked` to each catalog entry. START and the Asztal show lab and
  parked units only behind one key. A monthly "retire" pass looks at `parked`.
- Done when: the catalog has a `stage` on every entry and `check-catalog` refuses a missing one.

## 4. Open decisions for the Founder (A = recommended)

- **Q-01** :8131 bind: **A** localhost only (the phone goes through the relay proxy) · B keep LAN, add the token.
- **Q-02** Inventory categories per Planner build key: **A** the mapping in OBS-overview-04 step 1 · B a per-key
  choice in the Inventory UI.
- **Q-03** Relay features by default: **A** `--ports --pair` (proxy plus pairing); shots, files and Claude only from
  `mobile.cmd` · B everything everywhere.
- **Q-04** Second backup target: **A** an external USB disk plus a weekly encrypted archive of `jobs` and `_admin` ·
  B OneDrive only.
- **Q-05** Master quantity engine: **A** the Planner (routed), writing `vrg-takeoff` v1 · B the Kit.
- **Q-06** A phone survey goes into: **A** a chosen existing plan (as a new floor or layer) · B always a new plan.
- **Q-07** START keys for Voice, Notes, ServiceKit, Prefilter, CoreRef: **A** under one dev submenu, no new top-level
  keys · B top-level keys.
- **Q-08** `CodeCity/from-kapu`, the BRIDGE BuildTree twin: **A** move to `Archive/` · B delete.
- **Q-09** `mermaid.min.js`, `ServiceKit.zip`: **A** move mermaid into the Vendor manifest; build the zip, do not
  commit it · B leave as is.
- **Q-10** Core/lab stage in the catalog: **A** yes, as OBS-overview-17 · B no.

## 5. Proposed order of work

1. **Tonight (QUALITY, NIGHT-OK):** 07 (honest checks first, so everything after it is measured right) → 06 → 05 → 01
   steps 1–2 → 03 → 15 → 13 steps 1–2 → 16 steps 1–2 → 12.
2. **Morning, five minutes with the Founder:** Q-01, Q-03, Q-04 (security and loss), then Q-02, Q-05.
3. **Next sessions, P1 first:** 01 step 3 + 02 → 04 → 09 → 10 (the large one, in phases with ⏸) → 08 → 11.
4. **Later:** 14, 17.

The per-part passes should check their part against problems 1, 5, 6 and 9 above before adding their own.

## 6. What was not done

- Not checked live: the Asztal (Electron), real phone flows, the actual LAN reachability through the Windows firewall,
  and whether `Planner/data|home` exist under the main checkout (the main checkout is out of bounds tonight).
- The Workflow Kit is outside the repo, so its side of the money path is the agents' inference.
- Not run: `Dashboard/test/run.js --all` (it starts Electron); the Planner suites (jsdom is not in this worktree);
  Mobile Gradle.
- Side effect: `node Stack/stack.js q` built `Stack/out/` in this worktree (gitignored build output, not committed).
