# Observer meta-log — reusable ways of working found during the night review

Format per entry (as `tools\night\PROTOCOLS.md`): **when to use · steps · why it works · traps · from which part.**
Entries P1–P9 in PROTOCOLS.md are not repeated here.

## O1 · Three-lens fan-out for a whole-system overview

- **When to use:** a first look at a large multi-app repo (40+ folders) where one context window can't read everything,
  and the result must be a ranked list, not a tour.
- **Steps:**
  1. Read the two or three files that *define* the system yourself (here: `CLAUDE.md`, `GO-MAIN.md`, the START
     registry). Run the repo's own consistency checks (`check-start`, `check-catalog`) yourself.
  2. Fan out three read-only Explore agents on **orthogonal** lenses, in one message:
     - *Journey / data flow:* one real job end to end; for every hand-off, which program writes which format, who reads
       it, how it is carried. Breaks = hand-offs with no reader in code.
     - *Conventions / hygiene:* per-app table (build, test, UI kit, server, registry presence), duplicates, stale code,
       format headers.
     - *Runtime topology / setup:* servers and ports, the shells that list tools, PC↔phone, start of day, fresh PC.
  3. Each brief demands file:line evidence, "verified vs inferred" per claim, a word limit and a ranked list at the end.
  4. While they run, do the cheap verification yourself: run every headless test suite and every `--check` you find.
  5. Spot-verify the top 3 claims of each agent by reading the cited lines before ranking them.
- **Why it works:** orthogonal lenses rarely duplicate; the ranking stays yours; the agents' file dumps never enter
  your context.
- **Traps:** an agent's "inferred" claim tends to come back sounding certain — keep the label in the final write-up.
  The topology lens took ~15 min; budget for it.
- **From:** part 00 overview.

## O2 · Baked-copy freshness sweep

- **When to use:** whenever a registry or shared source is copied into generated artifacts (a `dist/` HTML, a generated
  JSON for the phone, an inlined UI-kit region, a baked tool list).
- **Steps:** list every generator that has a `--check` mode (`grep -r -- "--check"` in `tools/`, `*/build.js`,
  `*/catalogue/*-gen.js`, `shared/*/inline.js`) and run them all in one go; any "out of date / DRIFT / stale" line is a
  shell the user sees that no longer matches the source.
- **Why it works:** each app's own test only finds its own drift, and only when someone runs that app's tests. One sweep
  across all generators finds every stale copy at once. Tonight it found three (`Browser/dist`, the Browser UI-kit
  region, `Mobile/catalogue/ports.json`) in two minutes.
- **Traps:** a generator that reads paths outside the repo (`{full}`) gives false drift in a worktree — see O3.
- **From:** part 00 overview.

## O3 · Tell worktree/environment failures from real failures

