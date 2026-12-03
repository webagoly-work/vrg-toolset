# 03 · Inventory (Készlet) — observer review

*Observer, night of 2026-11-30, part 03/31, attempt 1. Worktree `wt/night-observer` at `81f45f71`. Read-only on code.
**(V)** = I checked it by reading the code or running something. **(unverified)** = inference. Cross-cutting items already
in `00-overview.md` are referred to by id (`OBS-overview-NN`) and not repeated.*

## Verdict

Inventory is the best-built program in the repo so far: small ES modules behind one composition root, zero dependencies,
a hard vendor choke point, honest previews before every write, and 201/201 green tests. The catalogue side is fit for daily
use. **The user-data side is not yet safe.** Order lists, projects, notes and the finance log exist only in one browser's
`localStorage`, and that store is different for each way the app is opened. Two bugs can destroy that store without a
message. (1) A saved document that this build cannot migrate is replaced by an empty one on the first click (reproduced).
(2) Two open tabs overwrite each other's work. **The biggest risk:** the Founder builds a job's order list, opens
the app again from another door (or an older copy), and the list is either missing or gets overwritten. Nothing backs it up
unless the Founder presses "Saját adatok mentése fájlba". Fix 01, 02, 05, 06 and 11 tonight. Decide Q-inv-1 (one door + automatic
backup) in the morning.

## Scorecard

| Area | Score | Reason |
|---|---:|---|
| Usability | 4 | Clear Hungarian UI; every write is previewed and confirmed. A revised plan cannot be re-imported into its project. One English phase label remains. |
| Reliability | 2 | Corrupt JSON is quarantined well, but an unmigratable document is wiped (V, repro). Tabs overwrite each other. User data is per door and has no backup. |
| Code health | 4 | Clean module boundaries, one composition root, vendor access through `core/vendors.js` only. Small issues: the bundler has no `--check`, a hard-coded item count, and the old raw-data path. |
| Tests | 4 | 201/201 green in 1.7 s (V). Core is well covered. Not covered: the app boot path (where the wipe happens), the panels, the `tools/` pipeline, and a Planner fixture as the Planner really writes it. |
| Security | 3 | The page cannot reach the network (a test enforces it) and imports are sanitised. The dev server dies from one malformed URL (V), listens on the LAN (`OBS-overview-02`), and serves negotiated prices. |

## 1. Usage sanity check

**How it is reached (V).**
- START **6** opens `{inventory}\dist\vrg-inventory.html` from the filesystem (check-start: `ok`).
- START **I** has B build, T test, S server :8123, P árellenőrzés, V, O.
- START **A→2** opens the same file in Zen inside a tab group.
- Server **O→2** serves `dist/` on :8123.
- Catalog entry `inventory` (`launch.act: s:6`, `dock: true`). It also shows in the Asztal (how the Asztal opens it is unverified).

All paths resolve. In this worktree, `check-start` reports only the known worktree false errors (`OBS-overview-07`); the
Inventory rows are ok.

**Main jobs, walked through the code:**

| Job | Flow | Result |
|---|---|---|
| Browse / search the catalogue | `store.query` → virtualised table → detail drawer | Works; 221 items; unknown values sink when sorted. |
| Build an order list | `+` in Lista column → `lists.add` → autosave 400 ms (`persistence.js:101`) | Works. A list holds ids + quantities only. An item that disappears from the catalogue is reported, not dropped. |
| Import a Planner plan | Projektek → `.vplan.json` → `parsePlan` → new project + list | Works for 5 device types and 5 build keys. Build-key mismatch: `OBS-overview-04`. Device types the Planner writes but Inventory does not map: OBS-inventory-10. **A revised plan always creates a second project**: OBS-inventory-09. |
| Fill from favourites | `autofillPlan` → confirm preview → `lists.add` | Works; nothing is written before the confirm. |
| Export / order text | Export panel, 6 formats; vendor order refuses without a vendor | Works (export tests green). |
| Price check | START I→P → `tools/pricecheck.js` → JSON → Árellenőrzés → diff → Apply | Works with network. Applying writes a **relative** product URL over the absolute one (OBS-inventory-05). With no network it runs ~75 s, then writes a file of nulls (OBS-inventory-06). |
| QR | list/item → Nayuki encoder; a compact code pasted back opens as a new list | Works in tests. Scanning on a real phone is untested (the README says so honestly). |
| Back up own data | Saját adatok → export / import / reset | Works. The confirm texts understate what import and reset destroy (OBS-inventory-11). |
| Rebuild the catalogue | `npm run data` | **Broken on this PC (unverified):** the default raw path `H:/_inbox/database_emails` predates the re-root, and a missing folder crashes `build.js:17` with a stack trace (OBS-inventory-07). |

