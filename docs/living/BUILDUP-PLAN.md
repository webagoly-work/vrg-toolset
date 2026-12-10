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
> Section 9 is a red-team review of this plan, run by the protocol in section 8. **Its fixes are already folded into
> the work packages below** (marked *RT-n*); section 9 lists every finding and where it went.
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
| **LT-0.3** | Move the prompt files into `tools/living/prompt/`. **A forwarding stub stays at the old path** (installed profile lines carry the old absolute path behind a silent `Test-Path`), and `vrgfx install` **repairs a stale marked line** instead of answering "már benne van" (*RT-6*). Keep `prompt-try.cmd` where START points, or update `vrg-menu.json` in the same change; `check-start`. | S | cloud, checked on Windows |
| **LT-0.4** | A latency bench `prompt-bench.ps1`: the time each handler adds to a key **with real console writes** on conhost and on WT (not only captured output), a **paste of 50 lines**, and the **shell start-up** time the script adds (*RT-10, RT-17*). Budgets: ≤ 8 ms a key, 0 ms on Enter, ≤ 150 ms added at start-up. Baseline recorded in the README. | S | Windows |
| **LT-0.5** | A Windows CI lane: a GitHub Actions job on `windows-latest` runs `living.test.js` with Windows PowerShell and pwsh, **only when `tools/living/**` changes** (Windows minutes cost more). It cannot exercise key binding or AltGr: those stay a manual laptop check (*RT-20*). | S | cloud |
| **LT-0.6** | **Safety guards now, before new code:** the profile line does **not load in an elevated token** (an admin shell must not dot-source repo code a non-elevated session can edit; check that VRG Master starts with `-NoProfile`) (*RT-1*); a **VT gate**: no effects when the console does not process VT sequences (pre-Windows 10 conhost, the Windows 8 laptops) (*RT-11*); a **Hungarian AltGr chord audit**: AltGr is Ctrl+Alt, so `Ctrl+Alt+f` may swallow a character the layout puts there; move the toggle to a chord outside the AltGr map (e.g. `Ctrl+Shift+F12`) (*RT-5*). | S | Windows |
| **LT-0.7** | **Spike: how can an animation run without blocking the key?** OnIdle fires only about every 300 ms, so it cannot carry an 18–22 ms glow; a writer on another thread races PSReadLine's rendering. Try (a) a background runspace writing only to the free cells right of the text, with a lock around PSReadLine's render, (b) "one frame per key + idle fade" (static overlays for Tab and jumps), (c) dropping motion for Tab, jump and Enter. Measured with LT-0.4. **Gate for LT-3/LT-4** (*RT-4*). | S | Windows |

