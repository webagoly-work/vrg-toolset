# Living Terminal: build-up plan (for review)

> Written 2026-12-10 in a cloud session, for the Founder's review before any build starts. **Nothing in this plan is
> built yet.** It goes from what the Living console and the Living prompt do today to the end state the Founder named:
>
> 1. every pattern and movement of the Living prompt and the Living console gets **switchable, customisable behaviour options**;
> 2. the prompt **animates to show a correct or incorrect entry**, at a glance;
> 3. the Living prompt and the Living console **share one window**, or sit side by side;
> 4. then the **look of the CLI** overall: a custom font, display settings, colour themes, and a clean, smart **dashboard**;
> 5. last, **back-end help with typing**: autocorrect, autofill, and the usual aids that make a shell friendlier.
>
> Section 9 is a red-team review of this plan, run by the protocol in section 8.
> Work-package ids are **LT-*n*** (Living Terminal). Sizes: S = about one session, M = two or three, L = more.

---

## 0. Where we are (the starting point)

All of it is on the branch **`remote/2026-12`** (tip `d682783d`), built on the laptop while away from home. **It is not in
`main` yet.** This plan sits on its own branch and only adds this file.

| Built | Where | What it does today |
|---|---|---|
| Living console | `tools/living/living.js`, `core.js`, `map.js` | Every Claude session, commit and night part, drawn live as a cellular automaton on a map of islands (work folders). Read-only. |
| Order on the chaos (P1–P5) | `core.js`, `map.js` | Map, ground types, signs per event kind, Game-of-Life patterns that stay, walkers with trails, import links as channels with pulses, seismograph, Hungarian captions, sediment. |
| Switches | `core.js` `FEATURES` | 12 features, each on/off: keys `1`–`9`, `0`, `s`, `n`; `--off a,b,c` at start. **On/off only, no parameters.** |
| Rendering | `living.js` | Truecolor half-blocks, braille (key `b`), ASCII; writes only the cells that changed since the last frame. |
| File outline | `outline.js` | The functions of a "hot" file; the edited one glows. |
| Living strip | `strip.js` → `launcher/terminals/band.js` | The session's last 8 minutes as a fire strip in the status band of every VRG terminal. |
| Driver line | `driver-line.js` | One live line in the night-driver window: fire strip, time bar, tool-rate sparkline. |
| Phone | `phone.html`, `serve.js`, `docs/living/PHONE-STREAM.md` | The same automaton on a phone. Only events travel (no names, no commands); route B (Wi-Fi) and route A (VRG Mobile relay) built. |
| Gource feed | `living.js --gource` / `--gource-export` | The event log in Gource's pipe format. |
| **Living prompt** | `tools/living/vrg-prompt.ps1` (+ `prompt-profile.ps1`, `prompt-try.cmd`) | PSReadLine key handlers in Windows PowerShell 5.1 / pwsh: **type** = sparks after the text, **delete** = the word falls to dust, **tab** = completion glows, **move** = a spring-damped trail on Home/End/Ctrl+arrows, **enter** = a comet. Switches: `vrgfx on/off <id>`, `vrgfx limit trailMin=…`, `vrgfx glyphs braille\|dots`, `vrgfx demo`, `vrgfx install`, Ctrl+Alt+F. Settings in `%USERPROFILE%\.vrg-prompt-fx.json` (`vrg-prompt-fx` v1). |
| Research | `docs/living/EFFECTS-RESEARCH.md` | Eight ranked ideas to borrow; 1, 4, 5 and 6 are in. 2 (paired inverse effects), 7 (record and replay) and 8 (draw at safe points) are open. |
| START | `vrg-menu.json` | C → L (console), C → P (prompt trial), O → L (phone server, port 8822). |

Tests: `node --test tools/living/living.test.js`: **16 pass, 2 skipped** in this cloud container (the two PowerShell
tests need Windows PowerShell; they ran on the laptop). There is **no `tools/living/README.md`**.

What the code itself tells us, and the plan has to respect:

- The prompt draws **only to the right of the typed text**, on the input row. Over the text it draws only briefly
  (Tab, jumps), then asks PSReadLine to redraw the line. Nothing stays in the scrollback.
