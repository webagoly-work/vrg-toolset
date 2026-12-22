# SESSION-BOARD: the session wiring board

> A view of the Munkavászon (`SessionCanvas/`, `#board`, the one shared server on :8810) that draws every session as one
> live wiring diagram: Tower, devlines, helpers, forks, subagents, remote sessions and watchers, as chips on a circuit
> whose tree is the hierarchy. Messages travel along the wires as pulses. Devline Quartz, Dev Night 2026-12-22.
>
> It replaces nothing: the Munkavászon draws the inside of **one** session, the board draws the space **between** them.
> Rule S1 (`SIDE-WINDOW.md`) holds: one server, one page; the board is a view in it.

## 1. What the board says

| Question | How it is drawn |
|---|---|
| Who is there, and who started whom | the tree: a child hangs from its parent's line, at the moment it was started |
| When | time runs left → right, as in a git graph; long gaps fold into a zigzag |
| What kind of thing is it | the **shape** of the box, never its colour |
| What is it doing | the **colour** of its LED and edge, with a glyph and a word, so colour is never the only sign |
| Who is talking to whom | a **pulse** travelling along the wire; a wire stays bright for a while after traffic |
| Is it still there | solid = live, dashed and dim = offline |

One fact, one channel (G3 of `WORKPLAN.md`: each format means exactly one thing).

## 2. Legend: kinds (shape)

| Kind | Shape | Where it comes from |
|---|---|---|
| **Tower** | wide hexagon-ended chip, double edge, pins | a session named `Tower…`, else a stand-in for each Dev Night that has a registry |
| **devline** | chip with a pin-1 notch and pins on both sides: codename, keywords under it | `devlines.json` |
| **helper** (a session on its own) | plain box with two cut corners | any other transcript |
| **fork** | box with a split left edge (⑂) | a transcript whose lines were copied from another session |
| **subagent** | small arrow-ended tag | `<session>/subagents/*.jsonl` |
| **bundle** | three stacked tags, `×n`, and `✕n` for the failed ones in it | finished subagents of one parent, once there are more than six; a double click opens the stack |
| **remote** | box with antenna arcs | a devline on another machine, or a message partner with no transcript here |
| **watcher** | small box with a wave in a circle | a running `Monitor` or background command |
| **repo line** | no box: a thick horizontal line with the repo's name | the registry's repos |
| **mains** | the vertical line on the far left | joins the Towers and the repo lines, so every two boxes have a path |

## 3. Legend: statuses (colour + glyph + motion)

| Status | Colour | Glyph | Motion | Meaning |
|---|---|---|---|---|
| working | warm | ▸ | LED breathes, the end of the line crawls | writing or running a tool |
| background | teal | ↻ | LED breathes slowly | only background work runs |
| permission | red | ! | blinks | a permission request waits for Tower |
| dialog | amber | ? | blinks | a dialog, or a very long tool |
| awaiting | ice | ◇ | steady | finished its turn, waits for a prompt |
| stalled | amber | … | steady | silent in the middle of a turn |
| done | green | ✓ | steady | DEVLINE DONE, or a subagent that returned |
| archived / merged | dim green | ✓✓ / ⋈ | none | clean exit / merged into its base |
| failed | red | ✕ | none | the subagent returned an error |
| offline | grey, **dashed** | ○ | none | no process, nothing written lately |
| unknown | grey | · | none | registered, no transcript found |

For devlines the status is the Torony watcher's (`torony/scripts/watch.js`, `watch()`), so the board and Tower never
disagree. When that file is missing, the board falls back to the Munkavászon model's own `stateAt`.

## 4. Wiring rules

1. **Lifeline.** Each box starts at its session's start. Its line runs right to its last activity; a live one runs to *now*.
2. **Drop.** A child hangs on a vertical drop from its parent's line. Children started together share one drop: a **bus**.
3. **Junction or hop.** A filled dot is a connection. Lines that only cross get a small hop arc, as on a circuit diagram.
4. **No line runs through a box.** The placement guarantees it: the children of a parent are placed newest first, nearest
   to the parent, so an older sibling's drop always passes to the left of the newer boxes above it. A box is never put
   where an existing drop passes. The tests check this on random trees.
5. **Rows are reused** once a line has ended, as in a git graph.
6. **Net labels for git.** A devline's base branch is often two groups away. Instead of a long wire, the repo line carries a
   labelled port where the devline branched (`⑂ Quartz`) and where it was merged (`⋈ Quartz`), the way schematics name a net.
   Selecting the devline marks its ports.
