# R3: Methods for recognising indirect, description-only references to known entities

Scope: a scan of methods for recognising text that never names an entity, only describes it, as a layer on top of a
direct keyword/lexicon matcher (HU + EN, noisy-or scoring) that also learns new descriptions over time.
Date 2026-12-21. Budget ~25 tool calls. Search excerpts and abstract pages only; no full papers read unless marked.
Legend: [V] = checked on the abstract / ACL Anthology / arXiv page. [E] = excerpt only, details not checked.
[U] = could not verify, from general knowledge.

---

## 0. The bottom line for our case

The task is **"description → which of N known entities"** with a small, closed entity set that we curate.
That is closest to **(1) reverse dictionary** and **(3) zero-shot entity linking with a bi-encoder**: each entity
gets a *card* (name + aliases + short definition + a growing list of seen descriptions), every card is embedded once,
an incoming phrase is embedded and matched by nearest neighbour, and an optional cross-encoder or LLM re-ranks the top-k.
**(2) definition modelling** (or an LLM) *generates* description variants for each card offline.
**(7) synonym/alias mining + user feedback** grows the cards. **(4) coreference** chains the descriptions inside one
text, so one confident hit can carry its neighbours. (5) and (6) give test data and a vocabulary, not the main engine.

---

## 1. Reverse dictionary (description → word)

What: a model maps a definition or free description to the word it defines; it is literally our task with the
dictionary's headwords replaced by our entity list.

- Hill, Cho, Korhonen, Bengio. *Learning to Understand Phrases by Embedding the Dictionary.* TACL 4 (2016) 17-30.
  Trains models that map dictionary definitions to the embedding of the defined word; used as a reverse dictionary
  and a crossword answerer; also cross-lingual. [V] https://aclanthology.org/Q16-1002/ , https://arxiv.org/abs/1504.00548
- Qi, Zhang, Yang, Liu, Sun. *WantWords: An Open-source Online Reverse Dictionary System.* EMNLP 2020 Demos 175-181.
  Built on the Multi-channel Reverse Dictionary model (Zhang et al., AAAI 2020, 312-319); EN, ZH and EN-ZH cross-lingual.
  Code: github.com/thunlp/WantWords, model: github.com/thunlp/MultiRD. [V] https://aclanthology.org/2020.emnlp-demos.23
- Yan et al. *BERT for Monolingual and Cross-Lingual Reverse Dictionary.* Findings of EMNLP 2020, 4329-4338.
  Casts the task as masked-LM prediction; mBERT gives a cross-lingual version without explicit alignment.
  [E] https://ar5iv.arxiv.org/html/2009.14790
- Mickus et al. *SemEval-2022 Task 1: CODWOE - Comparing Dictionaries and Word Embeddings.* Multilingual shared task
  with both directions (definition → embedding = reverse dictionary; embedding → definition = definition modelling).
  Data + baselines: github.com/timotheemickus/codwoe. Conclusion: metrics are "rife with caveats". [V]
  https://aclanthology.org/2022.semeval-1.1
- Closest small-language precedent: *Sõnajaht* (Estonian, 2024): reverse dictionary as **retrieval** over definition
  embeddings with approximate nearest neighbour search, plus an unlabeled evaluation built from the lexicon's own word
  relations. [E] https://www.arxiv.org/abs/2404.19430 , https://aclanthology.org/2024.starsem-1.33

Fit for a small offline system: **yes**, in the retrieval form (Sõnajaht-style): a frozen multilingual sentence encoder
plus a nearest-neighbour index over our entity cards. No training needed to start.
Mapping: headword = entity id; definition = every description on the entity's card; query = the candidate phrase in the
prompt. Score = max (or soft-max-pooled) cosine over the card's descriptions.

## 2. Definition modelling (word → description), to generate description variants

What: generate a dictionary-style gloss from a word (and its context / embedding).

