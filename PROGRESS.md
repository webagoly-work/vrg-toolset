# Lumen PROGRESS (Dev Night 2026-12-14, fork L: Lapok 2 + tile catalogue)

## Done
- L0 read: ASZTAL2-NIGHT.md, ARCHITECTURE-2.md §3-4, SIDE-WINDOW S1-S7, sheets.js, layout.js, check-catalog.js; Pike's env tile = `pane:empty` + state `{ tile: 'env' }`.
- L1 b008b56f sheets.js doc v2: per-sheet grid (cols/rows), face + session, win.own run/view, v1 -> v2 lazy migration. Test a2-1.
- L2 5b8a1ad8 config/presets-2.json (`vrg-sheet-presets` v1, 4 presets) + readShipped / shippedFor / corePreset. Test a2-1-presets.
- L3 00ac5368 shell/lib/tiles.js (`vrg-tile` v1 reader + validator). Test a2-2.
- L4 0c6ec622 config/tiles.json (17 tiles: the existing panes + Environment), check-catalog learns tiles. Test a2-2-catalog.
- L5 full unit suite 597/598 (wp-58 pre-existing), WP-46 selftest: only the pre-existing threadboard URL check fails; check-catalog 0; check-start 1 (environment + pre-existing START2 pins, not my files).

## Next
- Nothing in the plan; report.md written. S (Sage) builds on dn/lumen.

## Contracts
- The full API is in the state folder's report.md (section "API for S"). In short: sheets.js v2 doc + addFromPreset(doc, preset, resolve, { name, session, taken });
  tiles.js readTiles(json, { kinds, catalog }) / tilesFor(tiles, face, level, ctx) / tileOfWin(tiles, win, face) / presetWin(tile, c, r, size).

## Gotchas
- Not mine: page/sheets.js (reads lib.N = 4, draws 4x4 only), settings.js (validate()), main.js (reads sheets.json only), wp-*.test.js. v1 docs stay valid; every 1.x test is green.
- wp-59 asserts KIND_GLYPH == layout KINDS: adding a pane kind breaks it -> no new kinds tonight (no 'env', no 'split').
- Shell parser: no heredocs / inline node -e (Tower, 2026-12-15): scripts to files, edits via Edit/Write.
- The branch is dn/lumen (lowercase).
