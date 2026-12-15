# Powerwords: what the Founder's one-word commands are called, and which ones to add

*Devline Sage, Dev Night 2026-12-15 (branch `dn/sage`). The Founder's question: REDTEAM, Advisor, Tower, devline, the GO
codephrases, Dev Night are short, evocative words that call in a whole set or course of action. What are they called,
does the web have a name for them, which others exist, and which should we make our own?*

## Bottom line

- **Name: brevity codes** (Hungarian: *rövidkód*). One agreed word that stands for a whole instruction, known to both
  sides and not secret. What a brevity code expands to is its **playbook**: the written steps.
- **A brevity code the model already knows is a semantic anchor** (premortem, steelman, BLUF). It needs no playbook from
  us. A word we made up (Tower, LAND, GO MAIN) works only where its playbook is written down and loaded: CLAUDE.md, a
  skill description, a GO file.
- **Fallback triad:** of *Management Tools / Actions / Rules*, **Actions** fits best: the words are verbs that start a
  course of action. Keep **Rules** for the other half of the vocabulary, the standing orders ("from now on…").
  *Tools* is already taken twice (Claude's tools, START's tools).
- **Add first** (from our own data, [set-b-ours.md](set-b-ours.md)): **LINE** (open a devline, 13 requests in three
  days), **LAND** (merge + push + close, 5), **SITREP** (4), **GUARD** (4), **RULE** (3), **FREE** (3 + 1), **REC**
  (6 of 6 question answers took the recommended option). From the web ([set-a-web.md](set-a-web.md)): **PREMORTEM**
  before a night, **STEELMAN** the second option, **COMMANDER'S INTENT** in every brief, **AAR** at the end of a night.

## 1. What the web calls them: the candidates compared