- Noraset et al. *Definition Modeling: Learning to Define Word Embeddings in Natural Language.* AAAI 2017, 3259-3266.
  The task's origin; RNN; also shows the models can do reverse dictionary. [E] https://arxiv.org/pdf/1612.00394
- *A Unified Model for Reverse Dictionary and Definition Modelling* (2022): one model, both directions.
  [E] https://arxiv.org/pdf/2205.04602
- CODWOE track 1 (above) is the multilingual benchmark for the generation direction. [V]

Fit: the classic seq2seq models are research-grade and English-heavy. For us, **an LLM used offline as a generator** is
the practical form [U - recommendation, not from a paper]: for each entity, ask for N epithets / periphrases in HU and
EN in several registers (functional "the sole safe road", locative "the place where the nameless are found", metaphoric
"the forest found in chimneys"), embed them, store them on the card. The CODWOE "metrics are rife with caveats" finding
argues for judging generated variants by **retrieval success** (does the variant retrieve its own entity among the
others?), not by BLEU.

## 3. Entity linking with description-only mentions (zero-shot EL)

What: link a mention in context to an entity in a knowledge base where each entity is known only by a short text
description; "zero-shot" = entities unseen in training.

- Wu, Petroni, Josifoski, Riedel, Zettlemoyer. *Scalable Zero-shot Entity Linking with Dense Entity Retrieval* (BLINK).
  EMNLP 2020, 6397-6407. Stage 1: **bi-encoder** embeds mention-in-context and entity description independently, dense
  nearest-neighbour retrieval (5.9M candidates in 2 ms). Stage 2: **cross-encoder** re-ranks mention+entity concatenated.
  Distillation moves much of the cross-encoder gain back into the bi-encoder. Code: github.com/facebookresearch/BLINK.
  [V] https://aclanthology.org/2020.emnlp-main.519 , https://arxiv.org/abs/1911.03814
- Ayoola et al. *ReFinED: An Efficient Zero-shot-capable Approach to End-to-End Entity Linking.* NAACL 2022 Industry,
  209-220. Mention detection + fine-grained typing + disambiguation in one forward pass; 6x faster than the most
  efficient zero-shot baseline; new entities added **without retraining**. Code: github.com/amazon-science/ReFinED.
  [V] https://aclanthology.org/2022.naacl-industry.24

Fit: the **architecture** fits perfectly (bi-encoder over entity descriptions is exactly "entity cards"); the released
BLINK/ReFinED **models** are English + Wikipedia/Wikidata and too large for our use as-is [U - size judgement].
Mapping: our entity list = the KB; card text = entity description; a sentence or clause of the prompt = mention context.
Important difference: EL assumes a **mention span** was found first; our mentions are whole noun phrases with no name
inside, so span detection must come from a parser (noun chunks / dependency subtrees: HuSpaCy, below) or a sliding window.

## 4. Coreference with nominal / descriptive mentions; bridging

What: cluster all mentions of one referent in a text, including definite descriptions ("the leaf-giver") that share no
words with the name; bridging links an anaphor to a *related* (not identical) antecedent.

- Otmazgin, Cattan, Goldberg. *F-coref: Fast, Accurate and Easy to Use Coreference Resolution.* AACL-IJCNLP 2022 Demo.
  pip package `fastcoref`, two modes: LingMess (accurate, 81.4 avg F1) and distilled F-coref (78.5, ~25 s for 2.8K
  OntoNotes docs on a V100). [V] https://arxiv.org/abs/2209.04280
- LingMess (Otmazgin, Cattan, Goldberg; EACL 2023): splits mention pairs into 6 linguistic categories with a scorer
  per category. [E] (same search; venue from excerpt)
- Martinelli, Barba, Navigli. *Maverick: Efficient and Accurate Coreference Resolution Defying Recent Trends.*
  ACL 2024, 13380-13394. Encoder-based, SOTA on CoNLL-2012 with ~500M params, 170x faster inference than prior SOTA;
  pip `maverick-coref`; checkpoints for OntoNotes, LitBank (literary text!), PreCo. [V] https://aclanthology.org/2024.acl-long.722
