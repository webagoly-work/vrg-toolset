# 06 · shared-uikit — the VRG UI Kit "Mérőpult" (`shared/vrg-ui-kit`)

*Observer, night of 2026-11-30, part 06, attempt 1. Worktree `wt/night-observer`. Read-only review of
`shared/vrg-ui-kit`: 160 files, 2.5 MB; 58 components in 12 families, 5 themes, `inline.js` (the bundler), `actions.js`,
the gallery, three tests and two Mobile generators. Problems already in `00-overview.md` are cited by id, not repeated:
OBS-overview-05 (one freshness sweep), -06 (regenerate the stale Browser copy), -07 (worktree-honest checks).*

**(V)** = I verified it by reading the code or running something. **(unverified)** = inferred.
Probes written tonight (read-only, in `docs/night-review/observer/tools/`):
- `uikit-drift-probe.js`: for an app's kit region, finds the first differing line. For an embedded font, it decodes
  the base64 and names the byte that differs.
- `uikit-gallery-fresh.js`: builds the gallery into a temp file and compares it with the committed `gallery.html`.

---

## Verdict

Yes. The kit is fit for daily use, and it is one of the better-made parts of the repo:
- It has no dependencies and needs no build step for consumers.
- It has a written contract for builders (`CONVENTIONS.md`), and its manifest resolves dependencies and refuses cycles.
- A lint enforces "tokens only".
- `--check-app` detects drift in every app that inlines the kit.
- All UI text is Hungarian, and so are the ARIA labels.

**The biggest risk is that the drift guard is not run where the damage happens.** A merge into `main` (`96662c18`,
2026-11-25) changed **one base64 character** inside the Barlow Condensed font that is inlined in
`Browser/src/index.html`. That is a 1-bit change in the decoded woff2 (byte 12115: `0xae` → `0xaf`). The parent branch
had the correct byte. Since then:
- `--check-app` reports `DRIFT`, and the Browser suite has been red (2 failures).
- Five later merges carried the damaged byte forward. Nobody runs `--check-app` outside the Browser's own suite.
- If anyone presses START → Böngésző → B "Újraépítés" (rebuild) now, `Browser/build.js` bakes the corrupt font into
  `Browser/dist/vrg-bongeszo.html`, the file VRG Mobile fetches from `main`. That dist is still clean today.

**The second risk is how little of the kit is in use.** About 17 of 58 components reach a real app:
- Kapu: 9 named components plus their dependencies.
- Böngésző: 7.
- Two Stack pages, by link.
- VRG Mobile: the tokens and the radar fixture.

The other ~40 exist only in the gallery. Any change to a shared file (`core.js`, `actions.js`, the tokens) forces a
resync and rebuild of the Kapu and the Böngésző, and no single command lists or checks them all.

## Scorecard

| | Score | Why |
|---|---|---|
| Usability | 4 | START B opens `gallery.html` from disk, and it works offline (the file exists, and my probe shows it is fresh). Adoption is one command (`inline.js … --insert`). The UI text and ARIA labels are consistently Hungarian. The README undercounts (it says 56 components, 11 families and 4 themes, and still claims no app has adopted the kit). |
| Reliability | 3 | The bundler is deterministic and uses function replacers (no `$'` expansion). Its drift check works: it caught the corrupted byte. But a corrupted region has been on `main` for 5 days. `--check-app` with no file arguments passes silently. An action whose `run` returns a rejected Promise is counted as a success, and its error is lost. |
| Code health | 4 | One IIFE per component, explicit dependencies, a manifest with cycle detection, a tokens-only lint, and a generated Mélyvíz theme. Against that: about 40 components have no consumer. `shared/grafit.css` is a hand-written twin of `tokens/theme-grafit.css` with no sync check. `VK.core.version` says `1.0.0` while the manifest says `1.1.0`. |
| Tests | 3 | Green tonight: manifest check (58 components), `lint.js` (0 errors, 1 warning), `radar.js` 7/7, `melyviz-sync --check` (kit theme ok), `kotlin-tokens --check` (inside lint), gallery fresh, Kapu region ok. `verify.js`, the real gate (contrast, offline, keyboard, 320×240), cannot run: Playwright is not installed, and no CI runs it. The pure functions (`normKey`, `keyString`, fuzzy `score`, `resolve`) have no unit tests. There is no single `test/run.js`. |
| Security | 4 | No servers, no file I/O at runtime, no `eval`. Text goes through `textContent`, and `chat.js` says "never innerHTML". `inline.js` escapes `</script` and `</style` when it inlines. The one HTML sink is that a `table` column's `render()` returning a **string** goes into `innerHTML` (`table.js:163`). No app uses `table` yet, but the gallery demonstrates the string form. |

