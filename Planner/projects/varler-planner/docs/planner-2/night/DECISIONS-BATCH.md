# Planner 2.0 night run: the decisions batch

*Every question the run met, collected for the Founder to answer at once. The run never waits: it took the
recommended option (A) and marked what it built on it as provisional. Answer in one line at the end.*

## How to read an entry

```
### D-n · <stage> · <origin id> · <short title>
Question …
- A (recommended, assumed): …
- B: …
- C: …
Provisional on it: <files / sections>
```

Origin ids are the source's own: `R1-Q3`, `Q-R2-2`, `R3-Q1`, `R6-Q1`; R4, R5 and R7 number their questions `1.`…`7.`,
cited as `R4-Q1`, `R5-Q1`, `R7-Q1` (as in `review/SYNTHESIS.md`); `P4-Q1` is `design/P4-core.md` §6; `W1-Q1` is
`design/W1-wiring-editor.md` §6.3. In "Provisional on it", `R<n> §4–§6` is that review's keep/merge/drop, pins and seams;
`P4 §n` and `W1 §n` are sections of the two design files; `SYNTHESIS §n` is `review/SYNTHESIS.md`.

## Quick list

58 questions. Every one is currently assumed A.

- D-1 · N0 · Which base branch does the night branch merge in? — A: `origin/remote/2026-12`, leave the Nooro branch out · B: the checked-out Nooro branch, per §1's letter · C: merge nothing; program branch alone
- D-2 · R1-Q1 · What is the authority for a device↔conduit attachment? — A: explicit id'd link records; coincidence never links · B: today's mix plus plan-view propagation · C: topology nodes snap; device is sole coordinate
- D-3 · R1-Q2 · Is the building geometry inside the document? — A: one document; id'd walls, rooms, slabs, roofs, storeys · B: separate building object with own ids, undo, migration · C: keep as is, document the split
- D-4 · R1-Q3 · Which circuit model survives (core model view)? — A: `data.circuits` authority; section entries derived · B: section entries authoritative; `data.circuits` derived · C: keep both, with a sync step
- D-5 · R1-Q4 · The legacy cable tool and the `cables` collection? — A: retire tool; migrate cables to paths, report rest · B: keep the tool as it is · C: keep the data, remove the tool
- D-6 · R1-Q5 · How are storeys modelled? — A: ordered id'd list of levels, any length · B: exactly three fixed levels · C: three fixed levels plus optional attic/extra
- D-7 · R1-Q6 · What is the 2.0 undo model? — A: command log, the same as the run log · B: snapshots scoped per command · C: snapshots with structural sharing
- D-8 · R1-Q7 · When are the live data-loss bugs (F24, F6, F7) fixed? — A: 1.x hotfix pack now, before any wave · B: only in the 2.0 document · C: F24 now, the rest in 2.0
- D-9 · R3-Q1 · How do the engine's three passes come out? — A: strangle the baseline behind one versioned pass contract · B: write the passes new; baseline only the oracle · C: keep `plan()` whole; add run log, viewports
- D-10 · R3-Q2 · The CLA job's code inside the bundled engine? — A: move it out into a CLI job adapter · B: leave it in the core · C: delete it with the CLA CLI
- D-11 · R3-Q3 · What is the engine's parity bar? — A: committed engine golden, run on every machine · B: keep the client-data-gated spec-98 §6 · C: both
- D-12 · R3-Q4 · One export for the three passes? — A: one `vrg-wiring-run` file every consumer reads · B: one format per consumer · C: version only `_takeoff.json` now; rest in P4
- D-13 · R3-Q5 · Where is the trunk chosen? — A: closes pass 2, as today, own viewport · B: in pass 1, congestion term dropped · C: provisional in pass 1, re-optimised after pass 2
- D-14 · R3-Q6 · Is the szobadoboz itself the service-point box? — A: yes; no extra box, szobadoboz sized for runs · B: separate 2-gang box per used room face · C: one extra box per szobadoboz
- D-15 · Q-R2-1 · Which geometry is the authority, rooms or walls? — A: rooms; walls derived; marks on room faces · B: walls; rooms derived; marks on wall id + `u` · C: both stored; link table plus propagation step
- D-16 · Q-R2-2 · Where does the topology live? — A: own collection of typed links, migrated once · B: fields stay on devices, with schema and pruning · C: per circuit (`c.topo`)
- D-17 · Q-R2-3 · What is the engine's result in 2.0? — A: saved run record, played back by viewports · B: keep writing `gen:'bl'` paths, plus a log · C: store nothing; recompute on every view
- D-18 · Q-R2-4 · A drawn line or slot whose end moves? — A: ends are references; re-attach, or list and keep · B: keep coordinates; raise a check · C: delete the line; ask for a redraw
- D-19 · Q-R2-5 · Side-effect automatic writes (reseat, retype, box size, `up`)? — A: each a named autowork step, logged, undoable · B: keep them silent, but logged · C: leave them as they are
- D-20 · Q-R2-6 · Engine output already saved in the mixed shape? — A: migrate on load, resolve circuits once, report count · B: leave old files; doubled metres until re-run · C: refuse to price until the engine re-runs
- D-21 · R4-Q1 · What is a device's identity key? — A: BRIDGE code + variant; `type` a legacy alias · B: a manufacturer `partId` · C: keep `type`, add `code` beside it
- D-22 · R4-Q2 · Where does the one device taxonomy live? — A: versioned JSON in the repo; Inventory reads it · B: Planner source; the Inventory keeps a copy · C: the Inventory catalogue owns it
- D-23 · R4-Q3 · Which circuit model survives (electrical view)? — A: `data.circuits` only; `req` becomes autowork output · B: keep `req` for classic plans · C: keep both stored models
- D-24 · R4-Q4 · Switch control: what is the stored fact? — A: `ctl` is the fact; `swMap` derived · B: `swMap` is the fact · C: keep both
- D-25 · R4-Q5 · Classic plans (no stack) in 2.0? — A: migrate to a Villany Stack; one placement path · B: keep classic Device/Space tools beside the endpoint tool · C: drop classic plans
- D-26 · R4-Q6 · Does an endpoint's role move with its layer? — A: stored at placement; re-role explicit and reported · B: role derived from the layer · C: forbid layer moves for endpoints
- D-27 · R4-Q7 · What is a device's ref (the site label)? — A: stored, unique, issued once; renumbering explicit · B: derived at display from room + running number · C: keep today's per-tool rules
- D-28 · R6-Q1 · Do verbs take arguments? — A: every action declares args; `exec(id, args)` · B: argument-free actions plus a separate agent API · C: as today: set the selection, then run
- D-29 · R6-Q2 · How do non-mouse callers drive pointer tools? — A: pointer tools become verbs with model coordinates · B: synthetic pointer events at screen pixels · C: pointer tools stay user-only
- D-30 · R6-Q3 · What happens to `confirm()` and `prompt()`? — A: the question is data; each surface answers · B: remote callers always answer yes · C: confirm-guarded verbs refused to remote callers
- D-31 · R6-Q4 · One generated menu model for the three UIs? — A: one model from the verbs plus curated ordering · B: keep the three UIs; add a reachability test · C: retire classic panels; Simplified UI plus palette
- D-32 · R6-Q5 · The device protocol for 2.0? — A: written `vrg-link` v2 spec; v1 readable one version · B: keep the v1 envelope, document it as built · C: defer until the console board is designed
- D-33 · R6-Q6 · The two dead QR codes (`qr.cmd`, `qr.dl`)? — A: hide until the 2.0 relay serves verbs · B: fix them now on the 1.x relay · C: drop them
- D-34 · R6-Q7 · Gate phone control on pairing now? — A: yes, in the 1.x relay: paired phone or local · B: wait for the MCP Q-07 C pack · C: leave it open; the LAN is trusted
- D-35 · R5-Q1 · What do the first P-2 viewports render from? — A: the view core `viewRender(def)` plus lifted builders · B: the live `draw()` with a per-step style flag · C: none until the console board is designed
- D-36 · R5-Q2 · Who owns the position of a glued box? — A: geometry: the device; the node derives it · B: both copies, central sync, disagreement check · C: the topology node owns it
- D-37 · R5-Q3 · Wall and room notes when the geometry changes? — A: key to wall/room id, migrate, report unplaceable · B: keep coordinate keys; only report orphans · C: fold them into the plan notes
- D-38 · R5-Q4 · The editor session in 2.0? — A: live edit + Mentés/Elvetés as one undo group · B: drop the session; every edit a global undo step · C: each editor a separate document merged on save
- D-39 · R5-Q5 · What does autowork mean for the wall and plane editors? — A: places endpoints, routes chases, scrubbable run log · B: only auto-tidy (snap, align, space) · C: surface editors stay manual
- D-40 · R5-Q6 · What does autosave keep while an editor session is open? — A: committed state plus the session as separate draft · B: as today: live edits saved; a crash commits them · C: pause autosave; a crash loses session edits
- D-41 · R7-Q1 · How is the cinema routed in 2.0? — A: a constraint profile of the one engine · B: a separate pass registered as an engine step · C: no cinema auto-routing; spots and cable list only
- D-42 · R7-Q2 · Where do the facts that layer roles carry live? — A: on records and in `data`; roles only group · B: stay on roles; block fact-changing dissolve/adopt · C: keep as is
- D-43 · R7-Q3 · A `vrg-sketch` package with an unknown `v`? — A: refuse, name the version, ask for an update · B: open best-effort with a warning · C: keep as is (no check)
- D-44 · R7-Q4 · What happens to the phone solver's report? — A: store on `B.survey`; open items until checked · B: show once on import, then discard · C: keep the one-line HUD count
- D-45 · R7-Q5 · Are BRIDGE-only features part of the 2.0 core? — A: no: extensions on the named registry · B: yes, rebuilt with the core · C: park until the wiring workline is done
- D-46 · R7-Q6 · What does the client preview show of Meglévő and hidden layers? — A: only the finished work; bontandó and hidden left out · B: everything, bontandó marked as removed · C: keep as is (every device, every kept level)
- D-47 · P4-Q1 · One trail format for all autowork, wiring export included? — A: one `vrg-run-log` for every step · B: `vrg-run-log` plus a separate `vrg-wiring-run` wrapper · C: one format per consumer
- D-48 · P4-Q2 · Wiring before conduits & containers? — A: pathway → wiring → conduits & containers · B: conduits first, provisional, re-sized after wiring · C: one combined step with two viewports
- D-49 · P4-Q3 · Is the undo history saved with the project? — A: no; the journal lives in the session · B: save the whole journal · C: save the last N entries
- D-50 · P4-Q4 · What does an override mid-run do to later steps? — A: pin kept; the step re-runs at once · B: pin kept; the rest marked stale until re-run · C: no overrides during a run
- D-51 · P4-Q5 · What does a quote price when the wiring run is stale? — A: priced, marked "elavult futás" with change count · B: not priced; circuits listed as missing · C: only accepted records are priced
- D-52 · P4-Q6 · What is a step viewport before the console board exists? — A: separate live window plus headless SVG tool · B: static SVG snapshots only · C: panels inside the main page only
- D-53 · P4-Q7 · When do saved files change shape? — A: staged: new collections in v1, v2 with wave 2 · B: write v1 until wave 7, then switch · C: v2 from wave 1, plus a lossy 1.x export
- D-54 · P4-Q8 · Destructive verbs from a paired phone? — A: allowed, confirm token answered on the phone · B: allowed only if confirmed on the Planner's screen · C: refused; phone gets read/view/edit only
- D-55 · W1-Q1 · What do older builds see in a W1-saved file? — A: a derived shadow of the 1.x topology fields · B: store only; older builds lose the topology · C: bump the file version now; older builds refuse
- D-56 · W1-Q2 · What does a hand edit to an auto-made record mean? — A: every edit becomes an override at once · B: only correction tools override; plain edits reverted · C: the first edit detaches the record from the run
- D-57 · W1-Q3 · How far does the agent's wiring read reach in W1? — A: in-page verb plus MCP tool over saved files · B: in-page verb only until W4 · C: the live tab now, through the 1.x relay
- D-58 · W1-Q4 · When a correction and a re-run disagree? — A: correction wins; conflict error, confirm to accept · B: run wins; the correction orphaned, reported · C: the run is refused until resolved

