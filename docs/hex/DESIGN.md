# HEX: the design system

Four complete cores (and a fifth, §9), **west** (Öltöny), **hex**, **tech** and **machine** (Gép), and an engine that mixes them. Each core stands on
its own: its own colours, type, shape, icons, ground, component dressings, status marks, empty state, data marks and movement.
A mix is four weights that add up to 1, plus two scales of their own, **detail** (Részlet) and **motion** (Mozgás, §7); the engine turns
it into one full set of `--hx-*` values, and a page needs nothing else.
Everything is in `Hex/design/`, with no dependencies and nothing from the network. The engine and the values are HexSuit's
(2026-12-22), and so are the two scales and the particles; the four full cores are HexCores' (same day). A fifth, **terminal**, was added by Tern on 2026-12-23 (§9); it weighs 0 in the default mix.

| File | What it is |
|---|---|
| `cores/cores.json` | Which cores there are, their order, the default weights, and **where the two scales start** (`hex-cores` v1). |
| `cores/<core>/` | One core. **Change a look here**, then run the build. |
| `tools/build.js` | Puts the cores together: writes `cores.js`, `motion.css` and `tokens.css`. `--check` tells if one is out of date. |
| `hex-mix.js` | The engine: `mix`, `apply`, `parse`, `serialize`, `shift`, `take`, `pure`, `say`. It knows no core by name. |
| `hex-specks.js` | The particles of the motion scale, all of them. Optional: without it everything else still works. |
| `tokens.css` | The default mix as plain CSS, so a page has the look before JS runs. Generated. |
| `hex.css` | The base components. They read `--hx-*` only. |
| `fonts/` | Barlow Condensed, Barlow (400, 500, 700), Inter, JetBrains Mono, VT323 (all OFL, licences beside them). |
| `specimen.html`, `serve.js` | The specimen and its local server. |

## 1. Using it

```html
<link rel="stylesheet" href="design/fonts/fonts.css">
<link rel="stylesheet" href="design/motion.css">
<link rel="stylesheet" href="design/tokens.css">
<link rel="stylesheet" href="design/hex.css">
<body class="hx"> …
<script src="design/cores.js"></script><script src="design/hex-mix.js"></script><script src="design/hex-specks.js"></script>
<script> HexMix.apply({ format: 'hex-mix', version: 1, west: .25, hex: .4, tech: .2, machine: .15, detail: .5, motion: .5 }); </script>
```

- The scripts also load with `require()`. `mix()` never throws: a record it cannot use gives the default mix, and `problems` says
  why. `parse()` is the strict reader for files: it refuses an unknown format, version, part or core.
- `apply(record, element?)` writes the values on `<html>`, or on one element, so two looks can stand side by side. On `<html>` it also
  fires `hx:mix` on `document`, with the whole result in `detail`.
- **Names are never changed, only added.** All 71 names of the first version are here with the same meaning; there are 177 now.
  `--hx-chamfer` is a length: how far the top-left cut runs along the top.
- **In HEX itself** the shell (`ui/shell.css`) and a feature's start (`ui/client/base.css`) wear these values. A feature that loads
  `/_hex/base.css` gets the dressed buttons, fields, checks, sliders and the mark on the current row without doing anything. Those
  rules have no weight (`:where()`), so the feature's own always win.

### The record

```json
{ "format": "hex-mix", "version": 1, "west": 0.25, "hex": 0.4, "tech": 0.2, "machine": 0.15, "detail": 0.5, "motion": 0.5 }
{ "format": "hex-mix", "version": 2, "weights": { "west": 0.25, "hex": 0.4, "tech": 0.2, "machine": 0.15 }, "detail": 0.5, "motion": 0.5, "parts": { "icons": "machine" } }
```

Version 2 adds `parts`, single parts taken from a chosen core, and room for more cores. Both are read. What the engine writes is
version 1 whenever that says it all. `detail` and `motion` may be missing in both versions: such a mix still loads and gets the start
value. The engine always writes them, so changing the start value later does not move a mix that was saved.

