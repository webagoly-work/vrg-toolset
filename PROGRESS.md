# Maple (fork M) — the session model, A2-4

Dev Night 2026-12-14, branch `dn/maple`. Pack: `docs/desktop/ASZTAL2-NIGHT.md` §2 M, §4 (writes only
`Dashboard/shell/lib/sessions.js`, `Dashboard/shell/lib/feeds/**`, `Dashboard/test/a2-4*`), `ARCHITECTURE-2.md` §5.

## Done
- M0 read: sessions.js (WP-50), Vezerlomezo/lib/link.js + serve.js (8820: `GET /api/link`, SSE `/api/stream` event `link`
  `{ sessions:[view] }`), SessionCanvas/serve.js (8810: `GET /api/sessions`, SSE `/api/stream?f=<root>/<proj>/<file>`
  events hello / data `{agent, lines}` / ready / `{reset}`), status line JSON fields (DASHBOARD-SCOUT.md:72),
  living.js tool -> kind map (edit/read/cmd/commit/spawn/think/text/tool/error), SessionWatch place() for worktrees.

- M1 store (2638ab3e): createSessionModel in sessions.js; createSessions.running(id).
- M2 vrg-link feed (80b6481c): feeds/link.js, feeds/sse.js, feeds/activity.js.
- M3 canvas feed (4d0cb4a8): feeds/canvas.js, feeds/transcript.js; store: title ranks, files/lines arrays.

- M4 status line (d27e0ae1): feeds/statusline.js, feeds/statusline-post.js (vrg-statusline v1 drops).
- M5 state (73635d29): derive() rules, feeds/index.js createSessionHub + describe + labels.

- M6 e2e (ae0a30e6): a2-4-e2e.test.js; the status line's own context % wins for 60 s.

## Next
- Plan done. Clean exit when Tower says so.

## Contracts
- The exact contract is in the night state folder: `Maple/report.md` ("The contract"). In short: `createSessionHub({ sessions })`
  from `lib/feeds/index.js` → `{ model, link, canvas, statusline, start, stop, status, describe }`; the model's channels
  `sessions`, `session`, `session.state|activity|usage|files|lines|who`; main.js wiring is S's.

## Gotchas
- vrg-link's session id = Claude Code's `$.session.id()` (UUID), the same key as transcripts and the status line.
- SessionCanvas: client only, never start serve.js (S1). Canvas replays the whole file on connect, then appends.
- Nothing a page sees is an absolute path (CONTRACT): `view()` gives folder name + worktree name only.