## Merged decisions

`review/SYNTHESIS.md` §6 merges the 45 family questions (D-2…D-46) into eleven decisions plus one hotfix decision. The
answers inside one group are meant to go together.

0. **(Before P4) The 1.x hotfix pack.** Fix the H list of SYNTHESIS §3 now; migrate mixed-shape engine output on load;
   gate phone control on pairing; hide the two dead QR codes. — **D-8** (R1-Q7), **D-20** (Q-R2-6), **D-33** (R6-Q6),
   **D-34** (R6-Q7)
1. **The geometry ↔ topology link.** Explicit, id'd link records; geometry owns positions, topology owns connections in its
   own collection; ends are references; one move function. — **D-2** (R1-Q1), **D-16** (Q-R2-2), **D-18** (Q-R2-4),
   **D-36** (R5-Q2)
2. **One document for geometry.** Walls, rooms, slabs, roofs and an id'd levels list inside the document; facts carried by
   layer roles move onto records. — **D-3** (R1-Q2), **D-6** (R1-Q5), **D-42** (R7-Q2)
3. **The geometric authority and anchors.** Rooms or walls as the authority; marks and notes anchored by id. — **D-15**
   (Q-R2-1), **D-37** (R5-Q3)
4. **One circuit model and switch control.** `data.circuits` is the record; section entries and `req` derived; `ctl` the
   fact, `swMap` derived. — **D-4** (R1-Q3), **D-23** (R4-Q3), **D-24** (R4-Q4)
