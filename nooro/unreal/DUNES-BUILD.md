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
| Sand | `M_NooroSand` | three Custom HLSL nodes ported from `index.html` v9: albedo (pale sand ↔ grey-blue by value noise), ripple normal (`rip()` gradient, faded on steep slopes and with distance), silver glints (hash per 1/7 m cell, view-dependent twinkle; drawn as a small point inside the cell). Parameters: `Albedo` 0.75, `Ripple` 0.35, `Glint` 3, `Roughness` 0.85. No textures |
| Sun | `Sun` (Directional Light) | pitch −5.4°, yaw 160.7°, 8 lux, warm tint, atmosphere sun light |
| Sky and air | `SkyAtmosphere`, `SkyLight` (real-time capture), `HeightFog`, `Nooro_PostProcess` | fog in night ink (0.07, 0.08, 0.115) with coral directional inscattering (1, 0.52, 0.34); manual exposure, bias 1 |
| The traveller | `BP_NooroWalk` (spline, 736 points, 3737 m), `BP_NooroTraveller` (DefaultPawn), `BP_NooroGameMode`, `NooroStart` | the walk is `walk_ueXY_m` sampled every 5 m, ground-traced, eye 1.7 m, smoothed over ~45 m. The pawn drifts at 1.4 m/s; **F** toggles free flight (DefaultPawn: WASD/QE + mouse, 60 m/s); on landing it rejoins the walk at the nearest point. **I** opens the Ideas panel with a mouse cursor |
| Ideas | `NooroIdeas` (MPC, `<id>_On` and `<id>_Opacity` × 19 ideas), `WBP_NooroIdeas` | one switch and one opacity slider per idea of `index.html` (list in `build/nooro-ideas.json`); the panel writes them to `NooroIdeas` every frame. Nothing reads them yet |

Checked in Play-In-Editor: the traveller spawns and moves along the walk; the panel is created (collapsed);
`NooroIdeas.dream_On` reads 1. **Not checked by hand:** pressing F and I in play (no way to send keys into the game
viewport from here). Try them first next session.

## Frame rate: the laptop's display driver is the limit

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
`r.RayTracing=False`, `r.Lumen.HardwareRayTracing=False`. The project had been created with hardware ray tracing,
Lumen and VSM on despite "ray tracing off". `r.RayTracing=False` recompiles shaders on the next start.

## Rebuild order

1. `step1_level.py` (new level) → Landscape import by hand (Landscape mode → Import from File →
   `Import/nooro-dunes-4033.r16`, 2×2 sections, 32×32 components, Import) → `step2_env.py`.
2. `step3_material.py`, `step4c_traveller.py`, `step5a_ideas.py`, `step5b_widget.py`, `step5c_logic.py`,
   `step6_save.py`. `view.py x y h yaw pitch` places the editor camera; `fps.py <preset>` measures in PIE.

The `.r16` importer in UE 5.8 reads a same-named `.json` beside it and needs `width`, `height` and `bpp`;
`make-heightmap.js` now writes them.

## Next

- Fix the display driver, then measure again and decide Lumen on or off.
- Try F and I in play; tune `Ripple` (stripes are strong under a 5° sun) and the fog.
- Then P2 (Access Point pillars).