**Bad input, missing file, no network, first run, crash halfway:**
- **Bad file input** is handled well (V): every `FileReader` path has `try/catch` and a Hungarian message
  (`projects/panel.js:39-44`, `pricecheck/panel.js:44-53`, `userdata/panel.js:64-71`). A wrong format id is refused.
- **First run, empty data** (V): a clear empty state ("Még nincs projekt. Importálj egy Planner mentést…"). There is a
  "nincs helyi mentés" badge when storage is unavailable.
- **Crash halfway** (V): unparsable JSON in storage is copied to `userdata.corrupt.<ts>` before removal
  (`persistence.js:44-47`). **However**, valid JSON that `createUserData` rejects is *not* copied. `app.js:62-68`
  falls back to an empty document, and the next autosave writes the empty document over the saved one. This is
  reproduced by `docs/night-review/observer/tools/inventory-userdata-wipe.mjs`, which prints `lists after: 0 (were 1)`,
  `quarantine: (none)` and exits 1 (OBS-inventory-01).
- **No network:** the page itself never needs the network (enforced by `bundle.test.js:32`). The price-check tool does
  need it (OBS-inventory-06).

**Docs vs code.** README is accurate on features and numbers (201 tests, 221 items). Where it drifts:
- "Double-click `dist/vrg-inventory.html`. No server" says nothing about each door having its own data. `build/serve.js:3-5`
  says localStorage is "unavailable or restricted" on `file://`. In Chromium, `file://` storage does work, but it is
  separate from `http://localhost:8123` (OBS-inventory-04).
- The raw-data path is the pre-re-root one (`README.md:360`).

**Hungarian UI.** Consistent and natural. Two leftovers:
- `app.js:48` "(Phase 6)" (English, and stale: the app is at Phase 10).
- An English error from `migrateUserData` ("no migration path from userdata schema_version …") reaches the import
  message (`userdata.js:100` via `userdata/panel.js:71`).

The app's title "VRG Készlet-adatbázis" differs from START's "Készlet / Inventory". That is fine.

## 2. Professional review

**Architecture.**
- `src/core` holds the pure logic: store, schema, vendors, lists, userdata, pricing, pricecheck, plannerimport, qr.
- `src/features/*` holds the DOM panels; `src/ui` the DOM helpers.
- `app.js` is wiring only.
- `build/bundle.js` is a ~190-line, zero-dependency ESM→single-file bundler. It rejects a banned ES subset and checks
  that no `import`/`export` survives.
- `tools/` is the separate CommonJS extraction pipeline (e-mails, PDFs, xlsx, vendor JSON-LD).

The boundaries are real: tests import core modules directly, and the vendor choke point (`schema.js` throws on a direct
`vendors.*` read) is tested. The weak spot is `app.js:52-74`. The one piece of boot logic that decides whether saved data
survives lives in the untestable composition root.

**Duplication with other VRG programs.**
- `core/qr.js`: one of four copies of the Nayuki encoder (`OBS-overview-14`). Here a test pins it to the Planner's
  smoke result, which is better than the other copies have.
- `core/plannerimport.js`: one of five quantity engines (`OBS-overview-10`), tested only against hand-made fixtures
  (`OBS-overview-04`).
- `build/serve.js`: one of ~7 hand-copied static servers (`OBS-overview-14`), with the same `startsWith(ROOT)` guard
  shape as the Planner's (`OBS-overview-01`).
- `data/vrg-inventory.json`: also baked into the Browser (`Browser/src/app/work.js:5,146`). The Browser's freshness is
  `OBS-overview-05/06`.