## Usage walk-through (what the Founder and a builder meet)

1. **START B: "VRG UI Kit galéria"** (`launcher/vrg-menu.json:163`, V). It opens `shared/vrg-ui-kit/gallery.html`,
   which links the kit's files relatively, so it works from `file://` with no server.
   - The catalog entry `uikit` (`vrg-catalog.json:207`) has level `dev`, parent `dev:look` and launch `s:B` (V).
   - The Mobile catalogue lists the gallery too.
   - `gallery.html` is generated from `gallery/shell.html` plus the `NN-*.html` fragments. My build-and-compare probe
     says it is fresh (V).
   - The Founder rarely needs this page; it is a builder's reference.
2. **A builder adopts the kit:**
   - Adding: `node shared/vrg-ui-kit/inline.js table palette --insert App.html` (`inline.js:241-247`, V).
     - Without markers in the file, the command explains and exits 1.
     - With an unknown component, it exits 1 with `unknown component "x" (needed by y)`.
     - With an unknown theme, it reports `no theme x`.
   - Later runs: `--sync-app` / `--check-app` read the begin marker (`inline.js:206-220`, V).
   - `--check-app` **with no file arguments does nothing and exits 0** (the loop over an empty list, V). A CI step
     that loses its arguments would therefore pass.
   - A missing file throws, so the files after it are never checked (V).
   - Writes are a plain `writeFileSync`. A crash mid-write would truncate an app's source; git can restore it.
3. **Kit drift in the apps** (tonight, V): `Hub/src` ok · `Hub/dist` ok · `Browser/dist` ok · **`Browser/src` DRIFT**.
   The probe narrows the drift to one base64 character, `…IjGM6`**`8`**`Jq1…` instead of `…IjGM6`**`6`**`Jq1…`, inside
   `BarlowCondensed-SemiBold-latin.woff2`. `git log -S` through first parents shows the damaged string entering with
   `96662c18` (the merge of the Böngésző T1–T8 line into `main`). The branch side, `8588a6c8`, has the correct
   string (V).
   - A model-written conflict resolution reproducing a 235 kB region would explain this kind of change, but that cause
     is unverified.
   - The visible effect is small. The Browser defaults to Mélyvíz, which puts Bahnschrift first, and a corrupt woff2
     is most likely rejected, so the browser falls back to the next font (unverified).
   - The real problem is that a generated region was hand-merged and stayed red for 5 days.
