# HexSuit: report

2026-12-22 · branch `claude/hex-suit-372b26`, cut from `worktree-hextower`. Design system: `Hex/design/`, described in
[`docs/hex/DESIGN.md`](../DESIGN.md). Nothing outside the owned files was changed; nothing was pushed, merged or published.

## What was built

- **The axes as data** (`axes.js`): four axes, every value marked as observed or derived.
- **The mixing engine** (`hex-mix.js`): a `hex-mix` v1 record in, the full set of `--hx-*` values out, no dependencies. The colour
  maths and contrast guard are adapted from `tp-theme.js`.
- **The default mix as CSS** (`tokens.css`), the **base components** (`hex.css`) and bundled OFL fonts.
- **The specimen** (`specimen.html`): four linked sliders, the four pure axes, the default and the even mix as presets, and the
  base components in their states. Its interface text is Hungarian. It remembers the last mix.

**Default mix:** west .25, hex .40, tech .20, machine .15. The reasons are in DESIGN §4.

## Checked

- 21 tests pass. Contrast is recomputed independently on the output of 1,771 mixes (5 % steps). The tests were also run against a
  broken guard, a wrong source value and a removed hue rule, and failed each time.
- The specimen was looked at in the built-in browser at the four corners, the default, the even mix and hex + tech half and half,
  and with the dialog and toasts open. At 390 px wide there is no sideways scroll. No console messages.
- Fixed after looking: averaged chamfers looked like rounded corners; panel titles sat on the wrong side; fields overflowed in tech;
  every list row wore brackets in machine; quiet and disabled buttons were filled with their line colour.
- **Not checked:** the Electron shell, Android, a screen reader, Windows high-contrast mode (there are rules for it, untested).

## Verify

From the repo root:

```bash
node --test "Hex/design/test/*.test.js"
node Hex/design/tools/build-tokens.js --check
node Hex/design/serve.js
```

Then open http://127.0.0.1:8141/specimen.html. Add `?mix=west`, `hex`, `tech`, `machine`, `default`, `even`, or four numbers such as
`?mix=0,.5,.5,0`.

The two source tests for tech and machine read `claude/themes-machine-mesa`; they skip themselves if that branch is gone.

## Merge

- Only new files: `Hex/design/`, `docs/hex/DESIGN.md`, `docs/hex/reports/hexsuit.md`. No conflict is expected with HexFrame or HexHarvest.
- **HexFrame:** replace the placeholder values with `fonts/fonts.css`, `tokens.css` and, if wanted, `hex.css`; call `HexMix.apply(record)`
  when the mix changes. No base role was renamed. `--hx-chamfer` is a length in px.
- A renderer with a content security policy must allow `data:` images (the lattice and the marks) and inline custom properties set from script.
- Not done, because the files are not HexSuit's: a START entry for the specimen in `launcher/vrg-menu.json` (port 8141), its catalog
  entry, and an Archive entry.

## To confirm

1. **The default mix.** Is hex .40 with west second the right starting point, or should Öltöny lead?
2. **Hex with machine.** Near half and half, live turns to white light instead of green. The alternative is a fixed cyan at any mix.
3. **Tech is grey.** The Technician theme's own default is greyscale, so tech drains colour from a mix. Its "Kék" preset would not.
4. **Are these the right two sources** for tech and machine? (The charter's open question; the look depends on it.)
5. **Light version:** wanted at all? Hex and machine would need one drawn from nothing.