7. **Messages use the wires.** A message from A to B runs from A's box up to the line they share and down to B's box.
   No lasting lines are added, so a busy night does not turn into a hairball. Each message also leaves a tick on both lines
   (under the line = sent, above it = received), and for four seconds a dotted link between the two ticks.
8. **Names stay in sight.** When a box has scrolled off to the left, its line carries its name and status glyph at the edge.

## 5. Motion

- **Pulse:** one per message, about 1.4 s end to end, whatever the distance. Ice = message, warm = a start (parent → child),
  green = a return (child → parent).
- **Glow:** a wire's brightness is its recent traffic, `heat = Σ e^(−age / 5 min)`, capped. A quiet wire is a hairline.
- **Birth:** a new session's drop is drawn first, then its box fades in; the rows below it slide.
- **First load:** only messages of the last minute are pulsed; older ones appear as ticks and glow.
- **Light mode** (a button; also automatic when frames stay slow, and with `prefers-reduced-motion`): no glow, no trails, no
  breathing, at most 12 pulses, 20 frames a second. Nothing is said only by motion, so nothing is lost.

## 6. Data

`SessionCanvas/board.js` builds one graph on the server and sends it to the page. Nothing is written anywhere.

| Source | Taken | Never taken |
|---|---|---|
| `dev-night/state/<night>/devlines.json` | code, keywords, repo name, branch, base, status, machine, start, session id | paths |
| the devline's `archive.json`, `report.md`, `log.md` | that they exist; the highest batch number; counts of DECIDED / BLOCKED / FAILED | their text |
| `torony/scripts/watch.js` | state, minutes since | action texts, BLOCKED lines |
| `<config>/projects/**.jsonl` | times, session ids, fork origin, tool names, message partner, subagent type | prompts, answers, tool inputs and outputs, titles |
| `<config>/sessions/<pid>.json` | pid, session id (is it alive) | the rest |
| git, in the registry's repos | `dn/*` merge times on the base branch | commit subjects |

### The graph (`GET /api/board`, and `event: board` on `GET /api/board/stream`)

```json
{ "format": "vrg-session-board", "version": 1, "now": 0, "since": 0,
  "nodes": [ { "id": "s:<uuid>", "kind": "devline", "code": "Quartz", "tags": "session wiring", "parent": "tower:2026-12-22",
               "status": "working", "live": true, "t0": 0, "t1": 0, "session": "<uuid>",
               "repo": "planner", "branch": "dn/quartz", "batch": 2, "flags": { "decided": 1, "blocked": 0, "failed": 0 } } ],
  "edges": [ { "id": "…", "from": "…", "to": "…", "kind": "message", "t": 0 } ],
  "git":   [ { "repo": "planner", "node": "…", "code": "Quartz", "kind": "branch", "t": 0 } ] }
```

Edge kinds: `message` (SendMessage, and an incoming message from another session; the two halves of one message are one
edge), `spawn`, `return`.

### Privacy filter

The builder makes nodes from scratch out of an **allow-list of fields**; it never copies a source record. Then each string goes
through `safe()`: e-mail addresses, keys, phone-like numbers, paths and anything under `jobs\` are dropped, and the length is
capped. A session that is not in the registry is named by its kind and the first four characters of its id. Its folder is shown only
when that is a git checkout or worktree outside `jobs`. A subagent shows its agent type, never its description. The page gets no text it would have
to hide, so *Kitakarás* has nothing to do here.

The server's rules are unchanged: loopback only, its own `Host` only, and no other origin may read the board (the Stack's
exception covers `/api/sessions` and `/api/stream` only).

### What is not certain

The transcript format is internal to Claude Code. The reader accepts several spellings for an incoming message and for a
fork's origin, and skips what it does not know. A fork without an origin field is found by its copied first message id.

## 7. Screenshots

All on made-up data (`node SessionCanvas/test/board-page.js --out <dir>`).

| | |
|---|---|
| ![Fit](session-board/board-34-fit.png) | the whole night (*Illeszt*, F): Tower on top, devlines on its buses, repo lines with their ports below |
| ![Follow](session-board/board-200.png) | following *now* (*Követ*, L) with about 200 sessions; finished subagents are stacked |
| ![Live](session-board/board-live-fixture.png) | the test night through the server, with a devline selected |
| ![Light](session-board/board-120-light.png) | light mode |

## 8. Limits

Sessions of the last 48 hours, at most 160, plus every devline of the last three nights that has a registry. `?hours=` changes the
window (1 to 336). Per session at most 60 subagents and the newest 200 edges.
