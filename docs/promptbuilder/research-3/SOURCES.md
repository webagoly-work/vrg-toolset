# Research 3: Sources

- **SCP Foundation, "Taboo"**: https://scp-wiki.wikidot.com/taboo (CC BY-SA 3.0). This is the writing method, analysed in
  [TABOO-METHOD.md](TABOO-METHOD.md). The Founder's screenshot shows the colour-coded descriptions. A text-only fetch shows the
  footnote that mentions the colours, but not the colours themselves.
- **Methods:** [SOURCES-methods.md](SOURCES-methods.md) covers reverse dictionary, definition modelling, zero-shot entity linking,
  coreference, figurative language, Taboo/Codenames benchmarks, alias learning, Hungarian resources and the stylistic names. Each
  claim is marked [V] verified on the abstract page, [E] seen in a search excerpt, or [U] unverified. It was written by a bounded
  research fork on 2026-12-21.
- **Tooling:** [SOURCES-tooling.md](SOURCES-tooling.md) covers Node embeddings (Transformers.js / onnxruntime-node), model sizes and
  licences, vector search, BM25 / stemming, local LLMs and the Haiku resolver, and coreference / entity-linking libraries. Items
  marked [UNVERIFIED] need checking at the pinned tag before use. It was written by a bounded research fork on 2026-12-21.
- **Local:**
  - `Prefilter/README.md` and `Prefilter/rules.json`: the direct matcher this layer extends.
  - `launcher/vrg-catalog.json`: the entity ids and their `type` / `qualifier`, which seed the profiles.
  - Research 2 (`docs/promptbuilder/research-2/`, commit 883f8371): axis C and `pb-events` v1.
