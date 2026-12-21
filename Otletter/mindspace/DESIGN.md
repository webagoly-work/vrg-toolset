# MindSpace · the Original theme

*The design system read from the source page (`Otletter/legacy/otletter.html`) and kept as MindSpace's default theme,
**Original**. Written 2026-12-21.*

The source page was made in one sitting from a short prompt. It is complete as a page, but many design decisions were
never made explicitly: it has one screen, one surface style and no icon set, and it never shows a file. This document
does three things:

1. It records what the page **does** decide (its colours, type, shapes, motion, its 3D space, sound and voice). Those
   values are the Original, and they do not change.
2. It names the **grey areas**, meaning everything the page never had to decide.
3. For each grey area it gives a **derived** decision: one built only from the page's own values and habits, so that
   anything new looks as if it belonged to the page from the start.

The tokens are in [`themes/original/theme.json`](themes/original/theme.json). Every token is tagged `o` (observed in the
source) or `d` (derived here), and a test proves that every `o` value is really written in the source page. The specimen
page [`themes/original/specimen.html`](themes/original/specimen.html) shows all of it, drawn by the same code the space
uses.

---

## 1. The Original rule: frontend and backend

This rule governs every theme and every feature in MindSpace.

**FRONTEND** means anything a person sees, hears or feels: pixels, layout, motion, sound, wording, and how a control
responds.
- With the Original theme, the frontend looks like the source page, or like derivative work in its style (this document).
- Every change to the frontend starts **off**. Only a person turns it on, by hand. Code may never switch on something
  visible or audible by itself: no automatic rollout, no first-run surprise, and no "new!" badge.
- Turning things off is always allowed, and so is going back to the Original (a reset).

**BACKEND** means everything else: storage, formats, import and export, classification, engines, sync and providers.
- The backend is open ground. Any function that makes the tool more capable, more modular or more malleable may be added.
- Every backend function has a **frontend expression**: the way a person would see it working. The two switch
  **independently**. A backend function can run with its expression off, and its expression only shows while the backend
  is on.

The rule lives in code, in [`features/switches.js`](features/switches.js):

| | Starts | Who can turn it on | Stored as |
|---|---|---|---|
| frontend switch | off (a theme choice starts as `original`) | a person only: `set(id, v, { by: 'person' })` | `mindspace-switches` v1 in localStorage |
| backend switch | on | code or a person | same record |
| gesture (the switchboard) | (nothing to store) | the gesture itself | not stored |

`audit()` checks the list. Every backend must name a frontend expression that `needs` it, and no frontend switch may
start on. The tests run `audit()` and try to turn a frontend switch on from code, and that attempt must fail. The
switchboard that shows these switches is itself frontend, so it opens only on a deliberate gesture (Alt+Shift+M). Nothing
on screen points to it.

Today's switches:

| Backend | Status | Its frontend expression | Status |
|---|---|---|---|
| `files.classify`: a file name gives its category, body and palette | built | `files.nodes`: files float as their type's body | built |
| | | `files.tag`: the hover label adds `.pdf · dokumentum` | built |
| `files.import`: bring files into the store | built | `files.dropzone`: drop files onto the space | built |
| | | `files.picker`: a *Fájlok…* button in the dock, beside *Bedobom* | built |
| `files.handles`: keep a picked or dropped file's handle, to read it again later | built | `files.reread`: an *Újraolvasás* button on the card of such an idea | built |
| `files.export`: write the space out in seven formats | built | `files.exportMenu`: a *Kivitel* header button, the formats and a picture of the space (PNG, SVG) | built |
| (none: an add-on of the look alone) | | `gizmo.raj`: the Raj, dust flocks round the bodies and threads | built |

The switchboard (*Kapcsolótábla*) lists them all in Hungarian, the frontend under *Látvány* and the backend under
*Háttér*. A frontend row is greyed out while the backend it needs is off. *Vissza az eredetihez* (back to the Original)
turns every frontend change off and every backend back to its default; it never deletes an idea or a file record.

The Ötlettér feature wave (HARNESS F1–F5: generative engine, living bodies, camera gestures, voice, inlets) enters MindSpace
under the same rule. Each feature is a backend switch plus a frontend expression that starts off.

## 2. Character

