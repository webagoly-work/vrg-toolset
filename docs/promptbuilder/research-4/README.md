# PromptBuilder Research 4: from our toolset to a free tool for other people

*2026-12-21. The Founder's brief: give a technical overview and a general action plan for turning the PromptBuilder, and every
piece of code, feature, merged tool (Gear Up, Kokpit, …) and research line we have that belongs with it, into a standalone,
downloadable, free tool for general use. People should be able to plug its parts into their own local or web-based setup.
Before choosing an Electron shell, step back: does the product need a shell of its own at all, or would a browser extension,
a desktop overlay or a self-contained page fit better?*

## Bottom line

1. **The product is a compiler, not an app.** Every part we have turns intent into one of three things: a *dressed prompt*
   (text), a *session setup* (model, effort, permissions, folder, guards) or a *verdict* (context or not, which thing is meant,
   what the user usually wants). All three are plain data. A shell is just one place that shows the controls and delivers the
   output.
2. **No own shell first.** Build a **headless core** (pure JavaScript, no DOM, no I/O, which is what `engine.js` and most of
   `prefilter.js` already are) plus **data packs** (switch catalog, dictionary, rules). Then add thin **surfaces** on top, each one
   only as far as it reaches users we cannot reach otherwise.
3. **Surface order, cheapest reach first:**
   1. a **single-file page** plus an installable **PWA**, which Gear Up's one-file build already proves;
   2. a **Claude Code plugin** (hooks, commands, a skill). This is the only surface that can *enforce* a setup, not just ask for it;
   3. an **MCP server whose board renders as an MCP App** inside Claude, ChatGPT and VS Code (MCP Apps has been a stable,
      official extension since 2026-01-26);
   4. a **browser extension** whose side panel sits next to claude.ai, ChatGPT and Gemini and writes into their text boxes.
   5. A **desktop companion** (overlay hotkey, session launcher, embedded terminal) comes last, and only if the first four leave a
      measured gap. If it is built, prefer Tauri (about a 1 MB installer) to Electron (about 115 MB). We already know Electron's
      cost from the VRG Asztal's WP-35 security pass.
4. **About 40 % of the code is portable as it is, and about 75 % after an i18n pass.** The rest is held to VRG by a few seams: the vocabulary sources (Stack, GO
   files, catalog, jobs), the Hungarian-only text, the Claude-only targets and the `H:` paths. Each seam becomes a **provider
   interface**. VRG keeps its own providers in this private repo, and the public tool ships generic ones.
5. **The first step is a decision, not code.** Audience, licence, name and languages need the Founder (questions PB-Q14 to
   PB-Q21 in [ACTION-PLAN.md](ACTION-PLAN.md)). After that comes an extraction rehearsal into a clean repo, using the same
   method as Ötlettér's `rehearse-move.js`.

## Files

| File | What |
|---|---|
| [OVERVIEW.md](OVERVIEW.md) | Technical overview: what we have (inventory of 20 units with portability grades), the three outputs, the target architecture (core, packs, providers, surfaces), the contracts and formats, and what stays private. |
| [FORM-FACTORS.md](FORM-FACTORS.md) | The examination: what kinds of software exist for this job, nine form factors judged on twelve criteria, what each can and cannot do, the shell question answered, and recommended combinations by audience. |
| [ACTION-PLAN.md](ACTION-PLAN.md) | Phases G0–G8 with work packages, sizes, dependencies and done-when tests; how Research 1–3 slot in; risks; the Founder's open questions. |
| [SOURCES.md](SOURCES.md) | External facts used, with URLs, plus the internal files and branches read. |

## Not done here

- Nothing was built or extracted. This is an overview and a plan.
- Gear Up exists only on branches (`wt/gearup`, `wt/tp-gearup`, and as `ServiceKit/launcher/gearup.html` on `wt/technician-pack`).
  It is not on `main`, so a decision is needed on whether it merges before extraction (PB-Q16).
- Research 3's T1 prototype (`Prefilter/indirect/`) is on branch `claude/stoic-sammet-1613be` only.
- Usage numbers (how many people use web chat, an IDE or a CLI) were not measured. The surface order follows from the reach and cost
  of each form, not from a market survey.
- The shared folder `C:\VRG-rescue\VRG\Full\research\promptbuilder-2026-12-21\` was outside this session's folders, so the copy to
  `research-4\` there is still to do.
