# Data Vault (DV) research line: principles and how they apply to a field technician tool

## Sources

**Read:**
- `H:/VRG/Full/Planner_VRG_U100/Archive/files/vault-futures.html` (round 2, 2026-11-21). This is the core source.
- `Archive/files/software-for-one.html` (round 1, 2026-11-20).
- `Archive/files/personal-app-v1.html` (round 1 follow-up).
- `docs/browser/TRAJECTORIES.md`
- `docs/mobile/DECISIONS.md` (D-53, D-54, D-176)
- `docs/mobile/WP/M35.md`, `docs/mobile/WP/M45.md`, `docs/mobile/WP/M67.md`
- `docs/sketcher/CAMERA-LINE.md` §6 (the DV1 fork)
- `docs/research/reports/VRG Stack - the layered work graph, review and outlook.md` §8–§11

**Not found:**
- There is no local clone of `data-vault` under H:/VRG (searched to depth 4). Every doc that mentions it says the repo could not be read. Examples: M45.md:40, the Stack report lines 5–6, TRAJECTORIES.md:173–176.
- So these files are known only by name: `docs/plans/DV-Q22-browser.md`, `docs/PLAN.md` (the PV-D decisions) and `docs/research/2026-11-21_vault-futures/`. I did not read them.

**Off topic:**
- `Archive/files/vault-wiring-book.html` is a hardware build book for the ESP32 "VAULT" server: V0.2 shelf node up to the 13-blade V1.0 rack. It has no data-longevity principles. Only its own method carries over (line 128): diagrams and connection tables "generated from the same pin list, so they always agree" (one source, derived views).

## Principles

**P1. Stable seams, swappable organs.** This is the master rule.
- vault-futures.html:211–212: "Stable seams, swappable organs." and "What lasts ten years is boring: JSON files in git, ES modules, custom elements, JSON-RPC messages, SHA-256 and SSH signatures."
- New technology (CRDTs, WebAssembly, generated UI, on-device models) is allowed "only behind those seams, as optional tiers you can remove" (line 212).
- The layer map at lines 233–260 lists, for each layer, what stays fixed and what can be swapped:

| Layer | Seam (keep stable) | Organ (swap later) |
|---|---|---|
| Agents | SKILL.md, read-only MCP | the model or agent |
| Screens | custom elements, own JSON screen schema | the renderer |
| Plugins | `plugin.json` needs map, JSON-RPC 2.0, api version range | the sandbox |
| Data | one JSON file per cell, `schemaVersion`, migrations, append-only inbox | SQLite, CRDT, embeddings |
| Trust | SSH signatures, offline root key, SHA-256 manifest, `git bundle` | the host (GitHub today) |

**P2. Plain files are the truth; everything else is derived and can be rebuilt.**
- Line 227: "the canonical store stays plain JSON in git with a small merge of our own. SQLite is a derived index".
- Line 255: SQLite, CRDT and embeddings are "all rebuildable from the JSON".
- Line 336: a CRDT is kept "with a JSON copy beside the binary".
- Line 348: the vector file is rebuildable from the cells; search is "a plain cosine loop", so no vector database is needed.

**P3. Self-describing, versioned formats that tolerate change.**
- Line 335: "Each cell gets a `schemaVersion`, migrations vN → vN+1 are tested against stored samples, and unknown fields are kept."
- The shared format `vrg.web-links` v1 (TRAJECTORIES.md:26–40) has an envelope `{format, v}`. Readers "ignore unknown keys". A namespaced extension (`x-bongeszo`) travels in the same file without loss. "a newer `v` is refused, never half-read".
- Merges never lose a row (TRAJECTORIES.md:38–39).

**P4. One unit per file, plus an append-only log.**
- Line 254: "One JSON file per cell in git … plus a per-device append-only inbox".
- Line 335: the inbox is JSON Lines, pushed when online. Merge is per field, last writer wins, per cell. "One file per cell keeps conflicts rare."

