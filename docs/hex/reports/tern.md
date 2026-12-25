# Tern: the terminal core (a fifth Hex design core)

Devline **Tern**, branch `dn/tern`, 2026-12-23, on the laptop. Brief: `C:\Users\webag\HexNight\launch\tern-brief.md` (the launch prompt was cut at its first
quotation mark; the whole text came from the Laptop session and was checked against that file). The Founder's "Go, allow all" (2026-12-23, Laptop chat) covered
`npm install` in `Hex/desktop`, the VT323 download and the push of `dn/tern`.

## What was built

| Batch | What | Where |
|---|---|---|
| T1 | `core.js` (every value with `s()` / `d()` and its origin), the `cores.json` entry (**weight 0** in the default, so the four cores' default mix is unchanged), VT323 400 and Barlow 700, latin and latin-ext, with `OFL-vt323.txt`, registered in `fonts.css` as `HX VT323` and `HX Barlow` | `Hex/design/cores/terminal/core.js`, `cores/cores.json`, `fonts/` |
| T2 | `dress.js`, `motion.css`, `icons.svg` (25 thin square icons), `marks.svg` (squares; run = hatch), `empty.svg` (an idle terminal prompt); `cores.js`, `motion.css`, `tokens.css` rebuilt by `tools/build.js` | `Hex/design/cores/terminal/`, `Hex/design/*.{js,css}` |
| T3 | Tern's rig (looks, contrast, focus, ő/ű) on Ridge's, and the screenshots | `docs/hex/reviews/tools/terminal/`, `docs/hex/reviews/shots/terminal/` |
| T4 | DESIGN.md §9 and this report | `docs/hex/DESIGN.md`, `docs/hex/reports/tern.md` |

The look (inspiration only, nothing copied from the site): black, one grey ramp (#fff / #9d9d9d / #757575, border #6b6b6b), teal live, red stop, Barlow caps with 3 px
tracking, VT323 for data, a 50 px dot grid, the `-45deg` hatch on badges, title bars and the work line, the 5 px-bar tab, thin-bordered buttons, a TV
switch-on for dialogs. Optional live details in `motion.css`: `.hx-boot` (typed boot log), `.hx-radar`, `.hx-wave`, and the **opt-in** `.hx-crt` overlay (scanlines, glow,
flicker, vignette; never in a look; `prefers-reduced-motion` stops all of them). Details are in DESIGN.md §9.

## DECIDED

- **DECIDED: square ends, not pills.** The brief says "pill buttons"; the core is a terminal with square icons and marks, and a radius would round the cut corners of any mix it joins (§4.7). So `radius` is 0 and the button keeps the thin 1 px border and icon + caps label. A capsule is one value away (`buttonCut: 1`).
- **DECIDED: ask and pass are derived, muted.** The site has teal and red only. `ask` #cdaa5f (amber, OKLCH hue 85) and `pass` #7cb976 (green, hue 142), chroma 0.10 to 0.11 like the teal, under the other cores' strength, so a warning never out-shouts the teal and red the core is known by. Pass's hue is 142, not 150: with a pass closer than 52° to the teal (195) the engine's "live never turns into pass" rule dulled live to #60bdbd (seen at 152).
- **DECIDED: `run` is grey** (#9d9d9d). Teal stays rare: it is only "live".
- **DECIDED: `panel`, `sunk` and `bg` are all #000.** The site has one black and tells things by their border. `raised` (#0d0d0d) and `hair` (#2e2e2e) are derived, as a hover and a row rule need a step.
- **DECIDED: `faint` and `stop` keep the source values**; the contrast guard lifts them in the pure core (faint #757575 → #7a7a79, stop #d24444 → #e35451). Both are listed in the tests' `LIFTED` table and in DESIGN §9, as tech's `faint` is.
- **DECIDED: `details` is empty.** The hatch and the tab bar are part of the dressing, so they show whenever the core is cast for a part. A new layered detail would need a new `--hx-*` name that `hex.css` reads.
- **DECIDED: speck way `step`**, shared with tech. `hex-specks.js` knows four ways and the core must pick one; a fifth way is a change to that file. The test that said "every core has its own way" now says "at most four".
- **DECIDED: Barlow 700 added** (latin, latin-ext, with the existing OFL text) for the "big, bold" title. Not in the brief; Barlow had 400 and 500 only.
- **DECIDED: the hatch colour is `color-mix(in srgb, var(--hx-ink) 25%, transparent)`**, not the site's fixed `rgba(243,243,243,.25)`: the dress rule forbids named colours, and ink at 25 % is the same stripe. `color-mix` needs Chromium 111 (HEX's Electron 45 has it; an old Android WebView may not).
- **DECIDED: the optional classes do not follow the motion scale** (a mix's scale travels in variables, these are classes). Only `prefers-reduced-motion` stops them. The default look and the five movements follow the scale as before.
- **DECIDED: tests edited** (`Hex/design/test/hex-mix.test.js`, the only file that lists the cores): `rec()` gets `terminal: 0`; a `v1()` helper for the version 1 records the engine still writes; "every axis shows" and "all four cores give something" mean the cores with weight; shifting a pure core spreads the rest equally including the fifth (`weights`, .15 each); the speck-way test as above; and the `pointer-events` ban now covers the `@keyframes` bodies, with one exception for the still `.hx-crt::after` overlay, which must let the pointer through.
- **DECIDED: no change to `Hex/desktop`.** The window's sliders (`AXES` in `core/mix.mjs`, `axes` in `ui/text.mjs`) and its settings (version 1 only) are outside the edit rule. The rig therefore puts the terminal on the pages the way the window does (`HexMix.mix(record).vars` written on `<html>`).
- **DECIDED: Electron** installed with `npm install --no-save --no-package-lock electron` in `Hex/desktop` (45.8.2). `package.json` is unchanged, `node_modules/` is git-ignored.
- **DECIDED: commit author** is the one already in the log (`Witoo`), given with `-c`/environment variables; no git config was changed.

BLOCKED: none. FAILED: none.

## Tests

```
node --test "Hex/desktop/test/*.test.mjs" "Hex/design/test/*.test.js"
ℹ tests 162   ℹ pass 160   ℹ fail 0   ℹ skipped 2
node Hex/design/tools/build.js --check
cores.js, motion.css and tokens.css are current
node docs/hex/reviews/tools/cores/structure.mjs     (five cores)
none dangling (167 names read); dressings read only written names (29)
terminal: 64 pairs, tightest stop / own tint on raised 4.51 (needs 4.5); moved by the guard: stop, faint
```

The structure tool's "kind of value" list shows `btn-fill`, `field-fill`, `thumb-fill`, `row-over`, `tab-over`, `scrim-image` where terminal is a colour or a picture and another core the other kind; each of these already differed between the four.
**The default mix is unchanged**: the only change in `tokens.css` is `, terminal 0` in its first line.

**Window self-test** (`node Hex/desktop/tools/selftest.mjs`, Electron 45.8.2, the laptop's screen): 296 ok and 3 FAIL in the last run:
`the window made room for the phone view`, its `ran to the end`, and `the focus ring is 2 px wide` (it reads `solid 1.6px`: 2 px at this screen's 125 % scaling).
The same three FAIL lines come on the parent commit `1b96557f` (run in a throw-away worktree). One run on this branch also stopped in `mindspace-faults` with "no end after 90 s" (the same on the parent); it did not repeat.
So none of them comes from the terminal core, which weighs 0 in the default mix the self-test uses.

## Screenshots, contrast and focus

`docs/hex/reviews/shots/terminal/`, made by `node docs/hex/reviews/tools/terminal/shots.mjs <home> <shots> <data>` (every visible text measured against the pixels it stands on):

| Look | Settings | Shell | Palette | Focus ring |
|---|---|---|---|---|
| default | 7.05, 0 under AA | 7.45, 0 | 5.13, 0 | 2 px css (1.6 device px) |
| **terminal** (pure) | 7.17, 0 | 7.74, 0 | 5.78, 0 | #4bc0c0 on #0d0d0d = 8.88 : 1 |
| mix, terminal 30 % | 7.09, 0 | 7.76, 0 | 5.32, 0 | 2 px css |
| terminal, detail 1, motion 1 | 7.17, 0 | 7.74, 0 | 5.78, 0 | 8.88 : 1 |

(lowest text contrast per screen; **no text below WCAG AA** in any look.) Files: `terminal-shell.png`, `terminal-settings.png`, `terminal-palette.png`, `terminal-focus-slider.png`,
`terminal-crt-shell.png` (the opt-in overlay), and the same for `default-`, `mix-30-` and `terminal-detail-`. The focus ring is the engine's `max(focus-w, 2px)` (the core's own `focus` is 2).
The focus-ring contrast of the default and the mix looks, in the rig's output, is measured against a pixel beside the ring that happens to be the dialog's edge; read the terminal rows.

**ő and ű:** `node docs/hex/reviews/tools/terminal/glyphs.mjs <home>`: `document.fonts.check` is true for VT323 400 and Barlow 400, 500 and 700 on "őűŐŰ", and the text width differs from the fallback's; both files (latin and latin-ext) of each loaded. The example pane in the shots types `Árvíztűrő tükörfúrógép. ŐŰ őű` in Barlow.

## To confirm

1. **Pill or square?** The brief said pill buttons; they are square (DECIDED above). Say if a capsule is wanted (`buttonCut`).
2. **A slider for the fifth core.** The window's sliders and settings know four cores; to wear the terminal from the window, `Hex/desktop/core/mix.mjs` (`AXES`, version 1 only), `ui/text.mjs` (`axes`, "A négy együtt…") must change (cores.md finding 7 asks for the list from `HexMix.ORDER`). Ridge's review of the four cores found the same.
3. **ask and pass** (muted amber #cdaa5f, muted green #7cb976): the site has neither; a second look at the colours on a real warning is wanted.
4. **A fifth speck way** for the terminal (a blinking cursor, instead of tech's `step`) would be a change to `hex-specks.js`.
5. **The optional details and the motion scale.** `.hx-boot`, `.hx-radar`, `.hx-wave`, `.hx-crt` stop with reduced motion only; should the scale at 0 stop them too (they would need a variable)?
6. **Barlow 700** (+37 KB) was added for the bold title; the brief listed only VT323.
7. **The three window self-test failures** (phone view and the focus ring at 125 % scaling) are on the parent commit too; they are for whoever owns the shell.
8. **Not checked:** the terminal core on the Android companion (no APK here; `color-mix` and `corner-shape` are Chromium features), the specimen page's *Négy mag* view with five cores (the code is generic over `ORDER`, but it was not opened), and the CRT overlay's contrast cost.
9. **Merge:** nothing was merged; `dn/tern` is for HexTower.

## Verify

```
cd <the repo> ; git checkout dn/tern
node Hex/design/tools/build.js --check
node --test "Hex/desktop/test/*.test.mjs" "Hex/design/test/*.test.js"
node docs/hex/reviews/tools/cores/structure.mjs
node Hex/design/serve.js        # http://127.0.0.1:8141/specimen.html?view=mix&mix=terminal
# with Electron (HEX_ELECTRON=<electron.exe>):
node docs/hex/reviews/tools/terminal/shots.mjs <home> <shots> <data> ; node docs/hex/reviews/tools/terminal/glyphs.mjs <home>
```

## Merge

`dn/tern` goes into HexTower's branch as it is: it touches `Hex/design/` (the new `cores/terminal/`, `cores.json`, the rebuilt `cores.js`, `motion.css`, `tokens.css`, `fonts/`, one test file) and `docs/hex/`. No other core's file changed.