A deep violet-black void with a procedural nebula band, a few hundred coloured stars and drifting dust. Ideas float in it
as small lit bodies, each one a different natural or mechanical phenomenon (a flame, a crystal, a galaxy, a ringed planet).
The light is **additive**: glows stack and nothing has an outline unless it is glass or metal. The interface around the
space is thin **glass**: dark, translucent, blurred, with one hairline border and a large radius. There is one accent
(teal `#7cf5d4`), one violet companion and one gradient for the single main action. The display type is **Syne**, wide and
geometric. The voice is Hungarian, addressed informally to the reader (*te*), and uses spatial, organic verbs: an idea
*lebeg* (floats), *kikel* (hatches), *összeolvad* (fuses). Everything moves slowly. Nothing blinks for attention.

## 3. Colour

The `o` values are in `theme.json`. The groups:

- **Ground:** `bg #06050d` (page and canvas), `card #120f26` (the only opaque surface, the modal), `scrim rgba(4,3,12,.7)`.
- **Ink:** `ink #ece9ff`, `dim #a39fc4`, `faint #8a86ad`. Ink is never pure white; white is reserved for light.
- **Accent:** `acc #7cf5d4` for focus, pressed state, selection ring and positive status. `violet #b9a8ff` and
  `violet-strong #8f7bff` are its companions in gradients.
- **Glass:** `glass rgba(18,15,38,.72)` behind a `blur` of 10, 14 or 16 px, with `line rgba(160,150,255,.22)`.
- **Signals:** `danger #ff7aa2` on `#6b1f3a` (only the second click of delete), `fusion #ffd27a`.
- **Bodies:** seven `[bright, deep]` pairs chosen by the idea text's hash. Bright paints the structure and deep paints the
  halo.
- **Stars:** eight colours from blue-white to amber (`#9bb0ff` … `#ffb56c`). **Fixed lights** inside bodies: flame and
  core whites (`#fff6d8`, `#fffef5`, …). **Metal** greys for gears and hardware.

**Derived:** `warning` = the fusion gold, `success` = the accent, `info` = the title violet, `dormant #55526a` (the Tér's
resting halo). The **spectrum** used by the image prism and the disc iridescence is taken from the body palette.

## 4. Type

| Role | Value |
|---|---|
| Title | Syne 800, `clamp(30px,5vw,48px)/1.05`, `-.01em`, painted with the title gradient (`#fff → #b9a8ff 60% → #7cf5d4`) |
| Card heading | Syne 600 24/1.15 · panel heading Syne 600 20/1.2 · empty-state heading Syne 600 22/1.2 |
| Section heading | Inter 600 16/1.3 |
| Idea text on its card | Inter 17 |
| Body | Inter 16/1.55 |
| List title | Inter 600 15 |
| Secondary / caption | 14 / 13, in `dim` or `faint` |
| Capsule | `ui-monospace` 13/1.4 |

**Derived:** `micro` 11 px, used only for extension tags in a mono face. Syne is not available offline; the Tér falls
back to a local Syne if installed, else Inter 600 (HARNESS §6). That fallback is part of the Original.

## 5. Shape, space and depth

- **Radius:** 22 (panels, dock, modal), 15 (main button), 14 (header buttons), 12 (controls, rows), 10 (chips, label),
  and 50 % for colour dots.
- **Space:** gaps of 6 / 8 / 10 / 14. Panel padding 20 × 22. Header padding `18px clamp(16px,3vw,32px)`. Side panels sit
  `clamp(12px,2vw,24px)` from the edge.
- **Targets:** 44 px for every control, 36 px for chips.
- **Elevation:** there is one shadow, under the dock (`0 10px 50px rgba(80,40,200,.25)`). Depth otherwise comes from blur
  and the space behind.
- **Focus:** a 2 px accent outline, offset 2 px.

## 6. Layout

A full-bleed canvas carries the space. Over it:
- the **header** (top left: title and a live count; top right: header buttons)
- the **dock** (bottom centre, at most 680 px: one textarea and the main button)
- the **card** (right, at most 400 px, sliding in)
- the **star map** (left, at most 360 px, sliding in)
- the **capsule** modal (centre, at most 560 px)
- a one-line **status** above the dock, and a floating **hover label**

Below 600 px the header buttons fill a row and the card moves to the bottom. Below 760 px the star map closes after a
pick and does not take focus.

## 7. Motion

