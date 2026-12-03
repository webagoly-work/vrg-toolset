# FUI — VRG design system, first build (v0.1)

FUI is a new VRG house style for instrument-like views: the VRG Kocka cube view, isometric city blocks, the Planner
building/object viewer, the client-site homepage, VRG Térkép range rings and the VRG Stack exploded layers (none of
these is wired up yet). It is a separate system from Mélyvíz (`shared/melyviz.css`, `--mv-*`) and the UI Kit
(`shared/vrg-ui-kit/`, `--vk-*`). It borrows their conventions, not their look.

- **Gallery:** `gallery.html`, one self-contained page. Every token and component is on it, and it rethemes live from
  three XY pads and the colour pickers. Open it straight from disk. START → **D**.
- **Checks:** `node shared/fui/test/verify.js` lints the CSS and runs the gallery headless in Chromium. Add `--lint`
  for the lint only.
- **Build:** `node shared/fui/build.js` inlines the sources into `gallery.html`. `--check` fails when the gallery is stale.

Everything here was drawn new for VRG: no traced or reference images, no third-party assets, system fonts only.

## Files

| file | what |
|---|---|
| `tokens.css` | every `--fui-*` custom property: colours, knobs, space, type, motion; presets |
| `fui.css` | base components (opt-in base layer under `.fui`) |
| `fui.js` | `FUI.theme()`, `FUI.readTheme()`, `FUI.resetTheme()`, `FUI.fromData()`, `FUI.seg`, `FUI.tick()` |
| `xypad/` | the 2-D vector input (`FUI.xy.mount`) |
| `hud/` | inline-SVG HUD parts (`FUI.hud.render`) |
| `iso/` | isometric box and scene primitive (`FUI.iso.box`, `FUI.iso.scene`) |
| `mosaic/` | corner pixel mosaic on one canvas (`FUI.mosaic.mount`) |
| `gallery.src.html` → `gallery.html` | the gallery: edit the source, then run `build.js` |
| `test/verify.js` | lint + headless checks; screenshots go to `test/out/` (git-ignored) |

The scripts are classic IIFEs that attach to `window.FUI`, with no work at load time. They run from `file://` and as
ES-module side-effect imports.

## Rules (the user's decisions)

1. **Ground:** near-black background, 1 px dark-grey hairlines, white/grey text at four opacities (`--fui-text-1..4`).
2. **Colour = status only.**
   - `--fui-alert` (coral, `#e8603c`): alert, fault, blocked, "look here".
   - `--fui-active` (teal, `#3fc1c9`): active, selected.
   - `--fui-warn` (amber, `#e0a63a`): warning.
   - Everything else is grey. The one decorative exception is the corner mosaic (`--fui-mosaic-1..5`).
   - Components never use the raw colours. They use the *inks* (`--fui-alert-ink`, …), which fade toward
     `--fui-neutral` as the intensity knob drops.
3. **Type:**
   - Monospace for data and labels: small, all caps, wide tracking (`.fui-label`, `.fui-num`).
   - Plain sans for ordinary labels and body text.
   - Condensed sans for titles (`.fui-title`).
   - Font stacks: Cascadia Mono / Consolas, Segoe UI / system-ui, Bahnschrift / Arial Narrow. On Linux the DejaVu
     fallbacks stand in.
4. **Diagram language:**
   - dashed connectors (`.fui-conn`, `hud connector`);
   - a dotted halo round the main object;
   - hatched isometric sides;
   - outline icons in circles or diamonds (`.fui-icon--circle`, `--diamond`);
   - pipeline steps joined by arrows (`.fui-pipe`).
5. **Layout:**
   - Plenty of negative space and one main object per view.
   - Data goes in brackets (`.fui-bracket`) and in callouts at the edges (`.fui-callout`, iso leader labels).
   - The feel is technical, calm and old-school terminal.
6. **Motion is functional only:**
   - draw-on at load (`.fui-draw`);
   - a scan tick on update (`FUI.tick(el)`, `FUI.hud.scan(svg)`);
   - a pulse on alert (`.fui-pulse`).
   - All of it switches off under `prefers-reduced-motion` and under `data-fui-motion="off"`.
7. **Hungarian first:** visible text is Hungarian, with the English below in italics (`.fui-en`).

## Tokens

**Knobs** (unitless 0..1; the XY pads drive them, and everything below is derived from them):

| knob | effect |
|---|---|
| `--fui-k-intensity` | saturation of the status inks (0 = grey) |
| `--fui-k-density` | spacing unit `--fui-u` (6 → 3 px), row height, body and data font size |
| `--fui-k-glow` | soft light round active marks (`--fui-glow`, `--fui-*-glow`) |
| `--fui-k-iso` | panel extrusion `--fui-depth`; the gallery also feeds it to the iso projection |
| `--fui-k-track` | label letter-spacing, tight (0) to wide (1); the typeface is the type mode below |

**Colours:**

