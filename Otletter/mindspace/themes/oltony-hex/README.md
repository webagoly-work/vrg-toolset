# Öltöny Hex — MindSpace's own theme

Öltöny Hex is our theme for MindSpace, built on the VRG 2.0 **Öltöny Hex** foundations board
(claude.ai artifact "VRG 2.0 · Öltöny Hex", `project/Main.dc.html`) and `shared/fekete/fekete.css`. The default stays
**Original** (the source page's look). Öltöny Hex is a choice a person makes: nothing of it shows until it is switched on.

Serve the folder (`node Otletter/app/serve.js`) and open:
- the page with the theme on: http://127.0.0.1:8127/mindspace/mindspace.html?hex
- the specimen: http://127.0.0.1:8127/mindspace/themes/oltony-hex/specimen.html

## 1. The five rules (from the board)

1. **Black suit first.** The ground is near-black; colour is rare and means something.
2. **The hex is the module.** Flat-top hexes (radii 24 / 42 / 64), 60° chamfers (14 × 8), capsules with 60° ends.
3. **Lines carry meaning.** Traces turn at 120° with a 6 px fillet and end in a dot; data flows along them (dash 6 / 18, 1.2 s).
4. **One live accent.** Cyan `#7ED3DF` marks what is live; amber asks, red stops, green passes.
5. **Picture, then at most two words.** Labels are Barlow Condensed caps; data is JetBrains Mono.

## 2. Files

| File | What it is |
|---|---|
| `theme.json` | Tokens (`mindspace-theme` v1). Each is tagged `s` (taken from the board, the tests compare it) or `d` (derived for the space). `theme.css` is generated: `node Otletter/mindspace/tools/build-theme.js oltony-hex`. |
| `chrome.css` | The page's panels, buttons, fields and labels in the suit: chamfered plates, capsule buttons, a sheen top edge, a live bottom bar when pressed. Every rule is scoped to `html[data-ms-theme="oltony-hex"]`. |
| `hexkit.js` | The canvas kit (`MindSpaceHexKit`): faces, motion and geometry constants, `field`, `trace`, `cell`, `reticle`, `callout`, `scanlines`, `route`, `rajSkin`. Pure canvas, no DOM. |
| `bodies-hex.js` | The 32 Hex file bodies (`MindSpaceHexBodies`), §4. |
| `specimen.html` | A live space of files with the swarm, every Hex body, a file-name try-out, the colours, the four faces. |

## 3. In the space (`gizmos/hexfx.js`)

**H** switches it on and off (remembered in `mindspace-hex`; `?hex` or `#hex` in the address switches it on).
**Shift+H** steps the face: suit → graphite → crt (remembered in `mindspace-hex-face`). While it is on:

- **Field.** The suit wash, a faint hex lattice around the selection, a scan wave every 8 s.
- **Traces.** Threads become 120° traces that draw on (450 ms) and carry flowing data; a fusion leaves them amber for 2.6 s; the selection's traces are live.
- **Cells.** Each body sits in a hex cell with a sheen edge and a slow ambient ring (90 s a turn); hover adds a scan arc; the selection locks with a reticle and a pulse.
- **Callouts.** A 60° leader to two words in caps, with the shape and motion under the selection's name.
- **Deletion** folds the cell in red over 600 ms.
- **Bodies keep their forms**, in quieter colours, so the suit stays dark.
- **Raj** (R) wears the suit: its specks become short data dashes on hex directions, in ink, ivory, sheen and one live colour.
- **Chrome.** `theme.css` and `chrome.css` load the first time it is switched on, with the fonts.

Switching it off puts everything back: the page's own threads, selection ring, colours and chrome.

## 4. The Hex file bodies

The Original file bodies are lit volumes. The Hex ones are new forms, drawn from the ground up as **line instruments**:

- built from hexes, 60° chamfers and 120° traces; curves only from rings and arcs;
- structure in ink, secondary lines in trace grey, and **exactly one live element** in cyan that moves;
- the category is told by the shape; its own colour appears only, quietened, in the small badge hex below;
- hairlines stay hairlines at any size; at `t = 0` every body is a clean still (reduced motion).

| Category | Body | Form and its one live element |
|---|---|---|
| text | Sorok | three chamfered sheets; lines write themselves, a blinking caret |
| document | Kódex | a page with a folded corner and two columns; a bookmark ribbon |
| spreadsheet | Méhsejt | seven hex cells; the fill runs through them like a formula |
| presentation | Vetítő | a chamfered screen on a 120° stand; slides sweep, progress hexes |
| image | Írisz | a six-blade hex aperture breathing open and closed |
| raw | Hisztogram | a histogram in a hex well; the clip marker on the right |
| vector | Fogantyú | a curve with handles on hex directions; one handle swings |
| design | Rétegek | three isometric hex layers parting; the top one |
| audio | Hullám | a waveform on a trace between hex caps; the playhead |
| score | Kotta | a staff through a hex, hex notes; the note being played |
| video | Képkocka | a perforated hex frame; the play triangle, a timeline below |
| code | Kacsacsőr | chevrons and a slash; tokens type in, the caret blinks |
| script | Prompt | a prompt chevron; packets leave along a 120° trace |
| markup | Fa | a tree of hexes on 120° branches; a pulse runs down |
| data | Kapcsos | braces around key → value rows; one value updates |
| database | Tálcák | three flat hex platters on posts; a scan ring travels down |
| archive | Cipzár | a hex case with a zipper; the slider |
| executable | Motor | a run triangle inside six turning ticks |
| disk | Tányér | concentric hex platters turning; the read arm |
| font | Betűvonal | "Aa" on cap, x-height and baseline guides; the x-height guide |
| model3d | Hasáb | a hexagonal prism in wireframe turning; the nearest vertex |
| cad | Méret | a hex part on a grid with a crosshair; the dimension line |
| gis | Útvonal | a patch of hex country; a route walks to the pin |
| message | Boríték | a chamfered envelope; a packet flies in |
| calendar | Napkör | seven day segments and a hand; today |
| science | Benzol | a benzene ring; an electron orbits |
| security | Pajzs | a hex shield with a keyhole; a dashed lock ring turns |
| link | Lánc | two hex links in a chain; data flows across the joint |
| diagram | Gráf | hex nodes on 120° traces; a packet hops node to node |
| temp | Szellem | a dashed hex that comes and goes (nothing live) |
| unknown | Kérdés | a question in strokes inside a hex; its dot |
| folder | Mappa | a tabbed folder with small hexes for its contents; the newest |

API: `MindSpaceHexBodies.draw(category, g, r, t, C, { tint, e, alpha })` draws centred on the current origin, radius `r`,
on a face `C` from `MindSpaceHexKit.VARIANTS`. `install(OtletterApp)` registers all 32 as family `filetype-hex`
(`hx-<category>`), beside the Original family `filetype` (`ft-*`); the classifier (`nodes/filetypes.js`) is shared.

## 5. Faces

| Face | Ground | Ink | Live | Notes |
|---|---|---|---|---|
| suit | `#040405` | `#E9E7E2` | `#7ED3DF` | the default |
| graphite | `#1D1E22` | `#ECEEF2` | `#F4F1EA` | a lighter suit |
| crt | `#050806` | `#9CF2B0` | `#9CF2B0` | phosphor, scanlines every 3 px, mono type |
| paper | `#ECEAE5` | `#111110` | `#276A9E` | light; specimen only for now |

## 6. Switches and tests

`features/switches.js` lists `theme` (choices `original`, `oltony-hex`), `gizmo.hex`, `gizmo.raj` and `files.hexNodes`;
every one starts off. `node --test "Otletter/mindspace/test/*.test.js"` checks the kit's geometry, all 32 bodies on all
faces (finite, under 1 ms each), the board values, that `theme.css` is current, that every chrome rule is scoped, and
the gizmo in a stub page (nothing drawn while off; on, off, faces, the address flag, Raj's suit).
