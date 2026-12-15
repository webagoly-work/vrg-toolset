# Napló logger

The Munkavászon's Napló (prompts, Claude's texts, thinking, commands, errors, notes, images) saved as files, so an
unattended night can be read in the morning with no server running. It reads transcripts only, and uses the session
model in `SessionCanvas/vrg-munkavaszon.html` (no copy). It starts no server.

```
node tools/naplo/naplo.js --night <state/<night>> --codes Pike,Lumen --repo <main checkout>
     [--since <ISO>] [--projects <dir>]... [--interval 30] [--until 08:00] [--stop-when <file>] [--once]
```

`--repo` is the main checkout: a fork's transcripts are found in the project folder of
`<repo>/.claude/worktrees/<code>`. It stops at `--until`, when the `--stop-when` file appears, or when
`<night>/naplo.stop` exists, and flushes first.

It writes `<night>/<Code>/naplo/naplo.jsonl` + `naplo.md`, and `<night>/naplo-all.jsonl` + `naplo-all.md`. A fork's
folder is never created by the logger: the night's scripts read that folder as "this fork was opened".

**Format** (`vrg-naplo` 1): line 1 is `{"format":"vrg-naplo","version":1}`, then one entry a line:
`{ time, session, kind, text, ref, seq, fork }`, `kind` one of `prompt say think note cmd image error`. Obvious
credentials are replaced by `‹secret›`; this is a safety net, not a guarantee, so the files stay out of git.
Images are named, not stored.

**Viewer:** open `tools/naplo/naplo.html` and drop `naplo-all.jsonl` (or any `naplo.jsonl` files) on it. `?f=<path>`
works only when the page is served over http; a browser does not let a `file://` page fetch.

**Tests:** `node --test tools/naplo/`.