- base: `--fui-bg`, `--fui-raised`, `--fui-sunk`, `--fui-ink`, `--fui-neutral`, `--fui-line`, `--fui-line-strong`,
  `--fui-line-faint`;
- status: `--fui-alert`, `--fui-active`, `--fui-warn`;
- decoration: `--fui-mosaic-1..5`.

**Derived:**

- `--fui-text-1..4`;
- `--fui-{alert,active,warn}-ink` and `-soft`;
- `--fui-fill-light` (the active menu row);
- `--fui-active-glow`, `--fui-alert-glow`.

**Space:** `--fui-u`, `--fui-s1 s2 s3 s4 s6 s10`, `--fui-row`.

**Type:**

- stacks: `--fui-mono`, `--fui-sans`, `--fui-cond`, `--fui-label-font` (ordinary labels), `--fui-tag-font` (data labels: chips,
  step tags, index codes, column heads);
- type mode, a three-way switch on `data-fui-type`: `mono` (default, all labels mono), `mixed` (ordinary labels sans,
  data labels mono), `sans` (all labels sans). Numbers and readouts stay monospace in every mode;
- tracking: `--fui-track`;
- sizes: `--fui-fs-label`, `-data`, `-body`, `-title`, `-hero`.

**Lines:** `--fui-hair`, `--fui-dash`, `--fui-hatch`, `--fui-depth`, `--fui-bracket`.

**Motion:** `--fui-dur-draw`, `-tick`, `-pulse`, `--fui-ease`.

**Presets:** `data-fui-preset="graphite"` (lighter greys) and `"night"` (darker, softer).

## Decisions (2026-12-02)

1. Corner mosaic: fixed in the viewport corners, stays while scrolling.
2. The isometric axis drives both the panel extrusion and the iso view.
3. Active menu row: light fill + arrow.
4. Mono ↔ sans is a multi toggle (mono / mixed / sans), not a pad axis; the pad's axis sets letter-spacing only.

## Components (`fui.css`)

| class | what | states |
|---|---|---|
| `.fui-panel` (+ `__head`, `--sunk`) | flat hairline card; gets a hard extrusion when `--fui-k-iso` > 0 | |
| `.fui-frame` (+ `__code`, `__meta`) | framed panel: four corner brackets, an index code top-left (`01`, `R1`, `DB//02`), meta top-right | `data-state="alert"`, `"active"` |
| `.fui-label`, `.fui-title`, `.fui-num`, `.fui-bracket`, `.fui-en` | type roles | |
| `.fui-callout` (`__dot`, `__lead`, `__text`; `--left`) | dot and leader-line callout | alert, active |
| `.fui-table` (`td.n` for numbers) | dense table with monospace tabular numbers | `aria-selected`, `tr[data-state=alert]` |
| `.fui-meter` (`__track`, `__fill`, `__ticks`; `--dither`, `--solid`) | bar with hatched / dithered fill; value in `--v` (0..1) | alert, warn, active |
| `.fui-chip` | status chip; the marker shape differs per state, so colour is never the only signal | active, alert, warn, idle |
| `.fui-btn` (`--primary`, `--alert`) | button; pressed / primary = light fill | `aria-pressed` |
| `.fui-seg` / `.fui-seg__opt` | multi toggle: one choice out of several, active = light fill + ▸; `FUI.seg.mount(el, { options, value, onChange })` adds arrow / Home / End keys | `aria-checked` |
| `.fui-menu` / `.fui-menu__row` (`__key`) | menu row; active = light fill + ▸ arrow | `aria-current="true"`, alert |
| `.fui-conn` (`--v`) | dashed connector with dot ends | alert, active |
| `.fui-pipe` / `.fui-step` (`__tag`, `__name`) / `.fui-pipe__arrow` | pipeline: box → arrow → box, tags CALL / RESULT | active, alert, pending |
| `.fui-cells` / `.fui-cell` / `.fui-cells__count` | grid of cells; `--cols` | `data-discovered="true"`, active, alert |
| `.fui-icon--circle`, `.fui-icon--diamond` | outline icon in a circle or diamond | alert, active |
| `.fui-swatch` | token display | |

## XY pad

```js
const pad = FUI.xy.mount(el, {
  title: { hu: 'Intenzitás × sűrűség', en: 'Accent intensity × density' },
  x: { hu: 'intenzitás', short: 'INT', from: 'szürke', to: 'teljes' },
  y: { hu: 'sűrűség',   short: 'SŰR', from: 'levegős', to: 'sűrű' },   // y grows upward
  value: { x: .75, y: .45 }, step: .02,
  onInput: v => FUI.theme({ knobs: { intensity: v.x, density: v.y } })
});
pad.get(); pad.set({ x, y }, /* silent */ true); pad.destroy();
```

How it behaves:

- **One point, two values.** Both values run 0..1; map them to any range in `onInput`. The field also emits a
  bubbling `fui:xy` event.
