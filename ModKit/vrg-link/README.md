# vrg-link

The session's line to the **Vezérlőmező** board (`Vezerlomezo/serve.js`, `http://127.0.0.1:8820`, START O → Z).

| Part | What it does |
| --- | --- |
| sensor | posts the session's start (folder, model, launch ticket), each prompt (first 160 characters), each main-loop turn's start and end, and each tool call (and whether a mod beneath, e.g. vrg-guard, refused it) to `POST /api/link`; a ping every 5 s keeps the board's card live |
| ticket | a session the board launched carries `VRG_TICKET`; at the start the mod fetches that ticket's prompt from `GET /api/ticket?id=` (once; the board hands it out once, within 15 min) and submits it, so the prompt never travels on a command line. The variable is unset, so a `claude` started inside does not inherit it |
| stack (0.2.0) | when the ticket carries VRG Stack anchors (the board's Stack-first panel, `prompt.stack` in the launch pack), the claim returns their text and the mod adds it to the system prompt as one `prompt.compose` section (`vrg-link:stack`, scope session). No anchors, no section |
| andon | any answer from the board may carry `stop`: the running main-loop turn is aborted (`$.turn.abort`) and the board's note is shown as a toast. Subagent turns are not touched |

Nothing blocks the session: each report is fire-and-forget with a 1.5 s timeout, and a board that is not running costs one failed
loopback request per ping. The `boardUrl` option accepts loopback only (`127.0.0.1`, `localhost`, `[::1]`); anything else falls back
to the default.

## Install

From the repo marketplace (`.claude-plugin/marketplace.json`):

```
/plugin marketplace add H:\VRG\Full\Planner_VRG_U100
/plugin install vrg-link@vrg
```

or per session: `claude --plugin-dir H:\VRG\Full\Planner_VRG_U100\ModKit\vrg-link` (the board's launch tickets do this when the pack's
`mods.load` is `plugin-dir`; a ModKit profile that lists `vrg-link` puts it in).

## Check

```
claude plugin validate ModKit/vrg-link
claude plugin test ModKit/vrg-link
```
