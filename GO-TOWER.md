# GO TOWER

Codephrase for a new session that should know what the Dev Night **Tower** (the central orchestration window) did and
where every line stands.

1. Read `docs/tower/TOWER-SNAPSHOT-2026-12-15.md`, the newest snapshot (newer ones go next to it as
   `TOWER-SNAPSHOT-<date>.md`; take the newest). Its JSON block (`format: "tower-snapshot"`) is the machine-readable form.
2. Check what changed since: `powershell -NoProfile -ExecutionPolicy Bypass -File
   %USERPROFILE%\.claude\skills\dev-night\scripts\devnight.ps1 list`, and `git log --oneline --first-parent -15 main`.
3. Give the Founder a short state summary (open items first) and wait for the next word. If the session is to act as
   Tower, also load the `dev-night` skill: only Tower merges, and only after the Founder says yes.
