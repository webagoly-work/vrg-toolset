# GO TOWER

Codephrase for a new session that should know what the Dev Night **Tower** (the central orchestration window) did and
where every line stands.

1. Read `docs/tower/TOWER-SNAPSHOT-2026-12-25.md`, the newest snapshot (newer ones go next to it as
   `TOWER-SNAPSHOT-<date>.md`; take the newest). Its JSON block (`format: "tower-snapshot"`) is the machine-readable form.
2. Check what changed since: `powershell -NoProfile -ExecutionPolicy Bypass -File
   %USERPROFILE%\.claude\skills\dev-night\scripts\devnight.ps1 list`, and `git log --oneline --first-parent -15 main`.
3. Give the Founder a short state summary (open items first) and wait for the next word. If the session is to act as
   Tower, also load the `dev-night` skill: only Tower merges, and only after the Founder says yes.

## Writing the next snapshot: "Hiba a napból" (trial, from 2026-12-19)

The Founder's answer Q8 of `docs/containment/VM-LESSONS-PLAN.md` (2026-12-19): try a *mistake of the day* section in
the **Tower snapshot only**, before it becomes a rule anywhere else. A new `TOWER-SNAPSHOT-<date>.md` gets, between
"Open items" and "JSON", an optional section:

```markdown
## Hiba a napból

- **Mit láttam:** what showed up (the error text, the wrong output, the failed check), as it was seen.
- **Mit jelentett:** what it turned out to mean (the cause, once found).
- **Mit tettem:** what was done about it, and where (commit, file, rule).
```

One to three real errors met while working, not lessons from a lecture; leave the section out on a night with none.
Markdown only: the JSON block (`tower-snapshot` v1) does not change. After two or three snapshots the Founder decides
whether it stays, spreads (Clementine's ledger, the night `PROGRESS.md`) or goes.
