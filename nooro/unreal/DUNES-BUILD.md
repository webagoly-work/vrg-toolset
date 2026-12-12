# Nooro in Unreal: first build, "walk and fly the dunes" (SETUP.md part D)

Built 2026-12-09 on the travel laptop (UE 5.8.4, RTX 4050 Laptop 6 GB, 16 GB RAM), project `C:\Nooro-UE\Nooro`, level
`/Game/Nooro/Maps/Nooro_Dunes`. The scripts in `build/` rebuild everything except the Landscape import (see below).

## How the build is driven

- **MCP connects.** `unreal-mcp` on `http://127.0.0.1:8000/mcp` lists about 53 toolsets (EditorToolset scene/actor/
  asset/material/blueprint/object tools, EditorAppToolset, SlateInspector, UMGToolSet, PCG, Niagara, Sequencer,
  ConfigSettings, Logs, AutomationTest, …).
- **No arbitrary Python tool is exposed** (the programmatic toolset is a sandbox without `unreal`). What works: the
  SlateInspector toolset types `py "C:/Nooro-UE/Nooro/Scripts/<step>.py"` into the editor's **Cmd** box. Each step
  writes its result or traceback to `Saved/nooro_build/<step>.json` (format `nooro-build-result`).
- The editor window must not be **minimized**, or Slate sees no windows. On this 1920×1200 screen (scaled), the
  bottom of tall panels is off-screen: reach such buttons with Tab + Enter, not Click.
- Blueprint graphs are written with the EditorToolset graph DSL (`BlueprintTools.write_graph_dsl`), widgets with
  `UMGToolSet` functions called by name (`call_method`) from editor Python.

## What is built

| Part | Asset / actor | Notes |
|------|---------------|-------|
| Level | `Nooro_Dunes` (not World Partition) | step1 |
| Landscape | `Nooro_Dunes_Landscape`, 4033×4033, 2×2 sections of 63 quads, 32×32 = 1024 components | imported by hand-driven UI (Landscape mode → Import from File); Python cannot create a Landscape from a file. Placed by step2 at the `.json` location: X 1250…5282 m, Y −2016…2016 m, heights −10.0…34.9 m (checked) |
| Sand | `M_NooroSand` | three Custom HLSL nodes ported from `index.html` v9: albedo (pale sand ↔ grey-blue by value noise), ripple normal (`rip()` gradient at `RippleScale` × the WebGL frequency, faded on steep slopes, with distance, and wherever a ripple would fall under ~4 pixels, which stops the moiré), silver glints (hash per 1/7 m cell, view-dependent twinkle; drawn as a small point inside the cell). `n2` hashes its lattice in integers since 2026-12-11 (see "The seam" below). Parameters: `Albedo` 0.75, `Ripple` 0.2 (was 0.35), `RippleScale` 4 (wavelength ~0.3 m, was ~1.2 m), `Glint` 3, `Roughness` 0.85. No textures |
| Sun | `Sun` (Directional Light) | pitch −5.4°, yaw 160.7°, 8 lux, warm tint, atmosphere sun light. **No disc** (step7, 2026-12-09, the Founder: there is no Sun in that sense, only its light): `AtmosphereSunDiskColorScale` 0; its light and a soft glow on the sky remain |
| Sky and air | `SkyAtmosphere`, `SkyLight` (real-time capture), `HeightFog`, `Nooro_PostProcess` | step7 look: height fog density 0.035, falloff 0.12 (reaches the ridges), start 2 m, max opacity 0.85, pale lilac-grey (0.30, 0.29, 0.36) like the horizon with a soft coral toward the sun (0.55, 0.30, 0.20, exponent 10); aerial perspective × 6; Mie 0.004, anisotropy 0.75. Distant dunes now fade into the horizon as in `index.html` (`mix(col, skyCol, 1-exp(-t*.00042))`) instead of turning into dark bands. Was: fog in night ink (0.07, 0.08, 0.115). Manual exposure, bias 1 |
| The traveller | `BP_NooroWalk` (spline, 736 points, 3737 m), `BP_NooroTraveller` (DefaultPawn), `BP_NooroGameMode`, `NooroStart` | the walk is `walk_ueXY_m` sampled every 5 m, ground-traced, eye 1.7 m, smoothed over ~45 m. The pawn drifts at 1.4 m/s; **F** toggles free flight (DefaultPawn: WASD/QE + mouse, 60 m/s); on landing it rejoins the walk at the nearest point. **I** opens the Ideas panel with a mouse cursor |
| Ideas | `NooroIdeas` (MPC, `<id>_On` and `<id>_Opacity` × 20 ideas, 40 scalars; Holding (`held`) taken in 2026-12-11), `WBP_NooroIdeas` | one switch and one opacity slider per idea of `index.html` (list in `build/nooro-ideas.json`); the panel writes them to `NooroIdeas` every frame while it is open (a collapsed widget does not tick; the values stay as last set). Layout (step5d): per idea a switch and the name on one line, the slider under it at full width; the panel runs the screen's full height, 380 px wide. Nothing reads the values yet |

