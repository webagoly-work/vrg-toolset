# Vezérlőmező — the AI control field (P1)

One page that answers, before a Claude session starts: **where** it runs, **what** it is asked, **how** it starts — and
shows **what is running** now. It joins the Kokpit (prompt dressing), the Előszűrő (context gate), the work-line control
(main checkout, worktrees, the free folder, cloud branches), the ModKit mods and the session watcher. The plan, the
decisions (VM-Q1 … VM-Q9, all A) and the later phases are in [`docs/control/VEZERLOMEZO.md`](../docs/control/VEZERLOMEZO.md).

```
node Vezerlomezo/serve.js                 http://localhost:8820   (START → O → Z)
node Vezerlomezo/serve.js --fixtures      a demo H: day from fixtures/ — runs anywhere, the cloud included
node Vezerlomezo/test/verify.js           lint + node tests + headless page checks (Playwright)
```

**P1 starts nothing.** INDÍTÁS (or Enter at GO) copies the command; you paste it into a terminal, then paste the prompt
(⧉ Prompt). The only write is a launch pack (`control/launch/<id>.json`, the old copy goes to `_previous/` first).

## The four zones

| Zone | Key | What it shows | Source |
|---|---|---|---|
| 00 HELYZET | — | master caution (alarms), work copy · branch · ↑ahead · changes, the work point, host, accounts, Divergencia | `lib/situation.js`, `lib/worklines.js` |
| 01 HOL | 1, M | the work point as five stacked iso slabs (machine → root → repo/worktree → branch → folder), the work lines, the fence | `lib/worklines.js`, FUI iso |
| 02 MIT | 2, /, K | launch pack, the request, the Előszűrő's verdict, the Kokpit's switches (level, presets, ⇱ the full Kokpit), the Útvonal | `PromptHarness` engine + path, `Prefilter` |
| 03 HOGYAN | 3, Enter | account, model, target, the Autonómia × Mélység pad (permission mode × effort), mods, Előrepülés (Go / No-Go), the command | `model.js` |
| 04 FUTÁS | 4 | session cards (waiting on a permission first), the night driver's roles, the top Divergencia signals | `SessionWatch`, `tools/night`, `tools/divergence.js` |

Ctrl+K opens the command palette; Esc closes any overlay. The full Kokpit (K) is the very same `cockpit.js`, mounted on this
board's workspace: what you change there is here when you come back.

**Előrepülés.** Every check is GO, FIGY (warning), NO-GO or INFO. A NO-GO (no request, a missing or BACKUP work point)
blocks; a warning (uncommitted changes, auto mode on `main`, the Előszűrő disagreeing with the folder, no vrg-guard …)
holds until you press *Tudomásul*. GO enables INDÍTÁS.

## Launch packs — `vrg-launch` v1

`control/launch/*.json`, reviewed and versioned in the repo. A pack holds tokens, never a machine's paths:

```json
{ "format": "vrg-launch", "version": 1, "id": "go-mobile", "title": "GO MOBILE · folytatás",
  "workpoint": { "kind": "repo", "worktree": null, "cwd": "." },
  "prompt": { "workspace": { "format": "vrg-harness-workspace", "version": 1, "…": "…" }, "gateMode": "auto" },
  "session": { "account": "A", "model": "opus", "effort": "high", "permissionMode": "default", "target": "terminal" },
  "mods": { "use": ["vrg-guard", "vrg-band"], "load": "installed" },
  "fence": { "writable": ["{workpoint}"], "deny": ["git push --force*", "git reset --hard*"] } }
```

`worktree: null` is the main checkout; `kind: "free"` is `Full\home\claude-free` (no CLAUDE.md). `bypassPermissions` is never
accepted; a `cwd` with `..` or an absolute path falls back to `.`; a file of another format is listed as refused, never read.

## Files

| File | Role |
|---|---|
| `serve.js` | loopback server (Host check, JSON-only POST, whitelisted static files), `--fixtures`, env `VRG_MEZO_PORT`, `VRG_WORK_ROOT`, `VRG_BACKUP_ROOT`, `VRG_MEZO_PACKS` |
| `model.js` | the pure model, shared by page and server: packs, pad, command, Modok station, preflight, verdict |
| `lib/worklines.js` · `situation.js` · `packs.js` · `sources.js` | git work lines · the Helyzet strip · packs on disk · the other tools read through their own modules |
| `index.html` · `mezo.css` · `mezo.js` | the page (FUI: colour = status only; `mezo.css` has no literal colour) |
| `fixtures/` | a demo H: day (dirty main, two worktrees, a prunable one, the free folder, three cloud branches, a session waiting on a permission) |
| `test/` | `model.test.js`, `lib.test.js`, `serve.test.js` (`node --test`), `verify.js` (all of it + headless) |

## Next (from the plan)

P2: launch for real from the board (terminal / VRG Asztal), a `vrg-link` andon mod that reports back into 04 FUTÁS,
per-pack fences enforced by vrg-guard. P3+: extensions E1–E14 in the plan.
