# Planner 2.0 night run: the decisions batch

*Every question the run met, collected for the Founder to answer at once. The run never waits: it took the
recommended option (A) and marked what it built on it as provisional. Answer in one line at the end.*

## How to read an entry

```
### D-n · <stage> · <short title>
Question …
- A (recommended, assumed): …
- B: …
- C: …
Provisional on it: <files / sections>
```

## The questions

### N0 · setup

### D-1 · N0 · which base branch the night branch takes in
On the laptop the base checkout `C:\VRG-laptop` was on `ccr-2466c7e9-llfitq` (16 Nooro commits, no Planner work),
not on `remote/2026-12` as GO-PLANNER2-NIGHT §1 expects. The setup step merges the base branch in.
- A (recommended, assumed): merge `origin/remote/2026-12` (817d87b2), the laptop's real base, and leave the Nooro branch out.
- B: merge the checked-out Nooro branch as the letter of §1 says (brings 34 unrelated Nooro files into the night branch).
- C: merge nothing; run on the program branch alone.
Provisional on it: the merge commit 60b65b5b and the census at that commit (only its header changed).

### N6 · R5 (`review/R5-render-editors.md`): its §7 questions, all assumed A

Provisional on them: `review/R5-render-editors.md` §4–§6 and everything N9–N12 builds on this family. Final D-numbers are given in N13.

1. **What do the first P-2 viewports render from?**
   - **A (recommended):** the view core: `viewRender(def)` plus the lifted elevation and plane builders. Each step is a
     view def and opens in its own window or panel.
   - B: the live `draw()` with a per-step style flag.
   - C: none until the console board is designed.
2. **Who owns the position of a box that a path is glued to?**
   - **A (recommended):** geometry does. The device holds the position, and the topology node references the device
     and derives its position.
   - B: keep both copies, with a central sync and a check that reports disagreement.
   - C: the node owns it.
3. **Wall and room notes when a wall moves or a room changes shape.**
   - **A (recommended):** key them to the wall or room id, migrate the old keys, and report any note that cannot be
     placed.
   - B: keep coordinate keys and only report orphans.
   - C: fold them into the plan notes.
4. **The editor session in 2.0.**
   - **A (recommended):** keep "edit live, then Mentés/Elvetés" as one undoable group of commands.
   - B: drop the session. Every edit is a normal global undo step.
   - C: make each editor a separate document that is merged on save.
5. **What "autowork" means for the wall and plane editors.**
   - **A (recommended):** the computer places endpoints at standard heights and routes chases by the rules, step by step
     on the surface, with a run log you can scrub.
   - B: only auto-tidy (snap, align, space evenly).
   - C: the surface editors stay manual, and autowork lives only in the topology and wiring editors.
6. **What autosave keeps while an editor session is open (F20).**
   - **A (recommended):** autosave the committed state plus the open session as a separate draft; after a reload or
     crash the Planner offers "restore the editor session" or "discard it".
   - B: keep today's behaviour: autosave writes the live edits, so a crash commits them.
   - C: pause autosave while a session is open; a crash loses the session's edits.

### N7 · R7 (`review/R7-stack-cinema-sketch.md`): its §7 questions, all assumed A

Provisional on them: `review/R7-stack-cinema-sketch.md` §4–§6 and everything N9–N12 builds on this family. Final D-numbers are given in N13.

1. **How should the cinema be routed in 2.0?**
   - **A (recommended):** fold it into the one engine as a constraint profile (Mozi fal faces, the AV circuit group,
     separation from Erősáram).
   - **B:** keep the cinema router as a separate pass, registered as an engine step with its own run log.
   - **C:** drop cinema auto-routing and keep only the spots and the cable list.
2. **Where do the facts that roles carry today live (Meglévő / bontás, cable-only, the cinema setup)?**
   - **A (recommended):** on the records and in `data`. A layer role is only a grouping, so dissolving a stack or moving an
     item between layers never changes the BOM without a report.
   - **B:** keep them on roles, but block dissolve and adopt when they would change facts, and list what would change.
   - **C:** keep as is.
