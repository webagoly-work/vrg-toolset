# Kokpit (PromptHarness)

A control board that dresses a prompt. You pick switches, and each one writes a detailed rule or method into the prompt.
It runs standalone (`node PromptHarness/serve.js`, port 8816, START O → P). The VRG Asztal's Vezérlő opens the same board from its
section 2 ("Kokpit megnyitása").

## The board, top to bottom

**Általános** (general):
- **Engedélyek** (permissions)
- **Szabályok** (rules: hard limits)
- **Irányelvek** (guidelines: soft preferences)

**Csatolmányok** (attachments), just under the general switches:
- files, pictures, links (`https://…`), plugins (`plugin:name`)
- agents (`.claude/agents/*.md`) and skills (`SKILL.md`), picked from a list

**Kategóriák** (the categories): a workflow from the first question to the power-user ones. The level switch (Alap / Haladó /
Pro) unlocks them.

| Step | Section | Level | Lands in the prompt |
|---|---|---|---|
| 1 | Feladat típusa (task type, pick one) | Alap | before the request |
| 2 | Kontextus: honnan induljon (where to start) | Alap | before |
| 3 | Kimenet formája (output form; a length slider) | Alap | at the very end |
| 4 | Munkamódszer (method) | Haladó | after the request |
| 5 | Ellenőrzés (verification) | Haladó | after |
| 6 | Átadás, jelentés (hand-off) | Haladó | at the very end |
| 7 | Szerep, nézőpont (role, pick one) | Pro | at the very top |
| 8 | Ügynökök, párhuzamosság (agents, parallel work) | Pro | after |
| 9 | Modell, erőfeszítés, keret (model, effort, budget: sliders) | Pro | before; the model also as `--model` |
| 10 | Haladó prompt-technikák (techniques; the structure slider: plain / headings / XML) | Pro | after |

Each section also takes your own lines ("＋ Saját sor"). At the Pro level, each section can be moved to another place in the prompt.

## Műszerfal (the instrument panel) and Súgó

The board has two views, switched in the top bar: **Műszerfal** (default, `instruments.js`) and **Lista** (the plain grid above).
On the Műszerfal every category is its own module in a Fényjel family colour, with a control that suggests what it does and a
live readout in its head (all from the same switches; nothing new is written into the prompt):

| Section | Control | Readout |
|---|---|---|
| Engedélyek | breaker panel of flip levers (striped = install, delete, commit, push) | access meter + padlock (+ shield when it asks first) |
| Szabályok | I/O rockers | shield with the number of hard limits |
| Irányelvek | push buttons with LED rings | compass rose, one spoke per guideline |
| Csatolmányok | cargo bay: six counted compartments, drag and drop | crate with the total |
| Feladat típusa | rotary selector (0 = none; click, wheel, arrows) beside its scale | the job's glyph |
| Kontextus | patch bay: jacks cabled to a bus | radar, one blip per source |
| Kimenet formája | length fader over an LED ladder + format ports | live preview of the answer's shape |
| Munkamódszer | rail with stations | route with the stops |
| Ellenőrzés | brass test points with probes | oscilloscope trace, n/8 |
| Átadás | tear-off tickets | the receipt printing its lines |
| Szerep | persona cartridges | the persona behind scanlines |
| Ügynökök | thread lanes with a flowing current | the threads forking |
| Modell, keret | three knobs (drag, wheel, arrows, click; Shift = back) + guarded switches | power gauge with a needle |
| Technikák | 3-way slide selector (¶ / H / `</>`) + IC chips | the chosen structure |

A section above the chosen level shows as a sealed hatch with a "Feloldás" button. Every switch keeps `kp-opt` + `data-opt`
(sliders `kp-slider`), so the Path view's hover links work in both views. Without `instruments.js` the Kokpit draws the Lista.

**Súgó** (the **i** switch in the top bar, `ws.ui.help`, on until switched off): a three-step welcome strip with the legend of
switch states, a guide box at the top of each column and one per module (what it is for, how to use its control, where its text
lands). With the Súgó off, a module's own **i** opens just its box.

## Placement

The finished prompt is assembled in this order:
1. The role.
2. Context, permissions and rules.
3. The request's first paragraph.
4. The attachments, where the request refers to them.
5. The rest of the request.
6. Method and verification.
7. The output form and the hand-off, last: they are read last and kept best.

## Conflicts

- **Opposite switches** block each other, both ways. A blocked switch is struck through, and its tooltip says why.
  - Clicking a blocked switch swaps it in: it goes on, and whatever blocked it goes off.
- **A switch that needs another** turns that one on too (dashed outline).
  - If the needed switch is blocked, the side panel shows a ⛔ conflict.
- **Combinations that work against each other** show as ⚠ in the side panel, each with a "Helyette: …" button.
  - Examples: a question with commit rights; "code only" with a summary; haiku with very deep thinking.

## Prompts in sequence

- "＋ Közbeszúrt prompt" is sent shortly after the first one, while it still runs.
- "＋ Utóprompt" is sent when the first one has finished.
- Click a prompt box: the board then acts on that prompt. Every prompt has its own switches.
- A new prompt starts with the general switches of the current one.

## Templates and saving

