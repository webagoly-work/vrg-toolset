# Fresh review: MindSpace, round 1

Reviewer: Pebble (Dev Night devline, 2026-12-22, night job N7). I did not build it. Branch `dn/pebble`, cut from `worktree-hextower` at `18fde481`.
No code of HEX was changed; the builder fixes.

## In one page

**No data was lost in any test.** MindSpace only reads the Hex Stack and never wrote to it. Its own setup (`view.json`) survived closing the window
at once, closing the pane at once, a cut-off process in the middle of zooming, and a half-written file. HTML in a title is shown as text. Accents
are found without accents. The whole page can be used by keyboard.

**What needs fixing first** (all shown by use, with the picture or the printed result):

| # | What | Kind |
|---|---|---|
| F1 | Switching the connector off and on, or a Stack file that is unreadable for a moment, while an item is chosen: the page is stuck on "Ez most nem sikerült." until HEX is restarted | fault |
| F2 | A far date as the focus freezes the page (year 9999: 6.4 s for every frame), and the date is saved, so the next start is frozen too | fault |
| F3 | A date cannot be typed by hand: 20/11/2026 is taken as 20 November of the year 2 at the first digit of the year, and the field loses the cursor | fault |
| F4 | After "Ráközelítés" the details show another group than the one chosen | fault |
| F5 | One item with a wrong date (1970, 2099) squeezes the whole picture into one column | fault |
| F6 | A build made after midnight shows yesterday's date, with "mai" beside it | fault |
| L1 | One Escape too many throws away the focus, "Csak ami kapcsolódik", the step axis and the zoom at once; there is no undo anywhere | lost setup |
| C1 | Every layer off, or an empty Stack: a black picture with "jan. 1." and not a word | confusion |

The full list is below, ranked: lost data and lost input, faults, confusion, polish. 25 findings, none of them data loss in the strict sense.

## How it was reviewed

- **Read:** `MINDSPACE.md`, `reports/hexmind.md`, every file of `Hex/desktop/features/mindspace/` and `connectors/hex-stack/`, and the shell parts they
  lean on (client, bridge, storage, files, main, the self-tests).
- **Tests run:** `node --test "Hex/desktop/test/*.test.mjs"`: 67 of 67 pass. `node Hex/desktop/tools/selftest.mjs mindspace`: PASS.
- **Used:** the real HEX window (the portable Electron), worked from outside by real mouse and key events through Chromium's debugging door on
  127.0.0.1, with a picture after each step. Eight scenario scripts, about 40 starts of the window. They are in `docs/hex/reviews/scripts/mindspace/`
  and can be run again: `node docs/hex/reviews/scripts/mindspace/s4-keeping.mjs` (one scenario: `REVIEW_ONLY=s4h node …`).
- **Data:** invented only (`Hex/desktop/test/made-up-stack.mjs`, plus odd files of my own: long names, accents, HTML, wrong dates, empty, 50,000 items).
  Home folders are throw-away ones under `%TEMP%\hex-review-mindspace`.

**Limits of this review, said plainly:**

- **Not on the real Hex Stack.** A look into `%APPDATA%\HexFields` was denied by the session's safety check, so I did not go there. Whether the
  borrowed dates are right, and how the real 6,238 items read, is not judged here.
- **The window was started through a three-line wrapper** (`scripts/mindspace/quiet/main.mjs`): HEX's own `main.mjs`, with `show()` replaced by
  `showInactive()`. My first run used the plain start and took the keyboard from whoever was at the PC for about 40 seconds (a fault of mine, in the log).
- **Base `18fde481`.** HexTower's branch moved on to `1b41899b` meanwhile (MindSpace commit `8703e946`: age in grains, visible layer ticks). I read that
  diff. It touches none of the lines behind the findings below, except the one marked "already fixed". The grains themselves were not reviewed.
- **Not tried:** the "Tallózás…" folder dialog (a native window that would have taken the focus), a real phone or touch, high DPI, a screen reader,
  another look mix than the default, two HEX windows at once (HEX allows only one).

## What a person can do here (the list I worked through)

Open it from the palette or the list of features. Switch the connector on in the settings. Give a folder, or go back to the usual one. Switch
layers on and off, all on again. Choose what each axis means, swap them. Set a focus (item, dev line, word, date), hide what is not connected,
clear it. Choose how links are drawn. In the picture: hover, click an item or a group, double click, wheel, drag, Shift+wheel; by keys: arrows,
Enter, `+` `-` `0`, Shift+arrows, Escape. In the details: follow a link, make the item the focus, go back to the list, zoom to the group. Zoom
buttons, "Másik mappa", dividers on and off, drag them or move them by arrow keys. Three commands in the palette. The phone view beside it.
There is nothing to create, edit or delete, and no undo.

