# R3: tooling scan for a description-recognition layer (Node, offline, HU+EN)

Date: 2026-12-21. Bounded scan (~25 tool calls). Nothing installed. Every claim has a URL; **[UNVERIFIED]** marks
something taken from memory or from a search snippet that did not settle it. Check versions with `npm view <pkg> version`
before pinning: several registry snapshots below disagreed.

Target: a few hundred entities, a few thousand prompts, 50-200 ms/prompt on CPU, Node v24 on Windows, minimal deps,
vendored code pinned to tags.

---

## A. In-process sentence embeddings in Node

### Runtime

| Item | Version seen | Licence | Notes | URL |
|---|---|---|---|---|
| `@huggingface/transformers` (Transformers.js) | 4.3.2 marked "Latest" on the releases page (28 Oct); 4.2.0 on unpkg | Apache-2.0 **[UNVERIFIED: releases page did not show it; repo is Apache-2.0 from memory]** | `pipeline('feature-extraction', id)` with `{pooling:'mean', normalize:true}`; pooling options none/mean/cls/first_token/eos/last_token | https://github.com/huggingface/transformers.js/releases , https://app.unpkg.com/@huggingface/transformers@4.2.0/files/src/pipelines/feature-extraction.js |
| Transformers.js v4 blog | - | - | v4 ships a new runtime for browsers and server runtimes (Node, Bun, Deno) | https://huggingface.co/blog/transformersjs-v4 |
| `onnxruntime-node` | 1.24.3 (Socket.dev); npm snapshot said 1.21.1 | MIT **[UNVERIFIED]** | Node 16+ (20+ recommended); native prebuilt binaries, so it is not zero-dependency | https://npmjs.com/package/onnxruntime-node , https://socket.dev/npm/package/onnxruntime-node/overview/1.24.3 |
| `@echogarden/transformers-nodejs-lite` | - | - | slimmer Node-only repack of Transformers.js; worth a look if install size matters **[UNVERIFIED details]** | https://www.npmjs.com/package/@echogarden/transformers-nodejs-lite |

Practical point: Transformers.js on Node pulls `onnxruntime-node` (native .node binary, ~tens of MB). That is one
pinned npm dependency plus one model folder: the "T2" cost.

### Models (ONNX, usable from Transformers.js)

| Model | Params / dim | ONNX int8 size | Licence | Hungarian | URL |
|---|---|---|---|---|---|
| paraphrase-multilingual-MiniLM-L12-v2 (`Xenova/...`) | 118M / 384 | `model_quantized.onnx` 118 MB (fp32 470 MB, fp16 235 MB) | Apache-2.0 | trained on "50 languages"; card does not list them. HU is in the sentence-transformers multilingual list **[UNVERIFIED]** | https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/tree/main/onnx , https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2 |
| multilingual-e5-small (`Xenova/...`) | 118M / 384 | `model_quantized.onnx` 118 MB (fp32 470 MB) | MIT **[UNVERIFIED]** | XLM-R based, ~100 langs incl. HU **[UNVERIFIED]**; needs `query: ` / `passage: ` prefixes **[UNVERIFIED]** | https://huggingface.co/Xenova/multilingual-e5-small/tree/main/onnx |
| EmbeddingGemma-300m (`onnx-community/...`) | 308M / 768 (MRL-truncatable **[UNVERIFIED]**) | q4 197 MB, q8 309 MB, fp32 1.23 GB; **fp16 not supported** (use fp32/q8/q4) | Gemma terms (not OSI) **[UNVERIFIED]** | trained on 100+ languages; 8th on MTEB Multilingual v2 per paper | https://huggingface.co/onnx-community/embeddinggemma-300m-ONNX , https://huggingface.co/blog/embeddinggemma , https://arxiv.org/html/2509.20354v3 |
| gte-multilingual-base (`onnx-community/...`) | ~305M / 768 | int8 340 MB, q4f16 465 MB, fp32 1.26 GB | Apache-2.0 **[UNVERIFIED]** | 70+ langs **[UNVERIFIED]** | https://huggingface.co/onnx-community/gte-multilingual-base/tree/main/onnx |
| bge-m3 (`Xenova/bge-m3`, `onnx-community/bge-m3-ONNX`) | 568M / 1024 | external-data weights, size not confirmed (fp32 ~2.2 GB **[UNVERIFIED]**) | MIT **[UNVERIFIED]** | 100+ langs **[UNVERIFIED]** | https://huggingface.co/Xenova/bge-m3 , https://huggingface.co/onnx-community/bge-m3-ONNX |
| LaBSE (`Xenova/LaBSE`) | 471M / 768 | not confirmed | Apache-2.0 **[UNVERIFIED]** | 109 langs incl. HU **[UNVERIFIED]**; bitext-alignment model, weaker for paraphrase retrieval **[UNVERIFIED]** | https://huggingface.co/Xenova/LaBSE/blob/main/README.md |

