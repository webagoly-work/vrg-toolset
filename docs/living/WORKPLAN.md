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

## Guidelines (Founder)

Rules for all later LIVING-CODE work, in the Founder's words, each with a one-line reading. Set in the Fjord planning
session (Dev Night 2026-12-13/14).

**G1. A typographic layer on the Living line.**
> "I want to add another layer towards the overall Living line of Terminal project on top of utilizing colour coding
> certtain thing combined with simple animations, and with clever use of using different fonts and typographical
> tricks to visually help users in quickly understanding the processes happening in Terminal windows."

Reading: next to colour and animation, typography (font, weight, slant, case, rules, chips, alignment) becomes a
first-class way to show what is happening in a terminal window.

**G2. The base look is qntm.org.**
> "for the overall or base look, I like this design [three qntm.org screenshots] as a base, with simple clear fonts,
> clever use of formatting for differencial meaning/context, as well as word specific formatting to embed meaning."

Reading: black ground, one plain clear font, white text, a single accent colour (orange) for what is live or actionable,
bold headings over a thin dotted rule, italic for voice and quotation, strikethrough for what is no longer true (kept
visible), indented italic for set-apart passages. Formatting marks *context* (block level) and *meaning* (word level).

**G3. Meaning over formatting, the Ra convention.**
> "take a look for inspiration to recreate something in its meaning and form as it states on these pictures, given
> this text its form within the creation of visual formatting of text [three pages on the language of magic in Ra]
> (obviously not directly anything, just the spirit of meaning-over-formatting over text phylosophy behind that."

Reading: each format means exactly one thing, and the reader can learn the code. Ra's own example: a word that is
**used** (takes effect) sits in a monospace chip, a word only **mentioned** sits in quotes, a bound name is in
CAPITALS. In a terminal that maps to, for example, a command that ran vs a command talked about. Spirit only, no copy.

**G4. The aim.**
> "transform how these terminal windows visually from blocky piles of text blurring together with every formatted
> almost the same as everything else into a visually appealing, easy to visually tell apart text layout."

Reading: the test of every batch in this layer is whether two kinds of output can be told apart at a glance, without
reading them.

**G5. The main target is a Claude Code session.**
> "lets take a look at sessions like ours, which is the main target of the terminal project"

Reading: the layer is built first for Claude Code CLI windows in Windows Terminal; the living console, prompt and
launcher follow with the same vocabulary.

**G6. Every running state is visible: that it runs, what kind, which step.**
> "Picture shows a process is running, and its type is scan - both fact should be indicated visually. a sub task or a
> step is running, also should be indicated."

Reading: three separate visual facts: *running* (motion), *type* (scan, build, edit, test, ...: colour or glyph),
*current step* (a sub-line under it).

**G7. Technical text stays technical; sentences to the user get the elegant forms.**
> "Technical data parts of the text should be overall left more technical like currently, with the basis font reference
> designed for normal, to-user sentences - which uses more elegant forms of visual differencials to help quickly make
> out the summary or overal shape of the text by outlining, "code text" boxing certain key words"

Reading: two registers. Commands, paths and output keep the plain monospace look; prose meant for the person gets the
qntm treatment (G2): outline, rules, emphasis, and code chips on key words.

**G8. A VRG dictionary flags the key words.**
> "with every word that is VRG relevant, often used or practical to include in a dictionary behind the code that
> automatically flags these words to be reformatted when they appear"

Reading: a maintained word list (tools, codephrases, START keys, devlines, repo parts, Hungarian terms) behind the
renderer; a listed word in to-user prose is drawn as a chip, automatically.

**G9. Colour vocabulary and ground.**
> "The colours that differentiate either by coloured texts or coloured outlines, or highlighting of the whole or parts or
> key words of the texts. Also, the whole background colour of the terminal window should be simple discreet, dark
> themed colour gradient, complementing the above design idea."

Reading: colour works on three scales (a word, a part, a whole block) and as text, outline or background. The window
ground is a quiet dark gradient, not flat black and not busy.

**G10. One shared Munkamenet canvas for all sessions.** (Relayed by Tower for the Founder, 2026-12-15; the Founder's own
words were not passed on.)
> "do not open new VRG Munkavaszon / Munkamenet browser tabs or start another SessionCanvas server. One shared canvas
> runs at http://localhost:8810/ and lists every running session. [...] one shared Munkamenet for all running sessions,
> never a new instance per session."

Reading: no Living Code batch opens its own canvas tab or starts a SessionCanvas server; anything that shows sessions
feeds or links to the one canvas on port 8810.

**G11. Two faces: natural for conversation, technical for the machine.**
> "try to find more font types that could still be used like powershell - and/or add text-features to add a secondary
> differenciating element between these two differnet font types to further the visual distinction. the most natural
> looking one sshould be the conversational texts"

Reading: inside one terminal, sentences to the person and technical text use two visibly different faces, and a second
text feature (colour, underline style, a margin bar, a tint) makes the difference unmistakable. The conversational face
is the more natural one. (Decided with: Yes / No stay the engine's; the mod lives in the repo. See L3 decisions.)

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


## Later phases

### L3. The typographic layer on Claude Code windows (DRAFT, round 2, 2026-12-14)

**Goal.** A Claude Code window you can read by its shape (G4): what runs and what kind (G6), permission asks as one
outlined card with the tool's type, a TL;DR and folded code, prose in the qntm register with VRG words in chips (G7, G8),
on a quiet dark gradient (G9). Status: draft; waits on the typography scout (`TYPOGRAPHY-RESEARCH.md`) and the three open
questions below.

**How it can be built (checked 2026-12-14 against this Claude Code build's mod API, 2.1.346).** Claude Code takes
*mods*: a hooks module whose `ui.render` hooks redraw named parts of its own interface. That is the route: no PTY
wrapper, no screen scraping, our own code, loaded with `claude --plugin-dir <folder>`.

| Founder's example | Render site | What a mod can do | Limit |
|---|---|---|---|
| Process running + its type (scan) | `Spinner`, `ToolProgress`, `AbovePrompt`, `StatusLine` | type glyph + colour, a step sub-line, simple motion | - |
| Step / sub-task running | `ToolUse`, `ToolGroup`, `AgentRow` | a step line under the running call | - |
| Permission ask as one outlined, coloured block | `Ask` | a card drawn **above** the engine's dialog: background, border, type colour | the command text and the Yes / No options are drawn by the engine alone ("its answer authorises an action"); a mod cannot restyle them |
| Tool type as 8-bit / pixel art in the box | `Raster` (cell grid, 1024 colour pairs) | a small pixel icon per tool (PowerShell, Bash, Edit, Web, MCP, Agent) | terminal only |
| A different font in the block | - | not possible in a terminal: one font, one size per window | substitutes, see question 2 |
| Code smaller, a toggle unfolds it | `ToolUse`, `ToolResult`, `CodeBlock` + `Button` | folded to one dim line + `[ kibont ]`, unfolded on press | real smaller size not possible (one size) |
| TL;DR line at the bottom of the card | `Ask` (`tool`, `input`, `reason`) | a one-line, type-first summary | must not claim more than the input shows |
| Yes / No visually distinct | - (engine) | a legend in the card above; the engine's own dialog colours come from a Claude Code **theme** (`~/.claude/themes/<slug>.json`, token `permission` and others) | layout and font stay the engine's; see question 1 |
| VRG words boxed as chips | `AssistantMessage`, `Markdown` | text rewrite in the drawing only (the stored message stays) | - |
| Dark gradient ground | `Underlay` (fullscreen mode), WT `backgroundImage` | a generated gradient | WT image is a terminal setting |

Text styles a mod has on the terminal: colour, background colour, bold, italic, underline, strikethrough, dim, inverse,
borders on boxes. No font family, no size.

**Batches (in order).** Each carries the four Gear Up arms.

**L3.0 Spike: the mod on this build.** Size S. Depends on: none.
- ↑ What to do: a minimal mod in `tools/living/mod/` that touches each render site in the table (Ask card, ToolUse fold
  with a Button, AssistantMessage chip, Raster icon, Underlay, Spinner) with placeholder content; run it in a throwaway
  `claude --plugin-dir` session.
- → What comes back: `docs/living/TYPO-SPIKE.md`, the table above with each row confirmed or refuted and a screenshot
  per site; the mod skeleton committed.
- ↓ What it may do: write `tools/living/mod/` and `docs/living/`; start a test Claude session with the flag; no change to
  user settings or `~/.claude`.
- ← How hard: Medium; time-boxed to 2 h; a refuted row is a result, not a failure.
- Tests: `claude plugin validate tools/living/mod`, `claude plugin test tools/living/mod` green. Acceptance: every row
  has a verdict.

**L3.1 The vocabulary: one meaning, one format.** Size S. Depends on: L3.0.
- ↑ What to do: `tools/living/typo.json` (`{ "format": "vrg-typo", "version": 1 }`): roles (running, type colours per
  activity, step, ask card, chip, used vs mentioned, superseded, accent, technical, prose), each with its colour, weight,
  slant, border; the palette in the qntm spirit (black-to-dark ground, white text, one orange accent, a secondary hue per
  tool type). A reader in Node and in the mod. Hungarian captions. From it, one Claude Code theme JSON per terminal type
  (`claude` accent, `permission`, `userMessageBackground`, subagent colours; scout idea 2), generated, so the windows of
  the terminal family differ at a glance.
- → What comes back: the JSON, its reader, a `docs/living/TYPO.md` legend page (one line per role, drawn in its own style
  by `node tools/living/typo.js --legend`).
- ↓ What it may do: `tools/living/`, `docs/living/`.
- ← How hard: High on design, light on code.
- Tests: reader refuses an unknown `format`; every role has all fields; contrast check of each colour on the ground.
  Acceptance: the Founder approves the legend.

**The two faces (G11), from the font scout (TYPOGRAPHY-RESEARCH.md section 6, 2026-12-15).** Fixed in L3.1:

| Register | Face | Second feature | Why |
|---|---|---|---|
| Conversational (to the person) | Cascadia Mono **Italic** with `ss01` = its cursive forms (bundled with the portable WT; all Hungarian accents incl. ő ű) | a lighter text colour step and a thin `▏` margin bar in the accent | the cursive reads as handwriting next to the upright mono: the more natural face |
| Technical (commands, paths, output) | Cascadia Mono upright, as now | the dimmer base colour; chips on a dark-grey ground for what ran | keeps the machine look |
| Labels only (card titles, type names) | Unicode sans letters (𝖯𝗈𝗐𝖾𝗋𝖲𝗁𝖾𝗅𝗅) | small caps where it fits | no ő ű, breaks copy and search: never for sentences |

How: the WT profile gets `font.features: {"ss01": 1}` (`ss01` exists only in the italic files, so the upright text is
unchanged) and `intenseTextStyle: "bold"`; the mod draws conversational text with `italic: true` (a Text prop on the
terminal surface, checked in the 2.1.346 types). L3.0 confirms on screen that WT picks the bundled italic and that the
AssistantMessage rewrite keeps markdown intact.

**L3.1b Optional second font.** Size S. Depends on: L3.1 approved, the Founder's yes.
- ↑ What to do: try Victor Mono (the most distinct cursive italic) or Recursive Mono Casual, both OFL-1.1, from the portable
  WT folder; check ő ű, cell widths and that WT loads a font from its own folder; keep Cascadia as the fallback.
- → What comes back: a side-by-side screenshot of the three options and a recommendation; the font files only after the
  Founder picks.
- ↓ What it may do: download into a scratch folder; write `docs/living/`; no system font install, no settings change
  before the pick.
- ← How hard: Light.
- Tests: an accent test line (`árvíztűrő tükörfúrógép ÁRVÍZTŰRŐ TÜKÖRFÚRÓGÉP`) renders in both faces. Acceptance: the
  Founder picks one.

**L3.2 Running, type, step.** Size M. Depends on: L3.1.
- ↑ What to do: classify the current activity from tool calls (read-only scan, edit, build, test, run, research, agent,
  git) by rules; draw a type glyph + colour and a living pulse on the Spinner / AbovePrompt row, and the current step
  (the running tool's description) as a sub-line.
- → What comes back: the rows in the mod; the classifier table in `TYPO.md`.
- ↓ What it may do: `tools/living/mod/`, `docs/living/`.
- ← How hard: Medium.
- Tests: classifier unit tests on recorded tool-call inputs; `claude plugin test`. Acceptance: on a scan, an edit and a
  build the three facts of G6 can be told apart without reading.

**L3.3 The permission card.** Size M. Depends on: L3.1, L3.0 (Ask confirmed).
- ↑ What to do: at `Ask`, one full-width card on the tool type's background: a pixel icon (Raster, 6x3 cells, one per tool
  type, own art), the tool name in the card's title style, a fold of the command (L3.4), and at the bottom a one-line
  TL;DR: type first, then what it touches (e.g. "Olvasás: a feladat kimenete és a TEMP mappa"), from `input`,
  `description` and `reason`, rule-based. A legend line for the engine's options below.
- → What comes back: the card; the icon set (`tools/living/mod/icons.json`).
- ↓ What it may do: `tools/living/mod/`, `docs/living/`. Never answer or alter the permission decision.
- ← How hard: High.
- Tests: card snapshot per tool type; TL;DR rules against recorded inputs (never empty, never longer than one line).
  Acceptance: the Founder's example (PowerShell read of a temp folder) reads as one block with type, icon and TL;DR.

**L3.4 Folding technical text.** Size M. Depends on: L3.1.
- ↑ What to do: long commands, tool results and code blocks fold to one dim line (`▸ PowerShell · 4 sor · 312 karakter`)
  with a `[ kibont ]` / `[ összecsuk ]` Button; a threshold and a switch for all.
- → What comes back: the fold in ToolUse, ToolResult, CodeBlock.
- ↓ What it may do: `tools/living/mod/`, `docs/living/`.
- ← How hard: Medium.
- Tests: fold and unfold keep the text byte-equal; threshold edge cases. Acceptance: the Founder's example's four lines
  show as one until pressed.

**L3.5 The VRG dictionary and chips.** Size M. Depends on: L3.1.
- ↑ What to do: `tools/living/lexicon.json` (`vrg-lexicon` v1) built by `node tools/living/lexicon.js` from the START
  registry, the catalog, `docs/desktop/GLOSSARY.md`, the codephrases, devline names and tool folders, plus a hand list;
  in to-user prose a listed word becomes a chip; Ra's rule kept: a command that *ran* is a chip, a command only *talked
  about* stays in quotes; bound names (START keys, codephrases) keep their CAPITALS.
- → What comes back: the builder, the lexicon, the AssistantMessage rewrite.
- ↓ What it may do: read the repo; write `tools/living/`, `docs/living/`.
- ← How hard: Medium.
- Tests: no chip inside code spans or paths; word boundaries with Hungarian accents; the lexicon rebuilds the same.
  Acceptance: a sample reply shows its VRG words boxed and nothing else.

**L3.6 Prose register (qntm).** Size S. Depends on: L3.5.
- ↑ What to do: in AssistantMessage, headings bold over a dotted rule, the orange accent only for what needs the person
  (a question, an action), italic for quotation, strikethrough for superseded statements.
- → What comes back: the rewrite rules in the mod; examples in `TYPO.md`.
- ↓ What it may do: `tools/living/mod/`, `docs/living/`.
- ← How hard: Medium.
- Tests: snapshot of three recorded replies. Acceptance: G4 on a real long reply.

**L3.7 Ground and rollout.** Size S. Depends on: L3.1-L3.6.
- ↑ What to do: a dark gradient PNG made by our own script from the palette, offered as the VRG profile's
  `backgroundImage` in the portable Windows Terminal settings (after the Founder's yes) and drawn at `Underlay` in
  fullscreen; the terminal family (`launcher/terminals/vrg-term.ps1`) passes `--plugin-dir tools/living/mod`; a START
  entry and catalog entry; a `/tipo` command switches the layer and its parts.
- → What comes back: the gradient, the launcher change, START + catalog entries.
- ↓ What it may do: `tools/living/`, `launcher/`, `docs/`; the WT settings change only when approved.
- ← How hard: Medium.
- Tests: `node tools/check-start.js`, `node tools/check-catalog.js`, `launcher/test/terminals.test.js`,
  `-DryRun` shows the flag. Acceptance: a fresh Dev terminal opens with the layer on.

**Scout findings folded in** (`docs/living/TYPOGRAPHY-RESEARCH.md`, 2026-12-14): Windows Terminal renders strikethrough,
overline and underline styles with their own colour (extra channels for L3.1); it has one font per profile and no text
sizing (OSC 66 is kitty-only); `$PSStyle` needs PowerShell 7.2+, so the 5.1 prompt keeps raw escapes; OSC 133 command
marks from the living prompt give WT scrollbar marks by exit code (a later prompt batch); tonsky's rule: four or five
highlighted roles per window, the rest plain.

**Decisions (Founder, round 3, 2026-12-15).**
1. **Yes / No stay the engine's.** > "1, yes, let it." The card above carries type, icon, TL;DR and a legend; the
   dialog's colour comes from the theme. No PTY wrapper.
2. **Two faces in one window.** > "try to find more font types that could still be used like powershell - and/or add
   text-features to add a secondary differenciating element between these two differnet font types to further the
   visual distinction. the most natural looking one sshould be the conversational texts"
   Reading (GUIDELINE G11): conversational text and technical text get two visibly different faces available inside a
   terminal, each backed by a second text feature; the conversational face is the most natural-looking one. The pairing
   is chosen from the font scout (TYPOGRAPHY-RESEARCH.md, section on the second face) and fixed in L3.1; any font install
   goes into the portable WT folder as its own batch (L3.1b).
3. **The mod lives in the repo.** > "3. sure" Source in `tools/living/mod/`, loaded by the terminal family's launcher
   with `--plugin-dir`.

**Paste-ready -Plan for a devline** (questions answered 2026-12-15): `L3.0 spike (2h box) -> L3.1 vocabulary + two faces -> [L3.1b second font, optional] ->
L3.2 running/type/step -> L3.3 permission card -> L3.4 folding -> L3.5 lexicon + chips -> L3.6 prose register ->
L3.7 ground + rollout. Per batch: tests in tools/living/mod (claude plugin validate/test) + node --test tools/living,
log.md line, commit on dn/<code>. Never change the permission decision.`