- **When to use:** running checks or tests from a git worktree, a fresh clone, or a cloud checkout.
- **Steps:**
  1. Before reading a red result, list what is gitignored but needed: `Vendor/` (fetch-vendor), `node_modules/`
     (`npm install`, e.g. jsdom for the Planner), and anything resolved *next to* the repo (`path.dirname(REPO)`:
     `{full}\tools`, `{full}\programs`).
  2. Read the first error of a failing suite, not the summary: "Cannot find module 'jsdom'" or
     "`vrgMap is not defined`" (maplibre missing) is environment; an assertion diff is real.
  3. Record per suite: needs-what, and whether it SKIPs politely (Sketcher's e2e does) or fails loudly (Map, Planner).
- **Why it works:** in a worktree tonight, `check-start` reported 74 errors and the Planner 119 failed suites, all
  environment; Browser's 2 failures were real. Without the split, the real ones drown.
- **Traps:** `check-start.js` derives `{full}` as `dirname(repo)`, which in a worktree is `.claude\worktrees`.
- **From:** part 00 overview.

## O4 · Headless auto-mode command hygiene (what the classifier denies)

- **When to use:** any `claude -p` night run with `--permission-prompts none` and
  `blockReadsOutsideWorkingDirectories`.
- **Denied tonight (each cost a turn):** `cd <dir> && …` compounds; `wc`/`ls` on computed paths; a `for` loop with a
  variable; redirecting to `/tmp` (outside the working dirs); `node -e "…"` inline scripts; running a script by its
  absolute path in the *main* checkout (`H:/VRG/.../Stack/stack.js`) — the worktree's own copy (`node Stack/stack.js`)
  was fine.
- **Steps that work:** one command per Bash call (parallel calls in one message instead of a loop); relative paths from
  the worktree root; pipes (`| tail`, `| grep`) instead of temp files; Grep/Read/Glob tools for reading; the worktree's
  own copy of any tool.
- **Why it works:** the classifier can only approve what it can parse statically.
- **Also denied in part 01:** PowerShell with `$( … )` subexpressions (e.g. a `-f` format with `$f.Count`); a Bash
  line using `${PIPESTATUS[0]}`. Write `cmd1; cmd2; cmd3` with literal paths instead of a loop.
- **From:** part 00 overview, part 01 planner-src.

## O5 · Writer-shape repro: test a reader against what the writer *really* stores

- **When to use:** any module that reads data written by another module or program (a backup/restore, an importer, a
  migration), above all when its own test seeds the data by hand.
- **Steps:**
  1. Find the writer's real shape by grepping the storage key or format id and reading the write
     (`JSON.stringify(ix)` where `ix={id:{name,ts,data}}`). Write the shape down in one line.
  2. Compare it with the reader's test fixture. If the fixture was typed by hand in a different shape (an array where
     the app writes a map), the test proves nothing about real data.
  3. Load the **real** reader file in a `vm` context with a fake `localStorage` (a `Map` with
     `getItem/setItem/key/length`), seed it in the writer's shape, run the reader's operation, then run the **writer's
     next operation** on the result (save a new project after a restore) and check it persisted.
  4. Keep the script under the report's `tools/`, exit 1 on the bug, and cite it as the "Done when".
- **Why it works:** in part 01 the restore had 27/27 green tests, all seeded as an array, while the app writes a map.
  The step 3 "next operation" exposed silent data loss that no read-back check would see.
- **Traps:** a module that registers on `window` needs `ctx.window = ctx`. Stub `setTimeout` so boot retries do not
  keep Node alive. Do not run the writer's code itself if it needs the DOM; re-state its three lines in the script and
  cite them.
- **From:** part 01 planner-src (`tools/planner-backup-merge-repro.js`).

## O6 · Orphan-test sweep

- **When to use:** reviewing any app whose runner picks tests by a filename pattern.
- **Steps:** read the runner's glob (`/^spec-.*\.js$/`); list the test folder; every `.js` that does not match and is
  not a helper (`fixtures.js`, `_shot.js`) is an orphan. Run each one alone, one call per file, and record pass, crash
  or fail. Check whether each orphan can fail at all (its exit code on a FAIL line).
- **Why it works:** orphans rot silently. In part 01, 2 of 8 had crashed, and the one covering the backup was the only
  test of the code that loses data.
- **Traps:** some orphans read files relative to the cwd. Run them from the repo root and read the first error before
  calling them rotted.
- **From:** part 01 planner-src.

## O7 · Boot-order trace for persistence

- **When to use:** a browser app that autosaves to `localStorage` and restores on load.
- **Steps:**
  1. Grep every reader and writer of each storage key.
  2. List what runs at load **in order**, separating synchronous calls from `setTimeout`/`requestAnimationFrame`/
     `DOMContentLoaded` callbacks. A function *defined* earlier but *scheduled* with `setTimeout(…,0)` runs after
     every synchronous line of the script.
  3. For each path (first run, returning with a named project, returning without one, after "new"), write down which
     loader wins last and what it clears (`loadBuilding(x)` with no `keep` cleared half the model).
  4. Find what triggers the next autosave (here every `draw()`), because that is when a bad state overwrites the good
     copy.