4. **No network / first run:** the kit is offline by design. Fonts are inlined as `data:` URIs by default, the icon
   sprite is injected by script (`icons/sprite.js`) because Chrome refuses external sprite references from `file://`,
   and there are no CDN references (V by reading; the zero-request claim is `verify.js`'s, and I could not run it).
5. **An action fails:** `VK.actions.run` catches a synchronous throw, logs it, and emits `changed('error')`
   (`actions.js:88`). **No component listens for `'error'`** (grep, V), so the user sees nothing happen.
   - An `async run` that rejects is not caught at all. The action still counts as "ran", goes into "recent" and
     fires `'run'` (`actions.js:88-91`, V).
   - The Kapu's launch actions go to the companion over the network, so they are the ones likely to be async
     (unverified per action).

## Duplication with other VRG programs

- **Action registries:** the Planner has its own `05c-actions.js`, and MindMap has `ACT`. The kit's registry is a
  superset of both (README §4), but neither has been ported, so there are three registries for the same idea. Porting
  is a product decision, not tonight's work.
- **Grafit palette:** it exists twice, both written by hand:
  - `shared/grafit.css`, in `--mv-*` terms, for the Asztal;
  - `tokens/theme-grafit.css`.

  Tonight every hex value in `grafit.css` also appears in `theme-grafit.css` (V), but nothing checks that. Mélyvíz, by
  contrast, is generated (`melyviz-map.js` + `melyviz-sync --check`, green), and so are the Kotlin tokens
  (`kotlin-tokens --check`, green).
- **Fonts:** `shared/fenyjel/fonts/fonts.css` correctly *reuses* the kit's Inter and JetBrains Mono rather than
  copying them (V).
- **Fonts on Android:** `tools/android-fonts.js` writes the Android TTFs (`Mobile/android/kit/src/main/res/font`).
  It has no `--check`, and it needs `fonteditor-core`, which is not vendored. If the kit's fonts change, the phone
  keeps the old faces silently.

---

## Actions

### OBS-shared-uikit-01  Repair the Böngésző's kit region before anyone rebuilds the Browser
- Priority: P1 · Effort: S · Risk: low
- Where: `Browser/src/index.html:11` (the `vk:begin` region, font line 20 of the region); `Browser/dist/vrg-bongeszo.html`
- Problem: one flipped bit in the inlined Barlow Condensed (latin) woff2 since merge `96662c18`. The Browser suite is
  red ("UI Kit region matches the kit" and "dist is stale"). START → Böngésző → B rebuild would carry the corrupt
  font into the dist that VRG Mobile downloads. This is the concrete root cause behind OBS-overview-06 step 2.
- Plan:
  1. `node shared/vrg-ui-kit/inline.js --sync-app Browser/src/index.html`. **Order matters:** sync first, then build.
  2. `node docs/night-review/observer/tools/uikit-drift-probe.js Browser/src/index.html` must print `identical`.
  3. `node Browser/build.js`, then `git diff --stat Browser/`. Expect only the one font line in `src` and the build
     stamp (or nothing else) in `dist`.
- Done when: `node shared/vrg-ui-kit/inline.js --check-app Browser/src/index.html Browser/dist/vrg-bongeszo.html Hub/src/index.html Hub/dist/vrg-kapu.html`
  prints four `ok` lines and exits 0, and `node Browser/test/run.js` shows `fail 0`.
- Tag: NIGHT-OK (if QUALITY already did OBS-overview-06, only verify)

### OBS-shared-uikit-02  One command checks every consumer of the kit
- Priority: P2 · Effort: S · Risk: low
- Where: `shared/vrg-ui-kit/inline.js:55,206-220`
- Problem: `--check-app` runs only inside the Browser and Hub suites, on the files they name.
  - A new consumer, or one whose suite nobody runs, can drift unseen.
  - With no file arguments, `--check-app` exits 0.
  - One missing file aborts the remaining checks.
- Plan:
  1. `--check-app` / `--sync-app` with no files: print `name at least one file (or --scan)` and exit 2.
  2. Wrap each file's work in `try/catch`. Print `MISSING <file>` or `ERROR <file>: <msg>`, count it as bad, and go on
     to the next file.
  3. Add `--scan`. Walk the repo root (`path.join(KIT, '..', '..')`) for `*.html` files that contain `<!-- vk:begin`.
     Skip `node_modules`, `Vendor`, `.git`, `.claude`, `Archive/files`, and any path containing `night-review`. Use
     the found list as the files. Print `scan: N files`.
  4. Add `--consumers`. For each scanned file, print its recorded component list. Then print each manifest component
     that no consumer names, directly or as a dependency (using `resolve`), as `gallery-only: a, b, …`.
  5. README §1: document `--scan` and `--consumers`.
- Done when:
  - `node shared/vrg-ui-kit/inline.js --check-app --scan` lists the 4 Hub/Browser files (src + dist) and exits 0 after
    OBS-shared-uikit-01, or exits 1 naming `Browser/src/index.html` before it.
  - `node shared/vrg-ui-kit/inline.js --check-app` (no files) exits 2.
  - `--check-app nope.html Hub/src/index.html` prints `MISSING nope.html` and `ok Hub/src/index.html`, then exits 1.
- Tag: NIGHT-OK

### OBS-shared-uikit-03  Generated regions are regenerated after a merge, never merged by hand
- Priority: P2 · Effort: S · Risk: low
- Where: `shared/vrg-ui-kit/README.md` §1; `.github/workflows/mobile-android.yml:49` (which already runs the kit's `radar.js`)
- Problem: the corruption in OBS-shared-uikit-01 came in through a merge. Nothing tells a merging session that the
  `vk:begin…vk:end` region (like the Mélyvíz copies and every `dist/`) is output, not source.
- Plan:
  1. README §1, after the `--check-app` paragraph, add a short "Merges" note: "A conflict inside a `vk:begin…vk:end`
     region is never resolved by hand. Take either side, then run `--sync-app` on the file (and the app's build).
     `--check-app --scan` must be green before the merge commit."
  2. (Later, outside this part, so not tonight.) Add `node shared/vrg-ui-kit/inline.js --check-app --scan` to the CI
     step that already runs `radar.js`. Add the same line to GO-MAIN's end-of-session routine.
- Done when: the README has the note, and `grep -n "never resolved by hand" shared/vrg-ui-kit/README.md` finds it.
  Step 2 is done when CI fails on a PR that reintroduces a drifted region.
- Tag: NIGHT-OK (step 1 only)

### OBS-shared-uikit-04  `test/run.js`: every headless kit check in one command, Playwright optional
- Priority: P2 · Effort: S · Risk: low
- Where: new `shared/vrg-ui-kit/test/run.js`; `test/verify.js:15`; `tools/night/parts.json:11` (the test hint is empty)
- Problem: the kit's checks are scattered across `inline.js --check`, `test/lint.js`, `test/radar.js` and
  `test/verify.js`. The gallery has no freshness check. `verify.js` crashes with `Cannot find module 'playwright'` (V,
  tonight) instead of saying what is missing. A review or a QUALITY run has no single test to call.
- Plan:
  1. Write `test/run.js`. It spawns, in order:
     - `inline.js --check`;
     - `test/lint.js`;
     - `test/radar.js`;
     - `inline.js --check-app --scan` (after OBS-shared-uikit-02; until then, the four Hub/Browser files by name);
     - a gallery freshness check: build into `os.tmpdir()` with `gallery/build.js --out <tmp>`, rewrite the relative
       prefix, and compare with `gallery.html`, as `docs/night-review/observer/tools/uikit-gallery-fresh.js` does.

     It prints `ok` or `FAIL` per step and exits 1 if any step fails.
  2. In `run.js`, `try { require.resolve('playwright') }`. If that works, run `verify.js`. If not, print
     `SKIP verify.js: Playwright missing (NODE_PATH=$(npm root -g) or npm i -D playwright)` without failing.
  3. In `verify.js`, wrap the `require('playwright')` the same way: print the hint and exit 2.
  4. Set `"test": "node shared/vrg-ui-kit/test/run.js"` for `shared-uikit` in `tools/night/parts.json` (a one-line
     data edit in the night driver's list).
- Done when: `node shared/vrg-ui-kit/test/run.js` exits 0 on a clean tree, prints the SKIP line where Playwright is
  absent, and exits 1 after a fragment in `gallery/` is edited without rebuilding.
- Tag: NIGHT-OK

### OBS-shared-uikit-05  An action that fails asynchronously is not counted as run
- Priority: P2 · Effort: S · Risk: low (step 1), medium (step 3)
- Where: `shared/vrg-ui-kit/actions.js:85-92`; the consumers that inline `actions` (the Kapu, through `palette`)
- Problem: `run()` treats a returned Promise as success. A rejection becomes an unhandled rejection, and the action
  still goes into "recent" and emits `'run'`. Even a synchronous error is only `console.error`, because no surface
  listens for `'error'`. From the palette, a failing launch looks like nothing happened.
- Plan:
  1. In `run()`, `var r = a.run(c, source); if (r && typeof r.then === 'function') r.then(null, function (e) {
     console.error(e); changed('error', { action: a, error: e }); });`. Keep the synchronous path as it is.
  2. Add `shared/vrg-ui-kit/test/actions.js`, which runs in plain Node (`actions.js` attaches to `globalThis`; stub
     `document` as `undefined`). Assert:
     - `normKey('Ctrl+Shift+K') === 'mod+shift+k'`;
     - `score('orszem','Őrszem indítása').score > 0`;
     - a sync throw → `run` returns false and emits `'error'`;
     - an async reject → `'error'` is emitted after `await`.

     Add it to `test/run.js`.
  3. (Decision Q-uikit-01) Surface errors to the user: when `VK.toast` is present, `subscribe` shows `toast.show({kind:
     'error', title: 'Nem sikerült: ' + action.label, text: String(error.message || error)})`. This changes what the
     user sees, so it waits for the decision.
  4. `actions.js` is inlined into the Kapu, so the same change must run `node shared/vrg-ui-kit/inline.js --sync-app
     Hub/src/index.html` and `node tools/build-hub.js`, then `node tools/check-hub.js` and the Hub suite.
- Done when: `node shared/vrg-ui-kit/test/actions.js` passes, `--check-app --scan` is green, and the Hub suite is
  36/36.
- Tag: NIGHT-OK (steps 1, 2, 4)

### OBS-shared-uikit-06  `table` column `render()` strings should be text, not HTML
- Priority: P2 · Effort: S · Risk: low (no app inlines `table` today: the Hub and Browser markers and the two Stack
  pages do not include it, V)
- Where: `shared/vrg-ui-kit/components/table.js:163`; `gallery/05-data.html:110`; README §5 `table` row
- Problem: a `render` that returns a string is assigned to `innerHTML`. The first app that renders a client name,
  a file name or a web page title this way gets an HTML injection. The gallery shows exactly that pattern
  (`'<span …>' + r.unit + '</span>'`), so it will be copied.
- Plan:
  1. In `cellNode`, a string return becomes `document.createTextNode(String(x))`, unless the column sets `html: true`.
     Only then use `innerHTML`.
  2. In `gallery/05-data.html:110`, either set `html: true` on that column or return
     `VK.el('span', null, [ft(v), VK.el('span.vk-table__unit', {text: r.unit})])` (preferred: no sink).
     Rebuild with `node shared/vrg-ui-kit/gallery/build.js`.
  3. README §5 `table` API: "render(v, row) → Node or text; `html: true` on the column to return markup".
- Done when: `grep -n "innerHTML" shared/vrg-ui-kit/components/table.js` shows the assignment only inside an
  `if (c.html)` branch; `node docs/night-review/observer/tools/uikit-gallery-fresh.js` prints `fresh`; and the gallery's
  data table shows units after "Menny." (a manual look, or `verify.js` where Playwright exists).
- Tag: none. It is a small change, but there is no headless DOM test for the table, so "verifiable by a test" is not
  met. A day session with Playwright should do it.

### OBS-shared-uikit-07  The README tells the truth about v1.1+
- Priority: P3 · Effort: S · Risk: low
- Where: `shared/vrg-ui-kit/README.md:7,19,337,177` (token table header), §5 index, §6 date; `manifest.json` `layerstack.tokens`
- Problem:
  - The README says "56 components across eleven surface families, four themes", but there are 58, in 12 families,
    with 5 themes.
  - It says "No existing app or `shared/` file was changed. Adoption by the apps is left to later sessions", but the
    Kapu, the Böngésző, the Stack pages, VRG Mobile and `shared/fenyjel` all use the kit.
  - The "Families:" line stops at 10, and the index has no `dotmatrix` row.
  - The token table has no Grafit column.
  - §6 is dated 2026-11-04, before Grafit.
  - `lint.js` warns that `layerstack` does not list `--vk-idea`.
- Plan:
  1. Fix the counts on line 7. Replace line 19 with one line naming the consumers. Point to
     `inline.js --consumers` once OBS-shared-uikit-02 exists; until then, use the list in this report.
  2. Add "11 Marks · 12 Dot matrix" to the Families line. Add a `dotmatrix` row built from its manifest entry
     (files, deps, CSS-only API from README §3).
  3. Token table: add a "Grafit" column, with values read from `tokens/theme-grafit.css` (`·` where the token is not
     set there). If that is too much by hand, add a sentence instead: "Grafit is not in this table; see
     `tokens/theme-grafit.css`."
  4. §6: add one line, "Grafit added 2026-11-24; `verify.js` THEMES includes it (`verify.js:22`); last full run: not
     recorded".
  5. Add `"--vk-idea"` to `layerstack.tokens` in `manifest.json`.
- Done when: `node shared/vrg-ui-kit/test/lint.js` prints `0 error(s), 0 warning(s)`, `node shared/vrg-ui-kit/inline.js
  --check` still passes, and `grep -c "dotmatrix" shared/vrg-ui-kit/README.md` counts at least 2.
- Tag: NIGHT-OK

### OBS-shared-uikit-08  The two hand-written Grafit palettes are checked against each other
- Priority: P3 · Effort: S · Risk: low
- Where: `shared/grafit.css` (the `--mv-*` palette); `shared/vrg-ui-kit/tokens/theme-grafit.css`; `tokens/melyviz-map.js` (the
  `--mv-*` → `--vk-*` map); `test/lint.js:116-121` (where the Kotlin check already sits)
- Problem: README §3 calls them "the same palette". Tonight they agree (every hex value in `grafit.css` is also in
  `theme-grafit.css`, V), but an edit to one will silently fork the Asztal's look from the kit's and the phone's.
- Plan:
  1. In `lint.js`, add step 5. Read the `--mv-*` → `--vk-*` pairs from `melyviz-map.js` (export them if they are not
     already exported, without changing its output). For each pair, compare the value of `--mv-x` inside
     `html[data-look="grafit"]` in `shared/grafit.css` with the value of `--vk-y` in `theme-grafit.css`.
  2. When the values differ, report `✗ grafit drift --mv-x=#… vs --vk-y=#…`.
  3. Skip the step, with no error, when `shared/grafit.css` does not exist.
- Done when: `node shared/vrg-ui-kit/test/lint.js` passes today, and fails after changing one hex value in
  `shared/grafit.css` (revert afterwards).
- Tag: NIGHT-OK

### OBS-shared-uikit-09  Font provenance and an integrity hash
- Priority: P3 · Effort: S · Risk: low
- Where: `shared/vrg-ui-kit/fonts/` (8 woff2, 3 OFL licences); `tools/android-fonts.js`
- Problem:
  - Nothing records where the subsets came from (upstream version, subsetting tool, date). CLAUDE.md's vendoring rule
    asks for exactly this provenance for code.
  - No hash protects the 8 binaries. A flipped byte in the kit's own copy would pass every check, because the apps
    would simply "sync" the damage.
  - The Android TTFs have no freshness check.
- Plan:
  1. Write `fonts/SOURCES.md`: for each face, the upstream project, the version, if it can be read from the woff2
     `name` table (ID 5), and the licence file.
  2. Write `fonts/sha256.txt`, with one `<sha256>  <file>` line per woff2.
  3. In `lint.js`, re-hash the woff2 files and fail on a mismatch.
  4. (Later) `android-fonts.js` writes the input hashes into a `fonts.lock` beside the TTFs, and lint compares the two.
- Done when: lint fails after one byte of a woff2 copy in a scratch checkout changes, and passes on the real tree.
- Tag: none (step 1 needs reading the font metadata, which is research; steps 2–3 alone would be NIGHT-OK)

### OBS-shared-uikit-10  Make the gallery-only breadth visible
- Priority: P3 · Effort: S · Risk: low
- Where: `manifest.json` (per-component entries); README §5
- Problem: about 40 of 58 components have no consumer. Every token or `core` change asks "who must I resync and
  test?", and the answer is not written anywhere. The breadth also invites polishing parts nobody uses while the
  Böngésző sits red.
- Plan: (Decision Q-uikit-02) once `--consumers` exists (OBS-shared-uikit-02), add an informational `"used": true|false`
  to each manifest entry, or a "Használatban" column to README §5, refreshed by `inline.js --consumers --write`.
  Changes to unused components then need only the gallery and `verify.js`.
- Done when: README §5 shows which components ship in an app, and `--consumers` agrees.

---

## Open decisions for the Founder

- **Q-uikit-01** Should a failing action show a red toast ("Nem sikerült: …") automatically wherever the toast
  component is loaded? **A (recommended)** yes, kit-wide default, an app can turn it off · B every app decides
  for itself.
- **Q-uikit-02** The ~40 gallery-only components: **A (recommended)** keep them, but mark them "csak galéria"
  (gallery only) so changes to them do not trigger app resyncs · B move them to an `experimental/` folder · C leave as
  is.
- **Q-uikit-03** Install Playwright as a dev tool (for example `Full\tools\playwright`) so `verify.js` (contrast,
  offline, keyboard, 320×240) can run locally and in a night run: **A** yes · B only in a CI job.

## Notes for QUALITY tonight

- **Any edit to a kit file that an app inlines** (`core.js`, `focus.js`, `actions.js`, `mini`, `badge`, `toast`, `button`,
  `field`, `kbd`, `palette`, `emblem`, `mark`, the tokens, the fonts, the sprite) makes the Kapu and/or the Böngésző
  `DRIFT`. In the same change:
  1. Sync: `inline.js --sync-app Hub/src/index.html Browser/src/index.html`.
  2. Rebuild the Kapu with `node tools/build-hub.js`.
  3. Rebuild the Böngésző with `node Browser/build.js`.
  4. Run `inline.js --check-app` on all four files.

  `table.js` (OBS-shared-uikit-06) and the README/manifest/lint edits do **not** trigger this.
- Suggested order: 01 → 02 → 04 → 05 (steps 1, 2, 4) → 07 → 08 → 03 step 1.

## What was not done

- `verify.js` (Playwright is missing here), so tonight I did not re-check the README's §6 claims on contrast, offline
  use, keyboard and 320×240.
- No live browser check that the corrupt woff2 is rejected, or what it looks like.
- The Kotlin and Android side was checked only through `kotlin-tokens --check` (green, inside lint); the Gradle
  `KitTokensTest` and `RadarTest` were not run.