## What held (tried, no fault found)

| Tried | Result |
|---|---|
| Change six settings, press the window's X in the same moment | all six on the disk, all back after the restart (s4a, s4b) |
| Change a layer and the zoom, close the pane at once, open it again | the zoom was saved and came back (s6b) |
| Cut the process off 0.1 s after a change | that one change is gone, as expected; the file is whole (s4b) |
| Cut the process off during 40 zoom steps | `view.json` whole, a `.bak` beside it, no leftovers (s4c) |
| `view.json` cut in half, `.bak` good | the setup comes back from the `.bak`; the broken file is kept as `.broken-<time>` (s4d) |
| `view.json` of a newer version, or of another program | never overwritten (s4f, s4g) |
| The Stack file before and after everything | never written by HEX; nothing from titles or descriptions in HEX's home outside `chromium` (s4) |
| A newer build of the Stack while the page is open | noticed when the person comes back to the window; the chosen item and the zoom stay (s4h) |
| Title `<img src=x onerror=alert(1)> <b>…` | shown as text everywhere; no tag was made (s5b, shot 56) |
| `arvizturo` typed for "Árvíztűrő", `DUNE` for "dűne" | found (s3) |
| A 200-letter title without spaces, an emoji, Hebrew, a line break | wrapped, nothing overflows (shots 23, 57) |
| A path with accents and spaces, forward slashes, a trailing backslash, the `out` folder itself | all accepted (s1) |
| 6,224 / 18,672 / 31,120 items | 2.3 / 11.8 / 11.2 ms for layout and painting; loading 0.2 to 0.6 s (s5c) |
| Keyboard only | 20 presses of Tab to the picture; arrows say what is under the cursor; Enter, Escape, `+ - 0`, Space on a layer all work (s6a) |
| A pane 303 px wide, a window of 720 × 480 | the phone layout takes over; usable (shots 64, 69) |
| The phone view: a layer switched there | arrives on the desktop and on the disk; a change on both sides in the same moment stayed consistent (s6b) |

---

## Findings

Each: what I did, what happened, what I expected, the evidence, a suggested fix. Line numbers are those of `18fde481`.

### Lost data and lost input

**L1. One Escape too many throws the focus away, and nothing brings it back.** (lost setup)
- Did: a dev line as focus, "Csak ami kapcsolódik" ticked, the vertical axis on "Lépés a fókusztól", zoomed in. Pressed Escape on the picture with nothing chosen.
- Happened: the focus, the tick, the step axis and the zoom were all gone at the first press. Ctrl+Z does nothing. The same when the details are
  open: Escape closes them step by step, and the press after the last step clears the focus (s6a).
- Expected: Escape closes what is open and stops there; clearing the focus is the "Törlés" button's job. And one step back for the setup.
- Evidence: s3 ("Escape 1": `focus null, only false, y path, k 1`), s6a; `mindspace.mjs:200`.
- Fix: drop `else if (s.view.focus) act.focus(null)` from the Escape branch. Keep the last setup before each change of focus, axes or layers and
  offer it back (a "Vissza" button and Ctrl+Z); round 2 will add more to lose.

**L2. Half-typed text in the left panel is thrown away by a click elsewhere in the panel.** (lost input, small)
- Did: chose "Szó", typed `dűne mentése`, did not press Enter, clicked a layer's box. Same with the item search: typed `ter`, clicked a layer.
- Happened: both fields were empty afterwards, the list of hits gone.
- Expected: the text stays until I send or delete it.
- Evidence: s3 (`"after a click on a layer": {"field": ""}`). The report's fix keeps the text only while the field itself has the focus (`panels.mjs:40`).
- Fix: keep the half-typed text in the state (`s.typed`) and put it back on every redraw; or stop rebuilding the whole panel for a change of one control.

**L3. A setup that cannot be read is replaced by the default without a word.** (lost setup, rare)
- Did: broke `view.json` and its `.bak` while HEX was closed, started HEX.
- Happened: the default setup, no notice. After the first change the broken files are kept as `.broken-<time>` and a new file is written.
- Expected: one line saying that the saved setup could not be read and where the broken copy is.
- Evidence: s4e, shot `41-broken-setup-silent.png`. `mindspace.mjs:292` only speaks for the code `newer`.
- Fix: a note for `broken` and `foreign` too.