Checked in Play-In-Editor: the traveller spawns and moves along the walk; the panel is created (collapsed);
`NooroIdeas.dream_On` reads 1. **F and I checked 2026-12-09** (SlateInspector: Click the viewport splitter `sp4`,
then PressKey; `build/probe_keys.py` reads the pawn's `Flying` / `PanelOpen` and the panel's visibility): the walk
moves at 1.4 m/s; F sets Flying and the pawn holds still in the air; F again lands it and it walks on from the
nearest walk point; I shows the panel (19 ideas) with the cursor, I again hides it. The panel's sliders first ran
across the idea names; `step5d_layout.py` fixed that the same day (in place: widgets moved, not recreated, so the
variables and the step5c graph stay). `build/probe_panel.py set|read` checks the panel in PIE with it open: setting
Dream entry's slider to 0.3 and its switch off gives `dream_Opacity` 0.3, `dream_On` 0, other ideas untouched.

**20 ideas, 2026-12-11.** step5a (40 scalars), step5b, step5c, step5d (20 items), step6 rerun for Holding.
`probe_panel.py set|read <id>` now takes the idea's id and also counts the panel's ideas: in PIE with the panel
open, `set held` then `read held` gives `held_Opacity` 0.3, `held_On` 0, `wisps_On` 1, `panel_ideas` 20, none
missing; a screenshot shows Holding last in the panel.
- **step5c fixed:** after step5b recreates `WBP_NooroIdeas`, the traveller's existing `Panel` variable still had the
  deleted class as its type ("Could not connect pin ReturnValue to Panel"). step5c now clears the graph, removes
  `Panel` and adds it again with the current class on every run. `build/probe_compile.py` compiles both Blueprints
  and reports errors; `build/probe_wbp.py` shows the traveller's variables and graph.
- The editor had opened on its startup template (`/Temp/Untitled_1`), not `Nooro_Dunes`: load the level first
  (`SceneTools.load_level /Game/Nooro/Maps/Nooro_Dunes`), since step6 saves the current level.
- If the laptop goes to sleep mid-step, the MCP call simply waits; the step finishes after wake (the log shows the gap).

## The seam in the sand (found and fixed 2026-12-11)

The faint straight line toward the sun (sun view: `view.py 1550 -18.2 1.7 -19.3 -2`, lower right) was **not a
Landscape edge** but the sand material. Tracing screen pixels to the ground (`build/probe_ray.py`) put it at
X = 1553.1 m; component edges there are at 1502 and 1628 m, section edges at 1565 m. A top-down shot
(`view.py 1553 -18 12 0 -89.9`) showed the ripple stripes **stepping**, not bending, along that line and along a
perpendicular one at Y ≈ −18.7 m. Both are lattice lines of the noise that bends the ripples (`1.2*n2(ps*.08)` in
`rip()`, cells of 3.125 m): 497 × 3.125 = 1553.125, −6 × 3.125 = −18.75.

Cause: `n2` hashed its lattice points with the float `h21` (`frac(p*float2(123.34,456.21))…`). With lattice
coordinates in the hundreds, the shader compiler's folding of `h21(i+float2(1,0))` (as `i*k+k`) rounds differently
from the next cell's `h21(i)`, so one lattice point had two values and the ripple phase jumped along some lattice
lines. Fix (`step3_material.py`): `n2` now uses `h21i`, an integer hash of the lattice point (exact), and the
material was rebuilt and reassigned. The same two views show no seam afterwards. The glints keep the float `h21`
(they need no continuity). The ripples' random pattern differs from before and from `index.html`; the look does not.

## Frame rate after the AMD driver (2026-12-09)

The Founder installed the integrated GPU's driver (AMD Radeon 740M, Adrenalin 26.11.2). The editor still renders on
the RTX 4050 (`Chosen D3D12 Adapter Id = 0`). Measured with `fps.py` in PIE as before; the editor's background
throttling was turned off first through ConfigSettingsToolset (`Editor / General / EditorPerformanceSettings`,
`bThrottleCPUWhenNotForeground` false; Python cannot reach that property).

| Preset | GPU ms | Render thread ms | Game thread ms | Shown fps |
|--------|--------|------------------|----------------|-----------|
| low | 3.52 | 3.72 | 7.56 | 59.99 |
| lumen (software Lumen GI + reflections, VSM, Nanite) | 4.49 | 5.07 | 7.17 | 59.99 |

The 4 fps wall is gone. Both presets sit on a 60 fps cap with the GPU far from its limit (a ceiling of roughly
220–280 fps). The old 25–35 ms GPU times were inflated by the idle card clocking down. Lumen costs about 1 ms, so it
fits easily. `lumen_hwrt` was not rerun: `r.RayTracing=False` in the project config needs an editor restart to change.

## Frame rate before the driver: the laptop's display driver was the limit

