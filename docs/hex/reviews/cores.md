# Fresh review: the four cores

2026-12-22 · devline Ridge, branch `dn/ridge` (from `worktree-hextower` at `a9b8d9f7`) · night job N7, review #2.
I did not build any of this. I read the two reports and `DESIGN.md`, then used the HEX window as a person would.
No code was changed; the builders fix afterwards. Nothing was pushed, merged or published.

**In one paragraph.** The four cores are four different looks, they share one structure with no drift, every text I measured passes
WCAG AA in every look, and what is saved comes back. The faults are around them: **a look slider taken to its end flattens the other
three for good and there is no way back to the start mix**; a mix the window cannot check is silently replaced by the start mix at the
next close; one CSS value removes the dialog's top edge in three of the four cores; the particle thinning is never taken back; and on a
slow machine the cost is in dragging a look slider, not in the particles.

## How it was used

- **The real window, started inactive.** `docs/hex/reviews/tools/cores/rig.mjs` starts Electron from `Full\tools\electron` on a throw-away
  data folder (`HEX_HOME`), with `noactivate.cjs` loaded first so the window shows without taking the keyboard focus. It is then driven
  through Chromium's debugging channel on `127.0.0.1:9417`: real key and mouse events inside the page, pictures of the page itself.
  Nothing was typed with SendKeys. Each run closes the window with its own close button; only its own process is killed if that fails.
- **Never the real Claude Code:** the session view ran on the tests' stand-in and its made-up sessions, in the throw-away folder.
- **Pictures** are in [`shots/cores/`](shots/cores/): the same screens in the default mix and in each pure core.
- **Contrast is measured on the pixels:** every visible text's colour against the most common colour inside its own box in the picture.
- **A weak machine was imitated, not used:** Chromium's processor throttle (4 and 6 times slower) and drawing without the graphics card.
  The PC had other sessions running, so single frame times carry some noise; the differences below are far larger than that.

To run any of it again, from the repo root (`<home>` is a new empty folder outside the repo):

```powershell
$node = "C:\VRG-rescue\VRG\Full\tools\node\node.exe"; $t = "docs/hex/reviews/tools/cores"
& $node $t/structure.mjs                      # no window
& $node $t/shots.mjs    <home> docs/hex/reviews/shots/cores <data folder>
& $node $t/sliders.mjs  <home> docs/hex/reviews/shots/cores
& $node $t/keys.mjs     <home> docs/hex/reviews/shots/cores
& $node $t/save.mjs     <home>
& $node $t/specks.mjs   <home> docs/hex/reviews/shots/cores [--disable-gpu]
& $node $t/features.mjs <home> docs/hex/reviews/shots/cores
& $node $t/drag.mjs     <home>
& $node $t/tabprobe.mjs <home> docs/hex/reviews/shots/cores
& $node $t/fonts.mjs    <home>
```

One run at a time: they share the port. The phone-view step of `features.mjs` widens the window, as the phone view does.

## What a person can switch

| Where | What |
|---|---|
| HEX window, Beállítások (Ctrl+,) | four linked weights (West, Hex, Tech, Machine), two scales (Részlet, Mozgás), "Az elválasztók húzhatók", the connectors |
| Only in the specimen | a chosen core for each of 16 parts, the presets (pure cores, default, even), a mix in the address |

A pure core in the window is its slider at 100 %. There is no preset, no reset and no undo.

## Findings, most severe first