## 2. What each core is

| | west · Öltöny | hex | tech | machine · Gép |
|---|---|---|---|---|
| **In a word** | calm | form | density | attention |
| **Colour** | near-black, ivory accent, almost no hue | the same black, one cyan accent | greys only; colour is for status | cold black, yellow for you, cyan for the system |
| **Type** | thin wide caps, Segoe UI | condensed caps, Barlow | condensed semi-bold caps, Inter text | everything that labels is mono |
| **Shape** | square, 1 px radius | 14 × 8 chamfer, 60° ends | two opposite 6 px cuts | square, corner brackets |
| **Ground** | chalk stripe, 28 px | flat-top lattice | drawing paper, 24 px, every fifth line stronger | survey crosses |
| **Icons** | one thin line, open | hexagons and 60° ends | solid, with filled halves | broken corners round the thing |
| **Button** | hairline; on = filled | 60° ends, sheen on top | a thick left edge | two tall brackets |
| **Field** | only a line below | two cut corners | a ruler along the bottom | brackets and scan lines |
| **List** | ruled lines; a short underline marks the row | a bar and a corner mark | a bar with a ruler | brackets round the row |
| **Panel, when active** | a short line at the top | brighter frame, 120° trace | two lit corners | yellow brackets |
| **Dialog** | a soft shadow, a fading line on top | large chamfer, tinted head | two cuts, a thick mark at the right | big brackets, scan lines behind it |
| **Empty state** | an empty hanger | an open cell | a drawing sheet with dimensions | a finder that found nothing |
| **Data** | thin stems and a hairline meter | slanted blocks | solid bars on a scale | counted segments |
| **Motion** | 320 ms, a short rise | 280 ms, opens from the middle | 150 ms, a cut from top to bottom | 150 ms, brackets close in |
| **Ruling, at high detail** | a second hairline | slanted ticks | a ruler | small crosses |
| **Specks, at high motion** | soft dots, drifting | dashes run the outline | step from mark to mark | crosses wait, then dart |
| **Wording** | a short plain phrase (derived) | at most two words (observed) | adds the reason and the numbers (derived) | puts the time in front (derived) |

**Origin.** The values below come from the sources; the icons, grounds, marks, empty states and dressings were drawn new for Hex on
2026-12-22. Nothing was copied from the show, and no outside asset is used except the four OFL fonts. Each file says so at its top.

**Marks in the tables:** `s` = observed in the source · `f` = observed as a see-through colour, flattened over the core's own panel ·
`d` = derived here, because the source has nothing for that role. Where each value was found is in `cores/<core>/core.js`. A test
re-reads the sources and compares every colour, and the numbers a source states as a token.

### Colour
| | west | hex | tech | machine |
|---|---|---|---|---|
| ground `bg` | #040405 s | #040405 s | #0c0c0c s | #0d0f10 s |
| well `sunk` | #08080a s | #08080a s | #060606 s | #08090a s |
| `panel` | #0c0c0e s | #0b0b0d s | #131313 s | #131617 s |
| `raised` | #121215 s | #121215 s | #191919 s | #191d1f s |
| divider `hair` | #1f1f23 s | #1f1f23 s | #2b2b2b f | #282c2d f |
| `line` | #2c2c32 s | #2c2c32 s | #484848 f | #4a4e4f f |
| panel frame `frame` | #1f1f23 s | #2c2c32 s | #484848 f | #282c2d f |
| control edge `edge` | #6b6964 d | #5a5a60 s | #717171 s | #7c868c s |
| button fill | #0c0c0e s | #121215 s | #131313 s | #131617 s |
| button line | #2c2c32 s | #2c2c32 s | #717171 s | #7c868c s |
| `ink` | #e9e7e2 s | #e9e7e2 s | #f0f0f0 s | #eceff0 s |
| `dim` | #9a9893 s | #9a9893 s | #b1b1b1 s | #a9b1b5 s |
| `faint` | #5d5c59 s | #7f7d78 s | #808080 s | #7d868b s |
| `live` | #d8d2c4 s | #7ed3df s | #e8e8e8 s | #f5d547 s |
| text on live | #050505 s | #040405 s | #060606 s | #111213 s |
| at work `run` | #d8d2c4 d | #7ed3df s | #c7c7c7 s | #7fdbe4 s |
| `ask` | #e0a43e s | #f0c24b s | #e1b75c s | #f2a250 s |
| `stop` | #e0543e s | #ff5a3c s | #ffa096 s | #ff5d50 s |
| `pass` | #3ee08f s | #8fd49a s | #83d494 s | #82d69c s |
| top edge `sheen` | #2c2c32 d | #8d9297 s | #484848 d | #4a4e4f d |

