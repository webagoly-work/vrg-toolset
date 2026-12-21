# PromptBuilder Research 2 — Sources

*Read or searched on 2026-12-21. Licences as stated by each project's repository or docs on that date. Check them again before vendoring.*

## Memory and preference layers

| Source | Licence | Used for |
|---|---|---|
| Mem0: https://github.com/mem0ai/mem0 · https://docs.mem0.ai/core-concepts/how-it-works | Apache-2.0 | Additive fact extraction, scoping by user/agent/run |
| Letta (MemGPT): https://github.com/letta-ai/letta-code · https://docs.letta.com/advanced/memory-management | Apache-2.0 | Memory as readable, git-tracked Markdown; in-context vs external memory |
| Graphiti / Zep: https://github.com/getzep/graphiti | Apache-2.0 (Zep cloud closed) | Facts with validity windows, retire instead of delete |
| LangMem: https://github.com/langchain-ai/langmem · https://langchain-ai.github.io/langmem/concepts/conceptual_guide | MIT | Semantic / episodic / procedural memory split |
| Comparison tables: https://aiagentmemory.org/articles/llm-memory-comparison · https://www.ampup.ai/articles/best-ai-agent-memory-systems · https://agentscamp.com/guides/comparisons/mem0-vs-zep-vs-letta · https://upstash.com/kb/mem0-vs-zep | — | Licence and design overview (Honcho AGPL-3.0, Hindsight MIT, Cognee Apache-2.0 …) |

## Offline classification (Node / browser)

| Source | Licence | Used for |
|---|---|---|
| classificator: https://github.com/Wozacosta/classificator | MIT | WP-L7 candidate (naive Bayes, explainable, JSON model) |
| wink-naive-bayes-text-classifier: https://github.com/winkjs/wink-naive-bayes-text-classifier · wink-nlp: https://github.com/winkjs/wink-nlp | MIT | Cross-validation idea; English preprocessing only |
| natural: https://github.com/NaturalNode/natural · https://naturalnode.github.io/natural/tfidf.html | MIT | Reference for NB / logistic regression / TF-IDF |
| node-tfidf: https://github.com/duyet/node-tfidf | MIT | TF-IDF for "why" lines |
| ml-naivebayes: https://github.com/mljs/naive-bayes | MIT | Numeric-feature NB if needed |
| fastembed-js: https://github.com/qdrant-labs/fastembed-js | MIT | WP-L8 candidate (local ONNX embeddings) |

## Claude Code

| Source | Used for |
|---|---|
| https://code.claude.com/docs/en/memory | Auto memory types (user / feedback / project / reference), MEMORY.md limits |
| https://code.claude.com/docs/en/claude-directory | `~/.claude/history.jsonl` (prompts with timestamp and project) and the other files under `~/.claude` |
| https://code.claude.com/docs/en/hooks | `UserPromptSubmit` input (`prompt`, pasted content expanded) |

## Research on personalisation

| Source | Used for |
|---|---|
| REALPREF, EMNLP Findings 2026: https://aclanthology.org/2026.findings-emnlp.2378.pdf | Implicit preferences are followed worse: make them explicit switches |
| PersonaLens, ACL Findings 2025: https://aclanthology.org/2025.findings-acl.927.pdf | Explicit vs implicit preferences; user control |
| USER-LLM (Google Research, 2024): https://research.google/blog/user-llm-efficient-llm-contextualization-with-user-embeddings | History → compact profile |
| RecGPT, ACM TOIS 2026: https://dl.acm.org/doi/10.1145/3846382 | Interest mining → tag prediction (our categories → switch set) |
| ReCAP, ACL Findings 2026: https://aclanthology.org/2026.findings-acl.858.pdf | Profiles must be context-dependent |
| DEP, EMNLP 2025: https://aclanthology.org/2025.emnlp-main.536.pdf | Background only (latent-space personalisation, not applicable offline) |

## Inside the repo

`Prefilter/README.md`, `Prefilter/rules.json`, `Prefilter/prefilter.js` (`analyze`, `prior`) · `PromptHarness/README.md`,
`PromptHarness/catalog.js` (`PRESETS`, `p.term.*`) · `Stack/LAYERS.md`, `Stack/out/asks-data.js` (S layer, built 2026-12-11) ·
`SessionWatch/` · Research 1: `../research-1/SETUP-ORDER.md` §4 (rules), §7 (reach), §8 (PB-Q1..Q5).