Panels slide 30 px and fade in .35 s. The hover label fades in .15 s. The empty state fades in .8 s. A body is **born**
in 1600 ms from a white flash (ease `1-(1-k)³`). **Fusion**: sparks travel for 900 ms (smoothstep), the child is born
850 ms in, and its card opens at 1900 ms. A status line clears itself after 5 s. The camera eases each frame (angles .12,
zoom .07, target .05), coasts on inertia (.94 / .9) and drifts .0005 rad per frame while nothing is selected.
**Reduced motion** freezes time at 0 and turns every CSS transition off.

## 8. The space

- Ideas sit on a shell 260–680 units out, flattened to .55 in y. There are 900 stars at 1900–3300 units and 110 dust
  motes. Zoom runs 260–2600.
- Projection uses `f = min(W,H)·1.1 / Z`. **Fog** fades bodies with distance (`1 − .6·clamp((z−900)/1700)`). While an
  idea is selected, the others drop to 45 %.
- A body's radius is `(58 + energy·34)·scale`. Its **halo** is `2.1 r` in the deep colour at .2 alpha (`2.8 r` at .4 when
  highlighted).
- **Selection** is a dashed accent ring (`[4,6]`, `1.8 r`). The **fusion source** is a dashed gold ring (`[2,5]`,
  `2 r`).
- **Threads** are quadratic curves from colour to colour, with beads travelling along them, at most 4 per idea.
  Parent threads are thicker (1.8).
- **Seeds** orbit at `1.95 r + 14`, flattened to .38, trailing five ghosts.
- **Light:** one key light at `(-.5, -.6, .62)`, from the upper left and in front. Specular power is 18–24.
  Compositing is `lighter` for glow and `source-over` for solids.

## 9. Sound

Off until the person turns it on (the source already obeys the Original rule here). A drone (55, 82.41, 110.3,
164.2 Hz) through a 380 Hz low-pass with a .05 Hz LFO, plus a little band-passed noise and a long synthetic reverb. Ideas
ring **bells** on a pentatonic scale (`0 2 4 7 9`) from 220 Hz, with partials 1, 2.76, 5.4 and .5. A birth rings four
rising bells and a fusion rings three.

## 10. Voice

Hungarian, addressed informally (*te*), in short sentences with spatial and organic imagery. Buttons use the first person
for what the person does (*Bedobom*, *Kikeltetem*, *Elengedem*) and nouns for places (*Csillagtérkép*, *Időkapszula*).
Status lines report what happened in the past tense or a present image (*Megszületett: …*, *Magok csíráznak…*). Errors
say what to do next (*jelöld ki a szöveget kézzel*). **Derived:** English is a translation layer, not a second voice;
new strings are written in Hungarian first.

## 11. Accessibility (as observed)

The page has 44 px targets, a visible focus ring, `aria-live` on the status line and the card, `aria-expanded` /
`aria-pressed` on toggling buttons, a dialog with `aria-modal`, Escape to close in a sensible order, reduced motion, and a
canvas with an `aria-label`. Everything derived keeps these.

## 12. Components

These are as the source draws them. The specimen page repeats each one with the source's own CSS.

| Component | Recipe |
|---|---|
| Header button | glass, blur 10, radius 14, 44 high, 14 px; pressed/expanded = accent border and text |
| Main button | primary gradient 135°, `on-acc` text, 600, radius 15; disabled = .5 opacity, wait cursor |
| Card button | `hover-1` fill, radius 12, 44 high; hover = `hover-3` |
| Delete | the same button; its second press turns `danger-bg` with a `danger` border and asks *Biztosan törlöd?* |
| Chip | `chip` fill, radius 10, 36 high, 13 px |
| List row | transparent, radius 12, a 12 px glowing colour dot, a 600 title and a `dim` line below |
| Card | glass, blur 16, radius 22, padding 20×22; an accent line (form · motion), Syne title, text, a dim quote line with a left rule, a date |
| Hover label | `tooltip` fill, hairline, radius 10, 13 px, single line with an ellipsis |
| Modal | `scrim` behind, an opaque `card`, radius 22; the main action in the primary gradient |

**Derived components** (to be used only by features a person has switched on):
- **Toggle:** a header button carrying a 34×20 track. Its knob is `dim` when off, and the accent with a glow when on,
  following the source's pressed button (*Hangtér: be/ki*). It is the switchboard's control.
