# Set A: powerwords from the web

*Devline Sage, Dev Night 2026-12-15. Batch S2. The words that people and teams already use to call in one whole course
of action, found on the web and rated for our work. The naming question and the recommendation are in
[README.md](README.md); our own words are in [set-b-ours.md](set-b-ours.md); everything machine-readable is in
[powerwords.json](powerwords.json).*

**Rating for our work** (the Founder + Tower + devlines; the Planner and the electrical jobs; research link batches):

- ★★★ **adopt**: fits a request that already recurs (see Set B); worth wiring into a skill, a GO file or the brief template.
- ★★ **useful**: say it when the case comes up; the model already knows it, nothing to build.
- ★ **know it**: good to recognise, rarely needed here.

**Two kinds of word.** Most of the words below are **semantic anchors**: public terms the model already knows, so one
word brings the whole method with it (the [Semantic Anchors catalogue](https://llm-coding.github.io/Semantic-Anchors/):
"One word, and the AI gets the rest"; 279 terms). They need no definition from us. The last group (agent-control words)
is different: those are tool features (`ultrathink`, `/compact`, party mode); they only work in the tool that defines
them.

## 1. Challenge and review: make someone try to break it

| Word | Calls in | Source | Fit | Note for us |
|---|---|---|---|---|
| **RED TEAM** | A separate reviewer plays the adversary and attacks the plan or code, starting with no stake in it. | [fs.blog on Kahneman / Klein](https://fs.blog/2014/01/kahneman-better-decisions/); Theresa (Ellenőr) in `.claude/agents` | ★★★ | Already ours (Planner 2.0 P2, every review gets one). Keep. |
| **PREMORTEM** | Imagine the plan has already failed; everyone writes down why. Run before starting. | [McKinsey: premortems](https://www.mckinsey.com/capabilities/strategy-and-corporate-finance/our-insights/bias-busters-premortems-being-smart-at-the-start); [Alliance for Decision Education](https://alliancefordecisioneducation.org/resources/conducting-a-pre-mortem/) | ★★★ | Cheap, fits Tower before `DN new` for a night plan: "premortem the night". Klein rates it above a plain red team. |
| **STEELMAN** | Restate the opposing option in its strongest form before choosing against it. | [Wiktionary](https://www.wiktionary.com/wiki/steelman); [Umbrex](https://umbrex.com/resources/tools-for-thinking/what-is-steelmanning/) | ★★★ | Fixes the "(Recommended) is always picked" pattern in Set B: steelman the second option in each AskUserQuestion. |
| **DEVIL'S ADVOCATE** | Argue against the current favourite on purpose. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) (Problem-Solving) | ★★ | Lighter than a red team; one paragraph, same session. |
| **MURDER BOARD** | A panel grills a proposal (or a presenter) with the hardest questions before it goes out. | [Murder board (Wikiwand)](https://wikiwand.com/en/articles/Murder_board) | ★★ | Fits a client offer before it is sent (Költségvetési Tervezet, Árajánlat). |
| **TIGER TEAM** | A small hand-picked expert group sent at one hard problem. | same page (the murder board is said to derive from it) | ★★ | What the Founder asks for when "call in an expert ... developer" (Set B: ADVISOR). |
| **FAGAN INSPECTION** | Formal line-by-line inspection with roles (reader, moderator, recorder). | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) (Testing & Quality) | ★ | Too heavy for us; Theresa + Caleb already cover it. |
| **CHESTERTON'S FENCE** | Do not remove a thing until you know why it was put there. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) (Workflow) | ★★★ | Guard word for clean-ups (FREE, declutter, retiring tools from START). |
| **XY PROBLEM** | Check whether the asked fix (Y) is really the goal (X). | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) (Dialogue) | ★★ | Useful on short one-line requests to Tower. |
| **SOCRATIC** | Lead by questions, not answers. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) (Dialogue) | ★ | For learning sessions, not for runs. |
| **FLIPPED INTERACTION** | The model asks the questions first, then acts. | [Vanderbilt prompt patterns (J. White)](https://www.vanderbilt.edu/generative-ai/prompt-patterns/) | ★★★ | This is Tower's batched AskUserQuestion planning (dev-night §2). Name it. |
| **COGNITIVE VERIFIER** | Split a question into sub-questions, answer each, then combine. | [Vanderbilt prompt patterns](https://www.vanderbilt.edu/generative-ai/prompt-patterns/) | ★ | Built into how reviews already run. |
| **PERSONA** | Answer as a named expert role. | [Vanderbilt prompt patterns](https://www.vanderbilt.edu/generative-ai/prompt-patterns/) | ★★★ | The Founder's "Advisor" and the Delos roster are personas. |

## 2. Diagnose: find the cause

| Word | Calls in | Source | Fit | Note for us |
|---|---|---|---|---|
| **FIVE WHYS** | Ask "why" until the root cause appears (about five times). | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) (Five Whys, Ohno) | ★★★ | For repeat failures (launcher, H: dropouts, memory pressure). |
| **RUBBER DUCK** | Explain the code step by step in plain words until the mistake shows. | [Wikipedia](https://en.wikipedia.org/wiki/Rubber_duck_debugging) | ★★ | Good one-word ask when a devline is stuck: "rubber-duck it in the log". |
| **BISECT** | Binary-search the history for the first bad commit (`git bisect run <test>`). | [git-scm docs](https://git-scm.com/docs/git-bisect.html) | ★★★ | Many merges a night: "bisect it" is precise and scriptable. |
| **ISHIKAWA** | Fishbone: list causes by category (people, method, machine, material...). | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★ | Rarely needed. |
| **GENCHI GENBUTSU** ("go and see") | Look at the real thing, not the report: open the file, take the screenshot. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★ | The Founder's "proofed with a screenshot" (Set B: FREE). |
| **TRIAGE** | Sort a pile of issues by severity (impact) and priority (urgency), then assign. | [Atlassian: bug triage](https://www.atlassian.com/agile/software-development/bug-triage); [GitLab handbook](https://handbook.gitlab.com/handbook/engineering/infrastructure/test-platform/bug-prioritization) | ★★★ | Morning after a night: triage every `To confirm` line across reports. |
| **OODA** | Observe, orient, decide, act, repeated faster than things change. | [TechTarget](https://www.techtarget.com/searchcio/definition/OODA-loop); [fs.blog](https://fs.blog/john-boyd-ooda-loop/) | ★ | Describes Tower's loop; not needed as a command. |
| **FERMI** | A fast order-of-magnitude estimate from stated assumptions. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★ | Quick cable-length / material / time estimates. |

## 3. Build: how to take on unknown work

| Word | Calls in | Source | Fit | Note for us |
|---|---|---|---|---|
| **SPIKE** | A time-boxed experiment to learn one thing; the code is thrown away. | [Wikipedia](https://en.wikipedia.org/wiki/Spike_(software_development)); [Mountain Goat](https://www.mountaingoatsoftware.com/blog/spikes) | ★★★ | Already in the repo (`docs/research/*-spike`). Good devline batch type. |
| **TIMEBOX** | Fix the time, let the scope give. | same sources ("we don't estimate spikes, we timebox them") | ★★★ | Already the Gear Up ← arm ("about 1-2 h"). |
| **TRACER BULLET** | A thin end-to-end path that works first, then is filled in (kept, unlike a spike). | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) (Architecture) | ★★ | Fits Asztal 2.0's "prototype, then the proper version". |
| **WALKING SKELETON** | The smallest system that runs end to end, deployed. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★ | Same family as tracer bullet. |
| **THIN SLICE** | One feature cut through every layer. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) (Thin Vertical Slice) | ★★ | Good for batch planning. |
| **STRANGLER FIG** | Replace an old system piece by piece behind the same front. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★★ | Already ours: Planner 2.0 "rebuild the core by strangling 1.x". Keep. |
| **MIKADO** | Try the change, note what breaks, revert, fix the prerequisites first, repeat. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★ | For tangled refactors in the Planner. |
| **BOY SCOUT RULE** | Leave the code a bit cleaner than you found it. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★ | Conflicts with "do not invent new scope" in devlines; use with care. |
| **DEFINITION OF DONE** | The checklist that must be true before "done". | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★★ | Ours already: `DEVLINE DONE` + clean exit + `DN done` checks. |
| **RED/GREEN** | Write a failing test, make it pass, then refactor. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) (Red/Green TDD) | ★★ | Good brief line for bug-fix batches. |
| **BLAST RADIUS** | State what else a change can break before making it. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★★ | For merges that touch shared files (vrg-menu.json, main.js). |
| **ONE-WAY DOOR** | Hard-to-reverse decision: slow down; two-way door: just do it. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★★ | Maps onto the repo's "confirm before hard-to-reverse actions" rule. |
| **YAGNI / KISS** | Do not build it until needed; keep it simple. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★ | Useful against scope creep in night packs. |

## 4. Report and hand over

| Word | Calls in | Source | Fit | Note for us |
|---|---|---|---|---|
| **BLUF** | Bottom line up front: the answer in the first line, the detail after. | [USC folklore archive](https://folklore.usc.edu/whats-the-bluf/); [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★★ | Every devline report and morning summary. |
| **SITREP** | A short situation report: where it stands, what is next, what is blocked. | [CJCSM 3150.05F](https://www.jcs.mil/Portals/36/Documents/Library/Manuals/CJCSM%203150.05F.pdf) | ★★★ | The Founder's "what's Amber doing" / "is running" (Set B: SITREP). |
| **COMMANDER'S INTENT** | Purpose, method, end state in a few lines, so a subordinate can act when the plan breaks. | [Marine Corps Gazette](https://mca-marines.org/gazette/commanders-intent-defined/) | ★★★ | Exactly what a devline needs for its `DECIDED:` calls; add an *Intent* line to the brief. |
| **AAR** (after-action review) | What was planned, what happened, why, what to keep or change. | [NWCG AARs](https://nwcg.gov/wfldp/toolbox/aars); [FEMA](https://emilms.fema.gov/is_0870a/groups/126.html) | ★★★ | End of night: one AAR across all devlines. |
| **HOTWASH** | The quick, informal AAR right after the event. | [Wikipedia](https://en.wikipedia.org/wiki/Hotwash) | ★★ | After each merge, two lines. |
| **PYRAMID / MECE** | Group the points so they do not overlap and cover everything; lead with the conclusion. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★ | For overview documents ("brief me on the overview"). |
| **ADR** | One decision record: context, decision, consequences. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) (ADR according to Nygard) | ★★ | `docs/council/DECISIONS.md` already plays this role. |

## 5. Decide and prioritise

| Word | Calls in | Source | Fit | Note for us |
|---|---|---|---|---|
| **MOSCOW** | Must / Should / Could / Won't. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★ | For the link-batch research verdicts. |
| **EISENHOWER** | Urgent × important grid. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★ | |
| **PUGH MATRIX** | Score options against criteria, relative to a baseline. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★ | Product and brand choices (breaker families, spacedesk vs relay). |
| **CYNEFIN** | Is the problem clear, complicated, complex or chaotic? Pick the approach to match. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★ | |
| **WORKING BACKWARDS** | Write the press release / user page first, then build to it. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★ | Fits "show me the page first" requests. |
| **ANDON** | Anyone may stop the line when something is wrong. | [Semantic Anchors](https://llm-coding.github.io/Semantic-Anchors/) | ★★ | The opposite of uninterrupted batches; keep for Tower only. |

## 6. Agent-control words (tool features, not anchors)

| Word | Calls in | Source | Fit | Note for us |
|---|---|---|---|---|
| **ultrathink** | Asks for the deepest reasoning on that turn. | [oh-my-pi magic keywords](https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/magic-keywords.md); for Claude Code its status is reported as contested by third-party guides ([iTecs](https://itecsonline.com/post/the-ultrathink-mystery-does-claude-really-think-harder)) | ★ | The devline effort setting (`-EffortLevel`) does this reliably; prefer it. |
| **chillax** | Drops reasoning effort to the lowest (oh-my-pi). | [oh-my-pi](https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/magic-keywords.md) | ★ | Same: use `-EffortLevel low`. |
| **orchestrate** | Scope the whole task, delegate independent parts in parallel, verify each phase, finish (oh-my-pi). | [oh-my-pi](https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/magic-keywords.md) | ★★ | What a night pack (Heron's forks) spells out; our word is NIGHT. |
| **party mode** | Several agent personas discuss one topic, a master agent runs the turns (BMAD). | [BMAD docs: Party Mode](https://docs.bmad-method.org/explanation/party-mode/) | ★★ | The Delos Council / "Bicameral Examination" is our version. |
| **plan mode** | Read-only exploring and planning before any edit (Claude Code). | [DataCamp tutorial](https://www.datacamp.com/tutorial/claude-code-plan-mode) | ★★ | Tower's planning step could run in it. |
| **slash commands / skills** | `/name` runs a saved instruction file; a skill's *description* decides when it loads on its own. | [Claude Code docs: skills](https://code.claude.com/docs/en/skills); [slash commands](https://code.claude.com/docs/en/slash-commands) | ★★★ | The mechanism to make Set B words real (see README §4). |
| **/compact**, **/code-review ultra** (the old "ultrareview"), **/simplify**, **/loop**, **/schedule** | Built-in Claude Code commands seen in this session's skill list. | Claude Code skill list (this session) | ★★ | Already in use ("compact", "ultrareview"). Keep. |

## What the web says about using such words

- **They work best when both sides know the meaning.** Brevity codes are standardised across services so that one word
  carries the same instruction for everyone ([Wikipedia: Brevity code](https://en.wikipedia.org/wiki/Brevity_code),
  [ALSSA](https://www.alssa.mil/mttps/brevity)). A public anchor is known to the model already; a private word must be
  written down where every session reads it (CLAUDE.md, a skill description, a GO file).
- **Magic words are a nudge, not a guarantee.** Reasoning keywords like "think hard" are weaker than saying how to think
  ([oneusefulthing](https://www.oneusefulthing.org/p/captains-log-the-irreducible-weirdness?open=false): "no single
  magic word ... works all the time"). The strong form is a word that expands into written steps.
- **One structure at a time.** The Semantic Anchors catalogue warns that "two structures in one prompt pull against
  each other": call one word per request, or one per batch.