Every preset shows **~4 fps** in PIE, render-thread bound at ~250 ms per frame, even with the Landscape hidden. The
FPS chart names the cause: the desktop runs on **"Általános Microsoft-videokártya" (Microsoft Basic Display Adapter)**.
The integrated GPU has no driver, so each frame the RTX 4050 renders is presented through a software path.

**Fix (the Founder's call, on the laptop):** install the integrated-graphics driver (Windows Update → optional
driver updates, or the laptop maker's support page), or switch the laptop to dGPU-only / MUX mode in its vendor app
or BIOS, if it has one. Then rerun `fps.py`.

Until then, the GPU's own frame time is the useful comparison (`fps.py`, FPS chart over 15 s of the walk, editor
viewport about 1500×830, scalability Medium, TAA):

| Preset | GPU ms | GPU-bound ceiling | Shown fps |
|--------|--------|-------------------|-----------|
| low (SETUP.md: no Lumen, SSR, shadow maps, Nanite off) | 25.1 | ~40 fps | 3.97 |
| low, ray tracing off at runtime | 25.1 | ~40 fps | 3.97 |
| low, Landscape hidden (diagnostic) | 20.9 | ~48 fps | 3.97 |
| Lumen GI + reflections (software), virtual shadow maps, Nanite on | 28.3 | ~35 fps | 3.95 |
| the same with hardware ray tracing | 34.7 | ~29 fps | 3.95 |

Caveats: at 4 fps the GPU idles most of each frame and may clock down, so these GPU times can read high. Nanite
changes nothing yet: nothing in the level is Nanite (Landscape Nanite is off).

## Settings left in place

`Config/DefaultEngine.ini` now holds the low-end values (copy of the old file:
`Saved/DefaultEngine.ini.before-lowend`): GI none, reflections screen space, virtual shadow maps off, TAA,
`r.RayTracing=False`, `r.Lumen.HardwareRayTracing=False`.

**Lumen on since 2026-12-09** (the Founder's call, after the driver measurement): `r.DynamicGlobalIlluminationMethod=1`,
`r.ReflectionMethod=1`, `r.Shadow.Virtual.Enable=1` in `Config/DefaultEngine.ini` (software Lumen; hardware ray
tracing stays off). Copy of the file before: `Saved/DefaultEngine.ini.before-lumen`. `build/lumen.py` applies the same
values to a running editor; `build/lowend.py` still switches back for a comparison. The project had been created with hardware ray tracing,
Lumen and VSM on despite "ray tracing off". `r.RayTracing=False` recompiles shaders on the next start.

## P2: Access Points (pillars, clusters, reaching arms), built 2026-12-11

The Founder's go, on the plan in "Next" (meshes from the page's own distance fields).

