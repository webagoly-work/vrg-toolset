# Hands-on queue (things only the Founder's hands can do)

Worklines append items here; the Tower bundles them into one batch per phase (`PLAN.md`). Each item: id, phase,
exact steps, expected result, and a results line to fill in. Results go back into this file (or a file it names), and
the next session reads them.

## Open

| Id | Phase | What | Steps | Expect | Result |
|---|---|---|---|---|---|
| H-001 | R0 | Identify the old mouse | Photograph the mouse (top, bottom label), the receiver (label, and the chip if it opens), the battery bay. Put the photos in `Kapocs/research/D3-photos/` | model numbers readable | |
| H-002 | R0 | Name the test set | List the phones and PCs available for tests (KD-16) in `Kapocs/research/R0-testset.md` | — | |
| H-003 | R0 | Laptop base | On the desktop: merge the Kapocs setup into `main` and push. On the laptop: `git fetch origin`, fast-forward `main`, `git worktree add .claude\worktrees\kapocs-main -b kapocs/main main`; turn Remote Control on for all sessions (`/config`); start the Tower with the line in `GO-KAPOCS.md` | the Tower answers as `Kapocs-Tower` in the session list on the phone and the desktop | |
| H-004 | before P4 | Desktop ↔ laptop on the LAN | Both on the Private profile (the laptop's Ethernet profile is **Public** now, preflight 2026-12-14, which is why the desktop's ping to .102 times out); from the desktop `ping DESKTOP-3D1P26O` (or `192.168.0.102`), from the laptop `ping` the desktop; if blocked, allow ICMP and the Kapocs test ports on the laptop's Private profile (exact command from the Tower) | both pings answer | |

## Done