3. **What happens to a `vrg-sketch` package with an unknown `v`?**
   - **A (recommended):** refuse it with a message naming the version and asking for a Planner update. Accept v1 up to the
     known maximum, as the client preview does.
   - **B:** open it best-effort with a warning.
   - **C:** keep as is (no check).
4. **What happens to the phone solver's report (conflicting and inferred sizes, warnings)?**
   - **A (recommended):** store it with the project on `B.survey` and show it on the survey sheet as open items until
     checked.
   - **B:** show the full list once on import, then discard it.
   - **C:** keep the one-line HUD count.
5. **Are the BRIDGE-only features (movement traces, the portal graph, the cinema) part of the 2.0 core?**
   - **A (recommended):** no: they become extensions on the named registry (seam 1), outside the core model, and the core
     rebuild does not wait for them.
   - **B:** yes, they are rebuilt with the core.
   - **C:** park them until the wiring workline is done.
6. **What does the client preview show of existing (Meglévő) work and hidden layers?** (R7-F22)
   - **A (recommended):** only what the finished work will contain: *bontandó* points and hidden layers are left out, kept
     and replaced items show as the plan shows them, and the endpoint count follows.
   - **B:** show everything, with *bontandó* points marked as removed.
   - **C:** keep as is (every device on every kept level).

### N4 · R4 (`review/R4-electrical.md`): its §7 questions, all assumed A

Provisional on them: `review/R4-electrical.md` §4–§6 and everything N9–N12 builds on this family. Final D-numbers are given in N13.

1. **What is a device's identity key?** A) the BRIDGE code + variant (`SOC`/`s04`), with the classic types folded in as
   codes and `type` kept only as a legacy alias · B) a manufacturer `partId` (1.0 review §2.1) · C) keep `type` and add
   `code` beside it. **A recommended:** codes already drive cables, fill and icons; a part number is the Inventory's
   answer to a code, not the plan's fact.
2. **Where does the one taxonomy live?** A) one versioned JSON in the repo (`{format:'vrg-device-taxonomy', version}`),
   baked into the Planner build and read by the Inventory import · B) in Planner source, the Inventory keeps a copy ·
   C) the Inventory catalogue owns it. **A recommended.**
3. **Which circuit model survives?** A) `data.circuits` as the only record; `req` and the implicit room / dedicated /
   lighting groups become what autowork writes into it · B) keep `req` for classic plans · C) keep both stored models. **A
   recommended.**
4. **Switch control:** A) `ctl` (which lamps) is the fact; terminals (`swMap`) are derived from the switch type · B)
   `swMap` is the fact · C) keep both. **A recommended.**
5. **Classic plans (no stack) in 2.0:** A) they open as a Villany Stack through a migration, one placement path · B)
   keep the classic Device / Space tools beside the endpoint tool · C) drop classic plans. **A recommended.**
6. **Does an endpoint's role move with its layer?** A) the role is stored on the device at placement; moving it to
   another layer is an explicit re-role, reported · B) keep the role derived from the layer · C) forbid layer moves for
   endpoints. **A recommended.**
7. **What is a device's ref (the label on the schedule, cable list and site labels)?** (F20, F21, RT4-6/7) A) a stored
   ref, unique per plan, issued once from a forward counter per prefix (never re-issued after a delete), a copy gets a
   fresh one, renumbering is an explicit previewed step · B) derived at display time from room + running number (as the
   `epRef` comment intends), so it can shift when devices are added or deleted · C) keep today's per-tool rules.
   **A recommended:** a label written on a box on site must not change or repeat when the plan is edited later.

### N1 · R1 (`review/R1-core-model.md`): its §7 questions, all assumed A

Provisional on them: `review/R1-core-model.md` §4–§6 and everything N9–N12 builds on this family. Final D-numbers are given in N13.

**R1-Q1 · What is the authority for a device↔conduit attachment (P-1)?**
- **A (recommended):** an explicit, id'd link record is the only attachment. Geometry owns positions, topology
  owns connections. A move on either side goes through one function that propagates along glued links or reports
  what it could not keep. Coordinate coincidence is never a link.