5. **Device identity, taxonomy and refs.** Code + variant; one versioned taxonomy file; classic plans migrated; roles stored
   on the device; refs issued once. — **D-21** (R4-Q1), **D-22** (R4-Q2), **D-25** (R4-Q5), **D-26** (R4-Q6), **D-27**
   (R4-Q7)
6. **Undo = command log = run log.** One log for user edits and autowork; side-effect writes become named steps; the editor
   session is an undoable group with its own draft autosave; editors get autowork. — **D-7** (R1-Q6), **D-19** (Q-R2-5),
   **D-38** (R5-Q4), **D-39** (R5-Q5), **D-40** (R5-Q6)
7. **One command surface.** Verbs with arguments; pointer tools as verbs; confirms as data; one generated menu model; one
   written device protocol. — **D-28** (R6-Q1), **D-29** (R6-Q2), **D-30** (R6-Q3), **D-31** (R6-Q4), **D-32** (R6-Q5)
8. **The wiring engine in 2.0.** Strangle or rebuild the three passes behind one pass contract; where the trunk is chosen;
   one run record and export; the engine golden; the szobadoboz as service-point box; the cinema as a constraint profile.
   — **D-9** (R3-Q1), **D-11** (R3-Q3), **D-12** (R3-Q4), **D-13** (R3-Q5), **D-14** (R3-Q6), **D-17** (Q-R2-3),
   **D-41** (R7-Q1). SYNTHESIS notes that Q-R2-3 and R3-Q4 name the format differently ("pick one"); P4 takes that up as
   **D-47** (P4-Q1).
9. **Viewports.** The first P-2 views render from the view core and the lifted editor builders. — **D-35** (R5-Q1)
10. **Imports and client-facing output.** Refuse unknown sketch versions; keep the solver's report; the client preview
    shows only the finished work. — **D-43** (R7-Q3), **D-44** (R7-Q4), **D-46** (R7-Q6)
11. **Scope of the core.** Retire the legacy cable tool; BRIDGE-only features become extensions; job-specific CLI code
    leaves the bundled engine. — **D-5** (R1-Q4), **D-45** (R7-Q5), **D-10** (R3-Q2)

Outside the SYNTHESIS groups (raised before or after it): **D-1** (N0 setup), **D-47…D-54** (P4-Q1…Q8, the core design),
**D-55…D-58** (W1-Q1…Q4, the wave-1 build pack).

## The questions

### N0 · setup

### D-1 · N0 · N0 setup · which base branch the night branch takes in
On the laptop the base checkout `C:\VRG-laptop` was on `ccr-2466c7e9-llfitq` (16 Nooro commits, no Planner work),
not on `remote/2026-12` as GO-PLANNER2-NIGHT §1 expects. The setup step merges the base branch in.
- A (recommended, assumed): merge `origin/remote/2026-12` (817d87b2), the laptop's real base, and leave the Nooro branch out.
- B: merge the checked-out Nooro branch as the letter of §1 says (brings 34 unrelated Nooro files into the night branch).
- C: merge nothing; run on the program branch alone.
Provisional on it: the merge commit 60b65b5b and the census at that commit (only its header changed).

### N1 · R1 (`review/R1-core-model.md` §7)

### D-2 · N1 · R1-Q1 · the authority for a device↔conduit attachment
What is the authority for a device↔conduit attachment (P-1)?
- A (recommended, assumed): an explicit, id'd link record is the only attachment. Geometry owns positions, topology owns
  connections. A move on either side goes through one function that propagates along glued links or reports what it
  could not keep. Coordinate coincidence is never a link.
- B: keep today's mix (stored links plus coincidence matching), and add the missing propagation to the plan view.
- C: topology owns node positions: a node always snaps to its device, and the device is the only coordinate.
Provisional on it: R1 §4–§6; SYNTHESIS §4; P4 §1.1.

### D-3 · N1 · R1-Q2 · the building geometry and the document
The building geometry and the document.
- A (recommended, assumed): one document. Walls, building rooms, slabs, roofs and storey heights become id'd collections of
  the document, with undo, save and migration like the rest. The two room models and the two roof models merge.
- B: keep a separate building object, but give it its own ids, undo and migration.
- C: keep as is and document the split.
Provisional on it: R1 §4–§6; SYNTHESIS §4; P4 §1.1, §1.2; P4 §5 Wave 2 (the geometry document).

### D-4 · N1 · R1-Q3 · which circuit model survives
Which circuit model survives?
- A (recommended, assumed): `data.circuits` (A ids, members) is the authority. The per-section wiring entries become
  derived runs that reference circuit ids. The `num|name` sidebar model and its palette go.
- B: the section entries stay authoritative and `data.circuits` is derived from them.
- C: keep both, with a sync step.
Provisional on it: R1 §4–§6; SYNTHESIS §4; P4 §1.2; W1 §2.1.

### D-5 · N1 · R1-Q4 · the legacy cable tool and the `cables` collection
The legacy cable tool and the `cables` collection.
- A (recommended, assumed): retire the tool. Existing cables load read-only and are migrated into paths where possible,
  and the rest are reported.