### Faults

**F1. The page is stuck on "Ez most nem sikerült." after the data went away while an item was chosen.**
- Did (a): clicked an item, opened the settings, switched "Hex Stack" off and on again.
  Did (b): clicked an item; the Stack file was unreadable for a moment (half of it on the disk), then whole again.
- Happened: instead of the picture the question "Hol van a Hex Stack?" with "Ez most nem sikerült.". Pressing "Ez az" gives the same answer every
  time. A `TypeError` in the page. Only a restart of HEX (or closing and opening the pane) brings the picture back.
- Expected: the picture comes back.
- Evidence: s4h, s4i; shots `46-stuck-after-broken-file.png`, `47-off-on-with-item-chosen.png`.
- Cause: `mindspace.mjs:269` reads `s.model.items[s.chosen]`, but `setup('connector-off')` (line 252) and the failed read (line 277) set `s.model = null`
  and leave `s.chosen` as it was.
- Fix: `s.chosen = -1; s.info = null` wherever `s.model` becomes null (or keep the chosen id instead of its index). A test: choose, switch off, switch on.

**F2. A far date as the focus freezes the page, and the freeze is saved.**
- Did: focus "Dátum", then 1990-05-05, 1900-01-01, 0002-01-01, 9999-12-31.
- Happened: one layout and painting took 32 ms, 114 ms, 1.2 s and **6.4 s** (normal: about 1 ms). The picture is a grey strip at one edge. The date
  is written to `view.json`, so the next start opens just as slow. "Törlés" does work once the click gets through.
- How a person gets there: F3 below (the first digit of the year is taken as year 2), a slip while changing the year, or the picker's arrows.
- Expected: a date outside the data is refused or held at the edge, and no date makes the page slow.
- Evidence: s3 (`focus day 9999-12-31: frameMs 6365`, `saved with the far date`); shots `28-day-1990.png`, `29-day-9999.png`.
- Cause: `draw.mjs:67` and `:69` walk every single day between the two ends of the time axis on each painting, making a date text for each;
  `axes.mjs:64-67` stretches the axis to the focus day whatever it is.
- Fix: keep a focus day inside the data's own range (a few weeks of margin), in `act.focus` and in `view.mjs`; step the ticks by month and week
  with arithmetic. `min` / `max` on the date field.

