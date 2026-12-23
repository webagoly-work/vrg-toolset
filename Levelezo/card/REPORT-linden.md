# Levél: the letter card (devline Linden, Dev Night 2026-12-23)

One card format, `vrg-card` v1, shown by three renderers. Everything is local and unencrypted; the card is meant to
become the message payload of the later encrypted system.

**Branch: `claude/linden-dev-night-fwkmz4`, not `dn/linden`** (see To confirm, 1).

## Status (answer to Tower's check)

Nothing is missing: A1-A5 are on GitHub and already in `main` (merge `5ba0f28`), which is why the branch showed no
commits of its own. The devline did not stop on a question.

| Batch | State | Commit |
|---|---|---|
| A1 format and validator | done | `0e237e6` |
| A2 terminal renderer | done; `card.ps1` not run | `9dec691` |
| A3 web renderer | done | `c89a40b` |
| A4 Asztal hosting | done; not run in Electron | `ad47eac` |
| A5 phone card | done; CI passed, not tried on a phone | `96de8b6` |

- **BLOCKED:** the push to `dn/linden` (To confirm, 1). The merge into `main` took the work from this branch.
- **FAILED:** none.

Card tests rerun on `main` at `e6a9a6e`:

```
# tests 24
# pass 24
# fail 0
```

`e6a9a6e` added the START entry, so To confirm 3 below is settled.

## What was built

| Batch | What | Where |
|---|---|---|
| A1 | format, validator, three example cards | `Levelezo/card/format.js`, `examples/` |
| A2 | terminal renderer, PowerShell wrapper, CRT phosphor, Windows Terminal snippet | `term.js`, `card.js`, `card.ps1`, `windows-terminal-crt.jsonc` |
| A3 | web renderer: flip, switch-on, reusable tube overlay, specimen | `web/card.js`, `card.css`, `crt.css`, `specimen.html` |
| A4 | Asztal card windows and the drop-folder list | `asztal/`; hooks in `Dashboard/shell/main.js` and `lib/tray.js` |
| A5 | Compose card, Kotlin parser and test, inbox hook | `Mobile/android/feature-inbox/` |

The shared folder is `Levelezo/card/`.

## The format

```
{ "format": "vrg-card", "version": 1, "id", "from", "to", "date": "YYYY-MM-DD", "accent": "#rrggbb",
  "style": "plain" | "crt", "front": { "lines": [], "links": [{ "text", "url" }] }, "back": { … } (optional) }
```

A card is treated as data from someone else. The validator refuses unknown keys, control characters and bidi
overrides (no terminal escapes), links other than http(s) without a user name or mailto, and anything over the limits
(32 KB; 40 lines of 200; 8 links).

## How to run

**Terminal**

```
node Levelezo/card/card.js show Levelezo/card/examples/holiday.card.json [--crt[=green]] [--plain] [--width N]
.\Levelezo\card\card.ps1 Levelezo\card\examples\night.card.json
```

Enter turns the card over; Esc or q closes. Piped output is plain text with both sides and the link addresses.

**Web**: open `Levelezo/card/web/specimen.html` in a browser. A page uses it as
`VrgCard.mount(host, json, { crt, onClose })` after loading `format.js`, `web/card.js`, `card.css` and `crt.css`.

**Asztal**: tray icon → **Levelek** lists `<Full>\inbox\cards\` (created on first use; `VRG_CARDS_DIR` overrides).
Put `*.json` cards there. In a card window: Enter turns, `c` switches the CRT look, Esc closes. A file can also be
opened with `electron.exe Dashboard\shell --card <file>` (or `--cards` for the list).

**Phone**: an inbox entry whose `text` is a card's JSON shows as "Levél: from → to"; a tap opens the card. A tap on
the card turns it, the CRT chip tints it, Back closes.

## Tests

```
node --test Levelezo/card/test/*.test.js        # 24 tests, 24 pass, 0 fail
```

- Format: examples valid; foreign format/version, unknown keys, escapes, bad links and limits refused.
- Terminal: snapshots front and back at 60 / 80 / 120 columns, equal row widths from 20 to 200 columns, colour and
  OSC 8, Enter / Esc handling, piped mode, bad input.
- Asztal host (fake Electron): listing, sender and file-name checks, links, `--card` / `--cards`.

Refresh the snapshots after a deliberate layout change with `UPDATE_SNAPSHOTS=1`.

**Kotlin parser**: `LetterCardDataTest`, 3 tests, `OK (3 tests)` here, compiled with the Kotlin 2.0.21 compiler
directly (Google's Maven is blocked in the cloud, so the Android module does not build here).

**Dashboard**: `node --test Dashboard/test/*.test.js` gives 597 tests, 516 pass, 79 fail, the same failing names on
`origin/main` and on this branch (they appear to need Windows).

**CI**: "VRG Mobile (Android)" run 51235256793 on `96de8b6` passed, including `:feature-inbox:compileDebugKotlin`,
`:feature-inbox:testDebugUnitTest` and the debug APK.

## Screenshots (headless Chromium)

- `shots/specimen.png`: both modes, both sides.
- `shots/asztal-inbox.png`, `shots/asztal-card.png`: the two Asztal pages, with the preload's API stubbed.

## Not verified

- The Electron windows, tray entry and `--card` on a real Asztal (no Electron here).
- `card.ps1` and the Windows Terminal profile (no PowerShell here).
- The Compose card on a phone: flip, tint, dialog size.

## To confirm

1. **BLOCKED: push to `dn/linden`.** This cloud session is only allowed to push
   `claude/linden-dev-night-fwkmz4`, and the brief arrived through another session, which cannot widen that.
   Tower can take the commits with `git fetch origin claude/linden-dev-night-fwkmz4`.
2. **The relay limits a notification's `text` to 500 characters** and collapses whitespace
   (`relay-notify.js`), so only small cards can reach the phone that way. The messaging devline should decide the
   transport; I did not change the relay.
3. **Not in the START menu.** CLAUDE.md wants a new tool in `launcher/vrg-menu.json` and the catalog; both are
   outside this brief's edit scope. Add them at merge if Levél should have its own entry.
4. DECIDED: the CLI is `card.js` as briefed, so the web renderer is `web/card.js`.
5. DECIDED: a card with `"style": "crt"` opens in CRT; `--plain` or `c` turns it off.
6. DECIDED: the validator refuses unknown keys. A new field needs version 2.
7. DECIDED: the phone carries a card in the entry's `text`, so `kit-core` is unchanged.
8. DECIDED: `feature-inbox/build.gradle.kts` makes `assembleDebug` run the module's unit tests, because the
   workflow does not list them and is outside the edit scope. A line in `mobile-android.yml` would be cleaner.
9. DECIDED: the Asztal pages have their own preload and IPC channels in `asztal/host.js`; the Dashboard's
   allow-list is unchanged.
