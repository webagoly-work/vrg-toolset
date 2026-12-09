# Planner census (P0)

*Made by `node tools/census.js` at commit `261f3a6e`, 2026-12-09. Facts and counts only; the
heuristics are named where they are used. Regenerate it rather than editing it.*

**92 modules · 22,928 lines · 1.87 MB of source · 2609 top-level names in one shared scope · 122 specs · 317 registered actions**
(Planner 1.0.0, schema 2)

## Actions by kind (heuristic over each `run`'s code)

| kind | count | meaning |
|---|---|---|
| plain | 184 | runs straight through |
| tool | 110 | starts a pointer tool or mode |
| file | 8 | ends in a download / export |
| dialog | 7 | opens a dialog |
| button | 6 | clicks a DOM button |
| confirm | 2 | asks confirm() |

109 actions need a selection first; 0 could not be traced to a module.

## One- and two-letter globals (18)

Each shares the one scope with every local of the same name; a missing `let` anywhere writes to it.

- `C` in `00-core.js`
- `SC` in `00-core.js`
- `LH` in `00-core.js`
- `dz` in `00-core.js`
- `wz` in `00-core.js`
- `Pc` in `00-core.js`
- `g` in `00-core.js`
- `R` in `00-core.js`
- `wr` in `00-core.js`
- `bx` in `04-render.js`
- `by` in `04-render.js`
- `WV` in `06-wall-editor.js`
- `PV` in `06-wall-editor.js`
- `RW` in `08f-wf-wheel.js`
- `RB` in `08i-wf-rules.js`
- `UP` in `08od-wf-uptree.js`
- `LD` in `08oe-wf-leaders.js`
- `SM` in `11s-sm-mode.js`

## Modules in build order

fan-in = how many modules read its globals · fan-out = how many it reads · writes = model collections it changes