Note: the MiniLM and e5-small ONNX folders list identical file sizes; both are 12-layer/384-dim on the 250k-token XLM-R
vocabulary, so this is plausible, but read it as "same size class".

### Hungarian-specific

| Model | What | ONNX? | URL |
|---|---|---|---|
| NYTK/sentence-transformers-experimental-hubert-hungarian | huBERT (110M) distilled on Hunglish 2.0 to mimic bert-base-nli-stsb-mean-tokens; mean pooling; max_seq_length 128 | **No ONNX seen**; would need a one-off export with Optimum (Python) | https://huggingface.co/NYTK/sentence-transformers-experimental-hubert-hungarian |
| 2024 Hungarian embedding evaluation | reports the huBERT sentence model best among XLM-R / huBERT / MiniLM variants on HU semantic similarity | - | https://real.mtak.hu/207276/1/86-91.pdf |
| karsar/ModernBERT-base-hu_v3 | community HU sentence-transformers model; quality unverified | unknown | https://huggingface.co/karsar/ModernBERT-base-hu_v3/tree/main |

The NYTK model is HU-only (weak on the English half of mixed prompts) **[UNVERIFIED inference]**. For mixed HU+EN text
a multilingual model is the safer default, with the NYTK model as an A/B candidate.

### Latency (estimate, not measured)
A 118M-param int8 encoder on a short prompt (<=64 tokens) on a desktop CPU: tens of ms per prompt **[UNVERIFIED:
no benchmark found; measure with a 20-line script before committing]**. 300M models (EmbeddingGemma, gte) roughly 2-3x.
Entity-description vectors are precomputed once; only the prompt is embedded at query time.

---

## B. Vector search

| Option | Version / licence | Node | URL |
|---|---|---|---|
| brute-force cosine in a `Float32Array` | none | pure JS | (arithmetic below) |
| `sqlite-vec` | 0.1.9 latest / 0.1.10-alpha (mirrors disagree); MIT OR Apache-2.0; `vec0` virtual table | needs a SQLite binding (node:sqlite or better-sqlite3) + native extension | https://npmjs.com/package/sqlite-vec , https://packages.ecosyste.ms/registries/npmjs.org/packages/sqlite-vec |
| `hnswlib-node` | 3.0.0, Apache-2.0; Snyk rates maintenance INACTIVE | native addon | https://npmjs.com/package/hnswlib-node , https://dev.snyk.io/advisor/npm-package/hnswlib-node |
| `usearch` | 2.26.0 (jsDelivr), Apache-2.0; Node + WASM | native/WASM | https://www.jsdelivr.com/package/npm/usearch , https://cdn.jsdelivr.net/npm/usearch@2.26.0/javascript/README.md |

**When is brute force enough?** 10k vectors x 384 dims = 3.84M multiply-adds per query; a JS loop over a flat
`Float32Array` does that in a few ms (own arithmetic, ~1 GFLOP/s scalar JS is conservative) **[UNVERIFIED: measure]**.
At a few hundred entities x ~10 descriptions each (~3k vectors) brute force is far under 1 ms of the budget. ANN
indexes only start to pay off around 100k-1M vectors. **Recommendation: brute force; no vector DB.** Store vectors as a
binary file + JSON index under the project's `{ format, version }` rule.

---

## C. Lexical / fuzzy

| Option | Version / licence | Notes | URL |
|---|---|---|---|
| `minisearch` | 7.1.x-7.2.0 (sources disagree), MIT | zero deps, fuzzy + prefix + field boosts; scoring is BM25-like (BM25+ since v6 **[UNVERIFIED]**) | https://npmjs.com/package/minisearch , https://security.snyk.io/package/npm/minisearch |
| `flexsearch` | 0.8 line, Apache-2.0 | very fast, zero deps; scoring less transparent | https://npmjs.com/package/flexsearch , https://awesome.ecosyste.ms/projects/github.com%2Fnextapps-de%2Fflexsearch |
| `wink-bm25-text-search` | (C) GRAYPE Systems; licence MIT **[UNVERIFIED]** | plain BM25, pluggable prep tasks (stemmer hook) | https://npmjs.com/package/wink-bm25-text-search |
| own BM25 | - | ~80 lines of JS; IDF over the entity-description corpus; easiest to pin and audit | - |