- B: keep the tool as it is.
- C: keep the data, remove the tool.
Provisional on it: R1 §4–§6; SYNTHESIS §4; P4 §1.2, §1.6, §5 Wave 7.

### D-6 · N1 · R1-Q5 · storeys
Storeys.
- A (recommended, assumed): levels become data: an ordered, id'd list of any length. The 3 levels of today become a
  migration of `ORD`/`LH`/`DROPC`/`SLABS`.
- B: keep exactly three fixed levels.
- C: three fixed levels plus an optional attic or extra level.
Provisional on it: R1 §4–§6; SYNTHESIS §4; P4 §1.2.

### D-7 · N1 · R1-Q6 · the 2.0 undo model
The 2.0 undo model.
- A (recommended, assumed): a command log (`{do, undo, label, actor}`). It is also P-3's run log, so an automatic step and
  a user edit are undone and played back the same way.
- B: keep snapshots, scoped per command.
- C: snapshots with structural sharing (immutable collections).
Provisional on it: R1 §4–§6; SYNTHESIS §5; P4 §3.3; W1 Step 2 (`exec`, the journal).

### D-8 · N1 · R1-Q7 · the live data-loss bugs (F24, F6's duplicate walls, F7)
The live data-loss bugs this review found (F24, F6's duplicate walls, F7).
- A (recommended, assumed): fix them in 1.x now, as one small hotfix pack with a spec each, before any strangler wave:
  they lose or corrupt work today, and the 2.0 document replaces this code only later.
- B: leave 1.x as it is and fix them only in the 2.0 document.
- C: fix only F24 (the one that loses work silently) now, the rest in 2.0.
Provisional on it: R1 §4–§6; SYNTHESIS §3, §5; P4 §5 Wave 0.

### N2 · R3 (`review/R3-wiring-engine.md` §7)

### D-9 · N2 · R3-Q1 · how the three passes come out of the engine
How the three passes come out of the engine.
- A (recommended, assumed): strangle `tools/baseline`: lift pass 1 (the graph block `plan.js:56-91`: service points,
  anchors, `network.build` and the crossing edges, fed by the step-1 drop groups), pass 2 (`plan()` §3–7, ending with the
  trunk choice) and pass 3 (§8–9, with the riser and prepared-route bypasses folded in) out behind one versioned pass
  contract, adding the run log first. The PCB-style router (G8) comes later as a second implementation of pass 2 under the
  same contract, and parity is proven against today's output.
- B: write the three passes new, as the ruling's "rebuild" reads, with the baseline kept only as the parity oracle.
- C: keep `plan()` whole; add only the run log and per-step viewports around it.
Provisional on it: R3 §4–§6; P4 §2.1; W1 §1.7 and W1 Steps 8–10 (the passes lifted along R3's seams).

### D-10 · N2 · R3-Q2 · the CLA job's code inside the bundled engine
The CLA job's code inside the bundled engine (the CLA answers branches in F10: worktop, island, lighting zones, socketPlan,
shutterSwitch, prepared, risers, floorLinks, adoptSwitches, ctlPin, the kind-106 pairing).
- A (recommended, assumed): move them out of the core into a CLI job adapter. The core reads only the Planner model;
  `to-planner` keeps the CLA acceptance possible.
- B: leave them in the core as they are.
- C: delete them together with the CLA CLI, since the job is delivered.
Provisional on it: R3 §4–§6; P4 §5 Wave 7.

### D-11 · N2 · R3-Q3 · the parity bar for the engine
The parity bar for the engine.
- A (recommended, assumed): add an engine golden: the practice flat plus spec-100's synthetic plans, with leg, box, checks
  and takeoff hashes committed and run on every machine. Any change is accepted by the Founder, as with the render goldens.
- B: keep relying on the client-data-gated spec-98 §6.
- C: both.
Provisional on it: R3 §4–§6; SYNTHESIS §5; P4 §5 Wave 0; W1 §4 (the parity gates of every step).

### D-12 · N2 · R3-Q4 · one export for the three passes
One export for the three passes.
- A (recommended, assumed): one `{format: 'vrg-wiring-run', version: 1}` file holding the three passes and the run log.
  The pass Viewer, the Rajztár D11/D12 generator, the Workflow Kit takeoff and MCP Q-19 all read it. `_takeoff.json`, and
  the Sketcher's existing `vrg-sketch-takeoff` (`tests/spec-112-sketch-survey.js:27`), become views of it. The BRIDGE
  Tuner packs keep the Tuner's own format.
- B: one format per consumer.
- C: version only `_takeoff.json` now; decide the rest in P4.
Provisional on it: R3 §4–§6; SYNTHESIS §4; P4 §1.2, §3.1 (the format name is folded into P4-Q1, D-47); W1 §2.3.

### D-13 · N2 · R3-Q5 · where the trunk is chosen
Where the trunk is chosen (F2, RT3-4). GO ROUTE puts the trunk pathway first; the code can choose it only after the room
runs, because it needs their service points and cable counts.
- A (recommended, assumed): pass 1 is the candidate graph only; the trunk choice closes pass 2, as the code does today,
  and gets its own viewport there.
- B: choose the trunk in pass 1 without the congestion term (`congest` 0), accepting that home runs no longer spread.
- C: a provisional trunk in pass 1, re-optimised after pass 2.
Provisional on it: R3 §4–§6; P4 §2.1; W1 §1.2, Step 10.

### D-14 · N2 · R3-Q6 · is the szobadoboz the service-point box
Is the szobadoboz itself the service-point box? (F14)
- A (recommended, assumed): yes: the engine's fill check already says so; the glue draws no extra box for a `szoba`
  service point, and the szobadoboz's size takes the runs.
- B: keep a separate 2-gang distribution box per used room face beside it, and fix the fill check to match.
- C: one extra box per szobadoboz, not per face.
Provisional on it: R3 §4–§6; P4 §2.1; W1 §1.2.

### N3 · R2 (`review/R2-wiring-ui.md` §7)

### D-15 · N3 · Q-R2-1 · rooms or walls as the geometric authority
Which geometry is the authority, rooms or walls? (F6, F2)
- A (recommended, assumed): rooms. The clear outline the user measured is the authority. Walls are derived on demand from
  it, and a hand-drawn wall is an exception stored as such. Marks anchor on a room face (room id + edge + offset), so a
  wall rebuild cannot move them.
- B: walls. Rooms are derived from the wall network, and marks stay on wall id + `u`.
- C: both stay stored as today, with an explicit link table and a propagation step after every edit.
Provisional on it: R2 §4–§6; SYNTHESIS §4; P4 §1.2.

### D-16 · N3 · Q-R2-2 · where the topology lives
Where does the topology live? (F1, F5)
- A (recommended, assumed): in its own collection. Nodes are device and opening ids. Each link is typed: feed (`up`),
  control (`ctl` / `grp`), meet, slot, via, member. Devices keep only geometry and kind. Derived facts (`swType`,
  `jbSize`, `c.rooms`) are computed on read. A one-time migration moves today's fields over.
- B: keep the fields on the devices, but declare a schema for them, migrate them and prune them like `link`.
- C: per circuit (`c.topo`), as the Topology View r1 planned.
Provisional on it: R2 §4–§6; SYNTHESIS §4; P4 §1.1, §1.2; W1 §2.1 and §2.5 (the store and its migration; W1 §6.2 lists
it as a basis).

### D-17 · N3 · Q-R2-3 · the engine's result in 2.0
What is the engine's result in 2.0? (F8, F14, P-6)
- A (recommended, assumed): a saved run record `{format:'vrg-wire-run', version:1}`. It holds the input `sig`, the passes,
  a step log (G7), the legs, boxes and cables. Viewports play it back. "Felrajzolás" turns chosen parts into ordinary
  paths. Quantities read the record, not display text.
- B: keep writing `gen:'bl'` paths and boxes into the drawing, as today, plus a log.
- C: store nothing. Recompute on every view.
Provisional on it: R2 §4–§6; SYNTHESIS §4; P4 §1.2, §3.1 (the format name is folded into P4-Q1, D-47); W1 §2.2–§2.3
(listed in W1 §6.2 as a basis).

### D-18 · N3 · Q-R2-4 · a hand-drawn line or slot whose end moves
What happens to a hand-drawn line or a slot when its end moves? (F3, F4)
- A (recommended, assumed): the ends are references (a device id, an opening slot, a wall-face point), never copied
  coordinates. A moved end re-attaches. A line that can no longer attach is listed for the user and kept.
- B: keep the drawn coordinates and raise a check when an end has moved.
- C: delete the line and ask for a redraw.
Provisional on it: R2 §4–§6; SYNTHESIS §4; P4 §1.2, §1.3 (listed in W1 §6.2 as a basis).

### D-19 · N3 · Q-R2-5 · automatic side-effect writes
Automatic writes that happen as a side effect today (reseat, retype, box size, `up` refresh inside Pályák; F9).
- A (recommended, assumed): each becomes a named autowork step. It has its own entry in the run log and its own undo step,
  and its result message says what changed.
- B: keep them silent, but write them to a log.
- C: leave them as they are.
Provisional on it: R2 §4–§6; P4 §1.4, §3.3, §5 Wave 1; W1 §3.1, §3.3, Step 12.

### D-20 · N3 · Q-R2-6 · engine output already saved in the mixed shape
What happens to engine output already saved in the mixed shape? (F14, F22, F23; from the red team) Saved plans, and
`.vplan` files written by the CLI, carry engine pipes with a circuit id in `circuit`, refs in `circuits` and the cables as
text; the CLI's files also lack `gen:'bl'`. Today they count double in the BOM.
- A (recommended, assumed): one migration on load: a section whose `circuits` holds strings (or that carries `leg` /
  `kind`) is recognised as engine output, its circuits are resolved to the circuit ids once (no double entry), the path is
  marked as engine output, and the load reports how many were converted.
- B: leave old files as they are; only new runs write the fixed shape. Old quotes keep the doubled metres until the user
  runs the engine again.
- C: refuse to price such a file until the user re-runs Pályák + Vezetékek on it.
Provisional on it: R2 §4–§6; SYNTHESIS §3, §5; P4 §1.6, §5 Wave 0; W1 §2.5, Step 0.

### N4 · R4 (`review/R4-electrical.md` §7)

### D-21 · N4 · R4-Q1 · a device's identity key
What is a device's identity key? (A recommended: codes already drive cables, fill and icons; a part number is the
Inventory's answer to a code, not the plan's fact.)
- A (recommended, assumed): the BRIDGE code + variant (`SOC`/`s04`), with the classic types folded in as codes and `type`
  kept only as a legacy alias.
