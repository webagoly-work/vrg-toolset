# Nooro in Unreal Engine 5: setup plan

Drafted 2026-12-07. The WebGL page (`nooro/index.html`) stays the sketchbook where ideas are tried first; the
Unreal project is the port. Every idea keeps its on/off switch and opacity slider there too.

> **Recovered 2026-12-08.** This plan, `make-heightmap.js` and `nooro/index.html` (version 8, with the whales)
> were written in the home-PC worktree `claude/jovial-pascal-180444` and never committed. A cloud session rebuilt
> them from that session's record and the page the Founder uploaded. Still only on the home PC: `IDEAS-LAYERS.md`
> and the other `nooro/` notes, plus the archive entry (`Archive/files/nooro.html`). Merge them in at home.
>
> **On the travel laptop (remote setup, until about 2026-12-10):** the same steps work there. Its GPU is stronger
> than the 1050 Ti, so the Low-end settings below can be raised (Lumen and Nanite on) once the first level runs.
> Install to the laptop's own drive, not a USB stick or memory card.
>
> **Laptop, measured 2026-12-09:** RTX 4050 Laptop GPU (6 GB), 16 GB RAM, C: about 830 GB free. The project there
> (`C:\Nooro-UE\Nooro`) has no backup: before the laptop goes back, copy it home (without `Saved`, `Intermediate`
> and `DerivedDataCache`) and add it to the BACKUP routine once it holds real work.

**This PC:** GTX 1050 Ti 4 GB, i5-10400F, 16 GB RAM, C: 549 GB free. Enough for a stylised Nooro, not for
photoreal city scale. So: the *Scalable* preset, Lumen and Nanite off to start, a 1080p target, around 30 fps.
**Nothing goes on H:** (failing, 29 GB free). The project stays out of the git repo: Unreal assets are big
binaries.

## A. Your part, once (about 1–2 hours, mostly download)

1. **Epic Games Launcher.** Install it from epicgames.com and sign in with your Epic account.
2. **The engine.** Launcher → Unreal Engine → Library → **+** → the newest 5.x → Install, to C: (the default
   `C:\Program Files\Epic Games` is fine). In Options:
   - keep *Starter Content* and *Templates and Feature Packs*;
   - untick *Engine Source*, *Editor symbols for debugging* and every target platform except Windows.

   That keeps it to roughly 40–60 GB.
3. **The project.** Launch the engine → Games → **Blank** → **Blueprint** (not C++, so no Visual Studio is
   needed) → Target *Desktop*, Quality Preset **Scalable**, *Starter Content* on, *Raytracing* off.
   Location **`C:\Nooro-UE`**, name **`Nooro`**. Create.
4. **The first open compiles shaders.** This can take 30–60 minutes on this CPU. Let it finish.
5. **Plugins.** Edit → Plugins, then search and enable:
   - **Model Context Protocol**: the server I talk to;
   - **All Toolsets**: the tools it exposes;
   - **Python Editor Script Plugin**.

   Restart the editor when it asks.
   If *Model Context Protocol* is not in the list, note the engine version and tell me. That decides the
   fallback (see Risks).
6. Tell me it's done. If you'd rather leave plugins to me, stop after step 4 and close the editor.

## B. My part, with the project folder (the editor can be closed)

After you confirm the path `C:\Nooro-UE\Nooro\Nooro.uproject`:

- `Nooro.uproject`: make sure `ModelContextProtocol` and `AllToolsets` are enabled in the `Plugins` array.
- `Saved\Config\WindowsEditor\EditorPerProjectUserSettings.ini`: start the MCP server with the editor. Edit it
  only while the editor is **closed** (it rewrites the file on exit). Laptop, UE 5.8, 2026-12-09: a
  `Config\DefaultEditorPerProjectUserSettings.ini` was ignored; this file worked (server answered on port 8000).
  The file already mentions `ModelContextProtocolSettings` in other lines, so check for the exact section header.
  `PythonScriptPlugin` also had to be added to the `.uproject` by hand. Without a restart:
  `ModelContextProtocol.StartServer` in the editor console.
  ```ini
  [/Script/ModelContextProtocolEngine.ModelContextProtocolSettings]
  bAutoStartServer=True
  ```
- `.mcp.json` next to the `.uproject` (or the editor console: `ModelContextProtocol.GenerateClientConfig ClaudeCode`):
  ```json
  { "mcpServers": { "unreal-mcp": { "type": "http", "url": "http://127.0.0.1:8000/mcp" } } }
  ```
