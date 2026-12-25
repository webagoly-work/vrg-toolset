# HexDoing: report (2026-12-23)

Layer 6 of the foundation, **Doing**, has its first working core in `Hex/ground/doing/`: tasks that run in steps, a queue, schedules, limits on power
and memory, and going on after a crash. No dependencies, no build step. It uses layer 1 and nothing else.

**Built**

| Part | What it does |
|---|---|
| `SPEC.md` | the whole layer in words: the record, the states, what happens at a crash, at missed runs and at clock changes |
| `core/task.mjs` | the record `hex-task` 1, the six states, the allowed steps between them |
| `core/engine.mjs` | the queue (priority, how many at once, dependencies), running, pause, stop, resume, questions to a person |
| `core/schedule.mjs` | once, every N seconds, daily at a local time; the record `hex-schedule` 1 |
| `core/limits.mjs` | whether a task may start, and if not, why |
| `core/needs.mjs` | the six things it needs from below: layer 1's three, and `list`, `put`, `budget` |
| `host/node.mjs` | those needs on today's Node or Electron, one file per record; a stopgap until layers 0 and 2 |

**How it behaves**

- After a crash a task goes on from its last checkpoint. A step that may have run already is run again only if its kind was declared repeatable.
  Otherwise the task is paused until a person says "again" or "it ran".
- Runs missed while the device was off become one run, which says how many it stands for. A schedule can also be told to skip late ones.
- Daily at 02:30 runs once on every day: at 03:30 when the clocks go forward over it, at the first 02:30 when they go back.
- Runs of one schedule never overlap. A run waiting for a person's answer therefore holds up its schedule.
- Low battery (under 20 %, not on mains) or low memory (under 200 MB left) holds back new tasks. Running ones go on.
- If saving fails, nothing more starts.

**Not built**

- Deleting old records. All tasks, finished ones too, are kept and read at every start; this needs layer 2 before heavy use.
- Breaking off a step that hangs, or a time limit on it. A step ends only by itself.
- Pausing running tasks when the battery gets low, and limiting what a running task uses.
- Automatic retries; weekly and monthly rules; a command line; a lock that keeps two programs off one store (two at once would run tasks twice).
- A battery reading: plain Node has none. The program has to pass one in (Electron and Android can); without it the battery limit does nothing.

## Verify

Run on Linux, Node 22.24, 2026-12-23:

```bash
node --test "Hex/ground/doing/test/*.test.mjs"
```

34 tests, 34 passed, 5 seconds.

```bash
node --test "Hex/ground/matter/test/*.test.mjs"
```

Layer 1, unchanged: 45 tests, 43 passed, 2 skipped by themselves on this machine.

- **Crashes:** 38 moments, 912 pairs of lives, 536 questions. The test computer dies before and after every save and every outside effect, then again at every moment of the next life. The outside world was right each time.
- One test kills a real process in the middle of a step (SIGKILL) and goes on from its real files. That is not a power cut: a power cut was not tested.
- **Test strength:** I put 14 faults into the code one at a time; 13 made a test fail. The other changed nothing: the next save raises the same error.

**Not tested:** Windows, Electron, an Android WebView, Node 24.

## Merge

New files only: `Hex/ground/doing/` and this report. Branch `claude/happy-ramanujan-v6davo`, based on `worktree-hextower` at `1b96557f`. No conflict expected.
For HexTower, outside my folders:

1. `Hex/ground/README.md`: a section for layer 6. `docs/hex/FOUNDATION.md`: the State cell of row 6.
2. **Layer 2** should provide `list()` and `put(key, text)`. `put` may answer only when the record is safe, whole or not at all; everything about crashes rests on it.
3. **The shorter ID:** nothing here depends on its length, only on `id.make`, `id.derive` and the `id` kind. Records saved before that change would need converting, so merge it before real use.
4. On Windows, run the first command under `## Verify` once: it also checks the file store there.

## To confirm

Each has a working default; nothing waits for an answer.

1. Missed runs: **one run for all of them** is the default. Skipping is a choice per schedule.
2. The limits: 2 tasks at once, 20 % battery, 200 MB left free.
3. A task whose predecessor failed **keeps waiting** until that one is resumed or the task is stopped; it does not fail along with it.
4. A stopped task can still be resumed from its checkpoint.