### Type
| | west | hex | tech | machine |
|---|---|---|---|---|
| label face | Segoe UI s | Barlow Condensed s | Barlow Condensed s | JetBrains Mono s |
| text face | Segoe UI s | Barlow s | Inter s | Inter s |
| data face | Cascadia Mono s | JetBrains Mono s | JetBrains Mono s | JetBrains Mono s |
| label size, px | 11 s | 13 s | 11 s | 11 s |
| label weight | 500 s | 500 s | 600 s | 500 d |
| title size | 34 s | 34 s | 24 s | 24 s |
| title weight | 300 s | 300 s | 600 s | 500 d |
| panel head size | 13 d | 17 s | 15 s | 13 s |
| panel head weight | 500 d | 500 s | 600 s | 500 d |
| text size | 14 d | 15 s | 12 s | 13 s |
| data size | 12 d | 12 s | 12 s | 12 s |

### Line, shape, density, motion
| | west | hex | tech | machine |
|---|---|---|---|---|
| label tracking, em | 0.26 s | 0.2 s | 0.12 s | 0.16 s |
| title tracking | 0.26 d | 0.26 s | 0.06 s | 0.14 s |
| line height | 1.5 d | 1.467 s | 1.35 s | 1.45 s |
| radius, px | 1 s | 2 s | 0 s | 0 s |
| cut top left / bottom right, across | 0 s | 14 s | 6 s | 0 s |
| the same, down | 0 s | 8 s | 6 s | 0 s |
| cut top right / bottom left, across | 0 s | 14 s | 0 s | 0 s |
| the same, down | 0 s | 8 s | 0 s | 0 s |
| button ends (1 = full 60° capsule) | 0 s | 1 s | 0 s | 0 s |
| focus line, px | 1 s | 1.5 s | 2 s | 2 s |
| glow, px | 0 s | 0 s | 3 s | 6 s |
| tint of an "on" button | 0.15 d | 0 s | 0.15 s | 0.13 s |
| gutter, px | 24 s | 16 d | 10 s | 16 s |
| panel padding | 20 d | 16 d | 8 s | 12 s |
| control height | 31 s | 32 d | 24 s | 28 s |
| list row | 36 d | 32 d | 28 s | 28 s |
| transition, ms | 320 s | 280 s | 150 s | 150 s |
| ease x1 | 0.2 s | 0.2 s | 0 s | 0.2 s |
| ease y1 | 0.7 s | 0.7 s | 0 s | 0.7 s |
| ease x2 | 0.1 s | 0.1 s | 0.58 s | 0.2 s |
| ease y2 | 1 s | 1 s | 1 s | 1 s |
| data dash cycle, s | 2.4 d | 1.2 s | 1.2 s | 1.2 d |

## 3. The parts of a core

Every core has the same files with the same names inside; a test compares them.

| File | Holds |
|---|---|
| `core.js` | name, rank, claims, voice, how its specks fly, colours, type, numbers, layered details with their step on the detail scale, the ground pattern |
| `dress.js` | what the components look like: whole CSS values, one group per part. It names no colour, only `--hx-*` roles. |
| `icons.svg` | 25 icons on a 16 px box. `<i class="hx-icon" data-icon="search">` or the mask `--hx-icon-search` |
| `marks.svg` | idle, live, run, ask, stop, pass (`--hx-mark-*`), and the point of a chart |
| `empty.svg` | the drawing of the empty state (`--hx-empty`) |
| `motion.css` | five movements: enter, lock in, at work, pulse, scan |

