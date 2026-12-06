# VRG Tablet — design note (TT workline, 2026-12-06)

The Founder's brief: a second front door to the whole VRG software, beside START (which stays the backend reference).
A slick, black-field "Man in Black" variant of our design language, with the elegance of the show's ARG sites; named
after the three-panel glass tablets of the show. The **Desktop** is the empty workbench; the **Tablet** is the other half
of the same card: every function, as a calm, detailed dashboard of buttons, knobs, toggles, feeds, by themed page.

## 1. The card

```
            ┌───────────── one window, one size, one place ─────────────┐
 Tablet face│ ⧉ VRG TABLET  00 Székház 01 Indítópult 02 Munka …   ● 2 FUT │  ← flip button in the handed corner
            │  [ HQ campus: 3D / ISO ]  →  pages, scroll or tiles         │
            └───────────────────────────────────────────────────────────┘
                         ⟲ flip (corner button, F)
            ┌───────────────────────────────────────────────────────────┐
 Desktop    │ ⧉ VRG ASZTAL   Vászon 1 · Tablet 07:12 ·  + VÁSZON  MENTÉS │
 face       │  ▢ 1×1  ▢ 1×1  ▢ 2×1 …   (what the Tablet launched)        │
            └───────────────────────────────────────────────────────────┘
```

- Launch from the Tablet → the unit is **running** (pulsing dot, glowing tile, lit windows and a ring on its building,
  workers walking the conduit to it) and a **1×1 window** opens on the Desktop. *New canvas* setting: once per session
  (default; an empty current canvas is taken as is), at every launch, or always the active canvas.
- Closing the window stops the run. Sessions save both faces together.
- Settings: handedness (flip button upper left / upper right, the bars mirror), page layout (**scrolled whole pages** with
  snap, or **tiles** like the Windows 8 start screen: groups side by side), level (user / dev / all), motion, shadows,
  server probe.

## 2. Page 00: the HQ campus (the menu)

The same database as Kódváros and the Facility, drawn as an **electrical plant site**. Topology over proportion: every
unit is *represented*, by a building of a fitting *kind*; size only says how many consoles it carries.

| Facility floor | District | Plant analogy |
|---|---|---|
| L-00 surface | Kapu és székház | administration tower (the Desktop), gatehouses (START, Kapu, Facility, Tablet), kiosk (Mobile) |
| L-01 ops | Turbinacsarnok-sor | generation = the work: sawtooth halls (Planner, Rajztár, Készlet), metering sheds (calculators), warehouses (BRIDGE, Workflow Kit) |
| L-02 apps | Elosztó negyed | the town the plant feeds: halls and glass pavilions |
| L-03 lab | Vezérlés és kutatás | control and R&D: cooling towers = agents (they steam when they run), workshops with masts = firmware |
| L-04 cradle | Archívum és könyvtár | silos = knowledge bases (the Stack is the biggest), glasshouses = design systems |
| L-05 deep | Alállomás és dokk | the substation: one transformer per local server; the providers' dock: one container per third-party program; bunker = backup, water tower = git, chimneys = builds |

Meta buildings (the Tablet's own digital spaces), black monoliths: Diszpécserközpont (launch deck), Munkamenet-raktár
(sessions), Folyamatműhely (workflows), Üzemiroda (settings), Átjáró az Asztalra (flips the card).

Power lines on pylons run from the substation to each district's head building; conduits (ref 2's outlined pipes) run
inside each district. Rooftop units are the consoles, each clickable.

**Interaction:** hover = highlight + a machine-label callout with a leader line (refs 2, 4); click = open (a building with
consoles first opens the inspector, ref 1's equipment panel; double-click opens at once); drag = orbit, right-drag = pan,
wheel = zoom, Q/E rotate, Home resets; **3D ⇄ ISO** (orthographic, at the Facility's and Kódváros' angle); district tabs
at the bottom (ref 2's scene bar) fly the camera; labels appear once zoomed in. Data-only buildings open as a folder on
the Desktop; providers open as a card that says how START runs them, and in the shell they start.

## 3. Fekete Öltöny: one design system, four skins

`shared/fekete/fekete.css`. Three independent axes on `<html>`: `data-skin`, `data-theme` (dark / light),
`data-color` (**full** colour-coded · **narrow** pale and discreet · **mono** black-and-white, the Interstellar grade).
Components read only `--fk-*` variables, so a fifth skin is one block.

| Skin | From the references | Character |
|---|---|---|
| **suit** · Fekete Öltöny (default) | the brief: MiB, the Delos ARG sites | near-black field, hairlines and corner ticks, thin wide-tracked caps, almost no colour |
| **ember** · Parázs | refs 1, 2, 5, 10 (industrial twin, DeerFlow, bento rules) | graphite, one hot orange-red accent, dot-matrix numerals, rounded cards |
| **dot** · Pontmátrix | ref 9 (phone widgets) | mid-grey field, black tiles, round buttons, one red dot |
| **glass** · Grafitüveg | refs 6, 7, 11 (Huly dial, hex tiles, tools sheet) | soft graphite, frosted glass, neumorphic depth, a white knob |

Shared widgets: dot-matrix numerals, the dot ring dial, dotted spark line, waveform, rotary knob, toggle, segmented
control, archetype line glyphs, the **radial launcher** (refs 7, 8, 11: districts in the inner ring, their buildings in
the outer arc; Space anywhere).

The 3D campus follows the same axes: light theme = the white architectural model (ref 3), dark = night with lit windows
(ref 4), full colour = district hues on outlines and providers, mono = greys only.

## 4. What is built, what is not

Built (this round): the page, both faces, flip, the campus with 18 archetypes, all ten pages, workflows, sessions, the
four skins × 2 themes × 3 colour modes, handedness, both layouts, live server probe (no-cors fetch: up/down only), START
B → 4, catalog `tablet`, the shell's `vrg-item:` hook. Tests: `Tablet/test/tablet.test.js` (8 model checks + a browser run).

Not built yet:

- **The VRG Desktop itself in two looks.** The brief asks the Desktop (Dashboard/) to carry both the Technician Pack look
  and this Fekete Öltöny look. The Tablet's Desktop face is the Fekete prototype of that; porting it into the Electron
  shell (a `data-skin` switch over `Dashboard/page/*.css`) is the next step, and the Technician Pack look is still
  waiting on its own decisions (TP-Q01…Q13, UI images).
- **A shared flip between two windows.** In the Electron shell the card could be two BrowserViews with locked, shared
  bounds; today both faces live in one page, which gives the same guarantee in a browser.
- **Animated workers per floor.** Running units light their windows, steam and send workers along the conduits; per-floor
  room activity (the brief's "residential/worker activity on related floors") is a later pass.
- **Building-type fine-tuning.** `campus.json` holds the mapping; the archetype set and the district plan are first cuts.

## 5. Open questions (TT-Qnn)

- **TT-Q01** Default skin and colour mode: Fekete Öltöny + narrow (current), or another?
- **TT-Q02** Default handedness: flip button upper left (current) or upper right?
- **TT-Q03** Should a Tablet launch also flip to the Desktop automatically, or stay on the Tablet (current)?
- **TT-Q04** START key: the top screen has no free key left, so the Tablet sits at B → 4. Promote it (swap a key), or keep it?
- **TT-Q05** Product name: "VRG Tablet" (current) or "VRG Terminál-tábla"?
- **TT-Q06** Which building kinds are wrong or missing for you (see the table in §2)?
