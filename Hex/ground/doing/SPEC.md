# Doing: layer 6 of the HEX foundation

Version 1, 2026-12-23. Runs tasks: now, in a queue, or on a schedule; stops and resumes them; holds them back when power or memory is short.
It uses layer 1 (Matter) and nothing above it. The code is `core/`; what it needs from below is in §8.

**The one idea.** A task is a saved record and works in steps. After every step the record is saved, so whatever happens, the task goes on
from the last saved step. **The one thing a computer cannot know** is whether a step that was cut off had already touched the world (a letter
sent, a page printed). If repeating is harmless the program says so; otherwise a person decides.

**What may still change.** No record has been stored for real use yet. Until the first one is, forms may be corrected under version 1.

## 1. The task record

A value of layer 1, saved as `plain` text under the key `task-<ID>`. No code is ever stored: `kind` is a name the running program registered.

| Field | What it is |
|---|---|
| `format`, `version` | `hex-task`, 1 |
| `id` | an ID of layer 1 |
| `kind`, `input` | which kind of task, and what it works on (any value) |
| `priority` | a whole number; higher goes first; usually 0 |
| `needs` | `power`: `any`, `normal` or `mains`; `memory`: bytes |
| `after` | IDs of the tasks that must be done first |
| `place` | its number in the order of adding; decides between equal priorities, so the clock does not matter |
| `state` | §2 |
| `wanted` | `pause` or `stop`, asked for while a step was running; otherwise null |
| `step`, `checkpoint` | how many steps are finished; what the last one handed on |
| `unsure` | `{ step, since }`: this step was begun and it is not known whether it ran (§4); otherwise null |
| `result`, `error` | what the last step gave; `{ code, detail }` of what went wrong |
| `schedule`, `due`, `covers` | for a run made by a schedule: which one, for which moment, and how many due moments it stands for |
| `made`, `changed` | instants |

A record of another format or version, or with a broken field, is reported in `unread` and never written over. An unknown extra field is kept.

## 2. States

| From | To |
|---|---|
| `waiting` | running, paused, stopped |
| `running` | waiting (closed, or after a crash), paused, done, failed, stopped |
| `paused` | waiting, stopped, done |
| `failed` | waiting, stopped, done |
| `stopped` | waiting, done |
| `done` | nothing |

Any other step is `task.step`. Paused, failed or stopped becomes done only when a person answers that the last step had run (§4). *Stopped* means given up,
but the checkpoint stays, so `resume` works on it too. Nothing is deleted here.

## 3. The queue

`wake()` goes through the waiting tasks, highest `priority` first, then lowest `place`, and starts each one that nothing holds back. A task that is held back
does not hold back those behind it. *The price:* a task that needs much memory, or has a low priority, can wait long while others keep arriving.
At most `atOnce` run at the same time (2 unless the program says otherwise).

A task starts only when every task in `after` is *done*. If one of those fails or is stopped, the task keeps waiting, and goes on once that one is resumed and done.
A circle is refused (`task.cycle`), also through several tasks. `why(id)` names what holds a task back: `kind.unknown`, `after.open`, `after.failed`,
`after.stopped`, `after.missing`, `task.cycle` and the codes of §6.

`pause` and `stop` take hold at once on a waiting task and at the end of the step on a running one. The wish is saved at once. A long step can look at
`asked()` and return early with a checkpoint. A step cannot be broken off from outside, and has no time limit.

## 4. Steps and crashes

A kind is `{ repeatable, step }`. `step(view)` gets copies of `input` and `checkpoint`, the number `step`, `due` and `covers`, and returns `{ next: checkpoint }`
or `{ done: result }`. `repeatable` is true, false, or a function of the view that decides for each step. Leaving it out is refused (`kind.declare`).

- **Repeatable step:** run it; save its result. Cut off: it runs again.
- **Any other step:** save the mark `unsure`; run it; save its result, which takes the mark away. Cut off: the mark is still there.

| The device dies | What is saved | On opening again |
|---|---|---|
| before the mark is saved | the last checkpoint | goes on |
| between the mark and the step | the mark | asks a person, although nothing had run: it cannot tell |
| in the step, or before its result is saved | the mark | asks a person |
| after the result is saved | the new checkpoint | goes on |

An open question: the task is `paused` (or `stopped`, if that was asked), `questions()` lists it and `resume` refuses (`task.question`). The person looks and says
`answer(id, 'again')`, or `answer(id, 'ran', { next } or { done })` with what the step led to. A step that ends in an error keeps its mark too: half of it may have been
done. The mark holds even if a later program calls the kind repeatable. There is no automatic second try after an error.

*Rule for writing kinds:* put one outside effect in a step; make it repeatable where possible (write a named file, not "add a line").

If a save fails, nothing more is started and every call answers `store.failed`. After repair, open again: what was saved is the truth.

