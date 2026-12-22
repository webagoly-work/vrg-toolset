# HEX: the design system

One system, four axes: **west** (Öltöny), **hex**, **tech**, **machine** (Gép). A mix is four weights that add up to 1; the
engine turns it into the full set of `--hx-*` values. Everything is in `Hex/design/`, with no dependencies and nothing
from the network. Built 2026-12-22 by HexSuit from the sources in the charter's §2.

| File | What it is |
|---|---|
| `axes.js` | The four axes as data, each value with its origin. **Change a look here.** |
| `hex-mix.js` | The engine: `mix`, `apply`, `parse`, `serialize`, `shift`, `pure`, `say`. |
| `tokens.css` | The default mix as plain CSS, so a page has the look before JS runs. Generated: `node Hex/design/tools/build-tokens.js`. |
| `hex.css` | The base components. They read `--hx-*` only. |
| `fonts/` | Barlow Condensed, Barlow, Inter, JetBrains Mono (all OFL, licences beside them). |
| `specimen.html`, `serve.js` | The specimen and its local server. |

## 1. Using it

```html
<link rel="stylesheet" href="design/fonts/fonts.css">
<link rel="stylesheet" href="design/tokens.css">
<link rel="stylesheet" href="design/hex.css">
<body class="hx"> …
<script src="design/axes.js"></script><script src="design/hex-mix.js"></script>
<script> HexMix.apply({ format: 'hex-mix', version: 1, west: .25, hex: .4, tech: .2, machine: .15 }); </script>
```

- Both scripts also load with `require()`. `mix()` never throws: a record it cannot use gives the default mix, and
  `problems` says why. `parse()` is the strict reader for files: it refuses an unknown format or version.
- `apply()` fires `hx:mix` on `document`, with the whole result in `detail`, and sets `data-hx-lead` on `<html>`.
- The twelve base roles of the charter are all there, unrenamed. `--hx-chamfer` is a length: how far the top-left cut runs
  along the top. A ready polygon is in `--hx-clip`.

## 2. What each axis decides

| | west · Öltöny | hex | tech | machine · Gép |
|---|---|---|---|---|
| **In a word** | calm | form | density | attention |
| **Colour** | near-black, ivory accent, almost no hue | the same black, one cyan accent | greys only; colour is for status | cold black, yellow for you, cyan for the system |
| **Type** | thin wide caps, Segoe UI | condensed caps, Barlow | condensed semi-bold caps, Inter text | everything that labels is mono |
| **Shape** | square, 1 px radius | 14 × 8 chamfer, 60° capsules | two opposite 6 px cuts | square, corner brackets |
| **Line** | faint hairline | hairline, sheen on top, 120° traces | strong frame, clear control edges | faint frame; the brackets carry it |
| **Motion** | 320 ms, unhurried | 280 ms, data flows in dashes | 150 ms ease-out, only work moves | 150 ms |
| **Density** | airy, 24 px gutter | medium | tight, 10 px gutter | medium, 16 px gutter |
| **Wording** | a short plain phrase (derived) | at most two words (observed) | adds the reason and the numbers (derived) | puts the time in front (derived, from the POV captions) |

**Origin marks:** `s` = observed in the source · `f` = observed as a see-through colour, flattened over the axis' own panel ·
`d` = derived here, because the source has nothing for that role. Where each value was found is in `axes.js`. A test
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

## 3. How the mix is made

1. **Numbers average** by weight: tracking, gutters, heights, durations, easing.
2. **Colours average in OKLCH.** Lightness and chroma are weighted means. Hue is a vote with the weight squared, and greys
   do not vote. So the leading colour keeps its name and a minor axis only warms or cools it.
3. **Live never turns into "pass".** Halfway from hex's cyan to machine's yellow lies green. As the mixed hue nears the
   green of `pass`, live loses its colour and becomes white light, which is what it already is in west and tech.
4. **Fonts are voted.** The face with the most weight behind it wins, and axes that share a face add up. Sizes and weights
   average only over the axes that voted for it, because a size belongs to its face. A tie goes to hex, then west, tech,
   machine. "On" buttons follow the same rule: filled if west wins, otherwise a tint.
5. **Details are layered.** Below 15 % an axis adds only its colours and numbers. At 15 % its own details appear at
   40 % strength, and they are complete at 50 %, so a detail is never too weak to be seen as intended.
   - west: a soft fall shadow · hex: sheen, traces, head pips, the live bar, the lattice on the ground
   - tech: the reason in messages, the 24 px grid · machine: brackets, scan lines in wells, the time in messages
   - Only one pattern lies on the ground: the lattice if hex is at least as heavy as tech, else the grid.
   - Brackets mark what is selected. They stand on idle panels only when machine leads.
6. **Cuts are details, not numbers.** Averaged, a third of a chamfer looks like a rounded corner (seen on the first specimen).
   So cuts grow with the strength of the layer. Two opposite corners take the larger cut of hex and tech; the other two are
   hex's alone and shrink as tech comes in. Button ends keep their 60° and only take more or less of the end.
7. **The contrast guard comes last** and moves lightness only. It holds text at 4.5 : 1 (ink at 7) on every ground, on
   hovered, pressed and selected surfaces, and signals on their own tint; control edges at 3 : 1.

The guard changes these values even at the pure corners, because the source value is below AA somewhere it can now stand:

| Axis | Role | Source | Here |
|---|---|---|---|
| west | `stop` | #e0543e | #e75b44 |
| west | `faint` | #5d5c59 | #7e7d79 |
| hex | `edge` | #5a5a60 | #606167 |
| tech | `faint` | #808080 | #818180 |

Pure west's `edge` is also ours: the suit draws controls with a hairline that is under 3 : 1. Fields and switches use `edge`;
buttons keep the suit's hairline, since their label already identifies them.

## 4. The default mix

**west .25 · hex .40 · tech .20 · machine .15**

- **Hex leads.** The program is called HexFields; the shape, the condensed caps and the cyan are what it is recognised by.
- **West is second.** It shares hex's black, so it adds room, slower motion and restraint without fighting it.
- **Tech at .20** gives clearer control edges and tighter rows, and messages that say why.
- **Machine at .15** is exactly where its details begin: brackets on what is selected and the time in messages. More would
  pull the cyan towards green.

It comes out as live `#a5dede`, ink `#ebeae6` on `#0e0e10`, a 11.6px chamfer, a 17px gutter, 30px controls and 245ms.

## 5. Components

`hex.css` has the shell bar and tabs, panel (plain, raised, locked), well, button (plain, `main`, `stop`, `quiet`, on), field,
switch, list row, status chip, work-in-progress line, dialog and toast. The specimen shows hover, press, focus, off and
disabled where they apply. The classes `is-hover`, `is-press` and `is-focus` show a state without the pointer.

- A shape paints two layers cut by the same polygon: the line, and the fill 1 px inside it. A fill has to be opaque;
  see-through colours go in `--_tint`.
- A status always has its own mark as well as a colour.
- Put `<i class="hx-lock"></i>` last in a box that can be selected; the brackets draw themselves there.
- `HexMix.say({ what, reason, time }, result.voice)` builds a message in the mix's voice.
- `prefers-reduced-motion` stops all movement.

## 6. Limits

- Dark only. West and tech have light versions in their sources; hex and machine do not.
- Hex's title asks for Barlow Condensed 300. The lightest bundled weight is 400, so the browser uses that.
- West's faces (Segoe UI, Cascadia Mono) come from Windows and are not bundled. On Android they
  fall back to the system fonts, so the companion needs its own choice.