Hungarian morphology (agglutinative: "Stackben", "térképen" must hit "Stack", "térkép"):

| Option | Notes | URL |
|---|---|---|
| Snowball Hungarian algorithm | the algorithm spec (port to JS by hand: small, rule-based) | https://snowballstem.org/algorithms/hungarian/stemmer.html |
| `multilingual-stemmer` | Snowball stemmers in Rust->WASM, HU listed | https://www.npmjs.com/package/multilingual-stemmer |
| `snowball-stemmers` | pure-JS Snowball port; HU not confirmed in snippet | https://npmjs.com/package/snowball-stemmers |
| `lunr.hu.js` (lunr-languages) | pure-JS HU Snowball stemmer + stopwords, easy to vendor **[UNVERIFIED licence: MPL/MIT?]** | https://codeclimate.com/github/Plate-Project/plate/plate/static/js/lunr/lunr.hu.js/source |
| `nodehun` | Hunspell binding (needs .aff/.dic, node-gyp; old v2 only to Node 11) | https://github.com/Wulf/nodehun , https://www.npmjs.com/package/nodehun |
| `hunspell-native` | prebuilt Hunspell binaries | https://www.pkgstats.com/pkg:hunspell-native |
| fastText `cc.hu.300` | Hungarian listed (bin + text); `.bin` is ~7 GB class (EN is 7.24 GB; HF `facebook/fasttext-hu-vectors` also says 7.24 GB, possibly mislabelled) | https://fasttext.cc/docs/en/crawl-vectors , https://huggingface.co/facebook/fasttext-hu-vectors/blob/main/model.bin |
| huSpaCy `hu_vectors_web_lg` | HU word vectors from the huSpaCy project | https://huggingface.co/huspacy/hu_vectors_web_lg |

Verdict on fastText: far too big for the gain; word vectors average poorly into sentence meaning. Skip.
Hunspell gives better HU lemmas than Snowball but brings a native addon; a vendored JS Snowball-HU port is the T1 choice.

---

## D. Local LLM / API resolver for hard cases

| Option | Notes | URL |
|---|---|---|
| llama.cpp `llama-bench` | reports prompt processing (pp) and generation (tg) separately; run it on the target PC: `llama-bench -m x.gguf -p 512 -n 32 -t <threads>` | https://sources.debian.org/src/llama.cpp/7965%2Bdfsg-1/tools/llama-bench/README.md |
| qwen2.5:1.5b-instruct q4_K_M via Ollama | 71.3 tok/s generation median on Apple M4 (not a Windows CPU figure) | https://modelfit.io/bench/ |
| 1.5B Q4_K_M on a weak Intel i5, no GPU | ~10.4 tok/s (DeepSeek-R1-Distill-Qwen-1.5B, LM Studio) | https://dev.to/ymir/how-i-tested-5-small-llms-on-a-weak-pc-intel-i5-no-gpu-and-found-a-winner-55cm |

Reading: a 1.5-3B model on CPU needs roughly 0.5-3 s for a short candidate-pick prompt (prompt processing of a few
hundred tokens + a few output tokens) **[UNVERIFIED: own estimate from the figures above]**. That breaks the 200 ms
budget, so the LLM is only a deferred / async resolver (or a batch "learn new descriptions" job), never inline.
Qwen/Gemma HU quality at 1.5-3B is untested **[UNVERIFIED]**.

**Claude Haiku via API (optional resolver).** Current lineup lists Claude Haiku 5.5 (`claude-haiku-5-5`) as the
"fastest" model "for high-volume, latency-sensitive tasks such as classification, extraction, and routing"; pricing
is on the docs page (not restated here): https://platform.claude.com/docs/en/about-claude/models/overview ,
https://platform.claude.com/docs/en/about-claude/pricing . Network round trip makes it a fallback, not the hot path,
and it breaks the offline requirement, so it must be opt-in.

---

## E. Coreference / entity linking