- The animations **block the key handler** while they play (`Start-Sleep` inside it): Tab about 150 ms, a jump up to
  about 180 ms, and the Enter comet about 160 ms **before the command runs**. Keys typed meanwhile are queued, not lost.
- Only letters, digits and space are bound (a symbol under AltGr on a Hungarian keyboard can stop being typable once
  bound in PSReadLine 2.0). Vi mode, `MenuComplete` on Tab, wrapped and multi-line input get no effects.
- Windows PowerShell 5.1 ships **PSReadLine 2.0**, which has no prediction (ghost text) at all. Prediction from
  history needs 2.1+; the list view needs 2.2+; plug-in predictors need pwsh 7.2+.

---

## 1. Principles for every module

1. **Never touch what the user typed.** An effect may draw beside it or over it for a moment, never change the edit
   buffer. Autocorrect (track F) is the one place the buffer changes, and only with a visible undo.
2. **Never slow a keystroke down.** A budget: an effect adds at most **8 ms** to a key; the Enter path adds **0 ms**
   by default (section 9 explains why the comet has to change).
3. **Every behaviour is a switch, and every switch has options.** One registry describes every effect and feature on
   both sides (prompt and console): id, trigger, parameters with ranges and defaults, presets. The UI, the settings
   file, the tests and the docs all read that one registry.
4. **Quiet by default, loud by choice.** Safe effects on, showy ones off. A **reduced-motion** mode that keeps the
   meaning (the correct/incorrect marks) and drops the movement.
5. **Meaning before decoration.** Colour never carries a message alone: every signal has a shape too (colour-blind safe).
6. **One look, one source.** Colours, glyph sets and fonts come from one theme file; generators write the Windows
   Terminal, PSReadLine, console, band and START versions from it.
7. **House rules hold:** ASCII-only PowerShell sources (accents built from code points); every new JSON file opens with
   `{ "format", "version" }` and its reader refuses an unknown format; own code only (GPL/AGPL projects are read, not
   copied); every new tool enters `vrg-menu.json` and `vrg-catalog.json` in the same change, then `check-start` and
   `check-catalog`; Hungarian UI text, English sources and docs.
8. **Local and private.** No network for any of it. Nothing that is typed leaves the machine; the event feeds carry
   kinds and hashes, never command text, unless the user switches that on for themselves.

---

## 2. The architecture: one spine, six tracks

```
                       +--------------------------- theme (vrg-theme v1) ---------------------------+
                       |  colours, glyph sets, fonts, motion scale  ->  generators (track D)         |
                       +---------------------------------------------------------------------------+
   registry (vrg-fx-registry v1): every effect / feature, its parameters, presets        (spine, LT-1)
   settings (vrg-fx v2): the user's choices, one file for prompt + console               (spine, LT-2)
           |                          |                                   |
   [A] Living prompt          [B] Jelzőfény (correct/incorrect)    [F] Assist (autocorrect, autofill)
     PSReadLine handlers          analyser on idle + at Enter         completers, ghost text, fixes
           |                          |                                   |
           +------ prompt events (vrg-prompt-events v1, local jsonl) -----+
                                      |
   [C] Shared window: Windows Terminal layout, prompt pane + console pane, events both ways
                                      |
   [E] Dashboard (Műszerfal): the console's renderer as a panel system; sessions, git, night, servers, backup
```

Tracks, each a module with its own folder, tests and README:

| Track | Name (Hungarian) | Folder | Language |
|---|---|---|---|
| Spine | Kapcsolótábla (registry + settings) | `tools/living/fx/` | JSON + a reader in PowerShell and one in Node |
| A | Élő prompt | `tools/living/prompt/` (the `.ps1` files move here) | PowerShell |
| B | Jelzőfény | `tools/living/prompt/` (`check.ps1`) | PowerShell |
| C | Közös ablak | `tools/living/layout/` | cmd + JSON + Node |
| D | Kinézet (themes, font, display) | `tools/living/look/` | Node generators; font build |
| E | Műszerfal (dashboard) | `tools/living/dash/` | Node |
| F | Súgó (assist) | `tools/living/assist/` | PowerShell + data |
| G | Minőség (tests, packaging, docs) | across | Node tests, PS selftests |

---

## 3. Phase 0: consolidate (before anything new)