## 5. Schedules

Saved under `schedule-<ID>` as `hex-schedule` 1: `kind`, `input`, `priority`, `needs`, `rule`, `missed`, `grace`, `on`, `passed`, `last`, `skipped`, `made`.

| `rule` | Due |
|---|---|
| `{ once: instant }` | at that moment, then the schedule switches itself off |
| `{ every: seconds, from: instant }` | at `from`, and every so many real seconds after it. It does not drift, and clock changes do not touch it |
| `{ daily: "07:30", zone: "Europe/Budapest" }` | every day at that local time |

**Missed while the device was off**, or while the last run was still open:
- `missed: "one"` (the usual): one run, for the latest due moment; `covers` says how many it stands for.
- `missed: "skip"`: no run if it is more than `grace` seconds late (300 unless said otherwise); `skipped` counts them. For things that only make sense on time.

**Runs of one schedule never overlap.** While the last one is waiting, running or paused, no new one is made. So a run that waits for a person's answer holds its schedule up.

**Clock changes, daily:** when the clocks go forward over the time, it runs later by as much as was skipped (02:30 → 03:30 that day). When they go back and
the time comes twice, it runs at the first. So every day has one run.

**The zone's law changes:** nothing to repair. The record holds how far the schedule has got (`passed`), and the next moment is worked out each time.

**The device's clock is put right:** back by up to a day, nothing runs twice; the schedule waits until the clock has caught up. Back by more, the earlier reading is taken as
wrong and the schedule counts from now; runs due between the true time and that moment are not made. Forward: as if the device had been off.

**Switched off on purpose** (`switchSchedule`) is not missed: switched on again, it counts from then.

A run's ID is derived from the schedule and its first due moment. Dying between saving the task and saving the schedule therefore makes no second run.

## 6. Limits

The host reports a reading: `{ power, battery, memory }`. It is read each time tasks may start. It holds back new tasks only; a running one is never interrupted.

| Held back by | When |
|---|---|
| `limit.at-once` | `atOnce` tasks are running |
| `power.battery-low` | `power: "normal"`, not on mains, and the battery is under `battery` per cent (20) |
| `power.not-on-mains`, `power.unknown` | `power: "mains"`, and the device is on battery, or cannot tell |
| `memory.low` | free memory, less what running tasks said they need, less what this one needs, is under `memory` (200 MB) |
| `memory.unknown` | the task names a need and the device cannot tell |
| `budget.failed` | the reading failed: nothing starts |

A task with `power: "any"` ignores the battery (saving something, for example). A device that cannot report something holds back only the tasks that depend on it.
What running tasks asked for may already be in use and so be counted twice: too careful rather than too bold.

## 7. Calls

`open(host, kinds, limits)` → engine. One engine for one store at a time; two would run tasks twice. Opening starts nothing.

| Call | Does |
|---|---|
| `add({ kind, input, priority, needs, after, id })` | saves a waiting task. Bring your own `id` if you may have to add again after a crash |
| `waitFor(id, ids)`, `rank(id, priority)` | changes what it waits for, or its priority |
| `pause`, `stop`, `resume`, `answer` | §3, §4 |
| `addSchedule({ kind, input, priority, needs, rule, missed, grace })`, `switchSchedule(id, on)` | §5 |
| `wake()` | makes due runs, starts what may start, returns the IDs. When a task ends, the next one starts by itself |
| `nextAt()` | when to call `wake` next, or null. Call it also when power or memory changed |
| `idle()`, `close()` | waits until nothing runs; ends after the present steps, tasks go back to waiting |
| `task`, `schedule`, `list(state)`, `questions()`, `why(id)`, `unread` | looking |

Layer 1's refusals pass through. This layer's own: `argument`, `kind.declare`, `kind.unknown`, `record.format`, `record.broken`, `task.unknown`, `task.exists`, `task.step`,
`task.cycle`, `task.question`, `task.no-question`, `step.result`, `step.error`, `schedule.unknown`, `schedule.rule`, `schedule.past`, `host.missing`, `store.failed`, `closed`.

## 8. What it needs from below

| Need | From | |
|---|---|---|
| `randomBytes`, `now`, `zoneOffset` | as layer 1 | |
| `list` | layer 2 | every saved record as [key, text] |
| `put` | layer 2 | saves one record whole or not at all, and only then answers. Everything in §4 rests on this |
| `budget` | layer 0 | the reading of §6 |

No timer is needed inside: the host calls `wake`. `host/node.mjs` provides all of it on Node and Electron with one file per record, until layers 0 and 2 do.

## 9. Left out on purpose

Deleting old records (layer 2); breaking off a step or limiting its time (needs a separate process); limiting what a running task uses; automatic retries; weekly and
monthly rules; several devices sharing one queue (layer 7); who may add which task (layer 5).