- **Why it works:** restore bugs live between two loaders that are each correct alone. Tests that call one loader
  directly never see the order.
- **Traps:** without jsdom you can only read, so make the fix plan start with a red-first spec, and say so.
- **From:** part 01 planner-src (OBS-planner-src-02).

## O8 · Button-to-assertion trace: what does the menu's "Teszt" really test?

- **When to use:** an app whose tests run against a *built* artefact (a `dist/` file) while people edit `src/`; any
  menu entry or npm script labelled "test", "check" or "build + open".
- **Steps:**
  1. Start from the user's door, not from the runner: the START registry entry (`vrg-menu.json` → `steps`), then the
     npm script it calls (`package.json` → `scripts.test`), then the runner, then the first lines of one spec.
  2. At each hop, write down what is read: `src/` or `dist/`? Is anything built on the way?
  3. Compare with what the docs claim (`CLAUDE.md`: "npm test — build + run"). A hop that reads `dist/` with no build
     before it means the button tests the *last build*, not the code on disk.
  4. Plan: make the runner build first (or refuse a stale `dist`), and make the "Done when" a deliberate break in
     `src/` that turns the button red.
- **Why it works:** every hop looks right on its own. Only the chain shows that the green result is about yesterday's
  build. In part 02, START P→T → `npm test` → `node tests/run.js` → `fixtures`/specs open `dist/varler_planner.html`, and
  nothing builds.
- **Traps:** the golden test can still go red after a build that someone else ran, so the gap only shows when one person
  edits and tests without building. Check `process.env.PLANNER` overrides too: a spec may read whatever file the
  variable names.
- **From:** part 02 planner-tools (OBS-planner-tools-02).

## O9 · Static scan for the cmd `set /p` inside a block trap

- **When to use:** reviewing any `.cmd`/`.bat` that asks a question (`set /p`) inside `if (...)` or `for (...)`.
- **Steps:** grep for `set /p` and, for each hit, check whether it sits between a `(` line and its `)`. If the next
  test of that variable is in the same block and uses `%var%` (not `!var!` with `enabledelayedexpansion`), the answer
  is read at parse time, *before* the question is asked. The test always sees the old (usually empty) value.
- **Why it works:** cmd expands `%var%` when it parses the whole block. CLAUDE.md lists the `echo %~1` and `goto`
  traps, but not this one. It fails silently: the script just takes the "No" branch.
- **Traps:** a `set /p` *outside* any block followed by `%var%` on the next line is fine (`sort-files.cmd:51-52`). The
  fix is either `setlocal enabledelayedexpansion` + `!yn!`, or moving the question out of the block with a `goto`.
- **From:** part 02 planner-tools (`Planner/scripts/test.cmd:14-16`, OBS-planner-tools-07).

## O4 addendum (part 02)

- Also denied: a Bash line containing `$TEMP` (a variable path), and `git ls-files … | xargs wc -l`. Write scratch
  output under `docs/night-review/observer/` instead, and count lines with Grep `output_mode: count`.

## O10 · Door census + version-from-the-future probe (where does a browser app's data really live?)

- **When to use:** any single-file browser app that keeps the user's work in `localStorage`/IndexedDB and is opened
  from more than one place (a START key, a local server, a tab group in another browser, the Asztal, an OTG copy).
- **Steps:**
  1. List every door from the registry (`vrg-menu.json`, `vrg-catalog.json`, tab groups, servers). For each, write the
     triple *(browser, profile, origin)*: `file://` in the default browser, `file://` in Zen, `http://localhost:<port>`.
     Each distinct triple is a separate, invisible store of the same data.
  2. Check whether any of those stores is inside the BACKUP set (normally none: browser profiles are not mirrored).
  3. Grep for a `storage` event listener. If there is none, two tabs on one origin overwrite each other (last writer
     wins on the whole document).
  4. **Version-from-the-future probe:** seed a fake backend (a `Map` with `getItem/setItem/removeItem/key/length`)
     with a saved document whose version is one step above the current one. Re-state the app's boot lines
     (read → create → wire autosave), make one harmless change, flush, and check whether the saved data survived and
     whether a quarantine copy exists. Exit 1 if it was overwritten.