| WP | What | Size | Where |
|---|---|---|---|
| **LT-0.1** | Merge `remote/2026-12` into `main` at home, as the remote-work rule says. Re-run `living.test.js` there with Windows PowerShell (18/18 expected). | S | H: (or the laptop) |
| **LT-0.2** | `tools/living/README.md`: what each file is, every switch, every port, the test commands. Missing today. | S | cloud |
| **LT-0.3** | Move the prompt files into `tools/living/prompt/`; keep `prompt-try.cmd` where START points, or update `vrg-menu.json` in the same change; `check-start`. | S | cloud, checked on Windows |
| **LT-0.4** | A latency probe: `prompt-bench.ps1` measures the time each handler adds to a key (no sleeps, with output captured), so every later WP has a number to hold. Baseline recorded in the README. | S | Windows |
| **LT-0.5** | A Windows CI lane: a GitHub Actions job on `windows-latest` runs `living.test.js` with Windows PowerShell and pwsh, so the two skipped tests run on every push and not only on the laptop. | S | cloud |

**Exit:** one branch, 18/18 green on Windows in CI, a latency baseline, a README.

---

## 4. Phase 1: behaviour options for every pattern and movement (tracks Spine + A)

The idea: an effect is not one hard-coded animation, but a **recipe of four parts**, each chosen from a small library
(the split comes from tachyonfx and terminaltexteffects, the code is ours):

| Part | Question | Library (first set) |
|---|---|---|
| **Trigger** | when | key class (letter, digit, space, symbol), delete char / word, Tab, jump, Enter, Ctrl+C, idle, paste, undo, validation state change (track B) |
| **Emitter** | where it starts and how much | at the line end, at the cursor, along a span (the completed word, the deleted word), whole row; count, every-Nth key, cap |
| **Motion** | how it moves | drift, fall (gravity), spring (stiffness, damping), sweep left→right / right→left, radial burst, orbit, flicker in place, none |
| **Look** | what it looks like | glyph set (braille, dots, blocks, ASCII), palette (hue cycle, theme accent, fixed hue, status-driven), brightness curve, life time |

The five effects that exist become five **presets of recipes** that reproduce today's look exactly, so nothing changes
until the user changes it.