- B: a manufacturer `partId` (1.0 review §2.1).
- C: keep `type` and add `code` beside it.
Provisional on it: R4 §4–§6; P4 §1.2, §5 Wave 3.

### D-22 · N4 · R4-Q2 · where the one taxonomy lives
Where does the one taxonomy live?
- A (recommended, assumed): one versioned JSON in the repo (`{format:'vrg-device-taxonomy', version}`), baked into the
  Planner build and read by the Inventory import.
- B: in Planner source, the Inventory keeps a copy.
- C: the Inventory catalogue owns it.
Provisional on it: R4 §4–§6; P4 §5 Wave 3.

### D-23 · N4 · R4-Q3 · which circuit model survives
Which circuit model survives?
- A (recommended, assumed): `data.circuits` as the only record; `req` and the implicit room / dedicated / lighting groups
  become what autowork writes into it.
- B: keep `req` for classic plans.
- C: keep both stored models.
Provisional on it: R4 §4–§6; SYNTHESIS §4; P4 §1.2, §5 Wave 3; W1 §0.

### D-24 · N4 · R4-Q4 · switch control
Switch control.
- A (recommended, assumed): `ctl` (which lamps) is the fact; terminals (`swMap`) are derived from the switch type.
- B: `swMap` is the fact.
- C: keep both.
Provisional on it: R4 §4–§6; P4 §1.2, §1.3.

### D-25 · N4 · R4-Q5 · classic plans (no stack) in 2.0
Classic plans (no stack) in 2.0.
- A (recommended, assumed): they open as a Villany Stack through a migration, one placement path.
- B: keep the classic Device / Space tools beside the endpoint tool.
- C: drop classic plans.
Provisional on it: R4 §4–§6; P4 §5 Wave 3.

### D-26 · N4 · R4-Q6 · does an endpoint's role move with its layer
Does an endpoint's role move with its layer?
- A (recommended, assumed): the role is stored on the device at placement; moving it to another layer is an explicit
  re-role, reported.