- **Templates:** nine common combinations, plus your own ("☆ Mentés sablonként").
- **Bookmark:** "🔗 Link" puts the current switches in the URL (`#k=…`).
- **⇅ menu:** saves your templates or the whole workspace to a file, and loads them back.
  - Formats: `vrg-harness-preset` / `-presets` / `-workspace`, all version 1. Any other format is refused.
  - **Driver-feladatsablon letöltése (.md):** the finished prompt as a task template for `tools\driver` (the `{{…}}` placeholders
    in the request are kept; the driver fills them per run). A driver spec can also name a template by id or name
    (`"kokpit": "p.review"`); see `tools\driver\README.md`.
- **Where the work is kept:** standalone, in the browser's localStorage; in the Asztal, in the Vezérlő's pane state (a `file://`
  page has no localStorage).

## Útvonal (the Path view)

The **Útvonal** switch in the top bar draws the prompt as a current running into the Claude session. The prompt passes nine stations:
- Kokpit-szakaszok
- Ütközések
- Előszűrő
- Mappa / CLAUDE.md
- Hookok
- Engedélyek
- Skillek / GO
- Memória / Verem
- Claude

How the stations look:
- **Lit:** the station applies.
- **Hanging off the wire:** the station does not apply.
- **Hollow, "nem ismert":** the station has no source here.
- **Amber:** a warning.
- **Red:** a conflict.

Using it:
- **⇅ / ⇆** puts the path under the board or down its right edge.
- **The strip** under the path shows the finished prompt's parts in order, each as long as its text.
- **Hovering a station** shows its items.
- **Hovering** links the strip, the stations and the switches.
- **A click on a station** gives a one-line explanation and scrolls the board to its section. Nothing on the path changes a switch.

Where the stations get their data:
- **Standalone:** only the board is known.
- **In the Asztal's Vezérlő:**
  - The Előszűrő's verdict on the finished prompt fills the Előszűrő, the folder, GO and Stack stations.
  - The Claude Code settings fill the hooks and the start mode.
- **With the Kokpit closed** (and Útvonal on), the Vezérlő's first section shows the same path as a small strip.

## Output

The finished prompt can be edited by hand ("↺ Újra a kapcsolókból" throws your edits away). The target changes the text:

| Target | What changes |
|---|---|
| Asztali app / CLI | Paths, agents and skills by name. |
| Telefon / távoli | The same, with a warning when the prompt is long. |
| Böngésző (claude.ai) | No paths, agents or local skills. Notes say what to upload by hand. |

Buttons:
- **⧉ Másolás:** copies this prompt.
- **⧉ Mind:** copies every prompt, each marked with when to send it.
- **⤓ Letöltés:** downloads it.
- **🗀 Mappába:** saves to a folder you pick once. It is remembered on this computer; Shift+click picks a new one.
- **→ Vezérlőbe** (in the Asztal): puts the prompt in the Vezérlő's box. From there it still goes through the Előszűrő.

Later: an embedded Claude Code / cmd / PowerShell terminal next to the output.

## Szótár (the dictionary)

`szotar/` is the board's dictionary: every prompt word, setting and powerword with its working meaning (what it does, when, an
example, its strength: powerword / strong / weak, side effects, what it pairs or clashes with, the Kokpit switch, the evidence
and the sources), an insight chapter on why the words work (from the Torony analysis of the first Dev Nights) and a starter's
guide from the first prompt to a full harness. Open it at http://localhost:8816/szotar.html (the **Szótár** link at the
bottom right of the standalone board).

| File | What it is |
|---|---|
| `szotar/szotar.json` | The entries (`{ format: "vrg-szotar", version: 1 }`): the source. |
| `szotar/SZOTAR.md` | The readable form: guide and insight by hand, the entry chapter generated between the markers. |
| `szotar/build.js` | Checks the JSON (every `kokpit` id against `catalog.js`) and writes the entry chapter; `--check` for CI. |
| `szotar/szotar-lib.js` | Validate, search, render (Markdown and escaped HTML); shared by the page, the build and the test. |
| `szotar/szotar.html` | The page: search and family filter. |

After changing `szotar.json` or renaming a switch in `catalog.js`: `node PromptHarness/szotar/build.js`.

| File | What it is |
|---|---|
| `catalog.js` | Every switch as data: the text it writes, where it goes, what it excludes or needs, the softer conflicts, the templates. |
| `engine.js` | The rules, the assembly, the exports and the file formats. No DOM, no I/O. |
| `cockpit.js`, `cockpit.css` | The board. |
| `lists.js` | Agent and skill names. |
| `serve.js`, `index.html` | The standalone page. |
| `path.js`, `pathview.js`, `env.js` | The Path view (WP-68): its model, its drawing, and the settings reader main uses (names only). |

Tests: `node --test PromptHarness/test/engine.test.js PromptHarness/test/path.test.js PromptHarness/test/instruments.test.js
PromptHarness/test/szotar.test.js`, and `Dashboard/test/wp-64.test.js` /
`wp-68.test.js` for the Asztal side.

**Standalone Szótár.** `node PromptHarness/szotar/standalone.js` builds `PromptHarness/szotar/dist/szotar.html`: one file
(about 120 KB) that opens from `file://` with no server. Tabs: Szócikkek (search and family chips, the same renderer as
szotar.html), Kezdő útmutató and Miért működnek (SZOTAR.md's two chapters); a switch name in a chapter jumps to its entry.
The output is not committed; rebuild after szotar.json or SZOTAR.md changes. Test: `PromptHarness/test/szotar-standalone.test.js`.