- **Envelope style.** User data and price checks use `schema` + `schema_version` (semver string). This is a **fifth**
  style that the overview's list of four misses. Add it to the `docs/FORMATS.md` table in `OBS-overview-15`. Do not
  change it (the CLAUDE.md format rule keeps existing styles).

**Error handling.** Good at every file boundary. Weak at the boot boundary (01) and in the tools: `build.js:17` crashes
on a missing folder, and `pricecheck.js:74` has no timeout and no fail-fast.

**Security.**
- The page: no network APIs (tested). Imports are whitelisted field by field (`userdata.js:112-265`,
  `pricecheck.js:22-63`), and `textContent` is used throughout `ui/dom.js`. V by grep: the only `innerHTML` in `src/` is
  `qr/panel.js:221`, which inserts the encoder's own SVG (only path/rect markup, no user text).
- The dev server: listens on every interface (`OBS-overview-02`). One `GET /%` kills it (OBS-inventory-02, V).
- Business data: the dist embeds negotiated net unit prices, list prices, discount percentages and the full price
  history. `START 6` is flagged `"otg": true`, so the portable/showcase kit may carry it (unverified what OTG copies).
  :8123 serves it to the LAN (OBS-inventory-15).
- Privacy: the anonymised labels in `data/` will come back on the next `npm run data` (OBS-inventory-08).

**Performance.** No concern at 221 items: a virtualised table (~33 DOM rows), a 630 KB single file, and the whole
catalogue fits in one QR at 53 %.

**Tests (V).** `npm test` in `Inventory`: **201 pass, 0 fail, 1.7 s**. `bundle.test.js:22` rebuilds the tracked
`dist/vrg-inventory.html` as a side effect. After the run `git status` was clean, so the committed dist is fresh and the
build is deterministic. But no test can detect a stale dist, because the test always rebuilds first (OBS-inventory-12).
Untested: `app.js` boot, every `features/*/panel.js`, `tools/*.js` (pricecheck, build, export).

**Maintainability.** High. The docs (`AI-CONTEXT.md`, `DEV-PLAN.md`) are thorough, and the code comments explain *why*.
A hard-coded `221` in `bundle.test.js:58` will go red on the next data rebuild for no real reason.

## 3. Actions (highest priority first)

### OBS-inventory-01  A saved document the app cannot migrate is wiped on the first click
- Priority: P0 · Effort: S · Risk: low
- Where: `Inventory/src/app.js:58-74`; `Inventory/src/core/userdata.js:95-105,355-356`; `Inventory/src/core/persistence.js:31-50`
- Problem: `createUserData(saved)` throws for any `schema_version` it has no migration for. Examples: a document written
  by a newer build (the next schema bump), or an older copy of the page (OTG kit, Zen group, an archived dist) opened on
  the same origin after an upgrade. `app.js:62-68` then silently starts an empty document. The next change, even a
  single star, autosaves the empty document over the saved one. All lists, projects and the finance log are gone, with
  no quarantine copy and no message. The error only goes to `console.warn`. Reproduced (V):
  `node docs/night-review/observer/tools/inventory-userdata-wipe.mjs` prints `lists after: 0 (were 1)` and exits 1.
- Plan:
  1. Add `loadUserData(storage, key)` to `core/userdata.js` (or `core/persistence.js`). It returns
     `{ userdata, readOnly, problem }`:
     - Read the raw value.
     - If `createUserData(raw)` throws: copy the raw JSON to `key + '.unreadable.' + Date.now()` (the same pattern as
       `.corrupt.`), and return an empty document with `readOnly: true` and `problem: <message>`.
  2. In `app.js`, use it. When `readOnly`:
     - Do **not** wire `userdata.onChange(() => autosaveUser.schedule())`.
     - Add a header badge `warn-badge` with the text
       `A mentett saját adatok ezzel a verzióval nem olvashatók — nem mentek semmit. Használd az újabb verziót, vagy a Saját adatok → Importálás menüt.`
  3. Add `test/boot.test.js`:
     - Seed a fake backend with `schema_version: '1.5.0'`. Expect `readOnly: true`, one `.unreadable.` key, and the
       original value still under the main key after a `userdata.set` + flush.
     - Seed a valid 1.4.0 document. Expect normal mode.
  4. Update the repro script's simulated boot to call `loadUserData` (the script lives under `docs/night-review/observer/tools/`,
     QUALITY may copy it into `Inventory/test/`).