- **Extension tag:** a mono 11 px label in `faint` inside a hairline pill, radius 10.
- **Switchboard:** the star map's panel recipe mirrored to the right edge (glass, blur 16, radius 22). It has a Syne
  title, one `dim` sentence, small uppercase `dim` group heads, and one row per switch: the toggle track, a 600
  name and a `dim` line. Its foot holds the gesture in `faint` and the reset as a card button. Esc or the gesture closes it.
- **Drop overlay:** shown only while files are dragged over the space. A dashed 1.5 px accent ring sits inset from the
  edges with a faint inner glow, around a glass card holding one Syne line (*Engedd el a térben*) and one sentence.
  This is the empty-state recipe.
- **Export dialog:** the Időkapszula modal as it is (scrim, opaque card, radius 22). The formats are card buttons; the
  PNG picture of the space is the one main (gradient) action, and the SVG picture is a card button beside it.
- **Pick-files button:** a card button (*Fájlok…*) in the dock, just before *Bedobom*, so the dock keeps a single
  main action. It opens the system file dialog (several files at once) and brings the files in as a drop does.

## 13. Grey areas and how MindSpace decides them

| Area | The source | MindSpace (derived) |
|---|---|---|
| Icons | none; text-only controls | no icon set. The only pictogram is the glowing colour dot; a file's "icon" is its body |
| Text on the canvas | only the hover label | the same: bodies carry no letters (the font glyph is shape, not label); extensions go in the hover label (`files.tag`) |
| Warning / success / info | only delete and fusion | gold / accent / violet, see §3 |
| Toggles | pressed buttons | the toggle above |
| Several kinds of thing in the space | ideas and seeds | a **family** per kind (prototype = ideas, filetype = files, F2's living bodies, …); every family uses the same halo, light and motion rules (§14) |
| Light theme | none | none. Original is dark by nature; another theme may be light |
| Data density (tables, long lists) | the star map list | the list row recipe; a table is a list of rows in glass |
| Empty and loading states | one sentence in `dim` with a Syne lead | the same: one Syne line and one sentence, no spinner; work in progress shows in the status line |
| Sound for new events | bells on the scale | new events ring the same bells; there are no new timbres |
| Errors | one line saying what to do | the same |
| Other creators' ideas | one page | a theme or a family is a folder with its own tokens or bodies. The Original stays as the shared ground they start from |

## 14. Designing a body (the node language)

Every node, idea or file, is drawn by a **body** on the Tér's draw kit (`D`: `korong` lit disc, `golyo` shaded ball, `mix`,
`R3`, `LV`/`HV`, `SO`/`LI`), centred at (0, 0) at radius `r`. A body in the Original style:

1. **Halo first:** `korong(0, 0, ~1.4 r, deep, ~.22)`. The space adds its own `2.1 r` halo outside.
2. **Structure:** solid parts are lit from `LV` (upper left, front). Faces facing away are faint (.1–.3), faces toward the
   viewer brighter (.3–.6), with white hairline edges and a white specular fill where the face meets `HV`. Use
   `source-over` for solids and return to `lighter`.
3. **Light last:** additive highlights (`korong` in white or the bright colour) at the hot points: a core, a tip, a cursor,
   a pin.
4. **Colour:** only the pair `[a = bright, b = deep]`, white, `#06050d` for holes, and the fixed lights and metals of §3.
   The spectrum appears only where light is split (prism, disc).
5. **Motion:** slow and continuous. Speed scales with `energy` (×(.5 + e)), and the motion is one of the four (`kering`,
   `lebeg`, `forog`, `pulzal`). No strobing: the fastest blink is a text cursor.
6. **Meaning by shape.** A body never writes its type. It *is* its type: a codex, a lens, a database's platters.
7. **Budget:** at most 1 ms at r = 80 on the laptop. The test holds each body under 2 ms a frame on a mock context.
8. **Deterministic:** random structure comes from `geometry(rnd, T, idea)`, seeded per idea, so a file keeps its shape
   between visits.

## 15. The file-type atlas