- Kobayashi, Ng. *Bridging Resolution: A Survey of the State of the Art.* COLING 2020. Corpora ISNotes, BASHI, ARRAU;
  bridging is harder than coreference; reported accuracies are low (~32% on ARRAU RST for one system).
  [E] https://preview.aclanthology.org/fix_video/2020.coling-main.331.pdf

Fit: English models only; GPU-friendly but CPU-feasible for short prompts [U]. For HU there is no ready model found
(see 8). Value for us is **propagation**, not first detection: once one mention in a chain is linked with high
confidence, the rest of the chain inherits the entity, and every member of that chain is a **new description
candidate** to learn (item 7). Our prompts are short, so a lighter rule is likely enough [U]: definite NP + same
head/semantic class + no competing entity nearby.

## 5. Figurative language: periphrasis, antonomasia, kenning, euphemism, metonymy

- **Indirectly named entities.** Gaudinat (2021, HES-SO) frames entities referred to by periphrasis (e.g. a city's
  nickname) as an NLP / IR detection-and-understanding task; proof of concept. The nearest prior work to our idea.
  [E - PDF returned 403; only the search excerpt was seen] https://arodes.hes-so.ch/record/9761/files/Gaudinat_2021_indirectly_named_entity.pdf
- Kühn. Survey of computational detection of lesser-known rhetorical figures (24 figures).
  [E - not checked whether periphrasis/kenning are among them] https://web3.arxiv.org/pdf/2406.16674
- Euphemism: Lee, Feldman, Peng. *A Report on the Euphemisms Detection Shared Task.* FigLang 2022 (EMNLP), 184-190.
  Decide whether a potentially euphemistic term is used euphemistically or literally in context; best macro-F1 0.881.
  [V] https://aclanthology.org/2022.flp-1.27 , https://arxiv.org/abs/2211.13327v2
- Metonymy: Mathews, Strube. *A Large Harvested Corpus of Location Metonymy* (WiMCor). LREC 2020. Earlier sets
  (SemEval-2007, ReLocaR, Gritta et al. ACL 2017) are ~2000 samples each. [V] https://aclanthology.org/2020.lrec-1.697
- Kennings: no computational detection paper found. [U]

Fit: these are **classifiers of "is this figurative?"**, not resolvers of "which entity?". Useful as a gate (should the
indirect layer even fire on this phrase?) and the euphemism task's "same phrase, literal vs figurative by context"
framing is exactly the false-positive risk we face ("the sole safe road" may be a literal road).

## 6. Word-game benchmarks for description ↔ concept

- clembench (Chalamalasetti et al., 2023): includes **Taboo**: describe a concept without the name or a list of
  related words; a programmatic game master enforces rules; score from number of guesser moves.
  [E] https://arxiv.org/abs/2305.13455 ; follow-up framework paper 2025: https://arxiv.org/html/2507.08491v1
- *Evaluating LLM Reasoning through Live Computer Games* (2024): human-vs-LLM Taboo, 2000+ sessions.
  [E] https://arxiv.org/html/2412.06394v1
- *"Don't Say It!": Constraints, Compliance, and Communication when Language Models Play Taboo* (arXiv 2607.00601,
  2026): both roles, forbidden-word checks, LLM-as-judge on whether descriptions evoke the target.
  [E - title and excerpt only] https://arxiv.org/pdf/2607.00601
- Stephenson, Sidji, Ronval. *Codenames as a Benchmark for Large Language Models* (2024/25): LLMs vs classic
  word-vector agents; word-vector agents fail when paired with LLM partners. [E] https://arxiv.org/abs/2412.11373v2 ;
  *Ad-hoc Concept Forming in the Game Codenames...* (2025) [E] https://arxiv.org/pdf/2502.11707