- **Keyboard.** The point is one focusable `role="slider"`, with the full value in `aria-valuetext`.
  - Arrows move by `step`; Shift + arrow moves 5×.
  - Home / End set x to 0 / 1.
  - PageDown / PageUp set y to 0 / 1.
- **Pointer.** Dragging uses pointer capture, and the field's rectangle is taken once per drag. A pad that drives
  layout (density) therefore never jumps under the pointer.
- **Edges.** The point travels inset by its radius, so it never covers the axis labels.

## HUD parts (`hud/`)

`FUI.hud.render(el, part, opts)` puts one part into `el` and returns its `<svg>`. `FUI.hud.parts.<part>(opts)` returns
the markup string. `FUI.hud.mountAll(root)` renders every `[data-fui-hud="part"]` and takes its options from the
element's `data-*` attributes.

| part | options |
|---|---|
| `brackets` | `w, h, len` |
| `frame` | `w, h, len, code` (corner notches, a tick run, an index code) |
| `connector` | `x1, y1, x2, y2, elbow: 'h' \| 'v' \| 'mid', solid, state` |
| `ruler` | `len, minor, major, from, scale, unit` (has a scan line) |
| `arc` | `r, width, from, to (deg), segments, gap, value 0..1, state, text, caption` |
| `reticle` | `r, alert` (pulsing centre) |
| `halo` | `r, inner` |

All parts stroke in `currentColor` with non-scaling 1 px lines. `opts.draw === false` skips the draw-on.

## Iso primitive (`iso/`)

`FUI.iso.scene(opts)` and `FUI.iso.box(opts)` each return an SVG string.

- **Projection.** It runs from a flat plan (`t: 0`, seen from straight above) to true isometric (`t: 1`, 45° turn and
  35.26° elevation).
- **Faces.** The top face is light; the two visible sides are hatched at different angles.
- **Halo.** `halo` adds a dotted / dashed ellipse at the base.
- **Labels.** `boxes[].label` / `value` / `side` add leader-line labels at the left or right edge of the drawing.
  They are spaced so they never overlap.
- **Other options.** `grid` draws a floor grid; `state` is `active` or `alert`.

## Corner mosaic (`mosaic/`)

```js
const m = FUI.mosaic.mount({ amount: .45, glow: .15, cell: 6, avoid: '.my-content, [data-fui-avoid]' });
m.set({ on: false }); m.set({ amount: .8 }); m.redraw(); m.destroy();
```

- **Drawing.** One fixed `<canvas>` (pointer-events none, aria-hidden). Its pixels are an 8×8 ordered dither that
  fades in from the viewport corners, in the five `--fui-mosaic-*` colours. Glow is one blurred copy composited
  under the sharp one.
- **Never behind content.** After every draw, the rectangles of everything matching `avoid` are cleared, plus a
  margin. The test checks this pixel by pixel at several scroll positions and at phone width.
- **Redraws.** It redraws on resize, on scroll and on every `fui:theme` event.

## Retheming

```js
FUI.theme({ colors: { alert: '#ff5a36', active: '#46d0d8', mosaic: ['#…', …] }, knobs: { density: .8 }, type: 'mixed' });
FUI.readTheme();   // -> { format: 'fui-theme', version: 1, colors, knobs, type, motion }
FUI.resetTheme();
```

- **File format.** A theme saved to a file is `{ "format": "fui-theme", "version": 1, … }`, per the repo rule.
  `FUI.theme` refuses any other `format`, and any version newer than 1.
- **Data attributes.**
  - Static switches: `data-fui-type="mixed"` / `"sans"`, `data-fui-motion="off"`, `data-fui-preset="graphite"`.
  - Per-token values: `data-fui-alert="#ff5a36"`, `data-fui-k-density=".8"`. Apply these with `FUI.fromData(root)`;
    CSS cannot read colours from attributes.
- **Scoped themes.** `FUI.theme(t, el)` themes one subtree only. Pass the same element to `readTheme`.

## How an app adopts it

1. **Add the files.** Copy `tokens.css` and `fui.css` into the app's single HTML file (inline, as the gallery build
   does), plus the folders you use. Each part needs only the core and its own folder:
   - XY pad: `xypad.css` + `xypad.js`;
   - HUD: `hud.css` + `hud.js`;
   - iso: `iso.css` + `iso.js` (+ `hud.css` for the draw-on);
   - mosaic: `mosaic.js`.
2. **Map the app's variables onto the tokens.** For example `--app-accent: var(--fui-active-ink)`. Leave
   `--fui-*` as the source of truth.
3. **Opt in to the base layer.** Put `class="fui"` on `<html>` or on one container. The base layer has zero
   specificity, so any rule of the app wins.
4. **Use the state attributes.** Use `data-state` / ARIA, never colour classes. If a thing is not a status, it
   stays grey.
5. **Keep controls stable.** Put controls that change density in a container whose geometry is fixed px, as the
   gallery console does.

FUI is not yet synced into any app. When the first app takes it, add a sync tool like `tools/melyviz-sync.js`
(markers plus `--check`), so that copies cannot drift.
