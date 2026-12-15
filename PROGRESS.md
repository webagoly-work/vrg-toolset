# Maple (fork M) — the session model, A2-4

Dev Night 2026-12-14, branch `dn/maple`. Pack: `docs/desktop/ASZTAL2-NIGHT.md` §2 M, §4 (writes only
`Dashboard/shell/lib/sessions.js`, `Dashboard/shell/lib/feeds/**`, `Dashboard/test/a2-4*`), `ARCHITECTURE-2.md` §5.

## Done
- M0 read: sessions.js (WP-50), Vezerlomezo/lib/link.js + serve.js (8820: `GET /api/link`, SSE `/api/stream` event `link`
  `{ sessions:[view] }`), SessionCanvas/serve.js (8810: `GET /api/sessions`, SSE `/api/stream?f=<root>/<proj>/<file>`
  events hello / data `{agent, lines}` / ready / `{reset}`), status line JSON fields (DASHBOARD-SCOUT.md:72),
  living.js tool -> kind map (edit/read/cmd/commit/spawn/think/text/tool/error), SessionWatch place() for worktrees.

## Next
- M1 store in sessions.js -> M2 vrg-link feed -> M3 SessionCanvas SSE client -> M4 status line reader -> M5 state/activity/step -> M6 tests on fixtures

## Contracts (the exact one goes to report.md)
- Store: `createSessionModel()` exported from sessions.js; feeds in `lib/feeds/`; main.js wiring is S's (not mine).

## Gotchas
- vrg-link's session id = Claude Code's `$.session.id()` (UUID), the same key as transcripts and the status line.
- SessionCanvas: client only, never start serve.js (S1). Canvas replays the whole file on connect, then appends.
- Nothing a page sees is an absolute path (CONTRACT): `view()` gives folder name + worktree name only.