- B: keep today's mix (stored links plus coincidence matching), and add the missing propagation to the plan view.
- C: topology owns node positions: a node always snaps to its device, and the device is the only coordinate.

**R1-Q2 · The building geometry and the document.**
- **A (recommended):** one document. Walls, building rooms, slabs, roofs and storey heights become id'd collections
  of the document, with undo, save and migration like the rest. The two room models and the two roof models merge.
- B: keep a separate building object, but give it its own ids, undo and migration.
- C: keep as is and document the split.

**R1-Q3 · Which circuit model survives?**
- **A (recommended):** `data.circuits` (A ids, members) is the authority. The per-section wiring entries become
  derived runs that reference circuit ids. The `num\|name` sidebar model and its palette go.
- B: the section entries stay authoritative and `data.circuits` is derived from them.
- C: keep both, with a sync step.

**R1-Q4 · The legacy cable tool and the `cables` collection.**
- **A (recommended):** retire the tool. Existing cables load read-only and are migrated into paths where possible,
  and the rest are reported.
- B: keep the tool as it is.
- C: keep the data, remove the tool.

**R1-Q5 · Storeys.**
- **A (recommended):** levels become data: an ordered, id'd list of any length. The 3 levels of today become a
  migration of `ORD`/`LH`/`DROPC`/`SLABS`.
- B: keep exactly three fixed levels.
- C: three fixed levels plus an optional attic or extra level.

**R1-Q6 · The 2.0 undo model.**
- **A (recommended):** a command log (`{do, undo, label, actor}`). It is also P-3's run log, so an automatic step and
  a user edit are undone and played back the same way.
- B: keep snapshots, scoped per command.
- C: snapshots with structural sharing (immutable collections).

