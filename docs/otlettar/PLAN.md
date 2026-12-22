# Ötlettér: MindMap's idea log and the Ötlettér prototype, merged

> **Frozen copy (Quay, 2026-12-22).** Ötlettér's home is the `hex-tech` repo (HARNESS §9; still to be created). Until
> then the live code is in [`webagoly-work/tech-service`](https://github.com/webagoly-work/tech-service) `Otletter/` at
> `main` 6319e24, which is also the admin backup. See [`Otletter/README.md`](../../Otletter/README.md) for what stays here.

*Tower, Dev Night, 2026-12-19. A comparison and a development plan; nothing is built yet.*

The two "closing vectors" the Founder named:

- **A. The MindMap idea log**: the VRG MindMap (`MindMap/vrg_mindmap.html`, "kapcsolt jegyzetvászon") and the generators
  that fill it. The generative idea log is `notes/idea-timeline` (data.js + build.js → `VRG_idea_timeline.mindmap.json`).
  Its relatives are DevLog, DevRep, the Features map and the Stack's Ötletfolyam (`Stack/lineage.html`). It stopped
  half-way.
- **B. The Ötlettér**: a new, independent one-page app (title "Ötlettér", working name Ötlettár). You drop an idea into a
  deep nebula space, and it gets an animated body made from its text.

Sources read: MindMap folder and its git history; `notes/idea-timeline/{build,data}.js`; the five `notes/VRG_*.mindmap.json`
maps; Stack DECISIONS (Ötletfolyam); the VRG Stack memory notes (project-idea-timeline, project-devlog, project-devrep).
For the Ötlettér: the full page, now `Otletter/legacy/otletter.html` (65 KB, read in full on 2026-12-19, P0). What it does:
- **Bodies.** 12 forms (`FORMAK`), each with hand-lit canvas drawing (`RAJZ`) and per-idea geometry (`GEO`).
  - Offline (`helyiTest`): a keyword regex picks the form, and an FNV hash of the text picks colour, motion and energy.
  - In claude.ai: Claude (`window.claude.use('sample')`) picks form, motion, colours, energy, a 2–4 word name and a
    sentence on why.
- **Threads.** Shared 5-letter word stems (accents removed, stop words dropped), at most 4 threads per idea, plus
  parent links drawn stronger.
- **Fusion.** Offline: the two texts joined. In claude.ai: Claude writes a new idea from the two.
- **Seeds (Továbbgondolás).** Offline: three templates (start small, reverse it, who would miss it). In claude.ai: Claude
  writes 3 seeds. At most 5 per idea; a hatched seed becomes a child idea.
- **Storage.** `localStorage` `otletter` (the array of ideas) and `otletter-hang`. In claude.ai, a **shared database**
  (`window.claude.use('db')`, collection `otletek`) with a live snapshot listener: everyone with the artifact link shares
  one space.
- **Capsule.** `{ tipus: 'otletter', v: 1, ido, otletek }` → deflate (`CompressionStream`) → base64url. Unpacking cleans
  every field and skips ideas already present.
- **Sound.** Web Audio: a drone through a low-pass with LFO, filtered noise, convolution reverb; each idea rings a bell
  tuned to a pentatonic step by form and hash.
- **Space.** 2D canvas with its own perspective projection, a procedural nebula panorama, 900 stars, dust, a vignette;
  drag, pinch and wheel camera; reduced motion respected.
- **Idea record:** `{ id, szoveg, ido, hely{x,y,z}, test{forma,mozgas,szin,szin2,energia,nev,megtestesules}, szulok[],
  magok[{id,cim,szoveg}] }`.

Consequences for the plan: the claude.ai **shared database** is a third storage mode next to localStorage and the served
store (P2). Its Claude calls are already the "ask Claude" path of OT-4, so outside claude.ai the offline paths are what
run.

---

## 1. Side by side

| | **A. MindMap idea log** | **B. Ötlettér** |
|---|---|---|
| **What it is** | A 2D linked-note canvas (markdown bubbles, frames, `[[wiki]]` links, typed and bendable edges, Board view, Mermaid). Generators lay out maps on it: idea timeline, DevLog, DevRep, Features. | A 3D-feeling nebula "other dimension". Every idea floats as its own animated body and comes back as text on click. |
| **Where an idea comes from** | Written by hand in `data.js` from evidence: commits, docs, memory notes. Or harvested from transcripts (DevLog). | Typed into one box ("Bedobom"). Capture comes first, with no structure asked for. |
| **Model of an idea** | Row: `[id, lane, date, type B/D/I/X/Q, title, brief, evidence, fate]`. Types: built, document, inferred, dormant, question. | Text, body (form), date. Parents if fused, seeds if continued. |
| **Links** | Typed, with meaning: fork, merge, triggered, feeds, method carried, look carried, develops. Inferred links are dashed. | Light threads between related ideas (relatedness, probably from the text). Fusion makes parent → child. |
| **Time** | First-class: x = date, compressed before 09-10, a lane per line of work. | Only a date on the card; the space has no time axis. |
| **Generative part** | Planned but never made: Q1–Q10 motivation questions, the "inferred step" type, a `fate` column. The dataset ends on 2026-11-01. It has 129 nodes (66 built, 42 docs, 18 inferred, 3 dormant), 0 open questions and 172 links. Nothing new has been added since. | Built in: **Továbbgondolás** (seed ideas orbit the parent and can be hatched or released), **Összeolvasztás** (two become one), **Új test** (re-roll the body). |
| **Look and feel** | Mélyvíz dark, dense, a working surface; 186 functions in a 203 KB single file. | Atmospheric: lit flame, water drop, glass crystal, spiral galaxy, atom, tree, ferrofluid spikes, ringed planet; generative soundscape; glass UI, Syne + Inter fonts. |
| **Find** | Canvas pan and zoom, wiki links, the Stack search outside it. | Csillagtérkép: a searchable star map. |
| **Keep and share** | `localStorage` (`vrg.mindmap`, `vrg.mindmap.board`) and JSON map files; markdown/doc export; served by `MindMap/serve.js` (:8124). | `localStorage` (`otletter`, sound on/off in `otletter-hang`). Időkapszula: the whole space as base64url + zlib (`CompressionStream`), or one idea at a time (Kapszulába). |
| **Engine** | DOM + SVG canvas, Mermaid in `lib/`. | One 65 KB page, 2D canvas with its own projection (no three.js), Web Audio; one `window.claude` call, so it runs as a claude.ai artifact. |
| **Ties to the rest of VRG** | Strong: Stack layers I/F/L, START, the Archive, Ötletfolyam, DevLog lines, evidence = commit hashes. | None yet: a standalone page. |
| **State** | In use as a canvas. The idea log is half done: a manual dataset that is not fed any more, layout-only output, and the questions were never asked. | Prototype, complete as a toy. |

### What each one does better

- **A is the memory.** It knows *where an idea came from and what became of it*: evidence, fate, lanes, typed lineage. That
  is what makes it useful for planning, and also why it stalled: every node had to be researched and written by hand.
- **B is the spark.** It makes *dropping an idea* effortless and the idea *memorable* (each one has a face), and it grows new
  ideas from old ones. But nothing it holds connects to the work, and it forgets where ideas went.

**Each one's gap is the other's strength.** A needs a capture front door and a generative engine; B needs provenance, time
and a way into the work. The merged tool should keep **one record per idea**, seen through **several views**.

---

## 2. The merged product: Ötlettér (its store: Ötlettár)

**One sentence.** A single idea store for the VRG work: a thought is dropped into the space in seconds, gets a body, grows
seeds, and is later anchored to evidence, placed on the timeline and lanes, and followed to its fate. The same records drive
the 3D space, the MindMap canvas and the Ötletfolyam river.

### 2.1 One record (format `vrg-otlettar`, version 1)

Per the repo rule (file formats open with `{ format, version }`):

```json
{ "format": "vrg-otlettar", "version": 1,
  "ideas": [{
    "id": "o-7f3a2c", "text": "…", "title": "…", "created": "2026-12-19T09:40:00Z",
    "date": "2026-12-19", "dateInferred": false,
    "stage": "seed | idea | anchored | built | dormant | question",
    "lane": "p", "tags": [],
    "body": { "form": "crystal", "seed": 2793412, "locked": false },
    "parents": [], "seedsOf": null,
    "evidence": [{ "kind": "commit|doc|mem|artifact|devline", "ref": "…" }],
    "fate": null, "pos": { "space": null, "canvas": null }
  }],
  "links": [{ "from": "…", "to": "…", "kind": "dev|fork|merge|trig|feed|meth|look|rel|fuse", "inferred": true }],
  "lanes": [["p", "Planner — core", "…"]]
}
```

- `stage` folds the timeline types into one lifecycle: Ötlettér's drop → **seed/idea**, MindMap's I → **idea**
  (inferred), D → **anchored**, B → **built**, X → **dormant**, Q → **question**.
- `body` is **derived from the text** (a seeded hash), so one idea looks the same in every view and on every machine. It is
  re-rolled only on purpose ("Új test" sets a new `seed`) and kept with `locked`.
- `links.kind` keeps MindMap's typed vocabulary. It adds `rel` (Ötlettér's threads, always marked `inferred`) and `fuse`
  (a fusion's parents).
- Positions are per view and optional, because each view can lay out the records itself.

### 2.2 Views over the same records

| View | From | What it is for |
|---|---|---|
| **Tér** (space) | Ötlettér | Capture, browsing, sparks. Ideas float; the stage changes the body: a seed is small and orbits, a built idea is solid and lit, a dormant one is grey glass, a question flickers. *New:* an optional **time drift**, where depth = date and lanes become nebula arms. |
| **Vászon** (canvas) | MindMap | Working on ideas: markdown, frames, wiki links, Board. It opens the store directly, so the idea timeline becomes a layout the canvas computes, not a generated file. |
| **Folyam** (river) | Ötletfolyam | Lineage at a glance: streams in time, width = downstream reach, dormant streams grey. |
| **Csillagtérkép** (star map) | Ötlettér | Search and filter across every field: text, lane, stage, evidence, fate. |

### 2.3 The lifecycle (what each side adds)

```
 drop (Tér box, phone, Living Space idea box, devline report)            ← B's front door, plus new inlets
   → seed / idea  (body from text; rel threads suggested, never trusted)
   → Továbbgondolás: seeds orbit → hatch / release                       ← B's generator
   → Összeolvasztás: two parents → one child (fuse links)                 ← B
   → anchor: attach evidence (commit, doc, artifact, devline) + lane      ← A's rigour
   → built / dormant / merged-into (fate)                                 ← A
   → open questions asked back (Q1–Q10 style), answers become links      ← A's missing half, finished
```

---

## 3. Development plan

Phases are sized as devlines (Dev Night). Each has a goal, what it delivers, its tests, and what it depends on. The order
is deliberate: **the data core first**, so no view is ever the source of truth.

### P0 · Intake and freeze (Tower, small)
- Put the full Ötlettér page (the 65 KB upload) in the repo as `Otletter/legacy/otletter.html`, with an Archive entry. Read
  it fully: its body generator (`FORMAK`, `GEO`, `RAJZ`), relatedness, the `window.claude` call and the capsule code.
  The model call works only inside claude.ai, so outside it P4's rules must stand in.
- Snapshot the MindMap side: `notes/idea-timeline` and the five `VRG_*.mindmap.json` → the format list in `docs/otlettar/FORMATS.md`.
- Decide the open questions in §5 (one AskUserQuestion round).
- **Done when:** both sources are in the repo, the formats are written down and the decisions are recorded.

### P1 · `otlettar-core.js`: the store (devline, medium, ~2 h)
- Pure JS, no DOM: the `vrg-otlettar` v1 schema and a reader that **refuses an unknown format** (repo rule), add/update/link,
  stage transitions, the lifecycle rules, and a `bodyOf(text, seed)` that is deterministic.
- **Importers:** `notes/idea-timeline/data.js` (129 nodes, 172 links: no loss of type, evidence or fate); a MindMap map JSON
  (`vrg.mindmap` v); the Ötlettér's own storage and its capsule.
- **Exporters:** a MindMap map (the timeline layout, ported from build.js) and the Ötlettér capsule.
- **Tests:** round-trip `data.js → store → MindMap map` gives the same nodes and links as build.js today, and a store's
  checksum survives `capsule → store`.

### P2 · Tér on the store (devline, medium–high, ~3 h)
- The Ötlettér page reads and writes the store (localStorage key `vrg.otlettar`, a file export or import, and the served
  store when run under `serve.js`).
- Stage-driven bodies: seed, idea, anchored, built, dormant, question. Lane colour on the halo.
- **Time drift** switch: depth = date, lanes as arms. One step with the camera, like Living Space's `#warm`.
- Offline: the Syne/Inter fonts move to local copies (`shared/`), so the page works with no network, as VRG tools must.
- **Tests:** Playwright opens the page, drops an idea, fuses two, hatches a seed, exports, re-imports and gets the same store.

### P3 · Vászon on the store (devline, medium, ~2 h)
- MindMap gets "Ötlettár megnyitása": it reads the store and lays out the timeline itself (build.js's lane, track and time
  scale logic moves into the core). Edits to a bubble write back to the idea.
- The old `VRG_idea_timeline.mindmap.json` becomes an export, not the source.
- **Tests:** the canvas view of the imported store matches today's map (node count, lanes, link kinds); an edit round-trips.

### P4 · The generative half, finished (devline, high, ~3 h)
- **Questions back:** the Q type returns. The core finds the gaps (an idea with no lane, no evidence, a dormant idea older
  than N weeks, a fuse child with no fate) and asks them as Q-cards in the Tér. An answer becomes a link or a fate.
- **Seeds (Továbbgondolás):** rules first, always offline: combine with a neighbour, invert, scale down, move to another
  lane, use the Szótár's power words as prompts. An optional "ask Claude" step writes the seeds as **inferred**. It only
  runs when the Founder presses it, and it never fills evidence.
- **Relatedness:** text similarity, shared lanes and tags, shared evidence. Each thread says why it exists.
- **Tests:** a fixed store gives fixed seeds and questions (seeded); no network call without the switch.

### P5 · Inlets: ideas arrive by themselves (devline, medium, ~2 h)
- **Living Space idea box:** `living-space3d/docs/ideas-inbox.json` (it already commits each idea) → imported as seeds.
- **Devline reports:** every `DECIDED:` and every "To confirm" item, and each report's "next ideas", become seeds with the
  devline as evidence.
- **VRG Mobile:** a share target or quick note → the store over the LAN relay. Its own WP; only the format is fixed here.
- **The VRG Stack:** the I layer reads the store (the Stack's lineage data comes from it), so Ötletfolyam = Folyam.

### P6 · Capsules, sharing and the Archive (small)
- The time capsule as `vrg-otlettar` + zlib + base64url with a CRC-32 sum: the same capsule rule as Living Space's world link.
- One idea or a whole lane as a capsule link. A read-only "guest" view for sharing outside.
- A claude.ai artifact copy (offline stubs, like Living Space's), with private evidence paths stripped by default.

### P7 · Polish (small, later)
- The soundscape is tied to the store: stage and lane pick the timbre, and fusions sound.
- Reduced motion and keyboard navigation through the space; START and catalog entries; Kapu; VRG Asztal tile.

**Rough total:** 5 devlines of about 2–3 h each (P1–P5), plus small Tower steps (P0, P6, P7). P1 must land before P2 and P3,
which can run in parallel. P4 and P5 need P1 and are best after P2.

---

## 4. Extrapolated vectors: future devlines

Vectors that fall out of the merge. None of these are in the plan above; each could become its own devline later.

1. **Idea → devline brief.** An anchored idea gets a "Devline-be" button that writes a Gear Up brief (↑ → ↓ ←) into Torony.
   The idea's fate is then the branch, and the merge closes the loop.
2. **Bodies from Living Space.** The Ötlettér's ferrofluid-spike body and Living Space's ferro modes (Rosensweig,
   Swift–Hohenberg) share maths. A body could be a real pattern simulation seeded by the text, with Automata-labor rules as
   more body families.
3. **Kézjel in the Tér.** Camera hand gestures (WP M76) to grab, fuse (two-hand pinch) and throw ideas: the Minority tab's
   vocabulary already exists.
4. **Szótár as a lens.** The Szótár's 105 prompt words as tags and as seed operators ("scope", "verify", "invert").
5. **Data Vault cells.** Anchored ideas become Vault cells (and the parked Vault research devline can take this as one of its
   directions).
6. **Decay and revival.** Dormant ideas slowly dim; a "revival" pass suggests which ones new work makes newly possible.
7. **Voice capture.** Dictation on the phone or PC straight into the space.
8. **Shared rooms.** A second person's capsule merged into a room, their ideas in another colour, fusions across people.
9. **Idea economics.** Each idea's cost and value estimate (like Vale's cost lens) and a "next best idea" ranking.

---

## 5. Decisions (the Founder, 2026-12-19)

| # | Question | Decision |
|---|---|---|
| OT-1 | Name | **Ötlettér for everything**: the tool is Ötlettér. The views keep their names (Tér, Vászon, Folyam, Csillagtérkép); "Ötlettár" in this plan means the store inside it. |
| OT-2 | Home | **`Otletter/`**, a new top-level folder in the Planner repo. MindMap stays where it is and opens the store. |
| OT-3 | The idea timeline | **Update it to today first** (2026-11-01 → 2026-12-19, with evidence for every new node and the Q questions), then import it all. **Folded into P1**: P1's devline does the research and the store. |
| OT-4 | Claude in the loop | **Opt-in, marked inferred.** Offline rules always run; "ask Claude" only on a press, and its seeds are guesses, never evidence. |
| OT-5 | Private ideas | **Allowed, behind a 4- or 6-digit PIN chosen by the Founder.** Private ideas never go into capsules, artifacts, the Stack or shared rooms. |

**OT-5, how the PIN is meant to work.** A PIN in a web page is only a lock on the screen unless the text is encrypted.
So private ideas are stored encrypted: AES-GCM with a key derived from the PIN by PBKDF2 (WebCrypto, a random salt per
store, many iterations). Only the body form and the date stay readable, so a private idea still floats in the Tér as a
veiled body. The PIN unlocks the text for the session and is never stored.

**What the PIN does not protect against:** 4–6 digits are only 10⁴–10⁶ guesses. Someone holding a copy of the store
file can try them all offline in minutes to hours. The PIN keeps a private idea safe from a glance at the screen, a
shared screen, an accidental export or a capsule. It does not keep it safe from someone who has the store file and wants
to break it. P1 writes this into the page's help text. A longer passphrase can be an option later.

### P1, updated by OT-3 and OT-5

P1 (one devline, Opus, medium, ~3 h) now has two parts:
- **P1a, the timeline to today:** extend `notes/idea-timeline/data.js` from 2026-11-01 to 2026-12-19. Sources: git
  history of every repo, the VRG Stack, devline registries and reports, Tower snapshots, memory notes. Every node gets
  evidence; Q rows for links the record does not show. Rebuild the map and check it in MindMap.
- **P1b, the store:** `otlettar-core.js` as above, plus the private flag and the PIN encryption (tests for: wrong PIN
  fails, a private idea never appears in an export, a capsule or the Stack feed).
