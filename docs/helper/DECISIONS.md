# VRG Segéd: decisions

Ask each one when the WP that needs it starts. **Unanswered = A** (the recommended option), as in the other decision files.
HLP-1 and HLP-2 needed none of them.

## Open

- **HLP-Q1 · The name.** **A** *VRG Segéd* (English: VRG Helper). It is a helper, not a manual. **B** *VRG Súgó*.
  **C** a name of your choice. The id `seged` stays either way.
- **HLP-Q2 · What answers.** **A** rules and the knowledge base only: instant, offline, exact, and every answer can be
  traced to a commit, a catalog entry or a decision. A question it cannot answer offers the existing hand-off to Claude
  (`claude.handoff`, WP-55), which is online and only when asked. **B** a local language model as well (a llama.cpp
  server, resident like `whisper-server`): free-form questions, but a several-GB download, slower answers, and wording
  that can be wrong. **C** Claude (`claude -p`, the Oldalchat engine) for every question: not offline. A local model can
  still be added later behind the same reply format (HLP-8).
- **HLP-Q3 · The knowledge on the phone.** **A** a cached copy received over the paired relay only (LAN, trusted phone).
  It quotes commit titles and DevLog lines with job codes, so it is never published. **B** published to GitHub like
  `stack-pages`, with job codes stripped: it also works away from home, but without the DevLog. **C** no copy: the phone
  asks the PC live, so nothing works away from the PC.
- **HLP-Q4 · Where the Segéd sits on Mobile.** **A** a tile in the home list, *Segéd* (`seged`, M76), that opens a page of
  its own. This is how "on Mobile list then on a separate page" was read. **B** a floating button over every feature.
  **C** both.
- **HLP-Q5 · Dictation on the phone.** **A** both kinds: Android's recogniser with *prefer offline* (it needs the
  phone's offline Hungarian pack) on its own, and the PC's whisper through the relay when paired, which is better at
  Hungarian. **B** Android's recogniser only. **C** the PC's whisper only, so no voice away from the PC.
- **HLP-Q6 · What runs without asking.** **A** read-only acts (search, open, screenshot, circle) run at once. Anything
  that writes (save, copy) asks first with Igen / Mégse. There is no delete command. **B** everything asks. **C** nothing
  asks.
- **HLP-Q7 · Tandem.** **A** when paired, the phone's questions go to the PC (fresher, DevLog included), and the phone
  may give the PC `open` commands through Indítópult's allow-list. Unpaired, it answers from its cache. **B** answers
  only, no commands to the PC. **C** independent only, no tandem.
- **HLP-Q8 · The Technician Pack's knowledge.** **A** its own knowledge base: the kit, the PC it runs on, the journal
  and the playbooks. The VRG work's knowledge base never goes to a client's PC. **B** the VRG work's knowledge base too,
  stripped. **C** no Segéd in the Pack.