**R1-Q7 · The live data-loss bugs this review found (F24, F6's duplicate walls, F7).**
- **A (recommended):** fix them in 1.x now, as one small hotfix pack with a spec each, before any strangler wave:
  they lose or corrupt work today, and the 2.0 document replaces this code only later.
- B: leave 1.x as it is and fix them only in the 2.0 document.
- C: fix only F24 (the one that loses work silently) now, the rest in 2.0.

### N5 · R6 (`review/R6-command-surface.md`): its §7 questions, all assumed A

Provisional on them: `review/R6-command-surface.md` §4–§6 and everything N9–N12 builds on this family. Final D-numbers are given in N13.

**R6-Q1. Do verbs take arguments?**
- **A (recommended)** Every action declares `args` and target kinds and runs as `exec(id, args)`. Menus, the phone,
  the console board and agents pass the target and values explicitly. The selection stays a convenience default.
- B Actions stay argument-free. A separate parameterised agent API sits beside them.
- C As today: callers set the selection, then run.

**R6-Q2. How are pointer tools driven by non-mouse callers? (MCP Q-04, with the evidence in R6-F8.)**
- **A (recommended)** Each pointer tool becomes a verb with model coordinates, which the pointer adapter fills from
  clicks. Agents, the phone and the console call the verb directly. It works headless.
- B Synthetic pointer events at screen pixels, as the gamepad does (`plan.click`). This works only in a live tab
  with layout.
- C Pointer tools stay user-only. Agents get only the plain verbs.

**R6-Q3. What happens to `confirm()` and `prompt()`? (MCP Q-05, with the evidence in R6-F9.)**
- **A (recommended)** The question becomes data on the verb. The surface answers it: the UI shows its modal, an agent
  gets `needs-confirm` unless it passes `confirm:true`, and the phone and console show their own prompt.
- B Remote callers always answer yes.
- C Confirm-guarded verbs are refused to every remote caller.

**R6-Q4. Three UIs: one generated menu model?**
- **A (recommended)** One menu model generated from the verbs, plus one curated ordering file. The classic frame, the
  Simplified dial, the gamepad wheel, the phone pad and the CYD are presentations of it. Context menus are generated
  from `on:` kinds.
- B Keep the three UIs as they are. Add a reachability test so none names a missing verb.
- C Retire the classic side panels and keep only the Simplified UI plus the palette.

**R6-Q5. The device protocol for 2.0.**
- **A (recommended)** One written spec in `docs/` with a `{format:'vrg-link', version:2}` envelope. It covers the
  relay's `/whoami` contract (shared by the QR module, the link panel and the relay), `cmd {id,args}` routed only to
  the verb executor, multi-peer addressing and Q-07 C trust. The old envelope stays readable for one version, and the
  synthetic keys and the separate commands table are retired.
- B Keep the v1 envelope and only document it as built.
- C Defer the protocol until the console board is designed.

**R6-Q6. The two QR codes that point at nothing (`qr.cmd`, `qr.dl`, R6-F6).**
- **A (recommended)** Hide them until the 2.0 relay serves a verb endpoint, then rebuild them on it. (The lost 05f
  did this: its test asserts that `cmd` and `dl` report as unserved, R6-F6.)
- B Fix them now on the 1.x relay (add `/cmd` and `/dl` routes and align `/whoami`).
- C Drop them.

**R6-Q7. Gate phone control on pairing now? (R6-F7, RT6-5.)**
- **A (recommended)** Yes, in the 1.x relay: forward `cmd` and `keys` only from a paired (trusted) phone or a local
  app. An unpaired `phone-sender.html` then asks for pairing instead of driving the Planner.
- B Wait for the MCP Q-07 C pack (Origin check, `via` stamp) and leave plain control open until then.
- C Leave plain control open: the LAN is trusted.

### N2 · R3 (`review/R3-wiring-engine.md`): its §7 questions, all assumed A

Provisional on them: `review/R3-wiring-engine.md` §4–§6 and everything N9–N12 builds on this family. Final D-numbers are given in N13.

**R3-Q1: How the three passes come out of the engine.**
- **A** Strangle `tools/baseline`: lift pass 1 (the graph block `plan.js:56-91`: service points, anchors, `network.build`
  and the crossing edges, fed by the step-1 drop groups), pass 2 (`plan()` §3–7, ending with the trunk choice) and
  pass 3 (§8–9, with the riser and prepared-route bypasses folded in) out behind one versioned pass contract, adding the
  run log first. The PCB-style router (G8) comes later as a second implementation of
  pass 2 under the same contract, and parity is proven against today's output.
- B Write the three passes new, as the ruling's "rebuild" reads, with the baseline kept only as the parity oracle.
- C Keep `plan()` whole; add only the run log and per-step viewports around it.

**R3-Q2: The CLA job's code inside the bundled engine** (the CLA answers branches in F10: worktop, island, lighting zones,
socketPlan, shutterSwitch, prepared, risers, floorLinks, adoptSwitches, ctlPin, the kind-106 pairing).
- **A** Move them out of the core into a CLI job adapter. The core reads only the Planner model; `to-planner` keeps the
  CLA acceptance possible.
- B Leave them in the core as they are.
- C Delete them together with the CLA CLI, since the job is delivered.

**R3-Q3: The parity bar for the engine.**
- **A** Add an engine golden: the practice flat plus spec-100's synthetic plans, with leg, box, checks and takeoff hashes
  committed and run on every machine. Any change is accepted by the Founder, as with the render goldens.
- B Keep relying on the client-data-gated spec-98 §6.
- C Both.

**R3-Q4: One export for the three passes.**
- **A** One `{format: 'vrg-wiring-run', version: 1}` file holding the three passes and the run log. The pass Viewer, the
  Rajztár D11/D12 generator, the Workflow Kit takeoff and MCP Q-19 all read it. `_takeoff.json`, and the Sketcher's
  existing `vrg-sketch-takeoff` (`tests/spec-112-sketch-survey.js:27`), become views of it. The BRIDGE Tuner packs keep
  the Tuner's own format.
- B One format per consumer.
- C Version only `_takeoff.json` now; decide the rest in P4.