| Part | Asset / actor | Notes |
|------|---------------|-------|
| Layout and shapes | `nooro/unreal/make-pillars.js` → `C:\Nooro-UE\Nooro\Import\pillars\` (`pillars.json` + one `.bin` per mesh, ~310 MB, not in git: rerun it) | ports `clusterF`, `pinfo`, `axOff`, `radAt`, `thought`, `arm` from `index.html`; the hashes come from `pillar-layout.json` (the page's GLSL run on a GPU, see "Layout parity" below), so the layout is the page's. Pillars whose centre lies on the Landscape: **76** (43 in clusters, 37 crowned), **10 arms** between them (arms to a pillar off the Landscape are dropped). Each distance field is meshed by surface nets on a 0.5 m grid (coarse 2 m pass first, fine only near the surface), closed 3 m under the lowest sand around it; 6.5 M triangles in all. The vertex colour holds strand (R), cohesion (G), seed (B). ~80 s |
| Pillar meshes | `/Game/Nooro/AccessPoints/SM_AP_000…075` | `step8_pillars.py meshes <from> <to>` (batches of ~1.2 M triangles, ~40 s each): Geometry Script buffers → DynamicMesh → static mesh, **Nanite**, complex-as-simple collision, 198 MB |
| Arms | `SM_APArm_00…09`, `M_NooroArm` | a tube along the page's curve a → m → b up to the arm's own reach; uv = (t along it, radius). The material's World Position Offset closes the tube beyond `arms_On × arms_Opacity` and thins it as the page's `kw`: **the first idea the Ideas panel really drives** (checked: 0.4 reaches 40 % with a tapered tip, 1 arrives, **On = 0 leaves no trace**) |
| Crowns | `SM_APCrown_octa`, `SM_APCrown_torus`, `BP_NooroCrown`, `M_NooroCrown` | above every pillar with cohesion > .72, 20 m over its top, tilted .6 rad as on the page; the Blueprint turns at .3 rad/s (RotatingMovement; **checked in PIE**: all 37 turn, +5.2° in 0.30 s = 17.4°/s), the material bobs it 3 m. Glowing blue-white with a fresnel rim |
| Materials | `M_NooroPillar` | the page's pillar shading: albedo from grey-warm to silver-blue with cohesion × a 3D noise, darker for low cohesion, smoother when cohesive; glints per ⅓ m cell; light pulsing up the strands. Hashes are integer (the seam lesson). `Glow` 2, `Albedo` 1 |
| Placement | level folder `Nooro/AccessPoints/{Pillars,Arms,Crowns}` | `step8_pillars.py place` (replaces what is there). Order: `materials`, `meshes` in batches, `parts`, `crownbp`, `place`, then `step6_save.py` |

Found on the way:
- Geometry Script's DynamicMesh refuses triangles that would make an edge non-manifold (131 holes in the first
  pillar). `make-pillars.js` now gives such triangles their own vertex copies (0.7 % of them), and none is refused.
- Winding: Unreal shows a triangle's front when (v1−v0)×(v2−v0), in UE axes, points **into** the form. With the
  other order the pillars rendered inside out (dark, the far wall's inside showing).
- The normals passed in the buffers came out wrong (lit faces dark); the meshes are built with Unreal recomputing
  the normals (`fieldnormals` on the command line goes back to the buffers').
- Rebuilding a mesh asset (delete + create) leaves placed actors without a mesh: run `place` after `meshes`.
- `build/probe_arms.py <on> <opacity>` sets the arms' values in the editor world, to look at the reach.
- `build/probe_crowns.py` (in PIE) appends the first crowns' yaw to `Saved/nooro_build/probe_crowns.json`.

### Layout parity with the page (2026-12-11)

`h21` is chaotic (it multiplies by 123.34 and 456.21 and keeps the fraction), so the last bit of rounding
picks another pillar. Checked by running the page's own GLSL in headless Edge over the 900 cells around the
Landscape and reading the hashes back:
- The first build (float32 emulation, but `id + .13` formed in double) put 50 cells' pillars differently.
- Forming the arguments in float32 too matches SwiftShader (strict IEEE) on the seed hash of all 900 cells, but
  not the centre offsets (~20 % of the cells): the shader compilers fold `(id + c) * k` differently.
- The laptop's AMD 740M (ANGLE/D3D11) differs from SwiftShader on 141 hashes. There is no one "page layout":
  each GPU lays the pillars out a little differently (here one pillar of 76).
So the layout now comes from a GPU: `pillar-layout.html` runs the page's hash lines and writes the cells'
hashes; `pillar-layout.json` (in git) is the laptop's, and `make-pillars.js --layout pillar-layout.json` uses
it. The build matches it exactly (no pillar missing or extra). Remake it with
`msedge --headless=new --dump-dom --virtual-time-budget=5000 file:///…/pillar-layout.html > layout.txt`
(`--layout` also reads that output). `step8_pillars.py prune` deletes assets the manifest no longer lists.