Fit: **evaluation design**, cheap to copy offline. A Taboo self-play loop = our test generator: describer (LLM, offline)
writes a description for entity X with X's name and its lexicon aliases forbidden; guesser = our indirect layer; score =
rank of X. The Codenames finding (embedding-only agents are brittle against richer vocabularies) is a warning that a
pure embedding guesser will miss creative epithets; keep an LLM re-rank / fallback path.

## 7. Few-shot / continual learning of new aliases

- Shen et al. *Mining Entity Synonyms with Efficient Neural Set Generation* (SynSetMine). AAAI 2019, 249-256.
  Distant supervision from KB synonym sets; a **set-instance classifier** decides whether a new term belongs to an
  existing synonym set. [V] https://arxiv.org/abs/1811.07032 ; follow-up SynSetExpan (2020) [E, not checked].
- ReFinED / BLINK: new entities and new descriptions are added by embedding text, **no retraining** (above). [V]
- Query-log synonym mining and active learning: no specific source checked in budget. [U]

Fit: the practical loop for a small system [U - design, not from a paper]:
1. indirect hit with score in an "uncertain" band → ask the user once (pick from top-3 or "none");
2. confirmed → append the phrase to the entity's card (embedding stored), with source + date + count;
3. a SynSetMine-style set-instance check (is this phrase closer to its set than to any other set?) guards against
   poisoning the card with a phrase that also fits a neighbour;
4. phrases confirmed N times can be promoted into the **direct** lexicon as literal aliases (they stop being
   "indirect"). This is how the layer "learns the pattern" without any gradient training.

## 8. Hungarian resources

- **Reverse dictionary (HU): none found.** Closest: Recski et al. (MSZNY 2016) adapt the 4lang definition-graph library to
  Hungarian using monolingual dictionaries (incl. Magyar Értelmező Kéziszótár). [E] https://real.mtak.hu/49170/1/MSZNY2016_web_ISO_B5.pdf
- **Coreference corpora:** SzegedKoref (Vincze et al., LREC 2018; ~55K tokens, ~4000 sentences, Szeged Treebank; covers
  dropped pronouns) [V] https://aclanthology.org/L18-1061 . KorKor (Vadász, CRAC 2022; Wikipedia + GlobalVoices,
  multilayer, free) [V] https://aclanthology.org/2022.crac-1.5 , repo github.com/vadno/korkor_pilot. Both are in CorefUD
  (SzegedKoref 400 docs / 124K words; KorKor 94 docs / 24.6K words per the CRAC 2025 shared-task report) [E]
  https://arxiv.org/pdf/2509.17796 . No ready Hungarian coref **model** checked. [U]
- **Encoders:** huBERT (Nemeskey, MSZNY 2021; BERT-base on 9B-token Webcorpus 2.0; HF `SZTAKI-HLT/hubert-base-cc`)
  [V] https://hlt.bme.hu/en/resources/hubert . Sentence embeddings: `NYTK/sentence-transformers-experimental-hubert-hungarian`
  (huBERT distilled on Hunglish 2.0, max 128 tokens, Apache-2.0) [E] https://huggingface.co/NYTK/sentence-transformers-experimental-hubert-hungarian ;
  Hatvani & Yang 2024 hubert/xlm-r/minilm sentence models [E] https://real.mtak.hu/207276/ ; Antal 2025 Hungarian
  retrieval comparison of 8 embedding models (BGE-M3 and XLM-R best on one set, MRR 0.90), code
  github.com/margitantal68/hungarian-embeddings [E] https://real.mtak.hu/232825 . A Hungarian-trimmed multilingual-e5-large
  exists (alphaedge-ai), no benchmarks. [E] https://huggingface.co/alphaedge-ai/multilingual-e5-large-hun-16384
- **HunSum:** HunSum-1 (1.14M news articles, CC BY-NC-SA 4.0) and HunSum-2 (LREC-COLING 2024). Not a description
  resource; possible source of headline↔article paraphrase pairs only. [V] https://arxiv.org/abs/2302.00455v1 ,
  https://aclanthology.org/2024.lrec-main.662.pdf