[`nodes/filetypes.js`](nodes/filetypes.js) maps **821 extensions** to **32 categories**, drawn by **31 bodies** in
[`nodes/bodies-filetype.js`](nodes/bodies-filetype.js) (family `filetype`, ids `ft-*`). Double extensions (`.tar.gz`,
`.d.ts`), whole names (`Dockerfile`, `LICENSE`), dotfiles and folders (a trailing slash) are understood too. Each
extension is in exactly one category: the module refuses to load otherwise, and where two meanings collide the common
one wins (`.ts` = code, `.mts` = video, `.vhd` = disk image, `.mdf` = database, `.gpx` = map, `.key` = key file,
`.mm` = mind map). Some well-known types keep their familiar colour (`.pdf` red, `.js` yellow, `.ts` blue).
`bodyOf(name)` returns the source's own body record (`forma, mozgas, szin, szin2, energia, nev, megtestesules`), so a
file can float in the space exactly as an idea does.

| Category | Hungarian | Body | Motion | Pairs | Ext. | Examples |
|---|---|---|---|---|---|---|
| text | szöveg | `ft-tekercs` (three sheets, lines of light, a reading glow) | lebeg | #ece9ff / #8f7bff; #cad7ff / #5b3cff | 24 | .txt .md .rst .tex .log |
| document | dokumentum | `ft-kodex` (a codex standing open, a leaf turning) | lebeg | #b9a8ff / #5b3cff; #cad7ff / #7b2cff | 30 | .docx .odt .pdf .epub .djvu |
| spreadsheet | táblázat | `ft-racs` (two layers of cells, a wave of light) | forog | #9dff7a / #11b08a; #7cf5d4 / #11b08a | 18 | .xlsx .ods .csv .tsv .numbers |
| presentation | bemutató | `ft-lapsor` (slides on a carousel) | kering | #ffb86b / #ff4f7b; #ffe36b / #ff7a2c | 15 | .pptx .odp .keynote .pps |
| image | kép | `ft-prizma` (a prism splitting a beam) | lebeg | #6be4ff / #a46bff; #7cf5d4 / #3b8cff | 35 | .png .jpg .webp .heic .avif |
| raw | nyers fotó | `ft-lencse` (a breathing iris) | forog | #ffe7c4 / #ff7a2c; #ffd2a1 / #ff4f7b | 23 | .cr2 .nef .arw .dng .raf |
| vector | vektorgrafika | `ft-gorbe` (joined Béziers with handles) | lebeg | #ff7ae0 / #7b2cff; #ffb86b / #a46bff | 17 | .svg .ai .eps .cdr .emf |
| design | tervezőfájl | `ft-retegek` (layers spreading and closing) | lebeg | #7cf5d4 / #7b2cff; #ff7ae0 / #3b8cff | 18 | .psd .fig .sketch .xd .kra |
| audio | hang | `ft-rezges` (a sphere in a ring of spectrum bars) | pulzal | #7cf5d4 / #3b8cff; #6be4ff / #5b3cff | 29 | .mp3 .wav .flac .ogg .m4a |
| score | kotta | `ft-kotta` (a bending staff, hopping notes) | lebeg | #9bb0ff / #3b8cff; #b9a8ff / #5b3cff | 16 | .mid .musicxml .mscz .gp5 .ly |
| video | videó | `ft-filmszalag` (frames orbiting a lit triangle) | kering | #ff7ab6 / #7b2cff; #ff7ae0 / #ff4f7b | 32 | .mp4 .mov .mkv .webm .srt |
| code | forráskód | `ft-zarojel` (braces turning, tokens typed, a cursor) | forog | #7cf5d4 / #11b08a; #6be4ff / #5b3cff | 120 | .js .ts .py .rs .go .c |
| script | szkript | `ft-csova` (a comet circling a prompt) | kering | #9dff7a / #3b8cff; #ffe36b / #11b08a | 24 | .sh .ps1 .bat .zsh .ahk |
| markup | jelölőnyelv, web | `ft-halo` (a document tree with pulses) | lebeg | #ffb86b / #a46bff; #6be4ff / #5b3cff | 45 | .html .xml .css .vue .svelte |
| data | adat, beállítás | `ft-kockafurt` (nested cubes, a solid core) | forog | #ffe36b / #11b08a; #ffd27a / #3b8cff | 36 | .json .yaml .toml .ini .env |
| database | adatbázis | `ft-henger` (stacked platters, data rings) | pulzal | #6be4ff / #3b8cff; #7cf5d4 / #5b3cff | 26 | .sqlite .sql .parquet .mdb |
| archive | archívum | `ft-gubo` (a cocoon tied with bands, breathing) | pulzal | #ffd27a / #ff7a2c; #ffe36b / #ff4f7b | 29 | .zip .7z .rar .tar.gz .zst |
| executable | futtatható, csomag | `ft-reaktor` (a hot core in an octahedral shell) | pulzal | #ff7aa2 / #ff4f7b; #ffb86b / #ff4f7b | 47 | .exe .msi .apk .deb .wasm |
| disk | lemezkép | `ft-lemez` (an optical disc, iridescent) | forog | #cad7ff / #a46bff; #e8f0ff / #5b3cff | 20 | .iso .img .dmg .vhdx .vmdk |
| font | betűkészlet | `ft-glifa` (a glyph turning on its guides) | lebeg | #fff4ea / #b9a8ff; #ffe7c4 / #8f7bff | 13 | .ttf .otf .woff2 .eot |
| model3d | 3D modell | `ft-drotvaz` (a lit icosahedron wireframe) | forog | #6be4ff / #11b08a; #7cf5d4 / #3b8cff | 32 | .obj .stl .glb .fbx .blend |
| cad | műszaki rajz, CAD | `ft-tervrajz` (a box on a grid, dimension lines) | lebeg | #9bb0ff / #5b3cff; #6be4ff / #3b8cff | 35 | .dwg .dxf .step .kicad_pcb .gcode |
| gis | térkép, helyadat | `ft-foldgomb` (a globe with a walked track) | kering | #9dff7a / #3b8cff; #7cf5d4 / #11b08a | 20 | .geojson .kml .gpx .shp .pmtiles |
| message | üzenet, névjegy | `ft-level` (an envelope opening, a letter rising) | lebeg | #ffe7c4 / #ff4f7b; #ffd2a1 / #a46bff | 10 | .eml .msg .mbox .vcf |
| calendar | naptár | `ft-napora` (a dial of days, today lit) | forog | #ffe36b / #5b3cff; #ffd27a / #7b2cff | 4 | .ics .ical .vcs |
| science | tudományos adat | `ft-pontfelho` (a helix point cloud on axes) | forog | #b9a8ff / #11b08a; #6be4ff / #7b2cff | 40 | .ipynb .h5 .fits .npy .fasta |
| security | kulcs, tanúsítvány | `ft-pecset` (a hexagonal seal, a rune ring) | pulzal | #ffd27a / #a46bff; #ffe36b / #7b2cff | 24 | .pem .crt .key .gpg .kdbx |
| link | hivatkozás | `ft-kapu` (a portal of falling rings) | kering | #7cf5d4 / #a46bff; #6be4ff / #7b2cff | 7 | .url .lnk .webloc .torrent |
| diagram | diagram, gondolattérkép | `ft-csillagkep` (a constellation) | lebeg | #f8f7ff / #8f7bff; #b9a8ff / #3b8cff | 20 | .drawio .mmd .puml .xmind .opml |
| temp | ideiglenes | `ft-kod` (a mist without a shape) | lebeg | #a39fc4 / #55526a | 12 | .bak .tmp .swp .part |
| unknown | ismeretlen | `ft-kod` | lebeg | #a39fc4 / #5b3cff | – | anything not known |
| folder | mappa | `ft-halmaz` (a cluster of small orbiting bodies) | kering | #b9a8ff / #3b8cff | – | a name ending in `/` |

