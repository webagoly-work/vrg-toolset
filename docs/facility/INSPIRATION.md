# Side view: what was looked at, and what was taken

Inspiration only. No code, art, logo or text of any source below is in this repo. The SCiPNET site carries no licence, and SCP
material is share-alike, so neither may be copied. Seen on 2026-12-24.

## SCiPNET, the terminal site

- <https://scipnet-terminal.web.app/>: a fan-made terminal. Its four places are Terminal, **Site overview**, Database and Laboratory.
  The site overview reads as a control screen: a map, and beside it a short list of named systems, each with one word of status
  (camera feed: functional, breach protocol: ready, power supply: normal).
- Its author's post about the rebuild that added the site map: <https://www.reddit.com/r/SCP/comments/1m9znkg/>.
- <https://scipnet.io/database>: another site of the same name. Its Facility group has personnel, incidents, alerts, cameras,
  documents and the **Site Architect** ("design facility blueprints"). This is the facility builder the Founder meant, as far as the
  public pages show.

**Limit.** Only the public text of these pages could be read. The Site Architect page itself did not load (connection error, twice), so
nothing here claims to know how its editor works.

| Seen there | Taken as an idea | How it is ours |
|---|---|---|
| Systems named, each with one word of status | Every room says in one word what it is doing | The word comes from the transcript, never from a script |
| Map and status on one screen | The building *is* the status screen; no separate dashboard | Side view, not a plan |
| A builder in the same tool as the monitor | The layout is a file, and edit mode is in the same page | `vrg-facility-side` v1 |

## Room builders in the same family

- The SCP: Containment Breach map creator manual (<https://manual.scpcbgame.cn/general/map-creator>): a list of rooms on the left, a
  grid on the right, a short description of the picked room. Taken: pick, place, see what it is for.
- SCP:FS devlog 5 (<https://miraclebreadgames.com/scpfs-devlog-w-43-how-to-build-your-top-secret-facility>): a preview before
  placing, and a clear sign where a room cannot go. Taken: both.

## How a building is drawn when it is cut open

- <https://findgreatarchitecture.com/studio/guides/how-to-draw-a-section-perspective>: the cut is the heaviest line, the room's edges are
  medium, furniture and texture are the lightest; show where the light comes from; keep the outside simpler than the building.
- <https://www.renderahouse.com/blog/section-perspective>: without a strong solid cut nobody can tell a sliced wall from one that only
  stands in front; warm lamps in the deeper rooms make the depth.
- <https://archtene.com/architectural-section-drawing-styles>: three or four pen weights are enough.

This is where the side view parts from Fallout Shelter. There every room is the same box with a coloured picture in it. Here the
building is one drawn section: rooms have the height their work needs, and light, not a frame, says which one is in use.

## Hex, our own

There is **no finished "facility map" page** in the hextower worktree. Looked for in `docs/hex/`, `docs/hex/mockups/` (only the
sessions mock-up is there), `Hex/design/cores/` and `Hex/desktop/features/`. The words facility, map and SCiPNET occur only in the
origin note of the `terminal` core. So the reference is the Hex design system itself (`docs/hex/DESIGN.md`, `Hex/design/tokens.css`):

| From | Taken |
|---|---|
| core `hex` | the near-black ground, hairlines, ivory ink, 60° cut corners on plates |
| core `machine` (Gép) | brackets round what is selected, mono for data; the isometric live view already wears it |
| core `terminal` | restraint: one grey ramp, colour only where it means something; hatch for what is cut or closed |
| rule §4 "Meaning" | a state always has its own mark as well as its colour |
