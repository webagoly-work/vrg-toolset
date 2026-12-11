# Part 03/7: chroma-water (attempt 1)

Branch `wt/nooro-night-builder`, 2026-12-10, about 01:50 to 02:20. Chroma sand now turns water-like while it
changes and settles back into grains, in all four bundle-1 events and on its own under the free key **O**. The rule
is in `nooro/CHROMA-SCENES-AND-GHOSTS.md` (section *Chroma water*). It does not depend on an earlier part.

## What was built

| Commit | What |
|--------|------|
| `a739861e` | The liquid phase in the v9 chroma engine. `vsChroma` gets `uLq` (the event's liquid level), `uWv` (wave strength) and `uLt` (wave clock). In the liquid phase one shared field moves every grain, so neighbours move together as a waving sheet: three Gerstner-form travelling waves downwind (Tessendorf 2001) plus a 2D curl-noise swirl (Bridson et al. 2007; it is divergence-free, so the sheet neither bunches nor tears). Each grain's own jitter fades to 15%. Colour follows a drifting thin-film field (oil on water) instead of each grain's own hue. The liquid reaches a form from upwind first, as a front. In JavaScript, `LIQ` gives each event four marks (melt, fully liquid, settle, grain again) and `liqEnv(e)` turns them into a level: Drift .10/.22/.70/.88, Ascension .10/.24/.74/.90, Fulgurite .06/.16/.42/.62, Sandfall .15/.35/.75/.95. Strands (roots, lightning), the glass tube and the ascension's ring stay grains. Also two probe tools in `docs/night-review/nooro/tools` (`water-probe.js`, `water-near.js`). |
| `a74a9889` | **O** calls *the sand sea*: the mode on its own. A patch of dunes (radius 44) melts, swells into a dome, re-forms as a ring like a splash crown, lies flat and settles back to silver grains (40 s; marks .04/.16/.80/.94). It is an idea with its own switch and opacity, comes only when called and logs a Journal find. With reduced motion (`WV`) the waves run at 30% strength and 40% speed, on 5 000 grains. `verify.js` gains four checks (36 → 40); the records README now says 40. |
| `21e1815a` | The rule in `CHROMA-SCENES-AND-GHOSTS.md`: water only while changing, the per-event marks (table), the upwind front, the shared wave field, oil-on-water colour, what stays grain, mass kept, reduced motion, MLS-MPM later (Unreal), and the open points. |

Every commit carries the rebuilt Akashic Records (`node nooro/records/build.js`, then `--check`).

**Keys.** I read both keydown handlers before choosing. The keys in use are H 1 2 3 C D 5 U L W F J A E R T B S M,
space, and K and / for the records. **O** was free and is now taken. K is untouched.

**Mass.** The liquid phase only moves grains: every event still draws all `NCH` grains, and the liquid block of the
shader never writes the grain's visibility `A`. A check confirms both (below).

## How it was tested

Baseline before any change: `node nooro/records/build.js --check` gave `records current: 34 files` (exit 0), and
`node nooro/records/verify.js` passed 36/36.

After each step I rebuilt the records, which reported `records current: 34 files` (exit 0). After step 1 I ran the
probes (the shader compiled, no errors, 14 000 grains) and looked at the screenshots. Final run:

```
$ node nooro/records/build.js --check
records current: 34 files                                   (exit 0)

$ node nooro/records/verify.js
... the 36 earlier checks all PASS, then:
PASS chroma water: Drift, Ascension, Fulgurite, Sandfall and the sand sea start as grains, turn to water, settle back
     [{"drift":[0,1,0],"asc":[0,1,0],"fulg":[0,1,0],"sfall":[0,1,0],"tide":[0,1,0]}]
PASS chroma water keeps the grain count: the liquid phase moves grains, never adds, drops or hides one  [{"found":true,"setsA":false}]
PASS O calls the sand sea: water at 30% of its life, grains again at 90%, same grain count, the records stay shut
     [{"water":1,"grains":0.02,"records":false,"count":14000,"err":"","see":"14, 15"}]
PASS reduced motion: 5000 grains, the water waves at 30% strength, O still calls the sand sea  [{"grains":5000,"waves":0.3,"sea":true,"err":""}]
PASS no console errors or exceptions  [none]
40/40 checks passed                                         (exit 0)
```

Screenshots are in `docs/night-review/nooro/shots/`:

- `14-sand-sea-water.jpg`, `15-sand-sea-grains.jpg`: from verify.
- `probe/near-drift-*.jpg`: a Drift placed 70 ahead of a paused camera. At 0.05 it is a wisp of grains in their own
  colours. At 0.35 the ripples are water-like waving lines. At 0.66 the ridge is a waving sheet with bands of colour
  running across it. At 0.8 the young pillar stands and is settling back into grains.
- `probe/near-tide-*.jpg`: the sand sea as a dome at 0.3, re-forming toward the ring at 0.52, and settled silver
  grains at 0.9.
- `probe/near-tide-rm-0.3.jpg`: the same with reduced motion.
- `probe/water-asc-0.4.jpg`: an Ascension's liquid column, seen from afar.

Tuning that came from the screenshots:

- The first wave and swirl scales were too long for a 50-unit form; they only tilted it. I shortened the wavelengths
  to about 16 to 40 units.
- Overlapping liquid grains blew out to white. I softened the colour and kept the point growth small.
- The settled sand sea patch was too bright for a quiet realm. I widened it and dimmed it to 70%.

## What is left

- **Fulgurite and Sandfall were not seen close up.** The probe can move a Drift or the sand sea to the camera, but
  not a pillar. At the start position the struck pillar sits behind a dune, and no pillar with low enough cohesion
  stood near enough for a Sandfall. Both run through the same liquid code as the others, and verify checks their
  liquid envelopes; how they look has still to be judged by eye in the realm (press B or S while walking).
- **Envelope timing is a first guess.** For example, whether the Ascension should still be water as the calf leaves.
  The marks are data in `LIQ`, easy to tune.
- **The ring could read more clearly.** It shows best from above; from the path it reads as a ridged mound.
- **The real simulation is for later.** That is a sand law that slides into a fluid law (MLS-MPM in Unreal), and it
  was deliberately not attempted here.
- **Some points stay open in the doc.** Should the liquid level follow the world (cohesion, dream strain, distance)?
  How does chroma water carry over to bundle 2's scenes?
- **Old screenshots were replaced.** The verify runs rewrote the 18 existing screenshots in `shots/`. They are
  committed with this report as this run's screenshots, as in part 01.

## Questions asked

- **Question 4** (`questions.json`): should the sand sea also come by itself now and then, or only on O?
  A, only on O, is the default and is what was built.
