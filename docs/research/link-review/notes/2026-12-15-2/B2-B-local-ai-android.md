# B2-B: local AI, voice, Android (read 2026-12-15; the brief said 12-14)

Hardware yardstick: GTX 1050 Ti 4 GB (Pascal, CUDA compute 6.1), Windows 10. Screenshot files are in S-chunk00..03.md (chunk number given per item).

## 1. Cohere Transcribe 2.0 / Nano 450M (S-chunk03, file 12b)
- Source: https://huggingface.co/CohereLabs/cohere-transcribe-03-2026 (read: the March 2B model, Apache 2.0, 14 languages). Release coverage: https://techcrunch.com/2026/12/07/cohere-updates-its-open-source-transcription-model-launches-a-nano-version/ and https://docs.cohere.com/docs/transcribe (via search snippet only, not opened).
- Says: Transcribe 2 (2B) and Nano (450M), Apache 2.0, released 2026-12-07. 14 languages: en, fr, de, it, es, pt, el, nl, pl, zh, ja, ko, vi, ar. Nano has the same 14 (secondary sources agree). Nano 5.77% WER on the Open ASR Leaderboard (self-reported).
- **Hungarian: NOT supported.** (The HF page for the 2B model lists no Hungarian. The Nano claim of "same 14" is from secondary sources.) No official Android or ONNX; the HF page mentions transformers.js/WebGPU, a Rust port, a GGUF build, and a third-party Android app "Whisperian".
- Verdict: **SKIP for Hungarian dictation.** WATCH only if Cohere adds Hungarian.
- Comparison (the part that matters):
  - Whisper via sherpa-onnx (batch 1 proposal): sherpa-onnx has Whisper ONNX export and Android APK demos (https://k2-fsa.github.io/sherpa/onnx/pretrained_models/index.html, read). Whisper's Hungarian coverage is from my own background knowledge, not checked here (my reading: workable but mediocre).
  - NEW alternative: NVIDIA Parakeet-TDT-0.6B-v3, 25 European languages **including Hungarian (hu), Fleurs WER 15.72%**, CC-BY-4.0 (commercial use allowed, attribution needed), 0.6B (https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3, read). sherpa-onnx lists a ready int8 build "sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8 (25 European Languages)" (page above, read). Android APK demos are listed for several sherpa models; I did not confirm one for this particular model.
  - (my reading) Fleurs WER 15.72% is not great; test with real Hungarian trade speech (cable names, "kismegszakító") before committing. int8 0.6B should run on CPU, so the 1050 Ti is not needed.
- W/P: Work. Value 1 (as Cohere), effort S, risk low. Touches: voice, local-ai, mobile.
- Next step: none for Cohere. Batch-1 Whisper item should add Parakeet v3 int8 as the second candidate and compare both on 20 recorded Hungarian sentences.

## 2. Strata (S-chunk03, file 21)
- Source: https://github.com/ro99/strata (read). Apache-2.0 on the GitHub page, **11 stars**, no releases, C++20/CUDA, make/CMake build, no Windows instructions, no mention of Pascal/1050 Ti; benchmarks on RTX 3090; FP4 for Ada/Blackwell.
- The screenshot (techNmak post) claims MIT, v0.2.29 and "over 60,000 stars". **Not verified, and the repo I found contradicts it** (11 stars, Apache-2.0, no release). A secondary guide (https://atomic.chat/blog/guides/strata-llm-inference-engine) claims MIT and about 47.7k stars; https://aiweekly.co/alerts/strata-runs-125b-qwen38-flash-next-on-a-12gb-gaming-gpu claims 125B on a 12 GB GPU with 32 GB RAM. (my reading) Either ro99/strata is a different project with the same name, or the post is inflated. Do not trust the star claim.
- Fit for 1050 Ti 4 GB: poor. The MoE offload idea needs lots of system RAM and a recent GPU; 4 GB Pascal is below every example given.
- Verdict: **SKIP** (WATCH the name; if a Windows build appears with real stars). W/P: Personal. Value 1, effort M, risk: unverified provenance, upkeep. Touches: local-ai.
- Alternative for the real need on this GPU: llama.cpp / Ollama with a small quantised model (not researched further here).

## 3. Mimvox (S-chunk01, file 7, title only in the screenshot)
- Source: https://github.com/tarpetos/mimvox (read). Local voice-clone desktop app, 2.4k stars, 376 commits (last-commit date not shown). **Licence PolyForm Noncommercial 1.0.0; model weights CC BY-NC 4.0.** Needs 8 GB+ VRAM recommended; a 4 GB card runs Chatterbox only (3.2 GB). Hungarian not named ("almost 70 languages", list not shown). Local HTTP API with an OpenAI-compatible speech endpoint plus an MCP server.
- Verdict: **SKIP.** Noncommercial licence is a problem for a business machine, Hungarian is unconfirmed, and nothing in the toolset needs a cloned voice. If TTS is ever wanted, check licences of Chatterbox (MIT) or Piper-type engines on their own. W/P: Personal at most. Value 1, effort M. Touches: voice, local-ai.

## 4. awesome-free-models (S-chunk01, files 4-6)
- Source: https://github.com/12britz/awesome-free-models (read). CC0, 3.3k stars, 234 commits, badge "Last updated December 2, 2026"; the screenshot (2.7k stars) matches an earlier count. The screenshot notes 8 Claude co-authored commits, so it is partly machine-written (my reading: verify every entry before use).
- Skimmed: Audio and Speech section lists Qwen3-TTS (Apache 2.0), Chatterbox (MIT, 23+ languages), MOSS-TTS Nano 100M (CPU), NeuTTS, Faster-Whisper (MIT). The page names **no Hungarian** capability for any entry; it gives no VRAM figures. llama.cpp, KoboldCPP, Ollama, LM Studio are in the tools list.
- Verdict: **WATCH** (bookmark as a lookup list, not an adoption). W/P: both. Value 1, effort S. Touches: local-ai.

## 5. wasmdroid (S-chunk03, file 1)
- Sources: https://wasmdroid.dev (page only says "loading", unreadable), https://github.com/pi0/wasmdroid (404). Facts only from third parties: https://www.opensourcealternatives.to/item/wasmdroid and https://zeli.app/story/50792971.md . Claimed: MIT, public 2026-12-06, ~900 stars, LineageOS 24 (Android 17) on a Linux kernel compiled to WASM (unkernel, https://raw.githubusercontent.com/pithings/unkernel/HEAD/README.md), **arm64 image only**, home screen after 43-57 s, Chrome/Edge, installed apps do not persist across reloads, internet through the project's proxy. Not confirmed from the primary source.
- Could it test the VRG Mobile APK without a phone? (my reading) Probably it could install an APK in principle, but: the app needs camera (MediaPipe hand gestures, ML Kit OCR), sensors, and GPU/Google libraries, which a WASM VM will not provide; installs do not persist; traffic goes via a third-party proxy (do not load client data). Too slow and too incomplete for regression testing.
- Verdict: **WATCH.** Possible use later: a smoke check that the APK installs and the first screen renders. For real testing use the Android Studio emulator (not researched here). W/P: Work. Value 1, effort M, risk: security (proxy), upkeep. Touches: mobile.

## 6. PhoneBox (S-chunk02, file 9)
- Source: https://github.com/ersinkoc/phonebox (read). **MIT**, 16.5k stars, 1,574 commits (last-commit date not shown). Android app (Kotlin + WebView, plain-JS widgets) plus a desktop agent in .NET 10; Windows 10/11 x64 supported. USB via adb reverse over pinned TLS, or optional Wi-Fi HTTPS port 8766 (off by default); browser editor with 12x6 grid, pages, live preview. Widget count is inconsistent on the page (163 vs 124; the screenshot says 157). Releases are unsigned (SmartScreen/antivirus warnings). Settings API can be changed by add-ons ("not a login").
- Compared with our idea (phone/CYD dashboard): same shape as our agent-state ping + status-line band + CYD board, but it is a PC-stats / shortcut deck, not our agent/job data. It also has AI-coding-session controls (explainx.ai writeup, not opened).
- Verdict: **BORROW** the pattern (WebView of plain-JS widgets fed by a local JSON feed, grid editor, USB-first pairing) for a Dev Night / Tower dashboard on an old phone, reading batch 1's agent-state JSON feed. Do not adopt the .NET agent wholesale (a second runtime to patch, a large widget set we do not need). Optional: try it on a spare phone for a day before building (install is the user's decision).
- Next step: spec a "dashboard widget = small HTML + JSON endpoint" page in the Asztal; one widget for agent state.
- W/P: Work/Personal. Value 3, effort M, risk: security of any LAN listener. Touches: console, dev-night, asztal, mobile, bridge-esp.

## 7. Tiny Hat Linux (S-chunk03, file 19)
- Source: https://linuxiac.com/tiny-hat-is-a-new-retro-gaming-linux-distro-using-just-100-mb-of-ram/ (read, dated 2026-12-13; this is a news article only, I did not open the project page, so the licence and download are unconfirmed). Arch / Arch Linux 32 / ARM based, retro gaming and game development, 486 up to x86_64 and ARM, ~87 MB RAM at boot on 32-bit, ~700 MB on disk, version 1.0.10, project public since about last month.
- For the two Win8 laptops (my reading): it is a game/dev toy, not a general desktop or a Home Assistant host. The existing plan (Ubuntu + HA OS) is better for the laptop rescue. Very new, upkeep unknown.
- Verdict: **SKIP** (WATCH as a live-USB curiosity). W/P: Personal. Value 1, effort S. Touches: personal.

## 8. "Understanding Attention" handbook (S-chunk03, file 17b)
- Source: only the screenshot (techNmak X post, 33 pages: Q/K/V, self/cross attention, causal mask, multi-head, RoPE, KV cache). I did not locate the PDF or its licence.
- Verdict: **SKIP** for the toolset. Learning value only (KV cache explains why long contexts cost VRAM, relevant to the 4 GB card). W/P: Personal. Value 1, effort S. Touches: local-ai.

## 9. iPhone "mini Quest" browser AR with hand tracking (S-chunk02, file 13)
- Source: only the screenshot (r/BuildWithClaude post; no name or URL). Searched not at all; could not identify the project. Cannot judge licence or tech.
- (my reading) Browser hand tracking is almost certainly MediaPipe Hands/Tasks + WebXR or three.js, which our Kézjel (M76) already uses natively on Android. It is iPhone-targeted; nothing to adopt.
- Verdict: **WATCH** only if the author publishes source. W/P: Work. Value 1, effort S. Touches: mobile, sketcher.

## Ranked table
| item | source URL | screenshot | W/P | touches | value | effort | verdict | why | next step |
|---|---|---|---|---|---|---|---|---|---|
| Parakeet-TDT-0.6B-v3 int8 (found while checking Cohere) | https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3 | S-chunk03 file 12b (indirect) | W | voice, local-ai, mobile | 3 | S | ADOPT-candidate (trial) | Has Hungarian (Fleurs WER 15.7%), CC-BY-4.0, in sherpa-onnx as int8, CPU-sized | Add to the batch-1 Whisper item; compare both on 20 recorded Hungarian sentences |
| PhoneBox | https://github.com/ersinkoc/phonebox | S-chunk02 file 9 | W/P | console, dev-night, asztal, mobile, bridge-esp | 3 | M | BORROW | MIT, Windows host, web editor; matches our phone-dashboard idea; keep own small stack | Spec a widget = HTML + JSON endpoint page; one agent-state widget |
| wasmdroid | https://wasmdroid.dev (+ third-party listings) | S-chunk03 file 1 | W | mobile | 1 | M | WATCH | No camera/sensors, arm64 only, no persistence, proxy; primary repo unreadable | Revisit for an APK-install smoke check |
| awesome-free-models | https://github.com/12britz/awesome-free-models | S-chunk01 files 4-6 | W/P | local-ai | 1 | S | WATCH | CC0 list, partly machine-written, no Hungarian info | Bookmark |
| Cohere Transcribe 2.0 / Nano | https://huggingface.co/CohereLabs/cohere-transcribe-03-2026 | S-chunk03 file 12b | W | voice, local-ai, mobile | 1 | S | SKIP | No Hungarian (14 languages), no official Android/ONNX | None |
| Strata | https://github.com/ro99/strata | S-chunk03 file 21 | P | local-ai | 1 | M | SKIP | 60k stars claim not verifiable (repo: 11 stars); 4 GB Pascal too small; no Windows | None |
| Mimvox | https://github.com/tarpetos/mimvox | S-chunk01 file 7 | P | voice, local-ai | 1 | M | SKIP | PolyForm Noncommercial, 8 GB VRAM advised, Hungarian unconfirmed | None |
| Tiny Hat Linux | https://linuxiac.com/tiny-hat-is-a-new-retro-gaming-linux-distro-using-just-100-mb-of-ram/ | S-chunk03 file 19 | P | personal | 1 | S | SKIP | Retro game/dev distro, new; not an HA/server base | None |
| Understanding Attention handbook | (screenshot only) | S-chunk03 file 17b | P | local-ai | 1 | S | SKIP | Learning only | None |
| iPhone mini-Quest hand tracking | (screenshot only) | S-chunk02 file 13 | W | mobile, sketcher | 1 | S | WATCH | Unidentified; M76 already covers hand gestures | None |

## Not confirmed
- Cohere Nano's language list directly from its own model card (only 2B card read; Nano "same 14" is secondary).
- Whether sherpa-onnx Parakeet v3 runs on Android (APK demos exist for other models), and its real Hungarian accuracy on trade speech; Whisper's Hungarian WER (not checked).
- Strata: whether ro99/strata is the project in the screenshot; stars, licence discrepancy (Apache vs MIT), version 0.2.29.
- wasmdroid primary source (site blank, GitHub path 404), licence, APK install behaviour.
- Last-commit dates for awesome-free-models, mimvox, PhoneBox (pages do not show them).
- Tiny Hat project page and licence; the attention handbook PDF; the iPhone AR project.
