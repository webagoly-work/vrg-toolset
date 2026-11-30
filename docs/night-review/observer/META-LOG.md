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
- **From:** part 00 overview.
