# Varler logo — animated v1 and the divergence ring

The animated Varler logo and the original divergence ring (after the Rehoboam ring in
[lovelace-rehoboam](https://github.com/FHeilmann/lovelace-rehoboam)), drawn by one engine. Canvas 2D, no
dependencies, generative: the strata are computed live, on a seamless 40 s loop.

- **Logo v1** (approved 2026-11-02) = form `logo` with mark `F` ("Mix"):
  - the large leaf comes from refined option E;
  - the small leaf, the screw base and the lower bulb (neck, collar and stem) are the original trace;
  - the globe ring is pared from the inside down to a 9-unit line, with a round cap at its end.
- **The ring** = form `ring`. It is a full circle on the logo's globe circle (r 187.26), with a black eclipse disc and
  an 8-unit bright band. It has the same strata, events and glow as the logo.
- The design canvas with every option (0, A–F), the first ring and these two:
  <https://claude.ai/artifact/6jugeKG8uuf5PLFREtiqQ6> (page "Logo v1").
- Source art: `H:\VRG\Full\jobs\_tnt-tukor\Varler\Logo\varler_logoL100.png`, traced into `logo.json`.

## Files

| File | What |
|---|---|
| `divergence.js` | **The one file a page loads.** Built; do not edit by hand. |
| `engine.js` | The renderer (strata, bloom, eclipse, intro sweep, mark layer, the two forms). |
| `marks.js` | Mark options as draw ops (`fill`, `stroke`, `cut`, `cutstroke`); `F` is logo v1. |
| `logo.json` | The traced contours of the original logo (bulb, leaves, base, wordmark). |
| `build.js` | `node shared/varler-logo/build.js` → `divergence.js`. Run after any change to the three above. |
| `preview.html` | Both forms side by side, with a morph slider. `?theme=light` for ink on paper. |

## API

```js
const api = VarlerDivergence.mount(canvas, opts); // sizes itself to the canvas's CSS box, redraws on resize
api.set({ ... });   // change any option live
api.replay();       // run the intro sweep again
api.points();       // each divergence peak: { angle, level, x, y, baseX, baseY } in CSS px of the canvas
api.destroy();      // stop the loop and the observers
```

| Option | Default | |
|---|---|---|
| `form` | `'logo'` | `'logo'` (bulb outline + mark) or `'ring'` (the full divergence ring) |
| `morph` | `null` | 0..1 overrides `form`: 0 = ring, 1 = logo. Every value in between is a valid shape (see below) |
| `mark` | `'orig'` | `'F'` for logo v1; `'orig'`, `'E'`, `'A'`–`'D'` are the earlier options |
| `lockup` | `'full'` | `'full'` (with wordmark, `orig` only), `'mark'`, `'icon'` |
| `ring` | `true` | `false` draws only the mark (or the band in ring form), static |
| `theme` | `'dark'` | `'dark'` or `'light'` (ink on paper) |
| `amp`, `speed`, `glow` | 1 | strata height, loop speed, bloom strength |
| `intro` | `true` | the sweep that draws the ring on at mount |
| `still` | `null` | 0..1: freeze on that point of the loop (thumbnails, icons) |
| `events` | `null` | Caller-placed divergences instead of the built-in ones: `[{ rc, s, a, c?, d?, n?, p?, hold? }]` (angle on the ring, width, height 0..1, angle on the bulb, wander, rate, phase; `hold` = never fades out). The Divergence board uses it |

Reduced motion (`prefers-reduced-motion`) shows one still frame.

## The two forms share the geometry

Sample `i` (499 of them) is the same point of the ring in both forms:
- **Angle:** the bulb's span of −158°…91° in `logo`, the full −180°…180° in `ring`.
- **Radius:** the bulb outline in `logo`, the circle in `ring`.
- **Envelope:** dying into the neck and the leaf in `logo`, all round in `ring`.
- **Events:** each one has a place on the bulb (`c`) and a place on the full ring (`rc`).

`morph` interpolates all of these. In between the two forms:
- the band bends into the bulb outline;
- the mark fades in;
- the view shifts from the circle's centre to the mark's centre.

The noise is made angle-periodic past 150° (`per()`), so the full ring has no seam at the bottom. The toggle between the
two states (a tween of `morph`) is GO LOGO's job: see `GO-LOGO.md`.

## Power ON / OFF — the studio-logo animation (2026-12-06)

`power.js` plays the start-up / exit animation on logo v1 without text. It is built by
`node shared/varler-logo/power-build.js` from `power-src.js` + mark F (writes `power.js` and `splash/power.js`).

ON (3.55 s): total black, the lamp unseen in it (black on black; no grey lift since 2026-12-06) → the coil runs red →
orange → white-hot in one smooth rise, and its own light brings the scene out: the lead wires first, then the glass from inside (rim shine, crown highlight, neck included), then the room →
burn-out to white → the logo (bulb + base, no leaves) settles out of the glare, warm grey → ink → the leaves grow out of
the stem, big then small: a bud that lengthens, opens a beat later, unfurls, overshoots ~9 % and settles.
Cost: soft light (halos, bloom, the glass glow, the logo coming into focus) is blurred on a quarter-size layer, radial glows
fill only their own square, the canvas is capped at ~1.1 M pixels and the settled logo is drawn once and copied: full-size
canvas blurs and shadows made the light-up stutter on a phone (the light-up: 17-62 ms a frame before, under 13 ms after, at phone size in a desktop browser).
OFF (3.4 s, its own timeline since 2026-12-06): the finished logo on white → the coil flares alight inside the bulb and
a pulse of heat runs out from it → the leaves char at a ragged front spreading from the coil (brown scorch, ember rim)
and break into flecks that drift up and out on the heat, ember → red → ash grey ("Thanos-ed") → the glare comes down to
the lit lamp while the camera pushes in on the coil → the bare coil oxidises (a crust drifting over it in patches,
flicker, pale oxide smoke, sparks, one point thinning to blue-white) → it snaps with a pop and the light dies with it →
three pieces fall and tumble to the bottom of the bulb, going dark within a fifth of a second, mid-fall → the room sinks
into total black. Every frame is a pure function of time (seeded particles), so it scrubs like ON.
`prefers-reduced-motion` shows the end frame. Film grain keeps the dark gradients
from banding.

Leaf detail: the traced small leaf is smoothed between its true corners (stem joints, vein, tip), the big leaf's gap
follows its outer edge only, and a patch over the stem's tip joins the grown leaf to the stem with no seam.

```js
VarlerPower.play(canvas, { dir: 'on' | 'off', speed: 1, onDone });  // -> { stop(), seek(ms) }
await VarlerPower.overlay({ dir: 'on' });   // full-window overlay in a page, fades away to reveal it
await VarlerPower.overlay({ dir: 'off' });  // fades in on the finished logo, plays OFF to black
```

Where it runs:
- **VRG Desktop** (`Dashboard/shell/lib/power.js`): ON in a frameless splash window where the main window will appear;
  the main window shows under it when ON ends and the splash fades away. Closing the main window fades the finished logo
  in over it and plays OFF, then really closes. Off with settings `power.splash = false` or `VRG_NO_SPLASH=1`; never in
  the selftest. Every wait has a timeout, so a broken splash page cannot block start or exit.
- **VRG Mobile** (`Mobile/android/app/.../PowerSplash.kt`): a WebView over the first screen of a cold start from the
  launcher (after a swipe-away too; not on rotation, recreation or a link); `splash/` is an assets folder of the app
  (`app/build.gradle.kts`). It opens black and still (`#on-tap`): the first tap starts ON, a later tap skips, and at
  the end it fades onto the screen the app was left on (the last feature, D-5, and the Asztal dock, kept in prefs). Android 12+'s system splash is plain
  black (`values-v31/themes.xml`), so the start flows into the animation.
- `splash/power-splash.html` is the page both open: `#on` / `#off` / `#on-tap` (waits for a tap, `VrgSplash.started()`); reports the end as the title `vrg-power:done`
  and `VrgSplash.done()`.

Preview: `node shared/varler-logo/serve.js` → <http://localhost:8162/power.html> (`?t=<ms>` freezes a frame, `&z=2&x=-50&y=-50`
zooms). Published: <https://claude.ai/artifact/ECJt6HPecPG367UAfiLu1y>.
