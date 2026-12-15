> **Correction (Ember, 2026-12-14, checked in the repo):** VRG Mobile already has ML Kit text recognition (`Mobile/android/sketch-vision/.../TextReader.kt`, parsed by `TypePlate.kt`) and MediaPipe Tasks HandLandmarker (M76 Kézjel). The "no AI work in repo" line below is wrong.

# T3 - On-device AI for VRG Mobile (Android, Kotlin, Hungarian a must)
Read 2026-12-14. All page text treated as data. Nothing installed or run. Project hits checked first: vrg-ctx shows only ML Kit barcode (bundled) already in feature-pair; no AI-text work in repo.
"(my reading)" = inference. Release dates came from api.github.com/repos/<r>/releases/latest via a summarising fetcher; treat as indicative.

## 1. Engines, one by one

### ML Kit GenAI (Gemini Nano via AICore)
- Page: https://developers.google.com/ml-kit/genai (read 2026-12-14). APIs: GenerativeModel (Prompt API), AgentRunner, speech recognition / translation / TTS, image description, summarisation, proofreading, rewriting, embeddings, "decisions" (Alpha).
- Devices: custom generation = Gemini Nano 2/3/4 devices (Pixel 9-11, Galaxy S25 and S26, some Xiaomi/OPPO/vivo/Honor). Text+image tasks: narrower list, "will expand". Per-app battery quota, BUSY errors, mostly foreground only.
- Languages: the overview page lists none and does not mention Hungarian; "depends on device and downloaded models". Hungarian on Gemini Nano: NOT CONFIRMED.
- Prompt API https://developers.google.com/ml-kit/genai/prompt/android : accepts image+text, core features GA, dep `com.google.mlkit:genai-prompt`; languages not stated.
- Speech recognition https://developers.google.com/ml-kit/genai/speech-recognition/android : **Hungarian NOT in Basic or Advanced lists** (Advanced has pl, tr, ru, de... no hu). Advanced needs Pixel 10/11 or listed chipsets (incl. Exynos 2600, Snapdragon 8 Elite family); beta (`genai-speech-recognition:1.0.0-beta1`), no SLA. Basic = classic platform recogniser, API 31+.
- Embeddings page https://developers.google.com/ml-kit/genai/embeddings/android : only one-line description fetched; languages/dimension unknown.
- Licence: "ML Kit GenAI API Additional Terms of Service" (Google terms, not OSS). Model = Gemini Nano, system-provided (no model shipped in app, no size cost to us).
- Maturity: Prompt API GA, speech beta, rest mixed. Fit: only on high-end recent Samsung (S25/S26 class); older Samsung = no feature. (My reading: never make a core flow depend on it; optional enhancement with graceful fallback.)

