# HexPhone: the phone view in the HEX shell

2026-12-22, branch `wt/hex-phone`, on top of HexFrame (`aa37b513`). Design and reasons: `docs/hex/ARCHITECTURE.md` §9.

Built: a right-side panel that runs the active feature a second time at a phone's size, live, with shared documents; three phone sizes,
turning, mirroring on / off, a draggable width, all remembered. The example feature follows the other copy.

## Verify

From the repo root, in PowerShell:

```powershell
$node = "C:\VRG-rescue\VRG\Full\tools\node\node.exe"
& $node --test "Hex/desktop/test/*.test.mjs"
& $node Hex/desktop/tools/selftest.mjs
& $node Hex/desktop/tools/start.mjs
```

The self-test now runs two windows side by side (about 9 seconds). Not tried: a maximised window, a window at the edge of a real
screen (only the calculation is tested), high DPI scaling, a real phone.

## Merge

Changes HexFrame's files in `Hex/desktop/`, so it goes in after, or instead of, `claude/hex-frame-8fd6de` (it contains that branch).
HexSuit's plug-in point, `core/look.mjs`, is untouched; the panel uses only the agreed `--hx-*` roles.

## To confirm

1. **Phone sizes:** 360 × 800, 412 × 915 and 411 × 960 (Xperia 21:9) are typical values, not measured on the Founder's phone.
2. **The phone's own frame** (HEX button, feature list) is a stand-in until the companion app is designed.