- Copy the heightmap into `C:\Nooro-UE\Nooro\Import\`. Make it first with `node nooro/unreal/make-heightmap.js`:
  `nooro-dunes-4033.r16` plus `.json`, 4 km × 4 km at 1 m, the same dunes as the WebGL page.

## C. Connecting

1. Open the project (double-click `Nooro.uproject`). The MCP server starts with it on port 8000.
2. Start a new Claude Code session with **`C:\Nooro-UE\Nooro`** as its folder, so it reads `.mcp.json`.
   Approve the `unreal-mcp` server when asked.
3. The check: I list the toolsets and read the open level. If that answers, we're connected.
   Laptop, 2026-12-09: connected; the MCP server has no free-Python tool, so editor Python runs by typing
   `py "<script>"` into the editor's Cmd box through the SlateInspector toolset (details in `DUNES-BUILD.md`).

## D. First build session: walk and fly the dunes

> **Built 2026-12-09 on the laptop**, all seven steps: see `DUNES-BUILD.md` (what exists, how it was driven, the
> rebuild scripts in `build/`, and the frame-rate finding: the laptop's integrated GPU has no driver, which caps the
> editor at ~4 fps).

1. Save. Make a new empty level, `Nooro_Dunes`.
2. **Landscape** from `nooro-dunes-4033.r16`, with the Scale and Location given in its `.json`.
   - Z scale 100, so the heights are kept to 7.8 mm.
   - Axes: UE X = −z, UE Y = x (forward stays forward).
3. **Sand material:**
   - pale sand mixed with grey-blue;
   - ripples worked out from a formula in the material (no textures to download);
   - silver glints that catch the light.
4. **The low sun**, at the WebGL page's angle (its light vector L = (−.3289, .0940, −.9397)): a Directional
   Light about 5.4° above the horizon, ahead and to the left of the walk. Rotation pitch −5.4°, yaw ≈ 160.7°.
5. **Sky and air.** Sky Atmosphere, Sky Light and Exponential Height Fog, tuned to the dusk palette
   (night blue above, coral at the horizon).
6. **The traveller.** A camera that drifts along the walking path (`walk_ueXY_m` in the `.json` becomes a
   spline), with free flight on a key, Superman-style.
7. **The Ideas panel, started.** A Material Parameter Collection `NooroIdeas`, one switch and one opacity per
   idea, and a UMG panel that sets them.

Then, one session each, roughly:

| Phase | What | Notes |
|-------|------|-------|
| P2 | Access Point pillars, clusters, reaching arms | the hardest: shapes built from code, scattered with PCG |
| P3 | wisps, mind-weather storms, gravity knots | particle effects (Niagara) |
| P3b | chroma sand and strands (v9: drift, ascension, fulgurite, sandfall) | Niagara GPU particles with per-grain target positions; strands as a Niagara ribbon or spline mesh driven by the same root/tip/whip controls as `strand()` in `index.html`; see `nooro/CHROMA-SCENES-AND-GHOSTS.md` |
| P3c | chroma scenes and ghosts (planned) | scenes as data (primitives + keyframes); ghosts as a simple skeletal mesh dissolved into Niagara grains |
| P3d | climate: the glass cold (v10), the ice and the tempest (v11) | the climate fields in a Material Parameter Collection; the ground's state (rigid, glassy, cracked) in a render target that the landscape material and Niagara both read; the glass layers as a parallax/refraction loop in the landscape material, as `deepGlass()` in `index.html`; the ice as landscape layers plus PCG-placed block meshes; the tempest ocean as a Water plugin body or a displaced plane with Gerstner waves, its height also driving the camera; see `nooro/ECOLOGY.md` part 5 |
| P4 | whales and whale-fall | a whale model from Fab, plus my script material; the ribs built from code |
| P5 | the Fifth, the Unwatched Field, time eddies, the dream | post-process, plus logic that tracks where you look |
| P6 | underfoot finds, daydreams, the Journal | text and splines in the sand; switching material looks |
| P7 | the city in RAM (qntm), laid over Epic's City Sample | task in `RAM-CITY.md`; needs a strong machine (64 GB RAM) |
| P8 | the creation engine: casting by gesture, combinatory creation | direction in `nooro/CREATION-ENGINE.md`; the "will" session comes first |

## Low-end settings (set through the editor once connected)

- Global Illumination: **none or Screen Space** (no Lumen).
- Reflections: Screen Space.
- Shadows: regular shadow maps (not Virtual Shadow Maps).
- Nanite: off to begin with.
- Anti-aliasing: TAA.
- Editor scalability: Medium.

Raise any of these only if the frame rate allows.

## Risks

- **The MCP plugin depends on the engine version** and may still be marked experimental. If your version lacks
  it, there are two fallbacks:
  - Unreal's own Python scripting through its remote-execution option: fewer tools, but it still works.
  - A third-party Unreal MCP server from GitHub: I would read it in full before you run it.
- **4 GB of VRAM** means modest textures, few translucent layers, and particle counts kept low.
- **Waiting on compiles.** Every new material compiles its shaders, so expect pauses.
- **Backups.** The project is not in git. Once it holds real work, add `C:\Nooro-UE\Nooro` (without
  `Saved`, `Intermediate` and `DerivedDataCache`) to the BACKUP work-folder list.