| # | Severity | Finding |
|---|---|---|
| 1 | setting loss | A weight slider at its end flattens the other three; no reset, no undo, no way back to the start mix |
| 2 | setting loss | A mix the window cannot check (version 2, or a sum of 0.9999) is replaced by the start mix at the next close, without a word |
| 3 | fault | Dialogs lose their top edge in hex, tech and machine: `none` inside a shadow list |
| 4 | fault | The particles' thinning is never taken back |
| 5 | fault | Ticking a check in the settings by keyboard drops the focus |
| 6 | fault on a slow machine | Dragging a look slider runs at 5 to 13 frames a second when the processor is 4 to 6 times slower |
| 7 | confusion | The sliders are called West and Machine; the design calls them Öltöny and Gép; the window keeps its own list of cores |
| 8 | confusion | Nothing says the four weights share 100 % |
| 9 | confusion | The note under Részlet names things the mix does not have, and only the last step |
| 10 | confusion | `status` and `data`, the parts machine and tech are "best at", show nowhere in the window |
| 11 | confusion | Machine's icons, and two identical close buttons one under the other |
| 12 | confusion | A narrow pane loses its buttons and cuts its name mid-letter |
| 13 | polish | Draggable dividers and hex's button outlines are far under 3 : 1 |
| 14 | polish | The focus ring is 1 px in Öltöny, Hex and the default mix |
| 15 | polish | Smaller things: stale lines in DESIGN §8, two values nobody reads, the note at reduced motion, window buttons under a dialog, the palette cannot reach the look, Öltöny's slider thumb |

### 1. A weight slider at its end flattens the other three (setting loss)

- **Did:** new window, Beállítások. Pressed the Hex slider at its right end, then at 40 % again.
- **Happened:** West 25 · Hex 40 · Tech 20 · Machine 15 became **20 · 40 · 20 · 20**, and that was saved.
  The same in one drag without letting go (West up to the end and back to 25 %): the others came back as **25 · 25 · 25**.
  Home and End on a focused slider do it too.
- **Then tried to get the start mix back by hand,** pressing West 25, Hex 40, Tech 20, Machine 15 in order, twice round: the file held
  `west 0.249, hex 0.414, tech 0.187, machine 0.15`. Every press moves the other three, so the four numbers cannot simply be set.
  The window then showed hex's open cell as the empty state instead of Öltöny's hanger, because West had dropped under its share
  ([`default-detail1-motion1-shell.png`](shots/cores/default-detail1-motion1-shell.png) against
  [`default-shell.png`](shots/cores/default-shell.png)).
- **Expected:** a slip of the hand costs nothing. Coming back from 100 % gives the proportions that were there, and the start mix is one press away.
- **Evidence:** `sliders.mjs`, the blocks "one slider to the end and back", "trying to get the start mix back by hand", "one drag".
- **Why:** `setAxis` (`Hex/desktop/core/mix.mjs`) shares the rest "in the proportion they had", and at 100 % they have none, so it shares
  equally. It works from the live mix on every `input` event, so the loss happens inside one gesture. `HexMix.shift` has the same rule.
- **Suggested fix:**
  1. During one gesture, compute from the mix as it was at pointer-down (or keep the last non-zero proportions), not from the live one.
  2. A button "Alapkeverék" that restores `DEFAULT_MIX`, and four presets for the pure cores. The specimen already has both.
  3. Optional: one step of undo for the look.

### 2. A mix the window cannot check is replaced at the next close (setting loss)

- **Did:** put a version 2 mix into `data/shell/settings.json` by hand, exactly as the design's own engine writes it once a part is chosen
  (`weights`, `parts: { icons: 'machine' }`). Started HEX, touched nothing, closed it with its own button.
- **Happened:** the window showed the start mix, with no notice and nothing under Adatok. After closing, the file held the start mix,
  version 1. The version 2 record survived only in `settings.json.bak`, which the next save overwrites.
  The same with a version 1 mix whose weights add up to 0.9999: dropped whole, start mix written at close.
- **Expected:** what this HEX cannot read it leaves alone and says so, as it already does for a whole file that is "newer" or "foreign"
  (`files.mjs`). `DESIGN.md` §1 says of the two versions "Both are read".
- **Evidence:** `save.mjs`, steps 5 and 6.
- **Why:** `readSettings` falls back to the start value for a key that fails its check, and every save writes all keys. Closing always
  saves the window's place, so the fallback is written even when the person changed nothing.