- B: keep the role derived from the layer.
- C: forbid layer moves for endpoints.
Provisional on it: R4 §4–§6; P4 §1.2.

### D-27 · N4 · R4-Q7 · a device's ref
What is a device's ref (the label on the schedule, cable list and site labels)? (F20, F21, RT4-6/7) (A recommended: a
label written on a box on site must not change or repeat when the plan is edited later.)
- A (recommended, assumed): a stored ref, unique per plan, issued once from a forward counter per prefix (never re-issued
  after a delete), a copy gets a fresh one, renumbering is an explicit previewed step.
- B: derived at display time from room + running number (as the `epRef` comment intends), so it can shift when devices
  are added or deleted.
- C: keep today's per-tool rules.
Provisional on it: R4 §4–§6; SYNTHESIS §4; P4 §1.2, §5 Wave 3.

### N5 · R6 (`review/R6-command-surface.md` §7)

### D-28 · N5 · R6-Q1 · do verbs take arguments
Do verbs take arguments?
- A (recommended, assumed): every action declares `args` and target kinds and runs as `exec(id, args)`. Menus, the phone,
  the console board and agents pass the target and values explicitly. The selection stays a convenience default.
- B: actions stay argument-free. A separate parameterised agent API sits beside them.
- C: as today: callers set the selection, then run.
Provisional on it: R6 §4–§6; P4 §4.1; W1 Step 2 (`exec`).

### D-29 · N5 · R6-Q2 · pointer tools for non-mouse callers
How are pointer tools driven by non-mouse callers? (MCP Q-04, with the evidence in R6-F8.)
- A (recommended, assumed): each pointer tool becomes a verb with model coordinates, which the pointer adapter fills from
  clicks. Agents, the phone and the console call the verb directly. It works headless.
- B: synthetic pointer events at screen pixels, as the gamepad does (`plan.click`). This works only in a live tab with
  layout.
- C: pointer tools stay user-only. Agents get only the plain verbs.
Provisional on it: R6 §4–§6; P4 §4.2.

### D-30 · N5 · R6-Q3 · `confirm()` and `prompt()`
What happens to `confirm()` and `prompt()`? (MCP Q-05, with the evidence in R6-F9.)
- A (recommended, assumed): the question becomes data on the verb. The surface answers it: the UI shows its modal, an
  agent gets `needs-confirm` unless it passes `confirm:true`, and the phone and console show their own prompt.
- B: remote callers always answer yes.
- C: confirm-guarded verbs are refused to every remote caller.
Provisional on it: R6 §4–§6; P4 §4.3.

### D-31 · N5 · R6-Q4 · one generated menu model
Three UIs: one generated menu model?
- A (recommended, assumed): one menu model generated from the verbs, plus one curated ordering file. The classic frame,
  the Simplified dial, the gamepad wheel, the phone pad and the CYD are presentations of it. Context menus are generated
  from `on:` kinds.
- B: keep the three UIs as they are. Add a reachability test so none names a missing verb.
- C: retire the classic side panels and keep only the Simplified UI plus the palette.
Provisional on it: R6 §4–§6; P4 §4.4.

### D-32 · N5 · R6-Q5 · the device protocol for 2.0
The device protocol for 2.0.
- A (recommended, assumed): one written spec in `docs/` with a `{format:'vrg-link', version:2}` envelope. It covers the
  relay's `/whoami` contract (shared by the QR module, the link panel and the relay), `cmd {id,args}` routed only to the
  verb executor, multi-peer addressing and Q-07 C trust. The old envelope stays readable for one version, and the
  synthetic keys and the separate commands table are retired.
- B: keep the v1 envelope and only document it as built.
- C: defer the protocol until the console board is designed.
Provisional on it: R6 §4–§6; P4 §4.5, §5 Wave 4.

### D-33 · N5 · R6-Q6 · the two QR codes that point at nothing
The two QR codes that point at nothing (`qr.cmd`, `qr.dl`, R6-F6).
- A (recommended, assumed): hide them until the 2.0 relay serves a verb endpoint, then rebuild them on it. (The lost 05f
  did this: its test asserts that `cmd` and `dl` report as unserved, R6-F6.)
- B: fix them now on the 1.x relay (add `/cmd` and `/dl` routes and align `/whoami`).
- C: drop them.
Provisional on it: R6 §4–§6; P4 §5 Wave 4.

### D-34 · N5 · R6-Q7 · gate phone control on pairing now
Gate phone control on pairing now? (R6-F7, RT6-5.)
- A (recommended, assumed): yes, in the 1.x relay: forward `cmd` and `keys` only from a paired (trusted) phone or a local
  app. An unpaired `phone-sender.html` then asks for pairing instead of driving the Planner.
