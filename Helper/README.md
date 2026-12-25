# Helper: VRG Segéd, the developer side

Ask short questions about the VRG work, or give commands, offline. The plan, the hosts and the work packages are in
[`docs/helper/README.md`](../docs/helper/README.md); the open questions in [`docs/helper/DECISIONS.md`](../docs/helper/DECISIONS.md).

```
Helper/
  helper.html            the one page (chat, attachments, 🎤 ◯ ✎ 📎); every host embeds it
  serve.js               :8822 on 127.0.0.1 (START → O → S); /api/kb (rebuilt when a minute old), /api/ask; runs no command
  kb/build.js            the knowledge base → .cache/helper-kb.json + helper-kb.js (window.VRGHelperKB, for file://)
  kb/subjects.json       the main lines: aliases (HU + EN), folders, GO file, DECISIONS files, catalog / Mobile joins
  engine/helper.js       UMD (window.VRGHelper / require): ask(text) → reply. Needs Voice/command/parse.js
  engine/commands.json   the Segéd's own commands in the WP-55 format (search, save, copy, screenshot, circle)
  engine/build.js        commands.json → commands.js (window.VRGHelperCommands)
  page/helper-page.js    the page's logic and the host bridge (setHost / postMessage)
  page/annotate.js       the drawing overlay: pen, ring, arrow; attach whole or the ring's crop
  page/helper.css        Mélyvíz through the UI Kit tokens
  test/helper.test.js    node --test Helper/test/*.test.js
  .cache/                git-ignored: the knowledge base quotes commit titles and DevLog lines (job codes)
```

## Run it

```bash
node Helper/kb/build.js            # build the knowledge base (0.2 s); --check prints the counts only
node Helper/serve.js               # http://localhost:8822/Helper/helper.html, the knowledge base kept fresh
```

Or open `Helper/helper.html` from disk after a build. The header says how old the knowledge base is and which sources
were missing. In the cloud, `devlog` is always missing: it needs the Stack's `out/metro-data.js` on H:.

## The reply

```
engine.ask(text, { now?, lang?: 'hu'|'en', ctx? }) →
  { kind: 'answer', intent, lang, text, subject?: {id, name, kind}, facts: [{k, v}], items: [{title, when?, date?, ref?, branch?, sub?}],
    follow: [question…], also: [name…], note? }
  { kind: 'command', act, slots, confirm, command, confidence, text }      the host runs act; confirm = ask first
  { kind: 'unknown', text, follow }
```

Intents: `state`, `lastWork`, `lastDev`, `open`, `period`, `active`, `where`, `what`, `help`, plus `search` (answered
here). The language follows the question unless `lang` is given.

## Changing it

- **A new subject or alias:** add it to `kb/subjects.json`. The real-repo test checks that its paths, GO file and
  DECISIONS files exist, and that its catalog ids are in `vrg-catalog.json`. A catalog unit whose folder is exactly a
  line's folder joins that line by itself.
- **A new question kind:** add cue phrases to `INTENTS` in `engine/helper.js`, an answer function, and both languages
  in `T`. A longer, more specific phrase outranks a short one ("mi volt az utolsó fejlesztés" beats "mi az").
- **A new command:** add it to `engine/commands.json`, run `node Helper/engine/build.js`, and bind its act in each host
  (docs/helper/README.md § 4). A command that writes gets `"confirm": true`.
- **A new knowledge base field:** keep `version: 1` readable. A change that breaks old readers bumps the version, and the
  engine refuses a newer version than it knows.