- **Why it works:** apps usually quarantine *unparsable* JSON but forget *parsable but unacceptable* JSON. The fallback
  "start empty so the app does not brick" then autosaves the empty document over the real one. Old copies of a page
  (OTG kit, archive, a second browser) make "a newer version wrote this" a normal event, not an edge case.
- **Traps:** in Chromium, `file://` localStorage works (contrary to some repo docs), but it is one origin for every
  `file://` page, so an *older* copy of the same page opened from another folder shares the store, which is exactly
  the case that triggers the wipe. Import the real core modules with `pathToFileURL` (ESM on Windows needs a file URL).
- **From:** part 03 inventory (`tools/inventory-userdata-wipe.mjs`, OBS-inventory-01/03/04).

## O11 · One-request crash probe for tiny Node static servers

- **When to use:** every hand-written `http.createServer` static server (the repo has about seven).
- **Steps:** spawn the server with `PORT=<random 18000–18999>` and `stdio: pipe`. Wait for its first stdout line,
  `GET /` (expect 200), then `GET /%` (a malformed escape), then `GET /` again. If the child has exited, an unguarded
  `decodeURIComponent` (or another sync throw in the handler) takes the whole server down. Kill the child at the end.
  Also read the path guard: `startsWith(ROOT)` without `+ path.sep` also accepts a sibling folder whose name begins with
  the root's name.
- **Why it works:** a sync throw inside a request listener is an uncaught exception, so the process exits. One request
  proves it in about a second, without a long-running server and without touching real ports.
- **Traps:** a random port, never the registered one (the real server may be running). Exit on a timer if the server
  never prints, so a broken start does not hang the session.
- **From:** part 03 inventory (`tools/inventory-serve-crash.js`, OBS-inventory-02).

## O12 · Redaction-regression check: was privacy fixed in the outputs or in the generator?

- **When to use:** after any "privacy pass" commit that edited generated data files (CSV/JSON/dist) rather than the code
  that writes them.
- **Steps:** `git show --stat <commit>` and read the message for "rerunning … would write … back". List the edited
  files and find each one's writer (`grep -n writeFileSync tools/`). If the writer still reads the raw source and has
  no redaction step, the next routine rebuild restores the private words in tracked files. Plan a redaction step that
  reads its word list from a **gitignored** file, plus a scan (`privacy-check`) that exits 1 on a hit.
- **Why it works:** output edits look finished (tests green, dist byte-identical), but generators are run again by
  habit, and the restored words then go out with an ordinary commit.
- **Traps:** never put the private words themselves into the plan, the test or the report. Name only the file that
  holds them.
- **From:** part 03 inventory (commit `2a307d19`, OBS-inventory-08).

## O13 · Broken-registry key-loop probe: does one failing action take a menu down?

- **When to use:** any keyboard or TUI menu driven by a registry (START, BACKUP, OTG, a phone Indítópult) that has a
  test-only key queue (`vrg-ui.ps1 -Keys`).
- **Steps:**
  1. Load the real registry and break exactly one item in a copy (a `cwd` that does not exist, a missing exe). Empty
     `repos`, so no exit guard is in the way.
  2. Write the copy to `%TEMP%\VRG\<probe>`.
  3. Run the real UI with `-Registry <copy> -Keys '<item>xQ'`, output to a log.
  4. Expect exit 0 (the menu survived and left through Q). Exit 1 plus a stack line in the log means one action
     killed the whole menu.
- **Why it works:** it uses the product's own key loop, not a mock, so it finds the missing catch around the
  dispatcher in one run. That one catch covers the whole class (Start-Process, Push-Location, file IO), not just the
  call site that crashed last time.
- **Traps:**
  - Never break a real item in the real registry.
  - Never pick an action that opens a GUI or a browser at night: use a `cwd` and steps.
  - A catch-all must rethrow the harness's own "keys used up" error, or the test harness stops failing when it should.