- Done when: `npm test` in `Inventory` is green with the new boot test, and the equivalent of the repro against
  `loadUserData` keeps the list (exit 0).
- Tag: NIGHT-OK

### OBS-inventory-02  One malformed URL kills the :8123 dev server
- Priority: P1 · Effort: S · Risk: low
- Where: `Inventory/build/serve.js:23-26`
- Problem: `decodeURIComponent` throws on `/%` (or any bad escape) inside the request handler. The throw is uncaught,
  so the process exits. Because the server listens on every interface, anyone on the LAN can stop it. A mistyped URL
  does the same. The `startsWith(ROOT)` guard also accepts a sibling folder whose name starts with `dist`. Reproduced
  (V): `node docs/night-review/observer/tools/inventory-serve-crash.js` prints `GET /% -> ERR ECONNRESET`,
  `server gone (exit code 1)` and exits 1.
- Plan:
  1. Wrap the decode in `try { … } catch { res.writeHead(400).end('bad request'); return; }`.
  2. Guard with `if (file !== ROOT && !file.startsWith(ROOT + path.sep))`.
  3. Leave the bind to `OBS-overview-02` (the decision is there).
- Done when: `node docs/night-review/observer/tools/inventory-serve-crash.js` exits 0 (`GET /% -> 400`, then `GET / -> 200`).
- Tag: NIGHT-OK

### OBS-inventory-03  Two open tabs overwrite each other's lists
- Priority: P1 · Effort: M · Risk: medium
- Where: `Inventory/src/app.js:72-74,234-237`; `Inventory/src/core/persistence.js:101-129`
- Problem: each tab keeps the whole user document in memory and autosaves all of it. There is no `storage` event
  listener (V: grep finds none in `src/`). Tab A adds 10 lines to "Kovács fürdő". Tab B, opened earlier, then changes a
  note. B's save writes its stale copy, and A's 10 lines are gone. A second tab is easy to get: START 6 twice, or the
  Asztal and a browser on the same origin.
- Plan:
  1. Keep the `updated` stamp of the document as loaded or last saved by *this* tab.
  2. In `createAutosave`'s `flush`, read the stored `updated` first. If it is newer than this tab's stamp, do not
     write. Copy this tab's state to `userdata.conflict.<ts>` and call `onConflict`.
  3. In `app.js`, listen to `window.addEventListener('storage', e => e.key === 'vrg.inventory.userdata' …)`.
     - With no pending local change: reload `userdata` from storage and re-render.
     - With a pending change: show a badge "Másik ablakban is módosítottad — töltsd újra az oldalt (a mostani változásod a Saját adatok alatt megmaradt)".
  4. Test with two `createStorage` instances over one fake backend.
- Done when: a new test shows that tab A's later write is not lost when tab B flushes a stale document, and that the
  conflict copy exists.

### OBS-inventory-04  The order lists live in one browser store per door, and nothing backs them up
- Priority: P1 · Effort: M · Risk: low
- Where: `launcher/vrg-menu.json:104,157,209,384-391`; `Inventory/src/core/persistence.js:9`; `Inventory/src/features/userdata/panel.js:45-55`; `Inventory/README.md:14,326-348`
- Problem: localStorage is per browser, per profile and per origin. These doors give **separate, invisible** stores of
  the same lists and projects:
  - START 6: the default browser, `file://`.
  - START A→2: Zen, `file://`, another profile.
  - START O→2 / I→S: `http://localhost:8123`.
  - The Asztal (unverified how it loads the page).

  Data lives outside the repo, in a browser profile that BACKUP does not mirror (`OBS-overview-09`). The only backup is
  the manual "Saját adatok mentése fájlba". In practice, the Founder makes a list in one door and later "loses" it in
  another. A browser reset loses it for good.
