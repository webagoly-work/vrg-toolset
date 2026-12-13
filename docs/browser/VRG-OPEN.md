# vrg-open — the house's link opener

*Built on Dev Night 2026-12-12 (devline Delta, branch `dn/delta`).*

One command opens every link the VRG tools hand out:

```bat
launcher\vrg-open.cmd "https://example.com/"         rem or: node launcher\vrg-open.js <url | page.html>
launcher\vrg-open.cmd --group devnight               rem the Asztal's Dev Night tab group
launcher\vrg-open.cmd "https://example.com/" --dry   rem say where it would open, open nothing  (--json, --no-asztal, --only <id>)
```

| Order | Where | How |
|---|---|---|
| 1 | **the running VRG Asztal** | its link door (below): a URL becomes a new, focused tab of the Böngésző pane (Tiszta link applied); an HTML page that is a catalog app opens as that app |
| 2 | Opera GX | `{full}\programs\opera-gx\opera.exe`, else `%LOCALAPPDATA%\Programs\Opera GX\opera.exe` |
| 3 | Zen | `{full}\programs\zen-browser\zen.exe` (`-new-tab`) |
| 4 | the system default | `rundll32 url.dll,FileProtocolHandler <url>` (no shell parses the link) |
| 5 | nothing | the URL is printed, exit code 3 |

The Asztal is skipped (and the next one tried) when it is not running, when its `web.inner` setting is off, or when a page
is not a catalog app. **A link with a user name or password is refused everywhere** (exit code 2), the same rule as the
pane's omnibox (`Dashboard/shell/lib/search.js decide()`); so are schemes other than http / https.

## The link door

`Dashboard/shell/lib/opendoor.js`, started by the Asztal's main at start (never in a selftest), stopped at quit.

- A server on **127.0.0.1** only, on a free port. Port and a random 256-bit token go into
  `<userDir>\open-door.json` (`{ "format": "vrg.open-door", "version": 1, port, token, pid, at }`); that folder is the
  user's own, so only the user's programs can read the token. The file is removed at quit (only if it is still this run's).
- `POST /open` with `x-vrg-token`, `content-type: application/json`, a `Host` of `127.0.0.1:<port>` and **no `Origin`
  header** (a browser always sends one, so no web page can use the door, even one that guessed the port), ≤ 8 KB:
  `{ "url": … }`, `{ "file": "<absolute path>.html" }` or `{ "group": "<id>" }`.
- Answers `{ ok: true, opened: 'pane' | 'app' | 'group' }`, or `{ ok: false, err, hu }`: `inner-off` (409) and `not-app`
  (404) make vrg-open fall back; `credentials` / `url` (400) stop it.

## Tab groups

`Dashboard/shell/lib/tabgroups.js`. `devnight` = Munkavászon (`munkavaszon`, :8810), then the night's chronicle page when a
START server for it is registered (`kronika` or `chronicle`), else the living console's phone page (`elo`, :8822). A
server that is down is started first. In the pane: **Szerverek → Lapcsoportok → ▶ Dev Night**; from outside:
`vrg-open --group devnight` (needs the running Asztal).

## Wired in

- **START** (`launcher/vrg-ui.ps1`): `OpenUrl` (every url item, server page and O → A) asks vrg-open first; the old
  Start-Process / portable Chrome path stays as the fallback. Every tool's browser chooser has **5 VRG Asztal (vrg-open)**
  (START2 `VA`).
- **Dev Night**: the dev-night script's `Open-Canvas` can call `launcher\vrg-open.cmd` (the change is Tower's, see the
  devline's log).

## Windows URL handler (not done)

The Asztal is not registered as a Windows http(s) handler. A per-user registration (HKCU `Software\Classes` + a
`RegisteredApplications` entry pointing at `vrg-open.cmd "%1"`) would let the user pick it in Settings → Default apps; it
changes no default by itself. It was left out on purpose: it writes the registry, which this devline was not asked to do.

## Tests

`node --test launcher/test/vrg-open.test.js` (no network: the door is a real 127.0.0.1 server in a temp folder, browsers
are never started). The WP-18 shell probe starts the door inside real Electron and knocks with vrg-open.
