# 01 · planner-src — Planner core source (`Planner/projects/varler-planner/src`, `build.js`)

*Observer, night of 2026-11-30, part 01, attempt 2. Attempt 1 left two helper scripts and no report; this attempt reran
them and wrote the report. Worktree `wt/night-observer` at `eeb35f00`. This review is read-only on the code.
**(V)** means I verified it by reading the cited lines or by running something. **(R)** means I verified it by reading
only and could not run it, because jsdom is missing (see Tests). **(unverified)** means inference.
Cross-cutting items already in `00-overview.md` are referenced, not repeated: OBS-overview-01 (the :8131 server), -03
(import refuses non-plans), -04 (Inventory import keys), -07 (the runner without jsdom), -10 (money path),
-11 (phone round trips), -12 (docs), -16 (`modules.json`).*

## Verdict

The Planner is a serious, carefully structured tool, and it is fit for daily drawing and planning. It has an action
registry, stable ids, scoped undo, documented invariants, a build guard against partial builds, 119 suites and 70
golden renders. Its Hungarian UI is consistent. **The biggest risk is persistence, not drawing.** Every project lives in
**one localStorage key of one browser origin**, and two code paths lose work silently:

- **A restore from a "Teljes mentés" bundle rewrites the project library in the wrong shape.** From then on, every
  "Mentés mint…" shows "Mentve" and is thrown away (reproduced by a script).
- **Reloading the page while working in the unsaved workspace** (before the first named save) restores the session
  and then half-wipes it. Walls, rooms, devices, cables, notes, measures and openings go; orphan paths and floors stay.
  The autosave then overwrites the good copy 1.2 s later (R).

A full-size background floor-plan image can also fill the storage quota, after which nothing saves.

The tests did not catch any of this. The persistence layer is tested against data shapes the app never writes, and in
files the runner never runs. Fix 01, 02 and 05 before the next real job is drawn in a fresh browser profile.

## Scorecard