**P5. Offline first, no server, no framework.**
- Lines 225–227: "No sync server, no framework." Electric, Zero and PowerSync are rejected because they need Postgres; Jazz is still alpha.
- Line 382: build sync only "When phones begin to edit cells offline, not before."
- DV-Q20: the vault app has no network (DECISIONS.md:1096; Stack report line 354: "the Stack works fully offline").
- Round 1 (software-for-one.html:229, 284) cites Local-first software (2019): "offline, multi-device, long-lived, private, under your control".

**P6. Verifiable without any vendor.**
- Line 222: "In 2046 all of it still checks with `git` and `sha256sum`, without GitHub."
- The parts: SSH-signed commits and tags, an offline Ed25519 root key on paper in two places, a signed `trust/devices.json` that vouches for each phone's key, and `tools/manifest.js` giving a sorted path → sha256 per release (line 289).
- Vendor routes are rejected: GitHub attestations, Sigstore, git SHA-256 repos (lines 292, 368).

**P7. Archive the whole toolchain, with a rehearsed restore.**
- Line 290: each year, an archive set on an offline drive: `git bundle --all`, the dependency tarballs, the Node binary, the Android build kit and the APK key, "plus a 'read this with nothing' note". Plus "One restore drill a year on a clean machine."
- Also at line 290: a second git home, and "decisions kept in the repo, not only in issues".
- Line 369: Nix and Guix are rejected; "Archiving the toolchain zips is cheaper."
- Line 432 cites the Library of Congress Recommended Formats as "The preservation baseline for data formats."

**P8. Zero dependencies in the core; optional extras stay outside it.**
- Line 276: MCP server "read-only, stateless, zero dependencies, over stdio".
- Line 279: "Keep the server thin, with no SDK, so a change is an afternoon's work."
- Line 348: EmbeddingGemma "is the one optional dependency, kept outside the zero-dependency core."
- Line 351: "Keep it optional, and keep the vectors rebuildable".

**P9. Deny-by-default capability manifests.**
- Lines 302–310: `"needs": {"storage":"own","net":[...],"ui":"sandbox"}`. "A missing key means denied; a pure function needs {}." "the manifest is what you review". The model comes from MV3 extensions, Deno, WASI and Tauri.
- Plugins stay plain ES modules running in a Worker with SES. UI goes in a sandboxed iframe with CSP `connect-src 'none'`.
- Line 312: on Android, plugins are data run by the WebView, "never as downloaded DEX or `.so`".
- Carried over into the Browser: T8, `Browser/modules.json` with need words `net`, `web` and `storage` (TRAJECTORIES.md:52, 165–176; DV-Q22 Q4).

**P10. Generated output must be data checked against a catalogue, then frozen.**
- Lines 322–323: the screen spec must validate against `genome/screens.schema.json`. "An accepted spec is committed as a cell, so it is data from then on and doesn't change between runs." `origin` records who made it.
- Line 323: "A catalogue-constrained spec cannot inject script".
- Line 325: "an agent may never edit the test of the cell it is changing."

**P11. Open, settled standards at the edges.**
- Lines 216–217: MCP, AGENTS.md and SKILL.md, under the Linux Foundation's Agentic AI Foundation.
- Line 279: keep the server thin because "the spec still moves".

**P12. Watch, don't adopt.** Each candidate has an explicit "ready when" trigger (lines 358–369):
- WASI 1.0 plus an Android host
- ShadowRealm shipping
- a sync framework with a stable release and a Kotlin client
- A2A
- DIDs / AT Protocol
- git SHA-256 repos
- Nix

**P13. Degrade gracefully instead of failing.**
- Line 338: on Android, OPFS is unconfirmed, so "the IndexedDB fallback is slower but works".
- Line 363: until WASI 1.0, "a core-wasm tier (Extism style)".
- The build order (lines 378–383) phases each capability behind a real need.

**P14. One contract shared by two implementations, proven by one fixture.**
- TRAJECTORIES.md:13: "two lines that share one contract and one links format, not code".
- TRAJECTORIES.md:156–157: "One fixture, two languages": `links-contract.json` is replayed by both `links.test.js` and `WebTest.kt`.
- M67.md:68: the radar layout "reproduces the shared fixture".