**F3. A date cannot be typed by hand.**
- Did: clicked into the date field, which on this PC reads day / month / year, and typed 2 0 1 1 2 0 2 6 for 20 November 2026.
- Happened: at the first digit of the year the page took the date as **0002-11-20**, redrew the left panel, and the cursor left the field
  altogether (the page's body had it). The rest of the year, "026", went nowhere. The focus that was kept and saved: a day in the year 2, which
  is F2's slow page (1.2 s a frame).
- Expected: the date is taken when I leave the field or press Enter.
- Evidence: s8 ("as started here"), s3, shot `26-date-typed.png`.
- Cause: `panels.mjs:61` acts on every `change`, which Chromium sends for each valid in-between value; the redraw replaces the field.
- Fix: act on Enter and on leaving the field; do not rebuild the field while it has the focus.
- Not settled: the Hungarian form of the field (year first; `--lang=hu`). My keys from outside did not fill it properly, so I claim nothing for it.
- Beside it (confusion): the field reads `05/05/1990` on a page whose every other date reads "1990. máj. 5." The form comes from the engine's
  language, not from the page's. A field of the page's own (year, month, day) would match.

**F4. After "Ráközelítés" the details show another group.**
- Did: clicked the biggest group ("Kérések, 2026. nov. 23. – dec. 22.", 150 items), pressed "Ráközelítés".
- Happened: the details now read "Kérések, 2026. okt. 5. – okt. 11.", 20 items: a group I never chose. Pressed further, it becomes "szept. 18." (s5c).
- Expected: the group I chose, or its part in view, or nothing.
- Evidence: s2 (the two titles), shot `16-zoomed-to-cell.png`; s5c.
- Cause: a cell is remembered by its place in the list of slots (`layout.mjs:30`, key `a:b`). When the zoom turns four-week slots into weeks and
  days, the same numbers mean another stretch of time. The keyboard's cursor (`s.active`) is kept the same way.
- Fix: remember the slot's own id (a letter for its size and its first day, `axes.mjs:74`) or the days it covers, and find the cell again after
  a re-slot; if it is gone, close the list.

**F5. One wrong date in the source ruins the picture.**
- Did: a small Stack in which one ask is dated 1970-01-01 (a zero timestamp) and one 2099-06-01.
- Happened: everything else is one column of overlapping hexagons in the middle; a frame takes 78 ms instead of about 1 ms; the ticks read
  "jan. 1., júl. 1., márc. 1., nov. 1." with no year.
- Expected: what the report already does for early *borrowed* dates ("Korábbi"): a few far-off items share a slot at the end, and the page says how many.
- Evidence: s5b, shot `54-wrong-dates.png`.
- Cause: `axes.mjs:49` and `:58` protect the start of the axis against borrowed dates only; an item's own date can stretch it both ways.
- Fix: the same rule for own dates, at both ends ("Korábbi", "Későbbi"). Same loop as F2 behind the slowness.

**F6. The build date is a day early after midnight, and "mai" is not "today".**
- Did: a Stack built at 00:30 today; another built yesterday at 20:00.
- Happened: both read "Hex Stack: 2026. dec. 21., mai." on 22 December.
- Expected: "2026. dec. 22., mai" for the first, "2026. dec. 21., tegnapi" (or "1 napos") for the second.
- Evidence: s5b, shot `55-built-after-midnight.png`.
- Cause: `mindspace.mjs:227` takes the day in world time (UTC) and counts age in full 24 hours.
- Fix: the local day, and age by calendar days. Worth one look by the builder: the Stack's own days (`Hex/stack/lib/common.js:30`) are cut the same
  way, so an ask typed at 00:30 may stand on the day before. Not tested here.

**F7. After a failed look at the Stack the page never looks again, and it throws away a picture it still has.**
- Did: with the picture open, the Stack file became unreadable (half a file), then whole again. Waited a minute and came back to the window twice.
- Happened: the picture was replaced by the folder question at the first failed look, and stayed so although the file was whole again.
  When the file is *deleted* instead, the picture stays and nothing is said at all (s4j).
- Expected: the last good picture stays, with a line "the Hex Stack cannot be read now"; the next look tries again.
- Evidence: s4h, shot `45-half-file.png`. `mindspace.mjs:277` (drops the model), `:281` (no look without a model).
- Note: `Hex/stack` writes its file in one step (`writeAtomic`), so a half file needs a copy, a sync or a restore in progress. By reading, not
  tried: a build with a newer `schema` number would do the same to an open page.

**F8. About 50,000 items: "Ez most nem sikerült.", and no reason.**
- Did: Stacks of 1×, 3×, 5× and 8× today's size.
- Happened: up to 31,120 items all is well. At 8× (about 50,000) the page shows only "Ez most nem sikerült."; the main process logs `bad-answer`.
- Expected: it works, or says "too many items for one picture".
- Evidence: s5c, shot `59-too-many-items.png`. The connector's answer is over the 5 MB limit of `core/connectors.mjs`.
- Fix: not urgent (8× today's size). A message of its own now; later the batch in parts, or fewer fields per item.

**F9. 30 February becomes 2 March.** A node with `t: "2026-02-30"` is shown as "2026. márc. 2." as if it were a real date (s5b). `read.mjs:8` and
`model.mjs:41` let the engine roll the day over. Fix: check that the date reads back the same; else undated. Small.

**F10. A `stack.json` that starts with a byte-order mark is called broken** ("félbeszakadt a készítése"), although HEX's own files are read with one
(`main/files.mjs:25`). s5a. Fix: strip it in `parseStack`. Small; the builder's own writer makes none.

### Confusion

**C1. An empty picture says nothing.** With every layer off, or a Stack with no items, the page is black with one tick "jan. 1." (that is 1970). The
state is saved, so it is the first thing seen at the next start. Expected: "Minden réteg ki van kapcsolva" with the "Mind" button, or "Ebben a Hex
Stackben nincs elem". s3, s5a; shots `20-every-layer-off.png`, `50-empty-graph.png`.

**C2. The folder question answers three common inputs wrongly.** (s1, shot `05-quoted-path-refused.png`)

| Typed | Answer | Better |
|---|---|---|
| `"C:\…\stack"` in quotes, as Explorer's "Copy as path" gives it | "Teljes elérési utat adj meg ezen a gépen, például C:\…" | take the quotes off |
| the path of `stack.json` itself | "Ebben a mappában nincs stack.json." | take its folder |
| nothing | "Ez most nem sikerült." | "Adj meg egy mappát." |

**C3. The time axis never shows a year.** The ticks read "okt. 1., nov. 1., dec. 1."; in ten days there will be a "jan. 1." among them. With a
focus far away (F2) or a wrong date (F5) the axis covers decades and still shows months only. Fix: the year at the first tick and at each January.

**C4. The kind of focus can say one thing while another rules.** With an item as the focus I set the kind to "Szó": the list says "Szó", the field is
empty, and below it "1 elem kapcsolódik" still belongs to the item, which is still the focus. s3, shot `24-kind-changed-focus-stays.png`. Fix:
show the ruling focus by name ("Fókusz: <title>") apart from the field for a new one.

**C5. Lists stop without a way on.** A group's list shows 200 rows, then "és még 562"; the only way to the rest is to zoom until the group breaks up
(shot `58-busy-day-list-cut.png`). The item search shows 12 hits and does not say there are more. An item without a title is shown by its id but
cannot be found by it (s5b). Fix: "show more"; "12 of N"; search the id too.

**C6. A setup that will not be saved says so for 8 seconds only, or twice each time.** From a newer version: one note at the start, gone after 8 s;
from then on changes are silently not kept (s4f). A file of another program in its place: nothing at the start, then two notices at once (the
page's and HEX's own) at every single change, zoom steps included (s4g, shot `43-foreign-file.png`). Fix: one standing line in the top row.

**C7. "+" and "−" zoom on the middle, not on what is chosen.** I chose an item and pressed "+" nine times: the item was out of sight and the picture
showed an empty stretch (shot `57-odd-titles-in-rows.png`). The wheel zooms where the pointer is; the buttons and the `+` key could zoom on the
chosen item or group when there is one.

**C8. The number beside "Jelzések" on the picture (11) is not the layer's number (41).** The other 30 sit on the rows they warn about. True, and the
legend says so, but the two numbers stand side by side on the first screen (shot `06-first-picture.png`). A word would do: "11 önállóan".

**C9. The description and the title are cut without a sign.** A title over 200 letters and a description over 600 simply end
(`read.mjs:31`; shot `23-long-title-details.png`, the description ends in "…Ez egy hosszú leírás, am"). Add "…". The Stack's own writer already
shortens both, so this shows only with other sources.

**Already fixed on `8703e946`, not counted:** on my base a ticked layer box was an empty hexagon, told from an unticked one by its colour alone
(shot `06-first-picture.png`).

### Polish

**P1. With both side panels at their widest the picture is 260 px wide** and the groups lie on top of each other (shot `19-dividers-at-their-ends.png`).
The picture could keep a larger least width.

**P2. The table "Amit most látsz" does not fit a narrow details panel:** the last columns are cut and a sideways scrollbar appears
(shot `68-phone-list.png`, the desktop copy beside the phone view).

**P3. The top line is empty while there is no data** (connector off, no file): the page has no title of its own there (shot `04-no-stack.png`).

### Seen, and not a finding

**The first click after the page appears can be lost.** Three scenarios lost a click sent within 0.8 s of the page's first appearance. `s7` shows
why: the page receives no pointer event at all for it, while a click 0.3 s after a *restored* page arrives. So the click is lost on its way to a
frame that has only just been made, before MindSpace's code is involved. This matches the builder's own note about the self-test. A hand is
unlikely to be that fast; nothing to fix in MindSpace.

---

## Pictures

`docs/hex/reviews/shots/mindspace/`, 33 files, all from invented data. The number is the scenario: 0x first run (s1), 1x everyday use (s2),
2x focus and typing (s3), 4x keeping (s4), 5x odd and large data (s5), 6x keyboard, panes, phone (s6).

## For the builder: the order I would fix in

1. F1 (stuck page) and F2 + F3 (dates): each is a few lines, and each can leave the page unusable.
2. F4 (wrong details after zoom): wrong information shown as if it were right.
3. L1 (Escape) and L2 (typed text), then C1 (empty picture) and C2 (folder question): the first minutes of a newcomer.
4. F5, F6, F7, then the rest.

A test for each of 1 and 2 would have caught them: choose an item and switch the connector off and on; set the focus day to 0002-01-01 and time
a frame; choose a group and zoom until the slots change.