| | Score | Why |
|---|---|---|
| Usability | 3/5 | Rich, consistent Hungarian UI, and every action is findable (⌘K). But *where* the projects live (which browser, file:// or :8131) is invisible, and backups are manual with no reminder. |
| Reliability | 2/5 | Two verified data-loss paths in save/restore (01, 02). Storage quota is hit by one large background image (03). A failed load can autosave a blank workspace into the previous project (05). |
| Code health | 3/5 | Disciplined conventions and good docs. But it is 92 modules in **one global scope** (22,787 lines, 1.95 MB), `esc()` misses quotes at 54 attribute sites, there are 95 empty `catch{}`, dead English panel matchers remain, and `VERSION` has been `'1.0.0'` forever. |
| Tests | 3/5 | 119 suites + golden is strong for drawing. But the save/restore code is tested with invented shapes, 8 `*-smoke.js` files never run (2 have rotted), and nothing runs in a worktree without `npm install`. |
| Security | 3/5 | An offline single file, so exposure is small. But a crafted `.vplan.json` or sketch package can inject attributes through unescaped image `src` values and `esc()` (06). The backup dialog puts names into `innerHTML`. Dev server: see OBS-overview-01. |

## Usage sanity check (what I walked)

- **Reaching it (V):** START **1** opens `{planner}\dist\varler_planner.html` (`launcher/vrg-menu.json:152`) through
  the browser chooser, as a `file://` page. START **P** has build/test/gyro (`:183-199`). Server **O 1** serves the
  repo on :8131 (`:103`). The catalogue entry `planner` (`vrg-catalog.json:95`) points at `s:1`. Every path resolves,
  and `dist` is fresh: `node docs/night-review/observer/tools/planner-dist-fresh.js` → `FRESH … (92 modules)`.
  **Each of those three ways opens a different origin**, and so a **different, empty project library** (see 04).
- **First run (V):** `initWorkspace` (`12-boot.js:365-374`) seeds a "Példa ház" into the library, then shows a blank
  workspace with an empty-state hint in the Projektek panel (`:292`). Good.
- **Save / load / rename / delete (V):** the library is `{id:{name,ts,data}}` under `villanyterv_projects_v1`
  (`12-boot.js:210-245`). Autosave runs 1.2 s after every `draw()` (`04-render.js:1184`, `12-boot.js:303-304`). There
  is no flush when the page closes, so the last 1.2 s are lost if the tab closes, and there is no guard for two tabs
  (no `storage`, `pagehide` or `beforeunload` handler anywhere in `src/`).
- **Unsaved workspace + reload (R):** see 02.
- **Import a file (V):** a `.vplan.json` or a phone sketch package opens. Any other JSON becomes an empty "Importált
  terv" (OBS-overview-03). The import saves a library entry *before* it knows the payload loads (`12-boot.js:281`).
- **Full backup / restore (V, reproduced):** see 01. The dialog also tells the user to "put it in the data/projects/
  folder on the pendrive" (`11b-backup.js:406`), which is the old USB layout.
- **Bad input (V):** project names are escaped in the list (`esc`), but quotes are not (06). The BOM price inputs
  coerce `+inp.value||0`, which is fine.
- **Quote export (V):** `bom.csv` has no UTF-8 BOM, a decimal point, and unquoted names (07). Hungarian Excel garbles
  the accents and may read `12.5` as a date (the date part is unverified).
- **No network:** the page needs none. Only the phone features need the relay. Nothing in `src/` failed for lack of a
  network that I found.
- **Hungarian UI text (V):** panel headings (`shell.html:524-759`), alerts and HUD lines are Hungarian. A grep for
  English alert/confirm/HUD strings found none. The leftover English is internal: `PANELS_DEF` matchers (12).
- **README / docs vs code (V):** `README.md:9` says "595 assertions", but CLAUDE.md says 3900+ in 119 suites.
  `README.md:22` links `tests/README.md`, which does not exist. The "Status: 1.0.0 … Next: 1.1" section is stale.
  No doc tells the *user* where projects are stored or that a browser switch or a cleared profile loses them (04, 11).

## Professional review

- **Architecture:** a deliberate single-scope concatenation (`build.js:91-94`). It is clearly documented, guarded
  against misnamed modules (`:46-57`), and inlines `tools/baseline` through a require shim (`:62-74`) so the CLI and
  the page share one engine. That is good. The cost is that any top-level name collides with any other, across 92
  files and 22.8k lines. The docs say this openly, so I recommend no change beyond keeping persistence in one module
  (see 01/02/05: today `11b-backup.js` and `12-boot.js` each assume their own library shape).
- **Duplication with other VRG programs:** the QR encoder (`05f-qr.js`, 4 copies, OBS-overview-14). The quantity
  engine `computeBOM` (`05-totals.js:20-42`) against `tools/baseline/takeoff.js`, Sketcher `takeoff.js` and Inventory
  `parsePlan` (OBS-overview-10). `download()` and dialog helpers are re-implemented in `11b-backup.js`, which avoids
  `openModal` on purpose (documented at `:275-279`).
- **Error handling:** 95 empty `catch{}` in `src/` (16 in `12-boot.js`). The important ones swallow storage failures.
  `saveSession` hides every failure on the unsaved-workspace branch, and on the project branch `saveProjIndex` raises an
  `alert` on every autosave tick (`12-boot.js:213,303`), which becomes an alert storm when the quota is full. The load
  paths are not transactional (05).
- **Security:** `esc()` (`04-render.js:1186`) escapes `& < >` only, yet 54 template sites use it inside quoted
  attributes (grep `="${esc(`). Image sources are inserted raw: `bgSvg` `href="${bg.src}"` (`10-lamps.js:373`),
  `L.thumb` (`10-lamps.js:76,126,176`) and `sh.thumb` (`08ca-sketch-import.js:143`). The backup dialog's `el()` uses
  `innerHTML` for project names, file names and error text (`11b-backup.js:324-328,451,469`). Every input is a file the
  Founder opens, so this is P2, not P1. `spec-71-security.js` covers none of these sinks.
- **Performance:** the whole library (every project, with images) is parsed and re-stringified on **every** autosave,
  1.2 s after any edit (`12-boot.js:303`). That is fine for a few projects and grows linearly. The background image is
  kept at its original size (03).
- **Tests (run tonight):** `node Planner/projects/varler-planner/tests/run.js` → **0 assertions across 119 suites, 120
  PROBLEM**. All are environment errors: jsdom is not installed in this worktree (OBS-overview-07). The orphan
  smoke files, run directly: `backup-smoke` 27/27, `link-smoke` 22/22, `linkpanel-smoke` 27/27, `notes-smoke` 41/41,
  `phone-proto-smoke` 39/39, `qr-menu-smoke` 16/16. **Crashed:**
  `control-bridge-smoke` (`ENOENT … night-observer\07a-link.js`: it reads `07a-link.js` relative to the cwd, line 24)
  and `qr-net-smoke` (`TypeError: has is not a function`, line 60). Repro: `node
  docs/night-review/observer/tools/planner-backup-merge-repro.js` → `BUG REPRODUCED`, exit 1.
- **Maintainability:** `VERSION='1.0.0'` sits in `06-wall-editor.js:387` and has never moved. Backup bundles stamp it,
  so "planner X (most: Y)" in the restore preview (`11b-backup.js:453`) always reads 1.0.0 → 1.0.0. `build.js --check`
  without `planner.html` (absent here) prints "no reference file" and **exits 0** (`build.js:127-128`), so CLAUDE.md's
  "substitute for lint" checks nothing by default.

---

## Actions (highest priority first)

### OBS-planner-src-01  A backup restore rewrites the project library as an array; later saves are silently dropped
- Priority: P0 · Effort: S · Risk: low
- Where: `src/11b-backup.js:244-262` (merge/overwrite: `out = mine.map(p=>p.raw)` … `JSON.stringify(out)`),
  `:233-236` (replace with a pick list, which **the dialog always passes**, because every box starts ticked, `:466,493`);
  `src/12-boot.js:212-219` (reader and writer of `{id:{name,ts,data}}`); `tests/backup-smoke.js:25-28,59,66,72`
  (seeds an array, a shape the Planner never writes)
- Problem (V, reproduced): after "⬆ Visszatöltés" in any mode, `villanyterv_projects_v1` becomes a JSON **array**
  without ids. After the reload, `renderProjects` lists the entries as "0", "1". `CURRENT_KEY` no longer resolves.
  `saveProject` sets `ix['p…']` on an array, which `JSON.stringify` drops, but the HUD still says "Mentve: …". Every
  new named save from then on is lost, and libraries already restored on the Founder's machines are in this state today.
  The repro: `node docs/night-review/observer/tools/planner-backup-merge-repro.js` prints `library is array : true`
  and `new project "pnew1" persisted: false`.
- Plan:
  1. In `apply()`, build `out` as an **object**: `const out={}; mine.forEach(p=>{out[p.id]=p.raw;});`. In the
     bundle loop, use `out[p.id]=p.raw` (count added, replaced and skipped as now). Do the same in the replace+pick
     branch: `keep` becomes `{}` keyed by `p.id`.
  2. Repair damaged libraries on read. In `12-boot.js` `loadProjIndex`, if the parsed value is an array, convert it
     to `{[p.id||('r'+i+'_'+(p.ts||0))]: p}`, drop any `id` field from the entry, write it back once, and keep it.
     Put the same normalisation in `11b-backup.js` `currentProjects()`, so both sides agree.
  3. `tests/backup-smoke.js`: seed the **real** shape `{pelda:{name,ts,data},mintafalu:{…}}`. Keep one extra case
     seeded as an array (legacy). After every `apply`, assert `!Array.isArray(JSON.parse(store.get(KEY)))` and that a
     following `ix['pX']=…; setItem(JSON.stringify(ix))` survives. End with `process.exitCode = failed ? 1 : 0`.
  4. Rename `tests/backup-smoke.js` → `tests/spec-11b-backup.js` and print `ALL PASS (n)` / `n FAILED`, so the runner
     picks it up. It needs no jsdom.
- Done when: `node docs/night-review/observer/tools/planner-backup-merge-repro.js` prints `ok` and exits 0;
  `node Planner/projects/varler-planner/tests/spec-11b-backup.js` prints `ALL PASS`; `npm test` in the main checkout
  stays green.
- Tag: NIGHT-OK

### OBS-planner-src-02  Reloading an unsaved workspace half-wipes it, and the autosave then overwrites the good copy
- Priority: P0 · Effort: S · Risk: medium (boot order)
- Where: `src/12-boot.js:410` (`restoreSession()` runs synchronously at load), `:379` + `:365-378` (`initWorkspace`
  runs afterwards via `setTimeout(…,0)`), `:377` (`loadBuilding(blankBuilding())` without `keep`), `00-core.js:214-221`
  (`!keep` clears `cables, devices, notes, measures, openings` and replaces walls and rooms), `04-render.js:1184`
- Problem (R): a returning user (`villanyterv_seeded_v1` set) who works without a named project, or after "Üres
  munkaterület", has the work autosaved to `villanyterv_autosave_v1`. On reload, `restoreSession` brings it back and
  says "Munkamenet visszaállítva.". Then `initWorkspace` finds no `CURRENT_KEY`, loads a blank building and clears
  devices, cables, notes, measures and openings. Paths, floors and objects stay, orphaned. The next `draw()` schedules
  `saveSession`, which overwrites the autosave with this mixed state 1.2 s later. Not reproduced: no jsdom here.
- Plan:
  1. **Write the test first**: `tests/spec-120-reload-unsaved.js` (jsdom, pattern of `spec-13-round2-fixes.js`). Seed
     `localStorage` *before* the page script runs (`beforeParse(w){w.localStorage.setItem(...)}`) with
     `villanyterv_seeded_v1='1'`, no `villanyterv_current_v1`, and an autosave holding one wall, one device and one path.
     Wait 1.5 s, then assert the wall, device and path are present and the stored autosave still holds the device.
     **It must be red before the fix.** If it is green, the analysis is wrong: stop and report.
  2. Fix: at `:410`, `const sessionRestored=restoreSession();` (a top-level `let` declared before `initWorkspace` is
     defined, to avoid the TDZ). In `initWorkspace`, `else if(!sessionRestored){loadBuilding(blankBuilding());}`.
  3. Golden must not change (`node tests/golden.js`), because golden does not reload.
- Done when: the new spec is green, `npm test` is all green in the main checkout, and in a browser the steps "draw a
  wall and a socket without saving, then F5" keep both.
- Tag: NIGHT-OK (only if QUALITY can run jsdom; step 1 decides)

### OBS-planner-src-03  A full-size background plan fills the storage quota; after that nothing saves
- Priority: P1 · Effort: S–M · Risk: low
- Where: `src/10-lamps.js:374-378` (`state.bg={src:r.result,…}`, the original file as base64), `12-boot.js:213,303`
  (the alert on every tick on one branch, silence on the other), `11b-backup.js:417-418` (shows the total size, the only
  place it is visible)
- Problem (V by reading; the quota size is browser-dependent and unverified): a scanned plan or phone photo of 3–6 MB
  becomes 4–8 MB of base64 inside `state`, and so inside **every** save of that project into the one library key. Once
  the key exceeds the origin's quota (about 5 MB in Chromium), `setItem` throws. In a named project the user gets "Nem
  sikerült menteni (tár megtelt?)" as an `alert` every 1.2 s of editing. In the unsaved workspace nothing is said at
  all. Lamp thumbnails and sketch photos are already shrunk (`10-lamps.js:105,109`, `08ca:121-126`); the background is
  not.
- Plan:
  1. In `loadBgImage`, downscale through a canvas to at most 4000 px on the long side, as JPEG 0.85 (reuse
     `lampShrinkImage` or `skiThumb` with a larger max), and keep `w/h` from the original aspect.
  2. In `saveSession` and `saveProjIndex`, catch `QuotaExceededError` once. Show a persistent HUD/banner line: "A
     böngésző tárhelye megtelt — a terv NINCS mentve. Teljes mentés fájlba: 🗄". Do not `alert` again until the next
     success.
  3. Show the project's stored size next to its name in the Projektek list when it is over 1 MB.
- Done when: loading a 6 MB JPEG as the background leaves `localStorage.getItem('villanyterv_projects_v1').length`
  under 2,000,000 (browser check). Filling `localStorage` artificially shows one banner and no repeated alerts.

### OBS-planner-src-04  Projects live in one browser and one origin, invisibly; three ways in mean three libraries
- Priority: P1 · Effort: M · Risk: low
- Where: `launcher/vrg-menu.json:103,152,188` (file:// via START 1 and P/W, http://localhost:8131 via O 1),
  `vrg-catalog.json:95` (the Asztal opens it as an app, a further origin, unverified); `src/11b-backup.js:382-387,406`;
  `src/12-boot.js:283-292`
- Problem: the same `varler_planner.html` opened by START 1 in Zen, by START 1 in Opera GX, by :8131, or by the Asztal
  shows four different project lists. The only hint is in the backup dialog ("valószínűleg egy másik böngészőprofilban
  van"). Clearing a browser profile deletes every project, and nothing reminds the user to make a "Teljes mentés".
  The dialog's after-save text still refers to the pendrive `data/projects/` folder.
- Plan:
  1. Decision **Q-P1**: one canonical way to open the Planner for real work. **A**: START 1 (file://) in one named
     browser. B: the :8131 server.
  2. Under the Projektek list, one muted line: "Tárolás: <browser> · <file:// | localhost:8131> · utolsó teljes mentés:
     <date | még soha>". The browser name comes from `navigator.userAgentData` or the UA.
  3. When the newest project `ts` is later than `varler_backup_last` + 7 days, show a dismissible line: "7 napja nincs
     teljes mentés — 🗄 Teljes mentés…".
  4. Replace the after-save text (`:406`) with "Elmentve: … Tedd a munka mappájába (jobs\\<munka>) vagy a Shared
     mappába." (Q-P1 confirms the folder).
- Done when: each of the three entry points shows its own origin in the line, and a project untouched by backup for
  over 7 days shows the reminder.

### OBS-planner-src-05  Loading is not transactional: a failed load can autosave a blank workspace into the previous project
- Priority: P1 · Effort: S · Risk: low
- Where: `src/12-boot.js:236-239` (`hardResetWorkspace()`, then `applyProjectData(p.data)`; `currentProjId` changes
  only after success), `:277-282` (import: `saveProject` *before* the payload is known to load), `00-core.js:214`
  (`o.center[0]` throws on a building without `center`)
- Problem (R): if `applyProjectData` throws for a stored entry, the workspace has already been cleared, and
  `currentProjId` still names the project that was open before. A stored entry can be corrupt after 01, or after an
  import of e.g. `{"building":{"name":"x"}}`. The next `draw()` autosaves the cleared or half-loaded workspace **into
  that previous project**. An import that fails leaves a junk "Importált terv" entry behind.
- Plan:
  1. `loadProject(id)`: remember `prev=currentProjId`. Wrap reset and apply in `try`. On failure: `alert('A terv nem
     tölthető be: '+name+' — a korábbi terv marad.')`, then `hardResetWorkspace()` and `applyProjectData(ix[prev].data)`
     (or `newBlankProject()` when there was none), and keep `currentProjId=prev`.
  2. `importProjectFile`: try `applyProjectData(payload)` on a fresh reset first. Only on success call `saveProject`.
     On failure, remove nothing (no entry was made) and restore as in step 1. This complements OBS-overview-03.
- Done when: a jsdom spec stores project A with a device and an entry B `{data:{building:{name:'x'}}}`, loads A, then
  loads B (alert stubbed), then calls `saveSession()`, and asserts that A still has its device and `currentProjId` is A.
- Tag: NIGHT-OK

### OBS-planner-src-06  `esc()` does not escape quotes; image sources and dialog names are inserted raw
- Priority: P2 · Effort: S · Risk: low
- Where: `src/04-render.js:1186`; 54 sites matching `="${esc(` in 26 files; `10-lamps.js:76,126,176,373`;
  `08ca-sketch-import.js:143`; `11b-backup.js:324-328` (`el()` → `innerHTML`), `:392,451,469,500-501`
- Problem (V): a project, room or object name containing `"` truncates its input value (for example "Szekrény 60"
  TV" in `objDimModal`, `12-boot.js:201`) and can inject an attribute. A crafted `.vplan.json` or sketch package with
  `state.bg.src` / `thumb` = `x" onerror="…` runs script in the page. Separately, `esc(5)` throws, because `(t||'')`
  keeps a number.
- Plan:
  1. `function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}`
  2. Add `function imgSrc(u){return /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(String(u||''))?u:'';}`
     next to `esc`, and use it at the five image sinks listed above.
  3. In `11b-backup.js`, give `el()` a text variant (`elT(tag,cls,text)` using `textContent`) and use it for
     `p.name`, `file.name`, `b.app` and `err.message`.
  4. Extend `tests/spec-71-security.js`: a project with a name containing `"` and `<img>`, and `state.bg.src` with an
     `onerror` payload. Assert that no element gets an `onerror` attribute and that the input value round-trips.
- Done when: spec-71 is green with the new cases. `node tests/golden.js` prints `GOLDEN OK`. If it prints `CHANGED`,
  check that the only differences are `&quot;`/`&#39;` inside text; then run `--golden-update` and say so in the commit.
- Tag: NIGHT-OK

### OBS-planner-src-07  `bom.csv` garbles in Hungarian Excel
- Priority: P2 · Effort: S · Risk: low
- Where: `src/05-totals.js:54-55`, `src/11-controls.js:245` (fixed name `bom.csv`); compare `10b-notes.js:432`, which
  already writes `'﻿'`
- Problem (V by reading; Excel's date reading is unverified): with no BOM, Excel opens the file as ANSI, so "Kábel –
  Világítás" garbles. Quantities like `12.5` are written with a decimal point, which hu-HU Excel does not read as a
  number. Names are not quoted, so a `;` in a name shifts columns. Every export is named `bom.csv`.
- Plan: 1. Start with `'﻿'`. 2. Write qty and price as `String(x).replace('.',',')`. 3. Quote a field when it
   contains `;`, `"` or a newline, doubling the inner quotes. 4. Name the file
   `(B.name||'terv').replace(/[^\w\-]+/g,'_')+'_anyaglista.csv'`. 5. Add the same three checks to a spec (the Planner
   loaded in jsdom; call `bomCSV()` on a fixture whose name contains `;`).
- Done when: the spec asserts that the CSV starts with `﻿`, has no `\d\.\d` in the qty column, and a name with
  `;` stays one field.
- Tag: NIGHT-OK

### OBS-planner-src-08  Eight test files never run; two have rotted; smoke tests cannot fail the build
- Priority: P2 · Effort: S · Risk: low
- Where: `tests/run.js:10` (`/^spec-.*\.js$/` only); `tests/backup-smoke.js`, `control-bridge-smoke.js:24-25`,
  `link-smoke.js`, `linkpanel-smoke.js`, `notes-smoke.js`, `phone-proto-smoke.js`, `qr-menu-smoke.js`,
  `qr-net-smoke.js:60`
- Problem (V, run tonight): six pass when run by hand (backup 27, link 22, linkpanel 27, notes 41, phone-proto 39,
  qr-menu 16 checks). `control-bridge-smoke` crashes because it reads `07a-link.js` relative to the cwd.
  `qr-net-smoke` crashes with `has is not a function`. They print `n/m passed` and exit 0 even with FAILs, so nothing
  would notice.
- Plan:
  1. `control-bridge-smoke.js:24-25`: `path.join(__dirname,'..','src','07a-link.js')`, and the same for `07b`.
  2. `qr-net-smoke.js`: read lines 40-60. If `has` was a helper that the tested module no longer exports, rewrite the
     assertion against the current export. If the feature is gone, move the file to `tests/attic/` with a one-line
     README.
  3. `run.js`: also collect `/-smoke\.js$/`, with `done:/(\d+)\/(\d+) passed/`. Count a suite as ok only when both
     numbers are equal. Print the smoke suites in their own block.
  4. Give each smoke file `process.exitCode = (pass===total)?0:1`.
- Done when: `node tests/run.js` lists 8 smoke suites (7 if `backup-smoke` became a spec under 01), all ok, in the main checkout. Breaking one assertion on purpose
  turns the run red.
- Tag: NIGHT-OK

### OBS-planner-src-09  `build.js --check` checks nothing by default; add a real freshness mode
- Priority: P2 · Effort: S · Risk: low
- Where: `build.js:121-144` (it always writes `dist` first; with no `planner.html`, it prints "no reference file" and
  exits 0); `docs/night-review/observer/tools/planner-dist-fresh.js` (a working model, 28 lines)
- Problem (V): CLAUDE.md calls `--check` "the project's substitute for 'did I break anything structurally'", but in
  every checkout I can see it compares against a file that does not exist and passes. There is also no "is the
  committed `dist` current?" mode, which OBS-overview-05 needs.
- Plan: 1. Add `--fresh`: build in memory (split `build()` into `render()` + write), compare with
   `dist/varler_planner.html`, **write nothing**, print `FRESH`/`STALE (first diff at …)`, and exit 0 or 1.
   2. `--check` with no reference: print "nincs referencia (planner.html / $REF) — semmit sem ellenőriztem" and exit 2.
   3. Update CLAUDE.md's command list (the Planner's CLAUDE.md is outside `src/`, so QUALITY decides; a one-line
   change).
- Done when: `node Planner/projects/varler-planner/build.js --fresh` exits 0 on a clean tree, and exits 1 after a
  comment is appended to any `src/*.js`; `git status` shows `dist` untouched by `--fresh`.
- Tag: NIGHT-OK

### OBS-planner-src-10  Two tabs on one project overwrite each other; closing within 1.2 s loses the last edit
- Priority: P2 · Effort: S (step 1) / M (step 2) · Risk: low
- Where: `src/12-boot.js:303-304`; no `pagehide`/`beforeunload`/`storage` listener in `src/` (V, grep)
- Problem: each tab autosaves its own in-memory copy of `currentProjId` into the shared library, so the last writer
  wins without a word. An edit followed by closing the tab within 1.2 s is never saved.
- Plan: 1. `addEventListener('pagehide',()=>{clearTimeout(saveTimer);saveSession();})`. 2. A `storage` listener: when
   another tab writes `villanyterv_projects_v1` and the entry for `currentProjId` has a newer `ts` than this tab's last
   save, show a HUD warning "Ez a terv egy másik lapon is változott — a következő mentés felülírja." (wording to be
   confirmed).
- Done when: (1) a jsdom spec that edits, then dispatches `pagehide`, finds the edit in storage at once.
  (2) Manual check with two tabs.
- Tag: NIGHT-OK (step 1 only)

### OBS-planner-src-11  Docs and version text out of date
- Priority: P3 · Effort: S · Risk: low
- Where: `README.md:9` ("595 assertions"), `:22` (links a missing `tests/README.md`), `:24-30` (the 1.0.0 status);
  `src/06-wall-editor.js:387` (`VERSION='1.0.0'`); `11b-backup.js:406` (pendrive text, handled in 04)
- Plan: 1. README: "119 suites, 3900+ assertions, 70 golden renders"; replace the dead link with
   `docs/PRIMER.md`. Replace "Status" with two lines: where the projects live (browser localStorage; see "🗄 Teljes
   mentés") and the current work pointer (`GO-PLANNER.md`). 2. Decision **Q-P2**: bump `VERSION` at every
   user-visible release (e.g. 1.2.0 now), so that the bundle's "planner X (most: Y)" means something.
- Done when: every relative link in `README.md` resolves (`grep -o 'docs/[^ `)]*\|tests/[^ `)]*'` → each path exists).
- Tag: NIGHT-OK (step 1 only)

### OBS-planner-src-12  Dead English panel matchers and other leftovers
- Priority: P3 · Effort: S · Risk: medium (panel ids persist in layouts)
- Where: `src/12-boot.js:391-408` (`PANELS_DEF` matches "Tools", "Layers", "Path (", …, but the headings in
  `shell.html:524-759` are now Hungarian, so most fall through to `h3.slice(0,7)`); `src/modules.json`
  (OBS-overview-16); 95 empty `catch{}`
- Plan: 1. Grep for readers of `PANELS[i].label`. If the labels show anywhere, rewrite `PANELS_DEF.m` against the
   Hungarian headings; if not, delete `PANELS_DEF` and `matchPanel`. **Keep `pid`** (`el.dataset.pid||pslug(h3)`)
   unchanged, because stored layouts key on it. 2. Leave the catches. Do 03 step 2 for the storage ones.
- Done when: `npm test` is green, and a stored panel layout from before the change still applies (spec-62-panels).

## Open decisions for the Founder

- **Q-P1** How the Planner is opened for real work: **A** START 1 (file://) in one named browser, with the storage line
  of 04 · B always through the :8131 server.
- **Q-P2** Version numbers: **A** bump `VERSION` at each user-visible release · B leave 1.0.0.
- **Q-P3** CSV numbers: **A** a decimal comma (Hungarian Excel) · B a decimal point (other tools read it). 07 assumes A.

## Proposed order (QUALITY tonight)

01 → 05 → 08 → 09 → 06 → 07 → 02 (only with jsdom available) → 10 step 1 → 11 step 1. Then, with the Founder: 03, 04
(Q-P1), 12.

## What was not done

- The 119 jsdom suites did not run (no `node_modules` in this worktree; borrowing from the main checkout is out of
  bounds). 02 and 05 are therefore verified by reading only, and each plan starts with a red-first test.
- No browser was opened. The quota numbers in 03 and Excel's date reading in 07 are unverified.
- `tools/` (relay, serve.js, baseline) is outside this part's paths. Only references to it are made here.
- Blocked by the headless permission classifier, and not retried: a `cd …&&ls` compound, a PowerShell size measure
  with `$()`, and a `for` loop over the smoke files. I ran the smoke files one call at a time instead.