| WP | What | Size |
|---|---|---|
| **LT-1** | **The registry** `tools/living/fx/registry.json` (`vrg-fx-registry` v1): every prompt effect and every console feature (the 12 of `FEATURES`), with its parameters: type, range, default, unit, Hungarian label and hint. One validator in Node (`fx/registry.js`) and its PowerShell twin, tested against each other on the same fixtures. | M |
| **LT-2** | **The settings file** `%USERPROFILE%\.vrg-fx.json` (`vrg-fx` v2): one file for prompt and console. Reads `vrg-prompt-fx` v1 and moves it over (the old file is kept, renamed `.bak`); refuses an unknown format; a value out of range falls back to its default with a note in `vrgfx check`. | S |
| **LT-3** | **The recipe engine in the prompt**: `Invoke-VrgFxRecipe` plays any trigger × emitter × motion × look; today's five effects re-expressed as presets. The PS selftest proves the frames are byte-identical to today's for the same random seed. | M |
| **LT-4** | **Non-blocking animation.** The handler starts the effect and returns at once; frames continue on PSReadLine's idle tick and on the next keys (as the sparks already do). Enter never waits: the comet plays on the *next* prompt's row, or is dropped. Target: Tab, jump and Enter within the 8 ms / 0 ms budget of LT-0.4. | M |
| **LT-5** | **Presets** (one key each): *Csendes* (only meaning: type and tab off, validation marks on, no motion), *Alap* (today), *Élénk* (more particles, longer trails), *Bemutató* (everything, for `vrgfx demo`), plus *Saját* (the user's). Per-terminal-type default: Night and Ops start Csendes. | S |
| **LT-6** | **The settings screen** `vrgfx menu`: a full-screen TUI in the Mélyvíz style, the same key feel as START: list of effects left, its parameters right (←/→ change a value, the preview row above plays the effect live on a sample line), `R` reset, `P` preset, `S` save, `Esc` back. | M |
| **LT-7** | **Console parameters**: the console's 12 features get the same registry entries (speed, decay, density, palette, life length, walker spring, pulse speed, caption hold time); keys stay, `Shift+key` opens that feature's options in a side panel; `--fx <file>` loads a profile. | M |
| **LT-8** | **New triggers** from the research's idea 2 (paired inverse effects): **undo** plays the last dust backwards (the word re-forms), **paste** drops in from above, **Ctrl+C** cut-off flash. Bound only when PSReadLine has the function (checked at load, listed by `vrgfx`). | S |
| **LT-9** | **Symbols without binding them.** Instead of binding each symbol key (the AltGr problem), the type trigger reads the buffer change on idle (length grew → a key was typed) so symbols spark too, and nothing is bound that could stop a character. Measured against LT-0.4 before it replaces the letter bindings. | S |

**Exit:** every effect and feature can be switched and tuned from `vrgfx menu`, the console's side panel or the file;
five presets; no key waits on an animation.

---

## 5. Phase 2: Jelzőfény, the correct / incorrect signal (track B)

What the user should see, before pressing Enter, without reading anything:

| State | Detected by | Signal (shape + colour + motion) |
|---|---|---|
| **Rendben** (parses, command known) | parser + command lookup | a small steady green mark at the line end; the cursor-end sparks run cool |
| **Ismeretlen parancs** | first token not a command, alias, function or path | amber; the command word gets a wavy underline (or, see LT-10, an amber `?` at the line end pointing back); sparks stop |
| **Szintaxishiba** (unclosed quote or bracket, bad token) | `[System.Management.Automation.Language.Parser]::ParseInput` errors | red; the error extent marked; a red ember at the line end; on Enter the comet turns red and **recoils** |
| **Nem létező útvonal** | a path-like argument that `Test-Path` says is missing (only local paths, never UNC or network) | dotted underline on that argument, grey-violet |
| **Veszélyes** (destructive) | a rule list: `Remove-Item -Recurse -Force`, `rm -rf`, `git push --force`, `git reset --hard`, `Format-*`, `diskpart`, … (shared with the terminals' deny lists) | the "high voltage" sign: a striped magenta-yellow band on the line end; optional confirm on Enter |
| **Fut / kész** (after Enter) | the command's `$?` and exit code at the next prompt | the prompt's own status mark (track D) flashes green or red once |

| WP | What | Size |
|---|---|---|
| **LT-10** | **Spike: where may a mark be drawn?** Three options tried on the laptop and compared on flicker, latency and correctness: (a) re-colour the token span over the text after each PSReadLine render; (b) marks only in the free cells right of the text (today's safe area), with a pointer; (c) PSReadLine's own hooks (`-PromptText` turning the prompt red on a parse error, its error colour). Outcome: one approach, written into the README. **Decision point D1.** | S |
| **LT-11** | **The analyser** `check.ps1`: parse errors, command lookup (a cache of `Get-Command` names, aliases and functions, refreshed in the background when a module loads), path checks (local, at most 3, time-boxed), the danger rules (`fx/danger.json`, `vrg-danger-rules` v1). Runs on idle after **250 ms** of no typing, never on a key; budget 15 ms, abandons beyond it. | M |
| **LT-12** | **The signals** as registry effects (so they too are switchable and tunable): state marks, the recoil comet, the danger band, the status flash. Reduced-motion versions: the same marks, no motion. | M |
| **LT-13** | **The Enter gate** (option, default *off*): off / *warn* (the signal only) / *confirm on danger* (a one-key `I/N` prompt under the line) / *confirm on syntax error*. Never blocks a plain command. | S |
| **LT-14** | **Tests:** a fixture list of 60+ command lines (good, unknown, broken, dangerous, paths, Hungarian accents, long and wrapped lines) with the state each must get; run by the PS selftest; the frames checked on the virtual screen that `living.test.js` already has. | S |

**Exit:** a broken line is visibly red and recoils, an unknown command amber, a dangerous one striped, a good one quiet
green; nothing is ever slower to type; every signal is a switch.

---

## 6. Phase 3: one window for the prompt and the console (track C)

| WP | What | Size |
|---|---|---|
| **LT-15** | **The layout.** A Windows Terminal profile *VRG Élő* and a launcher `living-window.cmd`: `wt -w new` with the prompt pane (PowerShell with `vrg-prompt.ps1`) and the console pane (`living.js --compact`), split **right 40 %** or **bottom 12 rows** (a switch, remembered). Portable WT first (`H:\VRG\Full\tools\terminal`), installed WT second, plain console last (two windows). START C → W. | S |
| **LT-16** | **Compact console.** `living.js --compact`: the map scaled to a narrow or short pane; a "band" mode of 3–6 rows (strip + seismograph + captions) for the bottom layout; re-layout on resize. | M |
| **LT-17** | **Prompt → console events.** The prompt appends to `%USERPROFILE%\.vrg-living\prompt.jsonl` (`vrg-prompt-events` v1): accepted / rejected / state change / effect played, with a hash of the command name, never its text (an opt-in `--show-commands` for the user's own screen only). `living.js` reads it as one more source: the prompt is an island; an accepted command is a pulse, a failed one a scar, a dangerous one a warning sign. The phone stream never carries it unless switched on. | M |
| **LT-18** | **Console → prompt mood.** The console writes a tiny state file (`vrg-living-mood` v1: sessions alive, last failure, night run state); the prompt's palette can follow it (option): sparks run warm while a Claude session works, turn grey when everything has stalled, a red tint after a night part failed. | S |
| **LT-19** | **Focus and keys across panes.** One key to jump between panes (WT's own `moveFocus`), one key in the prompt (`Ctrl+Alt+L`) to show / hide the console pane; the console's keys work when it has focus. | S |

**Exit:** START C → W opens one window, prompt and console together, each reacting to the other.

---

## 7. Phase 4–6: the look, the dashboard, the assist

### Phase 4: Kinézet, the CLI's look (track D)

| WP | What | Size |
|---|---|---|
| **LT-20** | **The theme file** `look/themes/<name>.json` (`vrg-theme` v1): 16 ANSI colours + background / foreground / cursor / selection, accent ramps, status colours (ok, warn, error, danger, info), the living palettes, glyph set, motion scale. Ships **Mélyvíz** (from `launcher/vrg-ui.ps1` and `shared/melyviz.css`), **Grafit** (`shared/grafit.css`), **Fényjel** (`shared/fenyjel`), and the seven terminal-type accents. Contrast checked by a script (WCAG AA for text on background). | M |
| **LT-21** | **Generators** `look/apply.js <theme>`: writes the WT colour scheme + profile fragment (to the portable WT's `settings.json`, with a backup first), PSReadLine `-Colors`, the console's and band's palettes, the START UI's colours. `--dry-run` prints the diff. Nothing is written outside the user's profile and the portable WT. | M |
| **LT-22** | **Display settings** per profile, as registry options: font size and weight, line height, cursor shape and blink, padding, opacity / acrylic, scrollbar, bell (visual), ligatures on/off, background image (dim), WT's retro effect, an optional pixel shader (marked *experimental*: WT may drop it). | S |
| **LT-23** | **The themed prompt line**: our own `prompt` function: segments for the terminal type (its colour), path (shortened), git branch / worktree, dirty count, last exit status and duration (the Jelzőfény status flash lands here), time; ASCII fallback; one line or two (switch). Cached git calls, budget 30 ms. | M |
| **LT-24** | **VRG Mono, the custom font.** Built from an **OFL** base (candidates: Cascadia Code, JetBrains Mono, Iosevka custom build; choice = decision **D3**), renamed as the OFL requires, with: full braille and block / sextant / octant coverage (for the console), box drawing, Hungarian ő ű checked, and a private-use set of **VRG signs** drawn as pixel art (commit hex, island, walker, the seven terminal-type signs, the Jelzőfény marks). Build with `fonttools` in a script; installed **per user** (no admin), so the non-elevated terminals can install it. Fallback chain in every profile. | L |
| **LT-25** | **Headline font**: a Mélyvíz 8-bit block font for banners (the dashboard's titles, START), drawn with block characters, so it needs no install. | S |
| **LT-26** | **Theme switcher**: `vrgtheme <name>` and a page in `vrgfx menu`; live preview of the palette on a sample screen (prompt + console + band). | S |

### Phase 5: Műszerfal, the dashboard (track E)

A terminal dashboard that answers, in one look: *what is running, what is wrong, what needs me?*

| WP | What | Size |
|---|---|---|
| **LT-27** | **Extract the renderer.** `living.js`'s cell buffer and changed-cells-only writer become `tools/living/screen.js` (layers with z-order, clipping, truecolor / 256 / ASCII, braille, resize). The console uses it unchanged (its tests prove it). | M |
| **LT-28** | **Panels and layout**: a grid of panels that re-flows by width (3 columns wide, 2 medium, 1 narrow), each panel a small module with `title, refresh(ms), read(), draw(box)`; keyboard focus, `Enter` opens a panel full screen, `?` help, Hungarian labels. | M |
| **LT-29** | **The first panels**, all from sources that already exist: *Munkamenetek* (live Claude sessions, from `shared/vrg-events`), *Élő* (the console's map, small), *Git* (each work repo: branch, dirty, unpushed; as `vrg-git.ps1` counts), *Éjszaka* (night driver parts, `driver.log`), *Szerverek* (`vrg-servers.ps1 status`: ports up / down), *Mentés* (newest `Backup\logs\sync-*.json`, its age; off-site age), *Prompt* (last commands' states from LT-17). Each degrades to "nincs adat" when its source is absent (e.g. no H: while away). | L |
| **LT-30** | **Smart attention line** at the top: only what needs the Founder, ranked (a failed night part, a session waiting for permission, an unpushed branch older than a day, a backup older than 3 days, a server down that should be up). Rules in `dash/attention.json`, each switchable. | M |
| **LT-31** | **Places it lives**: full screen (START C → D), the right pane of the shared window instead of the console (switch), and a 1-row summary in the status band. Optional graphics: Sixel sparklines where WT supports them (checked at start), text otherwise. | M |

### Phase 6: Súgó, back-end help with typing (track F)

| WP | What | Size |
|---|---|---|
| **LT-32** | **Capability check and decision D2**: Windows PowerShell 5.1 has PSReadLine 2.0 (no prediction). Options: (a) install a newer PSReadLine for the current user (`Install-Module PSReadLine -Scope CurrentUser`; no admin, needs the PowerShell Gallery once, or an offline copy vendored and pinned); (b) make pwsh 7 the VRG terminals' shell (prediction, list view, plug-in predictors); (c) our own ghost text in 2.0. Recommended: **(b) for the terminals, (a) where 5.1 stays**, (c) never (it would fight PSReadLine's rendering). | S |
| **LT-33** | **Autofill (prediction)**: history prediction in inline or list view, a switch; the list view styled by the theme; history de-duplicated, and **secret-looking lines kept out of history** (the token / password / key patterns `vrg-git.ps1` already uses), via `-AddToHistoryHandler`. | S |
| **LT-34** | **VRG completers** (`Register-ArgumentCompleter`): `vrgfx`, `vrgtheme`, `vterm <type>`, the GO codephrases, worktree names, `jobs\` folders, server ids and ports, START keys, `git` branches of the repo, Stack node ids (from its index, offline). Accent-insensitive matching (`ekezet` → `ékezet`). | M |
| **LT-35** | **Autocorrect, three modes** (default *suggest*): *off* / *suggest* (an unknown command gets a "did you mean `git status`?" hint at the line end and on `Tab` accepts it) / *fix on Enter* (a near-certain typo of a known command is replaced, the fixed line printed, and `Ctrl+Z` brings back what was typed). Distance: Damerau–Levenshtein ≤ 2 against commands, aliases, functions, plus a learned list of the user's own corrections (local file `vrg-assist-learned` v1). **Never** autocorrects into a command on the danger list, never touches arguments or paths. | M |
| **LT-36** | **Abbreviations** (as fish has): `gst` → `git status`, expanded on Space so the full command is visible before Enter; a small list in `assist/abbr.json`, editable in `vrgfx menu`. | S |
| **LT-37** | **Danger preview**: for a command on the danger list, a one-line plain-Hungarian summary under the line of what it will do ("17 fájlt töröl a `jobs\…` alatt" when it can count, or the rule's text), tied to the Enter gate of LT-13. | M |
| **LT-38** | **cmd.exe** (later, optional): the same effects and hints through Clink's Lua hooks; only if the Founder still uses cmd windows by then (question Q7). | L |

---

## 7a. Phase 7: hardening and release (track G), and the order

| WP | What | Size |
|---|---|---|
| **LT-39** | Performance pass on the laptop and the old Windows 8 laptops (conhost only, no WT): latency per key, CPU idle, the console's frame time; auto-degrade (fewer particles, no motion) when a frame or key misses its budget twice. | M |
| **LT-40** | Compatibility matrix and its tests: WinPS 5.1 + PSReadLine 2.0 / 2.3, pwsh 7.4+, conhost / WT / VS Code's terminal, Vi mode, IME input, a screen reader on (all effects off, marks as text), Linux pwsh (for the cloud tests). | M |
| **LT-41** | Docs, START, Asztal: README per module, `vrg-menu.json` (C → P, C → L, C → W, C → D), `vrg-catalog.json`, `check-start`, `check-catalog`, the Kapu rebuild, and the plan's own page in the Archive. | S |

**Order and dependencies:**

```
Phase 0 (LT-0.x) ─► Phase 1 (LT-1…9) ─► Phase 2 (LT-10…14) ─► Phase 3 (LT-15…19)
                         │                                        │
                         └──► Phase 4 (LT-20…26) can start after LT-2 ─► Phase 5 (LT-27…31)
                                                                  │
                         Phase 6 (LT-32…38) needs LT-11 (the analyser) and D2 ──► Phase 7 (LT-39…41)
```

Milestones: **M1** = Phase 1 done (the options); **M2** = Phase 2 + 3 (signal + one window); **M3** = Phase 4 + 5 (look +
dashboard); **M4** = Phase 6 + 7 (assist, release).

**Where each part can be built:** the registry, the settings readers, the Node side (console, dashboard, generators,
the font build) and their tests can be built in the cloud. Anything that has to *look right* or *feel right* (WT,
conhost, latency, PSReadLine behaviour, the font on screen) needs the local Windows session. Each WP says which;
the cloud ones end with a copy-paste prompt for the local check.

**Decisions the Founder is asked for before Phase 1:**

| # | Question | Recommendation |
|---|---|---|
| D1 | Where may correctness marks draw: over the typed text, or only beside it? (decided by the LT-10 spike, the Founder sees the three side by side) | beside it, plus PSReadLine's own red prompt; over the text only if the spike shows no flicker |
| D2 | pwsh 7 for the VRG terminals, or stay on Windows PowerShell 5.1 with a newer PSReadLine? | pwsh 7 for the terminals; 5.1 keeps working with fewer aids |
| D3 | Font base: Cascadia Code, JetBrains Mono or an Iosevka custom build? | decided after a sample sheet of the three with the VRG signs |
| Q4 | Autocorrect default: suggest, or fix on Enter? | suggest |
| Q5 | May the prompt events ever carry command text (for your own screen only)? | no by default; an opt-in switch |
| Q6 | The dashboard: a separate START item, or the shared window's right pane by default? | both; right pane by default |
| Q7 | Do you still type in cmd.exe windows (decides LT-38)? | — |

---

## 8. The red-team protocol used here

The review attacks the plan, not the code, and assumes the plan is wrong until shown otherwise. Seven lanes, each with
the question it must answer:

| Lane | Attack question |
|---|---|
| **R1 Input integrity** | Can any effect, signal or aid lose, change, delay or run the wrong command? |
| **R2 Latency and load** | Where does a keystroke, an Enter or an idle CPU get slower, and who measures it? |
| **R3 Compatibility** | Which hosts, versions, keyboards, encodings and modes break it, and what happens then? |
| **R4 Security and privacy** | What leaks (history, event feeds, phone stream, dashboard), and what could be abused (autocorrect, profile install, theme writer)? |
| **R5 Human factors** | Does it distract, cry wolf, exclude colour-blind or motion-sensitive users, or teach the wrong reflex? |
| **R6 Scope and maintenance** | What is too big, duplicated, unowned, or depends on something that may vanish? |
| **R7 Process and environment** | What breaks in how it is built, tested, merged and handed between cloud and local? |

Each finding gets: **id, lane, the attack, likelihood × impact (L/M/H), the fix, and the WP that takes the fix**. A
finding without a WP is not closed. The review was run twice: once by the author while writing, once by an independent
reviewer given only this plan and the code (not the author's conclusions). Both sets are merged below.

## 9. Red-team findings

*(filled in below)*
