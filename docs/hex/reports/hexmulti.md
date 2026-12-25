# HexMulti: sub-sessions under their orchestrator (2026-12-23)

Built by Kelp on `dn/kelp`, from Zinc's design (`SESSIONS-MULTI.md`) and mockup. **Not tried on real sessions:** tests use invented ones only.

## What it does

- **The orchestrator's page** has one more part, *Munkamenetek alatta*, under its latest result: a tile for each sub-session. A tile opens the
  one-session page that already existed, with the way back above the title. Sub-sessions of sub-sessions work the same way.
- **In the list** a family is one row with its totals. A session that waits for the Founder always has its own row.
- **Any session with one under it is an orchestrator.** Answers are given only on the session's own page.
- **New session form:** opened from an orchestrator's page, it says *Irányítója: …* and can be taken back with ×. From any other session's
  page nothing is assumed; a button offers it.
- **The phone** has the list, the orchestrator and the sub-session as pages, with both ways back.

## Where the link comes from

| Source | State |
|---|---|
| A start from HEX | always on; kept in HEX's own `sessions.json`, now version 2 (version 1 stays readable) |
| The two-id note | **on at first** (the Founder, 23 December: "Yes, two-id note"). Format and writer: `SESSION-LINKS.md` |
| The Dev Night registry | not built; it would be one more entry in the list in `connectors/claude-code/links.mjs` |

**Nothing writes the notes yet.** Until the Dev Night scripts call `tools/link-note.mjs`, only sessions started from HEX get a family.

## Settings

*Beállítások* at the end of the list, or the palette (*Munkamenetek beállításai*).

| Setting | At first | Kept in |
|---|---|---|
| *Az irányítók jegyzeteiből* | on | `data/connectors/claude-code/links.json` |
| *Az irányító „Dolgozik”, amíg alatta dolgoznak* | off: it shows its own state (*Te jössz*), with the totals beside it | the page's `view` document |

## Where it differs from the mockup

- The settings, and their button at the end of the list, are new. Without sub-sessions the page is otherwise today's.
- *Teljes szöveg* is there only while text is really cut off, also after the window is resized.
- A finished sub-session is not folded behind "+ n" while something runs under it.
- The start form's line, as above. The mockup's form had none.
- `mockups/sessions-multi/build.mjs` and `shots.mjs` no longer run, because the page they patch has changed. The finished `sessions-multi.html` still works.

## Faults fixed on the way

- **A click could be lost.** If news came while the mouse button was down, the row was drawn again and the click vanished. This was there before.
- **The phone view could slip out of its frame** when the focus moved on the page. The page now scrolls only itself. The cause is in the shell:
  `overflow: hidden` on `#phone .room` can still be scrolled by code, so another feature may meet it. `overflow: clip` there should cure it; not changed or tried.
- **The self-test's first click** sometimes went nowhere, because a new page gets the mouse only a moment after it is drawn. It now waits for that.

## Verify

```powershell
$node = "C:\VRG-rescue\VRG\Full\tools\node\node.exe"
& $node --test "Hex/desktop/test/*.test.mjs"                              # 82 pass
& $node Hex/desktop/tools/selftest.mjs                                    # ends with PASS
& $node Hex/desktop/tools/selftest.mjs family --shots <folder>            # this view only, with pictures
```

## Merge

- After `dn/zinc`, which it starts from. Outside the session feature and its connector it changes `main/main.mjs` (one line: the notes' folder),
  `main/files.mjs` (reading an older version of HEX's own files), and adds lines to the self-test lists `main/selftest.mjs` and `tools/selftest.mjs`.
- `main/selftest-sessions.mjs`: only its way of clicking changed.
- An older HEX refuses the new `sessions.json` and leaves it alone; it then does not know the sessions HEX started.
- `FEATURES.md` was left to HexTower.

## To confirm

1. **X9:** is *Munkamenetek* the page the Founder meant? Built there as planned.
2. **Z2:** *Te jössz* on an orchestrator while others work under it: built as its own state, with the setting for the other way.
3. **Z3:** one more click to answer: built as designed.
4. **Z4:** the laptop's sessions: not built.

**Not checked:** real sessions, a real phone, a screen reader, thirty live terminals.