- **From:** part 04 launcher (`tools/launcher-crash-probe.ps1`, OBS-launcher-01).

## O14 · Stored bytes vs decoded output: is an accent bug in the product or in the test?

- **When to use:** a test that compares Hungarian (non-ASCII) text read back from a native program (git, node) under
  Windows PowerShell 5.1 fails, and only from some shells.
- **Steps:**
  1. Repeat the product's own write path (dot-source its module, e.g. `VgRun commit -m`).
  2. Read what the program **stored** without any console in between (`.git/COMMIT_EDITMSG` bytes, or the file
     itself) and compare it with `UTF8.GetBytes(expected)`.
  3. Then read it back twice, under the default console encoding and under UTF-8, and print the code points.
- **Why it works:** it splits "wrong data on disk" (a product bug) from "right data, wrong decoding" (a test bug). The
  two need opposite fixes.
- **Traps:**
  - PS 5.1 decodes native stdout with `[Console]::OutputEncoding`, which is the OEM codepage (ibm850 here) unless
    something set it.
  - **Dot-sourcing a module can switch it silently** (`vrg-git.ps1:25` sets UTF-8). Capture the encoding before you
    dot-source, and restore it afterwards.
  - A test that passes from START (whose console is already UTF-8) and fails from Git Bash is this trap.
- **From:** part 04 launcher (`tools/launcher-commit-accent.ps1`, OBS-launcher-04).

## O15 · Twin-door policy diff

- **When to use:** two front doors perform the same risky act (commit and push, delete, publish, start a server
  on the LAN). Here: START S and the Asztal's Git panel.
- **Steps:**
  1. Grep for the act's verbs (`push`, `commit`, `--force`, `anonymise`).
  2. For each door, write one row per guard: secret names, secret contents, size limit, client-code check, typed
     confirmation, allowed targets, force refusal.
  3. Each empty cell is a finding. The real policy is the weakest door, and that is usually the one used by habit.
- **Why it works:** each door is reviewed and tested on its own and looks complete. The gap only shows side by side.
- **Traps:** do not "fix" it by copying rules across; propose one shared policy file that both doors read, with one
  shared fixture test (OBS-launcher-13). Otherwise the copies drift again.
- **From:** part 04 launcher (OBS-launcher-02, -13).

## O16 · Bypass matrix for a content gate (a made-up secret)

- **When to use:** a script stands between data and the outside world and decides "this holds a secret, refuse"
  (a client-code check before a push, a secret scan before a deploy, a redaction pass before a hand-off).
- **Steps:**
  1. Make up a secret that cannot be real (`QZX77`). Give the gate a throwaway config with only that secret,
     through its own override flag (`--map`), so the real secret list is never read.
  2. Write one file per variant into a scratch folder: upper case, lower case, mixed case, the secret only in the
     **file name**, the secret in a UTF-16LE file with a BOM, and in a file with CRLF line ends. Add two "should fail
     closed" cases: a missing file, and an empty secret list.
  3. Run the gate once per file and print the exit code next to the variant. Then delete the scratch folder.
- **Why it works:** a gate is usually tested with the one form its author had in mind. The matrix asks how the
  secret really travels: the name of a file, the way PowerShell 5.1 encodes, a capitalised copy in prose. Exit
  codes compare cleanly, with no judgement needed.
- **Traps:**
  - Check what the *caller* passes. The Asztal hands over working-tree paths of the unpushed commits, so a secret in
    an intermediate commit is never looked at; the matrix alone does not show that.
  - "Fails closed by crashing" (an exception gives exit 1) is luck, not design. Report it, because a later
    try/catch can turn it into a silent pass.
- **From:** part 05 tools (`tools/tools-anon-check-probe.js`, OBS-tools-01).

## O17 · Capture-writes dry run: freshness of a generator that has no `--check`

- **When to use:** a script regenerates a committed file (a catalogue JSON, a page block) but can only write, and the
  review must not change the tree.