To add a type, add its extension to a category, or add a category with a new body. The tests check that every category's
body exists, that every body is used, that no extension appears twice, and that each body draws on the real draw kit
without a non-finite coordinate.

**The atlas as assets.** The specimen's *Kivitel* section hands the whole collection over for other programs and
drawings. One ZIP holds:
- `kategoriak/<category>.png`: one picture per category, 256 px, the body in its category's colours, on a transparent
  ground and drawn additively (meant for a dark ground);
- `otlet-testek/<forma>.png`: the source's twelve idea bodies;
- `atlasz-lap.png`: the contact sheet, every category with its name and its first extensions;
- `atlas.json` (`mindspace-atlas` v1): every category (body, motion, energy, palettes, the colours of a file with no
  extension, extensions, picture), the whole-name and double-extension tables, and the colours each extension really
  gets.

From `atlas.json` alone, `lookup(manifest, name)` in `nodes/atlas.js` finds what `classify()` finds (category, colours,
picture) for any file name; a test holds this for every extension. The pictures are drawn still, once, in the theme
chosen on the specimen (`?theme=`), and `theme` in the description says which. The colours in the description stay the
Original's, the values a program reads. The sheet and the description can also be saved on their own. The ZIP is
stored, not compressed (PNGs are compressed already), and Windows' own tools open it.