- Plan:
  1. Decision Q-inv-1 (below): one canonical door.
  2. Show the store in the header: a small badge `mentés: file:// · <browser>` / `mentés: localhost:8123` (from
     `location.protocol + location.host`). The Founder can then see which copy they are in.
  3. Add a backup nudge: if user data changed and the last export is older than 7 days, show a button
     "⭳ Saját adatok mentése (utoljára: …)". Record export times in the existing `saveLog`.
  4. (With Q-inv-1 = A) Let `build/serve.js` accept `PUT /userdata` and write `H:\VRG\Full\jobs\…`. Better: write a
     folder inside the BACKUP set, bound to 127.0.0.1 only. The page then saves to disk when served, and falls back to
     localStorage from `file://`.
- Done when: the header names the store. After 7 days of changes without an export, the nudge shows (unit test on the
  date logic). With step 4, a list made at :8123 is in a file that `launcher/backup.ps1` copies.

### OBS-inventory-05  Applying a price check replaces absolute product links with relative ones
- Priority: P2 · Effort: S · Risk: low
- Where: `Inventory/tools/pricecheck.js:78` (`url: url.replace(BASE, '')`); `Inventory/src/core/pricecheck.js:56,96,130,144`
- Problem: the helper writes `url: "/kiseloszto-…"` for every item it priced successfully. `applyPlan` copies `e.url`
  into the overlay's `termek_link` and into the finance log's `forras_url`. After one Apply, the Termék link column, the
  CSV / order exports and the finance log carry a path without a host. The catalogue had
  `https://daniella.hu/…` (V, `data/vrg-inventory.json`). Failed rows keep the full URL, so one file mixes both forms.
- Plan:
  1. In `tools/pricecheck.js:78`, write the full `url` (drop the `.replace`).
  2. In `parseCheck`, resolve a relative `r.url` against `input.forras` (`new URL(r.url, input.forras).href` inside
     `try`). Drop a URL that is not `http(s):` after resolving. Old check files then heal too.
  3. Add a test to `pricecheck.test.js`: a file with `forras: 'https://daniella.hu'` and `url: '/x-id-1'` gives
     `termek_link === 'https://daniella.hu/x-id-1'` after `applyPlan`. A `javascript:` URL is dropped.
- Done when: `npm test` is green with the new test.
- Tag: NIGHT-OK

### OBS-inventory-06  The price-check helper has no timeout and no "no network" stop
- Priority: P2 · Effort: S · Risk: low
- Where: `Inventory/tools/pricecheck.js:71-101`
- Problem:
  - Offline, each of ~210 items fails on its own, with a 350 ms pause after each, so the run lasts over a minute. It
    then writes `price-check-<date>.json` full of `null` prices and prints "kész" as if it had succeeded.
  - A server that accepts the connection but never answers hangs the run for ever (`fetch` has no timeout).
  - START I→P runs it in its own window, so the Founder just sees a stuck or useless run.
- Plan:
  1. `fetch(url, { headers, signal: AbortSignal.timeout(15000) })`.
  2. Count consecutive *network* errors (not HTTP statuses). After 5, print
     `Nincs hálózat (vagy a daniella.hu nem elérhető) — nem írtam fájlt.` and `process.exit(2)` without writing.
  3. If `ok === 0` at the end, do not write the file. Exit 1 with `Egy árat sem sikerült beolvasni — nem írtam fájlt.`
  4. To keep it testable, move the loop into `async function runCheck(items, fetchImpl)` (exported when
     `require.main !== module`). Add `Inventory/test/pricecheck-tool.test.js` with a fake `fetchImpl` that throws
     `TypeError('fetch failed')`. The test needs `createRequire` because `tools/` is CommonJS.
- Done when: the new test shows that 5 network failures stop the run with exit code 2 and no file, and `npm test` is green.
- Tag: NIGHT-OK

