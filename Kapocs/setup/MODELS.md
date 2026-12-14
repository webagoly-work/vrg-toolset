# Which model does what

Four Claude models are available to Claude Code sessions and subagents (`model:` in `.claude/agents/*.md`, `--model`
for a session). Facts as of 2026-12 (API price per million tokens, input/output; Claude Code plans bill differently but
the ratios hold):

| Model | Id | Strength | Price | Use it for |
|---|---|---|---|---|
| **Fable 5.2** | `claude-fable-5-2` (`fable`) | the most capable; long, hard reasoning; long agentic runs | $8 / $40 | few, decisive moments |
| **Opus 5.5** | `claude-opus-5-5` (`opus`) | the default; design, integration, hard code | $4 / $20 | the Tower and design-heavy builders |
| **Sonnet 5.5** | `claude-sonnet-5-5` (`sonnet`) | fast, capable everyday coding | $2 / $10 | well-specified building, tests, UI |
| **Haiku 5.5** | `claude-haiku-5-5` (`haiku`) | very cheap, quick | $0.10 / $0.50 | bulk, mechanical, reading-heavy |

## Routing by kind of work

| Kind of work | Model | Effort | Why |
|---|---|---|---|
| **Tower** (the orchestrating main session: plans phases, writes build packs, merges, routes) | Opus 5.5 | high | judgment across the whole project at a sane cost |
| **Architect checkpoints**: the protocol spec, the trust core design, the threat model, the phase-gate reviews ("god's view") | **Fable 5.2** | high (xhigh only for the crypto review) | a mistake here is the most expensive, and these happen ~10 times in the project |
| **Red team** (P9 and every security-relevant merge) | Fable 5.2 | high | adversarial depth |
| **Hard builders**: USB descriptors and composite enumeration, the Noise implementations, the link manager, BLE pairing, the wizard's system check | Opus 5.5 | high | correctness-critical, poorly documented areas |
| **Builders**: a prepared work package with a spec and tests (modules, phone panels, tray UI, installer screens, simulators) | Sonnet 5.5 | medium | most of the code volume; parallel worklines |
| **Researchers** (R0 and later scouting) | Sonnet 5.5 (deep questions) / Haiku 5.5 (lookups, datasheet values) | medium / low | the `akecheta` / `sylvester` pattern |
| **Checkers**: run suites, check-start, lint, the guess register's consistency, summarise logs | Haiku 5.5 | low | the `armistice` pattern; runs constantly |
| **Locators**: "where is X" in the repo | Haiku 5.5 | low | the `teddy` pattern |
| **Bulk transforms**: fixtures, HU/EN strings, test-vector generation from a generator script, doc tables | Haiku 5.5 | low | mechanical |
| **Reviewers** (independent read of a finished package) | Sonnet 5.5; Opus 5.5 for security-relevant code | medium / high | the `theresa` pattern, never the author's model on its own work |

## Escalation ladder (the self-repair loop's step 6)

```
Haiku ──(fails once / output malformed)──► Sonnet
Sonnet ──(3 hypotheses fail, or the same error twice)──► Opus  (with the dossier: repro, hypotheses, logs)
Opus ──(3 more hypotheses fail)──► Fable  (same dossier + Opus's notes)
Fable ──(fails)──► best guess, flagged G-… (confidence: low), item parked, the line goes on
```

Never skip a rung for a cheap problem, and never stay on a rung that has already failed twice on the same error.

## Parallelism and budget

- **At most 4 builder subagents at once** per Tower session, plus checkers. The VRG workflow guideline is under 10
  agents per workflow; Kapocs stays at ≤ 6 running at a time.
- **Fable calls are counted**: at most ~10 architect checkpoints per phase. The Tower logs each in
  `ops/PROGRESS.md` (why, outcome).
- **Haiku first for reading**: any task that only reads many files goes to Haiku (or Sonnet for judgment) and returns a
  conclusion, never file dumps, so the Tower's context stays clean.
- **Usage limit hit** (as night run 1 learned): the run writes its resume point into `ops/PROGRESS.md` before each
  package, so a stopped run resumes from the last finished package.

## Mapping to the existing Delos agents

| Kapocs role | Delos agent | Model there |
|---|---|---|
| Tower | `bernard` (or the main session) | inherits |
| Hard builder / design | `elsie` (Behaviour Lab: firmware, BRIDGE, mobile) | per file |
| Builder | `felix` | sonnet, medium |
| Checker | `armistice` | haiku, low |
| Locator | `teddy` | haiku |
| Extractor | `sylvester` | haiku |
| Researcher | `akecheta` | per file |
| Reviewer | `theresa` | per file |
| Round closer | `clementine` | per file |

R0 may add Kapocs-specific agent files (`.claude/agents/kapocs-*.md`) if the Delos ones do not fit. Each new agent file
states its model and effort from the table above.