| Tool | Languages | Licence | Node? | URL |
|---|---|---|---|---|
| fastcoref (F-coref, LingMess) | English | MIT **[UNVERIFIED]** | Python sidecar | https://pypi.org/project/fastcoref/2.1.4/ , https://aclanthology.org/2022.aacl-demo.6 |
| Maverick (maverick-coref) | English (OntoNotes 83.6 CoNLL-F1) | CC BY-NC 4.0 (non-commercial) | Python | https://aclanthology.org/2024.acl-long.722 , https://libraries.io/pypi/maverick-coref |
| spaCy coreferee / crosslingual-coreference | EN, DE, FR, PL **[UNVERIFIED list]**; no HU | MIT | Python | https://github.com/explosion/coreferee , https://spacy.io/universe/project/crosslingualcoreference |
| ReFinED (Amazon) | English, links to Wikidata (~33M entities) | Apache-2.0 **[UNVERIFIED]** | Python | https://github.com/amazon-science/ReFinED , https://arxiv.org/pdf/2207.04108 |
| **CorPipe (UFAL)** | multilingual, trained on CorefUD which **includes Hungarian (SzegedKoref, KorKor)**; won CRAC 2022/2023 | code public; models CC BY-NC-SA | Python sidecar | https://github.com/ufal/crac2022-corpipe , https://arxiv.org/pdf/2311.14391 , https://aclanthology.org/2024.crac-1.10.pdf |
| HU neural coref (huBERT on SzegedKoref + KorKor) | Hungarian | thesis; release status unknown | - | https://btk.ppke.hu/storage/tinymce/uploads/dhi/disszertaciok/vadasz_noemi_tezisfuzet_angol.pdf?u=1cHpyL |

Verdict: none runs in Node, all need Python, the only HU-capable one (CorPipe) is non-commercial-licensed and heavy.
Coreference here is also the wrong tool: the task is "description -> known entity" (closed-set dense retrieval /
classification against a few hundred labels), not open-text mention clustering or Wikidata linking. Only a
"last-mentioned entity" heuristic ("it", "az", "ezt" -> previous entity in the same prompt/session) is worth having,
and that is a few lines of JS.

---

## Recommended stack

### T1 - zero dependency (pure JS, vendored)
- Own BM25 (or vendored `minisearch`, MIT, zero deps) over each entity's **description cards** (name, aliases,
  1-3 sentence descriptions, past prompts that resolved to it).
- HU normalisation: lowercase, accent fold for matching, vendored Snowball-HU port (pin to a tag, keep notice), EN
  Porter/Snowball the same way. Stopword lists HU+EN.
- Char n-gram (3-4) TF-IDF cosine as a second scorer: catches inflection and typos without a stemmer.
- Learning: append confirmed (prompt -> entity) pairs as new description cards; Rocchio-style centroid per entity.
- Expected: good on paraphrases that share content words, blind to true synonyms ("map where work lives" vs "graph").

### T2 - one vendored model (embeddings)
- `@huggingface/transformers` (pin exact version + integrity) -> `onnxruntime-node`.
- Model: **paraphrase-multilingual-MiniLM-L12-v2 int8 (118 MB, Apache-2.0, 384-d)** as the default; A/B against
  multilingual-e5-small int8 (118 MB) and, if quality is short, EmbeddingGemma q4 (197 MB, check Gemma licence).
  NYTK huBERT sentence model as a HU-only A/B only if someone exports ONNX once.
- Brute-force cosine over precomputed card vectors (Float32Array, `{format, version}` header). No vector DB.
- Score = weighted fusion (e.g. reciprocal-rank fusion) of T1 lexical and T2 dense; threshold + margin to the 2nd
  candidate decides "recognised / ambiguous / none".
- Learning: new confirmed descriptions are embedded and added as cards (k-NN over cards = few-shot learning without
  training). Optional later: a logistic-regression head over embeddings, trained in JS.

### T3 - optional LLM resolver (off the hot path)
- Trigger only for "ambiguous" results (top-2 margin small) or for offline batch mining of new descriptions.
- Local: llama.cpp / Ollama with a 1.5-3B instruct model (Qwen2.5/3, Gemma), given top-5 candidates + their cards,
  asked to pick one or "none". Seconds on CPU, so async.
- Remote opt-in: `claude-haiku-5-5` with the same candidate-pick prompt; breaks offline, so a flag, default off.
- Its answers feed T1/T2 as new labelled cards after user confirmation (that is the "learns new descriptions" loop).

## Open checks before building
1. Measure T2 latency on the target PC (20-line script, 100 prompts, p50/p95).
2. Confirm licences marked UNVERIFIED from each package's LICENSE at the pinned tag.
3. Build a 100-200 item HU+EN gold set (description -> entity) to compare T1 vs T1+T2 vs models.