| Candidate | What it means where it comes from | Fits the Founder's words? | Source |
|---|---|---|---|
| **Brevity code** | A word or phrase that stands for a longer, agreed message. "Provides no security"; its "sole purpose" is to shorten messages. Standardised so every service reads it the same way. | **Best fit.** Short, evocative, shared meaning, not secret, calls in a known course of action (*Divert* = proceed to the alternate). Our GO words, LAND, SITREP are exactly this. | [Wikipedia](https://en.wikipedia.org/wiki/Brevity_code); [ALSSA multi-service brevity codes](https://www.alssa.mil/mttps/brevity); [MCRP 3-30B.1](https://www.marines.mil/News/Publications/MCPEL/Electronic-Library-Display/Article/2209087/mcrp-3-30b1) |
| **Semantic anchor** | "A word or established term that activates rich, well-defined concepts inside any modern LLM." Tagline: "One word, and the AI gets the rest." A catalogue of 279. | **Fits the public half only** (REDTEAM, premortem). It names why a known word works on a model; it does not cover words we coined (Tower, devline), which the model cannot know. | [Semantic Anchors catalogue](https://llm-coding.github.io/Semantic-Anchors/) ([repo](https://github.com/LLM-Coding/Semantic-Anchors)) |
| **Magic keyword** | Standalone words in a prompt that add hidden instructions for that turn (`ultrathink`, `orchestrate`). | Close, but tool-specific and turn-scoped; "magic" undersells that ours expand into written steps. | [oh-my-pi docs](https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/magic-keywords.md); [oneusefulthing: no single magic word works all the time](https://www.oneusefulthing.org/p/captains-log-the-irreducible-weirdness?open=false) |
| **Codeword / codephrase** | A word with a predetermined meaning for the initiated, "inconspicuous to the uninitiated"; or the name of a classified plan. | Our CLAUDE.md already says *codephrase* for GO words. But the dictionary sense carries secrecy, which ours do not need. Fine as the local name of the GO family. | [Wikipedia: Code word (figure of speech)](https://en.wikipedia.org/wiki/Code_word_(figure_of_speech)) |
| **Wake word / invocation phrase / trigger word** | A phrase that switches an assistant from listening to acting ("named invocation"). | Only the *trigger* half: it starts the agent, it does not say what to do. | [Amazon Alexa glossary](https://developer.amazon.com/en-US/alexa/voice-interoperability/design-guide/glossary); [Picovoice](https://picovoice.ai/blog/complete-guide-to-wake-word/) |
| **Slash command / skill / macro / snippet** | `/name` runs a saved instruction file; a skill's *description* decides when it loads itself. Text expanders paste a saved prompt behind a short trigger. | The **mechanism** to make a brevity code work, not the name of the word. | [Claude Code: skills](https://code.claude.com/docs/en/skills); [slash commands](https://code.claude.com/docs/en/slash-commands); [TextExpander](https://textexpander.com/blog/how-to-use-chatgpt-with-textexpander) |
| **Playbook / runbook** | Playbook: the whole response to one type of situation, with roles and decisions, may call runbooks. Runbook: the steps for one task. | The **thing a word calls in**, not the word. LAND's steps are a runbook; NIGHT is a playbook. | [Rootly: runbook vs playbook](https://docs.rootly.com/glossary/runbook-vs-playbook); [TechTarget](https://www.techtarget.com/it-infrastructure/tip/Compare-runbooks-vs-playbooks-for-IT-process-documentation) |
| **Prompt pattern** | Named reusable prompt structures (Persona, Flipped Interaction, Cognitive Verifier). | Names *how to ask*, not a command; several of our words use one (ADVISOR = Persona, Tower planning = Flipped Interaction). | [Vanderbilt prompt patterns (J. White)](https://www.vanderbilt.edu/generative-ai/prompt-patterns/) |
| **Brevity-like military terms** | SITREP, BLUF, commander's intent, AAR, hotwash: single words for a whole report or procedure. | Not a category name, but proof the military solved the same problem and good words to borrow (Set A §4). | [Marine Corps Gazette: commander's intent](https://mca-marines.org/gazette/commanders-intent-defined/); [Wikipedia: Hotwash](https://en.wikipedia.org/wiki/Hotwash) |

**Why brevity code wins.** The Founder's words have four traits: one word; a whole set or course of action behind it;
the same meaning for every session; nothing hidden. Brevity codes have exactly those four, and the military even keeps
them in one shared list (the multi-service brevity code publication) so that every unit reads them the same way. That
is what `powerwords.json` is for us. *Semantic anchor* is the right name for the subset the model knows without our
help, and the web's own explanation of why one word can beat a long prompt. "Powerword" stays fine as the informal
name.

## 2. The fallback triad: Tools, Actions or Rules?

| Option | Verdict | Why |
|---|---|---|
| **Management Actions** | **Pick this** if a plain English name is wanted. | The words are imperatives that start something (LAND, LINE, FREE, NIGHT). An action has a start and an end, like a devline. |
| Management Rules | Use for the *other* kind. | "From now on every session title gets keywords" is not called in; it stays on. Name those **Rules** (standing orders) and keep them apart from Actions. The proposed word **RULE** creates one. |
| Management Tools | Do not use. | "Tools" already means Claude's tools (Bash, Read, …) and START's tools (`start.tools` in vrg-menu.json). A third meaning would confuse every session. |

So the vocabulary has two halves: **Actions** (brevity codes, called when needed) and **Rules** (standing orders,
always on).

## 3. The two sets

- **[Set A: from the web](set-a-web.md)**: 54 words in six groups (challenge, diagnose, build, report, decide,
  agent-control), each with a source and a fit rating: 20 *adopt*, 24 *useful*, 10 *know it*.
- **[Set B: ours](set-b-ours.md)**: the Founder's 37 Tower requests (2026-12-13 → 15) sorted into 17 types and
  counted; 12 existing word families to keep, 2 to fix (*Advisor* is not written down anywhere; bare `compact` does
  nothing), 18 proposed words.
- **[powerwords.json](powerwords.json)** (`{format: "vrg-powerwords", version: 1}`): all 86, each with word, set,
  status, what it calls in, steps, source, count.

## 4. How to make the words work (for Tower to decide)

A brevity code works only where its playbook is loaded. Options, most robust first:

1. **A section in the dev-night skill** (`~/.claude/skills/dev-night/SKILL.md`): *Brevity codes (Tower)*, one line
   each for LINE, SIDE, LIKE, LAND, SITREP, RULE, GUARD, FREE, OVERVIEW, NIGHT, GOODNIGHT, ADVISOR, LINKS, HARVEST,
   RELAY, SNAPSHOT, CODIFY, REC, with their steps from `powerwords.json`; add "LAND, SITREP, …" to the skill's
   description so the skill loads when one is typed. Most Set B words are Tower words, and Tower always has this
   skill. **Recommended.**
2. **Per-word skills** for the long ones (FREE, LINKS, NIGHT): their own SKILL.md, called by the word or `/free`.
   CODIFY makes these. The RAM side session of 2026-12-15 is already meant to become FREE.
3. **CLAUDE.md** for repo-wide words (it already holds the GO codephrases): add the Set A anchors the repo should use
   by default (BLUF in reports, COMMANDER'S INTENT in briefs, BLAST RADIUS before touching shared files).
4. **The brief template** (`templates/brief.md`): an *Intent* line (commander's intent) for devlines' `DECIDED:`
   calls, and BLUF for `report.md`.

Not done here: this devline may not edit outside its worktree, so the skill, CLAUDE.md and template changes are left
to Tower (see report *To confirm*).

## 5. Privacy

The Founder's requests are quoted only as short paraphrases. No names, addresses, e-mail addresses, client data or job
codes from the transcripts are in these files; the raw extraction stayed in the session scratchpad and was deleted.
