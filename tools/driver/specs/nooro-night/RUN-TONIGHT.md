# Nooro night: tonight's workline on the travel laptop (2026-12-09 → 10)

One continuous, unattended workline for the whole Nooro line of today: the media sources and the Founder's weights,
the cellular-automata research, the Akashic Records, the creation engine, chroma sand, the ghosts, the Unreal port.
It runs on the travel laptop (the local base of the GO REMOTE window) in the **night session format** of this repo:
the `vrg-driver` protocol (`tools/driver/README.md`, `tools/night/PROTOCOLS.md`), with **one role**: the **BUILDER**
works the parts one by one in its own worktree and writes the morning briefing last.

The read-only OBSERVER of the usual night format was dropped on 2026-12-09 to save usage, roughly halving the night's
runs (8 instead of 17). In its place:
- the builder reviews its own diff before each commit;
- the summary run looks over the whole night's diff once more;
- the morning look (M1, M2) is the independent review.

Nothing is pushed or merged at night. A bad night is one `git branch -D` away from gone.

## The night's parts (most important first)

| # | Part | What comes out | Test |
|---|------|----------------|------|
| 01 | akashic-verify | The Akashic Records seen running in a real browser (Playwright, or headless Chrome/Edge), bugs fixed, screenshots | `node nooro/records/build.js --check` |
| 02 | land-ca | `nooro/land/`: the land as one cellular automaton, top-down (bedrock + sand, Werner slabs, angle of repose), rules tested in Node | `node nooro/land/test.js` |
| 03 | chroma-water | Chroma sand's water-like phase to form, re-form and reset (the Solaris direction), in the four bundle-1 events plus its own key | records check |
| 04 | creation-grammar | `nooro/creation/`: $P-style stroke recogniser, word lexicon, seeded generator, results as data; Tlön and Infinite Craft rules tested | `node nooro/creation/test.js` |
| 05 | creation-page | Draw on the sand, say a word: stage 1 inside the page (only if 04 passed) | both |
| 06 | ghost-vocabulary | Ghosts teach gestures: design and data stub (Sky 6/10, Journey only abstractly). **Medium effort, 60 min** | — |
| 07 | unreal-plan | SETUP.md phases for porting tonight's work; the editor is not touched. **Medium effort, 60 min** | — |
| 00 | summary | The morning briefing for the phone: per-part status, tests, what to open, doubtful spots, decisions, questions | all |

Each part ends with the Akashic Records rebuilt (`node nooro/records/build.js`), so the page always holds its own
history. The exact instructions per part are in `parts.json` (`focus`) and the `prompt-*.md` / `task-*.md` files.

**Expected run time:** parts 01–05 are the heavy ones (45–100 min each). With usage-limit waits the night may not reach
06 and 07 before 07:00. That is acceptable: they are documents, and the order puts the work that matters first. They
also run at medium effort with a 60-minute limit (`effort` / `timeoutMin` in `parts.json`); everything else runs at high.
Opus at high effort for a whole night will hit the plan's usage limits. The driver waits for the reset and never counts
a limit as a failure.

## Evening, with the Founder at the laptop (about 30–40 minutes)

**E1 · The machine.**
- On the charger.
- Lid-close action "do nothing" while plugged in. The driver keeps Windows awake, but a closed lid still sleeps the
  laptop.
- A trusted network. GO REMOTE allows a night run only on one.
- The Unreal editor closed, heavy apps closed.
- The Unreal project `C:\Nooro-UE\Nooro` is not touched tonight. Its backup is still open (SETUP.md).

**E2 · The paths.** If `H:` is not mapped yet: `subst H: C:\VRG-H` (GO REMOTE rule 4). Then in a terminal:

```
cd /d H:\VRG\Full\Planner_VRG_U100
git rev-parse --show-toplevel
git status
```

The working tree must be clean. Commit or set aside anything open first.

**E3 · Bring today's Nooro work into the laptop line.**