**P15. Moving data between systems is explicit, plain text, offline.**
- BRW-Q03: work and personal data move only through an explicit `vrg.web-links` file (TRAJECTORIES.md:23).
- D-176: radar snapshots go into the vault as JSON text through the share sheet. A live link was rejected because of DV-Q20 (DECISIONS.md:1091–1096).

**P16. Sovereignty, and small finished features** (round 1).
- software-for-one.html:214: own the tools and the data, not just generate them (Ink & Switch, Sloan).
- Line 348: keep features small, or the owner becomes their full-time maintainer.
- Line 364: "a stable shell holding the owner's data and identity, with features made and remade by an agent". The page marks this as its own inference.

**P17. Separate trust domains.**
- D-53 / D-54 (DECISIONS.md:473–478): the vault keeps its own crypto and its own QR approval (PV-D11 / PV-D12). An Eszközök approval never opens it.

## Question ids and decisions

**Round 2, R2-Q1…Q5** (vault-futures.html:392–401). The answers are not visible in any local file.
- R2-Q1, signing: recommended A, an SSH Ed25519 key for commits plus an offline paper root key.
- R2-Q2: recommended A, the skill now and an MCP server later.
- R2-Q3, second home for the repo: recommended A, a yearly `git bundle` on an offline drive plus the Backup bare repo.
- R2-Q4, first plugin host: recommended A, a small Data Vault web shell grown from the Proton Vault shell.
- R2-Q5, what the request loop may produce: recommended A, catalogue-checked JSON screens freely; code plugins only with a test and the owner's merge.

**DV questions referenced here:**
- **DV-Q20**: the vault app has no network.
- **DV-Q22**: the parallel browser line, in `docs/plans/DV-Q22-browser.md`.
  - Q1a: a DV companion app for personal browsing.
  - Q4: plugin need words. The first option (`net`, `storage`, plus `web` limited to named hosts) was assumed in Browser T8. It is unanswered as far as I can see (TRAJECTORIES.md:175–178).
  - B0 is cited in a JSON node; it was found by grep only and not read.

**PV decisions:** PV-D11 / PV-D12 cover device ids and QR request/grant (`pv-req` / `pv-grant`, ECDH + AES-GCM, `trust/devices.json`, `gated: true`) (M35.md:9–14).