A part can come from one core while the rest follows the mix: `HexMix.take(record, 'icons', 'machine')`, and `null` gives it back.

| Part | In a mix | What it covers |
|---|---|---|
| `color`, `type`, `shape`, `space` | averages (fonts are voted) | colours and signals · faces, sizes, tracking · corners, focus line · gutters and heights |
| `motion` | both | duration and easing average; the movements come from one core |
| `ground`, `icons`, `button`, `field`, `list`, `tabs`, `panel`, `dialog`, `status`, `empty`, `data` | one core gives it | the pattern, the drawings, the dressing |

**A fifth core:** copy a folder in `cores/`, change what is in it, add its name to `cores.json`, run the build. The engine does not
change (a test does this with a made-up core). A record that uses it is version 2; a HEX without that core says so and goes on.

## 4. How the mix is made

1. **Numbers average** by weight: tracking, gutters, heights, durations, easing.
2. **Colours average in OKLCH.** Lightness and chroma are weighted means. Hue is a vote with the weight squared, and greys
   do not vote. So the leading colour keeps its name and a minor core only warms or cools it.
3. **Live never turns into "pass".** Halfway from hex's cyan to machine's yellow lies green. As the mixed hue nears the
   green of `pass`, live loses its colour and becomes white light, which is what it already is in west and tech.
4. **Fonts are voted.** The face with the most weight behind it wins, and cores that share a face add up. Sizes and weights
   average only over the cores that voted for it, because a size belongs to its face. A tie goes to hex, then west, tech, machine.
5. **What cannot be averaged is cast.** Half a hanger and half a finder is nothing, so such a part comes whole from one core: the one
   with the most weight. A core's weight counts more for what it is best at (`claims`): west for the dialog and the empty state
   (1.8 times), tech for lists and data (2.2), machine for status (3). A core below 15 % is not asked, so a claim never brings back
   a core that was nearly turned off. This is how four cores stay visible in one mix.
6. **Details are layered.** Below 15 % a core adds only its colours and numbers. At 15 % its own details appear at 40 % strength, and
   they are complete at 50 %.
   - west: a soft fall shadow · hex: sheen, traces, head pips, the live bar
   - tech: the reason in messages · machine: brackets, scan lines in wells, the time in messages
   - Brackets mark what is selected. They stand on idle panels only when machine leads.
7. **Cuts are details, not numbers.** Averaged, a third of a chamfer looks like a rounded corner. So cuts grow with the strength of the
   layer. Two opposite corners take the larger cut of hex and tech; the other two are hex's alone and shrink as tech comes in.
   Button ends keep their 60° and only take more or less of the end.
8. **The contrast guard comes last** and moves lightness only. It holds text at 4.5 : 1 (ink at 7) on every ground, on
   hovered, pressed and selected surfaces, and signals on their own tint; control edges at 3 : 1. It works on chosen parts too.

**Meaning.** In all 1,771 mixes of the 5 % sweep `ask` stays amber (hue 64 to 88), `stop` red (26 to 33) and `pass` green (148 to 157),
and no two of them come close. Colour is never the only signal: every core has six marks of six different shapes.
`live` and `run` are the same colour in west and hex (in west by our choice, in hex as in its source); there only the mark tells
them apart.

The guard changes these values even at the pure cores, because the source value is below AA somewhere it can now stand:

| Core | Role | Source | Here |
|---|---|---|---|
| west | `stop` | #e0543e | #e75b44 |
| west | `faint` | #5d5c59 | #7e7d79 |
| hex | `edge` | #5a5a60 | #606167 |
| tech | `faint` | #808080 | #818180 |

