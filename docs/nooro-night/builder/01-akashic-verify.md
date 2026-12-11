# nooro-night 01/7: akashic-verify (attempt 1)

Builder session, travel laptop, branch `wt/nooro-night-builder`, 2026-12-10.
The Akashic Records overlay (built in a cloud session that had no browser) has now run in a real browser.
**36/36 checks pass**, and there were **four bugs**, all fixed in place without a redesign. One of them was in the realm itself
and was serious.

## What was built and fixed (commits)

| Commit | What |
|---|---|
| `08a45e5c` | `nooro/records/verify.js`: serves `nooro/` on 127.0.0.1, starts the installed Edge (or Chrome) headless on the GPU and drives it over the DevTools protocol. Plain Node 22+ (built-in `fetch` and `WebSocket`), no Playwright, no dependencies. Server and browser stop when it ends. |
| `23c14705` | **Fix, 390 px:** the records' reading view got 221 of 844 px and showed only a file's title. The narrow layout now has a compact header, Close beside the search box and the tabs in one row, so the view gets 424 px. |
| `d9a79812` | **Fix, the realm:** it could start **black, with time running backwards**. `frame(now)` took `dt = min(.05, (now-last)/1000)` with `last = performance.now()` from the moment the script ran. The first `requestAnimationFrame` stamp can be older than that: measured 168 ms against 59 325 ms, so dt was about −59 s and `T` started at −59. The realm then stayed dark with gravity pinned at 1.80 g, "pooling, slow and thick", the clocks at 00:00 and the dream stuck for about a minute. `dt` is now clamped at 0. Later frames also arrive a few ms "early" (−4.6 ms measured); those are now 0 too. Seen in headless Edge on 6 of about 12 launches; a real browser can hit it after a tab restore. The verify start check now requires a lit realm with its clock running. Evidence: `docs/night-review/nooro/shots/probe/before-dt-fix-black-start.jpg`. |
| `73951544` | **Fix, ≤600 px:** the ⁂ button made the top bar wider, so it sat on the "Nooro" title. It now sits under the button row on the right, and the top buttons there have slightly less padding (Journal had also touched the title's last letter). |
| `0fa05d52` | **Fix, keys:** opening put focus in the search box, so pressing K a second time typed "k" instead of closing, though Close shows K. Opening now focuses the current tab (K closes again), and **/** goes to the search (the placeholder shows it). Asked as question 1; default A is what was done. |
| `595c2039` | Two more checks (a Chronicle entry's file link opens that file; reduced motion turns off the rise animation and the veil transition), plus the screenshots. |
| `cfe11cac` | `nooro/records/README.md` says how to run the browser check. |

Every commit carries the rebuilt records (`node nooro/records/build.js`, then `--check`).

Probes used to find the black realm (kept for whoever meets it again): `docs/night-review/nooro/tools/`
- `realm-probe.js`: realm state over D / H / records.
- `realm-probe2.js`: fps and clocks while browsing the records.
- `realm-probe3.js`: N fresh launches.
- `raf-probe.js`: the first rAF stamps against `performance.now()`.

## How it was tested

Baseline before any change: `node nooro/records/build.js --check` gave `records current: 27 files` (exit 0).

Final, on the committed state:

```
$ node nooro/records/build.js --check
records current: 28 files
$ node nooro/records/verify.js
PASS the realm renders: WebGL2, no error text, lit, its clock running  [... "bright":99,"clock":"world 00:02 · yours 00:01"]
PASS the realm runs: frames advance  [55 frames in 3 s]
PASS the realm moves: two screenshots differ
PASS K opens the records
PASS opening focuses the current tab (so K closes again)  [chron]
PASS K pressed again closes the records at once
PASS five tabs  [chron,ideas,write,code,data]
PASS tab chron lists items and shows the first  [{"items":24,...}]
PASS tab ideas lists items and shows the first  [{"items":33,...}]
PASS tab write lists items and shows the first  [{"items":9,...}]
PASS tab code lists items and shows the first  [{"items":29,...}]
PASS tab data lists items and shows the first  [{"items":2,...}]
PASS a Writing renders headings and tables (MEDIA-SOURCES.md)  [{"h":11,"t":2,"rows":20,"raw":false}]
PASS Code > main script shows numbered lines of the live script  [{"ln":574,"first":"1","has":true}]
PASS K closes the records
PASS closing returns focus to the ⁂ button and lifts the veil
PASS the ⁂ button opens the records
PASS / moves to the search box
PASS a search for fulgurite lists hits  [22 found]
PASS opening a code hit highlights its line, in view
PASS opening a writing hit marks the word, in view
PASS Data > Census counts  [Writings=9 files · 999 lines; Code=18 files · 1113 lines; ... Moments of making=24]
PASS a Chronicle entry opens a file it changed
PASS Esc closes the records
PASS Esc closes from the search box
PASS the realm is lit and running again after the records close  [brightness 104 (open: about 15, realm: about 100)]
PASS D still dreams after the records  [awake/false -> you step into your dream/true]
PASS D again wakes  [you wake/false]
PASS H still hides and shows the instruments
PASS 390 px: the top buttons (⁂ too) keep clear of the title and the readout  [clear]
PASS 390 px: no sideways scroll; search, close, tabs, list and view all inside the window
PASS 390 px: the reading view gets at least 40% of the height, the tabs fit one row, Close sits beside the search  [view 424]
PASS 390 px: a Writing wraps (only tables scroll sideways)
PASS 390 px: Esc closes
PASS reduced motion: no rise animation, no veil transition
PASS no console errors or exceptions  [none]

36/36 checks passed; screenshots in docs/night-review/nooro/shots
```

The screenshots (`docs/night-review/nooro/shots/*.jpg`, JPEG to keep the repo light, about 3 MB) were looked at, not
only measured. Brightness is measured by the page decoding its own screenshot, because a screenshot can look fine while
being nearly black.

Environment: Edge headless (`--headless=new`, ANGLE on D3D11, AMD Radeon 740M), Node 26.14. Playwright is not
installed and Chrome is not present. SwiftShader is unusable here: the raymarched realm draws one frame in about 3 s
there, which blocks every DevTools call. `verify.js` therefore uses the GPU (`NOORO_GL=soft` still selects SwiftShader).

## What is left

- **Question 2 is open** (below): the Unwatched Field wakes while the records cover the realm. Nothing was changed.
- Small things noticed and not changed (they are not bugs, and the part says do not redesign):
  - A search hit's subtitle repeats the file name ("MEDIA-SOURCES.md · 257: …").
  - In code views the hit line is highlighted but the word itself is not marked.
  - On narrow screens the Census values wrap ("138 / KB").
  - The narrow tabs fit 366 of 366 px. If the counts grow (Code 29 → 100+), the row scrolls sideways with a hidden
    scrollbar, and the verify check "tabs fit one row" will then fail on purpose.
- On this laptop git has no `user.name` / `user.email`. Commits were made with an inline
  `-c user.name="nooro-night builder" -c user.email=<the Founder's>`; no config was written.

## Questions asked (`questions.json`, collected for the phone)

1. **Focus on opening the records:** A, the current tab (K closes again, / searches), done tonight; or B, the search
   box as before. Default **A**.
2. **The Unwatched Field under the records:** the realm runs on under the veil, and the Field counts you as watching it. After about
   15 s in the records it goes "stop watching it · it is waking" and then "it knows you are watching · it is spreading".
   A: leave it (unchanged tonight); B: the veil counts as not watching. Default **A**.