**Related decisions in this repo:**
- D-53, D-54, D-176 (Mobile).
- BRW-Q01…Q04, all A.
- Fork DV1 ("dv-feature-cells", merged as data-vault#12; CAMERA-LINE.md:93, 113–125).
- The Stack report step 9: "a DV-Q opened" to decide whether the Data Vault gets its own Stack (line 396).

## Applying each principle to a field technician tool that must survive Windows versions and time

Everything in this section is my own application of the principles. None of it is in the DV sources.

- **P1, seams and organs.**
  - Seams: the job and measurement data format, the plugin/manifest contract, and the message shape between UI and core.
  - Organs: the UI shell (HTML in Edge or WebView2, Electron, a future native app), the PDF renderer, the sync transport and any AI.
  - Rule: nothing Windows-specific may cross a seam. No registry, COM, .NET-only serialisation or `%APPDATA%`-only paths in the format.

- **P2, plain files as truth.**
  - Each job is a folder of UTF-8 JSON and Markdown files. Photos are JPEG or PNG. Reports are exported to PDF/A.
  - Any SQLite index or cache is disposable: delete it and run `rebuild` from the files.
  - The tool must open a job from a USB stick with no install.

- **P3, self-describing versions.**
  - Every file carries `{format:"vrg.<thing>", v:N}`.
  - Migrations vN → vN+1 ship with stored sample files and tests.
  - Unknown fields round-trip unchanged. A newer `v` is refused read-only with a clear message, never half-read.
  - Field data written in 2026 must load in 2036.

- **P4, one file per unit plus a log.**
  - One file per measurement record or per circuit, so two technicians or two devices rarely conflict.
  - An append-only JSONL field log per device (time, device id, action). It doubles as an audit trail and replays into the store after an offline day.

- **P5, offline first.**
  - Everything works with no network: measure, record, price, print.
  - Sync is an optional organ: a file drop on a shared folder or OneDrive, git, or a USB copy.
  - No server, no account and no cloud login needed to open old jobs.

- **P6, verifiable without a vendor.**
  - Each delivered job package or report gets a sorted `sha256` manifest, signed with an SSH key (`ssh-keygen -Y sign`).
  - A technician or client can check it in 10 or 20 years with `sha256sum` and `ssh-keygen` on any OS.
  - No Authenticode, cloud attestation or Windows certificate store dependency for data integrity.

- **P7, archive the toolchain, drill the restore.**
  - Release = the app files, a portable Node or runtime binary, vendored libraries (no CDN), fonts, and a "read this with nothing" `README.txt`. The README covers the formats in plain words, how to open the files by hand, and how to verify them.
  - Once a year, restore on a clean machine: a fresh Windows VM, ideally also Linux.
  - Keep a Windows-version matrix: last known good on Win10 22H2, Win11, and future releases.

- **P8, zero-dependency core.**
  - The calculation and validation core is pure JS or ES modules with no npm runtime dependencies, runnable in a browser, Node, or a WebView.
  - Optional heavy parts (PDF.js, OCR, AI) live outside it, and the tool degrades cleanly without them.
  - No installers that write system DLLs. Portable folder only.

- **P9, deny-by-default manifests.**
  - Each tool module (cable sizing, RCD test log, label printer, serial/BLE meter reader) declares `needs`: `fs: own job folder`, `serial`, `net: [hosts]`, `ui`.
  - The host refuses anything undeclared.
  - This keeps third-party or agent-written modules safe, and shows which parts break if Windows removes an API such as legacy serial drivers or WebSerial policy.

- **P10, catalogue-checked generated output.**
  - Forms, checklists and report templates are JSON validated against a fixed component catalogue, not free HTML.
  - Once accepted, they are frozen as data with an `origin`.
  - A 2026 inspection report renders the same way in 2030.

- **P11, open standards at the edges.**
  - Plain-text, PDF/A, CSV/JSON exports, DXF or SVG for drawings.
  - Wherever possible, talk to instruments through documented protocols (serial or BLE GATT) rather than vendor DLLs.

- **P12, watch, don't adopt.**
  - Keep a written "ready when" list for Windows-side shifts: the WebView2 runtime, WebSerial or WebHID availability, ARM64 Windows, new Windows security policies such as SmartScreen and Smart App Control.
  - Adopt only when a trigger is met. Keep the old path until then.

- **P13, degradation ladder.** A concrete ladder for the tool:
  1. Full app with sync and instrument link.
  2. Offline app with no instrument link: type values in by hand.
  3. Static HTML viewer from the job folder, read-only.
  4. Plain JSON or Markdown in Notepad, plus the PDF.

  Each rung must still work when the one above it breaks, for example when WebView2 fails, an unsigned exe is blocked, or a driver is gone.

- **P14, one contract, one fixture.**
  - Keep a single `contract.json` fixture of input files and expected outputs (calculations, merges, migrations).
  - Replay it in every implementation: PC JS, the phone in Kotlin, any future rewrite.
  - Rule: a port that passes the fixture is a valid successor.

- **P15, explicit plain-text transfer.**
  - Moving data between the work tool and anything else is an explicit export or import of a versioned file. No hidden live coupling.

- **P16, small finished features.**
  - Each module is small enough to be "finished" at release and needs no upkeep to keep working. The owner should not become a full-time maintainer.

- **P17, separate trust domains.**
  - Device approval for the tool is separate from personal or client-secret stores.
  - Keys are held per device, with an offline root that vouches for them. Losing a laptop means revoking one key in a committed file, not re-provisioning the whole system.

My notes are in `C:\Users\webag\AppData\Local\Temp\claude\edbda15aa15e037e\b49f59b1-71d1-4d69-81d7-188428cf0ee8\scratchpad\vf.txt` (extracted text of vault-futures.html). Nothing in the repo was edited.