Pure west's `edge` is also ours: the suit draws controls with a hairline that is under 3 : 1. Fields and switches use `edge`;
buttons keep the suit's hairline, since their label already identifies them.

## 5. The default mix

**west .25 · hex .40 · tech .20 · machine .15**

- **Hex leads.** The program is called HexFields; the shape, the condensed caps and the cyan are what it is recognised by. It gives
  the ground, icons, buttons, fields, tabs, panels and movement.
- **West is second.** It shares hex's black, so it adds room and restraint without fighting it. It gives the dialog and the empty state.
- **Tech at .20** gives clearer control edges, the lists and the data display, and messages that say why.
- **Machine at .15** is exactly where its details begin: the status marks, brackets on what is selected, the time in messages.
  More would pull the cyan towards green.

It comes out as live `#a5dede`, ink `#ebeae6` on `#0e0e10`, a 11.6px chamfer, a 17px gutter, 30px controls and 245ms.

## 6. Components

`hex.css` has the shell bar and tabs, icon, letter holder, panel (plain, raised, locked), well, button (plain, `main`, `stop`, `quiet`,
on), field, drop-down, switch, check, slider, list row, status chip, work-in-progress line, dialog, toast, empty state, figure, meter,
bars, line chart and table. The specimen shows hover, press, focus, off and disabled where they apply. The classes `is-hover`, `is-press`
and `is-focus` show a state without the pointer.

- **Cut corners** are `border-radius` with `corner-shape: bevel`, so a border, a focus ring and a clipped picture follow the cut.
- **A dressing is a whole CSS value**, such as `background: var(--hx-btn-fill)`. A page never asks which core is in use.
- A status always has its own mark as well as a colour.
- A focus ring is never thinner than 2 px, whatever the core's focus line is: `max(var(--hx-focus-w), 2px)`.
- A shadow that is off is `0 0 transparent`, not `none`: it stands in a list of shadows, where `none` would undo the whole list.
- Put `<i class="hx-lock"></i>` last in a box that can be selected; the brackets draw themselves there.
- `HexMix.say({ state, what, reason, time }, result.voice)` builds a message in the mix's voice. Pass the state (§7).
- `.hx-more` is second-level text, `.hx-extra` third-level; a feature with `/_hex/base.css` has both classes too.
- **Movement** uses a mask or opacity, never `clip-path`: a clipped dialog does not take a click while it opens.
- `prefers-reduced-motion` stops all movement, in the shell and in features too.

