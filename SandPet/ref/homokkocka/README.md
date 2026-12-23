# Homokkocka: read-only reference copy

These files are a **read-only copy** for the Sand pet work. Do not edit them here: the original lives in the
local `living-space3d` repo (no GitHub remote), where Echo built it on Dev Night (branch `dn/echo`, merged into
that repo's `main`).

- Source commit: `10b91d2853ecc1aa36790d8e2b40f254d94bca1e` (2026-12-19), living-space3d.
- Copied 2026-12-23 by Tower, at the Founder's yes, so the cloud Sand pet session can read them.
- Paths below this folder mirror the original repo. `src/creator/sandsea.js` is included because the rules import it.
- `public/lab/homokkocka.js` is the lab tab; it imports `three` and the page's own modules, so it does not run here.
- The pure rules run: `node --test test/homokkocka.test.js` (13/13 pass in this copy, Node 24).

## The original README's Homokkocka section

  Every rule is numbered and tagged with its source in `docs/ferro3d-rules.md`; the presets and constants are
  `public/lab/ferro3d.json` (`living-ferro3d` v1). What the document does not say is marked E there.
- **Homokkocka** (`#homokkocka`, or `#homokkocka=0.35` to hold the slider there): a glass cube half filled with
  chroma sand, 32 768 grains on the GPU (16 384 / 65 536 to choose), that changes phase between sand and water by the
  sand sea's rules (`src/creator/homokkocka.js`, from `sandsea.js`): the **Homok–Folyadék** slider sets the liquid
  level; the level reaches the top of the bed first and sinks in (a front, not a switch); each grain's phase follows
  its target at a finite rate, melting quicker than it settles; motion fluidises locally (a grain's speed against the
  glass, a moving object near it, the glass shaking), then relaxes back; the grain count never changes (the readout
  counts them in the glass). *Automatikus lengetés* plays one sand sea event's life (marks .04 / .16 / .80 / .94)
  over 75% of the period, then sand; the period is adjustable (8–60 s).
  - **Physics**: position-based dynamics (Macklin & Müller 2013, Macklin et al. 2014) in the cube's own frame: a
    density constraint in both phases (sand packs no denser than water, so the change never blows the bed apart),
    grain contacts, and for the sand phase a friction pass after the push that grips from 1.2 spacings, also against
    the glass and the objects (a 35° cone keeps about 28°; water lies flat). One phase value per grain blends them.
    Tilting turns gravity; shaking adds the frame's inertial forces (linear, Euler, centrifugal, Coriolis).
  - **Using it**: click the ball, the cube or the paddle to select it; hold and drag to move it (the paddle turns
    its blade to the motion, so it stirs). Drag the glass to tilt it, Shift+drag to shake it; *Rázd meg* shakes it,
    *Egyenesbe* stands it up, *Újra* pours a fresh bed. Drag outside the glass to orbit. The object buttons take each
    object in or out. Reduced motion: 16 384 grains, the swing off, gentler shaking and tilting.
  - **GPU path** (`src/creator/homokkocka-glsl.js`, driven raw on three.js's WebGL2 context by
    `public/lab/homokkocka.js`): float textures, one texel per grain; per step predict, cell keys, a bitonic sort,
    a reorder into cell order (neighbours sit together in memory), the cell table, then per iteration (2) the density
    lambda, the push and the friction, and an update pass (velocity, sleeping, agitation, phase). 60 fps at 32 768 and
    65 536 grains on a GTX 1050 Ti. **CPU path**: the same solver in JS (8 000 grains, 5 000 reduced), used when the
    browser has no float render targets (`EXT_color_buffer_float`), or chosen in the panel; it is also what
    `test/homokkocka.test.js` checks (angle of repose, flat water, mass, the phase rules, the swing, the deep link).
  - The ball, cube and paddle are moved by hand only (they stay where they are left; they do not sink or float).