- **Steps:**
  1. In a probe script, replace `fs.writeFileSync` and `fs.mkdirSync` with functions that store `{path: data}` in
     memory, and silence `console.log`.
  2. `require()` the generator. If it reads `process.argv` at load time, set `process.argv` to the mode you want
     first, and restore it in a `finally`.
  3. Restore the real `fs` functions, then compare each captured path with the file on disk: print `fresh` or
     `STALE`, plus a short semantic diff (names only, not whole files).
- **Why it works:** it runs the generator's real code path, not a re-implementation, and it cannot touch the tree.
  It also shows which generators need a real `--check` flag.
- **Traps:** it only works for synchronous, top-level writes. An async generator (an awaited fetch) needs the probe to
  await an exported function instead. A generator that also spawns child processes still runs them, so read the
  script first.
- **From:** part 05 tools (`tools/tools-generated-fresh.js`, OBS-tools-07).

## O18 · `.gitignore` negation trap: `dir/` plus `!dir/file` never re-includes

- **When to use:** a `.gitignore` comment says "X is ignored except Y", or a doc says a file under an ignored folder
  "is the reproducible part".
- **Steps:**
  1. `git check-ignore -v --no-index <dir>/<file>`. If it names the `dir/` line, the negation is dead.
  2. `git ls-files <dir>` shows whether anything under it has ever been committed.
  3. Fix it by ignoring the *contents* (`dir/*`) instead of the folder, and keep `!dir/file`. Or move the file out of
     the ignored folder, which is usually better when it is a committed artefact such as a lock.
- **Why it works:** git does not descend into an excluded directory, so no rule inside it is ever read. That is
  documented, but it is easy to forget, and nothing warns you.
- **Traps:** after widening an ignore list, run `git ls-files -ci --exclude-standard`. It lists tracked files that
  the new pattern would now hide from `git status` (they stay tracked, but their changes are easy to miss).
- **From:** part 05 tools (`Vendor/.lock.json`, OBS-tools-06, -12).

## O19 · Byte-level drift bisect: a drifted inlined region, down to the byte and the commit

- **When to use:** a "does this generated or inlined region still match its generator" check says `DRIFT` (the UI kit's
  `--check-app`, `melyviz-sync --check`, a `dist` freshness test), and the diff is a single huge line, such as a
  base64 font or a minified bundle, that no diff tool shows usefully.
- **Steps:**
  1. In a probe, rebuild the region with the generator's own exported function (for the kit:
     `require('shared/vrg-ui-kit/inline.js').bundle(opts)`, with the options parsed from the begin marker), and split
     both the region and the rebuild into lines.
  2. Report the first differing line, then the differing **character positions** inside it, and a 24-character
     snippet around the first one.
  3. If the line holds `base64,…`, decode both sides and report the differing **bytes**. Then compare the decoded
     buffers with the source files (`fonts/*.woff2`) to name which asset it is and which side is correct.
  4. Find where it came from: `git log --diff-merges=first-parent --no-patch -S "<bad snippet>" -- <file>`. A plain
     `git log -S` hides merge commits, so it returns nothing when the damage was made in a merge. Then run
     `git log -S "<good snippet>" <merge>^2 -- <file>` to confirm that the branch side was still good.
- **Why it works:** same-length drift with one changed character is a corruption signature, not a "the kit moved on"
  signature, and you cannot see it by eye. Naming the asset, the byte and the merge turns "regenerate the copy" into a
  root cause (a hand-resolved merge of a generated region) and a rule (regenerate after a merge, never merge by hand).
- **Traps:**
  - `git log -S … -p` on a file with a 200 kB line produces megabytes; always use `--no-patch`.
  - Regenerate before you rebuild a `dist`. A build from the corrupt source carries the damage into the shipped file,
    which here was still clean.
  - Do not "fix" the kit's own source asset from an app's copy: decode and compare first to learn which side is
    correct.
- **From:** part 06 shared-uikit (`docs/night-review/observer/tools/uikit-drift-probe.js`, OBS-shared-uikit-01, -03).
