# Night review · part 01 · planner-src (Planner core source)

Scope: `Planner/projects/varler-planner/src` (94 modules, 22.8k lines), `Planner/projects/varler-planner/build.js`.
Attempt 2. Attempt 1 left one commit (`fce26b85`, build.js); this run continued from it.

## Summary

The core (schema, ids, migrations, links) is sound. The worst finding was in the backup bundle import. It wrote
the project library back as an array, but the Planner reads an id map. After a merge, every later save into the
library was silently lost. That bug is fixed and tested. Several smaller bugs are fixed too:

- two actions that always failed, and a declaration swallowed by a comment;
- an editor delete that removed the wrong device on a second click;
- orphaned lamp bodies left behind by deletes;
- fire and bonding cables routed from the wrong origin;
- unescaped document text in menus and forms.

Every fix was checked the same way: the full suite plus the golden renders (all 70 byte-identical). Where a spec
could take one, a new assertion was added and shown to FAIL on the old build first. Confidence: high for the
committed fixes. Many smaller findings are left in Proposed.

## Fixed

| sha | where | problem | fix | verified |
|---|---|---|---|---|
| `fce26b85` (attempt 1) | `build.js` | Problem: a module without a final newline ran into the next one. Also, `--check` misreported the first difference near the file start or at a prefix end. | Fix: every module now closes with a newline, and the difference report is corrected. | Verified: build and suite. |
| `0b9eb80e` | `src/11b-backup.js` `apply()`, `listProjects()`; `src/12-boot.js:212` `loadProjIndex` | Problem: the merge, overwrite and selective-replace imports wrote the library (`villanyterv_projects_v1`) as a JSON array, but `12-boot.js` reads `{id:{name,ts,data}}`. The Projektek panel then listed the projects as "0", "1", …, and `saveProject` wrote `ix['p…']` onto an array, which `JSON.stringify` drops: **every save after an import was lost**. Merge also matched projects by an entry's inner fields instead of the map key. A replace that failed half-way (quota) left the store wiped. | Fix: the library is always written as the id map, keyed by the map key. A replace or merge is all-or-nothing (on an exception the old keys are restored). `loadProjIndex` reads an already broken array library as `{"0":…,"1":…}`, so existing users heal on their next save. | Verified: `tests/backup-smoke.js` went from 27/27 to 35/35 (the new map-shape and failed-write assertions). This smoke test is not part of `run.js`. |
| `0b9eb80e` | `src/11b-backup.js` dialog | Problem: project names, the file name, bundle `app`/dates and error messages (one of which echoes the file's `bundleVersion`) went into `innerHTML`, so a crafted `.vbundle.json` could run script. | Fix: a `txt()` helper renders these as text nodes. | Verified: reviewed by reading; no visual change. |
| `ffdd8195` | `src/05c-actions.js:303-306` | Problem: "Feljebb / Lejjebb egy szintet" called the undefined `setActive` and always failed with "Hiba: setActive is not defined". | Fix: `actStepLevel(dir)` sets the level, ticks the level radio and syncs the slab fields (`slbSyncUI`), then draws. | Verified: new assertion in `spec-17-actions.js`, failed on the old build and passes now. |
| `f0ec7ebc` | `tests/spec-101-dash-link.js:51` | Problem: "a disabled action is refused" used `level.up`. It passed only because of the crash above (three levels always exist, so the action is enabled). | Fix: uses `editor.close.save` (editor-only) instead. | Verified: spec-101 19/19. |
| `9143e940` | `src/11t-sm-menu.js:108` | Problem: `const ctx=actionCtx();` sat inside a `//` comment (born that way in `751eb9f5`). `smSearch` therefore passed the global `ctx` (the context-menu `<div>`) to every `when()` gate, so the "enabled first" order of the simple-mode search was wrong. | Fix: the declaration is restored. | Verified: new assertion in `spec-s4-sm-search.js`, failed on the old build and passes now. |
| `4bdf2328` | `src/06-wall-editor.js` (`wvDeviceItems`, `noteItems`, `wvListDelete`), `src/07-plane-editor.js` `pvListDelete`, `src/10-lamps.js:456`, `src/08-interaction.js:382` | Problem: the editor selection holds an array index. After a rail, list or menu delete it pointed at the next device or note: the rail showed it, and a second "Törlés" deleted a device nobody had picked. Separately, the device deletes in the menu, rail, lists and multi-select splice bypassed `removeHit`, so a lamp's generated body (`genId`) stayed behind. Multi-select could also splice the same index twice. | Fix: `edDropSel()` after every editor delete. Single deletes use `removeHit`. The multi-delete adds the lamp bodies to the object removals and de-duplicates indices. | Verified: new assertion in `spec-12-browser-fixes.js`, failed on the old build and passes now; spec-05 and spec-10 green. |
| `77e29d69` | `src/04-render.js:1186` `esc()`, `src/10-lamps.js` `ctxMenu`/`sendToLayer`, `src/06-wall-editor.js` rail, `src/09-menus.js:109`, `src/07-plane-editor.js:353`, `src/05r-channel.js:120` | Problem: `esc()` did not escape quotes, yet it fills `value="…"` attributes. It also threw on numbers. Context-menu and rail labels (room numbers, refs, layer names, `via`) were injected raw, as were the circuit form values, the layer `<option>`, the unfolded room title and the channel modal title. | Fix: `esc` escapes `& < > " '` and coerces to a string; `(t\|\|'')` semantics are kept, so `esc(0)` is still `''`. Labels are escaped at the two render sites, and the three callers that pre-escaped labels (05l ×2, 05m) no longer double-escape. | Verified: 3 new assertions in `spec-17` failed on the old build and pass now; golden 70/70 identical (no drawing changed). |
| `51f5e3e1` | `src/05w-fill.js:96-98` | Problem: "Helyiség feltöltése" looked up every non-board origin as an `ssc`, so a fire loop (`from:'fire'`, TJK) or a bonding run (`from:'eph'`) started at the security panel. Without an SSC it reported a false "nincs biztonsági központ". | Fix: the origin is looked up by its own hardware type. A missing `from` still falls back to `ssc`. The warning names TJK and EPH by `HW_TYPES`. | Verified: suite and golden green; spec-51 and spec-52 (fill) pass. |
| `51f5e3e1` | `src/05w-fill.js:242` | Problem: `lyrWrap(p,'path',s)` wrapped the whole accumulated string, so one faded path layer also faded the pipes of every earlier path. | Fix: `lyrWrapFrom(s,s0,…)`, as `04-render` does. | Verified: suite and golden green. Note: this commit's `dist` also carries the gamepad change below, because both were built together. |
| `2eaf4b82` | `src/08b-gamepad.js:498,502` | Problem: in one frame, A could run an item and close the wheel (`wheel=null`); the following `wheel.level` then threw, and the pad loop stopped for good. | Fix: guarded with `wheel&&`; `edge`/`lift` are pure, and `wheelClose` is null-safe. | Verified: suite green (spec-67 gamepad). |

## Observer items

No observer plan existed for this part (`…/night-observer/docs/night-review/observer/parts/01-planner-src.md` was missing).

## Proposed (not done)

1. **The phone-link panel cannot find the running relay** (from the slice B review, verified only by reading). Medium effort; medium risk, because the link runs on real devices.
   - Where: `src/07d-linkpanel.js:49` → `src/05f-qr.js:133,161`.
   - Problem: `qrProbe` scans ports `8080,8081,3000` and expects `app:'varler-relay'`. `tools/phone-relay-server.js` listens on 47291–47298 and answers `varler-phone-relay`. Because 05f is always built in, 07d's own correct probe (`lpOwnProbe`) is dead code.
   - Evidence: `tests/qr-net-smoke.js` expects the 47291 range and `qrNetHas`/`qrUseAddress`, which no longer exist in `src/`. This looks like an older 05f overwrote a newer one. `git log -p --follow src/05f-qr.js` should show the lost version.
   - Suggestion: restore it, or let `lpProbe` try `lpOwnProbe` first.
   - Also: `qrProbe` returns without calling `done` when busy (`05f:152`), so the panel can stick on "probing".
2. **Note-panel sliders push undo after the change** (`src/10b-notes.js:298-304`). Small effort, low risk.
   - Problem: `oninput` mutates the note and `onchange` then calls `pushUndo()`, so Ctrl+Z cannot restore the old size.
   - Suggestion: push once at the first `input` of a drag, using a flag that `change` clears.
3. **The cinema panel's buttons hold a stale `L.cinema`** (`src/08r-cinema.js:236-241`). Small effort.
   - Problem: the handlers are rebound only when the HTML changes, but `cinSetupDialog` and undo replace the object.
   - Suggestion: read `lyrLayer(state.activeLayer).cinema` inside each handler.
4. **Mixed winding in `hwLevelCentre`** (`src/05p-hardware.js:272-277`). Small effort.
   - Problem: signed room areas cancel each other out.
   - Suggestion: normalise each polygon's sign before summing. Golden may move; check with `node build.js --check`.
5. **Property typos:** `06-wall-editor.js:678` copies `type:pa.type`, but paths store `ptype`; `05g-qr-targets.js:54` reads `f.h`, but rooms store `ch`. Small effort. Confirm each against the data before changing.
6. **Blueprint dimensions treat a width-less window as a door** (`04-render.js:395`): `o.w||DOOR_W` should be `o.w||(o.type==='window'?WIN_W:DOOR_W)`, like line 305. Affects legacy data only. Expect golden changes.
7. **Raw `src="${thumb}"`** (`08ca-sketch-import.js:143`, `10-lamps.js:76,126,176`) for imported thumbnails. Small effort: use `esc()`.
8. **`openModal(title)` injects its title raw** (`09-menus.js:103`). Medium effort.
   - Problem: callers pass names; only the channel title is fixed here.
   - Suggestion: audit the callers, then escape in `openModal` and drop the callers' own `esc`.
9. **Hygiene.** Small effort.
   - `02-state.js:15` repeats `flat:false` (the second wins, same value), and the file header says `01-state.js`.
   - `01-schema.js:221` holds the dead `if(dv.type==='light'&&false)`.
   - `repairDupIds` computes its counter floor without the building-room (`Y`) ids, unlike `ensureIds`; it is harmless (the prefixes differ), but one shared helper would do.
   - `09-menus.js` `addBoxOnPath` is never called.
   - The legacy `bLoad` (`11-controls.js:249`) skips `migrate()`; it is unreachable while `#hdrLegacy` stays hidden.
10. **The `*-smoke.js` tests are not run by `tests/run.js`** (`backup-smoke`, `qr-net-smoke`, `linkpanel-smoke`). `qr-net-smoke` would fail today (item 1). Small effort: add them to `run.js` once item 1 is settled.

## Needs the Founder

- **Phone-link relay probe (Proposed 1):** which `05f-qr.js` is the intended one? The test file expects the
  47291-range probe that `src/` no longer has. Restoring it is a code decision about a live device path, so it was
  not done unattended.
- **Existing broken libraries:** if a backup merge was ever run in a real browser profile, saves made after it were
  lost (they cannot be recovered from the library). From now on `loadProjIndex` reads such a library and the next
  save heals it. Worth asking whether anyone used "Visszatöltés → Hozzáadás" since the bundle feature existed.

## Tests

- Command: `node Planner/projects/varler-planner/build.js` then `node Planner/projects/varler-planner/tests/run.js`.
  The runner does not build; it tests `dist/`. Also run `node Planner/projects/varler-planner/tests/backup-smoke.js`.
- Baseline: 3959 assertions across 119 suites, all green; golden 70/70 byte-identical; backup-smoke 27/27.
- Final: 3965 assertions across 119 suites, all green; golden 70/70 byte-identical; backup-smoke 35/35.