Frame rate with all of it (`fps.py lumen`, PIE, the walk's start, same as 2026-12-09): GPU **6.08 ms** (was 4.49),
render thread 5.53, game thread 6.80, shown 59.99 fps (the cap). The 9 M Nanite triangles cost about 1.6 ms.

Views: a cluster `view.py 3950 -1000 30 180 18`; arm 05 arriving between two pillars `view.py 3650 -1300 105 117 3`.

## P3: wisps, mind-weather storms, gravity knots, built 2026-12-11

The page draws all three as fields inside its raymarcher, not as particles, so they are built as small meshes whose
materials run the page's own formulas (`build/step9_weather.py`), not with Niagara as SETUP.md had it. Nothing ticks:
each is driven by time and a seed, so the cost is a few hundred triangles and the storms' pixels.

| Part | Asset / actor | Notes |
|------|---------------|-------|
| Wisps | `SM_Wisp` (a 24-ring box ribbon), `M_NooroWisp` (unlit), actor `Wisps`: one instanced component, **2581** instances | where the page puts them: `h21(id + 71.3)` on the 46 m wisp grid, read from `pillar-layout.json` (version 2 adds these seeds), minus the walk's lane; the seed is per-instance custom data. The vertex shader makes the page's `wisp()`: height 5..23 m, flat 2.4 × 0.5 m section tapering, twisting, leaning out with height, coming and going on their own clocks, plus a sway. Colour from `wHue`, flickering. Follow `wisps_On × wisps_Opacity` (checked in PIE: 0 removes them) and `anti` (a quarter fade when looked at straight) |
| Storms | `SM_StormVolume` (a capped cylinder, 500 m × 335 m), `M_NooroStorm` (translucent, premultiplied), **12** sites along the walk, every 300 m, 100..220 m to the side | the page's `storms()`: a 22-step march through two octaves of noise in a spinning column; fear (crimson, absorbing, flashes), passion (orange, glowing core), dream (blue, wider, sparks). Each site runs a 54 s cycle: a new storm of random kind, place, drift (3..7 m/s), radius and height lives 32..46 s, fading in 5 s and out 7 s. The volume is drawn two-sided and the shader keeps the face where the view ray leaves it, so it marches once a pixel |
| Knots | `SM_KnotQuad`, `M_NooroKnot`, **15** sites every 250 m along the walk | the lens at the top of the page's `main()`: a square turned to the camera 22..44 m up, two rings wobbling three-fold that break apart as the knot unravels over 9 s, every 16..30 s per site; the view behind is bent and swirled through 2D-offset refraction (`LensScale`) |

Found on the way:
- A static mesh with no UV channel crashes the editor (assertion `NumUVs > 0` in the build). `make_mesh` gives every
  mesh UVs. The editor was restarted; the level had been saved just before.
- `Object Position` in a material is the centre of the mesh's bounds, not the actor's pivot: the storms first floated
  150 m up. Storms and knots use `Actor Position`.
- Bright emissive wisps made noisy dark crosses on the sand around them (Lumen's scene picking them up): the instances
  do not affect indirect lighting, and their `Glow` is 0.7.
- `probe_panel.py set wisps` changed the panel's widgets but not `NooroIdeas` this time (the panel was closed?);
  `build/probe_mpc.py <name> <value>…` sets the collection directly, in PIE or the editor.

Frame rate (`fps.py lumen`, PIE, the walk's start): GPU **5.97 ms**, game thread 7.35, 59.99 fps (the cap).

Views: storms from the start `view.py 1560 -17 30 15 -4`; a knot `view.py 1520 -11 25 0 12` (they come and go).

Later the same day: the storms' `Glow` went from 3 to 1 (only the emission was scaled, not the absorption, so a fear
storm read as a bright pink column), and the wisps lost their shadows (see P3b, "found on the way").

Still to tune by eye: the fear storm reads pink rather than crimson against the pale sky (it lacks the page's
darkening); storms show vertical streaks up close (22 samples); the storms' glow on the sand (page line 533) is left out.

## P3b: chroma sand and strands, the lives of a thought, built 2026-12-11

The page draws every grain of an event as a point placed by its vertex shader (`vsChroma`), from four random numbers
and the event's phase. Unreal has no point primitive, so `build/step10_chroma.py` builds one mesh of 14 000 tiny
squares (`SM_ChromaGrains`: the four numbers in UV0/UV1, full precision, the corner in the local position), and
`M_NooroChroma` (additive, unlit) runs the page's vertex shader line for line, `strand()` included, then turns each
square to the camera at the page's point size (1.2..7 pixels) and draws the round soft dot of `fsChroma`. Colour and
strength travel to the pixel shader through vertex interpolators. Not Niagara, again: the page's grains have no
state, only a formula.

| Event | Sites | What it does (as on the page) |
|-------|-------|-------------------------------|
| Drift (`drift`) | **8**, every ~500 m of the walk, 30..55 m to the side | a wisp's grains circle, settle into ripples, heap into a ridge, stand up as a young soft pillar (70 s) |
| Ascension (`asc`) | **4** pillars with cohesion > .6 | the pillar comes apart into grains, its roots tear free as whipping strands, the column lifts and becomes a calf; a ring of grains stays (60 s) |
| Fulgurite (`fulg`) | **4** pillars | a branching bolt, the sand bursts out and falls, a tube of glass grows, orange cooling to clear (45 s) |
| Sandfall (`sfall`) | **2** pillars with cohesion < .62 (only two stand near the walk) | the pillar wears down to a stump; its sand streams downwind and settles as new ripples (95 s) |

Each site runs a cycle: the event, 40 s in which what it left stays, 20 s in which a lost pillar grows back out of the
sand, then a pause like the page's gap between events (50..110 s for drift, 110..220 s for the others). Pillar sites
are chosen like the page's `findPillar`: 70..460 m from the walk, at most one every 200 m. The pillar itself gets
`M_NooroPillarLife` (a copy of `M_NooroPillar` plus a World Position Offset that scales its height by the page's
`chScale`, from the same cycle), so the solid pillar goes as its grains take over. Each event follows its idea's
`On × Opacity` in `NooroIdeas`.

Checked in the editor with `build/probe_chroma.py <site> <age>` (sets the site and its pillar so the event is
<age> seconds old, and prints a `view.py` line from the walk): ascension at 25 s (the pillar gone, a cone of
shimmering grains) and 46 s (the calf in the air), fulgurite at 20 s (the glass tube, the burst sand), sandfall at
50 s (streams over the dune), drift at 50 s (the young pillar).

Found on the way:
- `set_custom_primitive_data_float` from Python changes only the component's runtime copy: drawn in the editor,
  lost on save and in PIE. Sites (and the P3 storms and knots, placed again) now also set the saved
  `custom_primitive_data` property (`set_cpd`).
- Building a 56 000-vertex mesh through Python structs takes about 2 minutes (the MCP call times out and finishes in
  the background).
- The dark specks round the wisps' feet were the wisps' own shadows: animated ribbons in the virtual shadow maps.
  They no longer cast shadows. Distance fields are off for all these meshes too
  (`distance_field_resolution_scale` 0): a distance field cannot follow a mesh the material reshapes.
- `build/probe_param.py <material> <param> <value>` sets a parameter's default; `build/probe_fields.py <type>`
  lists the editor properties Python can reach; `build/probe_wisps.py` reads or sets the wisps' rendering flags.

Frame rate (`fps.py lumen`, PIE, the walk's start): GPU **6.29 ms** (5.97 before P3b), game thread 7.47, 59.98 fps.

Not done: the page's flash of light on the land when lightning strikes (`CH.flash`), the Journal's "found" entries,
the keys that start an event by hand (R, T, B, S), and grains being hidden behind the solid pillar exactly as the
page's depth test does (here the usual depth test against the scene).

## P3c: chroma scenes and ghosts, built 2026-12-11

Bundles 2 and 3 of `nooro/CHROMA-SCENES-AND-GHOSTS.md`. The page has not built them yet, so Unreal goes first, but
the data is shared and lives outside the Unreal folder, as the spec asks (scenes as data, so the memory-upload fork
can add more):
- `nooro/data/chroma-scenes.json`: five scenes (a kitchen table with two chairs, a doorway with a figure in it, a
  swing, a boat on the dune-sea, a bed and a window). Each is built from boxes, cylinders, spheres, sheets and figures,
  with each part's group in the forming order, its importance, its colour, and the keyframes of the motion it replays.
- `nooro/data/ghost-motion.json`: a body of 15 joints with a capsule on each, and 14 clips as joint-angle keyframes
  (search, kneel, write, reach, arms up, embrace, nod, wave, turn back, sit, dance, and three poses for scene figures).
  The walk is made in the shader.

`build/step11_scenes.py materials` turns both files into HLSL tables inside two materials that draw on the P3b grain
mesh (`SM_ChromaGrains`), so nothing new is meshed: `M_NooroScene` and `M_NooroGhost`. The tables and functions
have to be global. A first Custom node closes its own function, defines them (guarded with `#ifndef`), and opens a
dummy one; the grain node takes that node as an input, so it is emitted first, and only calls `NSceneMain` or
`NGhostMain`.

**Scenes** follow the order of forming from the lake example, for any scene: the big shape swirls in, the soft
surroundings rise, each detail fills its own invisible mould from the bottom up on the wind, and strands dig across the
sand to the moving things and turn into them.
- *Imagined:* the parts come in the order you would think of them; one is first something else, then replaced (the
  round table becomes square, the swing's seat a sheet at first); one is put down elsewhere, then moved. Colours run
  strong. The motion plays twice, then the scene falls apart downwind.
- *Remembered:* the scene stands whole in about 8 s and replays its motion three times, each loop a little less exact
  (timing and place drift apart). The least important parts fade first, then all of it sifts back into the dunes.
- *Colour follows focus:* only the top quarter of the parts by importance ever take their true colour, and only while
  in focus (while forming, then one at a time, 5 s each). Everything else is moderate to pale.
- *The 25% rule:* those top parts stay whole. Every other part decays by its own amount, 0.2..0.9, wandering slowly
  (`N_vn` over time): fewer grains, coarser ones, looser and paler.

**Ghosts** are grains on the capsules of the 15-joint body, posed by forward kinematics in the vertex shader.
- *Wanderers* walk 34 m on a meandering line, stop for a personal snippet (kneel, write in the sand, search, arms
  up, sit and wait, reach, turn back, wave), walk on, and fade.
- *Crossings:* two come toward each other from 20 m, share one gesture (an embrace, more often than a nod, a few
  dance steps or a wave), and part at an angle. An embrace leaves a warm flickering spark on the sand for a minute
  (the hearth's spark).
- They pass between corporeal (dense, silver) and faded (sparse, chroma-tinted) on a slow cycle; a faint strand trail
  follows a walking ghost. They are silent, and never look at you: a head that would turn to the traveller turns
  aside. They walk through pillars.

Placing (`place`, folder `Nooro/Scenes`): 10 scene sites, each library scene once imagined and once remembered,
every ~400 m of the walk, 22..40 m to the side, turned to face it, scale 1.5. 12 ghost sites: 8 wanderers and 4
crossings, 15..45 m to the side, life size. Scenes and ghosts each follow `scenes_On × scenes_Opacity` and
`ghosts_On × ghosts_Opacity`. These are new in `NooroIdeas`, appended by step11; the panel has no rows for them yet.

Checked with `build/probe_p3c.py <site> <age> [distance] [eye]`:
- the kitchen imagined: at 37 s, live, with the table warm in focus and the lamp swaying; at 45 s+, falling apart in
  oil-on-water colours downwind;
- a wanderer kneeling at 21 s;
- a crossing embracing at 25 s, one ghost silver and one faded, the spark starting.

Grains are smaller than the P3b events (0.17 and 0.2 against 1), with `Glow` 0.18 (scenes) and 0.14 (ghosts). At
first the dense surfaces saturated to white and hid every colour.

Frame rate (`fps.py lumen`, PIE, the walk's start): GPU **6.49 ms** (6.29 before P3c), game thread 7.77, 58 fps.

Not done:
- The scenes are not tied to hearths and grief hollows (neither exists in the level yet: the page makes grief hollows
  at run time). Placed by the walk instead.
- No panel rows for scenes and ghosts.
- The page has none of this yet: a port back to `index.html` would read the same two JSON files.
- Every scene and every gesture clip has been looked at (below).

The swing, the boat and the bed and window, looked at the same day (live phase):
- The swing: the frame, the ropes, the seat in its red, and the tree all read.
- The boat: the hull, the mast, the sail and the seated figure read.
- The bed: the wall, the window frame, the bed and the figure on its edge read.

Fixed on the way:
- *Moving parts read as always in transit:* their morph never quite finished for most grains, so ropes and curtains
  kept the rainbow colours of grains in transit. The morph now ends.
- *The boat seen down its length:* the sail was edge-on. A scene can now carry `facing` in the data; the boat's is
  90, so it lies side-on to the walk.
- *The sea sinking into the dunes:* a new sheet type, `drape`, lies on the dunes. The boat's dune-sea now uses it.

The swing's mound read as a flat oval from the walk's eye height: a dome only 0.45 m high (0.68 m at scene scale),
rimmed by a bright ring where the grains on its edge pile up. It is now a hill behind the swing, with the tree on it: twice as
high, its rim 0.2 m under the sand, clear of the seat's arc. Seen from the walk it reads as a hump against the dunes.

The doorway, looked at last:
- *Remembered (10..12 s):* the walls, the lintel and the step read, the door swung open, and the figure stood in the
  opening waving.
- *Imagined (36 s):* the door imagined first at an angle settled closed into the opening.
- *One change, in the data:* the figure was lost against the light sheet behind it, because both were top parts
  (whole and dense). The light's importance went from 0.9 to 0.5, so it now decays and the door takes its place
  among the top parts.

The gesture clips, each looked at on a test ghost with `build/probe_clip.py <clip> <seconds> [wander|cross] [facing]`:
- *How it works:* the probe makes `Ghost_Test` (folder `Nooro/Scenes/Test`; `place` removes it) and sets two
  extra overrides in `M_NooroGhost`, `ClipO` (clip index + 1) and `DirO` (facing). Placed ghosts leave both at 0.
- *Lag:* the editor's clock runs on between a pose and a screenshot (about 4 s apart in separate turns), so the
  camera is set first, then the pose, then the screenshot at once.
- *Result:* search (a hand shading the eyes), kneel, write, reach, arms up, sit, wave, embrace, nod and dance all read
  as meant. The nod is small at this size.
- *turn back* did not read: only the spine, chest and head turned, which a grain body does not show. It now turns the
  whole body 70 degrees, with less twist above it, and reads as a turn to the side.

## The POV demo, built 2026-12-12 (laptop)

A ~96 s first-person walkthrough for showing Nooro: fullscreen standalone game, eye height 1.7 m, walking pace
(1.35 m/s, a 2 cm head bob), smooth head turns and pauses at each scene, short fades between four parts. It loops by
reloading the level. Start it with `build/NooroDemo.cmd` (copy it to `C:\Nooro-UE\Nooro\`): R restarts, Esc quits.
Close the editor first: on the 16 GB laptop the editor (7.4 GB) and the game do not both fit.

| Time | Part | Why then |
|------|------|----------|
| 0-20 s | `Scene_00_kitchen_imagined`: walk in from 17 m to 8 m while it comes apart in colour, then turn up to the pillar that stands tallest from there (`AP_071`) | the only scene alive at game time 0..20 s: whole at the start, gone by ~19.5 s |
| 22-42 s | `Scene_01_doorway_remembered` | alive at 29..57 s |
| 44-66 s | `Scene_03_boat_remembered` | alive at 47..73 s |
| 68-96 s | `Scene_05_kitchen_remembered`, held at the end | alive at 70..101 s |

- Assets, all under `/Game/Demo`: `LS_POV_Demo` (a Level Sequence, one CineCamera per part, 18 mm on a 16:9 sensor =
  the game's 90 degrees, depth of field off; camera cut and fade tracks) and `BP_POV_GameMode` (a child of
  `BP_NooroGameMode`, so the traveller and the panel spawn as usual; it plays the sequence on BeginPlay with
  `bPauseAtEnd`, and at 96 s, or on R, runs `RestartLevel`). It is switched on only by the map URL
  `Nooro_Dunes?game=/Game/Demo/BP_POV_GameMode.BP_POV_GameMode_C`: `Nooro_Dunes` itself is unchanged.
- *Timing follows world time.* The scenes run on material Time plus each site's phase, and each is alive for only
  40..60 s of a 125..190 s cycle. Reloading the level each pass resets world time, so every pass meets the
  scenes the same way. The windows come from each site's custom data (`build/demo_probe2.py`) and `p3c_tables.json`.
  If a site's phase changes (`step11_scenes.py place`, `probe_p3c.py`), redo the table above and the part times in
  `demo_pov.py`.
- *Where it stands.* Each scene's stopping place (9..17 m, on its walk side) is picked by a line-of-sight test over
  the Landscape and kept level with the scene, after the first try stopped in a dune trough facing a slope. The eye
  follows the Landscape (traces that skip every non-Landscape hit), smoothed over ~1 s. A 25 cm sphere swept between
  all camera keys hits nothing.
- Build: `demo_gamemode.py` (once), then `demo_pov.py` (the path; rebuilds `LS_POV_Demo`), then `demo_save.py`.
  `demo_probe.py` dumps the layout, and `demo_dirty.py` lists unsaved packages.
- Checked by two full passes, with a screenshot every 5 s (and every 2 s over the opening).

## Rebuild order

1. `step1_level.py` (new level) → Landscape import by hand (Landscape mode → Import from File →
   `Import/nooro-dunes-4033.r16`, 2×2 sections, 32×32 components, Import) → `step2_env.py`.
2. `step3_material.py`, `step4c_traveller.py`, `step5a_ideas.py`, `step5b_widget.py`, `step5c_logic.py`,
   `step5d_layout.py`, `step7_look.py`, `step6_save.py`. (`step5b` deletes and recreates the widget: rerun `step5c` and `step5d` after
   it.) `view.py x y h yaw pitch` places the editor camera; `fps.py <preset>` measures in PIE.
3. P2: `node nooro/unreal/make-pillars.js C:/Nooro-UE/Nooro/Import/pillars 0.5 --layout nooro/unreal/pillar-layout.json`,
   then `step8_pillars.py materials`, `meshes 0 17`, `17 34`, `34 47`, `47 68`, `68 76`, `parts`, `crownbp`, `prune`,
   `place`, and `step6_save.py`.
4. P3: `step9_weather.py materials`, `meshes`, `place` (in that order: rebuilt meshes leave placed actors
   without one), then `step6_save.py`. Needs `Import/pillar-layout.json` (copy of `nooro/unreal/pillar-layout.json`).
5. P3b: `step10_chroma.py materials` (after step8's, it copies `M_NooroPillar`), `mesh` (~2 min), `place` (again
   after any `step8_pillars.py place`), then `step6_save.py`.
6. P3c: copy `nooro/data/*.json` to `Import/`, then `step11_scenes.py materials` (after step10's mesh, and again after
   any `step5a_ideas.py`, which drops the scenes and ghosts switches), `place` (again after `materials`, which
   replaces the materials), then `step6_save.py`.

The `.r16` importer in UE 5.8 reads a same-named `.json` beside it and needs `width`, `height` and `bpp`;
`make-heightmap.js` now writes them.

## Next

- ~~Seam in the sand~~: fixed 2026-12-11, see above.
- ~~Dark specks on the shaded slope~~: fixed 2026-12-11. They were the glints after all: with `Glint` 0
  (`build/probe_sand.py Glint 0`) they vanished. Far off a glint is smaller than a pixel; its HDR value
  flickers from frame to frame and the temporal anti-aliasing leaves a dark dot. The glint now fades out once
  its cell gets under ~2 pixels (`fwidth`, as the ripples do), and the near glints are unchanged.
- ~~P2~~: built 2026-12-11, see "P2: Access Points" above.
- ~~P3~~: built 2026-12-11, see "P3" above (materials, not Niagara).
- ~~P3b~~ (bundle 1, the lives of a thought): built 2026-12-11, see "P3b" above.
- ~~P3c~~ (bundles 2 and 3, chroma scenes and ghosts): built 2026-12-11, see "P3c" above. Next: P4, whales and
  whale-fall (needs a Fab whale model, chosen by the Founder).
- ~~A pillar near the walk's start with a gap halfway up and loose pieces at its foot~~: checked 2026-12-12, as
  the page meant it. It is `SM_AP_075`, cohesion 0.35. The page's `thought()` cuts "missing links" into every pillar
  with cohesion under 0.65 (`if(gap>.35)`), and adds a noise term that grows as cohesion falls. Meshed again at
  0.25 m, it falls into the same 5 pieces with the same breaks (24.5..28.2 m and 57.1..60.8 m) as at 0.5 m, so the
  grid loses nothing. Count a mesh's pieces with `node nooro/unreal/pillar-pieces.js <SM_AP_nnn.bin>`.
- P4 whale candidates (Fab, searched 2026-12-12; prices and licences need a Fab sign-in in the editor: `FabSignIn`):
  Etherion Designs' Humpback, Blue and Sperm Whale (native UE 5.8 packs, rated 5 stars), Existence's "Whale and Whale
  Calf" (UE 5.8, and has the calf the ascension makes), Crownest Games' Angola Whale (free, rated 3 stars, no 5.8
  build listed). The Founder chooses.
- P2 left-overs: seepage (rings, swellings, shards: the `seep` idea) and the chroma-sand life stages (P3b); the
  Unwatched Field's false grove; pillars under the Fifth turning to hollow shells.