**R3-Q5: Where the trunk is chosen** (F2, RT3-4). GO ROUTE puts the trunk pathway first; the code can choose it only
after the room runs, because it needs their service points and cable counts.
- **A** Pass 1 is the candidate graph only; the trunk choice closes pass 2, as the code does today, and gets its own
  viewport there.
- B Choose the trunk in pass 1 without the congestion term (`congest` 0), accepting that home runs no longer spread.
- C A provisional trunk in pass 1, re-optimised after pass 2.

**R3-Q6: Is the szobadoboz itself the service-point box?** (F14)
- **A** Yes: the engine's fill check already says so; the glue draws no extra box for a `szoba` service point, and
  the szobadoboz's size takes the runs.
- B Keep a separate 2-gang distribution box per used room face beside it, and fix the fill check to match.
- C One extra box per szobadoboz, not per face.

### N3 · R2 (`review/R2-wiring-ui.md`): its §7 questions, all assumed A

Provisional on them: `review/R2-wiring-ui.md` §4–§6 and everything N9–N12 builds on this family. Final D-numbers are given in N13.

**Q-R2-1: which geometry is the authority, rooms or walls?** (F6, F2)
- **A** Rooms. The clear outline the user measured is the authority. Walls are derived on demand from it, and a hand-drawn
  wall is an exception stored as such. Marks anchor on a room face (room id + edge + offset), so a wall rebuild cannot move
  them.
- B Walls. Rooms are derived from the wall network, and marks stay on wall id + `u`.
- C Both stay stored as today, with an explicit link table and a propagation step after every edit.

**Q-R2-2: where does the topology live?** (F1, F5)
- **A** In its own collection. Nodes are device and opening ids. Each link is typed: feed (`up`), control (`ctl` / `grp`),
  meet, slot, via, member. Devices keep only geometry and kind. Derived facts (`swType`, `jbSize`, `c.rooms`) are computed
  on read. A one-time migration moves today's fields over.
- B Keep the fields on the devices, but declare a schema for them, migrate them and prune them like `link`.
- C Per circuit (`c.topo`), as the Topology View r1 planned.

**Q-R2-3: what is the engine's result in 2.0?** (F8, F14, P-6)
- **A** A saved run record `{format:'vrg-wire-run', version:1}`. It holds the input `sig`, the passes, a step log (G7), the
  legs, boxes and cables. Viewports play it back. "Felrajzolás" turns chosen parts into ordinary paths. Quantities read the
  record, not display text.
- B Keep writing `gen:'bl'` paths and boxes into the drawing, as today, plus a log.
- C Store nothing. Recompute on every view.

**Q-R2-4: what happens to a hand-drawn line or a slot when its end moves?** (F3, F4)
- **A** The ends are references (a device id, an opening slot, a wall-face point), never copied coordinates. A moved end
  re-attaches. A line that can no longer attach is listed for the user and kept.
- B Keep the drawn coordinates and raise a check when an end has moved.
- C Delete the line and ask for a redraw.

**Q-R2-5: automatic writes that happen as a side effect today** (reseat, retype, box size, `up` refresh inside Pályák; F9)
- **A** Each becomes a named autowork step. It has its own entry in the run log and its own undo step, and its result
  message says what changed.
- B Keep them silent, but write them to a log.
- C Leave them as they are.

**Q-R2-6: what happens to engine output already saved in the mixed shape?** (F14, F22, F23; from the red team)
Saved plans, and `.vplan` files written by the CLI, carry engine pipes with a circuit id in `circuit`, refs in `circuits`
and the cables as text; the CLI's files also lack `gen:'bl'`. Today they count double in the BOM.
- **A** One migration on load: a section whose `circuits` holds strings (or that carries `leg` / `kind`) is recognised as
  engine output, its circuits are resolved to the circuit ids once (no double entry), the path is marked as engine output,
  and the load reports how many were converted.
- B Leave old files as they are; only new runs write the fixed shape. Old quotes keep the doubled metres until the user
  runs the engine again.
- C Refuse to price such a file until the user re-runs Pályák + Vezetékek on it.

## Answer form

`D-1 A, D-2 A, …` (write a letter per question, or a sentence where none fits)
