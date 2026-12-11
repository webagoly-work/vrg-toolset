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
| P1b | the land as a cellular automaton, and Werner dunes under the Landscape | **E1, E2** below (2026-12-10) |
| P3b | chroma sand and strands (v9: drift, ascension, fulgurite, sandfall) | Niagara GPU particles with per-grain target positions; strands as a Niagara ribbon or spline mesh driven by the same root/tip/whip controls as `strand()` in `index.html`; see `nooro/CHROMA-SCENES-AND-GHOSTS.md`. The water-like phase: **E3** below |
| P3c | chroma scenes and ghosts (planned) | scenes as data (primitives + keyframes); ghosts as a simple skeletal mesh dissolved into Niagara grains |
| P4 | whales and whale-fall | a whale model from Fab, plus my script material; the ribs built from code |
| P5 | the Fifth, the Unwatched Field, time eddies, the dream | post-process, plus logic that tracks where you look |
| P6 | underfoot finds, daydreams, the Journal | text and splines in the sand; switching material looks |
| P7 | the city in RAM (qntm), laid over Epic's City Sample | task in `RAM-CITY.md`; needs a strong machine (64 GB RAM) |
| P8 | the creation engine: casting by gesture, combinatory creation | direction in `nooro/CREATION-ENGINE.md`; the "will" session comes first. The port of stage 1 (recogniser, words, generator reading the same JSON): **E4** below |

## E. Porting the night of 2026-12-10 (plan only)

Written on the night of 2026-12-10 (nooro-night, part unreal-plan), without opening the editor. That night's parts
built four things in the WebGL sketchbook and in plain modules; each gets a phase here. Nothing below is built in
Unreal yet, and no open question in the Nooro files is settled by this plan: where a phase needs a choice, it names
the choice and keeps it open.

**The machines, as they stand.**

- **Travel laptop:** RTX 4050 Laptop GPU (6 GB), 16 GB RAM, UE 5.8.4, project `C:\Nooro-UE\Nooro` (no backup yet).
  Its integrated GPU still has **no driver** (Windows shows *Microsoft Basic Display Adapter*), which caps the editor
  at about **4 fps** whatever is drawn (`DUNES-BUILD.md`, *Frame rate*). Until that is fixed, shown fps says
  nothing about these phases: compare the **GPU ms** that `build/fps.py` reads from the FPS chart (25 ms for the dunes
  at the low preset), and run `stat GPU` for the cost of one Niagara system.
- **Home PC:** GTX 1050 Ti (4 GB). Every phase below has a size that fits it: 512 × 512 cells, 14 000 grains.
- **The project is a Blueprint project:** there is no C++ module and no Visual Studio. E1, E2 and E3 need none.
  C++ would help in E4 and is needed for the later MLS-MPM. Adding it means installing Visual Studio 2022 with the
  C++ game workload and adding a first C++ class, which turns the project into a mixed one. That is the Founder's
  call (night question 8); until then, everything stays in Blueprint, Niagara and editor Python.

**What tonight built (the sources).**

| Part | In the repo | What the port reads |
|------|-------------|---------------------|
| land CA | `nooro/land/` (`rules.js`, page, tests; README) | the rules and the integer thresholds of `derive()`; the same seed gives the same field |
| chroma water | `nooro/index.html` (`LIQ`, `vsChroma`), the rule in `nooro/CHROMA-SCENES-AND-GHOSTS.md` | the four liquid marks per event, the front, the waves, the colour |
| creation stage 1 | `nooro/creation/` (`gesture.js`, `words.js`, `generator.js` + `gestures.json`, `lexicon.json`, `results.json`) | the same JSON files, unchanged |
| ghost vocabulary | `nooro/creation/ghost-gestures.json` (a stub) | the five `teaches` entries, through the same `addGesture` path |

### E1. The land CA in Niagara (one simulation, another renderer)

The land of `nooro/land/` (Werner slabs and angle of repose on a 512 × 512 torus) running on the GPU inside Unreal.

