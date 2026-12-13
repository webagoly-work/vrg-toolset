# LIVING-CODE: workplan

> The line so far: cellular automata (Nooro land-CA research) → **Living Console** (`tools/living`, 2026-12-10, a
> cellular automaton driven by every Claude session, commit and night part) → **Living Prompt** (`vrg-prompt.ps1`,
> PowerShell input effects) → **LIVING-CODE** (from 2026-12-13): the code itself, and the work on it, become the living
> material. Updated 2026-12-13 at the Dev Night Tower.

## State on 2026-12-13 (main 6879f9f1, desktop)

- All on `main` (merged through GO HOME 2026-12-11): watcher, status band strip, driver-window line, phone routes B + A,
  map/terrain/signs, walkers, import channels, reading aids, file outline, switches (TOGGLES), braille, living prompt,
  research ideas **1–7** (limits, inverse effects, diff-only output, spring + ripples, Gource feed, record/replay, phone
  replay, bands follow a replay).
- `node --test tools/living/living.test.js`: **22/22 pass** on this PC (the 2 failures of 2026-12-11 are gone).
- Rule unchanged: ideas and techniques only, our own code (smear-cursor GPL-3.0, drawille AGPL-3.0 are read-only).
  A new ordering feature gets a `core.js` TOGGLES entry, a key and a phone switch. Captions in Hungarian. `.ps1` ASCII.

## Open, carried over (not tonight)

| Item | Why it waits |
|---|---|
| Research idea 8: overlay at safe points, restore covered text (prompt) | L; needs a PTY wrapper or a runspace timer in PS 5.1 |
| Phone route A: APK from Actions + the phone checklist | needs the phone in hand |
| Phone route C: Cloudflare Tunnel + Access | one-off setup with the Founder |
| Driver night economy in a real `claude` night run | needs a night run |
| cmd.exe living prompt via Clink (Lua) | Clink GPL-3.0: ideas only; low priority |
| WT pixel-shader mood layer | experimental setting, may vanish |

## Tonight: two devlines (Dev Night 2026-12-13)

### Devline 1 (UR): render side

> **Merged into `main` 2026-12-13 (b89d18e7), built on `dn/amber` (Amber).** 1 = `tools/living/seed.js`, switch **k** (kódmag),
> key **g** cycles text / half-block / braille. 2 = the effect engine in `core.js` (`f.play`, `f.frame`), switch **e**
> (effektek); ripples (switch r) run on it. 3 = combo streak + chains (`f.onFxDone`, `then`), switch **m** (kombó); the
> prompt's `combo` effect and its `comboMs` / `everyNth` limits. Tests 31/31. Not done: the outline's brace estimate
> over-spans a function that holds a regex with `{` (the seed then dissolves the whole window); fixed by Cedar, batch 1.

1. **Code as the seed.** In the outline panel (`outline.js`), the hot file's real characters are the automaton's starting
   state (the idea from cellular-automaton.nvim, written as our own code). An edited function's text dissolves, regrows
   from the edit, and settles back into readable text. It is a switch, with braille, half-block and ASCII renderings. It
   carries no file text to the phone (the phone map stays pathless and text-free).
2. **Effect pass + spatial patterns.** One post-process pass over the finished cell buffer, after the automaton and
   before the diff flush. Patterns are radial (the ripples move here), wave, spiral and diagonal, and each decides when a
   cell starts. Effects are a list with parallel, sequence and delay.
3. **Combos and chains.** A combo streak that decays (on the prompt for keystrokes, on the console for events per
   source), with `maxConcurrent` / `everyNth` kept. Effects fire a completion event that can start the next one.

### Devline 2 (LL): history side

> **Merged into `main` 2026-12-13 (b89d18e7), built on `dn/birch` (Birch).** 1 = `tools/living/chronicle.js` (terminal view,
> `--json` model). 2 = the growth layer, switch **f**.

1. **Devline chronicle.** A living view of Dev Night itself. The base line runs left to right, with one lane per
   `dn/<code>` branch from the dev-night registry (`state/<night>/devlines.json`) and `git log --graph`. Forks come at
   worktree creation, nodes are commits and log.md batches, and joins come when Tower merges. It runs in the terminal
   (the living console's renderer), and in Munkavaszon or `Stack/lineage.html` if that is cheaper. It is read-only on
   the registry and the repos.
2. **Growth as data.** A bonsai/sediment layer: one branch grows per commit, or per active hour of a session, so a day's
   picture shows how much was done. It replays through the existing record/replay (`vrg-living-rec` v1, so any new field
   needs a format version note).

Each batch ends with tests in `living.test.js` (or a sibling), a `log.md` line, and a commit on its own `dn/<code>`
branch. Tower merges into `main` after the Founder approves.

## Dev Night 2026-12-12/13, devline Cedar (`dn/cedar`): follow-ups after the Amber/Birch merge

1. **Outline brace fix.** `outline.js`'s brace estimate now skips strings, template text, comments and (JS) regex literals
   (`braceScanner`, a small line-by-line lexer; PowerShell here-strings and `<# #>`, C char literals too). A function
   holding `/\{+/` no longer runs to the end of the file, so the code seed (switch k) dissolves only that function.
2. **Self-contained prompt tests.** The PowerShell children of `living.test.js` start with `-ExecutionPolicy Bypass`
   (process scope), so the suite is green with no environment variable. The START living prompt launcher (C > P,
   `prompt-try.cmd`) already had it and runs under the default policy. Tests 45/45.
3. **Chronicle page view.** Option (a): `tools/living/chronicle.html`, served by the living server at `/chronicle`
   (model at `/chronicle.json`, built by `chronicle.js` `loadNight`, cached 3 s). Time axis left to right, a base line
   per repo, a lane per `dn/<code>` with fork and join curves, commit circles, batch ticks, merge diamonds in the lane's
   colour, hover details; refreshes every 5 s; a slider and a one-minute replay (space). A plain browser on this PC needs
   no token (loopback, no proxy header); a proxy, tunnel or phone needs `?k=` as before; `--no-labels` sends no text.
   START: C > W (START2 `DE`), catalog `devnight-kronika-web`.

