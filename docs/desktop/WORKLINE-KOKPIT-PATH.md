# Workline: the Kokpit's Path view (prompt path builder)

*Written 2026-11-29 for a main-session build. The next free WP after the Vezérlő line; take the number that `docs/desktop/LOG.md`
shows free at the start (WP-65 was left for the Vezérlő line, WP-66 is taken).*

## What the Founder asked for

An optional view in the Kokpit (WP-64, `PromptHarness/`, also opened from the Vezérlő's section 2), switched on with a toggle. It
draws:

- the current state of the prompt: what is in it right now, and in what order;
- the path the prompt travels, with every harness element along that path ticked (or not) as it applies.

"A simple representation will suffice, but keep it in line with the other styles": one horizontal or vertical path, stations on
it, ticks on the stations. No new design system.

## The picture: the prompt as a circuit through the board

This uses the distribution-board metaphor (see "Naming" at the end). The prompt is the current. It enters at the left and leaves at
the right into a Claude session. Each station is a device on that circuit. A device whose condition holds is ticked (lit). A device
that is switched off or does not apply stays dim, and the path visibly passes it by.

```
 Kérés ─▶ [Kokpit sections] ─▶ [Előszűrő] ─▶ [Mappa / CLAUDE.md] ─▶ [Hookok] ─▶ [Engedélyek] ─▶ [Skillek / GO] ─▶ [Memória / Verem] ─▶ Claude
           ✓ Szabályok 3          ✓ context     ✓ repo (VRG)          ✓ worklines   ✓ dontAsk?     · none              ✓ stack_search
           ✓ Ellenőrzés 2         score 0.74    · free folder         · prefilter   · bypass       ✓ GO MOBILE
           · Ügynökök
```

Under the path, a slim **prompt strip** shows the assembled prompt's slots in order: head → pre → request → mid → post → tail. Each
slot is a segment whose width follows its length, labelled with the sections feeding it. Hovering a segment highlights the switches
that wrote it, and hovering a switch highlights its segment.

## Stations: what each tick is read from (no guessing)

Every tick must come from a real source. A station with no source yet is drawn as "unknown" (hollow), never as ticked.

| Station | Ticked when | Source |
|---|---|---|
| Kokpit sections | the section has at least one switch on; the count is shown | `PromptHarness/engine.js` workspace state |
| Conflicts | `check()` reports none (amber with a count when soft, red when hard) | `engine.check` |
| Előszűrő | the verdict (context / independent / unsure), score vs threshold, the anchors | `Dashboard/shell/lib/gate.js` `analyze()` (Vezérlő only; standalone Kokpit: "unknown") |
| Folder / CLAUDE.md | a context request starts in the repo and loads CLAUDE.md; an independent one starts in a free folder | `gate.analyze().cwd` |
| Hooks | each hook that will run for that folder (the worklines check, the Prefilter prompt hook) | the settings files' `hooks` blocks, read by main and sent as names only |
| Permissions | the mode the session will start in, and whether the Kokpit's Engedélyek switches ask for more than that mode allows | the claudeterm start options + the Engedélyek section |
| Skills / GO | a GO codephrase or a skill name found in the request | Prefilter signals / anchors |
| Memory / Stack | the request's anchors found in the VRG Stack, and the memory index loaded | Prefilter anchors with source `stack` |
| Target | where it goes: desktop / phone / browser, the account (A / B), "+ next prompt" mid / post | the Kokpit's output shaping |

Main sends names, counts and verdicts only: no paths, no file contents (the page never passes paths, as everywhere on the Asztal).

## Build steps

1. **Model (pure, tested):** `PromptHarness/path.js` exports `path(workspace, gateResult?, env?)` → `{ stations:[{ id, label, state:
   'on'|'off'|'unknown'|'warn'|'block', detail, from:[switch ids] }], strip:[{ slot, chars, sections }] }`. Shared by the standalone
   page and the Asztal (UMD, like `shared/fenyjel/icons.js`). Tests in `PromptHarness/test/path.test.js`: a template from
   `catalog.js` gives the expected ticks; a hard conflict turns Conflicts into `block`; no gate result means Előszűrő is `unknown`.
2. **Env from main (Vezérlő only):** one read-only IPC, `kokpit.env`, returns `{ hooks:[names], mode, accounts }` from the settings
   files main already reads. Validate it with `types`, like every channel. Standalone `PromptHarness/serve.js` returns the same shape
   with `unknown`.
3. **View:** `PromptHarness/pathview.js` draws the path and the strip as inline SVG plus DOM. A toggle in the Kokpit's top bar
   ("Útvonal" / "Path") is saved in the workspace (`ui.path: true|false`, default off). It redraws on every switch change (it is
   cheap; there is no animation loop).
4. **Style:** only the existing tokens.
   - Under the Mélyvíz look: `--mv-*`. A lit station uses `--mv-accent`, a dim one `--mv-faint`, warn `--mv-warn`, block
     `--mv-crit`. Lines are the same hairlines as `cockpit.css`.
   - Under Fényjel: the `--fj-*` tokens and the family colours of `shared/fenyjel/icons.js` per station, as the Fényjel home does.
   - The palette work of WP-66 (`--mv-*` set on `<html>`) must recolour it with no extra code. Check it under Korallzátony and
     Sekély víz.
   - Station glyphs: reuse Fényjel pixel glyphs where one fits (`stack`, `control`, `account`, `claude`); otherwise a two-letter
     monogram, as the chrome already does.
5. **Interaction (minimal):**
   - A click on a station scrolls the board to that section, or opens a one-line explanation for the external stations (hooks,
     permissions).
   - Hover links the strip and the switches.
   - Nothing on the path changes anything by itself.
6. **Probe + shots:** a selftest probe opens the Vezérlő, opens the Kokpit, switches the Path view on, applies a template, and checks
   the computed colours of a lit and a dim station under Mélyvíz and Fényjel. `VRG_SHOTS` writes `kokpit-path-melyviz.png` and
   `kokpit-path-fenyjel.png`.
7. **Log:** a WP entry in `docs/desktop/LOG.md`; README section in `PromptHarness/README.md`.

## Rules for the session

- Main checkout, but follow the worklines rule: if the SessionStart check says ACTIVE, build in a worktree beside the repo
  (`H:\VRG\Full\wt-<name>`, so `..\tools` resolves), then merge.
- Check point before step 3's look: show one screenshot of the path with a template applied, and wait for the Founder's yes before
  the hover and click work.
- Questions go to the Founder as a clickable form in Hungarian (ask the language if unsure), with A recommended first.
- Do not commit or push unless asked; run `node Dashboard/test/run.js --all` and the PromptHarness tests before saying done.

## Open questions to ask at the start

1. **Direction:** A) horizontal left → right under the board (recommended); B) vertical down the board's right edge.
2. **Where it shows:** A) in the Kokpit only (recommended); B) also as a small read-only strip in the Vezérlő's section 1 when the
   Kokpit is closed.
3. **Unknown stations** (standalone page, no Electron): A) drawn hollow with "nem ismert" (recommended); B) hidden.

## Naming (separate decision, not part of this build)

Proposed rename of "Kokpit" → **Szerelőasztal** (the fitter's bench: the prompt is assembled from parts before it goes into the
board). The Path view would then be the **Áramút** ("current path"). Rename only on the Founder's word; it touches `catalog.js`
labels, the Vezérlő button and `docs/desktop/LOG.md` references.