**Exit:** one branch, 18/18 green on Windows in CI, a real-console latency baseline, the three guards, a decided
animation mechanism, a README.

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
| **LT-2** | **The settings file** `%USERPROFILE%\.vrg-fx.json` (`vrg-fx` v2): one file for prompt and console. Reads `vrg-prompt-fx` v1 and **leaves it in place** (an older copy on OTG or another checkout still reads it); refuses an unknown format; a value out of range falls back to its default with a note in `vrgfx check`. Writes **merge per key and keep keys they do not know**, atomically (temp file + rename), so several open windows and the console do not overwrite each other. Layering: preset < terminal-type default < the user's file (*RT-9*). | S |
| **LT-3** | **The recipe engine in the prompt**: `Invoke-VrgFxRecipe` plays any trigger × emitter × motion × look; today's five effects re-expressed as presets. Acceptance in two steps: first the recipes reproduce today's frames **byte for byte** for the same seed (a pure refactor), then LT-4 changes the timing on purpose, with its own expected frames (*RT-4*). | M |
| **LT-4** | **Non-blocking animation**, by the mechanism LT-0.7 chose. Enter never waits: the comet is **off by default** and replaced by the status mark on the next prompt (LT-23); a burst of keys (paste, typed-ahead input: `[Console]::KeyAvailable`) suppresses every effect (*RT-17*). Where a motion cannot meet the 8 ms / 0 ms budget it becomes a static overlay, or is dropped. | M |
| **LT-5** | **Presets** (one key each): *Csendes* (only meaning: type and tab off, validation marks on, no motion), *Alap* (today), *Élénk* (more particles, longer trails), *Bemutató* (everything, for `vrgfx demo`), plus *Saját* (the user's). Per-terminal-type default: Night and Ops start Csendes. | S |
| **LT-6** | **The settings screen** `vrgfx menu`: a full-screen TUI in the Mélyvíz style, the same key feel as START: list of effects left, its parameters right (←/→ change a value, the preview row above plays the effect live on a sample line), `R` reset, `P` preset, `S` save, `Esc` back. | M |
| **LT-7** | **Console parameters**: the console's 12 features get the same registry entries (speed, decay, density, palette, life length, walker spring, pulse speed, caption hold time); keys stay, `Shift+key` opens that feature's options in a side panel; `--fx <file>` loads a profile. | M |
| **LT-8** | **New triggers** from the research's idea 2 (paired inverse effects): **undo** plays the last dust backwards (the word re-forms), **paste** drops in from above, **Ctrl+C** cut-off flash. Bound only when PSReadLine has the function (checked at load, listed by `vrgfx`). | S |
| **LT-9** | **Symbols without binding them.** The letter bindings stay; symbols (the AltGr problem) spark from the buffer change seen on idle, which is late (about 300 ms) but binds nothing that could stop a character (*RT-18*). | S |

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
| **LT-11** | **The analyser** `check.ps1`: parse errors; command lookup from a **cache only** (built from `Get-Command -ListImported`, the session's functions and aliases, and PATH executables; **never** a lookup that autoloads a module while typing); path checks only on drives whose `DriveInfo.DriveType` is Fixed, no provider paths (`HKLM:`, `Env:`), no reparse points, results cached; the danger rules (`fx/danger.json`, `vrg-danger-rules` v1, **shell grammar of its own**: the terminals' deny lists are Claude permission patterns, not shell rules). Runs on the idle tick (about every 300 ms, the real granularity), never on a key; work is split so that one tick stays under 15 ms (*RT-7*). **"Unknown command" is judged only once the first word is closed by a space, or at Enter**; a prefix of a known command is neutral (*RT-16*). | M |
| **LT-12** | **The signals** as registry effects (so they too are switchable and tunable): state marks, the danger band, the status flash. The "recoil" on a rejected Enter is shown **on the next prompt's status mark**, not before the command runs (0 ms Enter) (*RT-18*). The danger band is **silent unless the gate is on**, so a routine command does not cry wolf daily (*RT-16*). Reduced-motion versions: the same marks, no motion; the Windows "show animations" setting is honoured. | M |
| **LT-13** | **The Enter gate** (option, default *off*): off / *warn* (the signal only) / *confirm on danger* / *confirm on syntax error*. The confirm **drains queued input first and refuses while keys are waiting** (a paste must never answer it), and is answered with a **chord that cannot be typed as text**, never a letter (*RT-2*). Never blocks a plain command. | S |
| **LT-14b** | **The Jelzőfény is advisory, never a safety net.** The README and `vrgfx` say so in plain words: a line not marked dangerous can still be dangerous. | S |
| **LT-14** | **Tests:** a fixture list of 60+ command lines (good, unknown, broken, dangerous, paths, Hungarian accents, long and wrapped lines) with the state each must get; run by the PS selftest; the frames checked on the virtual screen that `living.test.js` already has. | S |

**Exit:** a broken line is visibly red and recoils, an unknown command amber, a dangerous one striped, a good one quiet
green; nothing is ever slower to type; every signal is a switch.

---

## 6. Phase 3: one window for the prompt and the console (track C)

| WP | What | Size |
|---|---|---|
| **LT-15** | **The layout.** A Windows Terminal profile *VRG Élő* and a launcher `living-window.cmd`: `wt -w new` with the prompt pane (PowerShell with `vrg-prompt.ps1`) and the console pane (`living.js --compact`), split **right 40 %** or **bottom 12 rows** (a switch, remembered). Portable WT first (`H:\VRG\Full\tools\terminal`), installed WT second, plain console last (two windows). START **C → W** (free; C → L, C → P and O → L stay as they are). | S |
| **LT-16** | **Compact console.** `living.js --compact`: the map scaled to a narrow or short pane; a "band" mode of 3–6 rows (strip + seismograph + captions) for the bottom layout; re-layout on resize. | M |
| **LT-17** | **Prompt → console events.** The prompt appends to `%USERPROFILE%\.vrg-living\prompt.jsonl` (`vrg-prompt-events` v1): accepted / rejected / state change / effect played, as **kinds only**: no command text and no hash of it (command names are a small vocabulary, a hash is reversible by dictionary) (*RT-8*). `living.js` reads it as one more source: the prompt is an island; an accepted command is a pulse, a failed one a scar. **The prompt lane is excluded from `broadcast()` in code**, with a test like "the phone map carries no paths"; the phone server's default bind becomes `127.0.0.1` unless `--lan` is given (*RT-8, RT-22*). | M |
| **LT-18** | *(Low priority; first to cut.)* **Console → prompt mood.** The console writes a tiny state file (`vrg-living-mood` v1: sessions alive, last failure, night run state); the prompt's palette can follow it (option): sparks run warm while a Claude session works, turn grey when everything has stalled, a red tint after a night part failed. | S |
| **LT-19** | **Focus and keys across panes.** One key to jump between panes (WT's own `moveFocus`), one key in the prompt (`Ctrl+Alt+L`) to show / hide the console pane; the console's keys work when it has focus. | S |

**Exit:** START C → W opens one window, prompt and console together, each reacting to the other.

---

## 7. Phase 4–6: the look, the dashboard, the assist

### Phase 4: Kinézet, the CLI's look (track D)

| WP | What | Size |
|---|---|---|
| **LT-20** | **The theme file** `look/themes/<name>.json` (`vrg-theme` v1): 16 ANSI colours + background / foreground / cursor / selection, accent ramps, status colours (ok, warn, error, danger, info), the living palettes, glyph set, motion scale. Ships **Mélyvíz** (from `launcher/vrg-ui.ps1` and `shared/melyviz.css`), **Grafit** (`shared/grafit.css`), **Fényjel** (`shared/fenyjel`), and the seven terminal-type accents. Contrast checked by a script (WCAG AA for text on background). | M |
| **LT-21** | **Generators** `look/apply.js <theme>`: the WT colour scheme + profile as a **fragment** or a clearly delimited managed block (WT's `settings.json` is JSONC, WT rewrites it itself, and it already holds the VRG profile and the Mélyvíz scheme: never round-trip the whole file), backup and diff first; PSReadLine `-Colors`; the console's and band's palettes; the START UI's colours **into the JSON `ui` block only, never into `vrg-ui.ps1`** (it must stay ASCII) (*RT-14*). `--dry-run` prints the diff. | M |
| **LT-22** | **Display settings** per profile, as registry options: font size and weight, line height, cursor shape and blink, padding, opacity / acrylic, scrollbar, bell (visual), ligatures on/off, background image (dim), WT's retro effect. (A pixel shader is parked: experimental in WT, may vanish (*RT-21*).) | S |
| **LT-23** | **The themed prompt line**: **one prompt provider** that `vrg-term.ps1` delegates to (it defines its own `global:prompt` today, and load order would decide which wins) (*RT-13*): segments for the terminal type (its colour), path (shortened), git branch / worktree, dirty count, last exit status and duration (the Jelzőfény status flash lands here), time; ASCII fallback; one line or two (switch). Cached git calls, budget 30 ms. | M |
| **LT-24** | **The font, in two steps** (*RT-19*). **24a (S):** choose a stock **OFL** font (Cascadia Code, JetBrains Mono or Iosevka; decision **D3** from a sample sheet), check braille, block / sextant coverage and ő ű, set the fallback chain in every profile. **24b (L, parked):** *VRG Mono*, a renamed build of that base with a private-use set of VRG signs (commit hex, island, terminal-type signs). Parked because the result stays OFL, per-user install has limits in conhost, and private-use signs show as empty boxes everywhere the font is missing (the status band, transcripts, copy-paste, the phone); if built, those signs are used only on WT-only surfaces, always with an ASCII fallback. | S + L |
| **LT-25** | **Headline font**: a Mélyvíz 8-bit block font for banners (the dashboard's titles, START), drawn with block characters, so it needs no install. | S |
| **LT-26** | **Theme switcher**: `vrgtheme <name>` and a page in `vrgfx menu`; live preview of the palette on a sample screen (prompt + console + band). | S |

### Phase 5: Műszerfal, the dashboard (track E)

A terminal dashboard that answers, in one look: *what is running, what is wrong, what needs me?*

| WP | What | Size |
|---|---|---|
| **LT-26b** | **Műszerfal vs the existing Irányítópult.** START's top-level **D** is already a dashboard (`Dashboard/`). Before LT-27: decide whether the Műszerfal is the *terminal view* of that Irányítópult (shared panels and data readers), or replaces a part of it; no second dashboard with its own rules (*RT-12*). | S |
| **LT-27** | **Extract the renderer.** `living.js`'s cell buffer and changed-cells-only writer become `tools/living/screen.js` (layers with z-order, clipping, truecolor / 256 / ASCII, braille, resize). The console uses it unchanged (its tests prove it). | M |
| **LT-28** | **Panels and layout**: a grid of panels that re-flows by width (3 columns wide, 2 medium, 1 narrow), each panel a small module with `title, refresh(ms), read(), draw(box)`; keyboard focus, `Enter` opens a panel full screen, `?` help, Hungarian labels. | M |
| **LT-29** | **The first panels**, all from sources that already exist, **read from files by one long-lived Node process** (no PowerShell spawned per refresh: Avast blocks freshly started script processes, and old laptops pay for each): *Munkamenetek* (live Claude sessions, from `shared/vrg-events`), *Élő* (the console's map, small), *Git* (each work repo: branch, dirty, unpushed; as `vrg-git.ps1` counts), *Éjszaka* (night driver parts, `driver.log`), *Szerverek* (`vrg-servers.ps1 status`: ports up / down), *Mentés* (newest `Backup\logs\sync-*.json`, its age; off-site age), *Prompt* (last commands' states from LT-17). Each degrades to "nincs adat" when its source is absent (e.g. no H: while away). | L |
| **LT-30** | **Smart attention line** at the top: only what needs the Founder, ranked (a failed night part, a session waiting for permission, an unpushed branch older than a day, a backup older than 3 days, a server down that should be up). Rules in `dash/attention.json`, each switchable. | M |
| **LT-31** | **Places it lives**: full screen (START **C → M**; C → D is already "Saját driver készítése"), the right pane of the shared window instead of the console (switch), and a 1-row summary in the status band. Text graphics only; Sixel is parked (*RT-12, RT-21*). | M |

### Phase 6: Súgó, back-end help with typing (track F)

| WP | What | Size |
|---|---|---|
| **LT-32** | **Capability check and decision D2**: Windows PowerShell 5.1 has PSReadLine 2.0 (no prediction). Options: (a) install a newer PSReadLine for the current user (`Install-Module PSReadLine -Scope CurrentUser`; no admin, needs the PowerShell Gallery once, or an offline copy vendored and pinned); (b) make pwsh 7 the VRG terminals' shell (prediction, list view, plug-in predictors); (c) our own ghost text in 2.0. Recommended: **(b) for the terminals, (a) where 5.1 stays**, (c) never (it would fight PSReadLine's rendering). | S |
| **LT-33** | **Autofill (prediction)**: history prediction in inline or list view, a switch; the list view styled by the theme; history de-duplicated, and **secret-looking lines kept out of history** (the token / password / key patterns `vrg-git.ps1` already uses), via `-AddToHistoryHandler` **chained to PSReadLine's own sensitive-command filter, never replacing it**; a one-time scrub of the existing history file, with a backup, before prediction is switched on (secrets already in it would surface as ghost text) (*RT-15*). | S |
| **LT-34** | **VRG completers** (`Register-ArgumentCompleter`), **loaded lazily**: `vrgfx`, `vrgtheme`, `vterm <type>`, the GO codephrases, worktree names, `jobs\` folders, server ids and ports, START keys, `git` branches of the repo, Stack node ids from a **small prebuilt id list** (never `Stack/out/stack.json`) (*RT-10*). Accent-insensitive matching (`ekezet` → `ékezet`). | M |
| **LT-35** | **Autocorrect, suggest only** (*RT-3*): *off* / *suggest*: an unknown command gets a "did you mean `git`?" hint at the line end, and **`Tab` puts it into the line, where it can still be read and changed before Enter**. There is **no fix-on-Enter**: a command that ran cannot be undone, and short names are one letter apart from destructive ones (`rn` → `rm`). Candidates: Damerau–Levenshtein distance 1 for names under 5 letters, ≤ 2 above; the whole corrected line goes through the analyser and the danger rules; **never suggests a verb that removes or changes things** (Remove, Clear, Stop, Set, Format, rm, del, mv, …). A learned list holds only corrections the user accepted (`vrg-assist-learned` v1). Never touches arguments or paths. | M |
| **LT-36** | **Abbreviations** (as fish has): `gst` → `git status`, expanded on Space so the full command is visible before Enter; a small list in `assist/abbr.json`, editable in `vrgfx menu`. | S |
| **LT-37** | **Danger preview**: for a command on the danger list, a one-line plain-Hungarian summary under the line of what it will do ("17 fájlt töröl a `jobs\…` alatt" when it can count, or the rule's text), tied to the Enter gate of LT-13. | M |
| ~~LT-38~~ | **Parked:** cmd.exe effects through Clink (GPL-3.0, an extra runtime; only if Q7 says cmd is still used daily) (*RT-21*). | — |

---

## 7a. Phase 7: hardening and release (track G), and the order

| WP | What | Size |
|---|---|---|
| **LT-39** | Performance pass on the laptop: latency per key, start-up, paste, CPU idle, the console's frame time; auto-degrade (fewer particles, no motion) when a frame or key misses its budget twice. **The Windows 8 laptops get text marks only** (no VT: no effects, no console, no dashboard), stated in the README (*RT-11*). | M |
| **LT-40** | Compatibility matrix and its tests: WinPS 5.1 + PSReadLine 2.0 / 2.3, pwsh 7.4+, conhost / WT / VS Code's terminal, Vi mode, IME input, **every bound chord on the Hungarian layout** (*RT-5*), a screen reader on (all effects off, marks as text), an elevated shell (nothing loads), Linux pwsh (for the cloud tests). | M |
| **LT-41** | Docs, START, Asztal: README per module, `vrg-menu.json` (C → P, C → L unchanged; new C → W, C → M), `vrg-catalog.json`, `check-start`, `check-catalog`, the Kapu rebuild, and the plan's own page in the Archive. | S |

**Order and dependencies:**

```
Phase 0 (LT-0.x; LT-0.6 and LT-0.7 are gates) ─► Phase 1 (LT-1…9) ─► Phase 2 (LT-10…14) ─► Phase 3 (LT-15…19)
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
| Q4 | Autocorrect: is *suggest + Tab to accept* enough? (fix-on-Enter was dropped after the red team, RT-3) | yes |
| Q5 | May the prompt events ever carry command text (for your own screen only)? | no by default; an opt-in switch |
| Q6 | The Műszerfal: the terminal view of the existing Irányítópult (START D), or its own thing? And by default in the shared window's right pane? | terminal view of the Irányítópult; right pane by default |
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

Two passes: **A-n** by the author while writing (checked against the code), **RT-n** by an independent reviewer that got
only the plan and the code. Where both found the same thing, the RT id is kept. Every claim that rests on the code was
checked (`file:line` on branch `remote/2026-12`); the ones marked *(verify)* rest on general knowledge of PSReadLine,
Windows Terminal or fonts and are checked in the WP that takes them. L/M/H = likelihood / impact.

### 9.1 Severe (would lose input, run the wrong command, or leak)

| Id | Lane | Attack | L/I | Fix | Taken by |
|---|---|---|---|---|---|
| RT-1 | R4 | `vrgfx install` writes the dot-source line into the per-user profiles, which also load in an **elevated** shell of the same user; a non-elevated Claude session that edits `tools/living/*.ps1` then runs code as admin. Every new module (analyser, prompt, assist) widens it. | M/H | profile line skips an elevated token; VRG Master with `-NoProfile` | LT-0.6 |
| RT-2 | R1 | The Enter-gate's one-key `I/N` confirm reads the next queued key: a paste whose next line starts with "i" confirms `rm -rf`. | M/H | drain input, refuse while keys wait, a non-text chord | LT-13 |
| RT-3 | R1 | Autocorrect "fix on Enter" runs a command that cannot be undone; distance ≤ 2 turns `rn x` into `rm x`; the danger check looked at the target name, not the whole line. | M/H | fix-on-Enter dropped; suggest + Tab only; no destructive verbs; whole line checked | LT-35, LT-11 |
| RT-4 | R2 | The non-blocking promise had no mechanism: OnIdle ticks about every 300 ms (`vrg-prompt.ps1:20`), too slow for 18–22 ms frames; a second thread races PSReadLine. LT-3's "byte-identical" contradicted LT-4. | H/H | spike first, a gate; two-step acceptance; comet off by default | LT-0.7, LT-3, LT-4 |
| A-1 | R1/R2 | **Today's Enter comet delays every command** by up to ~176 ms: it plays inside the Enter handler before `AcceptLine` (`vrg-prompt.ps1:346`, sleeps at `:296`). | H/M | Enter does nothing before the command runs | LT-4, LT-12 |
| RT-8 | R4 | The phone server broadcasts every source's events (`living.js:359-365`), binds `0.0.0.0` by default (`:354`), labels on; a prompt source would stream the typing rhythm to any token holder. A hash of a command name is reversible. | M/H | kinds only; prompt lane excluded in code with a test; default bind 127.0.0.1 | LT-17 |
| RT-15 | R4 | `-AddToHistoryHandler` can replace PSReadLine's own sensitive-line filter *(verify)*; secrets already in the history file would come back as ghost text on a shared screen. | M/H | chain, never replace; scrub with a backup first | LT-33 |

### 9.2 Serious (breaks for some users or machines)

| Id | Lane | Attack | L/I | Fix | Taken by |
|---|---|---|---|---|---|
| RT-5 | R3 | On the Hungarian layout AltGr = Ctrl+Alt; `Ctrl+Alt+f` (`vrg-prompt.ps1:349`) may swallow the character AltGr+F types *(verify)*; LT-19's `Ctrl+Alt+L` likewise. | M/H | chord audit; chords outside the AltGr map | LT-0.6, LT-19, LT-40 |
| RT-6 | R7 | Moving the `.ps1` files breaks installed profile lines silently (`prompt-profile.ps1:9`, behind `Test-Path`); re-install says "már benne van" and does not repair it. | H/M | stub at the old path; install repairs a stale line | LT-0.3 |
| RT-7 | R2 | The analyser on the idle tick blocks keys: `Test-Path` on a sleeping or vanished drive (the H: SSD has dropped off the bus before), provider paths, `Get-Command` autoloading modules; a background cache cannot see session functions. | M/H | Fixed drives only, cached; cache-only command lookup; work split per tick | LT-11 |
| RT-9 | R1 | One settings file, many writers: each window saves its whole object (`vrg-prompt.ps1:72-75`), last writer wins, unknown keys dropped; renaming v1 to `.bak` strands older copies (OTG). | M/M | per-key merge, atomic write, v1 left in place, defined layering | LT-2, LT-5 |
| RT-10 | R2 | The bench measured captured output, not conhost's real VT cost; nothing budgeted shell start-up as modules pile up. | H/M | real-console bench; ≤ 150 ms start-up; lazy loading | LT-0.4, LT-34 |
| RT-11 / A-2 | R3 | Windows 8 conhost does not interpret VT *(verify)*: escape codes would print as garbage; `Enable-VrgFxKeys` checks PSReadLine, host and Vi mode, not VT (`vrg-prompt.ps1:313-316`). | M/M | VT gate; Win8 = text marks only | LT-0.6, LT-39 |
| RT-12 | R6 | START clashes: **C → D is already "Saját driver készítése"** (`vrg-menu.json:383`) and top-level **D "Irányítópult"** is already a dashboard. | H/M | C → W and C → M (free); decide Műszerfal vs Irányítópult first | LT-15, LT-26b, LT-31 |
| RT-13 | R3 | `vrg-term.ps1:206` defines its own `global:prompt`; a second one depends on load order. | M/M | one prompt provider, vrg-term delegates | LT-23 |
| RT-14 | R4 | Writing WT's `settings.json`: JSONC, rewritten by WT itself, already holds the VRG profile; colours into `vrg-ui.ps1` would break its ASCII rule. | M/M | fragment or managed block; colours into the JSON `ui` block | LT-21 |
| RT-16 / A-3 | R5 | Cry-wolf: a pause at `gi` turns amber; a danger band on every `git reset --hard` is ignored within a week. | H/M | judge after the first space; danger silent unless the gate is on; false-positive rate on the fixtures | LT-11, LT-12, LT-14 |
| RT-17 | R1/R2 | A 50-line paste in conhost goes key by key through the handlers, the Enter comet on every line: about 9 s of stall. | M/M | burst detection suppresses effects; paste in the bench | LT-0.4, LT-4 |
| A-4 | R5 | The marks can read as a safety guarantee; they are advice, and the terminals' deny lists guard Claude, not the shell. | M/M | said plainly in README and `vrgfx` | LT-14b |

### 9.3 Moderate (scope, cost, polish)

| Id | Lane | Attack | L/I | Fix | Taken by |
|---|---|---|---|---|---|
| RT-18 | R5 | Idle-diff sparks arrive ~300 ms late and never during fast typing; the red "recoil" on Enter breaks the 0 ms budget; continuation lines get no effect. | M/L | letters stay bound, idle only for symbols; recoil on the next prompt | LT-9, LT-12 |
| RT-19 | R6/R4 | The custom font: stays OFL with whatever is drawn into it, Reserved Font Names differ per base *(verify)*, per-user fonts and conhost *(verify)*, private-use signs show as empty boxes outside our font. | M/M | stock font first (S); VRG Mono parked | LT-24 |
| RT-20 | R7 | Windows CI costs more minutes, its PSReadLine is not 2.0, and the selftest runs unbound (`VRG_FX_NOBIND`): it cannot test chords. | M/L | path-filtered trigger; binding stays a laptop check | LT-0.5, LT-40 |
| RT-21 | R6 | 41 WPs (first draft) for a feature that is partly decorative; least value: Clink (GPL-3.0), pixel shader, Sixel, mood link, new triggers. | H/M | parked or marked first-to-cut | LT-38, LT-22, LT-31, LT-18 |
| RT-22 | R4 | The phone token travels in the query string and is printed; on travel Wi-Fi with `0.0.0.0` the exposure grows with every new source. | L/M | default 127.0.0.1, `--lan` to open, token rotation documented | LT-17 |
| A-5 | R7 | The code lives on `remote/2026-12`, this plan on a `main`-based branch; building before the merge would fork the work again. | H/M | LT-0.1 first; build branches start from the merged `main` | LT-0.1 |

### 9.4 What the review says to keep

Principle 1 (the buffer is never touched, except a visible Tab-accepted suggestion); quiet by default, reduced motion,
shape + colour; `{format, version}` on every file; read-don't-copy for GPL / AGPL sources; a latency baseline before
features; the honest D2 (PSReadLine 2.0 has no prediction; no ghost text of our own); the phone sends events only.

### 9.5 Verdict

**Sound direction, and buildable once Phase 0 lands.** The first draft promised a timing it had no mechanism for and
left four ways to lose input or leak; all four now have a WP and two of them are Phase 0 gates (LT-0.6 guards,
LT-0.7 animation spike). Nothing in Phase 1 starts before those two are green. Seven items were cut or parked
(fix-on-Enter, Clink, pixel shader, Sixel, VRG Mono, the mood link as first-to-cut, the second dashboard), The plan
now holds **49 active WPs** (7 of them in Phase 0) over 8 phases (0–7) and 4 milestones; LT-18 is the first to cut if
time runs short.
