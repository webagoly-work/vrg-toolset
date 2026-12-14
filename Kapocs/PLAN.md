# Kapocs development plan

Phases run in order; inside a phase, worklines run in parallel (`setup/WORKLINES.md`). Every phase ends with a **gate**
a test or a measurement can check. A failed gate stops that workline, not the project: the workline writes a STUCK note
(`ops/PROGRESS.md`), the Tower reroutes or parks it, and the other lines go on.

## Phases

| Phase | Name | Worklines | Output | Gate | Hands-on? |
|---|---|---|---|---|---|
| **S0** | Setup | — | this pack | written ✓ | — |
| **R0** | Research fork | RES (parallel researchers) | `research/R0-*.md`, decisions firmed in `setup/DECISIONS.md`, guesses G-0002…G-0010 confirmed or replaced | every R0 question answered or explicitly parked with a reason | Founder: the mouse's photos/models; which phones and PCs are in the test set |
| **P1** | Foundation | PROTO, QA, PC, AND, FW (skeletons) | `proto/SPEC.md` + test vectors; the trust core in 3 languages passing the same vectors; module manifest schema; **simulators**: fake dongle (USB/BLE in software), fake phone, fake PC; CI running all of them in the cloud | vectors pass in Kotlin, Go and C (C on the host, not the board); a full L1→L4 run **entirely in simulators** | — |
| **P2** | Level 1 + dongles | FW, AND, QA | D2 firmware: HID composite (boot keyboard + mouse, consumer, PTP), BLE bonding, signed updates; D2b on CH9329; Lite APK; D1 path through Légegér; D3 mouse test rig | success criterion 1 on the three test PCs; the dongle bench table (`DONGLES.md`) filled; KD-11 decided | **yes** (flashing, plugging, BIOS test, mouse rework) |
| **P3** | Levels 2–3 | FW, PC | MSC drive face with the wizard; the bootstrap + system check; payloads per OS; portable install, update, uninstall, repair | success criterion 2 on Win 10/11 x64 and one older Windows; uninstall leaves no trace (file and registry diff) | yes (old PC) |
| **P4** | Level 4 core | PC, AND, PROTO | desktop agent + tray + settings; pairing (QR, OTG, NFC); Noise sessions; the link manager with T0 data, T2, T3, T5 | success criterion 3 (swap ≤ 2 s, 50 pulls in a row); revoke cuts within 200 ms | yes (cable pulls) |
| **P5** | Modules wave 1 | MOD, AND, PC | C1–C4 polished (incl. Unicode text), C8 via the relay bridge, C10, C11 | each module's own spec passes in simulators and on the phone | partial |
| **P6** | Display | MOD (+ M77 work) | C7 per M77 (K0 bench first), over T3/T5 and the dongle's WiFi face | M77's gates | yes |
| **P7** | Gestures | MOD (interface only) | C9: the Kézjel event interface, 5 bound gestures, latency budget | a gesture → action within 150 ms on the test phone | yes |
| **P8** | Far links | PC, AND | T4, T6 (rendezvous + WebRTC, end-to-end Noise), T7 browser-only client | a session from another network; the browser client on a locked-down PC | partial |
| **P9** | Red team + hardening | QA (red team) | threat model, attacks tried on our own setup (rogue phone, replayed frames, a stolen dongle, malicious PC), fixes | no open high-severity finding | — |
| **P10** | Packaging + START | PC, DOC | signed builds, the START registry entry and catalog entry, the Kapu page, user docs HU/EN | `node tools/check-start.js` and `node tools/check-catalog.js` green; the Founder's acceptance run | yes |

**Waves after v1:** C5, C6, C12–C18; iOS; macOS; D4 BASE.

## Contract-first parallelism

P1's PROTO line writes the spec and the test vectors **before** the others write protocol code. From then on, every
line codes against the vectors and the simulators, never against another line's unfinished code. This is what makes
it safe to run FW, AND and PC in parallel worktrees.

## Hands-on batches (the Founder's time is the scarcest resource)

Anything that needs hands (flashing a board, plugging into a BIOS, opening the mouse, filming a latency test) is
**never** done ad hoc. Each workline appends it to `ops/HANDS-ON.md` with exact steps and the expected result. The
Tower bundles them into one **batch per phase**, ordered so the Founder can do them in one sitting, with a results
form to fill in. Results come back as files that the next session reads.

## The self-repair loop (how errors are handled without the Founder)

On any failure (a build break, a failing test, a crash, a gate miss):

1. **Look it up first:** search `ops/ERRORS.md` (our own known errors, seeded from CLAUDE.md's traps) and the VRG
   Stack (`stack_search`) for the symptom.
2. **Reproduce** it as a minimal failing test or a script. No fix without a repro, except where the repro would
   need hardware: then a hands-on item is written and the line moves on.
3. **Hypotheses:** write at least three causes, ranked by likelihood × cost to check. Check the cheapest first.
4. **Fix + regression test**, then run the line's whole suite.
5. **Record:** one entry in `ops/ERRORS.md` (`symptom → cause → fix → test`), so later sessions skip the hunt.
6. **Escalate when stuck** (`setup/MODELS.md` ladder): after 3 failed hypotheses, one model up with the full dossier
   (repro, hypotheses tried, logs). After the top model also fails, take the **best guess**, flag it (G-…, confidence
   low) and **park** the item in `ops/PROGRESS.md`. Continue with other work; never stop the whole run on one error.
7. **Watchdog:** a workline with no new green test in 6 iterations stops and writes a STUCK note; the Tower
   decides (reroute, split the task, park).

## Done means

A phase is done when its gate passes, `ops/GUESSES.jsonl` holds every guess made in it, `ops/ERRORS.md` holds every
non-trivial error met, `ops/PROGRESS.md` says what is next, and the branch is merged into `kapocs/main` (never into
`main` without the Founder: `setup/WORKLINES.md`).