- **Morphology / parsing:** emMorph (HFST finite-state analyser; Novák, Siklósi, Oravecz LREC 2016) inside e-magyar /
  emtsv; Python wrapper emmorphpy. [E] https://github.com/nytud/emMorph , https://aclanthology.org/L16-1209/ .
  HuSpaCy (Szeged; tokeniser, lemmatiser, POS, dependency, NER; Apache-2.0; `hu_core_news_trf` on huBERT) [E]
  https://github.com/spacy-hu/spacy-hungarian-models . For us: lemmatise both lexicon and prompt (agglutination breaks
  exact matching) and take noun chunks / dependency subtrees as candidate description spans.

Fit: a multilingual encoder (BGE-M3 or multilingual-e5, per Antal 2025) is the pragmatic HU+EN choice, because one
embedding space serves both languages and cross-lingual cards [U - recommendation].

## 9. The stylistic name for the SCP "Taboo" technique

- The SCP page itself (fetched): its containment rules require that subjects be referred to by **descriptions only**,
  and that the **wording change on each mention**; examples are short animal/role epithets such as "the leaf-giver",
  "the tufted one"; places get the same treatment. Entity references are bold; a footnote says descriptions "may be
  color coded", but the fetched render showed no distinct colours per referent. [V, via WebFetch summary]
  https://scp-wiki.wikidot.com/taboo
- **Antonomasia**: an epithet or phrase put in place of a proper name ("the little corporal" for Napoleon).
  [V] https://rhetoric.byu.edu/Figures/A/antonomasia.htm , https://EN.wikipedia.com/wiki/Antonomasia
- **Periphrasis**: substituting a descriptive word or phrase for a proper name; a species of circumlocution; Silva
  Rhetoricae lists it as an alternate name of antonomasia. [V] https://rhetoric.byu.edu/Figures/P/periphrasis.htm
- **Epithet**: the descriptive element itself. [E, same sources]
- **Kenning**: compound circumlocution in Old English/Old Norse verse ("whale-road" = sea), usually for common nouns.
  [U for the definition; https://EN.wikipedia.com/wiki/Kenning not fetched]
- **"Elegant variation"** (Fowler's term for deliberately never repeating the same word for a referent) describes the
  "change the wording each time" rule. [U - from general knowledge, not looked up]

So the technique is best called **sustained antonomasia / periphrasis with forced elegant variation** (an "epithet
chain"); no single established term for the colour-coded variant was found. [U]

---

## 10. Suggested layered architecture (synthesis, not from one source) [U]

| Layer | Method family | Offline cost |
|---|---|---|
| L0 direct | existing lexicon matcher (lemmatised via HuSpaCy/emMorph) | done |
| L1 span finder | noun chunks / dependency subtrees, definite NPs, figurative gate (5) | small |
| L2 retrieve | bi-encoder (3) over entity cards = reverse dictionary (1); multilingual encoder (8) | small: one model, one index |
| L3 re-rank | cross-encoder or local/remote LLM over top-k (3, 6) | optional |
| L4 propagate | coreference / chain rule within the prompt (4) | small |
| L5 learn | confirm-on-uncertain, append to card, set-instance guard, promote to L0 (7) | none (no training) |
| Gen | LLM or definition model writes description variants per card (2) | offline batch |
| Eval | Taboo self-play test set, rank of target (6) | offline batch |

Combining with noisy-or: treat each layer as an independent evidence source with its own calibrated probability
(L2 cosine mapped through a fitted sigmoid on the Taboo test set), so the existing noisy-or scoring takes them unchanged.

## Not verified within budget
Kühn survey contents; Gaudinat full text; "Don't Say It!" results; a Hungarian coref model; query-log alias mining
papers; active-learning references; kenning definition source; "elegant variation" source; model sizes / CPU speed of
BLINK, ReFinED, Maverick for our setup.