### OBS-inventory-07  `npm run data` points at a folder from before the re-root and crashes when it is missing
- Priority: P2 · Effort: S · Risk: low
- Where: `Inventory/tools/paths.js:13`; `Inventory/tools/build.js:17`; `Inventory/tools/export.js:131`; `Inventory/README.md:360`
- Problem:
  - The default `H:/_inbox/database_emails` predates the 2026-10-27 re-root. The inbox is now `H:\VRG\Full\inbox`
    (CLAUDE.md drive layout); that the old path is gone is unverified, because this session cannot list `H:\`.
  - When the folder is missing, `readdirSync` throws a raw ENOENT stack.
  - When the folder holds only some of the e-mails, the pipeline rebuilds the catalogue from that subset and overwrites
    `data/` with fewer items. Nothing warns. Git can undo it, but lists then show missing items.
- Plan:
  1. Default `RAW` to `path.join(ROOT, '..', '..', 'inbox', 'database_emails')` (repo → Full), keeping `VRG_RAW_DIR`.
  2. In `build.js`, before `readdirSync`: if the folder is missing, print
     `Nincs nyers adatmappa: <path> — állítsd be: VRG_RAW_DIR=<mappa>`, then `process.exit(2)`.
  3. In `export.js`, before the writes: read the current `data/vrg-inventory.json`. If the new item count is lower, stop
     with `A katalógus <régi> → <új> tételre csökkenne — futtasd --allow-shrink kapcsolóval, ha szándékos.` and exit 3.
  4. Fix the README line.
- Done when: `VRG_RAW_DIR=Z:/nincs node Inventory/tools/build.js` prints the Hungarian line and exits 2. A grep for
  `_inbox` in `Inventory/` returns nothing. `npm test` is green.
- Tag: NIGHT-OK

### OBS-inventory-08  The privacy redaction is undone by the next data rebuild
- Priority: P2 · Effort: M · Risk: medium
- Where: `Inventory/tools/build.js`, `export.js`, `pdfrows.js`/`pdf2.js` (writes `pdfitems.json`), `hints.json`; commit `2a307d19`
- Problem: on 2026-11-28 the orderer's name, the place and the source labels were replaced in the **outputs**
  (`data/*.csv|json`, `pdfitems.json`, `hints.json`, the dist). The commit itself says "Rerunning the PDF extraction on
  the PC would write the original file names back". The pipeline still reads the raw e-mails and writes what it finds.
  So the next `npm run data` puts the personal words back into tracked files, and a routine commit publishes them to
  the remote again.
- Plan:
  1. Add a redaction step at the end of `export.js`. It reads replacement pairs from a gitignored local file (e.g.
     `Inventory/.cache/redact.json`, or `H:\VRG\Full\_admin\privacy\inventory-redact.json`), so the words are never
     tracked. If the file is missing, stop with a Hungarian message.
  2. Apply the same step to `pdfitems.json`, which the PDF tools write.
  3. Add `node tools/privacy-check.js`: scan `Inventory/data`, `tools/*.json` and `dist` for the words in that file.
     Exit 1 on a hit. Add it to START I as "Adatvédelmi ellenőrzés".
- Done when: after `npm run data` on the PC, `node Inventory/tools/privacy-check.js` exits 0 and `git diff` shows no
  restored names.

### OBS-inventory-09  A revised plan cannot replace the old plan in its project
- Priority: P2 · Effort: M · Risk: low
- Where: `Inventory/src/features/projects/panel.js:34-61,176`; `Inventory/src/core/projects.js:48-59`
- Problem: plans change several times per job. Each import calls `projects.create`. The new project gets a new, empty
  list, while the order list already built stays with the old project. To continue, the Founder has to rebuild the list
  or re-link it by hand. There is no UI for re-linking.
- Plan:
  1. Add a "⟳ Terv frissítése" button next to "Planner terv importálása" when a project is active. It uses the same
     parse, then `projects.update(p.id, { terv })`. The list stays.
  2. Before writing, show a diff in `confirm`: per requirement, old → new quantity, new ones, removed ones.
  3. When importing a plan whose `name` matches an existing project's `terv.nev`, ask "Frissíted a meglévő projektet?".
  4. Test: update keeps `listaId` and replaces `igenyek`.
- Done when: a test in `projects.test.js` covers the update. In the UI, re-importing the same plan with one more socket
  shows "Csatlakozóaljzat 36 → 37" and keeps the list.

### OBS-inventory-10  Most of the Planner's device types arrive as unlabelled "⚠" codes
- Priority: P2 · Effort: S · Risk: low (labels) / decision (categories)
- Where: `Inventory/src/core/plannerimport.js:17-25,130-139`; Planner `src/05z-icons.js:109-110`, `05y-client-preview.js:23-25`, `05h-rooms.js:54-59`
- Problem: the Planner writes `board, rbx, base, meter, entry, ssc, mdb, fire, eph, ep` as well as the five types that
  Inventory maps (V). Each unmapped type becomes a requirement whose label is the raw code. So the Founder sees "rbx ⚠"
  or "eph ⚠" with no category. The distribution board (`board`), the most expensive item on most jobs, is among them.
  This extends `OBS-overview-04`, which covers the build keys.
- Plan:
  1. Labels now: add a `DEVICE_LABELS` map that gives the Hungarian name for each Planner code, taken from the Planner's
     own label function (`05h-rooms.js`, `roomTypeLabel` or nearby). Use it as `cimke` for unknown types, keeping `⚠`.
  2. Categories: Decision Q-inv-2. Recommended: `board` → "Kiselosztók", `mdb` → the TV/SAT category, the rest stay ⚠.
  3. Test: a plan with `board` and `rbx` gets Hungarian labels, `ismeretlen: true`, and no raw codes.
- Done when: `npm test` is green and no requirement label equals a raw Planner type code.
- Tag: NIGHT-OK (step 1 and its test only; step 2 waits on Q-inv-2)

### OBS-inventory-11  Import and reset warnings understate what they destroy
- Priority: P2 · Effort: S · Risk: low
- Where: `Inventory/src/features/userdata/panel.js:75,78,88-90`
- Problem: "Importálás: N tétel saját adata … felülírja" counts only per-item notes. Import replaces **everything**:
  lists, projects, finance log, export profiles. Reset names "megjegyzések, kedvencek, jelölések, saját mezőértékek",
  but it also deletes every order list, project and the finance log (`userdata.reset()` → `emptyDoc()`). Neither keeps
  an undo copy.
- Plan:
  1. Build the confirm text from the current document, e.g.
     `Ez felülírja ezen a gépen: 4 lista, 2 projekt, 37 pénzügyi napló-bejegyzés, 12 tétel saját adata.`.
     Reset says `Törlöm ezen a gépen: …` with the same counts.
  2. Before `userdata.replace` / `reset`, write the current serialised document to `userdata.before-import.<ts>` /
     `userdata.before-reset.<ts>` through `storage.write`. Reset then must not `clearAll()` those keys: filter out
     `.before-` keys in `clearAll`, or clear only `userdata` and `ui`.
  3. Unit-test the count text as a pure function (`describeUserData(doc)` in `core/userdata.js`).
- Done when: a test asserts the text names lists, projects and log entries. After reset, a `userdata.before-reset.*`
  key exists in the fake backend.
- Tag: NIGHT-OK

### OBS-inventory-12  The bundler cannot tell a stale dist, and the bundle test pins today's item count
- Priority: P3 · Effort: S · Risk: low
- Where: `Inventory/build/bundle.js:182-185`; `Inventory/test/bundle.test.js:22-24,58`; `Inventory/package.json` scripts
- Problem: `npm test` rebuilds the tracked `dist/vrg-inventory.html` before it reads it, so it never sees a stale
  committed dist, and running a test writes a tracked file. `assert.equal(doc.items.length, 221)` goes red on any data
  rebuild that adds an item.
- Plan:
  1. `bundle.js --check`: build to a string, compare with the file on disk, and print `ok` or
     `STALE dist/vrg-inventory.html — fix: npm run build`. Exit 0 or 1 without writing.
  2. Add `"check:dist": "node build/bundle.js --check"`. List it for `OBS-overview-05`'s `check-fresh.js`.
  3. Replace `221` with the item count of `data/vrg-inventory.json`, read in the test.
- Done when: `node Inventory/build/bundle.js --check` exits 0 now, and exits 1 after a one-character edit in
  `src/ui/theme.css` (revert afterwards).
- Tag: NIGHT-OK

### OBS-inventory-13  Two UI strings: a stale English phase label and an English migration error
- Priority: P3 · Effort: S · Risk: low
- Where: `Inventory/src/app.js:48`; `Inventory/src/core/userdata.js:100,102`
- Plan:
  1. `app.js:48`: drop "(Phase 6)". The sentence becomes `A sárga számok a még begyűjtendő adatok.`.
  2. `userdata.js:100`: `'Ezt a saját-adat fájlt egy újabb (vagy ismeretlen) verzió írta: ' + d.schema_version + '. Frissítsd a Készletet.'`.
     Line 102: `'Saját adatok: a verzióátírás nem áll le.'`.
  3. Update any test that matches the old English text.
- Done when: a grep for `Phase` in `Inventory/src` returns nothing, and `npm test` is green.
- Tag: NIGHT-OK

### OBS-inventory-14  README: say where the data lives
- Priority: P3 · Effort: S · Risk: low
- Where: `Inventory/README.md:14,326-348,360`; `Inventory/build/serve.js:1-6`
- Plan:
  1. Under "Try it", add: every way of opening the app (START 6, Zen group, :8123) keeps its **own** lists. Use one,
     and export with "Saját adatok" regularly.
  2. Correct the `serve.js` header: `file://` storage works in Chromium but is separate from `localhost`.
  3. Raw path as in OBS-inventory-07.
- Done when: the README names the doors and the raw path; `grep -n "_inbox" Inventory/README.md` returns nothing.
- Tag: NIGHT-OK (after 07)

### OBS-inventory-15  Negotiated prices travel in the showcase kit and on the LAN
- Priority: P2 · Effort: M · Risk: low
- Where: `launcher/vrg-menu.json:157` (`"otg": true`); `Inventory/build/bundle.js` (embeds all of `data/vrg-inventory.json`); `Inventory/build/serve.js:35`
- Problem: the dist embeds the negotiated net unit prices, the vendor's list prices and discount percentages, and the
  price history per order. START 6 is marked for the OTG (portable / showcase) build. :8123 serves the same file to
  anyone on the LAN. This is business-confidential data in a file made to be shown (whether OTG copies it today is
  unverified).
- Plan:
  1. Decision Q-inv-3.
  2. With A: add a `bundle.js --public` mode that drops `vendors.*.netto_egysegar_huf`, `listaar*`, `engedmeny*` and
     the price history, and writes `dist/vrg-inventory-public.html`. Point the OTG entry at it. Add a test asserting
     that the public file contains no `netto_egysegar`.
- Done when: the public dist passes a grep for `netto_egysegar|engedmeny` with zero hits, and the OTG entry names it.

## 4. Open decisions for the Founder (A = recommended)

- **Q-inv-1** Which door owns the order lists:
  - **A:** the :8123 server, which saves user data to a file inside the BACKUP set (OBS-inventory-04 step 4); START 6
    opens `http://localhost:8123` and starts the server if needed.
  - B: `file://` in one browser only, plus the weekly export nudge.
- **Q-inv-2** Categories for Planner device types beyond the five:
  - **A:** `board` → Kiselosztók, `mdb` → TV/SAT, the rest stay ⚠.
  - B: a per-type choice in the Projektek panel, remembered in user data.
- **Q-inv-3** Negotiated prices in shown copies:
  - **A:** a public build without net prices, discounts or history for OTG, and the LAN bind decided in `OBS-overview-02`.
  - B: leave as is (the repo is private and the kit stays with the Founder).

## 5. Proposed order

1. **Tonight (QUALITY, NIGHT-OK):** 01 → 02 → 11 → 05 → 06 → 07 → 13 → 10 step 1 → 12 → 14.
2. **Morning:** Q-inv-1 (it decides how 03 and 04 are built), then Q-inv-3, then Q-inv-2.
3. **Next sessions:** 03, 04, 09, then 08 (on the PC, where the raw data is); `OBS-overview-04` together with 10 step 2.

## 6. What was not done

- Not opened in a browser: no GUI tonight. The flows were walked through the code, and the two bugs were reproduced in
  Node (`docs/night-review/observer/tools/inventory-userdata-wipe.mjs`, `inventory-serve-crash.js`). The crash script
  starts `serve.js` on a random port for about a second and kills it.
- Not run: `npm run data` / `vendor` / `pricecheck` (network, raw data outside the worktree). I could not check whether
  `H:\_inbox` or `H:\VRG\Full\inbox\database_emails` exists, because this session cannot read outside the worktree.
- Not checked: how the Asztal loads the page (Electron storage partition), and what the OTG build copies.
- One Bash call was denied by the headless classifier: an `ls` with a `cd` and a computed path. It was re-done with
  the Glob tool (no effect on findings).