## 16. Layers (how it stays modular)

```
themes/<id>/theme.json   tokens (o / d), the only place a theme's values live → tools/build-theme.js → theme.css
features/switches.js     the Original rule: which frontend expressions a person has turned on, which backends run
features/files-core.js   backend: import (text read, binaries as references with SHA-256) and the seven export formats (no DOM)
nodes/filetypes.js       backend: name → category → body + palette (no DOM)
nodes/bodies-filetype.js frontend: the bodies, registered into OtletterApp.bodies as family 'filetype'
gizmos/app-shim.js       a seat for the Tér's draw kit and body plugins inside the Original page
gizmos/fajlok.js         frontend: files.nodes, files.tag, files.dropzone, files.exportMenu and the switchboard
gizmos/raj.js            frontend: the Raj (dust flocks)
app/ (the Tér)           the renderer, registries, inputs, engines, sync: shared with Ötlettér (HARNESS.md)
gizmos/hooks.js          the hook bus: back, frame, event, body, hides, tint, place; and the shared switch set (MindSpace.switches)
gizmos/*.js              additions in the space (hexfx = Öltöny Hex, sik = the 2D view, raj = the swarm); each off until a person turns it on
themes/oltony-hex/       our own theme: tokens, chrome.css, hexkit.js, bodies-hex.js (family 'filetype-hex', hx-*)
mindspace.html           the Original page itself: the source, renamed, its own storage keys, a few invisible hooks
```

The page changes the source only by guarded calls that do nothing without an add-on. A frame hook runs after the
bodies; an event hook runs on born, touched, chosen, closed, deleted and fused; a body hook lets an add-on draw a body
in place of the source's. A read-only bridge (`window.MindSpacePage`) exposes the ideas and the page's own functions,
because the source keeps its state inside one block. A test holds this: every changed line of the page carries the
name, a hook or the file field.

A **new theme** is a folder under `themes/` with its own `theme.json` (`format: mindspace-theme`, `version: 1`) and a
place in the `theme` switch's `choices`. It is chosen only by a person (§18). A **new family of bodies** registers under its own family name, and
the Tér's chooser draws it for any idea whose `body.form` names it. A **new backend function** adds one backend switch
and one frontend switch to `switches.js`, and `audit()` refuses it until both exist.

## 17. The file panel

The panel brings in and writes out many kinds of files and expresses each one automatically. Built 2026-12-21. The pieces, each behind its switches:

- **Import** (`files.import`): a dropped or picked file gets `classify()` → category, then `bodyOf()` → its body record.
  Text formats (text, markup, data, code, script, diagram, message, calendar, the MindMap and capsule formats) are read
  into the idea's text. Everything else is kept as a reference (`name`, `size`, `type`, a SHA-256, a local handle), never
  silently copied into the store. Each file is born as its type's body in the space.
- **Export** (`files.export`): the store as `vrg-otlettar` JSON, the source capsule (`tipus: 'otletter'`), the MindMap
  map, Markdown, CSV, OPML, and a still picture of the space (PNG and SVG).
- **Frontend:** `files.dropzone`, `files.exportMenu` and `files.tag` all start off. With them off, the page looks and
  works exactly like the source.

As built:

- A file idea keeps a `fajl` record: name, extension, category, size, MIME type, SHA-256, modified time, and whether
  its text was read and whether it was cut. It is saved in local storage and in the shared space.
- A file idea's text body comes from its text, as with every idea, so it looks like any other idea while
  `files.nodes` is off. Its colours are its type's palette.