- B: wait for the MCP Q-07 C pack (Origin check, `via` stamp) and leave plain control open until then.
- C: leave plain control open: the LAN is trusted.
Provisional on it: R6 §4–§6; SYNTHESIS §3; P4 §4.5; W1 Step 0 (the relay gate, #41).

### N6 · R5 (`review/R5-render-editors.md` §7)

### D-35 · N6 · R5-Q1 · what the first P-2 viewports render from
What do the first P-2 viewports render from?
- A (recommended, assumed): the view core: `viewRender(def)` plus the lifted elevation and plane builders. Each step is a
  view def and opens in its own window or panel.
- B: the live `draw()` with a per-step style flag.
- C: none until the console board is designed.
Provisional on it: R5 §4–§6; P4 §2.2, §5 Wave 5.

### D-36 · N6 · R5-Q2 · who owns the position of a glued box
Who owns the position of a box that a path is glued to?
- A (recommended, assumed): geometry does. The device holds the position, and the topology node references the device
  and derives its position.
- B: keep both copies, with a central sync and a check that reports disagreement.
- C: the node owns it.
Provisional on it: R5 §4–§6; SYNTHESIS §4; P4 §1.1, §1.2, §1.6.

### D-37 · N6 · R5-Q3 · wall and room notes when the geometry changes
Wall and room notes when a wall moves or a room changes shape.
- A (recommended, assumed): key them to the wall or room id, migrate the old keys, and report any note that cannot be
  placed.
- B: keep coordinate keys and only report orphans.
- C: fold them into the plan notes.
Provisional on it: R5 §4–§6; SYNTHESIS §4; P4 §1.2, §1.6.

### D-38 · N6 · R5-Q4 · the editor session in 2.0
The editor session in 2.0.
- A (recommended, assumed): keep "edit live, then Mentés/Elvetés" as one undoable group of commands.
- B: drop the session. Every edit is a normal global undo step.
- C: make each editor a separate document that is merged on save.
Provisional on it: R5 §4–§6; P4 §3.3, §5 Wave 5.

### D-39 · N6 · R5-Q5 · what autowork means for the wall and plane editors
What "autowork" means for the wall and plane editors.
- A (recommended, assumed): the computer places endpoints at standard heights and routes chases by the rules, step by step
  on the surface, with a run log you can scrub.
- B: only auto-tidy (snap, align, space evenly).
- C: the surface editors stay manual, and autowork lives only in the topology and wiring editors.
Provisional on it: R5 §4–§6; P4 §2.1, §5 Wave 5.

### D-40 · N6 · R5-Q6 · autosave during an editor session (F20)
What autosave keeps while an editor session is open (F20).
- A (recommended, assumed): autosave the committed state plus the open session as a separate draft; after a reload or
  crash the Planner offers "restore the editor session" or "discard it".
- B: keep today's behaviour: autosave writes the live edits, so a crash commits them.
- C: pause autosave while a session is open; a crash loses the session's edits.
Provisional on it: R5 §4–§6; P4 §1.5, §3.3, §5 Wave 5.

### N7 · R7 (`review/R7-stack-cinema-sketch.md` §7)

### D-41 · N7 · R7-Q1 · how the cinema is routed in 2.0
How should the cinema be routed in 2.0?
- A (recommended, assumed): fold it into the one engine as a constraint profile (Mozi fal faces, the AV circuit group,
  separation from Erősáram).
- B: keep the cinema router as a separate pass, registered as an engine step with its own run log.
- C: drop cinema auto-routing and keep only the spots and the cable list.
Provisional on it: R7 §4–§6; P4 §5 Wave 6.

### D-42 · N7 · R7-Q2 · where the facts carried by roles live
Where do the facts that roles carry today live (Meglévő / bontás, cable-only, the cinema setup)?
- A (recommended, assumed): on the records and in `data`. A layer role is only a grouping, so dissolving a stack or moving
  an item between layers never changes the BOM without a report.
- B: keep them on roles, but block dissolve and adopt when they would change facts, and list what would change.
- C: keep as is.
Provisional on it: R7 §4–§6; SYNTHESIS §4; P4 §1.2, §5 Wave 6.

### D-43 · N7 · R7-Q3 · a `vrg-sketch` package with an unknown `v`
What happens to a `vrg-sketch` package with an unknown `v`?
- A (recommended, assumed): refuse it with a message naming the version and asking for a Planner update. Accept v1 up to
  the known maximum, as the client preview does.
- B: open it best-effort with a warning.
- C: keep as is (no check).
Provisional on it: R7 §4–§6; P4 §1.5, §2.1.

### D-44 · N7 · R7-Q4 · the phone solver's report
What happens to the phone solver's report (conflicting and inferred sizes, warnings)?
- A (recommended, assumed): store it with the project on `B.survey` and show it on the survey sheet as open items until
  checked.
- B: show the full list once on import, then discard it.
- C: keep the one-line HUD count.
Provisional on it: R7 §4–§6; SYNTHESIS §4; P4 §1.2, §2.1.

### D-45 · N7 · R7-Q5 · BRIDGE-only features and the 2.0 core
Are the BRIDGE-only features (movement traces, the portal graph, the cinema) part of the 2.0 core?
- A (recommended, assumed): no: they become extensions on the named registry (seam 1), outside the core model, and the
  core rebuild does not wait for them.
- B: yes, they are rebuilt with the core.
- C: park them until the wiring workline is done.
Provisional on it: R7 §4–§6; SYNTHESIS §4; P4 §1.2, §5 Wave 6.

### D-46 · N7 · R7-Q6 · the client preview: Meglévő work and hidden layers
What does the client preview show of existing (Meglévő) work and hidden layers? (R7-F22)
- A (recommended, assumed): only what the finished work will contain: *bontandó* points and hidden layers are left out,
  kept and replaced items show as the plan shows them, and the endpoint count follows.
- B: show everything, with *bontandó* points marked as removed.
- C: keep as is (every device on every kept level).
Provisional on it: R7 §4–§6; P4 §2.1, §5 Wave 6.

### N8 · the dig

None: waiting for home. `review/D1-account-b-dig.md` could not search account B on the laptop, so it raised no question.

### N9 · synthesis

None of its own. `review/SYNTHESIS.md` §6 merges the 45 family questions (see "Merged decisions"); its one open point,
that Q-R2-3 and R3-Q4 name the run format differently ("pick one"), is asked by P4 as P4-Q1 (D-47).

### N11 · P4 core design (`design/P4-core.md` §6)

### D-47 · N11 · P4-Q1 · one trail format for all autowork, the wiring export included
R3-Q4, Q-R2-3 and MCP Q-19 name three formats for the wiring result (`vrg-wiring-run`, `vrg-wire-run`,
`vrg-wiring-passes`).
- A (recommended, assumed): one `{format:'vrg-run-log', version:1}` for every step. The wiring export is the run records
  of `pathway`, `wiring` and `conduits`; the pass Viewer, the Rajztár D11/D12 generator, the takeoff and MCP Q-19 read it.
- B: `vrg-run-log` for the trail, plus a separate `vrg-wiring-run` file that wraps the three wiring runs for outside
  readers.
- C: one format per consumer.
Provisional on it: P4 §3.1; W1 §1.4, §2.2, §2.3, Step 7.

### D-48 · N11 · P4-Q2 · wiring before conduits & containers
The brief lists conduits before wiring; README P-2 and the engine put wiring first (RT3-6, R3-F2).
- A (recommended, assumed): pathway → wiring → conduits & containers. The user's box intent (preferred and mandatory
  points, G4) is entered in the topology step, before any pass runs.
- B: conduits & containers before wiring, sized provisionally and re-sized after wiring.
- C: one combined "wiring & conduits" step with two viewports.
Provisional on it: P4 §2.1; W1 §1.2.

### D-49 · N11 · P4-Q3 · is the undo history saved with the project
Is the undo history saved with the project?
- A (recommended, assumed): no. The project saves the model and the newest run record per step; the journal lives in the
  session (and the open editor session as a draft). A reopened plan starts with an empty undo list, as today.