| module | lines | globals | fan-in | fan-out | actions | specs | writes |
|---|---:|---:|---:|---:|---:|---:|---|
| `00-core.js` | 224 | 79 | 56 | 7 | 0 | 76 |  |
| `00b-i18n.js` | 64 | 6 | 69 | 5 | 0 | 1 |  |
| `01-schema.js` | 279 | 34 | 53 | 7 | 0 | 70 |  |
| `02-state.js` | 342 | 68 | 83 | 10 | 0 | 95 |  |
| `03-geometry.js` | 408 | 50 | 44 | 7 | 0 | 71 | floors |
| `04-render.js` | 1193 | 126 | 75 | 23 | 0 | 83 | roofs |
| `05-totals.js` | 234 | 36 | 14 | 11 | 0 | 18 | devices |
| `05b-editor-core.js` | 139 | 8 | 2 | 6 | 0 | 4 |  |
| `05c-actions.js` | 473 | 30 | 60 | 18 | 84 | 47 |  |
| `05cb-toolctl.js` | 91 | 15 | 21 | 18 | 0 | 4 |  |
| `05d-shell.js` | 229 | 33 | 16 | 18 | 4 | 13 |  |
| `05db-layout.js` | 168 | 22 | 5 | 15 | 8 | 4 |  |
| `05dd-chrome.js` | 44 | 4 | 0 | 1 | 2 | 0 |  |
| `05e-settings.js` | 148 | 3 | 0 | 9 | 3 | 3 |  |
| `05f-qr.js` | 294 | 28 | 3 | 6 | 9 | 0 |  |
| `05g-qr-targets.js` | 143 | 6 | 0 | 6 | 0 | 0 |  |
| `05h-rooms.js` | 168 | 22 | 23 | 11 | 1 | 3 |  |
| `05i-spans.js` | 78 | 7 | 0 | 4 | 0 | 2 |  |
| `05j-circuits.js` | 259 | 39 | 17 | 14 | 7 | 19 | circuits |
| `05k-room-auto.js` | 338 | 33 | 4 | 15 | 4 | 8 | devices |
| `05l-layers.js` | 477 | 77 | 35 | 15 | 8 | 16 |  |
| `05m-stack.js` | 509 | 101 | 51 | 17 | 5 | 37 |  |
| `05n-marks.js` | 666 | 97 | 25 | 17 | 5 | 18 | marks |
| `05o-traces.js` | 319 | 59 | 8 | 15 | 3 | 4 | traces |
| `05p-hardware.js` | 380 | 55 | 16 | 21 | 11 | 11 | devices |
| `05q-rf.js` | 143 | 21 | 3 | 15 | 2 | 1 |  |
| `05r-channel.js` | 149 | 28 | 7 | 15 | 2 | 6 |  |
| `05s-endpoints.js` | 427 | 44 | 29 | 26 | 48 | 30 | devices |
| `05t-needs.js` | 346 | 37 | 13 | 20 | 4 | 9 |  |
| `05u-arms.js` | 124 | 18 | 3 | 16 | 2 | 5 |  |
| `05v-graph.js` | 120 | 14 | 1 | 5 | 0 | 4 |  |
| `05w-fill.js` | 315 | 39 | 4 | 19 | 6 | 7 | runs |
| `05x-cabinet.js` | 164 | 15 | 2 | 20 | 2 | 4 |  |
| `05y-client-preview.js` | 68 | 11 | 1 | 8 | 0 | 1 |  |
| `05z-icons.js` | 300 | 26 | 5 | 15 | 5 | 4 |  |
| `05zb-objart.js` | 273 | 18 | 1 | 2 | 0 | 1 |  |
| `06-wall-editor.js` | 939 | 109 | 24 | 18 | 0 | 26 | paths, devices, openings, wallNotes |
| `06a-portals.js` | 183 | 29 | 3 | 19 | 3 | 3 | devices |
| `06b-clusters.js` | 353 | 49 | 4 | 23 | 7 | 3 | devices |
| `06c-view-core.js` | 458 | 39 | 4 | 8 | 0 | 5 |  |
| `06d-view-export.js` | 104 | 20 | 2 | 8 | 0 | 5 |  |
| `06e-view-plan.js` | 243 | 29 | 8 | 11 | 0 | 4 |  |
| `06f-finom.js` | 189 | 27 | 4 | 12 | 2 | 1 |  |
| `07-plane-editor.js` | 368 | 23 | 4 | 16 | 0 | 17 | paths, devices, wallNotes |
| `07a-link.js` | 403 | 1 | 0 | 4 | 0 | 1 |  |
| `07b-phone-camera.js` | 135 | 0 | 0 | 0 | 0 | 0 |  |
| `07d-linkpanel.js` | 378 | 1 | 0 | 4 | 3 | 0 |  |
| `07e-dash-link.js` | 139 | 1 | 0 | 11 | 0 | 1 |  |
| `08-interaction.js` | 820 | 69 | 77 | 21 | 0 | 54 | cables, paths, notes, measures, openings |
| `08b-gamepad.js` | 710 | 0 | 0 | 5 | 3 | 0 |  |
| `08c-wf-pen.js` | 245 | 45 | 4 | 13 | 0 | 3 | floors |
| `08ca-sketch-import.js` | 159 | 19 | 1 | 13 | 2 | 2 |  |
| `08cb-sketch-survey.js` | 124 | 15 | 1 | 6 | 1 | 1 |  |
| `08d-wf-walls.js` | 180 | 24 | 1 | 13 | 3 | 12 |  |
| `08e-wf-openings.js` | 53 | 10 | 1 | 6 | 2 | 2 |  |
| `08f-wf-wheel.js` | 92 | 19 | 3 | 11 | 0 | 1 |  |
| `08fz-wf-baseline.js` | 12 | 0 | 0 | 0 | 0 | 0 |  |
| `08g-wf-slots.js` | 68 | 11 | 5 | 9 | 0 | 6 |  |
| `08h-wf-routewalls.js` | 52 | 13 | 5 | 10 | 1 | 5 | marks |
| `08i-wf-rules.js` | 138 | 15 | 4 | 14 | 1 | 6 |  |
| `08ia-wf-marker.js` | 185 | 32 | 4 | 16 | 0 | 3 |  |
| `08j-wf-standards.js` | 209 | 27 | 4 | 15 | 1 | 2 |  |
| `08k-wf-bar.js` | 52 | 7 | 2 | 10 | 1 | 9 |  |
| `08l-wf-switches.js` | 158 | 27 | 4 | 23 | 2 | 5 | devices |
| `08m-wf-ceiling.js` | 115 | 23 | 3 | 17 | 2 | 3 |  |
| `08n-wf-boxes.js` | 108 | 20 | 5 | 21 | 3 | 6 | devices |
| `08o-cpr.js` | 208 | 39 | 1 | 15 | 3 | 1 | circuits |
| `08oa-wf-eloplan.js` | 147 | 25 | 1 | 18 | 1 | 3 |  |
| `08ob-wf-engine.js` | 315 | 34 | 4 | 21 | 3 | 10 | paths, devices |
| `08oc-wf-alloszto.js` | 94 | 13 | 4 | 18 | 1 | 1 | devices |
| `08od-wf-uptree.js` | 166 | 23 | 5 | 18 | 3 | 3 |  |
| `08oe-wf-leaders.js` | 116 | 12 | 0 | 16 | 2 | 1 |  |
| `08of-wf-tray.js` | 61 | 8 | 0 | 10 | 1 | 1 |  |
| `08og-wf-chaintool.js` | 51 | 7 | 0 | 13 | 1 | 1 |  |
| `08oh-wf-via.js` | 29 | 5 | 0 | 9 | 0 | 1 |  |
| `08p-slab.js` | 164 | 25 | 11 | 15 | 1 | 1 |  |
| `08q-req.js` | 266 | 44 | 4 | 17 | 2 | 2 |  |
| `08r-cinema.js` | 352 | 39 | 5 | 22 | 1 | 3 | paths, devices |
| `08ra-cinema-calc.js` | 102 | 7 | 1 | 1 | 0 | 2 |  |
| `08rb-cinema-wire.js` | 125 | 17 | 1 | 14 | 1 | 1 | runs |
| `08s-villany.js` | 218 | 38 | 8 | 16 | 4 | 2 |  |
| `09-menus.js` | 187 | 36 | 52 | 11 | 0 | 29 | paths, devices, objects |
| `10-lamps.js` | 550 | 71 | 42 | 26 | 0 | 30 | paths, devices, openings, floors, objects, roofs |
| `10b-notes.js` | 500 | 30 | 2 | 10 | 6 | 1 | notes |
| `11-controls.js` | 293 | 24 | 58 | 17 | 0 | 60 |  |
| `11b-backup.js` | 595 | 1 | 0 | 4 | 0 | 0 |  |
| `11c-wf-keys.js` | 18 | 0 | 0 | 3 | 0 | 0 |  |
| `11s-sm-mode.js` | 92 | 8 | 2 | 3 | 2 | 6 |  |
| `11t-sm-menu.js` | 208 | 26 | 2 | 5 | 0 | 4 |  |
| `11u-sm-tree.js` | 75 | 5 | 0 | 11 | 23 | 1 |  |
| `12-boot.js` | 414 | 58 | 15 | 18 | 0 | 109 | objects |
| `13-role-info.js` | 114 | 1 | 1 | 0 | 0 | 2 |  |

