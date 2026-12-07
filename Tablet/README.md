# VRG Tablet (TT workline)

The other side of the VRG Desktop: one offline page with two faces on one card.

- **Tablet face**: every function of the software on themed pages. Page 00 is the **HQ campus**, the catalog drawn as a
  power-plant site in 3D or isometric view, every building clickable. Then the launch deck, one page per district
  (Work, Applications, Lab, Archive, Engine room), Workflows, Sessions, Settings.
- **Desktop face**: an empty canvas. What the Tablet launches opens there as a 1×1 window (grid cells, drag, resize,
  2×1 / 2×2), and its icon shows *running* until the window closes.
- The corner button (upper left, or upper right by the handedness setting) or **F** flips the card. Both faces share the
  one window, so size and placement always match.

```bash
node Tablet/build.js            # → Tablet/dist/vrg-tablet.html (START → B → 4)
node Tablet/build.js --check    # exit 1 when the page is behind the catalog / registry / sources
node --test Tablet/test/tablet.test.js
```

The browser test runs when Playwright can be required (the portable one:
`NODE_PATH=…\Full\tools\playwright\node_modules`, `PLAYWRIGHT_BROWSERS_PATH=…\Full\tools\playwright\browsers`).

## Where things come from

| Piece | Source |
|---|---|
| What exists | `launcher/vrg-catalog.json` + `launcher/vrg-menu.json`, through the Facility model (`Facility/build.js`) |
| Which floor is which district, which type is which building | `Tablet/campus.json` (`vrg-tablet-campus` v1) |
| The look | `shared/fekete/fekete.css`, the **Fekete Öltöny** design system (four skins × dark/light × colour axis) |
| 3D | `Vendor/three` (MIT), inlined like Kódváros; a worktree falls back to the main checkout's `Vendor/` |

## Opening things

- In a browser: a unit with a file or server opens in its window (iframe); a server is `http://127.0.0.1:<port>`; a
  data-only unit (warehouse, silo) opens as a folder; a third-party program (provider) shows how START runs it.
- Inside the VRG Desktop shell (`vrg-app:`): every launch is also `window.open('vrg-item:<id>')`, the Facility's protocol,
  which the shell accepts from the Tablet's view (`Dashboard/shell/main.js`, `facilityItem`): catalog ids, `srv:<id>`
  (started if down), `act:s:A/<key>` (a program).

## Sessions

`{ "format": "vrg-tablet-session", "version": 1 }`: settings, the Tablet page, pins, recents, workflows, every Desktop
canvas with its windows, the running set. Autosaved to localStorage (serve the folder for that, `file://` may block it),
named slots on page 08, export/import as a file. The reader refuses any other format.

Design notes, the variants and what is still open: `docs/tablet/DESIGN.md`.
