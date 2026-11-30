Part 00: **overview** (attempt {{ATTEMPT}}): the whole software as one system, before the per-program passes.

Look at the VRG toolset as a whole:

- The programs and how the Founder reaches them: `launcher/vrg-menu.json`, `launcher/vrg-catalog.json`,
  `docs/desktop/INVENTORY.md`. Run `node tools/check-start.js` and `node tools/check-catalog.js`.
- How they connect: `shared/`, file formats passed between programs, local servers and ports, the Kapu and Asztal
  shells, PC and phone.
- The real journeys end to end, and where they break or take too many steps: a new job (survey, plan, quote,
  materials, on site, handover); a day in the office; setting up a fresh PC from the USB kit / backup.
- Functionality duplicated across programs; inconsistent conventions (file formats, UI kit use, test runners, build
  scripts, naming, languages); stale or orphaned code; docs that drifted from the code; repo hygiene.

Write `docs\night-review\observer\00-overview.md`: a short system map (table), the ten most important cross-cutting
problems ranked, the actions (`OBS-overview-NN`), and a proposed order of work. The per-part passes refer back to it
instead of repeating it. Aim for about 60 minutes.