1. **Niagara Grid2D, not a compute shader, first.** A Niagara system `NS_NooroLand` with a Grid2D Collection of
   512 × 512 cells and simulation stages:
   - one *Wind* stage (the parallel gather of `rules.js`: each cell takes the carry of the one cell a hop upwind,
     then the lee-shadow test over 12 upwind cells, then drop/lift);
   - eight *Topple* stages, the pair sub-passes (4 directions × 2 phases), run twice per step (`cycles`).

   Each stage reads one grid and writes another (two collections, ping-pong): reading neighbours in the grid a stage
   is writing races. The pair partition makes each topple sub-pass race-free in the same way as in WebGL.
2. **The same numbers.** One cell holds `bedrock`, `sand`, `carry` (slabs). If Grid2D in 5.8 offers no integer
   attributes, floats are exact for whole numbers up to 2²⁴, far above any cell's slab count. The random choices use
   the same `lowbias32` hash of `(seed, step, cell, purpose)` in a Custom HLSL node with `uint` arithmetic, copied
   from the GLSL in `rules.js` (our own code). The thresholds come from `derive()`, computed once and passed as User
   parameters. Then **GPU = CPU cell for cell**, as `nooro/land/verify.js` proves for WebGL. Check it the same way:
   - a small Node script writes the CPU field after N steps for a seed and controls;
   - editor Python reads the grid back (through a render target) after the same N steps;
   - they must match, or the step count where they part is the bug.
