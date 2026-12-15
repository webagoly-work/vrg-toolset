# Nova (fork N, Napló logger) — progress

**Done:** N0 recorder · N1 per-fork jsonl + md · N2 naplo-all · N3 viewer · N4 tests (10/10).
**Next:** nothing; recorder running (PID 51512, self-stopping), report written.
**Contract:** `vrg-naplo` 1, see `docs/naplo/README.md`.
**Gotchas:** never create `state/<night>/<Code>/` (start.ps1 would skip that fork) · `node --test tools/naplo/` needs
`index.js` on Node 24 · log.md times are local, transcript times UTC.