## Hubs: the most-read modules

- `02-state.js` — read by 83 modules (the state object, layers, circuits sidebar, legacy shims)
- `08-interaction.js` — read by 77 modules (pointer and keyboard handling, gizmo, format painter, touch)
- `04-render.js` — read by 75 modules (the whole draw pipeline: normal, blueprint, whiteout, symbols, ghosts)
- `00b-i18n.js` — read by 69 modules (the translation seam)
- `05c-actions.js` — read by 60 modules (the ACTION REGISTRY, the command palette and the status bar)
- `11-controls.js` — read by 58 modules (sidebar controls, projects, panels, persistence)
- `00-core.js` — read by 56 modules (projection maths, level table, building model, example house geometry)
- `01-schema.js` — read by 53 modules (document schema: ids, migrations, references, graph + validation seams)
- `09-menus.js` — read by 52 modules (hit-test, context menus, modals, room + wall + opening actions)
- `05m-stack.js` — read by 51 modules (BRIDGE Stack: a preset group of layers, one per role (WP-B1))
- `03-geometry.js` — read by 44 modules (geometry helpers, fine mode, snapping, wall geometry + properties)
- `10-lamps.js` — read by 42 modules (lamp data sheet, generated objects, hover preview)

## The largest modules

- `04-render.js` — 1193 lines, 126 globals
- `06-wall-editor.js` — 939 lines, 109 globals
- `08-interaction.js` — 820 lines, 69 globals
- `08b-gamepad.js` — 710 lines, 0 globals
- `05n-marks.js` — 666 lines, 97 globals
- `11b-backup.js` — 595 lines, 1 globals
- `10-lamps.js` — 550 lines, 71 globals
- `05m-stack.js` — 509 lines, 101 globals
- `10b-notes.js` — 500 lines, 30 globals
- `05l-layers.js` — 477 lines, 77 globals
- `05c-actions.js` — 473 lines, 30 globals
- `06c-view-core.js` — 458 lines, 39 globals

## Who writes the model

A collection written from many modules has no single owner: every writer must keep its invariants.

| collection | writers | modules |
|---|---:|---|
| `cables` | 1 | 08-interaction |
| `paths` | 7 | 06-wall-editor, 07-plane-editor, 08-interaction, 08ob-wf-engine, 08r-cinema, 09-menus, 10-lamps |
| `devices` | 15 | 05-totals, 05k-room-auto, 05p-hardware, 05s-endpoints, 06-wall-editor, 06a-portals, 06b-clusters, 07-plane-editor, 08l-wf-switches, 08n-wf-boxes, 08ob-wf-engine, 08oc-wf-alloszto, 08r-cinema, 09-menus, 10-lamps |
| `notes` | 2 | 08-interaction, 10b-notes |
| `measures` | 1 | 08-interaction |
| `openings` | 3 | 06-wall-editor, 08-interaction, 10-lamps |
| `floors` | 3 | 03-geometry, 08c-wf-pen, 10-lamps |
| `objects` | 3 | 09-menus, 10-lamps, 12-boot |
| `roofs` | 2 | 04-render, 10-lamps |
| `wallNotes` | 2 | 06-wall-editor, 07-plane-editor |
| `circuits` | 2 | 05j-circuits, 08o-cpr |
| `marks` | 2 | 05n-marks, 08h-wf-routewalls |
| `traces` | 1 | 05o-traces |
| `runs` | 2 | 05w-fill, 08rb-cinema-wire |

## Modules over 60 lines that no spec names (6)

*Heuristic: a spec counts for a module when it names one of the module's globals of 4+ characters.*

- `05f-qr.js` (294 lines)
- `05g-qr-targets.js` (143 lines)
- `07b-phone-camera.js` (135 lines)
- `07d-linkpanel.js` (378 lines)
- `08b-gamepad.js` (710 lines)
- `11b-backup.js` (595 lines)