3. **What it feeds.** The grid writes its height, `(bedrock + sand) × slab`, into a render target. How the Landscape
   reads the layers is **open** (`nooro/land/README.md`, *Open*; the CA note, section 3: "one simulation, three
   renderers"). The candidates, none chosen:
   - **bake:** read the field back, write an `.r16` (E2), reimport the Landscape between sessions. Collision and the
     walk stay right. Nothing moves in play.
   - **live, beside the Landscape:** a second surface for the "simple" Nooro, a grid mesh, or the Virtual Heightfield
     Mesh plugin (check that 5.8 still ships it), whose material displaces by the render target (World Position
     Offset). It moves, but its collision does not: the traveller still walks the baked Landscape.
   - **live, on the Landscape:** runtime Landscape edits, the costliest. Only if the other two fall short.
4. **The stubs** (chroma, moisture, attention, ash, life) stay stubs: each will be one more attribute and one more
   stage. The first of them takes the free `reserved` channel, as in WebGL.
5. **Cost.** Per step, 512² cells × 17 passes is small for either GPU. A 1 m grid over the whole 4 km Landscape
   (4096²) is 64 times more and needs two grids of about 200 MB each (three float channels): keep that for the
   laptop, and only if E2's 8 m cells look too coarse.
6. **The compute-shader route, later:** a Global Shader through RDG in a C++ plugin gives real integer textures and
   full control of passes. It needs the C++ decision above. Take it only if Grid2D cannot match the CPU or is too
   slow.

Done when: `NS_NooroLand` runs in the level at the `nooro/land` defaults, the readback equals the CPU field at step
300 for seed 1, the sand total never changes, and `stat GPU` shows its cost.

### E2. The heightmap from Werner's model instead of `dunes0`

`make-heightmap.js` draws the dunes with the hand-written `dunes0` formula, kept in step with `index.html`. The CA
note (section 2.2) proposes a grown field instead. The model has no units of its own: a slab is 0.1 cell. So one
512 × 512 grid at **8 m per cell** spans the whole 4 km Landscape (4096 m), with 0.8 m slabs.

**Measured tonight** with `rules.js` on the laptop CPU in Node (a scratch script outside the repo; seed 1, supply 12,
wind 0°, hop 5):

| Steps | Time | Height (bedrock + sand), slabs | At 8 m per cell | Sand total |
|------:|-----:|-------------------------------:|----------------:|-----------:|
| 100 | 3 s | 9 to 60 | 7 to 48 m | 2 807 172 |
| 500 | 16 s | 7 to 67 | 6 to 54 m | 2 807 172 |
| 1000 | 33 s | 8 to 77 | 6 to 62 m | 2 807 172 |
| 2000 | 65 s | 8 to 96 | 6 to 77 m | 2 807 172 |

`dunes0` spans −10 to 35 m. `supply` sets the overall height and `steps` how far the dunes have grown, so the two
can be matched.

The plan, for a later session (it changes no file tonight):

1. `make-heightmap.js --werner [seed] [steps] [supply] [windDeg]`: run `rules.js` on the CPU, then upsample 512 →
   4033 (bicubic). The torus wraps, so the field tiles and the Landscape's edges match, and 8 m cells upsample with no
   seam. Write the same `.r16` and the same `.json` (scale, location, `width`/`height`/`bpp`, which the 5.8 importer
   needs), adding the CA's seed, controls and step count so the file can be made again. `dunes0` stays the default
   until the Founder picks.
2. **Axes, once.** The CA map has x east and y down, and its wind is in degrees clockwise from east. Map x → UE Y and
   map y → UE X (forward), and give the wind as a UE yaw in the `.json`. A test: a single heap moves downwind in UE
   axes.
3. **Below 8 m:** the ripples of `M_NooroSand` (already built) carry the detail. Nothing new is needed.
4. **The walk.** `walk_ueXY_m` is the `pathX` curve, which does not depend on `dunes0`. `step4c_traveller.py` already
   traces it to the ground, so the traveller walks the new surface unchanged.
5. **Tests:** the same seed gives the same file (hash), the sand total holds, the edges wrap, and the heights stay
   within the range of the Z scale (±256 m at Z scale 100).
6. **Open:** whether the realm (`index.html`) follows: it would need the field inline or grown at load (`rules.js`
   is small). Until then, the page and Unreal show different dunes, and the comment in `make-heightmap.js` ("keep
   the two in step") applies only to `dunes0`.

Done when: a Werner `.r16` imports through the same hand-driven step of `DUNES-BUILD.md` (rebuild order 1),
`step2_env.py` places it, and the walk runs.

### E3. Chroma sand's water-like phase (Niagara now, MLS-MPM later)

It builds on P3b (grains as Niagara GPU particles with per-grain targets). The rule is the eight points of
`CHROMA-SCENES-AND-GHOSTS.md`, *Chroma water*; in Niagara:

1. **The liquid level per event** is the four marks of `LIQ` (it starts to melt, it is fully liquid, it starts to
   settle, it is grain again), read as a curve over the event's normalised age, for Drift, Ascension, Fulgurite,
   Sandfall and the sand sea (O). Today the marks live only in `index.html`. Proposal (open): move them to one small
   JSON (`{ format: "nooro-chroma-liquid", version: 1 }`) that the page and Unreal both read.
2. **The front:** a grain's own level is the event's level, shifted back by how far downwind of the centre it lies.
   This is a few lines in a Scratch Pad module.
3. **One sheet:** three Gerstner waves running downwind (Tessendorf 2001) and a divergence-free curl-noise swirl
   (Bridson et al. 2007), as one displacement field that every grain samples. Each grain's own jitter fades to 15%
   while it is water. Write it as our own Scratch Pad module: Niagara's stock *Curl Noise Force* is a force, not the
   shared displacement the rule asks for.
4. **Oil-on-water colour:** in the sprite material, a slowly drifting thin-film thickness field gives the colour
   while the grain is liquid; back in grain phase each grain has its own colour (silver at rest).
5. **What stays grain:** strands, the glass tube and the ring are separate emitters with no liquid module.
6. **Mass is conserved:** the grain emitter bursts its count once and never spawns or kills during an event. Check it
   with the Niagara debugger's particle count before, during and after the sand sea.
7. **Reduced motion:** Unreal has no `prefers-reduced-motion`. Make it a switch in the Ideas panel / settings: 5 000
   grains instead of 14 000, waves at 30% strength and 40% speed. The change of phase and the colour stay.
8. **Cost:** 14 000 sprites are small for both GPUs. Watch the translucent overdraw where the sheet folds (4 GB on the
   home PC).

**Later, MLS-MPM** (Hu et al. 2018; sand by Drucker–Prager plasticity, Klár et al. 2016): one solver in which the
grain keeps its identity while the material law slides from granular to liquid by the same liquid level. In order:

- a Taichi experiment on the PC first (the CA note, section 6, step 3);
- then a port.

The particle-to-grid scatter needs atomic adds, usually on fixed-point integers. Niagara Grid3D may not offer them,
so expect a compute shader in a C++ plugin (the C++ decision again). Start the budget at a 64³ grid and about 100 000
particles on the laptop, less on the 1050 Ti. Read the MIT/BSD MPM sources listed in the CA note (5.3); copy no
code.

Done when (Niagara stage): the sand sea (O) melts, swells, re-forms as a ring, lies flat and is sand again with the
particle count unchanged, and the reduced-motion switch works.

### E4. The gesture recogniser and the generator, reading the same JSON

Stage 1 of the creation engine (`nooro/creation/README.md`) is three small modules and three data files. The port
reads **the same files**: `gestures.json` (`nooro-gestures` v1), `lexicon.json` (`nooro-lexicon` v1), `results.json`
(`nooro-results` v1) and, once it is more than a stub, `ghost-gestures.json` (`nooro-ghost-gestures` v1, through
`addGesture`). The kept finds are `nooro-creations` v1 (the Journal; a save game holds that JSON as text).

1. **The files stay in the repo.** A copy step (like `nooro/creation/inline.js` for the page) copies them into
   `Content/Nooro/Data/`, and a check says whether the copy is byte-identical. Package them as non-asset files
   (*Additional Non-Asset Directories to Package*). The reader refuses a `format` it does not know (`CLAUDE.md`,
   *File formats*).
2. **Order:** the generator first, then words, then the recogniser.
   - The generator takes tokens (`{ gesture, dir, sense, firm, pace }`), which is also what a controller or a
     teaching ghost gives.
   - Words come next (`words.js`: endings, tags, the faint unknown word).
   - The recogniser last: strokes from mouse, touch or a motion controller, projected onto a plane facing the
     traveller.
3. **Same seed on both engines.** The README promises that from the tokens on, the hash uses only `+ − × ÷` and
   `sqrt` in a fixed loop order. The port must keep that:
   - doubles (Blueprint's *float* is double since UE 5);
   - true unsigned 32-bit `imul`, `xor` and `>>>` (the `mix` and FNV hashes);
   - FNV over UTF-16 code units, as `charCodeAt` reads them (TCHAR on Windows is UTF-16).

   Blueprint integers are signed and have no `>>>`, so the hashes need care there; in C++ they are one line each.
   **Recommendation:** C++ for `mix`, `fnv` and SimHash once C++ is allowed. Until then, a Blueprint function library
   that does them on Integer64 with masks.
4. **The recogniser ($P, 32 points per cloud):** 273 template clouds with the base set, 433 once the ghosts teach
   their five.
   - A cast is one greedy match per cloud (32² point pairs, a few times over): small in C++, slower in Blueprint but
     still a one-off on release.
   - `atan2` and `hypot` may round differently from V8, so a stroke right on a threshold may read differently. Kept
     finds do not depend on that: the key is built from tokens.
5. **Proof, by fixtures** (made the same night): `node nooro/unreal/make-fixtures.js` writes
   `nooro/unreal/creation-fixtures.json` (`{ format: "nooro-creation-fixtures", version: 1 }`) from the real
   modules, and `--check` exits 1 when the file no longer matches what they answer. It covers 16 casts, 12 words and
   7 strokes, and holds the SHA-256 of each source file. It records:
   - token casts → `key`, `seed` (hex) and every result slot. For example
     `[{gesture:'spiral',dir:'-',sense:'cw',firm:'firm',pace:'slow'},{words:'slow river'}]` →
     key `s:spiral.-.cw.firm.slow;w:river,slow`, seed `c46c4090730e10a7`, dome / rays / pair / vast / lifting /
     scatter / one-hue;
   - words → meaning vectors;
   - the strokes of `gestures.json` → names and kinds.

   An Automation test in the project (the MCP server lists an AutomationTest toolset) checks the port against that
   file. Seeds must match exactly; recognition may differ only on threshold cases.
6. **What a result does** stays as `CREATION-ENGINE.md` says: the forming order through Niagara (E3's swirl is its
   first stage), the arrangement through PCG, and the close miss forming partway and falling. The input is open (the
   "will" session comes first), and so are the key and the name of Cast in Unreal.

Done when: the fixtures pass in the project, and a cast drawn in play forms in Niagara.

### Order and what comes first

1. Fix the laptop's display driver and measure again (`DUNES-BUILD.md`, *Next*). Copy the project home before the
   laptop goes back.
2. E2 needs no editor until the import and is the cheapest visible change. E1 follows (it can show the same field
   growing). E3 waits for P3b's grains. E4's generator and fixtures can start at any time.
3. The C++ decision (night question 8) gates E1's compute-shader route, E3's MLS-MPM and the comfortable path in
   E4. Nothing before them needs it.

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
