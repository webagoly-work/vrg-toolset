# HexFrame: report (2026-12-22)

The empty HEX desktop shell works: `Hex/desktop/`, described in `docs/hex/ARCHITECTURE.md`. Branch `claude/hex-frame-8fd6de`.

**Built**

- Window with a bar, feature list, work area (split right / down, up to 12 panes, draggable dividers with an on/off toggle, all
  remembered), command palette (Ctrl+K), settings (Ctrl+,).
- Feature contract: a folder with `feature.json` is a feature. The example feature is a self-saving note with one palette command.
- Storage in `%APPDATA%\HexFields`: versioned files, safe writes, `.bak` recovery. A newer HEX's file is never overwritten.
- Connector registry, everything off, list empty.
- The four mix sliders save a `hex-mix` v1 record. The look is a fixed placeholder until HexSuit's engine is in.

**Not built, on purpose:** packaging, installer, update, Android, START entry, any real feature or connector.

## Verify

From the repo root, in PowerShell. Node and Electron are the portable ones; `start.mjs` and `selftest.mjs` find Electron in the
nearest `tools\electron` above, or take `HEX_ELECTRON`.

```powershell
$node = "C:\VRG-rescue\VRG\Full\tools\node\node.exe"
& $node --test "Hex/desktop/test/*.test.mjs"
& $node Hex/desktop/tools/selftest.mjs
& $node Hex/desktop/tools/start.mjs
```

- Unit tests: 26 of 26 pass.
- Self-test: PASS, exit code 0, about 7 seconds. It runs the real window twice, off-screen, on a throw-away data folder: opens the
  example, types, splits, drags, tries the forbidden things (a real local server saw no request), closes with unsaved text, and finds
  everything again in a new process. `--shots <folder>` saves five pictures.
- An ordinary start was checked once by hand: the window shows, a normal close ends with 0 and saves the window's place.
- Not tried: a second monitor, high DPI scaling, touch, a second start while HEX is open, the restart after a page crash.

## Merge

- Only new files: `Hex/desktop/`, `docs/hex/ARCHITECTURE.md`, this report. Nothing existing was changed, so no conflict is expected.
- **After HexSuit:** put its engine behind `tokensFor(mix)` in `Hex/desktop/core/look.mjs`, set `IS_PLACEHOLDER` to `false`. It must be
  plain JavaScript without DOM, because the main process also asks it for the window's background. Pages can load only files under
  `Hex/desktop/ui`, `core` and `features`, so the engine is copied in or `main/scheme.mjs` gets one more folder. A new role goes into
  `ROLES`; font files need a place too (none are shipped, Windows' own fonts stand in).
- START has no entry yet; `check-start.js` says nothing about the HEX pages.

## To confirm

1. **Language:** the shell speaks Hungarian. All words are in `Hex/desktop/ui/text.mjs`.
2. **Data folder:** `%APPDATA%\HexFields` on this PC only, not in any backup yet.
3. **Starting mix:** an even quarter for each axis.
4. **Web links in a feature do nothing.** If a feature should open pages in the browser, that needs one new checked call in the shell.
5. **One feature, one pane:** the same feature cannot be open twice side by side.