**The specimen** (`node Hex/design/serve.js`, then http://127.0.0.1:8141/specimen.html) has two views. *Négy mag* puts the four cores
side by side, each part level in all four. *Keverő* tries any mix and any chosen part. The address can hold it:
`?view=cores&part=button` or `?view=mix&mix=default&take=icons:machine,motion:west&detail=1&motion=1`; `mix` takes a core, `default`, `even` or four numbers.

## 7. The two scales: detail and motion

The cores say what the look *is*; the scales say how much of it is shown and how much of it moves. Each goes from 0 to 1 (0 to 100 %)
on its own, outside the 100 % of the weights. **At .5 every value is the one the cores define**, so §2 to §5 describe the middle.
`HexMix.shift(record, 'detail', .8)` moves one and changes nothing else. Where they start is one line, `scales` in `cores/cores.json`.

**Detail** · what appears from where:

| From | Appears |
|---|---|
| 0 | names, field labels, states, errors, questions, controls; cut corners, focus and the marks of what is selected. **Never hidden.** |
| .10 / .20 / .30 | west's shadow / second-level text, hex's head pips / hex's sheen, the ground, reasons and times in messages |
| .40 | hex's traces, machine's scan lines and idle brackets |
| .50 | the look as the cores define it |
| .70 / .75 / .80 / .90 | third-level text / the reason in every message / the core's ruling on panel heads / the time in every message |

- Outlines follow it all the way: frames and dividers sink towards the panel below .5 and rise towards the control edge above it; the
  panel's line grows from 1 to 2 px. Control edges, text colours and signals never change, so contrast is the same everywhere.
- Ornament stays with its core: more detail strengthens what is in the mix and never brings in an absent core.
- Less on the page means more room: gutter and padding go from 115 % at 0 to 85 % at 1.
- A message whose state is `ask` or `stop` keeps its reason at any detail.

**Motion** · what starts from where:

| From | Moves |
|---|---|
| 0 | nothing: no transition, no animation, no particle. The work line stands still but stays visible. |
| .10 / .20 | transitions and opening, short at first / the line of running work |
| .30 / .40 | the marks close in on what is selected / the live mark pulses |
| .50 | specks run along the work line |
| .60 / .65 | specks live on the outline of what is selected / light passes over wells |
| .70 | a short scatter from a pressed control and from a new message, in its state's colour |
| .80 / .90 | the swarm: specks on the ground around every panel / it shies away from the pointer |

**What a core gives to them:** the step of each of its own details (`from` in `core.js`; one without it is never hidden), the ruling
(`panel-ticks`), the pulse and the scan (`pulse`, `sweep`, `sweep-fill` in `dress.js`), and how its specks fly (`speck`). What all share is in
`hex-mix.js`: `DETAIL`, `MOTION` and which movement belongs to which step. If the part `motion` is taken from one core, its specks fly alone.

**The specks** take their idea and their ways of moving from the Raj, MindSpace's swarm gizmo (`Otletter/mindspace/gizmos/raj.js`).
There they decorate; here each one says something: *this runs, this is selected, that was received*. Every core flies its own share, by
weight, so the swarm is itself a picture of the mix. **The whole of it is `hex-specks.js`:** to try another idea, replace that file. It
gets the numbers in `result.specks` and names no core; a core only picks one of its four ways, `mist`, `orbit`, `step` or `dart`.

- They keep to a band outside an outline (4 px on a selection, 20 px for the swarm) and do not enter the box. The swarm is drawn
  behind the page. Text straight on the ground, close to a panel, can have a speck behind it; put running text on panels. A scatter flies
  free for half a second and can cross what is beside it.
- The loop runs only while a speck is on screen, and thins the specks if its own work passes 4 ms a frame. Once that work is under
  1.5 ms again they come back, 5 % a second.
- What they live on is in `HexSpecks.targets`, as selectors; a page with other classes sets its own.
- `prefers-reduced-motion` wins over the scale. The specimen says so when it applies.

## 8. Limits

- Dark only. West and tech have light versions in their sources; hex and machine do not.
- `corner-shape` needs Chromium 139 or newer. HEX's own Electron has it; Firefox, Safari and an older Android WebView show rounded
  corners instead of cut ones.
- Hex's title asks for Barlow Condensed 300. The lightest bundled weight is 400, so the browser uses that.
- West's faces (Segoe UI, Cascadia Mono) come from Windows and are not bundled. On Android they
  fall back to the system fonts, so the companion needs its own choice.
- HEX's settings store only version 1 so far, so a chosen part cannot be saved yet (`docs/hex/reports/hexcores.md`, "Settings"). A
  version 2 mix in the file is not worn: the window shows the default mix, says so, and leaves the saved one in the file until the
  person changes the look.
- The window has sliders for the four weights and the two scales, and a button back to the default mix. It has no presets.

## 9. The terminal core (a fifth core, Tern, 2026-12-23)

A black screen of one grey ramp, a dot grid, hatch stripes, and two rare colours: teal for live, red for stop. In a word: **idle**.
It is the first core added the way §3 says: a folder in `cores/terminal/`, its name in `cores.json`, one run of `tools/build.js`. The engine did not change.
**It weighs 0 in the default mix**, so the default look, `tokens.css` (but for the weights in its first line) and every record that was saved stay as they were.
The window's own sliders know four cores (`AXES` in `Hex/desktop/core/mix.mjs`), so the terminal is reached through a version 2 record or the specimen
(`?view=mix&mix=terminal`), not through a slider yet (report, To confirm).

**Inspiration, not a copy.** The look comes from Tower's analysis of the public Scipnet Terminal site's stylesheet. The site has no licence: no code,
asset, logo or text of it is here. What is used are plain values (colours, sizes) and generic CSS techniques (a dot grid from a gradient, a hatch from
`repeating-linear-gradient`), and two OFL faces. Each value in `core.js` says which it is (`s` observed in the analysis, `d` derived here).

| | terminal · Terminál |
|---|---|
| **Colour** | black `#000`; ink #ffffff, dim #9d9d9d, faint #757575 (lifted to #7a7a79 by the guard); border #6b6b6b; live teal #4bc0c0, stop red #d24444 (lifted to #e35451) |
| **ask, pass** | not in the site, so derived with its restraint: a muted amber #cdaa5f and a muted green #7cb976, chroma about the teal's (0.10 to 0.11), under what the other cores use. The green's OKLCH hue is 142: the engine pulls live away from pass when the hues are closer than 52°, and teal (195) would have been dulled by a greener-teal pass at 152 |
| **Type** | Barlow for labels and text (labels 11 px caps, tracking .27 em = 3 px; title 40 px bold), VT323 for data (16 px: a pixel face reads small) |
| **Shape** | square, no cut corners; a 1 px grey line round everything |
| **Ground** | a 1 px dot every 50 px and a very faint line grid on the same pitch |
| **Hatch** | `repeating-linear-gradient(-45deg, ink at 25% 0 3px, transparent 3px 4px)`: letter holders, panel and dialog title bars (5 px strip), the lit panel, the status chip, the work line, the bar chart's body |
| **Tabs** | active: a 5 px bar of ink on top and a grey that fades away below |
| **Button** | thin 1 px border, black, hover a light veil; the "on" state a teal tint |
| **Icons** | 25 thin (1.1 px) square icons, mitred, no round ends; marks are squares (idle hollow, live a core, run hatched, ask a triangle, stop a crossed square, pass a tick) |
| **Empty state** | an idle terminal: a window with a hatched bar, a prompt and a cursor |
| **Motion** | 200 ms; dialogs open as a TV switch-on (`scaleY` from a thin line); the cursor blinks (the pulse); work is a hatched line; speck way `step` (shared with tech: hex-specks.js knows four) |
| **Wording** | at most three words, the time first (a log line) |

**Live details, optional, in `motion.css`** (a page puts the class on a box; none starts by itself; `prefers-reduced-motion` stops them):
`.hx-boot` types its lines in (`<div class="hx-boot" style="--n:24"><span>CONNECTING...</span><span>SCAN COMPLETE</span></div>`),
`.hx-radar` is a ring with one turning arm, `.hx-wave` is a waveform of bars.
**The CRT overlay is `.hx-crt`: off unless asked for**, never in a look. It adds scanlines, a soft text glow, a faint flicker and a vignette, and lowers
contrast a little under it, so it is a mood and not an accessibility setting. These classes do not follow the motion scale (a mix's `motion` is
carried by variables; these are classes): only the reduced-motion setting stops them.

**Fonts.** `fonts/` gained VT323 400 (latin and latin-ext) and Barlow 700 (latin and latin-ext), from Google Fonts' files, with VT323's OFL text
(`OFL-vt323.txt`; Barlow's licence was already there). They are registered as `HX VT323` and `HX Barlow`; nothing is loaded from the network.
Ő and ű are in the latin-ext files (U+0151, U+0171): `docs/hex/reviews/tools/terminal/glyphs.mjs` shows `document.fonts.check` true for both faces and for
Barlow 400, 500 and 700, and the text drawn in the window is the face, not a fallback.

**The guard.** In pure terminal the engine lifts two values: `faint` (#757575 → #7a7a79, 4.5 : 1 on a raised surface) and `stop` (#d24444 → #e35451, 4.5 : 1 on its own tint).
No text in the window is under WCAG AA in the pure core or in a mix with terminal at 30 %. The pure core's lowest text is 5.8 : 1 (`reports/tern.md`).