### LiteRT-LM (successor to MediaPipe LLM Inference, my reading)
- https://github.com/google-ai-edge/LiteRT-LM (read 2026-12-14): Apache-2.0; "production-ready" LLM runtime; Kotlin/Python/C++ stable, Android guide; models Gemma (incl. Gemma 4, MedGemma), Llama, Phi-4, Qwen; latest v0.20.0 (README) / v0.20.1 (developers.google.com/edge page). EmbeddingGemma 2 spotlighted there. Release date not on page.
- MediaPipe LLM Inference page (https://developers.google.com/edge/mediapipe/solutions/genai/llm_inference) shows no deprecation banner in what I could read; the "LiteRT-LM replaces it" is (my reading), not confirmed.
- Model licence is separate: Gemma = custom "Gemma Terms of Use" (https://gemma.ai/resources/terms/ , read 2026-12-14): prohibited-use policy, must pass restrictions downstream, Notice file, termination => delete copies. The page says Gemma 4 has its own licence page whose slug suggests Apache-2 (not verified: text not seen). Qwen/Phi/Llama each have own terms (not opened).
- Size/RAM: Gemma 3n E2B "effective 1.91B params" (https://gemma.ai/models/gemma-3n/ - not ai.google.dev, which 301-redirects there). No RAM figure on the page. E2B/E4B accept image + audio; "trained in 140+ languages" (not a quality claim for Hungarian).

### llama.cpp
- https://github.com/ggml-org/llama.cpp : MIT. Android build guide docs/android.md exists (content not opened). Multimodal subsystem (mtmd) exists, GGUF models. Release API returned tag "v1.1.1" published 2026-12-04 - odd for this repo (normally bNNNN tags); UNCONFIRMED, check on the Releases page.
- Model licences vary per GGUF. No Hungarian guarantee: depends on the model. Maturity: very high, but JNI/NDK glue is ours to maintain. (My reading: choose it only if LiteRT-LM lacks a needed model.)

### whisper.cpp
- https://github.com/ggml-org/whisper.cpp : MIT; Android example (examples/whisper.android) + Java bindings; v1.9.6 published 2026-11-23 (API). Models: tiny 75 MiB disk / ~273 MB RAM, base 142 MiB / ~388 MB, small 466 MiB / ~852 MB, medium 1.5 GiB / ~2.1 GB; integer quantisation (e.g. Q5_0).
- Weights: OpenAI Whisper, "code and weights MIT" (https://github.com/openai/whisper).
- Hungarian: Whisper is multilingual (hu included in its language set, my reading from general knowledge); the README gives only an image chart, **per-language WER for Hungarian not obtained**. (My reading: tiny/base Hungarian will be poor; small is the minimum worth testing, medium for quality, too heavy for live use.) Needs a real test on recorded site speech (electrical terms, numbers, mm2, "A", "kapcsolo").

### sherpa-onnx
- https://github.com/k2-fsa/sherpa-onnx : Apache-2.0; Android arm64/arm32/x86 with prebuilt APKs (ASR, TTS, VAD, diarisation); Kotlin API. Latest release API tag "js-vad" 2026-12-12 (a rolling tag, not informative); very actively developed.
- Models: Whisper (multilingual), Parakeet TDT (v2 English; a v3 mentioned via a third-party project), Moonshine (English), SenseVoice, Paraformer, Zipformer, Qwen3-ASR etc.; Silero VAD; TTS Piper/Kokoro/etc.
- Hungarian: README names no Hungarian-specific model; Hungarian would come via its Whisper export (multilingual) - plausible, not stated. Parakeet v3 (25 European languages incl. Hungarian, from my background knowledge, not verified on a page today) would be the interesting candidate. (My reading: sherpa-onnx is the better runtime wrapper than raw whisper.cpp for Kotlin: VAD + streaming + packaged AAR/APK, one runtime for several models.)

### Vosk
- https://github.com/alphacep/vosk-api : Apache-2.0; Android supported; models ~50 MB. Latest release v0.3.50, 2024-04-22 (API) = stale. Model list https://alphacephei.com/vosk/models : **no Hungarian model**. Model licences per row (some GPL/AGPL/CC-NC). Verdict: SKIP.

### On-device OCR
- ML Kit text recognition v2: https://developers.google.com/ml-kit/vision/text-recognition/v2 and /android (read 2026-12-14). Scripts: Latin, Chinese, Devanagari, Japanese, Korean. Bundled `com.google.mlkit:text-recognition:16.0.1` (~4 MB/arch, fully offline); unbundled Play services `play-services-mlkit-text-recognition:19.0.2` (~260 KB, model downloads on first use). minSdk 23. Latin recogniser is real-time on most devices. Hungarian diacritics (o with double acute, u with double acute) coverage: the page does not state it - UNCONFIRMED, test (a known weak spot is the double-acute letters; my reading). Licence: Google ML Kit terms (SDK not OSS), same family as the already-used bundled barcode scanner.
- PaddleOCR: https://github.com/PaddlePaddle/PaddleOCR : Apache-2.0. PP-OCRv6 50 languages (CN, EN, JA + 46 Latin-script; Hungarian not named), tiers tiny 1.5M / small 7.7M / medium 34.5M params; PP-OCRv5 multilingual rec ~2M; PaddleOCR-VL 0.9B (news 2026.12.03, VL-1.8). Paddle-Lite/Android not mentioned on the page; ONNX route is. Needs own ONNX Runtime glue + pre/post-processing. Release 3.7.0 (2026-06-11) per page.
- (my reading) For nameplates/cable labels the hard part is the camera (glare, curved cable, small print), not the engine: guide the shot, crop, multiple frames.

### Small VLMs ("read this panel photo")
- Gemma 3n E2B/E4B (image+audio in, LiteRT-LM runnable) - the only mainstream on-device VLM with a Google Android runtime. Gemini Nano Prompt API also takes images, but only on supported devices.
- SmolVLM: https://github.com/huggingface/smollm - repo Apache-2.0; page gives no sizes/languages/GGUF info (not enough to rate; model card not opened).
- (my reading) Reading a breaker/panel photo -> structured circuit list is a hard task for 2-4B models: small text, dense labels, handwriting in Hungarian. Expect a DRAFT that a human corrects, never a source of truth. Safety-relevant (ratings, RCD types): every value must be confirmed by the electrician. Test set of 20 real panel photos before any commitment.

### On-device embeddings for search
- ML Kit GenAI Embeddings (text+image, "semantic search"): details not on page; Gemini-Nano-class devices only (my reading).
- EmbeddingGemma appears on the LiteRT-LM page (a "spotlight", EmbeddingGemma 2); not opened further. Multilingual/Hungarian quality unconfirmed.
- (my reading) For a one-person app, FTS5 (SQLite) with accent-folding covers 90% of job-log/inventory search; embeddings are a nice-to-have.

## 2. Ranked field features
Value 0-5. Effort S/M/L. Verdict ADOPT/BORROW/WATCH/SKIP. No GPL/AGPL engine is proposed.

| # | Feature | Engine | Value | Effort | Risk | Verdict | Why | Next step |
|---|---|---|---|---|---|---|---|---|
| 1 | Nameplate / cable-label OCR -> Inventory item draft (type, rating, serial) | ML Kit text recognition v2 Latin, bundled | 4 | S | Hungarian diacritics unverified; glare | ADOPT | Same SDK family already in feature-pair, offline, 4 MB, real-time | 20 real labels test (ASCII + hu letters); parse with regex per field |
| 2 | Offline Hungarian dictation into job log | sherpa-onnx + multilingual Whisper small/medium (or Parakeet v3 if it passes) with Silero VAD; push-to-talk, not streaming | 5 | M | hu WER unknown; 0.5-1 GB RAM for small; battery | BORROW (prototype) | ML Kit speech and Vosk have no Hungarian, so open models are the only offline route | Record 30 site sentences; measure WER for whisper small/medium q5 on the actual phone |
| 3 | Panel photo -> circuit list draft | Gemma 3n E2B via LiteRT-LM, fallback to OCR + manual table | 4 | L | Accuracy, RAM, thermals, safety if trusted | WATCH | Highest payoff but weakest evidence; Gemma terms pass-through; 2-4B VLM on dense labels is doubtful | Build the OCR-only panel flow (feature 1 + layout) first; try 10 photos on Gemma 3n in Google AI Edge Gallery-type test, off-project |
| 4 | Hungarian voice-note cleanup (punctuation, "send as job log line") | LiteRT-LM small LLM or Gemini Nano Prompt API | 3 | M | Hungarian output quality unverified; Nano only on S25/S26 | WATCH | Needs a good transcript first (#2); Nano availability narrow | Revisit after #2 shows transcript quality |
| 5 | Fuzzy search over job log / Inventory | SQLite FTS5 + accent folding; embeddings later | 3 | S | None | ADOPT (FTS5) / WATCH (embeddings) | Cheap, offline, deterministic | FTS5 with unaccent tokenizer; embeddings only if FTS misses in real use |
| 6 | Gemini Nano summarise/proofread of notes | ML Kit GenAI | 2 | S | Device list, quotas, Hungarian unknown | WATCH | Optional sugar; fails on most Samsungs | Feature-detect via AICore status; skip otherwise |
| 7 | Hand-gesture control (existing) | MediaPipe Tasks (not an LLM topic) | - | - | - | out of scope | Not part of this question | - |
| 8 | Vosk dictation | Vosk | 0 | - | No hu model, last release 2024-04 | SKIP | Cannot do Hungarian | - |
| 9 | llama.cpp via own JNI | llama.cpp | 2 | L | Maintenance burden | SKIP for now | LiteRT-LM covers the Google models with a supported Kotlin API | Reconsider if a non-Google model wins |
| 10 | PaddleOCR on device | PaddleOCR PP-OCRv6 via ONNX | 3 | L | Own pipeline; hu not confirmed | WATCH | Only if ML Kit fails on labels | Keep as plan B |

## 3. Delta against the 2026-11-21 recommendation (ML Kit GenAI in the Kotlin host)
- Still sound for OCR (ML Kit text) and optional Prompt API. But ML Kit GenAI **speech recognition does not support Hungarian** (basic or advanced), so the dictation feature needs open models (Whisper family via sherpa-onnx/whisper.cpp) instead. That is the main delta.
- GenAI features are limited to recent flagships (S25/S26 named); owner's exact phone model not known to me.

## 4. Could not confirm
- Hungarian support in Gemini Nano / the Prompt API; language list of ML Kit Embeddings.
- Whisper Hungarian WER per model size (chart is an image); Parakeet v3 Hungarian (not on a page I read); sherpa-onnx Hungarian model availability.
- ML Kit Latin OCR accuracy on Hungarian double-acute letters.
- Gemma 4 licence text (only the link slug seen); SmolVLM model card, sizes and licence.
- llama.cpp latest release tag/date (fetcher returned v1.1.1, suspicious); sherpa-onnx real release tag; MediaPipe LLM Inference deprecation status.
- RAM/latency numbers on a real Samsung; exact EmbeddingGemma details.