- B: save the whole journal, so undo and "how was this made" survive a reopen (the file grows with every edit).
- C: save the last N entries.
Provisional on it: P4 §3.3; W1 Step 2 (the journal).

### D-50 · N11 · P4-Q4 · an override in the middle of an automatic run
What an override in the middle of an automatic run does to the steps after it.
- A (recommended, assumed): the pin is kept and the step re-runs at once. The entries before the pin must come out
  identical; the entries after it are recomputed, and the viewport shows what changed.
- B: the pin is kept, the rest of the run stays as it was and is marked stale until the user re-runs it.
- C: no overrides during a run; only after it ends.
Provisional on it: P4 §3.3; W1 §0, §1.4, Step 13.

### D-51 · N11 · P4-Q5 · what a quote prices when the wiring run is stale
A run becomes stale when its inputs change (P4 §1.4). What does a quote price then?
- A (recommended, assumed): it is priced, and the BOM rows it supplies and the sheet header say "elavult futás" with the
  number of changes since. Accepted records are never affected.
- B: stale wiring is not priced until the run is repeated; the BOM lists those circuits as missing.
- C: price only accepted records; a run that was never accepted is never priced.
Provisional on it: P4 §1.4.

### D-52 · N11 · P4-Q6 · what a step viewport is until the console board exists
What a step viewport is, until the console board exists.
- A (recommended, assumed): a separate live window of the same Planner file (`#view=<step>`), kept in step with the main
  window over the shared event bus, plus the same def rendered to an SVG file by a Node tool for headless use.
- B: static SVG snapshots only, written by a Node tool on demand.
- C: panels inside the main page only.
Provisional on it: P4 §2.2; W1 §0, §1.3, Step 14, §6.1 (the fallback).

### D-53 · N11 · P4-Q7 · when saved files change shape
Other readers depend on today's `.vplan.json`: the Inventory import, the CLI `to-planner`, the client preview, VRG Mobile.
- A (recommended, assumed): staged. Wave 1 adds the new collections inside the version-1 envelope (old readers ignore
  them). Version 2 comes with wave 2, and the Inventory import and the CLI are updated in the same change.
- B: keep writing version 1 until wave 7, then switch once.
- C: version 2 from wave 1, with an "Export as 1.x" (lossy, reported) for the other readers.
Provisional on it: P4 §1.5, §5 Wave 2; W1 §0, §1.7, and W1-Q1 (D-55).

### D-54 · N11 · P4-Q8 · destructive verbs from a paired phone
Destructive verbs from a paired phone.
- A (recommended, assumed): allowed, but each needs a confirm token answered on the phone, and the journal stamps it
  `via:'phone'`.
- B: allowed only when confirmed on the Planner's own screen.
- C: refused from the phone; the phone gets `read`, `view` and `edit` verbs only.
Provisional on it: P4 §4.5.

### N12 · W1 build pack (`design/W1-wiring-editor.md` §6.3)

### D-55 · N12 · W1-Q1 · what older builds see in a file saved by W1
An older Planner build loads only its known collections (`11-controls.js:252`), so it would drop `data.topology` and,
once the fields are migrated off the devices, lose the betáp-fa, switching and boxes without a word.
- A (recommended, assumed): on save, W1 also writes the 1.x topology fields as a derived shadow of the store (`d.up`,
  `d.ctl`, `d.meet`, …). A W1 reader ignores the shadow when `data.topology` exists; a spec keeps the two equal. The
  shadow ends with file version 2 (W2, P4-Q7 A).
- B: write the store only. An older build opening a W1 file loses the topology.
- C: bump the file version now, so an older build refuses W1 files (P4-Q7 C's direction, a wave early).
Provisional on it: W1 §0 (X10), §2.5, §3.1 (`01e-topo-migrate.js`), Step 5, §5, §6.1.

### D-56 · N12 · W1-Q2 · what a hand edit to an automatically made box or pipe means
What a hand edit to an automatically made box or pipe means.
- A (recommended, assumed): every edit to a record that came from a run (move, resize, delete) is recorded as an override
  at once, shown with a "kézi" mark and listed per step; a re-run keeps it; one click drops it.
- B: only the explicit correction tools make overrides; a plain edit is undone by the next re-run, with a report naming
  it.
- C: the first edit detaches the record from the run; re-runs never touch it again (and never update it).
Provisional on it: W1 §2.4, §3.1 (`08tf-tpo-override.js`), Step 13.

### D-57 · N12 · W1-Q3 · how far the agent's wiring read reaches in W1
How far the agent's wiring read reaches in W1.
- A (recommended, assumed): the in-page verb `plan.wiring` and the MCP tool `inspect_wiring` over a saved project file
  now; reading the live open tab comes with W4's `vrg-link` v2.
- B: the in-page verb only; no MCP tool until W4.
- C: the live tab now, through the 1.x relay (needs W0's relay gate; built on the `commands` table that W4 retires).
Provisional on it: W1 §1.6, Step 0, Step 16.

### D-58 · N12 · W1-Q4 · when a correction and a re-run disagree
When a correction and a re-run disagree (a pinned pipe size the new cables no longer fit, a suppressed box a new circuit
now needs).
- A (recommended, assumed): the correction wins; the run reports `override.conflict` as an error, and accepting needs an
  explicit confirm that shows the conflict.
- B: the run wins; the correction is set aside as orphaned, with a report.
- C: the run is refused until the user resolves the conflict.
Provisional on it: W1 §2.4, Step 13.

## Answer form

D-1 A, D-2 A, D-3 A, D-4 A, D-5 A, D-6 A, D-7 A, D-8 A, D-9 A, D-10 A, D-11 A, D-12 A, D-13 A, D-14 A, D-15 A, D-16 A, D-17 A, D-18 A, D-19 A, D-20 A, D-21 A, D-22 A, D-23 A, D-24 A, D-25 A, D-26 A, D-27 A, D-28 A, D-29 A, D-30 A, D-31 A, D-32 A, D-33 A, D-34 A, D-35 A, D-36 A, D-37 A, D-38 A, D-39 A, D-40 A, D-41 A, D-42 A, D-43 A, D-44 A, D-45 A, D-46 A, D-47 A, D-48 A, D-49 A, D-50 A, D-51 A, D-52 A, D-53 A, D-54 A, D-55 A, D-56 A, D-57 A, D-58 A
