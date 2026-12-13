# Live terminal / editor effects: what exists, what to borrow

> Scouted 2026-12-10 for the living console and the living prompt (`tools/living`), from READMEs and the GitHub API;
> nothing installed or run. Notes from the session that asked for it:
> - Idea 3 (diff-only output) is already in: `living.js` writes only the cells that changed since the last frame.
> - The PS 5.1 timer worry (idea 8) is answered: `vrg-prompt.ps1` lets sparks fade between keystrokes on PSReadLine's
>   `PowerShell.OnIdle` event (about 3 a second), checked in a real console.
> - In since: ideas 1, 5 and 4 (limits, Gource feed, spring; 2026-12-10, d682783d), then 2, 4 and 7 (2026-12-11):
>   idea 2 = `vrgfx` effect `undo`: Ctrl+z / Ctrl+y / Ctrl+v (PSReadLine 2.0 has Undo, Redo, Paste) make the text that
>   comes back rise out of dust, and an undo that takes text off the end falls to dust; idea 4 = switch `r` (hullámok), a
>   ring from every event over the finished picture, sized by the event, stopped by the sea; idea 7 = `living.js --record`
>   / `--play` (START C > R, C > V), format `vrg-living-rec` v1, .gz compressed, in `<Full>\night\living`. The recording also
>   keeps the phone stream (map, events, clock, outline), so `--play --serve` replays it on the phone too (START C > T), and
>   while it plays every terminal's status band shows the replay instead of its own session (strip.js, replay-now.json).
> - In since (2026-12-13, LIVING-CODE devline Amber, branch `dn/amber`): idea 4 in full = one effect pass in `core.js`
>   (`f.play` / `f.frame`) with spatial patterns radial, wave, spiral and diagonal and par / seq / delay lists (switch e;
>   the ripples run on it); the honourable mentions combo counter (switch m, and `vrgfx` effect `combo` on the prompt),
>   completion events that chain effects (`f.onFxDone`, a spec's `then`), and the text-as-seed idea from
>   cellular-automaton.nvim (`tools/living/seed.js`, switch k) with the braille / block / text triple (key g).
> - Rule for every idea here: ideas and techniques only, our own code (smear-cursor.nvim is GPL-3.0, drawille AGPL-3.0).

Read 2026-12-10. No code installed or run. Licence, "last push" and stars come from the GitHub REST API (`api.github.com/repos/<owner>/<repo>`, read 2026-12-10) unless a different link is given. READMEs were read with WebFetch or raw.githubusercontent.com. "Platform" is what a page states; "not stated" means I did not find it. Inference is marked **(my reading)**. The API rate limit ran out partway, so some repos have no API data and are marked UNVERIFIED.

Project-index query (`vrg-ctx q`) returned "No index yet", so nothing was checked against the repo's own notes.

## 0. Prompt-injection note
No page I read contained instructions aimed at an agent.

---

## 1. Shell / line-editor input effects

### rsille spark (the reference)
- Repo: https://github.com/nidhoggfgg/rsille, MIT, last push 2026-12-09, 105 stars (API).
- Spark README: https://github.com/nidhoggfgg/rsille/blob/main/packages/rsille-playground/spark/README.md. The path in the brief (`packages/spark`) is wrong; it lives in `packages/rsille-playground/spark`. The engine is `packages/rsille-overlay`: https://github.com/nidhoggfgg/rsille/blob/main/packages/rsille-overlay/README.md
- Platform: playground table says spark works in "Any terminal". The `curl | sh` one-liner is stated for macOS/Linux bash/fish/zsh. A Windows `rsille.exe` download exists in the playground README. Whether spark's shell events work in PowerShell is **not confirmed**. The overlay README says "Other shells work in a session but report no events", and events come only from bash, fish and zsh hooks.
- What it does: about 30 named effects grouped by shell action. Type: scope, ember, fountain, relay. Arrow: chevron. Home/End and word jump: comet, shadow, grapple, portals, lightcycle, comic-panels. Tab: overprint, hard-drop, flipboard, zipper, inkbrush, terrain-scan. Backspace: vortex, chomp. Delete: shatter. Ctrl+W: slash, swallow, gravity-well, rollup, each paired with an inverse on yank/paste (rejoin, release, gravity-return, unroll). Space: ripples, seismic. History up/down: tape-seek, etching, hard-cut. Some on by default. A picker (`rsille spark config`) saves overrides in `spark.toml`; unknown or new effect names fall back to defaults and are preserved on save.
- Technique (overlay README): the shell runs inside a PTY and its output passes through unchanged. The overlay draws only between output batches, at points where no escape sequence, image upload or synchronized update is open. Before the next output that could disturb it, it hides itself and "the covered text is put back" (the overlay keeps its own copy of the screen; `cx.erase(area)`). Events are `Prompt`, `Edit(line)` (zsh only), `Exec(line)`, `Done(status)`, `Read`. It clears the screen at start and on resize because it cannot read earlier content.
- Borrow: the effects are paired by inverse (cut word then yank puts it back). Our dust-on-delete has no "undo" counterpart; an undelete or paste could play the dust in reverse. The default-on / default-off split is also worth copying, with a few safe effects on and the showy ones off.

### Other shell-side tools
- zsh-autosuggestions: https://github.com/zsh-users/zsh-autosuggestions, MIT, last push 2025-06-24. Not an animation. Technique: it draws grey "ghost" text after the cursor via ZLE `POSTDISPLAY` / `region_highlight`, so the buffer is not altered. **(my reading)** Same idea as a PSReadLine-side ghost that never enters the edit buffer.
- ble.sh (Bash line editor): https://github.com/akinomyoga/ble.sh, BSD-3-Clause, last push 2026-10-31. A full replacement line editor with syntax highlight and hooks. Not an effects tool; I did not read its internals. Useful only as a model for hook structure in bash.
- PSReadLine: https://github.com/PowerShell/PSReadLine, BSD-2-Clause, last push 2026-10-19 (API). Our living prompt already uses it. The repo is current, but I did not check whether 2.0 differs from newer versions for `PredictionSource` / `ListView`. **Not verified.**
- Clink (cmd.exe line editor): https://github.com/chrisant996/clink, GPL-3.0, last push 2026-12-10 (API). Lua scripting, runs on Windows only. Not read in detail. The Lua API has hooks such as `clink.onbeginedit`, but I did not verify exact names. It would be the only route for a cmd.exe version of the living prompt.
- nushell: reedline https://github.com/nushell/reedline, MIT, last push 2026-12-09. A line-editor library. No animation features found. Not read beyond the API record.
- zsh/fish/nushell animated-typing plugins other than spark: I searched and found none. **Not found, not proven absent.**

---

## 2. Editor cursor and text animations

### smear-cursor.nvim
- https://github.com/sphamba/smear-cursor.nvim, **GPL-3.0** (read only; do not copy), last push 2026-10-04, 2095 stars.
- Neovim >= 0.10.2. Windows not mentioned on the page.
- What it does: a Neovide-style smear behind the cursor in a plain terminal, plus optional particles.
- Technique (README, read via raw): `time_interval = 7` ms frame step; spring/damping options (`stiffness`, `trailing_stiffness`, `damping`, `distance_stop_animating`); particles with `particles_per_second = 500`, `particle_max_lifetime = 800`, `particle_gravity = -50`, `particle_damping = 0.15`, `particle_velocity_from_cursor = 0.5`. Option `legacy_computing_symbols_support` uses block symbols to make smears less blocky; the README names Cascadia Code as one font that has them. Braille is not stated.
- Borrow: a spring-damper per corner of the cursor cell instead of a linear fade, with a "stop animating when closer than N cells" threshold. This fits the Home/End and word-jump trail. Particle birth rate proportional to cursor travel length (`particles_per_length`) would make long jumps richer.

### cellular-automaton.nvim
- https://github.com/Eandrju/cellular-automaton.nvim, MIT, last push 2025-01-31, 2109 stars.
- Windows: not stated.
- It runs `make_it_rain` or `game_of_life` on the current buffer's text. Each cell holds `char` and `hl_group`; an animation is an `update(grid)` function; custom ones come from `register_animation`.
- Borrow: "the text itself is the initial state" of the automaton. For the living console's file outline panel, the glowing function's characters could seed automaton cells.

### mini.animate
- https://github.com/echasnovski/mini.animate, MIT, last push 2026-11-20, 280 stars. Windows: only a long-path warning on install.
- Animates cursor movement, scroll (as a series of subscrolls), window resize, window open/close (floating window with `winblend` 80 to 100 over steps). Default duration 250 ms, linear timing. Asynchronous, non-blocking, each animation emits an event when done. Documented caveat: scroll and resize animations change the real editor state, so they collide with mappings that move and then recenter.
- Borrow: the "each animation is a generator of steps plus a timing function" split. It also fires a completion event, which could drive chained effects. The caveat is a warning for us: an effect that changes real state, not just overlay, will fight the user's input.

### Neovide cursor VFX
- https://github.com/neovide/neovide, MIT, last push 2026-12-07, 15331 stars. Modes (railgun, torpedo, pixiedust, sonicboom, ripple, wireframe) are listed at https://neovide.dev/features.html. The page gives names only. It is a GUI client, so not a direct model for a terminal.
- Spin-offs confirm the technique carries to shaders: https://github.com/sahaj-b/ghostty-cursor-shaders (MIT, last push 2026-10-03, 1246 stars) ports "Cursor Warp, Sweep, Tail" trails and "Sonic Boom, Ripple, Rectangle Boom" pulses as GLSL for Ghostty, with Kitty getting trails only (needs kitty 0.49+). Pulses trigger on cursor-mode change (block to line).
- Borrow: trigger an effect on a mode change, not only on motion. For the prompt, "overwrite vs insert" has no equivalent in PSReadLine, but "vi mode" does, if the user ever turns it on.
- Kitty itself has a built-in trail: https://sw.kovidgoyal.net/kitty/conf/ (read 2026-12-10, first 100k of 233k characters). `cursor_trail` is a delay in ms; only a cursor that rested longer than that gets a trail. `cursor_trail_decay` default `0.1 0.4` s; `cursor_trail_start_threshold` default 2 cells. It also lists shader names cursor-trail-blaze, -motion-blur, -railgun, -torpedo, -pixiedust under `custom_shaders` (as the page puts it; I did not verify these ship with kitty). Kitty: GPL-3.0, last push 2026-12-10 (API).
- Borrow: the **start threshold** and **rest-time gate** are cheap anti-noise rules. A trail only for jumps of at least 2 cells and only from a cursor that has rested briefly.

### VS Code and Atom "power mode"
- https://github.com/hoovercj/vscode-power-mode, MIT, last push 2024-08-01, 1236 stars. Original Atom package https://github.com/JoelBesada/activate-power-mode, MIT, last push 2019-05-24.
- Technique (README): VS Code exposes no DOM, so effects are GIFs placed with TextEditorDecorations plus CSS on ranges. Options include `maxExplosions`, `explosionFrequency` (keystrokes between explosions), `explosionOrder` (sequential, random, fixed) and a status-bar combo counter and timer. Known limits: cursor does not follow screen shake; edge cases on first and last line.
- Borrow: a **combo counter** (a streak that decays) and an **explosion cap and frequency** per N keystrokes. The cap is the thing that stops an effect swamping the line. For the living prompt, a `maxConcurrent` and `everyNth` switch is a small addition.

### Emacs, others
- Emacs "power mode" / `animate.el`: not looked up in detail. **Not verified.** Other Neovim plugins I know by name but did not verify in this pass (API rate limit): drop.nvim (folke; API read: Apache-2.0, last push 2025-10-28, falling leaves/snow on the dashboard), cord.nvim (Apache-2.0, last push 2026-08-16, editor activity to Discord, not an effect), and neoscroll, SmoothCursor, beacon, zone, duck, pets. **UNVERIFIED, no READMEs read.**

---

## 3. Text-effect engines and libraries

### terminaltexteffects (TTE)
- https://github.com/ChrisBuilds/terminaltexteffects, MIT, last push 2026-12-01, 4333 stars. Latest release stated in README: 0.15.0; main heads to 0.16.0.
- Windows: not stated outright. The README says core has no third-party dependencies, Python >= 3.9.2 on main, standard ANSI. It mentions PowerShell in the completion section, so Windows use is likely **(my reading)**.
- Each effect is an iterator that yields one frame string. Characters move along Paths with Waypoints, easing and Bezier curves; Scenes change symbol and colour; layers; events fire on Path/Scene state changes. `terminal_output()` sets up the terminal, cursor positioning and frame rate. Can record and replay effects.
- Borrow: **record and replay**. A captured frame list of a night run could be replayed in the status band or at the next session start. The Path/Waypoint + easing model is also a clean spec for the comet and the dust fall.

### tachyonfx (ratatui)
- https://github.com/junkdog/tachyonfx, MIT, last push 2026-12-06, 1333 stars. Rust, for ratatui apps, WebAssembly and no_std also supported (README).
- Effects are created once and applied to the rendered frame buffer after widgets draw. 50+ effects (fade, HSL shift, dissolve, coalesce, slide, explode). Combinators: parallel, sequence, repeat, ping-pong, delay. **Spatial patterns** (radial, diagonal, spiral, checkerboard, wave) decide *when* each cell starts. Cell filters target a region or cells matching a predicate. A string DSL compiles effects at runtime.
- Borrow: the two ideas that fit: (1) **post-process pass over the finished cell buffer** (our automaton draws, then a list of effects mutates cells, then flush); (2) a **spatial delay pattern** so that a dissolve starts at the cursor and spreads outward, or a pulse spreads radially from a commit's island.

### drawille and braille canvases
- https://github.com/asciimoo/drawille, **AGPL-3.0** (read only, do not copy), last push 2024-11-13, 3259 stars. Python; ports to other languages are linked. API: `Canvas().set(x, y)`, `frame()`, plus a `Turtle`. The page does not explain the dot mapping. The braille block is U+2800 plus an 8-bit mask for the 2x4 dots (general Unicode knowledge, not from that page).
- Borrow: nothing needed; you already draw braille. One idea: each braille cell can carry only one foreground colour, so mixing colours inside a cell is a known compromise; rsille's README shows "colored Braille characters" (https://github.com/nidhoggfgg/rsille) as an example, but I did not read how it picks the colour.

### notcurses
- https://github.com/dankamongmen/notcurses, Apache-2.0 per README (API says NOASSERTION), last push 2026-12-08, 4793 stars. C library.
- Windows: yes (Windows 10+ listed); README warns output looks poor in Windows Terminal unless UTF-8 is enabled system-wide and suitable fonts are used; Cygwin/MSYS2 need ConPTY.
- Stacked planes (movable, transparent), rendered mode tracks what is on screen and emits only what changed, blitters from quadrant to sextant (3x2) and octant (4x2) plus bitmap via Sixel/Kitty.
- Borrow: **diff the previous frame against the next and emit only changed cells**. Check that the Node side does this; a full redraw per frame is what makes terminals flicker. Planes with z-order map to our layers (islands, walkers, trails, captions).

### chafa
- https://github.com/hpjansson/chafa, LGPL-3.0, last push 2026-11-15, 5460 stars. Image-to-terminal converter with many symbol sets and Sixel/Kitty output. I read only the API record. **Not read further.**

### asciimatics
- https://github.com/peterbrittain/asciimatics, Apache-2.0, last push 2026-11-29, 4315 stars. Windows 7/8/10 listed as working (needs pywin32 if not via pip). Python.
- `Screen` for low-level output; `Scene` of `Effects` (Cycle, Stars) played with `screen.play()`; also widgets, FigletText, image-to-ASCII.
- Borrow: Scene/Effect separation, "scene is a list of effects with a duration". Low value beyond what you have.

### Others named but not read
- Ratatui https://github.com/ratatui/ratatui (MIT, active), Bubble Tea https://github.com/charmbracelet/bubbletea (MIT, active), Harmonica spring physics https://github.com/charmbracelet/harmonica (MIT, last push 2026-08-13). Only API records read. Harmonica is a small spring-damper library; the maths is the same as smear-cursor's spring, and it could be re-implemented in a few lines.

---

## 4. Terminal-level visuals

- Windows Terminal: https://learn.microsoft.com/en-us/windows/terminal/customize-settings/profile-appearance (page `updated_at` 2025-08-21, read 2026-12-10). `experimental.retroTerminalEffect` (scanlines, blurry edges) and `experimental.pixelShaderPath` (an `.hlsl` file; overrides retro) are both marked "experimental ... continued existence is not guaranteed". `experimental.pixelShaderImagePath` loads an image into register `t1`. From 1.24 the paths may sit next to `settings.json`. Shader samples: https://github.com/microsoft/terminal/blob/main/samples/PixelShaders/README.md (linked from that page; I did not read it). Terminal repo: MIT, active (last push 2026-12-10).
  - Not verified: which renderer is required, and whether a shader gets a time uniform. Check the samples README before relying on it.
  - Borrow: a whole-window effect (a slow vignette or scanline pulse) tied to a status value, set by us writing `settings.json`. It would be global, not per event, and the setting may disappear.
- cool-retro-term: https://github.com/Swordfish90/cool-retro-term, licence not stated on the page (GPL files in the repo; API gives none), last push 2026-05-31, 26620 stars. Page says Linux and macOS, Qt6. Not usable on Windows. Nothing to borrow beyond the look.
- Ghostty: https://github.com/ghostty-org/ghostty, MIT, last push 2026-12-10, 65120 stars. Supports `custom-shader` GLSL (via the shader repo above). Platforms not checked on the page; I did not verify a Windows build. Not available to you.
- Kitty graphics protocol and Sixel: rsille's overlay uses Kitty or Sixel images for graphics (README table), and its playground says Windows Terminal 1.22+ has built-in Sixel (https://github.com/nidhoggfgg/rsille/blob/main/packages/rsille-playground/README.md). Kitty graphics in Windows Terminal: **not verified**. Borrow: the text-only default plus optional Sixel upgrade for the code map is a path to smoother, sub-cell art, with braille as the fallback. Windows Terminal 1.22+ Sixel is a claim from rsille's README, not from Microsoft's docs.

---

## 5. Visualising development activity

- Gource: https://github.com/acaudwell/Gource, GPL-3.0, last push 2026-03-06, 13230 stars. OpenGL; Windows not stated on the page I read. Repo history as a growing tree; authors fly to files. Reads a **custom log from stdin** (`-` path with `--log-format custom`; pipe-delimited `timestamp|user|A/M/D|path|optional hex colour`; `--stop-position` does not work with stdin; `--output-custom-log` can save a copy). Borrow: that five-field line is a ready-made schema for our event feed (time, session, add/modify/delete, path, colour). A Claude tool call becomes `M|path`. If we write the feed in that format, Gource can also render it, for a real-GPU view on the desktop.
- Logstalgia: https://github.com/acaudwell/Logstalgia, GPL-3.0, last push 2026-03-04, 1807 stars. Web-server log shown as Pong-like balls. From my own knowledge, not from a page read here: balls fly from request source to path, colour by status. Borrow: **one object per event, flying from actor to target, coloured by result**, is exactly the pulse along import links, now with success/failure colour. Not read in this pass.
- code_swarm: https://github.com/ (UNVERIFIED, repo not found in my API check). Concept: commits as particles around author nodes that fade with age. Borrow: age-based fade is already your "sediment".
- git-sim: https://github.com/initialcommit-com/git-sim, GPL-2.0, last push 2026-10-12, 4711 stars. Renders Git commands as Manim animations (video). Read only API record. Not live.
- btop: https://github.com/aristocratos/btop, Apache-2.0, last push 2026-12-06, 35701 stars. Braille graphs (and block mode) in the terminal; Windows build not claimed here (I did not check). Borrow: the **braille graph vs block graph vs TTY (ASCII) graph** triple as a switch, same as your braille/half-block/ASCII switch.
- cava: https://github.com/karlstav/cava, MIT, last push 2026-11-11, 6591 stars. Audio bars in the terminal. Borrow: its **smoothing options (gravity fall, integral smoothing, noise reduction)**. I did not read the config page to confirm names. Treat as idea only.
- cord.nvim: https://github.com/vyfor/cord.nvim, Apache-2.0, last push 2026-08-16. Sends editor activity to Discord. Event source model only.

---

## 6. Ambient terminal toys

- cmatrix: https://github.com/abishekvashok/cmatrix, GPL-3.0, last push 2024-08-21, 5326 stars. Falling green glyph columns (ncurses). Pure decoration. Technique: independent columns with random speed and head brightness. Borrow: the **bright head and dim tail per column** for the dust fall.
- pipes.sh: https://github.com/pipeseroni/pipes.sh, MIT, last push 2024-08-12, 3063 stars. Bash pipes that turn at random. Technique: state per pipe (position, direction, colour) and a "turn probability". Pure decoration.
- asciiquarium: https://github.com/cmatsuoka/asciiquarium, licence not given by API, last push 2023-08-25, 1317 stars (a Perl original by Kirk Baucom also exists; I did not verify it). Layered sprites with depth. Borrow: depth layering with a fixed z per kind.
- cbonsai: UNVERIFIED (jallbrit/cbonsai returned 404; I believe it moved to GitLab, did not check). Concept: a bonsai tree grows branch by branch, with `--live` showing growth. **Data-encoding idea:** grow one branch per commit or per hour; it is the closest toy to your sediment.
- Not proven as "encodes real data": none of these four encode data by themselves; they are the technique donors only.

---

## Ranked: top 8 ideas to borrow

| # | Idea | From | Improves | Effort | Windows / PS 5.1 obstacle |
|---|------|------|----------|--------|---------------------------|
| 1 | **Rest-time and distance gate for trails** (trail only if the cursor jumped >= N cells; ignore rapid UI redraws) and a **cap / every-Nth-keystroke limit** on concurrent effects | Kitty `cursor_trail_*` ([conf](https://sw.kovidgoyal.net/kitty/conf/)), vscode-power-mode `maxExplosions`, `explosionFrequency` ([repo](https://github.com/hoovercj/vscode-power-mode)) | prompt | S | None; plain logic in the key handler. |
| 2 | **Paired inverse effects** (delete word to dust, then yank/undo plays it back; same for Tab then Backspace) | rsille spark ([README](https://github.com/nidhoggfgg/rsille/blob/main/packages/rsille-playground/spark/README.md)) | prompt | M | PSReadLine 2.0 has no event for undo or paste; needs handlers for `Undo`, `Yank`, `Paste` keys. Verify these names exist in 2.0. |
| 3 | **Diff-only frame output** (emit only cells that changed) plus planes with z-order | notcurses ([README](https://github.com/dankamongmen/notcurses)) | console | M | None for Node; check conhost speed. It only matters if the console currently redraws everything. |
| 4 | **Post-process effect pass with spatial delay patterns** (radial, wave from the event's origin) over the finished cell buffer | tachyonfx ([README](https://github.com/junkdog/tachyonfx)) | console | M | None. |
| 5 | **Event feed in Gource's pipe format** (`time|session|A/M/D|path|colour`), so one log drives the console, phone and an optional Gource view | Gource ([README](https://github.com/acaudwell/Gource)) | console | S | Gource's Windows support was not confirmed on the page; the feed is useful even without it. |
| 6 | **Spring-damper motion with a stop threshold**, and particle birth proportional to travel length | smear-cursor.nvim ([README](https://github.com/sphamba/smear-cursor.nvim)); Harmonica as a model for the maths. Read, don't copy: smear is GPL-3.0 | prompt (jumps) and console (walkers) | S | None; but PS 5.1 timing is coarse, see below. |
| 7 | **Record and replay of frames** (a night run replayed in the strip or on phone) | TTE ([README](https://github.com/ChrisBuilds/terminaltexteffects)) | console | M | None; needs a frame format with `{format, version}` per project rule. |
| 8 | **Draw only at safe points and restore the covered text** (overlay between output batches; keep own screen copy) | rsille-overlay ([README](https://github.com/nidhoggfgg/rsille/blob/main/packages/rsille-overlay/README.md)) | prompt | L | The prompt runs inside PSReadLine, not a PTY wrapper. A wrapper would be a large change; the cheap part is saving and restoring cursor position and the row text around each frame. PS 5.1 has no timer outside the key handler unless you start a runspace or use `[Console]::` writes from a timer; this is the main risk. Not tested here. |

Honourable mentions: combo counter with decay (power-mode), animation-completion events that chain effects (mini.animate), age-based growth encoded as data (cbonsai idea, repo UNVERIFIED), braille/block/ASCII triple switch (btop), WT pixel shader as an optional global mood layer (experimental, may vanish).

## Things I could not confirm
- Whether spark's shell events work under PowerShell or Windows at all (events listed for bash/fish/zsh only; spark "Any terminal").
- spark's frame rate and internal timing; the README did not say.
- Windows support of smear-cursor, cellular-automaton, mini.animate (Neovim itself runs on Windows; the pages say nothing).
- Gource and Logstalgia Windows builds; btop on Windows.
- cbonsai and code_swarm repo URLs; the Perl asciiquarium original; Emacs equivalents; drop.nvim, neoscroll, SmoothCursor, beacon, zone details beyond the API lines.
- Whether Windows Terminal pixel shaders get a time uniform; whether Kitty graphics works in Windows Terminal.
- PSReadLine 2.0 specifics (key-function names, Undo/Yank hooks) were not checked against its docs.
- Clink's exact Lua event names.