```
git fetch origin
git switch remote/2026-12
git pull --ff-only
git merge --no-edit origin/claude/nooro-media-sources-research-lop5xg
H:\VRG\Full\tools\node\node.exe nooro\records\build.js
H:\VRG\Full\tools\node\node.exe nooro\records\build.js --check
git add nooro/index.html && git commit -m "Nooro: Akashic Records rebuilt on remote/2026-12"
git push origin remote/2026-12
```

- If there is nothing to commit, skip the `git add` / `git commit` line.
- The push is GO REMOTE rule 3: a second copy off the laptop.

**E4 · Tools.**
- `claude --version`, logged in.
- `H:\VRG\Full\tools\node\node.exe --version`.
- Optional, so part 01 can drive a real browser: `npx playwright --version`. If missing, part 01 falls back to headless
  Edge or Chrome.

**E5 · Prove the pipeline before leaving it alone** (protocol P5). Run from the main checkout:

```
H:\VRG\Full\tools\node\node.exe tools\driver\driver.js validate --spec tools\driver\specs\nooro-night\driver.json
powershell -NoProfile -ExecutionPolicy Bypass -File tools\driver\run-driver.ps1 -Spec tools\driver\specs\nooro-night\driver.json -Role builder -DryRun
```

Then the same command with `-Smoke` in place of `-DryRun`. The smoke run must answer with its branch name and
`RUN-DONE`.

**E6 · Start.**
- Run `tools\driver\specs\nooro-night\start.cmd 07:00`. It creates the builder's worktree from `remote/2026-12` and
  opens its window.
- Watch the first builder part start, then leave it.
- From the phone, the driver appears in the Hajtómű list as **Nooro éjszaka**, if the relay and
  `tools/driver/serve.js` run.

**Stopping early:**
- Gently: create `tools\driver\state\nooro-night\STOP`, or use the phone's stop. The current run finishes, then the
  closing runs still run.
- Hard: Ctrl+C in the window.

## Morning (about 20–30 minutes)

**M1 · Read the briefing.**
- The file is `.claude\worktrees\nooro-night-builder\docs\nooro-night\builder\00-SUMMARY.md`.
- To talk it through read-only, open a VRG Night terminal (or `claude --permission-mode plan`) in the builder worktree.

**M2 · See it.** From `nooro\`, serve the folder and open `http://localhost:8731/index.html`:

```
H:\VRG\Full\tools\node\node.exe -e "require('http').createServer((q,s)=>require('fs').createReadStream('.'+(q.url=='/'?'/index.html':q.url.split('?')[0])).on('error',()=>{s.statusCode=404;s.end()}).pipe(s)).listen(8731)"
```

Check four things:
- **K** opens the records.
- The new keys that the summary names work.
- `land/index.html` opens.
- Look at part 01's screenshots.

**M3 · The night's questions.**

```
node tools\review\nightq.js collect --driver nooro-night --dirs <builder report dir> --repo H:\VRG\Full\Planner_VRG_U100
```

- The report folder is the one named in M1.
- This writes NGT-Q rows into `docs/night-review/DECISIONS.md` on `remote/2026-12` and sends them to the phone.
- Answer on the phone or in the file.

**M4 · Merge, if the briefing says it is fit.** In the main checkout, on `remote/2026-12`:

```
git merge --ff-only wt/nooro-night-builder
node nooro\records\build.js && node nooro\records\build.js --check
node nooro\creation\test.js & node nooro\land\test.js
git add nooro/index.html && git commit -m "Nooro: Akashic Records after the night"
git push origin remote/2026-12
```

- If the fast-forward fails, use a plain merge.
- If the records were already current, skip the `git add` / `git commit` line.
- Then write the day's stick bundle (GO REMOTE rule 3).
- If the night went wrong: `git worktree remove` the worktree and `git branch -D wt/nooro-night-builder`.
  Nothing else was touched.

**M5 · Clean up.** `git worktree remove .claude/worktrees/nooro-night-builder`, then delete the `wt/` branch once
merged.

**Later, at home:** `remote/2026-12` goes into `main` (GO REMOTE §4). Then re-harvest the Data Vault, because its
cellular-automata cells point at the Nooro branch.