- **How likely today:** the window itself writes only version 1, so this needs a file from another tool, a newer HEX or a hand edit.
  It becomes an everyday loss the moment anything writes version 2 (the reports' "chosen parts" step).
- **Suggested fix:** accept a mix when `HexMix.parse(record).ok` and move sliders with `HexMix.shift` (steps 1 and 2 of the hexcores
  report's "Settings"). Independently: a key whose saved value failed its check is kept in the file until the person changes that
  setting, and is listed under Adatok like a file problem.

### 3. Dialogs lose their top edge in hex, tech and machine (fault)

- **Did:** read the computed `box-shadow` of the settings dialog in the default mix and in pure Hex.
- **Happened:** default mix: `rgba(91, 94, 98, 0.498) 0px 1px 0px 0px inset, rgb(6, 6, 8) 0px 32px 64px -24px`. Pure Hex: **`none`**.
- **Expected:** hex's sheen along the top edge of its dialog (`inset 0 1px var(--hx-sheen)`), which is hex's own detail.
- **Why:** `shell.css` and `hex.css` write `box-shadow: inset 0 1px var(--hx-sheen), var(--hx-dialog-shadow)`. Three cores set
  `dialog-shadow` to `none`, and `none` inside a comma list makes the whole declaration invalid. `hex.css` does the same with
  `--hx-fall` on panels, which is `none` whenever Öltöny is under 15 % or Részlet under 10 %. The default mix hides it: Öltöny gives its dialog.
- **Evidence:** `sliders.mjs` ("dialog shadow"), `structure.mjs` (the block "a value that may be none inside a comma list").
  The `hex.css` half is read from the code; I did not look at the specimen in a browser.
- **Suggested fix:** an "off" that is still a shadow (`0 0 #0000`) in the three `dress.js` files and in `fall.off` of
  `cores/west/core.js`, and a test that no value used in a list can be `none`.

### 4. The particles' thinning is never taken back (fault)

- **Did:** Mozgás 100 %, three panes. Slowed the page's processor, then let it run at full speed again and waited 10 s.
- **Happened** (drawing without the graphics card):

  | | specks | quality |
  |---|---|---|
  | full speed, before | 198 | 1 |
  | processor 6 times slower | 108 | 0.51 |
  | full speed again | 108 | 0.51 |
  | processor 20 times slower | 45 | 0.21 |
  | full speed again, 10 s later | **45** | **0.21** |

- **Expected:** fewer specks while the machine is slow, all of them again when it is not. One virus scan should not thin the swarm
  until the window is restarted.
- **Why:** `hex-specks.js` multiplies `quality` by 0.8 when its cost passes 4 ms and never raises it.
- **Evidence:** `specks.mjs <home> <shots> --disable-gpu`.
- **Suggested fix:** let `quality` climb back slowly while the cost stays low (for example by 5 % a second under 1.5 ms).

### 5. Ticking a check in the settings by keyboard drops the focus (fault)

- **Did:** Beállítások, Tab to "Az elválasztók húzhatók", Space. The same on a connector's check.
- **Happened:** the check changed, and the focus was on nothing (`body`). The next Tab starts again at "Bezárás".
- **Expected:** the focus stays on the check that was pressed.
- **Why:** both handlers end in `draw()`, which rebuilds the whole dialog. Sliders do not: they only update their values.
- **Evidence:** `save.mjs` step 1, `tabprobe.mjs` (last lines).
- **Suggested fix:** update the check in place, or give the focus back to the same control after `draw()`.

### 6. On a slow machine the cost is the slider, not the particles

- **Did:** dragged the Hex slider to and fro for 2.5 s with the example and the session view open; then measured the particles.
- **Happened:**

  | Processor | Dragging a look slider (two runs) | Mozgás 100 %, 198 specks |
  |---|---|---|
  | full speed | 19 to 27 ms a frame, worst 100 to 133 ms | 16.7 ms, no frame lost |
  | 4 times slower | 79 to 129 ms a frame (8 to 13 a second) | 16.7 ms, no frame lost |
  | 6 times slower | 140 to 212 ms a frame (5 to 7 a second) | 16.7 ms with the graphics card; 22 to 24 ms without it |

  The particles' own work is 0.25 ms a frame at full speed and 2.4 to 2.9 ms six times slower. At Mozgás 50 % with nothing running
  the loop does not run at all.
- **Expected:** the look follows the hand; the worry in the plan was the particles, and they are fine.
- **Why:** every step of a slider computes the mix twice (`tokensFor`, `specksFor`), writes all 177 values on the shell page and sends
  them to every open feature page, which writes them again. Writing them and restyling the shell alone is 7 ms on this PC.
- **Evidence:** `drag.mjs`, `specks.mjs` (with and without `--disable-gpu`).
- **Suggested fix:** one `wear()` per animation frame; one `HexMix.mix()` per step; write only the values that changed; send the look to
  the feature pages when the hand lets go, or a few times a second.
- **About "the light mode" in my brief:** HEX has no setting of that name. I read it as the particles' own thinning on a slow machine.

### 7. West and Machine, or Öltöny and Gép? (confusion)

- **Saw:** the four sliders are labelled West, Hex, Tech, Machine in a window that is otherwise Hungarian
  ([`default-settings.png`](shots/cores/default-settings.png)). The design names the cores Öltöny, Hex, Tech, Gép (`core.js`, DESIGN §2).
- **Also:** the window has its own list of cores (`AXES` in `core/mix.mjs`, `axes` in `ui/text.mjs`), so a fifth core in `cores.json`
  would get no slider. The hexcores report asks for `HexMix.ORDER` (its step 6).
- **Suggested fix:** labels from `HexMix.CORES[id].name`, the list from `HexMix.ORDER`.

### 8. Nothing says the four weights share 100 % (confusion)

- **Did:** moved one slider as a newcomer.
- **Happened:** three other sliders moved by themselves. Nothing on the screen explains it: no total, no line of text.
- **Suggested fix:** one line under the four ("A négy együtt mindig 100 %"), or one stacked bar; together with the reset of finding 1.

### 9. The note under Részlet (confusion)

- **Did:** read the note under Részlet at every step, in the default weights and in pure Öltöny.
- **Happened:**
  - Pure Öltöny at 50 %: "Most: vezetékek és keretsarkok." Öltöny has neither; those are hex's traces and machine's brackets
    ([`west-settings.png`](shots/cores/west-settings.png)). From 30 to 40 % the note announces a change and nothing changes.
  - "Most:" names only the step reached last, which reads as if only that were on.
  - Steps without words: 65 % of Mozgás (light over wells), 75 % and 90 % of Részlet. Részlet says "Ez a teteje" from 80 %.
- **Expected:** the note tells what this mix shows now and what the next step brings in this mix.
- **Suggested fix:** build the note from the mix's own result (`layers`, each core's `details` with their `from`), not from one fixed
  list; say "eddig" for all that is on, or "legutóbb" for the last.

### 10. `status` and `data` show nowhere in the window (confusion)

- **Did:** counted which `--hx-*` values each style sheet of the window reads (`shell.css`, `client/base.css`, the three features).
- **Happened:** none of them reads a status mark (`--hx-mark-*`), a chip, a meter, a bar, a chart point or a figure. Nor the pulse,
  the scan, the head pips, the fall shadow or the reason and time of messages. Only `hex.css` does, and only the specimen loads it.
- **So:** of the 16 parts, the two that machine and tech are "best at" cannot be seen in HEX. In the default mix machine shows only as
  brackets on what is selected. The session list has one hexagon in five colours in every core
  ([`west-features.png`](shots/cores/west-features.png), [`machine-features.png`](shots/cores/machine-features.png)); in Öltöny
  "running" and "closed" differ only in lightness. The group headings do say the state in words.
- **Why it matters:** "who gives what in the default mix" (the builders' To confirm 1) cannot be judged in the window for these two.
- **Suggested fix:** the session view takes `--hx-mark-ask`, `-run`, `-pass`, `-stop`, `-idle` (the builders' own note); `base.css` gets
  a status chip and a meter. Or DESIGN says plainly that status and data are specimen-only for now.

### 11. Icons (confusion)

- **Machine:** phone, maximise, split right and split down are one broken-corner frame with two or three pixels of difference
  ([`machine-shell.png`](shots/cores/machine-shell.png)). I could not tell split right from split down without the tooltip.
  This answers the builders' To confirm 3 from a newcomer's eye: draw them more plainly.
- **Every core:** the window's close and a pane's close are the same drawing, 38 px apart, one under the other at the top right when
  there is one pane ([`default-shell.png`](shots/cores/default-shell.png)). A slip closes HEX instead of a pane.
- **Hex:** the minimise icon (a line with a dot) does not read as minimise.
- **Suggested fix:** plainer icons for those four in machine; a smaller or different close for panes.

### 12. A narrow pane loses its buttons (confusion)

- **Did:** the smallest window HEX allows (720 × 480, imitated), four panes side by side.
- **Happened:** two panes were 61 and 62 px wide. Their split and close buttons need 106 px and are cut away, so such a pane cannot be
  closed or split with the mouse (the palette still can). Names are cut mid-letter with no sign: "ÜR", "PÉ", "ÜRES PANE". The pick
  buttons are cut too ([`mix-small-four-panes.png`](shots/cores/mix-small-four-panes.png)).
- **Expected:** a pane never gets smaller than its own buttons, and a cut name ends in "…".
- **Suggested fix:** a smallest pane size in the layout (refuse the split below it); `text-overflow: ellipsis` on `.head .label`.
  This is the shell's layout, not the cores; found on the way.

### 13. Lines that mark something to use (polish)

Text passes everywhere. Lines that a person must find do not reach 3 : 1 (the level WCAG 1.4.11 asks for a control's boundary):

| | Öltöny | Hex | default | Tech | Gép |
|---|---|---|---|---|---|
| the divider between panes, 1 px (`line` on `bg`) | 1.48 | 1.48 | 1.68 | 2.14 | 2.28 |
| a button's outline (`button-line` on `bg`) | 1.48 | 1.48 | 2.15 | 4.01 | 5.17 |
| the frame of an idle pane (`frame` on `bg`) | 1.25 | 1.48 | 1.50 | 2.14 | 1.36 |

- DESIGN §4 says so for Öltöny's buttons only. Hex's are the same.
- **Suggested fix:** when the dividers can be dragged, draw their handle with `edge` (3 : 1 or more everywhere), or add a short grip.

### 14. The focus ring is 1 px in three looks (polish)

- **Measured:** `outline: max(var(--hx-focus-w), 1.5px)` computes to 1 px at 100 % scaling in Öltöny, Hex and the default mix; 2 px in
  Tech and Gép. Its contrast is high everywhere (9.7 to 13 : 1). In Öltöny the ring and the underline of an open row are the same
  1 px ivory line ([`west-focus-row.png`](shots/cores/west-focus-row.png)).
- **Suggested fix:** `max(var(--hx-focus-w), 2px)`.

### 15. Smaller things (polish)

- **DESIGN §8 is out of date:** "HEX's window does not load the specks yet, and its settings have no sliders for the two scales."
  Both are there since `237b8ac5`.
- **Two values nobody reads:** `--hx-live-bar` (hex's detail on tabs) and `--hx-bracket`. So hex's "live bar" detail does not exist on
  screen. (`--hx-chamfer` and `--hx-clip` are also unread, but they are the kept seam.)
- **Reduced motion while the settings are open:** everything stops at once, but the note under Mozgás keeps its old words until a
  slider moves.
- **Window buttons under a dialog:** with the settings open, one press on the window's close or minimise only closes the settings
  (`fonts.mjs`, last lines); the window needs a second press.
- **The palette cannot reach the look:** "megjelenes", "west", "hex" give "Nincs találat". Commands such as "Megjelenés: Hex" and
  "Alapkeverék" would give the keyboard a way to a pure core.
- **Seen once, not chased:** the settings opened again scrolled by about 20 px, the first heading half under the header
  ([`machine-small-settings.png`](shots/cores/machine-small-settings.png)), after the keyboard had been through the dialog before.
  A new window opens them at the top.
- **Öltöny's slider thumb** is a 3 px line; at 0 % it looks like a tick at the start of the track
  ([`west-settings.png`](shots/cores/west-settings.png)). The area that takes the press is full size.

## What holds

- **Tests:** 111 pass, 0 skipped (`Hex/design/test`, `Hex/desktop/test`). `build.js --check`: current.
- **One structure, no drift.** Every core has the same 20 colours, 11 type values, 22 numbers, 25 icons, 7 marks, and the same keys in
  all 10 dressing groups. They differ only where the design says so: `claims`, `details`, and `reason` / `stamp` in the voice.
  The style sheets read 167 names and the engine writes every one, in every pure core and in the default mix.
- **Contrast:** 15 screens (settings, shell, palette in five looks), both ends of both scales, the smallest window, and the texts
  inside the example and the session view: **no text under 4.5 : 1.** The lowest is 4.91, the group name on the selected palette row in
  pure Hex. Texts drawn over a gradient were measured against its most common colour.
- **Hungarian:** all nine bundled faces draw ő, ű, Ő and Ű from their own files (`fonts.mjs`), and Öltöny's Segoe UI has them. The
  palette finds "Példa" for "pelda" and "PÉLDA".
- **Keyboard:** Tab reaches the bar, the list, its divider, every pane's buttons, the frames, the picks and the dividers, in a sensible
  order. Escape closes a dialog and gives the focus back. Arrows, Page Up / Down, Home and End move a slider. Arrows move a divider.
- **Saved and restored:** the mix with both scales, the dividers, the panes, the window's place. A change survives the process being
  killed 150 ms after the mouse button is let go. A mix saved before the scales loads and follows the start value until a scale moves.
- **Reduced motion:** the particles and every animation stop at once.
- **The four looks** are plainly four: [`west`](shots/cores/west-shell.png), [`hex`](shots/cores/hex-shell.png),
  [`tech`](shots/cores/tech-shell.png), [`machine`](shots/cores/machine-shell.png), and [the default mix](shots/cores/default-shell.png).

## Not checked

- The specimen in a browser: the 16 chosen parts and the presets were covered only by the tests and by reading.
- MindSpace in each core (it has its own reviewer); the session view only as far as the cores dress it.
- A really weak machine, a display at 125 or 150 %, Android, a screen reader, Windows high-contrast mode.
- Whether the looks are *right*: that is the Founder's eye, not a measurement.

## To confirm

1. **Finding 1:** is a reset to the start mix wanted in the window, and presets for the four pure cores?
2. **Finding 2:** should a mix this HEX cannot read be kept untouched, or is falling back to the start mix acceptable as long as it says so?
3. **Finding 7:** Öltöny and Gép on the sliders, or West and Machine everywhere?
4. **Finding 10:** should the session view wear the cores' status marks now, or stay as it is until its own round?
5. **Finding 6:** is HEX meant to run on a machine 4 to 6 times slower than this PC? If not, it drops to polish.
6. **The rig** (`docs/hex/reviews/tools/cores/`, about 900 lines) is committed so the builders can re-run each finding. Keep it, or
   remove it once the fixes are in?
