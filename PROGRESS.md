# Lumen PROGRESS (Dev Night 2026-12-14, fork L: Lapok 2 + tile catalogue)

## Done
- L0 read: ASZTAL2-NIGHT.md, ARCHITECTURE-2.md §3-4, SIDE-WINDOW S1-S7, sheets.js, layout.js, check-catalog.js; Pike's env tile = `pane:empty` + state `{ tile: 'env' }`.

## Next
- L1 sheets.js v2 (N x M per sheet, face, session, own run/view, v1 -> v2 migration)

## Contracts
(filled per batch; final copy in report.md)

## Gotchas
- Not mine: page/sheets.js (reads lib.N = 4), settings.js (validate()), main.js, wp-*.test.js. Keep v1 docs valid and every 1.x test green.
- wp-59 asserts KIND_GLYPH == layout KINDS: adding a pane kind breaks it -> no new kinds tonight.