- Files come in by a drop on the space (`files.dropzone`) or by the dock's *Fájlok…* button (`files.picker`).
- Limits: 200 files a drop, text read up to 2 MB and kept up to 1200 characters (the capsule's limit), hashed up to 64 MB.
- A MindSpace export or an Időkapszula JSON that is dropped or picked brings its ideas back, skipping ids that are
  already in the space.
- Scripts reach the backend without the frontend through `window.MindSpaceFajlok`: `bringIn(files)`,
  `exportNow(format)` and `picture()`.

- **The SVG picture** is the same moment as shapes, made by `sceneSVG()` in the backend from the last frame. It keeps each
  body's position, size, depth fog and colours as a deep halo, a bright glow and a lit ball, and each thread's own curve
  and colour gradient. The stars and the nebula are drawn from a seed with the source's star colours, because the page
  keeps its star field to itself. As on the canvas, there is no text: each body is a `<g>` with its name in `<title>`
  and its form in `data-forma`, in the layers `hatter`, `csillagok`, `fonalak` and `testek`, so it opens in a vector
  editor ready to work on. The PNG remains the exact look.

- **Re-reading** (`features/handles.js`): where the browser gives a file handle (Chrome and Edge: the system picker
  behind *Fájlok…*, and a drop), the handle is kept in IndexedDB (`mindspace-fajlok`, records `{ v: 1, handle, nev, at }`)
  under its idea's id. A handle can never go into localStorage or an export, so the idea itself stays a reference
  (name, size, SHA-256) everywhere else. *Újraolvasás* on the card asks the browser for read permission (only on
  that click), reads the file as it is now and updates the idea only when the fingerprint changed (a text file's
  content too; `fajl.olvasva` records when). Deleting the idea drops its handle. Other browsers keep no handle, and
  the button never shows there.

Nothing from this list is still open: the picker, the file handle, the SVG picture, the atlas export (§15) and a
second theme (§18) are built.

## 18. Themes to choose

The **Original** is the default and stays the source page itself: with it chosen nothing is loaded and nothing is set.
Every other theme is a person's choice on the switchboard: the *Téma* row cycles Original → Aurora → Öltöny Hex, and so
does **Shift+T** anywhere in the space (not while typing). *Vissza az eredetihez* returns to the Original.

Two kinds of theme share that one choice:
- **Built on the Original** (Aurora): a `theme.json` that `extends` the Original. `gizmos/temak.js` puts it on the page as
  described below.
- **With an add-on of its own** (Öltöny Hex, `themes/oltony-hex`): its add-on (`gizmos/hexfx.js`) draws and styles it,
  and its key (**H**) is the same choice. Choosing Öltöny Hex on the board turns `gizmo.hex` on; pressing H selects it on
  the board. Turning either off returns to the Original. Only a person can change a frontend switch, so when one of the
  pair changes, `temak.js` mirrors that same act onto the other.

Only one theme is on at a time, and neither kind removes the other's page mark.

**How a theme reaches the page without touching it** (`gizmos/temak.js`):
- **Inheritance:** `"extends": "original"` means the theme inherits every token it does not name, and
  `tools/build-theme.js` writes the full set.
- **Scope:** a non-default theme's `theme.css` is scoped to `html[data-ms-theme="<id>"]`. Linking it changes nothing until
  the attribute is set, and the attribute is set only after the file has loaded, so the page never flashes half-styled.
- **`rules`:** they restyle the few places where the source page wrote a colour literally (the title and primary
  gradients, the card, the scrim, the dock's glow, the add-ons' own colours). They use tokens, never a literal hex colour,
  and a test holds both this and the scope.
- **`canvas`:** the space is drawn by the source's code, so a theme turns it as a whole. `hue` and `saturate` become a
  CSS filter on the canvas, and `curtains` are soft light layers above it (screen blend, slow drift, still under
  reduced motion). The turn covers everything drawn there, the file bodies included, so a category keeps one colour
  within a theme.
- **Pictures:** the PNG and SVG carry the chosen theme the way the eye sees it (the PNG redraws the canvas through the
  same filter; the SVG wraps the space in an `feColorMatrix` group and adds the curtains as a `feny` group).
- **Specimen:** `specimen.html?theme=<id>` shows a theme on the specimen page.

**Aurora** (*Sarki fény*, `themes/aurora`) is the second theme: the Original's space at a polar night. Its colours
are the Original's turned 48° along the colour wheel (violet → sky, mint → aurora green), the same turn the canvas gets,
so the panels and the space stay in one key. Three curtains (green, cyan, a little violet) drift above it. Every token
is derived (`d`), and none is claimed as observed.

A new theme is made the same way: a folder with `theme.json` (`extends`, `tokens`, `rules`, `canvas`), then
`node Otletter/mindspace/tools/build-theme.js`, then its id and name in the `theme` choice.
